import test from 'node:test';
import assert from 'node:assert/strict';
import { createObramaxClient, matchProduct, validateQuote, SELLER } from '../src/services/obramax.js';

const product=(id,name,brand='Votoran')=>({productName:name,brand,linkText:'produto',items:[{itemId:id,nameComplete:name,measurementUnit:'UN',unitMultiplier:1}]});
const a=product('84961','Cimento CPII F-32 Todas as Obras 50Kg Votoran');
const b=product('84957','Cimento CPIII RS-32 Todas as Obras 50Kg Votoran');
test('descrição específica e SKU; descrição genérica ambígua',()=>{
 assert.equal(matchProduct('Cimento CP II F-32 Todas as Obras 50 kg Votoran',[a,b]).item.itemId,'84961');
 assert.equal(matchProduct('84957',[a,b]).item.itemId,'84957');
 assert.equal(matchProduct('Cimento Votoran 50kg',[a,b]).status,'ambiguous');
 assert.equal(matchProduct('Cimento Votoran 25kg',[a,b]).status,'not_found');
});
test('impede preço de São Paulo, seller genérico e Taguatinga',()=>{
 for(const seller of ['1','lojaobramax1025','outro']) assert.equal(validateQuote({items:[{id:'84961',seller,sellingPrice:3500,availability:'available'}]},'84961').status,'unverified');
});
test('converte centavos e preserva indisponibilidade',()=>{
 const q={id:'84961',seller:SELLER,sellingPrice:3720,availability:'available',measurementUnit:'UN',unitMultiplier:1};
 assert.equal(validateQuote({items:[q]},q.id).price,37.2);
 assert.equal(validateQuote({items:[{...q,availability:'withoutStock'}]},q.id).price,null);
 assert.equal(validateQuote({items:[{...q,availability:'withoutStock'}]},q.id).reportedPrice,37.2);
 assert.equal(validateQuote({items:[{...q,sellingPrice:0}]},q.id).status,'unverified');
});
test('cria sessão independente, regionaliza, consulta catálogo e simula explicitamente SIA',async()=>{
 const calls=[];
 const fetchImpl=async(url,opts)=>{
  calls.push({url,opts});
  const path=new URL(url).pathname;
  let obj={};
  if(path.endsWith('/regions')) obj=[{id:'regiao-teste',sellers:[{id:SELLER}]}];
  else if(path.endsWith('/search')) obj=[a,b];
  else if(path.endsWith('/simulation')) obj={items:[{id:'84961',seller:SELLER,sellingPrice:3720,availability:'available'}]};
  return new Response(JSON.stringify(obj),{status:200,headers:path==='/api/sessions'&&opts.method==='POST'?{'set-cookie':'vtex_session=teste; Path=/'}:{}});
 };
 const client=createObramaxClient({fetchImpl});
 const r=await client.search('Cimento CP II F-32 Todas as Obras 50kg Votoran');
 assert.equal(r.price,37.2);
 assert.equal(calls[0].opts.headers.cookie,undefined);
 assert.equal(calls[2].opts.headers.cookie,'vtex_session=teste');
 assert.equal(JSON.parse(calls[2].opts.body).public.postalCode.value,'71200100');
 assert.equal(JSON.parse(calls.at(-1).opts.body).items[0].seller,SELLER);
 assert.equal(JSON.parse(calls.at(-1).opts.body).items[0].quantity,1);
});
test('não consulta catálogo se região não contém SIA',async()=>{
 let count=0;
 const client=createObramaxClient({fetchImpl:async()=>{count++;return new Response(JSON.stringify([{id:'outra',sellers:[{id:'lojaobramax1025'}]}]));}});
 assert.equal((await client.search('84961')).status,'error');
 assert.equal(count,1);
});

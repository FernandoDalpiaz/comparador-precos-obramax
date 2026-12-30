import test from 'node:test';
import assert from 'node:assert/strict';
import {parseIndexed,researchIndexed} from '../src/services/index-search.js';
const data={organic_results:[
 {title:'Cimento 50kg',link:'https://www.demacol.com.br/produtos/cimento',snippet:'R$ 34,90'},
 {title:'Domínio diferente',link:'https://demacol.com.br.example.com/produto',snippet:'R$ 7,00'},
 {title:'Link inseguro',link:'javascript:alert(1)',snippet:'R$ 0,01'}
]};
test('índice só inclui links HTTPS do domínio esperado',()=>{
 assert.equal(parseIndexed(data,'demacol.com.br').length,1);
 assert.equal(parseIndexed(data,'demacol.com.br')[0].snippet,'R$ 34,90');
});
test('preço indexado nunca é confirmado nem enviado como número',async()=>{
 const quote=await researchIndexed('cimento 50kg','demacol',{apiKey:'test',useCache:false,fetchImpl:async(url)=>{
  assert.equal(url.hostname,'serpapi.com');
  assert.equal(url.searchParams.get('q'),'cimento 50kg site:demacol.com.br Brasília');
  assert.equal(url.searchParams.get('api_key'),'test');
  return new Response(JSON.stringify(data));
 }});
 assert.equal(quote.status,'indexed');assert.equal(quote.price,null);
 assert.equal(quote.candidates.length,1);
});
test('bloqueio do índice não gera preço nem expõe segredo',async()=>{
 const quote=await researchIndexed('cimento','demacol',{apiKey:'secret',useCache:false,fetchImpl:async()=>new Response('Forbidden',{status:403})});
 assert.equal(quote.price,null);assert.equal(quote.status,'blocked');
 assert.ok(!JSON.stringify(quote).includes('secret'));
});

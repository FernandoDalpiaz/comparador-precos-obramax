import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCoqueiro,matchOffer,researchCoqueiro} from '../src/services/competitors.js';
const html=`<div class="container-mercadoria"><a href="/material-basico/cimento-universal"><span>Cód.: <b>6622</b></span><h2 class="titulo-categoria-produto">CIMENTO - 50KG UNIVERSAL CKG.</h2><span title="Por R$ 31,79 á vista ou em 12x de R$ 3,28"><strong>R$ 38,84</strong> em 12x de R$ 3,28 ou <strong>R$ 31,79</strong> à vista com desconto</span></a></div>
<div class="container-mercadoria"><a href="/material-basico/cimento-ciplan"><h2 class="titulo-categoria-produto">CIMENTO CP-II CIPLAN 50KG</h2></a><span>Fazer login para ver o preço</span><script>dataLayer.push({price:39.86})</script></div>`;
test('extrai preço à vista visível, nunca parcela ou preço protegido',()=>{
 const offers=parseCoqueiro(html);
 assert.equal(offers.length,2);
 assert.equal(offers[0].price,31.79);
 assert.equal(offers[1].price,null);
 assert.equal(offers[1].status,'login_required');
});
test('só confirma correspondência normalizada exata',()=>{
 const offers=parseCoqueiro(html);
 assert.equal(matchOffer('Cimento 50 kg Universal CKG',offers).price,31.79);
 assert.equal(matchOffer('Cimento CP II Ciplan 50kg',offers).status,'login_required');
 assert.equal(matchOffer('Cimento 50kg',offers).status,'review');
 assert.equal(matchOffer('Cimento 25kg Universal',offers).status,'not_found');
});
test('não atribui valores com acesso recusado ou página inválida',async()=>{
 const blocked=await researchCoqueiro('cimento',{useCache:false,fetchImpl:async()=>new Response('Forbidden',{status:403})});
 assert.equal(blocked.status,'blocked');assert.equal(blocked.price,null);
 const unknown=await researchCoqueiro('cimento',{useCache:false,fetchImpl:async()=>new Response('<html>Unknown</html>')});
 assert.equal(unknown.status,'error');assert.equal(unknown.price,null);
});
test('consulta pública sem credenciais e retorna fonte',async()=>{
 const quote=await researchCoqueiro('Cimento 50 kg Universal CKG',{useCache:false,fetchImpl:async(url,opts)=>{
   assert.ok(url.startsWith('https://www.lojascoqueiro.com.br/categoria/pesquisar?argumento='));
   assert.equal(opts.headers.cookie,undefined);
   return new Response(html);
 }});
 assert.equal(quote.status,'found');assert.equal(quote.price,31.79);
 assert.ok(quote.url.endsWith('/material-basico/cimento-universal'));
});

import {parseLivenProduct,parseCasaProducts} from '../src/services/competitors.js';
test('Liven: exige produto exato, preço Pix e compra disponível',()=>{
 const url='https://www.livencasa.com/rejunte';
 const html='<h1>Rejunte Acrilico 1kg Marfim - Quartzolit</h1><div class="product-info-main"><div class="price-box"><span class="special-price">Preço Especial R$ 52,81 no Pix</span></div><button class="tocart">Comprar</button></div>';
 assert.equal(parseLivenProduct(html,url,'Rejunte Acrilico 1kg Marfim Quartzolit').price,52.81);
 assert.equal(parseLivenProduct(html,url,'Rejunte Acrilico 5kg Marfim Quartzolit').status,'review');
 assert.equal(parseLivenProduct(html.replace('no Pix',''),url,'Rejunte Acrilico 1kg Marfim Quartzolit').price,null);
 assert.equal(parseLivenProduct(html.replace('class="tocart"',''),url,'Rejunte Acrilico 1kg Marfim Quartzolit').price,null);
});
test('Casa Forte: não exibe zero, produto protegido ou não comprável',()=>{
 const base={name:'Cimento 50kg',permalink:'https://casafortedf.com.br/produto/cimento/',prices:{price:'3290',currency_code:'BRL',currency_minor_unit:2,price_range:null},is_in_stock:true,is_purchasable:true,add_to_cart:{minimum:1}};
 assert.equal(parseCasaProducts([base])[0].price,32.9);
 assert.equal(parseCasaProducts([{...base,prices:{...base.prices,price:'0'}}])[0].price,null);
 assert.equal(parseCasaProducts([{...base,is_purchasable:false}])[0].price,null);
 assert.equal(parseCasaProducts([{...base,is_password_protected:true}]).length,0);
 assert.equal(parseCasaProducts([{...base,permalink:'https://other.com/produto'}]).length,0);
});

test('exibe preço anunciado de candidato compatível sem confirmar automaticamente',()=>{
 const offers=[{name:'ARGAMASSA QUARTZOLIT PORCELANATO CINZA (SUBSTITUI AC3 INTERNO) 20KG',url:'https://www.lojascoqueiro.com.br/argamassa',price:19.90,status:'found'}];
 const q=matchOffer('Argamassa para porcelanato 20kg',offers);
 assert.equal(q.status,'review');assert.equal(q.price,null);assert.equal(q.candidates[0].price,19.9);
 assert.equal(matchOffer('Argamassa para porcelanato 25kg',offers).status,'not_found');
});
test('não confunde materiais, dimensões ou classes explícitas',()=>{
 const o={name:'Bloco de concreto vedacao 09x19x39 sem fundo',url:'https://example.com',price:null,status:'login_required'};
 assert.equal(matchOffer('Bloco de concreto 9 x 19 x 39',[o]).candidates[0].status,'login_required');
 assert.equal(matchOffer('Bloco cerâmico 9x19x39',[o]).status,'not_found');
 assert.equal(matchOffer('Bloco de concreto 9x19x29',[o]).status,'not_found');
 assert.equal(matchOffer('Bloco de concreto estrutural 9x19x39',[o]).status,'not_found');
 assert.equal(matchOffer('Cimento CP III 50kg Ciplan',parseCoqueiro(html)).candidates?.some(c=>c.name.includes('CIPLAN'))??false,false);
});
test('diferencia alternativa de marca sem preencher comparativo',()=>{
 const q=matchOffer('Cimento CP II 50kg Votoran',parseCoqueiro(html));
 assert.equal(q.status,'review');assert.equal(q.price,null);
 assert.ok(q.candidates.every(c=>c.kind==='alternative'));
 assert.ok(q.candidates.some(c=>c.price===31.79));
 assert.equal(matchOffer('Cimento CP II 25kg Votoran',parseCoqueiro(html)).status,'not_found');
});
test('tenta busca reduzida quando catálogo não retorna descrição completa',async()=>{
 let calls=0;
 const result=await researchCoqueiro('Cimento 50 kg Universal CKG',{useCache:false,fetchImpl:async()=>{
   calls++;return new Response(calls===1?'Nenhum produto encontrado':html);
 }});
 assert.equal(result.price,31.79);assert.ok(calls>1&&calls<=3);
});

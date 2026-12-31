import test from 'node:test';
import assert from 'node:assert/strict';
import {parsePrice,safeURL,makeEntry,counts,restore,exportCsv,searchLink,stores,entryKey} from '../src/research.ts';
import type {Session} from '../src/research.ts';

const session=():Session=>({version:1,phase:'research',fileName:'teste.csv',products:[{id:1,name:'Cimento 50kg',category:'Sacaria',obramax:35},{id:2,name:'Bloco 9x19x19',category:'Blocos',obramax:2}],selected:['coqueiro','leroy'],startedAt:new Date().toISOString(),entries:{},drafts:{}});
test('valida preços brasileiros sem aceitar zero, negativos ou texto',()=>{
 assert.equal(parsePrice('R$ 1.234,56'),1234.56);
 assert.equal(parsePrice('19,90'),19.9);
 assert.equal(parsePrice('19.90'),19.9);
 for(const raw of ['0','-1','abc','15,999','', 'Infinity'])assert.equal(parsePrice(raw),null);
});
test('links são gerados por produto e domínio, sem transmitir preço',()=>{
 const url=new URL(searchLink(session().products[0],stores[1]));
 assert.equal(url.hostname,'www.google.com');
 assert.match(url.searchParams.get('q')!,/Cimento 50kg site:campeaodaconstrucao.com.br Brasília DF/);
 assert.ok(!url.searchParams.get('q')!.includes('35'));
 assert.equal(safeURL('javascript:alert(1)'),null);
 assert.equal(safeURL('https://example.com/x'),'https://example.com/x');
});
test('preço registrado e ausências contam como concluídos sem preço fictício',()=>{
 const s=session();
 s.entries[entryKey(1,'coqueiro')]=makeEntry('price',{price:'29,90',note:'Pix',url:'https://example.com/item'})!;
 s.entries[entryKey(2,'coqueiro')]=makeEntry('no_price',{price:'',note:'',url:''})!;
 assert.deepEqual(counts(s),{total:4,done:2,prices:1,pending:2,unavailable:1});
 assert.equal(counts(s,'coqueiro').pending,0);
 assert.equal(s.entries[entryKey(2,'coqueiro')].price,null);
 assert.equal(makeEntry('price',{price:'0',note:'',url:''}),null);
});
test('restaura sessão, impede resultado com pendências e rejeita link inseguro',()=>{
 const s=session();s.phase='results';
 assert.equal(restore(JSON.stringify(s))?.phase,'research');
 assert.deepEqual(restore(JSON.stringify(session()))?.products,session().products);
 assert.equal(restore('not-json'),null);
 s.entries[entryKey(1,'coqueiro')]={status:'price',price:30,note:'',url:'javascript:alert(1)',checkedAt:''};
 assert.equal(restore(JSON.stringify(s)),null);
});
test('CSV simples e detalhado, inclui status e protege fórmulas',()=>{
 const s=session();s.products[0].name='=HYPERLINK("mal")';
 s.entries[entryKey(1,'coqueiro')]=makeEntry('price',{price:'29,90',note:'Pix',url:'https://example.com/item'})!;
 s.entries[entryKey(2,'coqueiro')]=makeEntry('not_found',{price:'',note:'',url:''})!;
 const csv=exportCsv(s);
 assert.match(csv,/"Produto";"Categoria";"Preço Obramax";"Lojas Coqueiro";"Leroy Merlin"/);
 assert.match(csv,/29,90/);
 assert.match(csv,/Não encontrado/);
 assert.ok(csv.includes("'=HYPERLINK"));
 assert.match(exportCsv(s,true),/https:\/\/example.com\/item/);
});

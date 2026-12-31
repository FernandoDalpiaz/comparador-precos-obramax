export type Product = {id:number; name:string; category:string; obramax:number|null};
export const stores = [
 {key:'coqueiro',name:'Lojas Coqueiro',domain:'lojascoqueiro.com.br',url:'https://www.lojascoqueiro.com.br/',direct:'https://www.lojascoqueiro.com.br/categoria/pesquisar?argumento='},
 {key:'campeao',name:'Campeão da Construção',domain:'campeaodaconstrucao.com.br',url:'https://www.campeaodaconstrucao.com.br/'},
 {key:'leroy',name:'Leroy Merlin',domain:'leroymerlin.com.br',url:'https://www.leroymerlin.com.br/'},
 {key:'demacol',name:'Demacol',domain:'demacol.com.br',url:'https://www.demacol.com.br/produtos'},
 {key:'soreparos',name:'Só Reparos',domain:'soreparos.com.br',url:'https://soreparos.com.br/'},
 {key:'casaforte',name:'Casa Forte DF',domain:'casafortedf.com.br',url:'https://casafortedf.com.br/'},
 {key:'liven',name:'Liven Casa (online)',domain:'livencasa.com',url:'https://www.livencasa.com/'}
] as const;
export type Store=typeof stores[number];
export type StoreKey=Store['key'];
export type Status='price'|'not_found'|'no_price'|'not_comparable';
export type Entry={status:Status;price:number|null;note:string;url:string;checkedAt:string};
export type Draft={price:string;note:string;url:string};
export type Phase='setup'|'research'|'results';
export type Session={version:1;phase:Phase;fileName:string;products:Product[];selected:StoreKey[];entries:Record<string,Entry>;drafts:Record<string,Draft>;startedAt:string;finishedAt?:string};
export const statusLabels:Record<Status,string>={price:'Preço registrado',not_found:'Não encontrado',no_price:'Sem preço disponível',not_comparable:'Produto não equivalente'};
export const storageKey='comparador-obramax-manual-v3';
export const entryKey=(id:number,key:StoreKey)=>id+':'+key;
export const money=(value:number|null|undefined)=>value==null?'—':value.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
export const amount=(value:number|null|undefined)=>value==null?'':value.toFixed(2).replace('.',',');
export const searchLink=(product:Product,store:Store)=>'https://www.google.com/search?q='+encodeURIComponent(product.name+' site:'+store.domain+(store.key==='liven'?'':' Brasília DF'));
export function directLink(product:Product,store:Store) {
 return 'direct' in store?store.direct+encodeURIComponent(product.name):store.url;
}
export function parsePrice(raw:string):number|null{
 const value=raw.trim().replace(/^R\$\s*/i,'').replace(/\s/g,'');
 let number:string;
 if(/^\d+(?:,\d{1,2})?$/.test(value)||/^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(value))number=value.replace(/\./g,'').replace(',','.');
 else if(/^\d+\.\d{1,2}$/.test(value))number=value;
 else return null;
 const n=Number(number);
 return Number.isFinite(n)&&n>0&&Number.isSafeInteger(Math.round(n*100))?Math.round(n*100)/100:null;
}
export function safeURL(value:string):string|null{
 if(!value.trim())return '';
 try{const u=new URL(value.trim());return (u.protocol==='https:'||u.protocol==='http:')&&!u.username&&!u.password?u.href:null;}catch{return null;}
}
export function makeEntry(status:Status,draft:Draft):Entry|null{
 const url=safeURL(draft.url);
 const price=status==='price'?parsePrice(draft.price):null;
 if(url===null||(status==='price'&&price===null))return null;
 return {status,price,note:draft.note.trim(),url,checkedAt:new Date().toISOString()};
}
export function counts(session:Session,store?:StoreKey) {
 const keys=store?[store]:session.selected;
 let done=0,prices=0;
 for(const p of session.products)for(const key of keys){
   const e=session.entries[entryKey(p.id,key)];
   if(e){done++;if(e.status==='price')prices++;}
 }
 const total=session.products.length*keys.length;
 return {total,done,prices,pending:total-done,unavailable:done-prices};
}
export function restore(raw:string|null):Session|null{
 if(!raw)return null;
 try{
  const s:Session=JSON.parse(raw);
  if(s.version!==1||!['setup','research','results'].includes(s.phase)||!Array.isArray(s.products)||!s.products.length||!Array.isArray(s.selected)||!s.selected.every(k=>stores.some(t=>t.key===k))||new Set(s.selected).size!==s.selected.length||typeof s.fileName!=='string'||typeof s.startedAt!=='string'||!s.entries||!s.drafts)return null;
  const ids=new Set<number>();
  for(const p of s.products){
   if(!Number.isSafeInteger(p.id)||ids.has(p.id)||typeof p.name!=='string'||!p.name.trim()||typeof p.category!=='string'||!(p.obramax===null||(Number.isFinite(p.obramax)&&p.obramax>0)))return null;
   ids.add(p.id);
  }
  for(const [key,e] of Object.entries(s.entries)){
   if(!s.products.some(p=>s.selected.some(t=>entryKey(p.id,t)===key))||!e||!Object.prototype.hasOwnProperty.call(statusLabels,e.status)||typeof e.note!=='string'||typeof e.url!=='string'||safeURL(e.url)===null||typeof e.checkedAt!=='string'||!(e.status==='price'?typeof e.price==='number'&&Number.isFinite(e.price)&&e.price>0:e.price===null))return null;
  }
  for(const d of Object.values(s.drafts))if(!d||typeof d.price!=='string'||typeof d.note!=='string'||typeof d.url!=='string')return null;
  if(s.phase!=='setup'&&!s.selected.length)return {...s,phase:'setup'};
  if(s.phase==='results'&&counts(s).pending>0)return {...s,phase:'research',finishedAt:undefined};
  return s;
 }catch{return null;}
}
export function exportCsv(session:Session,details=false):string{
 const selected=stores.filter(s=>session.selected.includes(s.key));
 const cols=['Produto','Categoria','Preço Obramax',...selected.flatMap(s=>details?[s.name,s.name+' - situação',s.name+' - fonte',s.name+' - observações',s.name+' - consulta']:[s.name])];
 const rows=session.products.map(p=>[p.name,p.category,amount(p.obramax),...selected.flatMap(s=>{
  const e=session.entries[entryKey(p.id,s.key)];
  const value=e?.status==='price'?amount(e.price):e?statusLabels[e.status]:'Pendente';
  return details?[e?.status==='price'?amount(e.price):'',e?statusLabels[e.status]:'Pendente',e?.url??'',e?.note??'',e?.checkedAt??'']:[value];
 })]);
 const quote=(v:string)=>'"'+(/^[=+@\-\t\r\n]/.test(v.trimStart())?"'"+v:v).replaceAll('"','""')+'"';
 return '\ufeff'+[cols,...rows].map(row=>row.map(quote).join(';')).join('\r\n');
}

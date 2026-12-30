import { timingSafeEqual } from 'node:crypto';

export const INDEX_DOMAINS = Object.freeze({
  campeao:'campeaodaconstrucao.com.br',
  leroy:'leroymerlin.com.br',
  demacol:'demacol.com.br',
  soreparos:'soreparos.com.br'
});
const cache = new Map();
let cooldownUntil=0;
let calls=[];
export const indexEnabled=()=>Boolean(process.env.SERPAPI_KEY&&process.env.SEARCH_ACCESS_CODE);
export function validAccess(code){
 const expected=Buffer.from(process.env.SEARCH_ACCESS_CODE||'');
 const actual=Buffer.from(typeof code==='string'?code:'');
 return expected.length>0&&actual.length===expected.length&&timingSafeEqual(actual,expected);
}
export function parseIndexed(data,domain){
 if(!Array.isArray(data?.organic_results))return [];
 const results=[];
 for(const item of data.organic_results){
  if(typeof item?.link!=='string'||typeof item?.title!=='string')continue;
  try{
   const u=new URL(item.link);
   if(u.protocol!=='https:'||u.hostname.replace(/^www\./,'')!==domain||u.username||u.password)continue;
   if(results.some(r=>r.url===u.href))continue;
   results.push({name:item.title.slice(0,250),url:u.href,snippet:typeof item.snippet==='string'?item.snippet.slice(0,450):''});
  }catch{}
  if(results.length>=5)break;
 }
 return results;
}
export async function researchIndexed(query,key,{fetchImpl=fetch,apiKey=process.env.SERPAPI_KEY,useCache=true}={}){
 const domain=Object.hasOwn(INDEX_DOMAINS,key)?INDEX_DOMAINS[key]:null;
 if(!domain||!apiKey)throw new Error('Pesquisa indexada não configurada.');
 const id=key+'|'+query.toLowerCase().trim();
 const now=Date.now();
 const base={price:null,checkedAt:new Date().toISOString(),condition:'Trecho de índice externo; preço, produto, data e unidade física devem ser conferidos.'};
 const prior=cache.get(id);
 if(useCache&&prior?.expires>now)return {...prior.quote,cached:true};
 if(useCache&&now<cooldownUntil)return {...base,status:'blocked',message:'Pesquisa indexada temporariamente indisponível.'};
 calls=calls.filter(t=>now-t<30*24*60*60*1000);
 if(useCache&&(calls.length>=250||calls.filter(t=>now-t<3600000).length>=50))return {...base,status:'error',message:'Limite local de pesquisas indexadas atingido.'};
 const url=new URL('https://serpapi.com/search.json');
 url.search=new URLSearchParams({engine:'google',q:query+' site:'+domain+' Brasília',gl:'br',hl:'pt-br',api_key:apiKey}).toString();
 try{
   if(useCache)calls.push(now);
   const r=await fetchImpl(url,{headers:{accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(20000)});
   if([401,403,429].includes(r.status)){if(useCache)cooldownUntil=now+15*60*1000;return {...base,status:'blocked',message:'Serviço de índice recusou a consulta (HTTP '+r.status+').'};}
   if(!r.ok)throw new Error();
   const data=await r.json();
   if(data.error)throw new Error();
   const candidates=parseIndexed(data,domain);
   const quote={...base,status:candidates.length?'indexed':'not_found',candidates};
   if(useCache){if(cache.size>=500)cache.delete(cache.keys().next().value);cache.set(id,{quote,expires:now+24*60*60*1000});}
   return quote;
 }catch{return {...base,status:'error',message:'Não foi possível consultar o índice.'};}
}

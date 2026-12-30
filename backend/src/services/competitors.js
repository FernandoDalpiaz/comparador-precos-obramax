import { load } from 'cheerio';
import { parseObramaxPrice } from './manual-price.js';

export const STORES = [
  {key:'coqueiro',name:'Lojas Coqueiro',url:'https://www.lojascoqueiro.com.br/',active:true},
  {key:'campeao',name:'Campeão da Construção',url:'https://www.campeaodaconstrucao.com.br/',active:false,reason:'Acesso recusado ao catálogo (HTTP 403 no teste).'},
  {key:'leroy',name:'Leroy Merlin',url:'https://www.leroymerlin.com.br/',active:false,reason:'Acesso recusado ao catálogo (HTTP 403 no teste).'},
  {key:'demacol',name:'Demacol',url:'https://www.demacol.com.br/produtos',active:false,reason:'Acesso recusado ao catálogo (HTTP 406 no teste).'},
  {key:'soreparos',name:'Só Reparos',url:'https://soreparos.com.br/',active:false,reason:'Fonte pública de preços da unidade ainda não validada.'},
  {key:'casaforte',name:'Casa Forte DF',url:'https://casafortedf.com.br/',active:true},
  {key:'liven',name:'Liven Casa (Grupo Só Reparos)',url:'https://www.livencasa.com/',active:true}
];
const COQUEIRO = STORES[0].url;
const normalize = text => String(text??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase()
  .replace(/\b(cp|ac)[\s-]*(iii|ii|iv|i|v)\b/g,'$1$2')
  .replace(/(\d)\s*(kg|g|mm|cm|ml|m2|m|lt|l|w|v)\b/g,'$1$2')
  .replace(/(\d),(\d)/g,'$1.$2')
  .replace(/\b(\d+(?:\.\d+)?)(?:\s*[x×]\s*(\d+(?:\.\d+)?))(?:\s*[x×]\s*(\d+(?:\.\d+)?))?/g,(_,a,b,c)=>[a,b,c].filter(x=>x!==undefined).map(Number).join('x'))
  .match(/\d+(?:\.\d+)?(?:x\d+(?:\.\d+)?)+|\d+(?:\.\d+)?[a-z]+|[a-z0-9]+(?:\.[0-9]+)?/g)?.filter(t=>!['de','da','do','das','dos','para','com','e','a','o'].includes(t))??[];
const canonical = s=>normalize(s).sort().join(' ');

function urlFrom(href) {
  if(typeof href!=="string" || !href.trim()) return null;
  try { const url=new URL(href,COQUEIRO); return url.origin===new URL(COQUEIRO).origin && url.pathname!=='/' ? url.href : null; }
  catch { return null; }
}

// Preços escondidos por login não são extraídos de scripts, dataLayer ou metadados.
export function parseCoqueiro(html) {
  const $=load(html);
  const results = new Map();
  $('.container-mercadoria').each((_,element)=>{
    const card=$(element);
    const title=card.find('.titulo-categoria-produto').first();
    const name=title.text().replace(/\s+/g,' ').trim();
    const url=urlFrom(title.closest('a').attr('href') || card.find('a[href]').first().attr('href'));
    if(!name || !url) return;
    const text=card.text().replace(/\s+/g,' ').trim();
    const code=text.match(/Cód\.:\s*(\d+)/i)?.[1]??null;
    const requiresLogin=/fazer login para ver o pre[cç]o|fa[cç]a login para ver o pre[cç]o/i.test(text);
    let price=null;
    if(!requiresLogin && !/produto indispon[ií]vel|sem estoque/i.test(text)){
      card.find('span[title]').each((_,span)=>{
        const match=$(span).attr('title')?.match(/Por\s+R\$\s*([\d.,]+)\s+[aáà]\s+vista/i);
        // Exige que o valor e a condição também estejam visíveis no próprio cartão.
        if(match && $(span).text().includes(match[1]) && /[aáà]\s+vista/i.test($(span).text())) price=parseObramaxPrice(match[1]);
      });
    }
    const result={name,url,code,price,status:requiresLogin?'login_required':price!==null?'found':'no_public_price'};
    const prev=results.get(url);
    if(!prev || (prev.price===null && result.price!==null)) results.set(url,result);
  });
  return [...results.values()];
}

const families=['cimento','argamassa','bloco','rejunte','canaleta','tijolo','telha','tinta','impermeabilizante','areia','brita','massa','placa','perfil','tubo','parafuso'];
const brands=['votoran','votorantim','campeao','ciplan','quartzolit','precon','ckg','csn','tocantins','itau','vedacit','viapol','sika','fortlev','tigre','amanco','bosch','makita','cortag'];
const details=['ceramico','concreto','porcelanato','assentamento','revestimento','estrutural','vedacao','branco','branca','cinza','interno','externo','ac1','ac2','ac3'];
const fold=s=>String(s??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
function dimensions(s){
 return [...fold(s).replace(/(\d),(\d)/g,'$1.$2').matchAll(/\b(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)(?:\s*[x×]\s*(\d+(?:\.\d+)?))?/g)].map(m=>m.slice(1,4).filter(x=>x!==undefined).map(Number).join('x'));
}
const quantities=words=>words.filter(w=>/^\d+(?:\.\d+)?(?:kg|g|ml|l|lt|mm|cm|m|m2)$/.test(w));
const unique=xs=>[...new Set(xs)];
function candidateRank(query,offer){
 const qw=normalize(query),ow=normalize(offer.name);
 const qset=new Set(qw),oset=new Set(ow);
 const family=qw.find(w=>families.includes(w));
 // Termos genéricos podem aparecer em acessórios (ex.: disco para porcelanato).
 if(family&&ow.find(w=>families.includes(w))!==family)return null;
 if(family&&ow.indexOf(family)>2)return null;
 if(!family&&(!qw.length||!qw.every(w=>oset.has(w))))return null;
 if(family==='cimento'&&ow.some(w=>['cer','ceramica','porcelanato','telha','tinta','cor','revestimento'].includes(w)))return null;
 if(family==='bloco'&&ow.includes('espuma'))return null;
 const wantedQty=quantities(qw),offeredQty=quantities(ow);
 if(wantedQty.some(w=>!offeredQty.includes(w)))return null;
 const wantedDim=dimensions(query),offeredDim=dimensions(offer.name);
 if(wantedDim.some(w=>!offeredDim.includes(w)))return null;
 // Nunca misturar materiais diferentes ou classificações explicitamente conflitantes.
 for(const pair of [['ceramico','concreto'],['estrutural','vedacao'],['ac1','ac2','ac3'],['cpi','cpii','cpiii','cpiv','cpv'],['branco','cinza'],['branca','cinza']]){
   const a=pair.find(w=>qset.has(w)),b=pair.find(w=>oset.has(w));
   if(a&&b&&a!==b)return null;
 }
 // Aplicação declarada é obrigatória para argamassa e materiais especializados.
 if(family==='argamassa'&&qw.filter(w=>['porcelanato','assentamento','revestimento','chapisco','refratario','impermeavel','polimerica'].includes(w)).some(w=>!oset.has(w)))return null;
 if(family==='bloco'&&qw.filter(w=>['concreto','ceramico','estrutural','vedacao'].includes(w)).some(w=>!oset.has(w)))return null;
 const missing=unique(qw.filter(w=>!oset.has(w)&&!/^\d+(?:x\d+)+$/.test(w)));
 const allTerms=missing.length===0;
 const requestedBrands=qw.filter(w=>brands.includes(w));
 const missingBrand=requestedBrands.some(w=>!oset.has(w));
 // Sem especificação de família, manter busca por todos os termos. Sem medida
 // nem marca, só apresentar alternativas que contenham todos os termos.
 if(!allTerms&&!wantedQty.length&&!wantedDim.length&&!requestedBrands.length)return null;
 const overlap=qw.filter(w=>oset.has(w)).length;
 if(!allTerms&&overlap<2)return null;
 const score=overlap*10+(allTerms?50:0)-(missingBrand?30:0);
 return {score,kind:missingBrand?'alternative':'review',reason:missingBrand?'Marca diferente ou não identificada; não é o mesmo SKU.':allTerms?'Descrição adicional no catálogo; confira todas as especificações.':'Descrição aproximada; confira marca, classe e aplicação.'};
}
export function matchOffer(query, offers) {
 const exact=offers.filter(o=>canonical(o.name)===canonical(query));
 if(exact.length===1)return exact[0];
 const ranked=(exact.length?exact:offers).map(o=>({o,rank:candidateRank(query,o)})).filter(x=>x.rank).sort((a,b)=>b.rank.score-a.rank.score);
 if(ranked.length)return {status:'review',price:null,candidates:ranked.slice(0,5).map(({o,rank})=>({name:o.name,url:o.url,code:o.code,price:o.price??null,status:o.status,condition:o.condition,kind:rank.kind,reason:rank.reason}))};
 return {status:'not_found',price:null};
}
export function searchVariants(query){
 const words=normalize(query);
 const family=words.find(w=>families.includes(w));
 const base=query.trim();
 const qualifiers=words.filter(w=>details.includes(w)||brands.includes(w)||quantities([w]).length||/^cp(?:i|ii|iii|iv|v)$/.test(w));
 const dims=dimensions(query);
 // Preserva marca, aplicação, peso e dimensões antes de reduzir a consulta.
 const focused=family?[family,...unique([...qualifiers,...dims])].join(' '):words.slice(0,5).join(' ');
 const broad=family||words.slice(0,2).join(' ');
 return unique([base.length<=50?base:focused,focused,broad].map(s=>s.trim()).filter(Boolean)).slice(0,3);
}

let cooldownUntil=0;
const cache=new Map();
const SEARCH=COQUEIRO+'categoria/pesquisar?argumento=';
const cacheTime=5*60*1000;
export async function researchCoqueiro(query, {fetchImpl=fetch, useCache=true}={}) {
  const now=Date.now();
  const key=canonical(query);
  const cached=cache.get(key);
  if(useCache && cached && cached.expires>now) return {...cached.quote,cached:true};
  const searchUrl=SEARCH+encodeURIComponent(query.trim().slice(0,50));
  if(useCache && now<cooldownUntil) return {status:'blocked',price:null,url:searchUrl,message:'Fonte temporariamente indisponível; novas consultas suspensas.',checkedAt:new Date().toISOString()};
  let quote;
  try {
    const offers=new Map();
    let match={status:'not_found',price:null};
    for(const variant of searchVariants(query)){
      const response=await fetchImpl(SEARCH+encodeURIComponent(variant.slice(0,50)),{headers:{accept:'text/html'},redirect:'error',signal:AbortSignal.timeout(12000)});
      if([401,403,406,429].includes(response.status)){
        if(useCache) cooldownUntil=Date.now()+15*60*1000;
        return {status:'blocked',price:null,url:searchUrl,message:'Catálogo recusou a consulta (HTTP '+response.status+').',checkedAt:new Date().toISOString()};
      }
      if(!response.ok)throw new Error('HTTP '+response.status);
      const html=await response.text();
      if(!html.includes('container-mercadoria')&&!/nenhum produto|nenhuma mercadoria|nenhum resultado|não (foi|foram) encontrad/i.test(html))throw new Error('Estrutura do catálogo não reconhecida.');
      for(const offer of parseCoqueiro(html))offers.set(offer.url,offer);
      match=matchOffer(query,[...offers.values()]);
      if(match.status!=='not_found'&&(!match.candidates||match.candidates.some(c=>c.kind!=='alternative')))break;
    }
    quote={...match,checkedAt:new Date().toISOString(),condition:'Preço online à vista; frete, estoque e loja física não confirmados.'};
    if(!quote.url) quote.url=searchUrl;
  } catch(error) {
    return {status:'error',price:null,url:searchUrl,message:error instanceof Error?error.message:'Falha de consulta',checkedAt:new Date().toISOString()};
  }
  if(useCache){
    if(cache.size>=500) cache.delete(cache.keys().next().value);
    cache.set(key,{quote,expires:now+cacheTime});
  }
  return quote;
}

export async function researchCompetitors(query) {
  const [coqueiro,liven,casaforte]=await Promise.all([researchCoqueiro(query),cachedOther('liven',query,researchLiven),cachedOther('casaforte',query,researchCasa)]);
  return {coqueiro,liven,casaforte};
}

const LIVEN='https://www.livencasa.com';
const CASA='https://casafortedf.com.br';
const stamp=()=>new Date().toISOString();
const safeStoreURL=(value,base)=>{
  try{const u=new URL(value);return u.protocol==='https:'&&u.hostname.replace(/^www\./,'')===new URL(base).hostname.replace(/^www\./,'')?u.href:null;}catch{return null;}
};
const blockedStatus=s=>[401,403,406,429].includes(s);
const delayUntil={liven:0,casaforte:0};
let sitemapCache=null;
let loadingSitemap=null;
const otherCache=new Map();

async function getPublic(url,{fetchImpl=fetch,timeout=15000,type='text/html',key}={}){
 const response=await fetchImpl(url,{headers:{accept:type},redirect:'error',signal:AbortSignal.timeout(timeout)});
 if(blockedStatus(response.status)){if(key) delayUntil[key]=Date.now()+15*60*1000;throw Object.assign(new Error('HTTP '+response.status),{blocked:true});}
 if(!response.ok) throw new Error('HTTP '+response.status);
 return response;
}
async function getLivenIndex(){
 if(sitemapCache?.expires>Date.now()) return sitemapCache.urls;
 if(!loadingSitemap){
  loadingSitemap=(async()=>{
   const r=await getPublic(LIVEN+'/media/sitemap/sitemap.xml',{type:'application/xml',key:'liven'});
   const text=await r.text();
   const maps=[...text.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]).filter(u=>u.startsWith(LIVEN+'/media/sitemap/sitemap_products-')&&u.endsWith('.xml'));
   if(!maps.length||maps.length>8) throw new Error('Índice de produtos não reconhecido.');
   const urls=[];
   for(const u of maps){
    const xml=await (await getPublic(u,{type:'application/xml',key:'liven',timeout:25000})).text();
    if(xml.length>20000000)throw new Error('Índice excede limite de tamanho.');
    for(const m of xml.matchAll(/<url>\s*<loc>([^<]+)<\/loc>/g)){
      const link=safeStoreURL(m[1].replace(/&amp;/g,'&'),LIVEN);
      if(link&&!new URL(link).search) urls.push(link);
    }
   }
   if(!urls.length)throw new Error('Índice de produtos vazio.');
   sitemapCache={urls:[...new Set(urls)],expires:Date.now()+24*60*60*1000};
   return sitemapCache.urls;
  })().finally(()=>{loadingSitemap=null;});
 }
 return loadingSitemap;
}
export function parseLivenProduct(html,url,query){
 const $=load(html);
 const name=$('h1').first().text().replace(/\s+/g,' ').trim();
 if(!name) return {status:'error',price:null,url,message:'Página de produto não reconhecida.'};
 if(canonical(query)!==canonical(name))return {status:'review',price:null,url,candidates:[{name,url}]};
 const main=$('.product-info-main').first();
 const text=main.text().replace(/\s+/g,' ');
 const pix=main.find('.price-box .special-price').first();
 const matches=pix.text().match(/R\$\s*([\d.,]+)/i);
 const hasBuy=main.find('button.tocart').length>0&&!/produto indispon[ií]vel|fora de estoque/i.test(text);
 const price=matches && /no\s+pix/i.test(pix.text()) && hasBuy ?parseObramaxPrice(matches[1]):null;
 return {name,url,price,status:price===null?'no_public_price':'found',condition:'Liven Casa: oferta online no Pix; frete, estoque local e preço na Só Reparos física não confirmados.'};
}
async function researchLiven(query){
 const checkedAt=stamp();
 if(Date.now()<delayUntil.liven)return {status:'blocked',price:null,checkedAt,url:LIVEN,message:'Fonte temporariamente indisponível.'};
 try{
  const urls=await getLivenIndex();
  const slug=u=>decodeURIComponent(new URL(u).pathname.split('/').filter(Boolean).at(-1)||'');
  const exact=urls.filter(u=>canonical(slug(u))===canonical(query));
  if(exact.length===1){
    const html=await (await getPublic(exact[0],{key:'liven'})).text();
    const name=load(html)('h1').first().text().trim();
    if(!name)return {status:'error',price:null,url:exact[0],checkedAt,message:'Página de produto não reconhecida.'};
    const match=matchOffer(query,[parseLivenProduct(html,exact[0],name)]);
    return {...match,checkedAt,url:match.url??exact[0]};
  }
  const first=normalize(query).find(w=>families.includes(w))??normalize(query)[0];
  const shortlist=matchOffer(query,urls.filter(u=>first&&normalize(slug(u)).includes(first)).map(u=>({name:slug(u).replace(/-/g,' '),url:u,price:null})));
  if(shortlist.status==='not_found')return {...shortlist,checkedAt,url:LIVEN};
  const candidates=shortlist.candidates??(shortlist.url?[shortlist]:[]);
  // No máximo duas páginas de produto; o restante permanece como link.
  const enriched=[];
  for(const candidate of candidates.slice(0,2)){
    const html=await (await getPublic(candidate.url,{key:'liven'})).text();
    const $=load(html),name=$('h1').first().text().trim();
    if(!name)continue;
    const offer=parseLivenProduct(html,candidate.url,name);
    enriched.push(offer);
  }
  const match=matchOffer(query,[...enriched,...candidates.slice(2)]);
  return {...match,checkedAt,url:match.url??LIVEN};

 }catch(e){return {status:e.blocked?'blocked':'error',price:null,checkedAt,url:LIVEN,message:e.message};}
}

export function parseCasaProducts(data){
 if(!Array.isArray(data))throw new Error('Catálogo não reconhecido.');
 return data.filter(p=>p&&!p.is_password_protected&&typeof p.name==='string'&&safeStoreURL(p.permalink,CASA)).map(p=>{
  const cents=p.prices?.price;
  const price=typeof cents==='string'&&/^\d+$/.test(cents)&&p.prices.currency_code==='BRL'&&p.prices.currency_minor_unit===2&&p.prices.price_range==null&&p.is_in_stock===true&&p.is_purchasable===true&&p.add_to_cart?.minimum===1 ?Number(cents)/100:null;
  const valid=Number.isFinite(price)&&price>0;
  return {name:p.name,url:safeStoreURL(p.permalink,CASA),code:String(p.sku||p.id||''),price:valid?price:null,status:valid?'found':'no_public_price',condition:'Preço anunciado online; confirme condições, disponibilidade local e frete.'};
 });
}
async function researchCasa(query){
 if(Date.now()<delayUntil.casaforte)return {status:'blocked',price:null,url:CASA,checkedAt:stamp()};
 try{
  const offers=new Map();
  let match={status:'not_found',price:null};
  for(const variant of searchVariants(query)){
    const url=CASA+'/wp-json/wc/store/v1/products?search='+encodeURIComponent(variant)+'&per_page=20';
    const r=await getPublic(url,{type:'application/json',key:'casaforte',timeout:10000});
    for(const offer of parseCasaProducts(await r.json()))offers.set(offer.url,offer);
    match=matchOffer(query,[...offers.values()]);
    if(match.status!=='not_found'&&(!match.candidates||match.candidates.some(c=>c.kind!=='alternative')))break;
  }
  return {...match,checkedAt:stamp(),url:match.url??CASA};
 }catch(e){return {status:e.blocked?'blocked':'error',price:null,url:CASA,checkedAt:stamp(),message:e.message};}
}
async function cachedOther(key,query,research){
 const id=key+'|'+canonical(query);
 const prior=otherCache.get(id);
 if(prior?.expires>Date.now())return {...prior.quote,cached:true};
 const quote=await research(query);
 if(!['error','blocked'].includes(quote.status)){
   if(otherCache.size>=1000)otherCache.delete(otherCache.keys().next().value);
   otherCache.set(id,{quote,expires:Date.now()+5*60*1000});
 }
 return quote;
}

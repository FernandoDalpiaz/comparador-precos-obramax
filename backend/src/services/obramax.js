// Consulta pública de catálogo e cotação VTEX (sem criar pedido/carrinho).
export const SELLER = 'lojaobramax1027';
export const POSTAL_CODE = '71200100';
const ORIGIN = 'https://www.obramax.com.br';
const STOP = new Set(['de','da','do','das','dos','para','com','e','a','o']);
const tokens = value => String(value ?? '').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase()
  .replace(/\b(cp|ac)\s+(i{1,3}|iv|v)\b/g,'$1$2')
  .replace(/(\d)\s+(kg|mm|cm|ml|m2|m|l)\b/g,'$1$2')
  .replace(/(\d),(\d)/g,'$1.$2')
  .match(/[a-z0-9]+(?:\.[0-9]+)?/g)?.filter(t=>!STOP.has(t)) ?? [];
const canonical = s => tokens(s).sort().join(' ');
const safeLink = p => {
  try { const u = new URL(p.link || '/' + p.linkText + '/p', ORIGIN);
    return u.origin === ORIGIN ? u.href : null;
  } catch { return null; }
};
const info = (p,i) => ({
  name: String(i?.nameComplete || p.productName || ''),
  sku: String(i?.itemId || ''), brand: String(p.brand || ''),
  url: safeLink(p), unit: i?.measurementUnit ?? null, unitMultiplier: i?.unitMultiplier ?? null
});
export function matchProduct(query, products) {
  const wanted = tokens(query);
  if (!wanted.length) return {status:'not_found'};
  const skuQuery = /^\d{4,14}$/.test(query.trim());
  const matches = new Map();
  for (const p of products) {
    for (const i of p.items || []) {
      if (!i.itemId) continue;
      const name = i.nameComplete || p.productName || '';
      const words = new Set(tokens(name + ' ' + (p.brand || '')));
      if (skuQuery ? String(i.itemId) === query.trim() : wanted.every(t=>words.has(t))) {
        matches.set(String(i.itemId), {p,i,exact:skuQuery || canonical(name) === canonical(query) || canonical(p.productName) === canonical(query)});
      }
    }
  }
  const all = [...matches.values()];
  const exact = all.filter(m=>m.exact);
  const eligible = exact.length ? exact : all;
  if (!eligible.length) return {status:'not_found'};
  if (eligible.length !== 1) return {status:'ambiguous',candidates:eligible.slice(0,5).map(({p,i})=>info(p,i))};
  return {status:'matched',product:eligible[0].p,item:eligible[0].i};
}
export function validateQuote(data, sku) {
  const items = Array.isArray(data?.items) ? data.items : [];
  const item = items.find(i=>String(i.id)===String(sku) && i.seller===SELLER);
  if (!item) return {status:'unverified',price:null};
  const cents = item.sellingPrice;
  const price = Number.isSafeInteger(cents) && cents > 0 ? cents / 100 : null;
  const facts = {seller:SELLER, availability:item.availability ?? null, unit:item.measurementUnit ?? null,
    unitMultiplier:item.unitMultiplier ?? null};
  // Sem estoque: o valor é apenas informativo; não entra na comparação.
  if (item.availability !== 'available') return {...facts,status:'unavailable',price:null,reportedPrice:price};
  if (price === null) return {...facts,status:'unverified',price:null};
  return {...facts,status:'found',price};
}

export function createObramaxClient({fetchImpl=fetch,timeoutMs=12000}={}) {
  // Cada instância tem cookies próprios, nunca usa HAR, conta, token de usuário ou segredo.
  const cookies = new Map();
  async function request(path,method='GET',body) {
    const headers = {accept:'application/json'};
    if(body !== undefined) headers['content-type']='application/json';
    if(cookies.size) headers.cookie=[...cookies].map(([k,v])=>k+'='+v).join('; ');
    const response = await fetchImpl(ORIGIN + path, {method,headers,
      body:body===undefined?undefined:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(timeoutMs)});
    for(const line of response.headers.getSetCookie?.() || []) {
      const pair=line.split(';')[0], pos=pair.indexOf('=');
      if(pos>0) { const key=pair.slice(0,pos), value=pair.slice(pos+1); if(value) cookies.set(key,value); else cookies.delete(key); }
    }
    if(!response.ok) throw new Error('Obramax respondeu HTTP '+response.status+' em '+path.split('?')[0]);
    return response.json();
  }
  let ready;
  async function initialize() {
    const regions=await request('/api/checkout/pub/regions?country=BRA&postalCode=71200-100&sc=1');
    const region=Array.isArray(regions)&&regions.find(r=>r.sellers?.some(s=>s.id===SELLER));
    if(!region?.id) throw new Error('Brasília SIA não consta na região retornada');
    await request('/api/sessions','POST',{});
    await request('/api/sessions','PATCH',{public:{country:{value:'BRA'},postalCode:{value:POSTAL_CODE},regionId:{value:region.id}}});
    await request('/api/sessions/checkout','POST',{public:{regionId:{value:region.id}}});
  }
  return {
    async search(query) {
      const base={query,checkedAt:new Date().toISOString(),price:null};
      try {
        if(!ready) ready=initialize();
        await ready;
        const isSku=/^\d{4,14}$/.test(query.trim());
        const params=isSku?'fq='+encodeURIComponent('skuId:'+query.trim()):'ft='+encodeURIComponent(query);
        const catalog=await request('/api/catalog_system/pub/products/search?'+params);
        if(!Array.isArray(catalog)) throw new Error('Resposta inesperada do catálogo');
        const match=matchProduct(query,catalog);
        if(match.status!=='matched') return {...base,...match};
        const meta=info(match.product,match.item);
        const sim=await request('/api/checkout/pub/orderForms/simulation?sc=1','POST',{
          items:[{id:meta.sku,quantity:1,seller:SELLER}],postalCode:POSTAL_CODE,country:'BRA'
        });
        return {...base,...meta,...validateQuote(sim,meta.sku),checkedAt:new Date().toISOString()};
      } catch(error) {
        return {...base,status:'error',message:error instanceof Error ? error.message : 'Falha de consulta'};
      }
    }
  };
}

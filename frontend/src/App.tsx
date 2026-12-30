import { useEffect, useMemo, useRef, useState } from 'react';
import { BarChart3, Boxes, FileSpreadsheet, FileUp, Search, RefreshCw, Download, AlertCircle, CheckCircle2, Store, LayoutDashboard, ChevronDown, LoaderCircle } from 'lucide-react';

type Candidate = {name:string;url:string;code?:string|null;snippet?:string;price?:number|null;status?:string;condition?:string;kind?:string;reason?:string};
type Quote = {status:string; price:number|null; name?:string; code?:string|null; url?:string; checkedAt?:string; condition?:string; cached?:boolean; message?:string; candidates?:Candidate[]};
const stores = [
 {key:'coqueiro',name:'Lojas Coqueiro',url:'https://www.lojascoqueiro.com.br/',active:true,reason:''},
 {key:'campeao',name:'Campeão da Construção',url:'https://www.campeaodaconstrucao.com.br/',active:false,reason:'HTTP 403 no teste'},
 {key:'leroy',name:'Leroy Merlin',url:'https://www.leroymerlin.com.br/',active:false,reason:'HTTP 403 no teste'},
 {key:'demacol',name:'Demacol',url:'https://www.demacol.com.br/produtos',active:false,reason:'HTTP 406 no teste'},
 {key:'soreparos',name:'Só Reparos',url:'https://soreparos.com.br/',active:false,reason:'Preço da unidade não validado'},
 {key:'casaforte',name:'Casa Forte DF',url:'https://casafortedf.com.br/',active:true,reason:'Catálogo público; preços nem sempre disponíveis'},
 {key:'liven',name:'Liven Casa (Grupo Só Reparos)',url:'https://www.livencasa.com/',active:true,reason:''}
] as const;
type StoreKey = typeof stores[number]['key'];
type Product = { id:number;name:string;category:string;obramax:number|null;quotes?:Partial<Record<StoreKey,Quote>>;manual?:Partial<Record<StoreKey,Quote>> };
const statusLabels:Record<string,string>={found:'Preço online anunciado',indexed:'Resultado indexado — conferir',manual:'Informado manualmente',approved:'Oferta conferida',alternative:'Alternativa conferida (marca/especificação)',review:'Conferir produto',login_required:'Preço exige login',no_public_price:'Sem preço público',not_found:'Sem correspondência',blocked:'Acesso recusado',error:'Falha na consulta'};
const money = (n: number | null | undefined) => n == null ? '—' : n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const api = `${import.meta.env.VITE_API_URL || '/api'}`;
const getQuote=(p:Product,k:StoreKey)=>p.manual?.[k]??p.quotes?.[k];

function App() {
 const [products,setProducts] = useState<Product[]>([]);
 const [page,setPage] = useState<'results'|'import'>('results');
 const [category,setCategory] = useState('Todas');
 const [query,setQuery] = useState('');
 const [storeFilter,setStoreFilter] = useState('Todas');
 const [indexedEnabled,setIndexedEnabled]=useState(false);
 const [accessCode,setAccessCode]=useState('');
 const [useIndex,setUseIndex]=useState(false);
 useEffect(()=>{fetch(api+'/stores').then(r=>r.json()).then(d=>setIndexedEnabled(d.indexedEnabled===true)).catch(()=>{});},[]);
 const [busy,setBusy] = useState(false);
 const [notice,setNotice] = useState('Importe sua planilha com os preços da Obramax Brasília SIA.');
 const fileRef = useRef<HTMLInputElement>(null);
 const [edit,setEdit]=useState<{id:number;key:StoreKey;value:string;candidate?:Candidate}|null>(null);
 const categories = ['Todas',...Array.from(new Set(products.map(p=>p.category)))];
 const filtered = useMemo(()=>products.filter(p=>(category==='Todas'||p.category===category)&&p.name.toLowerCase().includes(query.toLowerCase())),[products,category,query]);

 async function importFile(file?: File) {
   if(!file) return;
   setBusy(true); setNotice('');
   try {
     const form = new FormData(); form.append('file',file);
     const response = await fetch(`${api}/import`,{method:'POST',body:form});
     const data = await response.json();
     if(!response.ok) throw new Error(data.error || 'Erro ao importar arquivo.');
     setProducts(data.products); setEdit(null); setCategory('Todas'); setQuery(''); setPage('results');
     setNotice(`${data.count} produtos importados de ${data.fileName}. ${data.missingPrices ? data.missingPrices + " sem preço válido; serão exibidos sem comparação." : "Preços Obramax carregados da planilha."}`);
   } catch(e) { setNotice(e instanceof Error ? e.message : 'Falha na importação.'); }
   finally { setBusy(false); if(fileRef.current) fileRef.current.value=''; }
 }
 async function research(){
   if(busy||!products.length) return;
   setBusy(true);setEdit(null);
   let found=0,failed=0;
   let indexAllowed=indexedEnabled&&useIndex&&Boolean(accessCode);
   let indexWarning="";
   try {
     for(let i=0;i<products.length;i++){
       const p=products[i];
       setNotice(`Pesquisando concorrentes · ${i+1}/${products.length} · ${p.name}`);
       try{
         const r=await fetch(`${api}/research`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({products:[{name:p.name}]})});
         const data=await r.json();
         if(!r.ok) throw new Error(data.error||'Falha na consulta');
         const quotes:Partial<Record<StoreKey,Quote>>=data.quotes;
         for(const q of Object.values(quotes)){
           if(q.status==='found')found++;
           if(q.status==='error'||q.status==='blocked')failed++;
         }
         setProducts(ps=>ps.map(x=>x.id===p.id?{...x,quotes:{...x.quotes,...quotes}}:x));
       }catch(e){
         failed++;
         setProducts(ps=>ps.map(x=>x.id===p.id?{...x,quotes:{...x.quotes,...Object.fromEntries(stores.filter(s=>s.active).map(s=>[s.key,{status:'error',price:null,message:e instanceof Error?e.message:'Erro de rede'}]))}}:x));
       }
       if(indexAllowed){
         for(const store of stores.filter(s=>!s.active)){
           setNotice(`Buscando fontes indexadas · ${store.name} · ${i+1}/${products.length}`);
           try{
             const r=await fetch(api+'/index-search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:p.name,store:store.key,accessCode})});
             const d=await r.json();
             if(!r.ok){indexWarning=d.error||'Falha na busca indexada';indexAllowed=false;failed++;break;}
             setProducts(ps=>ps.map(x=>x.id===p.id?{...x,quotes:{...x.quotes,[store.key]:d.quote}}:x));
             if(['error','blocked'].includes(d.quote.status)){failed++;if(d.quote.status==='blocked'||d.quote.message?.includes('Limite local')){indexAllowed=false;indexWarning=d.quote.message||'Índice indisponível';break;}}
           }catch{failed++;break;}
         }
       }
       if(i<products.length-1) await new Promise(resolve=>setTimeout(resolve,750));
     }
     setNotice(`Pesquisa concluída: ${found} preços públicos automáticos; ${failed} falhas ou bloqueios. Resultados indexados e preços manuais exigem conferência. ${indexWarning}`);
   } finally{setBusy(false);}
 }
 function saveManual(){
   if(!edit) return;
   const value=edit.value.trim();
   if(!/^\d+(?:[.,]\d{1,2})?$/.test(value) || !Number.isFinite(Number(value.replace(',','.'))) || Number(value.replace(',','.'))<=0){
     setNotice('Informe um preço positivo, por exemplo 32,90.');return;
   }
   const c=edit.candidate;
   const q:Quote={status:c?(c.kind==='alternative'?'alternative':'approved'):'manual',price:Number(value.replace(',','.')),name:c?.name,url:c?.url,code:c?.code,checkedAt:new Date().toISOString(),condition:c?('Oferta conferida pelo usuário. '+(c.reason??'')+' '+(c.condition??'')):'Conferido e informado pelo usuário'};
   setProducts(ps=>ps.map(p=>p.id===edit.id?{...p,manual:{...p.manual,[edit.key]:q}}:p));setEdit(null);
 }
 function exportCsv() {
   const header = ['Produto','Categoria','Preço Obramax','Fonte Obramax',...stores.flatMap(s=>[s.name,s.name+' - situação',s.name+' - produto',s.name+' - condição',s.name+' - link',s.name+' - data',s.name+' - candidatos',s.name+' - preço alternativa'])];
   const decimal = (v:number|null|undefined) => v == null ? '' : v.toFixed(2).replace('.',',');
   const rows = products.map(p=>[p.name,p.category,decimal(p.obramax),p.obramax!=null?'Planilha':'Sem preço válido',...stores.flatMap(s=>{
     const q=getQuote(p,s.key);return [q?.status==='alternative'?'':decimal(q?.price),q?statusLabels[q.status]??q.status:s.active?'Não pesquisado':'Pendente',q?.name??'',q?.condition??'',q?.url??'',q?.checkedAt??'',p.quotes?.[s.key]?.candidates?.map(c=>[c.name,c.price!=null?'Preço anunciado '+money(c.price):'',c.status?statusLabels[c.status]??c.status:'',c.reason,c.url,c.snippet].filter(Boolean).join(' | ')).join(' / ')??'',q?.status==='alternative'?decimal(q.price):''];
   })]);
   const csv = [header,...rows].map(r=>r.map(v=>`"${String(typeof v==='string' && /^[=+@\-\t\r]/.test(v)?"'"+v:v).replaceAll('"','""')}"`).join(';')).join('\n');
   const blob = new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8;'});
   const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href=url; a.download='comparativo-obramax.csv'; a.click(); URL.revokeObjectURL(url);
 }
 const priceCell = (value:number|null|undefined, base:number|null) => {
   if(value==null) return <span className="muted">—</span>;
   if(base==null || base<=0) return <strong>{money(value)}</strong>;
   const cls = value<base?'lower':value>base?'higher':'equal';
   const diff = (value/base-1)*100;
   return <span className={`price ${cls}`}><strong>{money(value)}</strong><small>{diff>0?'+':''}{diff.toFixed(1)}%</small></span>;
 };
 const competitorCell=(p:Product,s:typeof stores[number])=>{
   const q=getQuote(p,s.key);
   const editing=edit?.id===p.id&&edit.key===s.key;
   const isManual=Boolean(p.manual?.[s.key]);
   return <div className="quote-cell competitor-cell">
     {q?.price!=null?(q.status==='alternative'?<span><strong>{money(q.price)}</strong><small>Alternativa · fora da comparação direta</small></span>:priceCell(q.price,p.obramax)):<span className="muted">—</span>}
     <small className={q?.price!=null?'quote-ok':'quote-status'}>{q?statusLabels[q.status]??q.status:s.active?'Não pesquisado':'Conferência necessária'}</small>
     {q?.name&&<small>{q.name}{q.code?' · Cód. '+q.code:''}</small>}
     {q?.condition&&<small>{q.condition}</small>}
     {q?.message&&<small>{q.message}</small>}
     {!q&&!s.active&&<small>{s.reason}</small>}
     {q?.checkedAt&&<small>{new Date(q.checkedAt).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})}{q.cached?' · consulta recente':''}</small>}
     {q?.candidates?.map(c=><div className="candidate" key={c.url}>
       <a href={c.url} target="_blank" rel="noreferrer">{c.name}</a>
       {c.price!=null?<strong className="candidate-price">{money(c.price)} <small>· anunciado, não confirmado</small></strong>:c.status&&<small>{statusLabels[c.status]??c.status}</small>}
       {c.reason&&<small>{c.reason}</small>}
       {c.snippet&&<small>Trecho indexado: {c.snippet}</small>}
       {c.price!=null&&<button className="quote-action" disabled={busy} onClick={()=>setEdit({id:p.id,key:s.key,value:c.price!.toFixed(2).replace('.',','),candidate:{...c,condition:c.condition??q.condition}})}>{c.kind==='alternative'?'Registrar alternativa':'Conferir e usar preço'}</button>}
     </div>)}
     {!isManual&&(!s.active||q?.status==='not_found')&&<a href={'https://www.google.com/search?q='+encodeURIComponent(p.name+' site:'+new URL(s.url).hostname.replace(/^www\./,'')+' Brasília')} target="_blank" rel="noreferrer">Buscar produto no Google</a>}
     {(q?.url||!isManual)&&<a href={q?.url??s.url} target="_blank" rel="noreferrer">{q?.url?'Ver fonte':'Abrir site'}</a>}
     {editing?<form className="manual-entry" onSubmit={e=>{e.preventDefault();saveManual();}}>
       {edit.candidate&&<small>Confira o produto, embalagem e condição na fonte antes de salvar: {edit.candidate.name}. {edit.candidate.kind==='alternative'?'O valor será registrado sem cor comparativa.':''}</small>}
       <input aria-label="Preço conferido" placeholder="Ex.: 32,90" value={edit.value} onChange={e=>setEdit({...edit,value:e.target.value})} inputMode="decimal" autoFocus/>
       <button className="btn primary" type="submit">Salvar</button>
       <button className="text-button" type="button" onClick={()=>setEdit(null)}>Cancelar</button>
     </form>:<button className="quote-action" disabled={busy} onClick={()=>setEdit({id:p.id,key:s.key,value:p.manual?.[s.key]?.price?.toFixed(2).replace('.',',')??'',candidate:p.manual?.[s.key]?.name&&p.manual?.[s.key]?.url?{name:p.manual[s.key]!.name!,url:p.manual[s.key]!.url!,code:p.manual[s.key]!.code,kind:p.manual[s.key]!.status==='alternative'?'alternative':'review',condition:p.manual[s.key]!.condition}:undefined})}>{isManual?'Editar preço conferido':'Informar preço conferido'}</button>}
     {isManual&&<button className="quote-action" disabled={busy} onClick={()=>setProducts(ps=>ps.map(x=>x.id===p.id?{...x,manual:{...x.manual,[s.key]:undefined}}:x))}>Remover manual</button>}
   </div>;
 };
 const confirmedCount=products.filter(p=>p.obramax!==null).length;
 const missingCount=products.length-confirmedCount;
 const obramaxCell=(p:Product)=><div className="quote-cell"><b>{money(p.obramax)}</b><small>{p.obramax!==null?'Via planilha':'Sem preço válido'}</small></div>;
 return <div className="app-shell">
  <aside className="sidebar">
   <div className="brand"><div className="brand-mark"><BarChart3 size={22}/></div><div><b>COMPARADOR</b><small>Inteligência de preços</small></div></div>
   <div className="side-label">MENU PRINCIPAL</div>
   <button className={page==='results'?'nav active':'nav'} onClick={()=>setPage('results')}><LayoutDashboard size={18}/> Painel de pesquisa</button>
   <button className={page==='import'?'nav active':'nav'} disabled={busy} onClick={()=>setPage('import')}><FileSpreadsheet size={18}/> Importar planilha</button>
   <div className="sidebar-bottom"><span className="status-dot"/> Aplicação web v2.4<br/><small>Obramax Brasília SIA</small></div>
  </aside>
  <main className="main">
   <header className="topbar"><div><span className="eyebrow">OBRAMAX BRASÍLIA SIA</span><h1>{page==='results'?'Painel de pesquisa':'Importação de produtos'}</h1></div><span className="demo-pill">● Obramax SIA · via planilha</span></header>
   {notice && <div className="notice"><AlertCircle size={17}/>{notice}</div>}
   {page==='results' ? <>
    <section className="stats">
     <div className="stat-card"><div className="stat-icon"><Boxes size={19}/></div><b>{products.length}</b><span>Produtos na base</span></div>
     <div className="stat-card"><div className="stat-icon"><Store size={19}/></div><b>{stores.filter(s=>s.active).length}</b><span>Catálogos consultáveis</span></div>
     <div className="stat-card"><div className="stat-icon green"><CheckCircle2 size={19}/></div><b>{confirmedCount}</b><span>Preços Obramax importados</span></div>
     <div className="stat-card"><div className="stat-icon amber"><AlertCircle size={19}/></div><b>{missingCount}</b><span>Sem preço válido</span></div>
    </section>
    <section className="panel">
     <div className="panel-heading"><div><h2>Comparação de preços</h2><p>Preços da Obramax via planilha; catálogos Coqueiro, Liven Casa e Casa Forte; demais lojas por fontes indexadas ou conferência.</p></div><div className="actions"><button className="btn outline" disabled={busy || !products.length} onClick={exportCsv}><Download size={16}/> Exportar CSV</button><button className="btn primary" disabled={busy||!products.length||(useIndex&&!accessCode)} onClick={research}>{busy?<LoaderCircle className="spin" size={16}/>:<RefreshCw size={16}/>} Pesquisar concorrentes</button></div></div>
     {!indexedEnabled&&<div className="index-notice">Busca automática nas fontes indexadas desativada. Configure SERPAPI_KEY e SEARCH_ACCESS_CODE no Render para pesquisar Campeão, Leroy, Demacol e Só Reparos.</div>}
     {indexedEnabled&&<div className="filters"><label><input type="checkbox" checked={useIndex} disabled={busy} onChange={e=>setUseIndex(e.target.checked)}/> Buscar também fontes indexadas (4 buscas por produto)</label>{useIndex&&<label>Código de acesso <input type="password" value={accessCode} disabled={busy} onChange={e=>setAccessCode(e.target.value)} autoComplete="off" placeholder="Código configurado no Render"/></label>}</div>}
     <div className="filters"><label className="search"><Search size={17}/><input placeholder="Buscar produto..." value={query} onChange={e=>setQuery(e.target.value)}/></label><label className="select-wrap"><select value={category} onChange={e=>setCategory(e.target.value)}>{categories.map(c=><option key={c}>{c}</option>)}</select><ChevronDown size={15}/></label><label className="select-wrap"><select value={storeFilter} onChange={e=>setStoreFilter(e.target.value)}><option>Todas</option>{stores.map(s=><option key={s.key} value={s.key}>{s.name}</option>)}</select><ChevronDown size={15}/></label></div>
     <div className="legend"><span><i className="green-dot"/> Abaixo da Obramax</span><span><i className="red-dot"/> Acima da Obramax</span><span><i className="gray-dot"/> Sem preço / igual</span></div>
     {categories.filter(c=>c!=='Todas'&&(category==='Todas'||category===c)).map(cat=>{
       const items=filtered.filter(p=>p.category===cat); if(!items.length)return null;
       return <div className="category-block" key={cat}><div className="category-title"><span>{cat}</span><small>{items.length} produto(s)</small></div><div className="table-scroll"><table><thead><tr><th>Produto</th><th>Obramax SIA</th>{stores.filter(s=>storeFilter==='Todas'||storeFilter===s.key).map(s=><th key={s.key}>{s.name}</th>)}</tr></thead><tbody>{items.map(p=><tr key={p.id}><td className="product-name">{p.name}</td><td>{obramaxCell(p)}</td>{stores.filter(s=>storeFilter==='Todas'||storeFilter===s.key).map(s=><td key={s.key}>{competitorCell(p,s)}</td>)}</tr>)}</tbody></table></div></div>;
     })}
     {filtered.length===0&&<div className="empty">{products.length ? "Nenhum produto corresponde ao filtro." : "Importe a planilha para visualizar seus produtos e preços."}</div>}
    </section>
    <p className="footnote">Coqueiro e Liven Casa: preços online anunciados; Casa Forte: catálogo, sem preço nos produtos testados. Liven Casa não é o preço da Só Reparos física. Resultados indexados podem estar desatualizados e não entram na comparação até conferência. Candidatos aproximados mostram preço anunciado sem cor; alternativas de marca ficam fora da comparação direta. Estoque, frete e preço da loja física não confirmados. Confira produto, unidade e condição de pagamento antes de comparar. Nenhum preço é simulado.</p>
   </> : <section className="panel import-panel">
     <h2>Importar planilha de produtos</h2><p>Envie um arquivo Excel ou CSV para carregar seus produtos e preços.</p>
     <div className="dropzone"><div className="upload-icon"><FileUp size={27}/></div><h3>Selecione sua planilha</h3><p>Formatos aceitos: XLSX, XLS e CSV · Máximo 10 MB</p><input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" onChange={e=>importFile(e.target.files?.[0])}/><button className="btn primary" onClick={()=>fileRef.current?.click()} disabled={busy}>{busy?<LoaderCircle className="spin" size={16}/>:<FileUp size={16}/>} Escolher arquivo</button></div>
     <div className="format-box"><h3>Formato esperado</h3><p>Primeira linha com os cabeçalhos:</p><div className="format-columns"><span>Produto</span><span>Categoria</span><span>Preço Obramax</span></div><small>Inclua os três cabeçalhos. Use o preço da unidade Brasília SIA (ex.: 32,99 ou R$ 32,99). Preços vazios ou inválidos ficam sem comparação. Descreva marca, peso, medidas e modelo.</small></div>

    </section>}
  </main>
 </div>;
}
export default App;

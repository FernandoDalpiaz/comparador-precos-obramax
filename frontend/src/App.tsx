import { useMemo, useRef, useState } from 'react';
import { BarChart3, Boxes, FileSpreadsheet, FileUp, Search, RefreshCw, Download, AlertCircle, CheckCircle2, Store, LayoutDashboard, ChevronDown, LoaderCircle } from 'lucide-react';

type Candidate = {name:string;sku:string;url?:string|null};
type Quote = {status:string;price:number|null;reportedPrice?:number|null;name?:string;sku?:string;url?:string|null;seller?:string;checkedAt?:string;unit?:string|null;unitMultiplier?:number|null;availability?:string|null;candidates?:Candidate[];message?:string};
type Product = { id:number;name:string;category:string;obramax:number|null;manualObramax?:number|null;quote?:Quote;prices?:{leroy:number|null;telhanorte:number|null;local:number|null} };
const initial:Product[] = [
 {id:1,name:'Cimento CPII E-32 50Kg Campeão',category:'Cimentos',obramax:null},
 {id:2,name:'Cimento CPII F-32 Todas as Obras 50Kg Votoran',category:'Cimentos',obramax:null},
 {id:3,name:'Cimento Votoran 50kg',category:'Cimentos',obramax:null}
];
const statusLabel:Record<string,string> = {found:'Preço confirmado',not_found:'Não encontrado',ambiguous:'Mais de um produto',unavailable:'Sem estoque / indisponível',unverified:'Preço ou seller não confirmado',error:'Falha na consulta'};
const money = (n: number | null | undefined) => n == null ? '—' : n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const api = `${import.meta.env.VITE_API_URL || '/api'}`;
const stores = [{key:'leroy',name:'Leroy Merlin'},{key:'telhanorte',name:'Telhanorte'},{key:'local',name:'Lojas locais DF'}] as const;
type StoreKey = typeof stores[number]['key'];

function App() {
 const [products,setProducts] = useState<Product[]>(initial);
 const [page,setPage] = useState<'results'|'import'>('results');
 const [category,setCategory] = useState('Todas');
 const [query,setQuery] = useState('');
 const [storeFilter,setStoreFilter] = useState('Todas');
 const [busy,setBusy] = useState(false);
 const [notice,setNotice] = useState('Base de teste: 3 produtos sem preços. Importe sua planilha ou pesquise os produtos de exemplo.');
 const fileRef = useRef<HTMLInputElement>(null);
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
     setProducts(data.products.map((p:Product)=>({...p,manualObramax:p.obramax,obramax:null}))); setCategory('Todas'); setPage('results');
     setNotice(`${data.count} produtos importados de ${data.fileName}.`);
   } catch(e) { setNotice(e instanceof Error ? e.message : 'Falha na importação.'); }
   finally { setBusy(false); if(fileRef.current) fileRef.current.value=''; }
 }
 async function research() {
   if(busy || !products.length) return;
   setBusy(true);
   let found=0, failed=0;
   setProducts(ps=>ps.map(p=>({...p,obramax:null,quote:undefined,prices:undefined})));
   try {
     for (let i=0;i<products.length;i++) {
       const p=products[i];
       setNotice(`Pesquisando Brasília SIA: ${i+1}/${products.length} · ${p.name}`);
       try {
         const response=await fetch(`${api}/research`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({products:[{id:p.id,name:p.name,category:p.category,manualObramax:p.manualObramax}]})});
         const data=await response.json();
         if(!response.ok) throw new Error(data.error || 'Erro na pesquisa.');
         const result:Product=data.results[0];
         if(result.quote?.status==='found') found++;
         if(result.quote?.status==='error') failed++;
         setProducts(ps=>ps.map(x=>x.id===p.id?result:x));
       } catch(e) {
         failed++;
         setProducts(ps=>ps.map(x=>x.id===p.id?{...x,obramax:null,quote:{status:'error',price:null,message:e instanceof Error?e.message:'Erro de rede'}}:x));
       }
       if(i<products.length-1) await new Promise(resolve=>setTimeout(resolve,350));
     }
     setNotice(`Consulta concluída: ${found}/${products.length} preços confirmados na Brasília SIA; ${failed} falhas. Concorrentes ainda não integrados.`);
   } finally { setBusy(false); }
 }
 function exportCsv() {
   const header = ['Produto','Categoria','Preço Obramax SIA confirmado','Preço Obramax importado','Situação','Produto encontrado','SKU','Seller','Unidade','Multiplicador','Preço informado sem estoque','Link','Data da consulta','Leroy Merlin (pendente)','Telhanorte (pendente)','Lojas locais DF (pendente)'];
   const rows = products.map(p=>[p.name,p.category,p.obramax ?? '',p.manualObramax ?? '',p.quote?statusLabel[p.quote.status]??p.quote.status:'Não pesquisado',p.quote?.name??'',p.quote?.sku??'',p.quote?.seller??'',p.quote?.unit??'',p.quote?.unitMultiplier??'',p.quote?.reportedPrice??'',p.quote?.url??'',p.quote?.checkedAt??'','','','']);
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
 const confirmedCount=products.filter(p=>p.quote?.status==='found').length;
 const missingCount=products.filter(p=>p.quote && p.quote.status!=='found').length;
 const obramaxCell=(p:Product)=>{
   const q=p.quote;
   return <div className="quote-cell">
     <b>{money(p.obramax)}</b>
     {q && <small className={q.status==='found'?'quote-ok':'quote-status'}>{statusLabel[q.status]??q.status}</small>}
     {!q && <small>Não pesquisado</small>}
     {q?.name && <small>{q.name}</small>}
     {q?.sku && <small>SKU {q.sku} · {q.unit??'Unidade não informada'}{q.unitMultiplier!=null?' × '+q.unitMultiplier:''}</small>}
     {q?.reportedPrice!=null && <small>Valor informado (indisponível): {money(q.reportedPrice)}</small>}
     {q?.url && <a href={q.url} target="_blank" rel="noreferrer">Ver produto</a>}
     {q?.checkedAt && <small>{new Date(q.checkedAt).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})}</small>}
     {q?.candidates?.map(c=><small key={c.sku}>{c.url?<a href={c.url} target="_blank" rel="noreferrer">{c.name} (SKU {c.sku})</a>:c.name}</small>)}
     {q?.message && <small>{q.message}</small>}
     {p.manualObramax!=null && <small>Planilha: {money(p.manualObramax)} (manual)</small>}
   </div>
 };
 return <div className="app-shell">
  <aside className="sidebar">
   <div className="brand"><div className="brand-mark"><BarChart3 size={22}/></div><div><b>COMPARADOR</b><small>Inteligência de preços</small></div></div>
   <div className="side-label">MENU PRINCIPAL</div>
   <button className={page==='results'?'nav active':'nav'} onClick={()=>setPage('results')}><LayoutDashboard size={18}/> Painel de pesquisa</button>
   <button className={page==='import'?'nav active':'nav'} disabled={busy} onClick={()=>setPage('import')}><FileSpreadsheet size={18}/> Importar planilha</button>
   <div className="sidebar-bottom"><span className="status-dot"/> Aplicação web v2.0<br/><small>Obramax Brasília SIA</small></div>
  </aside>
  <main className="main">
   <header className="topbar"><div><span className="eyebrow">OBRAMAX BRASÍLIA SIA</span><h1>{page==='results'?'Painel de pesquisa':'Importação de produtos'}</h1></div><span className="demo-pill">● Obramax SIA · consulta online</span></header>
   {notice && <div className="notice"><AlertCircle size={17}/>{notice}</div>}
   {page==='results' ? <>
    <section className="stats">
     <div className="stat-card"><div className="stat-icon"><Boxes size={19}/></div><b>{products.length}</b><span>Produtos na base</span></div>
     <div className="stat-card"><div className="stat-icon"><Store size={19}/></div><b>1</b><span>Loja integrada</span></div>
     <div className="stat-card"><div className="stat-icon green"><CheckCircle2 size={19}/></div><b>{confirmedCount}</b><span>Preços SIA confirmados</span></div>
     <div className="stat-card"><div className="stat-icon amber"><AlertCircle size={19}/></div><b>{missingCount}</b><span>Sem preço confirmado</span></div>
    </section>
    <section className="panel">
     <div className="panel-heading"><div><h2>Comparação de preços</h2><p>Consulte o catálogo e o preço da unidade Brasília SIA.</p></div><div className="actions"><button className="btn outline" disabled={busy || !products.length} onClick={exportCsv}><Download size={16}/> Exportar CSV</button><button className="btn primary" onClick={research} disabled={busy || !products.length}>{busy?<LoaderCircle className="spin" size={16}/>:<RefreshCw size={16}/>} Pesquisar preços reais</button></div></div>
     <div className="filters"><label className="search"><Search size={17}/><input placeholder="Buscar produto..." value={query} onChange={e=>setQuery(e.target.value)}/></label><label className="select-wrap"><select value={category} onChange={e=>setCategory(e.target.value)}>{categories.map(c=><option key={c}>{c}</option>)}</select><ChevronDown size={15}/></label><label className="select-wrap"><select value={storeFilter} onChange={e=>setStoreFilter(e.target.value)}><option>Todas</option>{stores.map(s=><option key={s.key} value={s.key}>{s.name}</option>)}</select><ChevronDown size={15}/></label></div>
     <div className="legend"><span><i className="green-dot"/> Abaixo da Obramax</span><span><i className="red-dot"/> Acima da Obramax</span><span><i className="gray-dot"/> Sem preço / igual</span></div>
     {categories.filter(c=>c!=='Todas'&&(category==='Todas'||category===c)).map(cat=>{
       const items=filtered.filter(p=>p.category===cat); if(!items.length)return null;
       return <div className="category-block" key={cat}><div className="category-title"><span>{cat}</span><small>{items.length} produto(s)</small></div><div className="table-scroll"><table><thead><tr><th>Produto</th><th>Obramax SIA</th>{stores.filter(s=>storeFilter==='Todas'||storeFilter===s.key).map(s=><th key={s.key}>{s.name}</th>)}</tr></thead><tbody>{items.map(p=><tr key={p.id}><td className="product-name">{p.name}</td><td>{obramaxCell(p)}</td>{stores.filter(s=>storeFilter==='Todas'||storeFilter===s.key).map(s=><td key={s.key}><span className="muted">A integrar</span></td>)}</tr>)}</tbody></table></div></div>;
     })}
     {filtered.length===0&&<div className="empty">Nenhum produto corresponde ao filtro.</div>}
    </section>
    <p className="footnote">Os preços Obramax são cotações online para Brasília SIA (seller 1027, CEP 71200-100, quantidade 1), sem frete. Ofertas, estoque e condições podem mudar. Concorrentes ainda não integrados. Confira o produto, a unidade de venda e as condições antes de utilizar o valor.</p>
   </> : <section className="panel import-panel">
     <h2>Importar planilha de produtos</h2><p>Envie um arquivo Excel ou CSV para substituir a base de teste.</p>
     <div className="dropzone"><div className="upload-icon"><FileUp size={27}/></div><h3>Selecione sua planilha</h3><p>Formatos aceitos: XLSX, XLS e CSV · Máximo 10 MB</p><input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" onChange={e=>importFile(e.target.files?.[0])}/><button className="btn primary" onClick={()=>fileRef.current?.click()} disabled={busy}>{busy?<LoaderCircle className="spin" size={16}/>:<FileUp size={16}/>} Escolher arquivo</button></div>
     <div className="format-box"><h3>Formato esperado</h3><p>Primeira linha com os cabeçalhos:</p><div className="format-columns"><span>Produto</span><span>Categoria</span><span>Preço Obramax</span></div><small>Preço Obramax é opcional e será exibido como referência manual separada. Informe marca, medidas e modelo; você também pode informar o SKU Obramax na coluna Produto.</small></div>
     <button className="text-button" disabled={busy} onClick={()=>{setProducts(initial);setCategory("Todas");setPage("results");setNotice("Base de teste carregada, sem preços.")}}>Carregar 3 produtos de teste</button>
    </section>}
  </main>
 </div>;
}
export default App;

import { useMemo, useRef, useState } from 'react';
import { BarChart3, Boxes, FileSpreadsheet, FileUp, Search, Download, AlertCircle, CheckCircle2, Store, LayoutDashboard, ChevronDown, LoaderCircle } from 'lucide-react';

type Product = { id:number;name:string;category:string;obramax:number|null;prices?:{leroy:number|null;telhanorte:number|null;local:number|null} };
const money = (n: number | null | undefined) => n == null ? '—' : n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const api = `${import.meta.env.VITE_API_URL || '/api'}`;
const stores = [{key:'leroy',name:'Leroy Merlin'},{key:'telhanorte',name:'Telhanorte'},{key:'local',name:'Lojas locais DF'}] as const;
type StoreKey = typeof stores[number]['key'];

function App() {
 const [products,setProducts] = useState<Product[]>([]);
 const [page,setPage] = useState<'results'|'import'>('results');
 const [category,setCategory] = useState('Todas');
 const [query,setQuery] = useState('');
 const [storeFilter,setStoreFilter] = useState('Todas');
 const [busy,setBusy] = useState(false);
 const [notice,setNotice] = useState('Importe sua planilha com os preços da Obramax Brasília SIA.');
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
     setProducts(data.products); setCategory('Todas'); setQuery(''); setPage('results');
     setNotice(`${data.count} produtos importados de ${data.fileName}. ${data.missingPrices ? data.missingPrices + " sem preço válido; serão exibidos sem comparação." : "Preços Obramax carregados da planilha."}`);
   } catch(e) { setNotice(e instanceof Error ? e.message : 'Falha na importação.'); }
   finally { setBusy(false); if(fileRef.current) fileRef.current.value=''; }
 }
 function exportCsv() {
   const header = ['Produto','Categoria','Preço Obramax','Fonte Obramax','Leroy Merlin (pendente)','Telhanorte (pendente)','Lojas locais DF (pendente)'];
   const decimal = (v:number|null|undefined) => v == null ? '' : v.toFixed(2).replace('.',',');
   const rows = products.map(p=>[p.name,p.category,decimal(p.obramax),p.obramax!=null?'Planilha':'Sem preço válido',decimal(p.prices?.leroy),decimal(p.prices?.telhanorte),decimal(p.prices?.local)]);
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
 const confirmedCount=products.filter(p=>p.obramax!==null).length;
 const missingCount=products.length-confirmedCount;
 const obramaxCell=(p:Product)=><div className="quote-cell"><b>{money(p.obramax)}</b><small>{p.obramax!==null?'Via planilha':'Sem preço válido'}</small></div>;
 return <div className="app-shell">
  <aside className="sidebar">
   <div className="brand"><div className="brand-mark"><BarChart3 size={22}/></div><div><b>COMPARADOR</b><small>Inteligência de preços</small></div></div>
   <div className="side-label">MENU PRINCIPAL</div>
   <button className={page==='results'?'nav active':'nav'} onClick={()=>setPage('results')}><LayoutDashboard size={18}/> Painel de pesquisa</button>
   <button className={page==='import'?'nav active':'nav'} disabled={busy} onClick={()=>setPage('import')}><FileSpreadsheet size={18}/> Importar planilha</button>
   <div className="sidebar-bottom"><span className="status-dot"/> Aplicação web v2.1<br/><small>Obramax Brasília SIA</small></div>
  </aside>
  <main className="main">
   <header className="topbar"><div><span className="eyebrow">OBRAMAX BRASÍLIA SIA</span><h1>{page==='results'?'Painel de pesquisa':'Importação de produtos'}</h1></div><span className="demo-pill">● Obramax SIA · via planilha</span></header>
   {notice && <div className="notice"><AlertCircle size={17}/>{notice}</div>}
   {page==='results' ? <>
    <section className="stats">
     <div className="stat-card"><div className="stat-icon"><Boxes size={19}/></div><b>{products.length}</b><span>Produtos na base</span></div>
     <div className="stat-card"><div className="stat-icon"><Store size={19}/></div><b>0</b><span>Concorrentes integrados</span></div>
     <div className="stat-card"><div className="stat-icon green"><CheckCircle2 size={19}/></div><b>{confirmedCount}</b><span>Preços Obramax importados</span></div>
     <div className="stat-card"><div className="stat-icon amber"><AlertCircle size={19}/></div><b>{missingCount}</b><span>Sem preço válido</span></div>
    </section>
    <section className="panel">
     <div className="panel-heading"><div><h2>Comparação de preços</h2><p>Preços de referência fornecidos na planilha.</p></div><div className="actions"><button className="btn outline" disabled={busy || !products.length} onClick={exportCsv}><Download size={16}/> Exportar CSV</button></div></div>
     <div className="filters"><label className="search"><Search size={17}/><input placeholder="Buscar produto..." value={query} onChange={e=>setQuery(e.target.value)}/></label><label className="select-wrap"><select value={category} onChange={e=>setCategory(e.target.value)}>{categories.map(c=><option key={c}>{c}</option>)}</select><ChevronDown size={15}/></label><label className="select-wrap"><select value={storeFilter} onChange={e=>setStoreFilter(e.target.value)}><option>Todas</option>{stores.map(s=><option key={s.key} value={s.key}>{s.name}</option>)}</select><ChevronDown size={15}/></label></div>
     <div className="legend"><span><i className="green-dot"/> Abaixo da Obramax</span><span><i className="red-dot"/> Acima da Obramax</span><span><i className="gray-dot"/> Sem preço / igual</span></div>
     {categories.filter(c=>c!=='Todas'&&(category==='Todas'||category===c)).map(cat=>{
       const items=filtered.filter(p=>p.category===cat); if(!items.length)return null;
       return <div className="category-block" key={cat}><div className="category-title"><span>{cat}</span><small>{items.length} produto(s)</small></div><div className="table-scroll"><table><thead><tr><th>Produto</th><th>Obramax SIA</th>{stores.filter(s=>storeFilter==='Todas'||storeFilter===s.key).map(s=><th key={s.key}>{s.name}</th>)}</tr></thead><tbody>{items.map(p=><tr key={p.id}><td className="product-name">{p.name}</td><td>{obramaxCell(p)}</td>{stores.filter(s=>storeFilter==='Todas'||storeFilter===s.key).map(s=><td key={s.key}>{p.prices?.[s.key]!=null ? priceCell(p.prices[s.key],p.obramax) : <span className="muted">A integrar</span>}</td>)}</tr>)}</tbody></table></div></div>;
     })}
     {filtered.length===0&&<div className="empty">{products.length ? "Nenhum produto corresponde ao filtro." : "Importe a planilha para visualizar seus produtos e preços."}</div>}
    </section>
    <p className="footnote">Os preços da Obramax são informados pelo usuário na planilha, sem validação online. A pesquisa dos concorrentes ainda não está integrada; não há preços simulados.</p>
   </> : <section className="panel import-panel">
     <h2>Importar planilha de produtos</h2><p>Envie um arquivo Excel ou CSV para carregar seus produtos e preços.</p>
     <div className="dropzone"><div className="upload-icon"><FileUp size={27}/></div><h3>Selecione sua planilha</h3><p>Formatos aceitos: XLSX, XLS e CSV · Máximo 10 MB</p><input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" onChange={e=>importFile(e.target.files?.[0])}/><button className="btn primary" onClick={()=>fileRef.current?.click()} disabled={busy}>{busy?<LoaderCircle className="spin" size={16}/>:<FileUp size={16}/>} Escolher arquivo</button></div>
     <div className="format-box"><h3>Formato esperado</h3><p>Primeira linha com os cabeçalhos:</p><div className="format-columns"><span>Produto</span><span>Categoria</span><span>Preço Obramax</span></div><small>Inclua os três cabeçalhos. Use o preço da unidade Brasília SIA (ex.: 32,99 ou R$ 32,99). Preços vazios ou inválidos ficam sem comparação. Descreva marca, peso, medidas e modelo.</small></div>

    </section>}
  </main>
 </div>;
}
export default App;

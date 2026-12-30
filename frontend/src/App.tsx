import { useMemo, useRef, useState } from 'react';
import { BarChart3, Boxes, FileSpreadsheet, FileUp, Search, RefreshCw, Download, AlertCircle, CheckCircle2, Store, LayoutDashboard, ChevronDown, LoaderCircle } from 'lucide-react';

type Product = { id: number; name: string; category: string; obramax: number | null; prices?: { leroy: number | null; telhanorte: number | null; local: number | null }; };
const initial: Product[] = [
 {id:1,name:'Cimento CP II 50kg Votoran',category:'Cimentos',obramax:36.9},
 {id:2,name:'Cimento CP V 50kg',category:'Cimentos',obramax:42.9},
 {id:3,name:'Cimento CP II 50kg CSN',category:'Cimentos',obramax:35.9},
 {id:4,name:'Argamassa ACIII 20kg Quartzolit',category:'Argamassas',obramax:29.9},
 {id:5,name:'Argamassa ACII 20kg',category:'Argamassas',obramax:19.9},
 {id:6,name:'Argamassa para porcelanato 20kg',category:'Argamassas',obramax:34.9},
 {id:7,name:'Bloco cerâmico 9x19x19',category:'Blocos',obramax:1.2},
 {id:8,name:'Bloco cerâmico 14x19x29',category:'Blocos',obramax:2.15},
 {id:9,name:'Bloco de concreto 14x19x39',category:'Blocos',obramax:3.8},
 {id:10,name:'Bloco de concreto 19x19x39',category:'Blocos',obramax:5.2},
 {id:11,name:'Manta asfáltica 3mm 10m²',category:'Impermeabilizantes',obramax:189.9},
 {id:12,name:'Manta líquida 18kg',category:'Impermeabilizantes',obramax:159.9},
 {id:13,name:'Impermeabilizante flexível 18kg',category:'Impermeabilizantes',obramax:139.9},
 {id:14,name:'Placa drywall ST 12,5mm',category:'Construção seca',obramax:65.9},
 {id:15,name:'Placa drywall RU 12,5mm',category:'Construção seca',obramax:89.9},
 {id:16,name:'Perfil montante drywall 70mm 3m',category:'Construção seca',obramax:29.9},
 {id:17,name:'Perfil guia drywall 70mm 3m',category:'Construção seca',obramax:25.9},
 {id:18,name:'Fita telada drywall 90m',category:'Construção seca',obramax:24.9},
 {id:19,name:'Massa para drywall 25kg',category:'Construção seca',obramax:79.9},
 {id:20,name:'Cimento CP III 50kg',category:'Cimentos',obramax:39.9}
];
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
 const [notice,setNotice] = useState('Base fictícia carregada: 20 produtos em 5 categorias.');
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
     setProducts(data.products); setCategory('Todas'); setPage('results');
     setNotice(`${data.count} produtos importados de ${data.fileName}.`);
   } catch(e) { setNotice(e instanceof Error ? e.message : 'Falha na importação.'); }
   finally { setBusy(false); if(fileRef.current) fileRef.current.value=''; }
 }
 async function research() {
   setBusy(true); setNotice('');
   try {
     const response = await fetch(`${api}/research`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({products})});
     const data = await response.json();
     if(!response.ok) throw new Error(data.error || 'Erro na pesquisa.');
     setProducts(data.results); setNotice(data.message);
   } catch(e) { setNotice(e instanceof Error ? e.message : 'Não foi possível acessar a API.'); }
   finally { setBusy(false); }
 }
 function exportCsv() {
   const header = ['Produto','Categoria','Preço Obramax','Leroy Merlin','Telhanorte','Lojas locais DF'];
   const rows = products.map(p=>[p.name,p.category,p.obramax ?? '',p.prices?.leroy ?? '',p.prices?.telhanorte ?? '',p.prices?.local ?? '']);
   const csv = [header,...rows].map(r=>r.map(v=>`"${String(v).replaceAll('"','""')}"`).join(';')).join('\n');
   const blob = new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8;'});
   const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href=url; a.download='comparativo-obramax.csv'; a.click(); URL.revokeObjectURL(url);
 }
 const priceCell = (value:number|null|undefined, base:number|null) => {
   if(value==null) return <span className="muted">—</span>;
   if(base==null) return <strong>{money(value)}</strong>;
   const cls = value<base?'lower':value>base?'higher':'equal';
   const diff = (value/base-1)*100;
   return <span className={`price ${cls}`}><strong>{money(value)}</strong><small>{diff>0?'+':''}{diff.toFixed(1)}%</small></span>;
 };
 const cheaperCount = products.filter(p=>p.prices && stores.some(s=>p.prices?.[s.key]!=null && p.obramax!=null && p.prices[s.key]!<p.obramax)).length;
 const missingCount = products.filter(p=>p.prices && stores.some(s=>p.prices?.[s.key]==null)).length;

 return <div className="app-shell">
  <aside className="sidebar">
   <div className="brand"><div className="brand-mark"><BarChart3 size={22}/></div><div><b>COMPARADOR</b><small>Inteligência de preços</small></div></div>
   <div className="side-label">MENU PRINCIPAL</div>
   <button className={page==='results'?'nav active':'nav'} onClick={()=>setPage('results')}><LayoutDashboard size={18}/> Painel de pesquisa</button>
   <button className={page==='import'?'nav active':'nav'} onClick={()=>setPage('import')}><FileSpreadsheet size={18}/> Importar planilha</button>
   <div className="sidebar-bottom"><span className="status-dot"/> Aplicação web v1.0<br/><small>Obramax Brasília SIA</small></div>
  </aside>
  <main className="main">
   <header className="topbar"><div><span className="eyebrow">OBRAMAX BRASÍLIA SIA</span><h1>{page==='results'?'Painel de pesquisa':'Importação de produtos'}</h1></div><span className="demo-pill">● Dados demonstrativos</span></header>
   {notice && <div className="notice"><AlertCircle size={17}/>{notice}</div>}
   {page==='results' ? <>
    <section className="stats">
     <div className="stat-card"><div className="stat-icon"><Boxes size={19}/></div><b>{products.length}</b><span>Produtos na base</span></div>
     <div className="stat-card"><div className="stat-icon"><Store size={19}/></div><b>3</b><span>Grupos concorrentes</span></div>
     <div className="stat-card"><div className="stat-icon green"><CheckCircle2 size={19}/></div><b>{cheaperCount}</b><span>Com concorrente mais barato</span></div>
     <div className="stat-card"><div className="stat-icon amber"><AlertCircle size={19}/></div><b>{missingCount}</b><span>Com preço não encontrado</span></div>
    </section>
    <section className="panel">
     <div className="panel-heading"><div><h2>Comparação de preços</h2><p>Compare os valores dos concorrentes com a referência Obramax.</p></div><div className="actions"><button className="btn outline" onClick={exportCsv}><Download size={16}/> Exportar CSV</button><button className="btn primary" onClick={research} disabled={busy}>{busy?<LoaderCircle className="spin" size={16}/>:<RefreshCw size={16}/>} Simular pesquisa</button></div></div>
     <div className="filters"><label className="search"><Search size={17}/><input placeholder="Buscar produto..." value={query} onChange={e=>setQuery(e.target.value)}/></label><label className="select-wrap"><select value={category} onChange={e=>setCategory(e.target.value)}>{categories.map(c=><option key={c}>{c}</option>)}</select><ChevronDown size={15}/></label><label className="select-wrap"><select value={storeFilter} onChange={e=>setStoreFilter(e.target.value)}><option>Todas</option>{stores.map(s=><option key={s.key} value={s.key}>{s.name}</option>)}</select><ChevronDown size={15}/></label></div>
     <div className="legend"><span><i className="green-dot"/> Abaixo da Obramax</span><span><i className="red-dot"/> Acima da Obramax</span><span><i className="gray-dot"/> Sem preço / igual</span></div>
     {categories.filter(c=>c!=='Todas'&&(category==='Todas'||category===c)).map(cat=>{
       const items=filtered.filter(p=>p.category===cat); if(!items.length)return null;
       return <div className="category-block" key={cat}><div className="category-title"><span>{cat}</span><small>{items.length} produto(s)</small></div><div className="table-scroll"><table><thead><tr><th>Produto</th><th>Obramax SIA</th>{stores.filter(s=>storeFilter==='Todas'||storeFilter===s.key).map(s=><th key={s.key}>{s.name}</th>)}</tr></thead><tbody>{items.map(p=><tr key={p.id}><td className="product-name">{p.name}</td><td><b>{money(p.obramax)}</b></td>{stores.filter(s=>storeFilter==='Todas'||storeFilter===s.key).map(s=><td key={s.key}>{priceCell(p.prices?.[s.key],p.obramax)}</td>)}</tr>)}</tbody></table></div></div>;
     })}
     {filtered.length===0&&<div className="empty">Nenhum produto corresponde ao filtro.</div>}
    </section>
    <p className="footnote">Os preços de concorrentes são fictícios nesta versão. A integração com os catálogos reais será feita separadamente, com validação de produto, região, disponibilidade e condições comerciais.</p>
   </> : <section className="panel import-panel">
     <h2>Importar planilha de produtos</h2><p>Envie um arquivo Excel ou CSV para substituir a base fictícia.</p>
     <div className="dropzone"><div className="upload-icon"><FileUp size={27}/></div><h3>Selecione sua planilha</h3><p>Formatos aceitos: XLSX, XLS e CSV · Máximo 10 MB</p><input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" onChange={e=>importFile(e.target.files?.[0])}/><button className="btn primary" onClick={()=>fileRef.current?.click()} disabled={busy}>{busy?<LoaderCircle className="spin" size={16}/>:<FileUp size={16}/>} Escolher arquivo</button></div>
     <div className="format-box"><h3>Formato esperado</h3><p>Primeira linha com os cabeçalhos:</p><div className="format-columns"><span>Produto</span><span>Categoria</span><span>Preço Obramax</span></div><small>O preço Obramax é opcional, mas necessário para colorir a comparação.</small></div>
     <button className="text-button" onClick={()=>setProducts(initial)}>Restaurar base fictícia de 20 produtos</button>
    </section>}
  </main>
 </div>;
}
export default App;

import {useEffect,useMemo,useRef,useState} from 'react';
import {ArrowRight,ArrowLeft,BarChart3,Check,CheckCircle2,ChevronDown,ClipboardList,Copy,Download,ExternalLink,FileSpreadsheet,FileUp,Search,Store as StoreIcon,Trash2,AlertCircle,LoaderCircle,Clock3,HelpCircle} from 'lucide-react';
import {stores,entryKey,money,amount,searchLink,directLink,safeURL,makeEntry,counts,restore,exportCsv,storageKey,statusLabels} from './research';
import type {Session,Product,StoreKey,Store,Draft,Status,Entry} from './research';
import Tutorial, {shouldShowTutorial,tutorialKey} from './Tutorial';

const api=import.meta.env.VITE_API_URL||'/api';
const emptyDraft:Draft={price:'',url:'',note:''};
const initial=()=>{try{return restore(localStorage.getItem(storageKey));}catch{return null;}};
const dateLabel=(date:string)=>new Date(date).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'});

function App(){
 const [session,setSession]=useState<Session|null>(initial);
 const [tutorialOpen,setTutorialOpen]=useState(shouldShowTutorial);
 function dismissTutorial(){try{localStorage.setItem(tutorialKey,'seen');}catch{} setTutorialOpen(false);}
 const [notice,setNotice]=useState('');
 const [storageOK,setStorageOK]=useState(true);
 const [busy,setBusy]=useState(false);
 const [storeKey,setStoreKey]=useState<StoreKey>(()=>session?.selected[0]??'coqueiro');
 const [filter,setFilter]=useState<'pending'|'all'|'done'>('pending');
 const [category,setCategory]=useState('');
 const [query,setQuery]=useState('');
 const [errors,setErrors]=useState<Record<string,string>>({});
 const [detailExport,setDetailExport]=useState(false);
 const fileRef=useRef<HTMLInputElement>(null);
 const phase=session?.phase??'import';
 const selected=stores.filter(s=>session?.selected.includes(s.key));
 const active=selected.find(s=>s.key===storeKey)??selected[0];
 const progress=session?counts(session):{total:0,done:0,prices:0,pending:0,unavailable:0};
 const categories=useMemo(()=>[...new Set(session?.products.map(p=>p.category)??[])],[session?.products]);
 const matches=(p:Product)=>(category===''||p.category===category)&&p.name.toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR'));
 const currentRows=session&&active?session.products.filter(p=>matches(p)&&(filter==='all'||Boolean(session.entries[entryKey(p.id,active.key)])===(filter==='done'))):[];

 useEffect(()=>{
  try{if(session)localStorage.setItem(storageKey,JSON.stringify(session));else localStorage.removeItem(storageKey);setStorageOK(true);}
  catch{setStorageOK(false);}
 },[session]);
 function resetFilters(){setFilter('pending');setCategory('');setQuery('');setErrors({});}
 function clearSession(){
  if(session&&!window.confirm('Apagar esta pesquisa e todos os preços registrados neste navegador? Exporte o resultado antes de apagar.'))return;
  setSession(null);setNotice('');resetFilters();
 }
 async function importFile(file?:File){
  if(!file)return;
  setBusy(true);setNotice('');
  try{
   const form=new FormData();form.append('file',file);
   const r=await fetch(api+'/import',{method:'POST',body:form});
   const d=await r.json();
   if(!r.ok)throw new Error(d.error||'Não foi possível importar a planilha.');
   setSession({version:1,phase:'setup',fileName:d.fileName,products:d.products,selected:stores.map(s=>s.key),entries:{},drafts:{},startedAt:new Date().toISOString()});
   resetFilters();
   if(d.missingPrices)setNotice(d.missingPrices+' produto(s) sem referência Obramax válida. Será possível registrar preços, mas sem comparação de cores.');
  }catch(e){setNotice(e instanceof Error?e.message:'Falha na importação.');}
  finally{setBusy(false);if(fileRef.current)fileRef.current.value='';}
 }
 function toggleStore(key:StoreKey){
  setSession(s=>s?{...s,selected:s.selected.includes(key)?s.selected.filter(k=>k!==key):[...s.selected,key]}:s);
 }
 function start(){
  if(!session?.selected.length)return;
  setStoreKey(stores.find(s=>session.selected.includes(s.key))!.key);resetFilters();setNotice('');
  setSession(s=>s?{...s,phase:'research'}:s);
 }
 function updateDraft(key:string,patch:Partial<Draft>){
  setSession(s=>s?{...s,drafts:{...s.drafts,[key]:{...emptyDraft,...s.drafts[key],...patch}}}:s);
  if(errors[key])setErrors(e=>({...e,[key]:''}));
 }
 function getDraft(p:Product,store:Store):Draft{
  const key=entryKey(p.id,store.key),entry=session?.entries[key];
  return session?.drafts[key]??(entry?{price:amount(entry.price),note:entry.note,url:entry.url}:emptyDraft);
 }
 function save(p:Product,store:Store,status:Status,focusNext=false){
  const key=entryKey(p.id,store.key),draft=getDraft(p,store);
  const entry=makeEntry(status,draft);
  if(!entry){setErrors(e=>({...e,[key]:safeURL(draft.url)===null?'Use um link http:// ou https:// válido.':'Informe um preço maior que zero (ex.: 32,90).'}));return;}
  setSession(s=>s?{...s,entries:{...s.entries,[key]:entry},drafts:{...s.drafts,[key]:{...draft,price:amount(entry.price)}}}:s);
  setErrors(e=>({...e,[key]:''}));
  if(focusNext){const i=currentRows.findIndex(x=>x.id===p.id);const next=currentRows[i+1];if(next)requestAnimationFrame(()=>document.getElementById('price-'+entryKey(next.id,store.key))?.focus());}
 }
 function reopen(p:Product,store:Store){
  const key=entryKey(p.id,store.key);
  setSession(s=>{if(!s)return s;const entries={...s.entries};delete entries[key];return {...s,entries};});
  setNotice('');
 }
 function navigateStore(key:StoreKey){setStoreKey(key);setFilter('pending');setNotice('');}
 function goNextStore(){
  if(!session||!active)return;
  const i=selected.findIndex(s=>s.key===active.key);
  const next=[...selected.slice(i+1),...selected.slice(0,i)].find(s=>counts(session,s.key).pending>0);
  if(next){navigateStore(next.key);setCategory('');setQuery('');}
 }
 function finish(){
  if(!session||progress.pending||!progress.total)return;
  setSession(s=>s?{...s,phase:'results',finishedAt:s.phase==='results'?s.finishedAt??new Date().toISOString():new Date().toISOString()}:s);
  setCategory('');setQuery('');setNotice('');
  window.scrollTo({top:0});
 }
 function download(){
  if(!session||session.phase!=='results'||progress.pending)return;
  const blob=new Blob([exportCsv(session,detailExport)],{type:'text/csv;charset=utf-8;'});
  const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='comparativo-obramax-'+(detailExport?'detalhado-':'')+new Date().toISOString().slice(0,10)+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 async function copyProduct(name:string){try{await navigator.clipboard.writeText(name);setNotice('Descrição copiada.');}catch{setNotice('Não foi possível copiar. Selecione a descrição do produto.');}}
 const priceView=(entry:Entry|undefined,base:number|null)=>{
  if(!entry)return <span className="muted">Pendente</span>;
  if(entry.status!=='price'||entry.price===null)return <span className="muted">{statusLabels[entry.status]}</span>;
  const diff=base===null?null:(entry.price/base-1)*100;
  return <div className={'result-price '+(diff===null?'':entry.price<base!?'lower':entry.price>base!?'higher':'equal')}><strong>{money(entry.price)}</strong>{diff!==null&&<small>{diff>0?'+':''}{diff.toFixed(1).replace('.',',')}%</small>}</div>;
 };
 return <>
 <div className="app-shell" aria-hidden={tutorialOpen?true:undefined}>
  <aside className="sidebar">
   <div className="brand"><img className="brand-logo" src="/obramax-logo.svg" alt="Obramax — Atacado de Construção"/><div><b>Comparador de preços</b><small>Brasília SIA</small></div></div>
   <nav aria-label="Etapas da pesquisa">
    <div className="side-label">PESQUISA DE PREÇOS</div>
    <button className={'nav '+(phase==='import'||phase==='setup'?'active':'')} disabled={phase!=='import'} onClick={()=>{if(!session)fileRef.current?.click();}}><FileSpreadsheet size={18}/> Importar e configurar</button>
    <button className={'nav '+(phase==='research'?'active':'')} disabled={!session||session.phase==='setup'} onClick={()=>{setSession(s=>s?{...s,phase:'research',finishedAt:undefined}:s);resetFilters();}}><ClipboardList size={18}/> Coletar preços</button>
    <button className={'nav '+(phase==='results'?'active':'')} disabled={!session||!progress.total||progress.pending>0||session.phase==='setup'} onClick={finish}><BarChart3 size={18}/> Resultado final</button>
   </nav>
   <div className="sidebar-bottom"><button id="tutorial-launch" className="help-btn" onClick={()=>setTutorialOpen(true)}><HelpCircle size={17}/> Como usar / Tutorial</button>{session&&<button className="clear-btn" onClick={clearSession}><Trash2 size={15}/> Apagar pesquisa / nova pesquisa</button>}<small>Versão 3.1 · Pesquisa assistida</small></div>
  </aside>
  <main className="main">
   <header className="topbar"><div><div className="eyebrow">OBRAMAX BRASÍLIA SIA</div><h1>{phase==='import'?'Importar planilha':phase==='setup'?'Configurar pesquisa':phase==='research'?'Coleta de preços':'Resultado da pesquisa'}</h1></div><span className="demo-pill"><span className="status-dot"/> Pesquisa manual</span></header>
   {!storageOK&&<div className="notice" role="alert"><AlertCircle size={16}/> Não foi possível salvar neste navegador. Não recarregue a página antes de exportar.</div>}
   {notice&&<div className="notice" role="status"><AlertCircle size={16}/>{notice}<button onClick={()=>setNotice('')} aria-label="Fechar aviso">×</button></div>}
   {phase==='import'&&<section className="panel import-panel">
    <h2>Selecione a planilha de produtos</h2><p>Os preços da Obramax serão usados como referência; os preços dos concorrentes serão lançados por você.</p>
    <div className="dropzone"><div className="upload-icon"><FileUp size={30}/></div><h3>Importar Excel ou CSV</h3><p>XLSX, XLS ou CSV · Máximo 10 MB</p><input ref={fileRef} type="file" aria-label="Planilha de produtos" accept=".xlsx,.xls,.csv" onChange={e=>importFile(e.target.files?.[0])}/><button className="btn primary" disabled={busy} onClick={()=>fileRef.current?.click()}>{busy?<LoaderCircle className="spin" size={18}/>:<FileUp size={18}/>} {busy?'Importando…':'Escolher arquivo'}</button></div>
    <div className="format-box"><h3>Formato esperado</h3><div className="format-columns"><span>Produto</span><span>Categoria</span><span>Preço Obramax</span></div><p>Use descrições com marca, peso e dimensões. Ex.: Cimento CP II 50kg Votoran.</p></div>
    <p className="footnote">A pesquisa fica salva neste navegador até ser apagada. Em computador compartilhado, exporte o CSV e apague a pesquisa ao terminar.</p>
   </section>}
   {phase==='setup'&&session&&<div className="setup-layout">
    <section className="panel"><div className="panel-heading"><div><h2>Planilha importada</h2><p>{session.fileName}</p></div><CheckCircle2 size={24} color="#218451"/></div>
     <div className="setup-stats"><div><b>{session.products.length}</b><span>Produtos</span></div><div><b>{categories.length}</b><span>Categorias</span></div><div><b>{session.products.filter(p=>p.obramax!==null).length}</b><span>Preços de referência</span></div></div>
     <div className="table-scroll"><table className="preview"><thead><tr><th>Produto</th><th>Categoria</th><th>Obramax SIA</th></tr></thead><tbody>{session.products.slice(0,6).map(p=><tr key={p.id}><td>{p.name}</td><td>{p.category}</td><td>{money(p.obramax)}</td></tr>)}</tbody></table></div>{session.products.length>6&&<p className="footnote">+ {session.products.length-6} produtos</p>}
    </section>
    <section className="panel"><div className="panel-heading"><div><h2>Concorrentes</h2><p>Escolha as lojas que serão pesquisadas.</p></div><button className="text-button" onClick={()=>setSession(s=>s?{...s,selected:s.selected.length===stores.length?[]:stores.map(x=>x.key)}:s)}>{selected.length===stores.length?'Desmarcar todas':'Selecionar todas'}</button></div>
     <div className="store-checks">{stores.map(s=><label className={'store-check '+(session.selected.includes(s.key)?'checked':'')} key={s.key}><input type="checkbox" checked={session.selected.includes(s.key)} onChange={()=>toggleStore(s.key)}/><div><strong>{s.name}</strong><small>{s.key==='liven'?'E-commerce do Grupo Só Reparos':s.domain}</small></div></label>)}</div>
     <div className="setup-footer"><span><strong>{progress.total}</strong> consultas · {selected.length} lojas</span><button className="btn primary" disabled={!selected.length} onClick={start}>Iniciar pesquisa <ArrowRight size={17}/></button></div>
    </section>
   </div>}
   {(phase==='research'||phase==='results')&&session&&<>
    <section className="stats">
      <div className="stat-card"><span>Produtos</span><b>{session.products.length}</b><small>{selected.length} concorrentes</small></div>
      <div className="stat-card"><span>Consultas concluídas</span><b>{progress.done}<small> / {progress.total}</small></b><small>{progress.pending} pendentes</small></div>
      <div className="stat-card"><span>Preços coletados</span><b className="green">{progress.prices}</b><small>Informados manualmente</small></div>
      <div className="stat-card"><span>Sem preço</span><b>{progress.unavailable}</b><small>Não encontrados ou indisponíveis</small></div>
    </section>
    {phase==='research'&&active&&<>
      <section className="panel progress-panel"><div className="panel-heading"><div><h2>Progresso da pesquisa</h2><p>{progress.done} de {progress.total} consultas concluídas · {Math.round(progress.done/progress.total*100)}%</p></div><button className="btn primary" disabled={progress.pending!==0} onClick={finish}><CheckCircle2 size={17}/> Finalizar pesquisa</button></div><div className="progress-track" role="progressbar" aria-label="Progresso da pesquisa" aria-valuenow={progress.done} aria-valuemax={progress.total} aria-valuemin={0}><div style={{width:(progress.done/progress.total*100)+'%'}}/></div><div className="progress-hint">{progress.pending?'Registre um preço ou marque uma situação sem preço para concluir cada consulta.':'Todas as consultas concluídas. Gere a tabela final.'} <span><Check size={13}/> {storageOK?'Salvo neste navegador':'Não salvo'}</span></div></section>
      <div className="research-layout">
       <section className="panel stores-panel" aria-label="Concorrentes selecionados"><h2><StoreIcon size={17}/> Concorrentes</h2>{selected.map(s=>{const c=counts(session,s.key);return <button key={s.key} className={'store-tab '+(active.key===s.key?'chosen':'')} onClick={()=>navigateStore(s.key)} aria-pressed={active.key===s.key}><div><strong>{s.name}</strong><small>{c.done} / {c.total} concluídas</small></div>{c.pending===0?<CheckCircle2 color="#218451" size={18}/>:<ChevronDown className="store-arrow" size={16}/>}</button>;})}</section>
       <section className="panel collection-panel">
        <div className="panel-heading"><div><h2>{active.name}</h2><p>{active.key==='liven'?'Preços do e-commerce; não equivalem aos da Só Reparos física.':'Configure a região Brasília/DF no site e confira embalagem e unidade.'}</p></div><a className="btn outline" href={active.url} target="_blank" rel="noreferrer">Abrir loja <ExternalLink size={15}/></a></div>
        <div className="filters"><label className="search"><Search size={16}/><input aria-label="Filtrar produtos" placeholder="Buscar produto..." value={query} onChange={e=>setQuery(e.target.value)}/></label><label className="select-wrap"><select aria-label="Categoria" value={category} onChange={e=>setCategory(e.target.value)}><option value="">Todas as categorias</option>{categories.map(c=><option key={c} value={c}>{c}</option>)}</select><ChevronDown size={15}/></label><label className="select-wrap"><select aria-label="Situação" value={filter} onChange={e=>setFilter(e.target.value as typeof filter)}><option value="pending">Pendentes</option><option value="all">Todos</option><option value="done">Concluídos</option></select><ChevronDown size={15}/></label></div>
        <div className="collection-list">{currentRows.map(p=>{
         const key=entryKey(p.id,active.key),entry=session.entries[key],draft=getDraft(p,active);
         return <article className={'collection-row '+(entry?'completed':'')} key={key}>
          <div className="product-info"><div className="product-title"><span className="category-tag">{p.category}</span><h3>{p.name}</h3><div className="reference">Obramax SIA <b>{money(p.obramax)}</b></div></div><div className="product-links"><a className="btn primary compact" href={searchLink(p,active)} target="_blank" rel="noreferrer"><Search size={15}/> Buscar produto <ExternalLink size={13}/></a><a className="btn outline compact" href={directLink(p,active)} target="_blank" rel="noreferrer">{active.key==='coqueiro'?'Busca na loja':'Site da loja'} <ExternalLink size={13}/></a><button className="btn outline icon-button" title="Copiar descrição" aria-label={'Copiar descrição de '+p.name} onClick={()=>copyProduct(p.name)}><Copy size={16}/></button></div></div>
          {entry?<div className="saved-entry"><div>{entry.status==='price'?<strong>{money(entry.price)}</strong>:<strong>{statusLabels[entry.status]}</strong>}<small><CheckCircle2 size={13}/> Concluído · {dateLabel(entry.checkedAt)}</small>{entry.note&&<small>{entry.note}</small>}{entry.url&&<a href={entry.url} target="_blank" rel="noreferrer">Fonte registrada <ExternalLink size={12}/></a>}</div><button className="btn outline" onClick={()=>reopen(p,active)}>Editar / reabrir</button></div>:
          <div className="entry-form"><form onSubmit={e=>{e.preventDefault();save(p,active,'price',true);}}><label htmlFor={'price-'+key}>Preço encontrado</label><div className="price-input-row"><div className="currency-input"><span>R$</span><input id={'price-'+key} aria-label={'Preço de '+p.name+' em '+active.name} inputMode="decimal" placeholder="0,00" value={draft.price} onChange={e=>updateDraft(key,{price:e.target.value})}/></div><button type="submit" className="btn primary" disabled={!draft.price.trim()}>Salvar <Check size={16}/></button></div></form>
           <div className="unavailable-actions"><span>Sem preço?</span><button className="small-action" onClick={()=>save(p,active,'not_found')}>Não encontrado</button><button className="small-action" onClick={()=>save(p,active,'no_price')}>Sem preço</button><button className="small-action" onClick={()=>save(p,active,'not_comparable')}>Não equivalente</button></div>
           <details className="details"><summary>Fonte e observações (opcional)</summary><label>Link da oferta<input type="url" placeholder="https://..." value={draft.url} onChange={e=>updateDraft(key,{url:e.target.value})}/></label><label>Observação<input placeholder="Ex.: Pix, unidade SIA, indisponível…" value={draft.note} onChange={e=>updateDraft(key,{note:e.target.value})}/></label></details>{errors[key]&&<small className="error" role="alert">{errors[key]}</small>}
          </div>}
         </article>;
        })}</div>
        {!currentRows.length&&<div className="empty"><CheckCircle2 size={28}/><h3>{counts(session,active.key).pending===0?'Loja concluída!':'Nenhum produto neste filtro'}</h3><p>{counts(session,active.key).pending===0?'Todos os itens desta loja foram registrados.':'Altere os filtros para visualizar outras consultas.'}</p>{counts(session,active.key).pending===0&&progress.pending>0&&<button className="btn primary" onClick={goNextStore}>Próxima loja pendente <ArrowRight size={16}/></button>}</div>}
        {currentRows.length>0&&<div className="collection-footer"><span>{currentRows.length} produto(s) nesta visualização</span>{progress.pending>0&&<button className="btn outline" onClick={goNextStore} disabled={!selected.some(s=>s.key!==active.key&&counts(session,s.key).pending>0)}>Próxima loja pendente <ArrowRight size={16}/></button>}</div>}
       </section>
      </div>
    </>}
    {phase==='results'&&<section className="panel result-panel">
     <div className="panel-heading"><div><h2>Tabela comparativa de preços</h2><p>Finalizada em {session.finishedAt?dateLabel(session.finishedAt):'—'} · {session.fileName}</p></div><div className="actions"><button className="btn outline" onClick={()=>{setSession(s=>s?{...s,phase:'research',finishedAt:undefined}:s);resetFilters();setFilter('all');}}><ArrowLeft size={16}/> Revisar pesquisa</button><button className="btn primary" onClick={download}><Download size={17}/> Exportar CSV</button></div></div>
     <div className="filters"><label className="search"><Search size={16}/><input aria-label="Buscar produto na tabela" placeholder="Buscar produto..." value={query} onChange={e=>setQuery(e.target.value)}/></label><label className="select-wrap"><select aria-label="Categoria" value={category} onChange={e=>setCategory(e.target.value)}><option value="">Todas as categorias</option>{categories.map(c=><option key={c} value={c}>{c}</option>)}</select><ChevronDown size={15}/></label><label className="export-option"><input type="checkbox" checked={detailExport} onChange={e=>setDetailExport(e.target.checked)}/> Exportar com fontes e observações</label></div>
     <div className="legend"><span><i className="green-dot"/> Abaixo da Obramax</span><span><i className="red-dot"/> Acima da Obramax</span><span><i className="gray-dot"/> Igual, sem referência ou sem preço</span></div>
     {categories.filter(c=>category===''||category===c).map(c=>{const products=session.products.filter(p=>p.category===c&&matches(p));return products.length?<div className="category-block" key={c}><div className="category-title"><span>{c}</span><small>{products.length} produtos</small></div><div className="table-scroll"><table className="results-table" style={{minWidth:Math.max(650,240+132*(selected.length+1))}}><thead><tr><th>Produto</th><th>Obramax SIA</th>{selected.map(s=><th key={s.key}>{s.name}</th>)}</tr></thead><tbody>{products.map(p=><tr key={p.id}><td className="product-name">{p.name}</td><td><b>{money(p.obramax)}</b></td>{selected.map(s=>{const e=session.entries[entryKey(p.id,s.key)];return <td key={s.key}>{priceView(e,p.obramax)}{e?.url&&<a className="source-link" href={e.url} target="_blank" rel="noreferrer">Fonte <ExternalLink size={11}/></a>}{e?.note&&<small className="result-note">{e.note}</small>}</td>;})}</tr>)}</tbody></table></div></div>:null;})}
     {!session.products.some(matches)&&<div className="empty">Nenhum produto corresponde aos filtros.</div>}
     <p className="footnote">Valores registrados pelo usuário. Confira marca, embalagem, região, disponibilidade e condição de pagamento. Ausências não são tratadas como zero. O CSV inclui todos os produtos, independentemente dos filtros visíveis.</p>
    </section>}
    <p className="footnote"><Clock3 size={13}/> Os dados da pesquisa permanecem neste navegador, sem uma base de dados dedicada. Exporte antes de apagar.</p>
   </>}
  </main>
 </div>
 {tutorialOpen&&<Tutorial onClose={dismissTutorial}/>}
 </>;
}
export default App;

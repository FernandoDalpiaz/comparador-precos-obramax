import {useEffect,useRef,useState} from 'react';
import {ArrowLeft,ArrowRight,Check,CheckCircle2,ClipboardList,Download,ExternalLink,FileSpreadsheet,Search,Store,Table2,X} from 'lucide-react';

export const tutorialKey='comparador-obramax-tutorial-v1';
export function shouldShowTutorial(){
 try{return localStorage.getItem(tutorialKey)!=='seen';}catch{return true;}
}

const steps=[
 {title:'Importe sua planilha',description:'Carregue um arquivo Excel ou CSV com os produtos, as categorias e os preços da Obramax Brasília SIA. Esses preços serão a referência de comparação.',icon:FileSpreadsheet,preview:'import'},
 {title:'Escolha os concorrentes',description:'Selecione as lojas que deseja pesquisar. Você pode desmarcar as que não fazem parte do levantamento. Depois, clique em Iniciar pesquisa.',icon:Store,preview:'stores'},
 {title:'Pesquise e registre os preços',description:'Abra o link de busca de cada produto em uma nova aba. Confira a região, a marca e a embalagem no site da loja, volte ao comparador e registre o valor. Se quiser, adicione a fonte e uma observação.',icon:Search,preview:'price'},
 {title:'Conclua todas as consultas',description:'Se não localizar um produto, não houver preço ou o item não for equivalente, marque a situação correspondente. A barra de progresso indica o que falta. A pesquisa fica salva neste navegador.',icon:ClipboardList,preview:'progress'},
 {title:'Compare e exporte',description:'Ao concluir as consultas, clique em Finalizar pesquisa. A tabela mostra os preços por categoria e por loja: verde quando são menores que a Obramax e vermelho quando são maiores. Exporte o CSV para abrir no Excel.',icon:Table2,preview:'result'}
] as const;

function Preview({kind}:{kind:typeof steps[number]['preview']}){
 switch(kind){
 case 'import':return <div className="tutorial-illustration"><div className="tutorial-sheet"><div className="tutorial-sheet-title"><FileSpreadsheet size={21}/><span>planilha.xlsx</span></div><div className="tutorial-sheet-grid"><b>Produto</b><b>Categoria</b><b>Preço Obramax</b><span>Cimento 50 kg</span><span>Sacaria</span><span>R$ 35,00</span></div></div></div>;
 case 'stores':return <div className="tutorial-illustration tutor-store-list"><div><CheckCircle2 size={18}/><strong>Lojas Coqueiro</strong></div><div><CheckCircle2 size={18}/><strong>Leroy Merlin</strong></div><div><span className="tutorial-checkbox"/><strong>Demacol</strong></div></div>;
 case 'price':return <div className="tutorial-illustration"><div className="tutorial-price-demo"><div><strong>Cimento 50 kg</strong><small>Obramax: R$ 35,00</small></div><div className="tutorial-demo-link"><Search size={15}/> Buscar produto <ExternalLink size={14}/></div><div className="tutorial-price-entry"><span>R$ 29,90</span><b><Check size={14}/> Salvar</b></div></div></div>;
 case 'progress':return <div className="tutorial-illustration"><div className="tutorial-progress-demo"><div><strong>8 de 10 consultas</strong><b>80%</b></div><div className="tutorial-track"><span/></div><div className="tutorial-status-demo"><span>Não encontrado</span><span>Sem preço</span><span>Não equivalente</span></div></div></div>;
 case 'result':return <div className="tutorial-illustration"><div className="tutorial-sheet"><div className="tutorial-sheet-grid result-demo"><b>Obramax</b><b>Loja A</b><b>Loja B</b><strong>R$ 35,00</strong><strong className="lower">R$ 29,90</strong><strong className="higher">R$ 39,90</strong></div><div className="tutorial-export"><Download size={15}/> Exportar CSV</div></div></div>;
 }
}

export default function Tutorial({onClose}:{onClose:()=>void}){
 const [step,setStep]=useState(0);
 const modal=useRef<HTMLDivElement>(null);
 const primary=useRef<HTMLButtonElement>(null);
 const closeRef=useRef(onClose);
 closeRef.current=onClose;
 const current=steps[step],Icon=current.icon;
 useEffect(()=>{
  const prior=document.activeElement instanceof HTMLElement?document.activeElement:null;
  const overflow=document.body.style.overflow;
  document.body.style.overflow='hidden';
  primary.current?.focus();
  const onKey=(event:KeyboardEvent)=>{
   if(event.key==='Escape'){event.preventDefault();closeRef.current();return;}
   if(event.key==='Tab'){
    const focusables=Array.from(modal.current?.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],[tabindex="0"]')??[]);
    const first=focusables[0],last=focusables[focusables.length-1];
    if(!first||!last)return;
    if(event.shiftKey&&(document.activeElement===first||!modal.current?.contains(document.activeElement))){event.preventDefault();last.focus();}
    else if(!event.shiftKey&&(document.activeElement===last||!modal.current?.contains(document.activeElement))){event.preventDefault();first.focus();}
   }
  };
  document.addEventListener('keydown',onKey);
  return ()=>{
   document.body.style.overflow=overflow;
   document.removeEventListener('keydown',onKey);
   if(prior&&prior!==document.body&&prior.isConnected)prior.focus();
   else document.getElementById('tutorial-launch')?.focus();
  };
 },[]);
 useEffect(()=>{primary.current?.focus();},[step]);
 return <div className="tutorial-overlay">
  <div ref={modal} className="tutorial-modal" role="dialog" aria-modal="true" aria-labelledby="tutorial-title" aria-describedby="tutorial-description">
   <div className="tutorial-header"><img src="/obramax-logo.svg" alt="Obramax — Atacado de Construção"/><button type="button" className="tutorial-close" onClick={onClose} aria-label="Fechar tutorial"><X size={23}/></button></div>
   <div className="tutorial-body">
    <div className="tutorial-step-row"><span className="tutorial-step-icon"><Icon size={22}/></span><span>Como usar o comparador</span><span className="tutorial-step-count">{step+1} de {steps.length}</span></div>
    <div className="tutorial-segments" aria-label={'Etapa '+(step+1)+' de '+steps.length}>{steps.map((s,i)=><span key={s.title} className={i<=step?'filled':''}/>)}</div>
    <h2 id="tutorial-title">{current.title}</h2>
    <p id="tutorial-description">{current.description}</p>
    <Preview kind={current.preview}/>
    <p className="tutorial-example-note">Exemplo ilustrativo</p>
   </div>
   <div className="tutorial-footer">
    <button type="button" className="text-button tutorial-skip" onClick={onClose}>Pular tutorial</button>
    <div className="tutorial-nav">
     {step>0&&<button type="button" className="btn outline" onClick={()=>setStep(s=>s-1)}><ArrowLeft size={16}/> Anterior</button>}
     <button type="button" ref={primary} className="btn primary" onClick={()=>step===steps.length-1?onClose():setStep(s=>s+1)}>{step===steps.length-1?'Começar':'Próximo'} {step===steps.length-1?<Check size={17}/>:<ArrowRight size={17}/>}</button>
    </div>
   </div>
  </div>
 </div>;
}

import {useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {flushSync} from 'react-dom';
import {ArrowRight,ArrowUpRight,BookOpen,ChevronLeft,ChevronRight,CodeXml,Compass,Download,FileJson,Info,List,Maximize2,Printer,RotateCw,Search,Square,Volume2,X} from 'lucide-react';
import {guide,useSettings,go,num,download} from '../settings';
import {Modal,Loading} from '../components/Common';
import {portal} from '../edition';
import {normalizeWords} from '../agentic/engine/axes';
import {AGENT_ORDER} from '../agentic/data/demoWedding';
import type {AgentId} from '../agentic/engine/types';
import {CAPABILITY_REGISTRY,TRANSVERSAL_CAPABILITIES} from '../agentic/engine/capabilities';
import {toolName} from '../wedding/presentation';
import {CircleFlow} from '../design-system/Dial';
import {LaboratoryContext,pens,pilot,url,type Plate} from '../design-system/reference';
import {loadBook,openPage,states,reference,pageLink,related,sources,type Book,type Notice} from './catalogue';
import {Appendix,Drawing} from './Drawings';
import '../design-system/system.css';
import './dossier.css';

function Index({book,active,onSelect}:{book:Book;active:Notice;onSelect:()=>void}){
 const [query,search]=useState('');
 const term=normalizeWords(query.trim());
 const matches=book.notices.filter(n=>!term||normalizeWords([num(n.position),n.nom,n.titre,n.groupe,states[n.statut],n.texte,...n.gestes,n.source,n.controle,n.limite,book.plates.find(p=>p.id===n.id)?.constat,...Object.keys(related[n.id]??{}),
   n.id==='capacites'?CAPABILITY_REGISTRY.map(c=>c.name+' '+c.id).join(' '):n.id==='agents'?AGENT_ORDER.map(t=>toolName(t)+' '+t).join(' '):n.id==='formules'?pilot.formulas.map(f=>f.name).join(' '):n.id==='moteurs'?TRANSVERSAL_CAPABILITIES.map(m=>m.label).join(' '):''
 ].join(' ')).includes(term));
 const list=useRef<HTMLDivElement>(null);
 useEffect(()=>{
   if(term)return;
   const nav=list.current,entry=nav?.querySelector<HTMLElement>('[aria-current]');if(!entry||!nav)return;
   const rect=entry.getBoundingClientRect(),box=nav.getBoundingClientRect();
   if(rect.top<box.top||rect.bottom>box.bottom)nav.scrollTop+=rect.top-box.top-box.height*.3;
 },[active,term]);
 return <div className="doc-index">
  <div className="doc-search"><Search/><input type="search" value={query} placeholder="Rechercher une planche" aria-label="Rechercher une planche" onChange={e=>search(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&matches.length===1)list.current?.querySelector('a')?.click()}}/>{query&&<button aria-label="Effacer le filtre" onClick={()=>search('')}><X/></button>}</div>
  <div className="doc-list" ref={list}>
   {Array.from(new Set(matches.map(n=>n.groupe))).map(group=><section key={group}>
    <h2>{group}</h2>
    {matches.filter(n=>n.groupe===group).map(n=><a key={n.id} href={pageLink(n.id)} aria-current={n===active?'page':undefined} onClick={onSelect}><small>{num(n.position)}</small>{n.nom}{n===active&&<ChevronRight/>}</a>)}
   </section>)}
   {!matches.length&&<p role="status">Aucune planche trouvée.<button onClick={()=>search('')}>Effacer la recherche</button></p>}
  </div>
 </div>;
}
function Article({book,n,print=false}:{book:Book;n:Notice;print?:boolean}){
 const {pref}=useSettings();
 const ds=book.plates.find(t=>t.id===n.id);
 // Seule une clé du registre public accompagne le passage au laboratoire.
 const [subject,inspect]=useState('');
 const target=openPage(n.id,subject);
 const [agent,pick]=useState<AgentId>('planning');
 const [mono,monochrome]=useState(false),[strong,strengthen]=useState(!!pref.contrast),[full,expand]=useState(false);
 const [revision,reset]=useState(0);
 const linked=ds??book.plates[0];
 const lab={...book,plate:linked,target:'',agent,pick:(v:AgentId)=>{pick(v);if(n.id==='agents'||n.id==='cadran')inspect(v)},inspect,mono,monochrome,strong,strengthen,full,expand:()=>expand(!full),reset:()=>reset(k=>k+1),excerpt:true};
 const layout=(figure:ReactNode,actions?:ReactNode,caption?:ReactNode)=><div className="doc-layout">
  <div className="doc-sketch">
   <div className="doc-field">
    <i/><i/><i/><i/>
    {ds&&<a href={target.href} title={target.name} aria-label="Agrandir dans le Design System" className="doc-max"><Maximize2/></a>}
    {figure}
   </div>
   {actions}
  </div>
  <div className="doc-notes">
   <div className="doc-state" data-state={n.statut}><i/>{states[n.statut]}{n.statut==='local'?' en local':n.statut==='essai'?' locale':''}</div>
   <p className="doc-lead">{n.texte}</p>
   <ol className={'doc-steps'+(n.id==='flux'?' doc-directions':'')}>{n.gestes.map((line,i)=>{const [head,...body]=line.split(' · ');return <li key={i}><div><b>{head}</b>{body.length>0&&<p>{body.join(' · ')}</p>}</div></li>})}</ol>
   {caption}
   <p className="doc-limit"><Info/>{n.limite}</p>
   <a className="doc-try" href={target.href}>{target.name}<ArrowUpRight/></a>
   {!print&&<details className="doc-data"><summary><CodeXml/>Fiche technique<ChevronRight/></summary><Data n={n} ds={ds} subject={subject}/></details>}
  </div>
 </div>;
 return <article data-sheet={n.id} className="doc-sheet" style={pens(mono,strong,window.devicePixelRatio||1)}>
  <header className="doc-heading">
   <div className="doc-title"><a className="doc-code" href={ds?target.href:'#/design-system'}><Compass/>Agentic Design System <ArrowUpRight/></a><h2 tabIndex={-1}>{n.titre}</h2></div>
   <div className="doc-counter"><span className="doc-code">Planche {num(n.position)} <i>/</i> {num(book.notices.length)}</span><div>
    <button aria-label="Planche précédente" disabled={n.position===1} onClick={()=>go(guide+'/dossier/'+book.notices[n.position-2].id)}><ChevronLeft/></button>
    <button aria-label="Planche suivante" disabled={n.position===book.notices.length} onClick={()=>go(guide+'/dossier/'+book.notices[n.position].id)}><ChevronRight/></button>
   </div></div>
  </header>
  <LaboratoryContext.Provider value={lab} key={revision}>
   {n.id==='flux'?<CircleFlow excerpt={({drawing,controls,mode,pulse,tools,source})=>layout(drawing,
    <div className="doc-flow-bar">{controls}<button className="doc-replay" title="Rejouer le flux" aria-label="Rejouer le flux" disabled={!tools.length} onClick={pulse}><RotateCw/></button></div>,
    <div className="doc-outlets" aria-live="polite"><h3>{source.role.split(' · ')[0]} <ArrowRight/> {mode==='convergence'?'CIRCLE +':`${tools.length} outil${tools.length>1?'s':''}`}</h3>
     {mode==='convergence'?<p>Le trajet s’arrête ici au centre. Choisissez Distribution pour afficher les outils.</p>:<div>{AGENT_ORDER.filter(t=>tools.includes(t)).map(t=><a key={t} href={url('agents',t)}>{toolName(t)}</a>)}</div>}
    </div>)}/>:layout(<Drawing note={n} print={print} notices={book.notices}/>)}
  </LaboratoryContext.Provider>
  {print&&<footer className="doc-print-detail"><Data n={n} ds={ds}/></footer>}
 </article>;
}
function Data({n,ds,subject}:{n:Notice;ds?:Plate;subject?:string}){
 const operation=n.id==='capacites'?'/'+(subject||CAPABILITY_REGISTRY[0].id):'';
 return <div className="doc-evidence"><p><b>Contrôle attendu.</b> {n.controle}</p>{ds&&<p>{ds.constat}</p>}<small>Sources · {sources(n,ds).join(' · ')}</small>
  {Object.entries(related[n.id]??{}).map(([name,href])=><a className="doc-inline-link" key={href} href={'#/'+href}>{name} <ArrowUpRight/></a>)}<Appendix id={n.id}/>
  {n.id!=='demande'&&<a className="doc-inline-link" href={pageLink('demande')+'/'+n.id+operation}>Préparer une demande IA <ArrowUpRight/></a>}
 </div>;
}
function Reader({book,heading}:{book:Book;heading:ReactNode}){
 const {path,motion,reading,speak}=useSettings();
 const note=book.notices.find(n=>n.id===path[2])??book.notices[0];
 const panel=useRef<HTMLDivElement>(null);
 const [toc,show]=useState(false),[info,explain]=useState(false),[printing,print]=useState(false);
 const [issue,fail]=useState(false);
 const exports=useMemo(()=>reference(book),[book]);
 useEffect(()=>{
  const before=()=>flushSync(()=>print(true)),after=()=>print(false);
  window.addEventListener('beforeprint',before);window.addEventListener('afterprint',after);
  return()=>{window.removeEventListener('beforeprint',before);window.removeEventListener('afterprint',after)};
 },[]);
 useEffect(()=>{
  const prev=document.title;document.title=note.titre+' · Mode d’emploi AIME®';
  panel.current?.scrollTo(0,0);
  panel.current?.querySelector('h2')?.focus({preventScroll:true});
  return()=>{document.title=prev};
 },[note.id,note.titre]);
 useEffect(()=>{
  const key=(e:KeyboardEvent)=>{
   if(e.altKey||e.ctrlKey||e.metaKey||document.querySelector('dialog[open]')||(e.target as HTMLElement)?.closest('input,select,button,textarea,summary,a,svg,pre'))return;
   if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;
   const next=book.notices[note.position+(e.key==='ArrowRight'?0:-2)];if(next){e.preventDefault();go(guide+'/dossier/'+next.id)}
  };
  window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);
 },[note,book]);
 const [done,sent]=useState(false);
 function exportReference(){
   fail(false);try{download('aime-reference-ia.json',JSON.stringify(exports,null,2));sent(true)}catch{fail(true)}
 }
 const close=()=>show(false);
 return <main className={'manual shell dossier'+(motion?'':' reduced')}>
  <aside className="manual-nav column">
    {heading}
    <div className="doc-wide-index"><Index book={book} active={note} onSelect={close}/></div>
    <div className="doc-bottom">
     <button className="doc-toc-btn" onClick={()=>show(true)}><List/>Sommaire</button>
     <button className="doc-ai" title="Référence IA" aria-label="Référence IA" onClick={()=>explain(true)}><FileJson/><span>Référence IA</span><ArrowUpRight/></button>
     <button title="Imprimer le dossier · PDF A4" aria-label="Imprimer le dossier · PDF A4" onClick={()=>window.print()}><Printer/><span>Imprimer · PDF A4</span></button>
     <button title={reading?'Arrêter':'Lire la planche'} aria-label={reading?'Arrêter':'Lire la planche'} onClick={()=>speak([note.titre,states[note.statut],note.texte,...note.gestes,note.limite,note.controle].join('\n'))}>{reading?<Square/>:<Volume2/>}</button>
    </div>
  </aside>
  <div className="doc-reading" ref={panel}>
   {book.fallback&&<small className="doc-backup" role="status">Édition intégrée · la mise à jour en ligne est indisponible.</small>}
   <Article book={book} n={note} key={note.id==='demande'?path.join('/'):note.id}/>
  </div>
  {printing&&<div className="doc-paper">{book.notices.map(n=><Article n={n} key={n.id} book={book} print/>)}</div>}
  {toc&&<Modal title="Sommaire" close={close}><Index book={book} active={note} onSelect={close}/></Modal>}
  {info&&<Modal title="Référence IA" close={()=>explain(false)}>
   <p className="body-copy">Un dossier structuré pour décrire une évolution sans réinventer le système. Le fichier JSON se lit comme une documentation et ne confère aucun droit.</p>
   <div className="doc-stats"><span>Planches du dossier <b>{book.notices.length}</b></span><span>Agents et capacités <b>{AGENT_ORDER.length} / {CAPABILITY_REGISTRY.length}</b></span><span>Formules et moteurs <b>{pilot.formulas.length} / {TRANSVERSAL_CAPABILITIES.length}</b></span></div>
   <p className="body-copy">Il contient les chemins, contrats, permissions, limites et contrôles attendus. Aucun projet privé, brouillon ni texte saisi n’est inclus.</p>
   <button className="btn light" onClick={exportReference}><Download/>Télécharger la référence JSON</button>
   {issue?<small role="alert">Impossible de préparer le fichier dans ce navigateur.</small>:done&&<small role="status">Fichier préparé : aime-reference-ia.json</small>}
   <a className="btn outline" href={pageLink('demande')+(note.id!=='demande'?'/'+note.id:'')} onClick={()=>explain(false)}>Préparer une demande <ArrowRight/></a>
   <a className="text-action" href={pageLink('audit')} onClick={()=>explain(false)}>Vérifications et limites <ArrowRight/></a>
  </Modal>}
 </main>;
}
export default function Dossier({heading}:{heading:ReactNode}){
 const [book,set]=useState<Book>(),[error,fail]=useState(false),[attempt,retry]=useState(0);
 useEffect(()=>{
  const ac=new AbortController();
  async function load(){
   try{
    const local=await loadBook(false,AbortSignal.any([ac.signal,AbortSignal.timeout(8500)]));
    if(ac.signal.aborted)return;set(local);
    if(portal||import.meta.env.VITE_PUBLICATIONS==='oui'){
     try{const latest=await loadBook(true,AbortSignal.any([ac.signal,AbortSignal.timeout(6000)]));if(!ac.signal.aborted)set(latest)}
     catch{if(!ac.signal.aborted)set({...local,fallback:true})}
    }
   }catch{if(!ac.signal.aborted)fail(true)}
  }
  void load();return()=>ac.abort();
 },[attempt]);
 if(error)return <section className="load" role="alert"><BookOpen/>Lecture du dossier impossible.<button className="btn" onClick={()=>{fail(false);retry(attempt+1)}}>Réessayer</button><a href={'#/'+guide}>Pas à pas</a></section>;
 return book?<Reader book={book} heading={heading}/>:<Loading/>;
}

import {useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {ArrowLeft,ArrowRight,ArrowUpRight,BookOpen,ChevronDown,ChevronLeft,ChevronRight,Compass,Download,FileJson,Grid2X2,KeyRound,List,LockKeyhole,Network,Printer,RotateCcw,Search,ShieldCheck,Sparkles,Square,UserRound,Volume2,X} from 'lucide-react';
import {guide,go,num,useSettings,weddingOn} from '../settings';
import {portal} from '../edition';
import {Modal,Loading} from '../components/Common';
import Experience from '../components/Experiences';
import {Delay,Example} from '../components/StoryScenes';
import {AGENT_ORDER} from '../agentic/data/demoWedding';
import {normalizeWords} from '../agentic/engine/axes';
import {INSTRUMENT_WORDS} from '../lib/wedding/words';
import {toolName} from '../wedding/presentation';
import {CapsulePlan,Token,Axes,Mark} from '../design-system/Ink';
import {pens} from '../design-system/reference';
import {DayStudy} from './Drawings';
import {contents,exampleDirectory,exercises,LessonInk,names,sceneKey,sections,storyLink,type Contents,type Entry,type Hints,type Track} from './lessons';
import '../design-system/system.css';
import './dossier.css';
import './walkthrough.css';

const clean=(s:string)=>normalizeWords(s).replace(/[^a-z0-9]+/g,'');
function Index({book,active,only,close}:{book:Contents;active:Entry;only?:Track;close:()=>void}){
 const [query,search]=useState('');
 const term=clean(query),box=useRef<HTMLDivElement>(null);
 const lists=(Object.keys(sections) as Track[]).filter(k=>!only||only===k).map(k=>({key:k,rows:book[k].filter(v=>!term||clean([v.menu,v.group,v.lead].join(' ')).includes(term))})).filter(t=>t.rows.length);
 useEffect(()=>{
  const list=box.current;
  if(!list)return;
  if(term){list.scrollTop=0;return}
  const item=list.querySelector<HTMLElement>('[aria-current]');
  if(!item)return;
  const group=item.closest('details');if(group)group.open=true;
  const r=item.getBoundingClientRect(),b=list.getBoundingClientRect();
  if(r.top<b.top||r.bottom>b.bottom){
   const heading=item.closest('details')?.querySelector('summary')?.getBoundingClientRect();
   const target=heading&&r.bottom-heading.top<=b.height-8?heading.top:r.top-b.height*.32;
   list.scrollTop+=target-b.top;
  }
 },[active,term,only]);
 return <div className="doc-index lesson-index">
  <div className="doc-search"><Search/><input type="search" placeholder="Rechercher dans le guide" aria-label="Rechercher dans le guide" value={query} onChange={e=>search(e.currentTarget.value)} onKeyDown={e=>{if(e.key==='Enter'&&lists.length===1&&lists[0].rows.length===1)box.current?.querySelector('a')?.click()}}/>{query&&<button aria-label="Effacer la recherche" onClick={()=>search('')}><X/></button>}</div>
  <div className={'doc-list'+(only?' lesson-compact':'')} ref={box} key={term?'filter':active.track}>
   {lists.map(({key,rows})=><details key={key} data-list={key} open={!!term||!!only||key===active.track||(active.track==='etapes'&&key==='exemples')}>
    <summary className="doc-code">{sections[key]}<small>{num(rows.length)}</small><ChevronDown/></summary>
    <div>{rows.map((item,i)=><div key={item.href}>
     {item.group&&item.group!==rows[i-1]?.group&&<h3>{item.group}</h3>}
     <a href={item.href} aria-label={item.menu} aria-current={item===active?'step':undefined} onClick={()=>{search('');close()}}>
      <small>{num(book[key].indexOf(item)+1)}</small><span>{item.menu}</span>{item===active&&<ChevronRight/>}
     </a>
    </div>)}</div>
   </details>)}
   {!lists.length&&<p role="status">Aucun résultat.<button onClick={()=>search('')}>Afficher le sommaire</button></p>}
   {!only&&!term&&<div className="lesson-extras"><a href="#/design-system"><Compass/>Agentic Design System<ArrowUpRight/></a><a href={`#/${guide}/dossier/demande`}><FileJson/>Préparer une demande IA<ArrowUpRight/></a></div>}
  </div>
 </div>;
}

type Part='AI'|'+'|'ME';
function CapsuleLesson({personal,initial='+'}:{personal:boolean;initial?:Part}){
 const [active,select]=useState<Part>(initial);
 const descriptions={
  AI:{name:'Talents',label:'AI',glyph:Sparkles,link:personal?'Mes talents':'Interroger AI',route:'ai',text:personal?'Déclarez vos talents, vos prestations et vos méthodes. Choisissez ensuite ce que vous souhaitez proposer.':'AI repère les prestataires et les compétences qui répondent à un besoin. Un même musicien peut aussi vous proposer de filmer la cérémonie.'},
  '+':{name:'Connexions',label:'CIRCLE +',glyph:Network,link:'Connexions et organisation',route:'circle',text:'Le + relie les talents à votre projet. Seuls les outils concernés reçoivent les informations que vous autorisez.'},
  ME:{name:'Mémoire',label:'ME',glyph:UserRound,link:'Ouvrir ME',route:'me',text:'ME rassemble votre identité, vos préférences, vos documents et vos souvenirs. Vous choisissez ce que vous gardez pour vous et ce que vous partagez.'}
 };
 const selected=descriptions[active];
 return <div className="lesson-capsule" data-active={active}>
  <div className="lesson-plate" role="group" aria-label="Capsule AIME AI + ME">
   <svg className="ds-vector" viewBox="-626 -212 1252 465" aria-hidden="true">
    <Axes w={604} h={192}/>
    <g className="ds-axes"><circle r="176"/><path d="M-566 -113H566 M-566 113H566 M-526 -145V145 M525 -145V145 M-333 -150V125 M332 -150V125"/></g>
    <g className="ds-detail"><Mark x={-526} y={-113}/><Mark x={525} y={-113}/><Mark x={-526} y={113}/><Mark x={525} y={113}/></g>
    <CapsulePlan partId={active}/>
    {Object.keys(descriptions).map((part,i)=>{const x=(i-1)*333,y=i===1?158:113;return <g key={part} transform={`translate(${x} 0)`}>
     <line y1={y} y2="233" className={part===active?'ds-hot ds-principal':'ds-detail'}/><circle cy={y} r="4.5" fill="var(--ink)"/>
     <circle cy="233" r="5" fill="white" className={part===active?'ds-hot ds-principal':'ds-contour'}/>
    </g>})}
   </svg>
   {(Object.keys(descriptions) as Part[]).map((part,i)=><button key={part} className={'hit '+descriptions[part].route+(i===1?' plus':'')} aria-pressed={part===active} aria-label={descriptions[part].label+' · '+descriptions[part].name} onClick={()=>select(part)}><span>{descriptions[part].name}</span></button>)}
  </div>
  <Detail icon={<selected.glyph/>} label={selected.label} to={'application/'+selected.route} action={selected.link}>{selected.text}</Detail>
 </div>;
}
function Detail({icon,label,children,to,action}:{icon?:ReactNode;label:string;children:ReactNode;to:string;action:string}){
 return <div className="lesson-detail" aria-live="polite">
   {icon&&<Token size={56}>{icon}</Token>}<div><h3>{label}</h3><p>{children}</p></div><a href={'#/'+to}>{action}<ArrowUpRight/></a>
 </div>;
}
function Tools({personal}:{personal:boolean}){
 const {cfg}=useSettings();
 const [index,inspect]=useState(0);
 const tool=AGENT_ORDER[index],enabled=!personal&&weddingOn(cfg);
 return <div className="lesson-instruments">
  <div>{AGENT_ORDER.map((k,i)=><button key={k} aria-pressed={i===index} onClick={()=>inspect(i)}><Token id={k} size={64} selected={i===index}/>{toolName(k)}</button>)}</div>
  <Detail label={toolName(tool)} to={personal?'studio/talents':enabled?'application/'+tool:'studio/talents'} action={enabled?'Ouvrir '+toolName(tool):personal?'Voir mes talents':'Choisir Mariage dans Ma capsule'}>
   {INSTRUMENT_WORDS[index][1]} Retrouvez ses actions dans Aperçu, ses priorités dans À faire et les modifications dans Historique.
  </Detail>
 </div>;
}
function Start({entry,personal}:{entry:Entry;personal:boolean}){
 if(entry.id==='1')return <CapsuleLesson personal={personal}/>;
 if(entry.id==='4')return <div className="lesson-file">
  <div className="lesson-process"><div><Token size={86}><LockKeyhole/></Token>Projet privé</div><ArrowRight/><div><Token size={86}><KeyRound/></Token>Phrase secrète</div><ArrowRight/><div><Token size={86}><Download/></Token>Fichier .aime</div></div>
  <Detail icon={<ShieldCheck/>} label="Sauvegarde et restauration" to="application/sauvegarde" action="Ouvrir mes sauvegardes">Choisissez une phrase secrète et téléchargez le fichier .aime. Gardez la phrase séparément. Pour restaurer le projet, saisissez-la puis ouvrez le fichier. L’original reste intact.</Detail>
 </div>;
 if(personal)return <div className="lesson-file">
   <svg className="ds-vector" viewBox="-612 -185 1224 370" aria-hidden="true"><Axes w={600} h={172}/><CapsulePlan partId={entry.id==='2'?'ME':'+'}/></svg>
   {entry.id==='2'?<Detail icon={<ShieldCheck/>} label="Champs autorisés" to="studio/identite" action="Choisir mes partages">Dans ME, choisissez les champs accessibles. Dans AI, renseignez votre formule et son tarif. Votre méthode privée reste dans votre espace.</Detail>:<Detail icon={<Network/>} label="Simuler avant de choisir" to="application/connexions" action="Choisir une capsule">Ouvrez une fiche, choisissez Simuler et ajustez les horaires. Pour garder le résultat, choisissez Confirmer et vérifiez chaque information avant de valider.</Detail>}
 </div>;
 if(entry.id==='3')return <Tools personal={personal}/>;
 return <div className="lesson-file"><Example compact/><Detail icon={<Grid2X2/>} label="La réception · simulation" action="Essayer avec mon projet" to="application/essais">Chaque invité ajoute un repas. Au-delà de huit personnes par table, prévoyez une table de plus. Essayez vos propres chiffres dans « Et si… » avant de valider.</Detail></div>;
}
const ink={
 token:(node:ReactNode)=><Token size={76}>{node}</Token>,
 mini:(active:boolean)=><svg aria-hidden="true" className="ds-vector lesson-mini" viewBox="-545 -172 1090 344"><CapsulePlan tiny selected={active}/></svg>
};
function Scene({id,personal}:{id:string;personal:boolean}){
 if(id==='liens')return <Example compact/>;
 if(id==='essais')return <Delay/>;
 if(id==='jour')return <DayStudy/>;
 if(id==='skills')return <Tools personal={personal}/>;
 if(id==='hero'||id==='ai'||id==='me')return <CapsuleLesson personal={personal} initial={id==='ai'?'AI':id==='me'?'ME':'+'}/>;
 return <Experience id={id}/>;
}
function Field({children}:{children:ReactNode}){
 return <div className="doc-field lesson-field"><i/><i/><i/><i/>{children}</div>;
}
function Exercises({entry,book,personal,sheets,restart}:{entry:Entry;book:Contents;personal:boolean;sheets:Hints;restart:()=>void}){
 const [revision,reset]=useState(0);
 const chapter=entry.track==='chapitres';
 const item=chapter?book.exemples.find(e=>e.id===entry.id):entry;
 const variants=item&&book.exemples.filter(e=>e.group===item.group);
 const cue=sheets[entry.id];
 return <div className="doc-layout lesson-layout">
  <div className="doc-sketch">
   {variants&&<div className="lesson-variants" role="group" aria-label={item?.group}>{variants.map(v=><a key={v.href} aria-current={v===item?'page':undefined} href={v.href}>{v.title}</a>)}</div>}
   <Field><Scene id={entry.id} key={sceneKey(entry.id)+revision} personal={personal}/></Field>
   <button type="button" className="lesson-reset" onClick={()=>reset(n=>n+1)}><RotateCcw/>Recommencer</button>
  </div>
  <div className="doc-notes">
   <div className="doc-state" data-state={item||entry.id==='jour'?'essai':'local'}><i/>{item||entry.id==='jour'?'Simulation locale':'Prise en main'}</div>
   {cue?<ol className="doc-steps"><li><div><b>À essayer</b><p>{cue.geste}</p></div></li><li><div><b>À retenir</b><p>{cue.repere}</p></div></li></ol>:<button role="alert" onClick={restart}>Consigne indisponible · Réessayer</button>}
   <p className="doc-limit"><LockKeyhole/>Cet exercice ne modifie pas votre projet.</p>
   <a className="doc-try" href={storyLink(entry)}>Voir dans Découvrir<ArrowUpRight/></a>
   <a className="lesson-related" href={chapter?item?.href??`#/${guide}/dossier/${entry.id==='jour'?'jour-j':entry.id==='skills'?'cadran':'capsule'}`:`#/${guide}/chapitres/${entry.number}`}><BookOpen/>{chapter?item?'Parcourir les exemples':'Consulter la planche':'Chapitre '+num(entry.number!)+' · '+book.chapitres[entry.number!-1].menu}</a>
  </div>
 </div>;
}

export default function Walkthrough({personal,heading,finish}:{personal:boolean;heading:ReactNode;finish:()=>void}){
 const {cfg,path,pref,reading,speak}=useSettings();
 const book=useMemo(()=>contents(cfg,personal),[cfg,personal]);
 const current=book.chapitres.concat(book.exemples,book.etapes).find(v=>v.href==='#/'+path.join('/'))??book.etapes[0];
 const {track}=current,starter=track==='etapes',list=book[track],index=list.indexOf(current);
 const [modal,show]=useState<Track|'all'>(),[attempt,retry]=useState(0);
 const [data,set]=useState<{hints:Hints;rows:Awaited<ReturnType<typeof exampleDirectory>>;fallback?:boolean}>();
 const [failed,fail]=useState(false);
 const readingArea=useRef<HTMLDivElement>(null);
 const close=()=>show(undefined);
 const restart=()=>{fail(false);retry(v=>v+1)};
 useEffect(()=>{
  const ac=new AbortController();
  async function load(){
   try{
    const [hints,rows]=await Promise.all([exercises(false,AbortSignal.any([ac.signal,AbortSignal.timeout(8500)])),exampleDirectory()]);
    if(ac.signal.aborted)return;
    set({hints,rows});
    if(portal||import.meta.env.VITE_PUBLICATIONS==='oui'){
     try{
      const live=await exercises(true,AbortSignal.any([ac.signal,AbortSignal.timeout(6000)]));
      if(!ac.signal.aborted)set({hints:live,rows});
     }catch{if(!ac.signal.aborted)set({hints,rows,fallback:true})}
    }
   }catch{if(!ac.signal.aborted)fail(true)}
  }
  void load();return()=>ac.abort();
 },[attempt]);
 useEffect(()=>{
  const original=document.title;
  document.title=current.title+' · Pas à pas · Mode d’emploi AIME®';
  return()=>{document.title=original};
 },[current.title]);
 useEffect(()=>{
  const body=readingArea.current;
  if(body)body.scrollTop=0;
  if(body?.contains(document.activeElement))body.querySelector('h2')?.focus({preventScroll:true});
  function move(e:KeyboardEvent){
   if(e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||document.querySelector('dialog[open]')||(e.target as HTMLElement)?.closest('input,select,button,textarea,a,svg,summary'))return;
   const delta=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0;
   if(delta&&list[index+delta]){e.preventDefault();location.hash=list[index+delta].href}
  }
  window.addEventListener('keydown',move);return()=>window.removeEventListener('keydown',move);
 },[index,list]);
 const open=(by:number)=>{const e=list[index+by];if(e)location.hash=e.href};
 const label=names[track];
 const speakStep=()=>speak(readingArea.current?.querySelector('article')?.innerText||'');
 const shared={examples:data?.rows??[],ready:!!data,...ink};
 return <>
  <aside className="manual-nav column">
   {heading}
   <div className="doc-wide-index"><Index book={book} active={current} close={close}/></div>
   <div className="doc-bottom">
    <button type="button" className="doc-toc-btn" aria-label="Sommaire" onClick={()=>show('all')}><List/>Sommaire</button>
    <button type="button" aria-label="Imprimer le manuel personnel · PDF A4" title="Imprimer le manuel personnel · PDF A4" onClick={()=>window.print()}><Printer/><span>Imprimer le manuel</span></button>
    <button type="button" aria-label={reading?'Arrêter':'Lire l’étape'} title={reading?'Arrêter':'Lire l’étape'} onClick={speakStep}>{reading?<Square/>:<Volume2/>}</button>
   </div>
  </aside>
  <div className="doc-reading" ref={readingArea}>
   <article className="doc-sheet walkthrough" data-lesson={current.id} data-track={track} style={pens(false,pref.contrast,window.devicePixelRatio||1)}>
    <header className="doc-heading">
     <div className="doc-title">
      <div className="doc-code lesson-line"><BookOpen/>Pas à pas <span>/</span> {current.group??(starter?sections.etapes:'Découvrir')}</div>
      <h2 tabIndex={-1} aria-live="polite">{current.title}</h2>
     </div>
     <div className="doc-counter"><span className="doc-code">{label} {num(index+1)} <i>/</i> {num(list.length)}</span><div>
       <button aria-label={label+(starter?' précédente':' précédent')} disabled={index===0} onClick={()=>open(-1)}><ChevronLeft/></button>
       <button aria-label={'Avancer dans '+sections[track]} disabled={index===list.length-1} onClick={()=>open(1)}><ChevronRight/></button>
     </div></div>
     <p className="lesson-lead">{current.lead}</p>
    </header>
    <LessonInk.Provider value={shared}>
     {starter?<Field><Start key={current.id} entry={current} personal={personal}/></Field>:data?<Exercises entry={current} book={book} personal={personal} sheets={data.hints} restart={restart}/>:failed?<div className="lesson-error" role="alert">Exercices indisponibles.<button onClick={restart}>Réessayer</button><a href={storyLink(current)}>Découvrir ce chapitre</a></div>:<Loading/>}
    </LessonInk.Provider>
    {!starter&&data?.fallback&&<small className="doc-backup" role="status">Consignes intégrées · mise à jour en ligne indisponible.</small>}
    <footer className="lesson-foot">
      <div><button onClick={()=>show('chapitres')}><BookOpen/>{book.chapitres.length} chapitres</button><button onClick={()=>show('exemples')}><Grid2X2/>{book.exemples.length} exemples</button></div>
      <div>{index>0&&<button className="lesson-back" onClick={()=>open(-1)}><ArrowLeft/>Retour</button>}
      {starter&&index===list.length-1&&<button onClick={finish}>Lire le manuel</button>}
      <button className="lesson-go" onClick={()=>{if(index<list.length-1)open(1);else if(track==='exemples')go(guide);else location.hash=starter?book.chapitres[0].href:book.exemples[0].href}}>{index<list.length-1?label+(starter?' suivante':' suivant'):starter?'Explorer les chapitres':track==='chapitres'?'Essayer les exemples':'Retour au début'}<ArrowRight/></button></div>
    </footer>
   </article>
  </div>
  {modal&&<Modal title={modal==='all'?'Sommaire':sections[modal]} close={close}><Index book={book} active={current} close={close} only={modal==='all'?undefined:modal}/></Modal>}
 </>;
}

import {useEffect,useLayoutEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {ArrowLeft,ArrowRight,ChevronRight,Clock,Eye,Info,Network,Pause,Play,RotateCcw,Volume2,Square} from 'lucide-react';
import {AGENT_ORDER} from '../agentic/data/demoWedding';
import {getCapabilityById} from '../agentic/engine/capabilities';
import {createProjectFromBrief} from '../agentic/engine/projectFactory';
import type {AgentId,EngineEvent} from '../agentic/engine/types';
import {catalogue,signs,short,type Family} from '../atelier/catalogue';
import {Loading,Modal} from '../components/Common';
import {Capsule} from '../components/Capsule';
import {agendaFor,capsuleRecord,demoView,kindOf,type Source} from '../capsules/model';
import {useCircle} from '../capsules/circle';
import {useStrata} from '../capsules/Strata';
import {Workshop,useWorkshop,type Shell} from '../wedding/context';
import {DayControls,DaySession,useDay} from '../wedding/DayDial';
import {adapt} from '../wedding/local';
import {isTool,toolName,stateOf} from '../wedding/presentation';
import Wheel,{type Axis} from '../wedding/Wheel';
import {go,useSettings} from '../settings';
import Story from '../pages/Story';
import {approvedHours,connectionWalk,mealWalk,recordedEvent,type Frame,type Trace} from './flows';
import './presentation.css';

// Le formulaire privé reste monté pour conserver les saisies en cours. Son
// conteneur quitte entièrement le document pendant la présentation collective.
export function ProjectionBoundary({children}:{children:ReactNode}){
 const {zen}=useSettings();
 const ref=useRef<HTMLDivElement>(null);
 const [host]=useState(()=>{const el=document.createElement('div');el.style.display='contents';return el});
 useLayoutEffect(()=>{
  if(!zen&&ref.current){ref.current.append(host);window.dispatchEvent(new Event('resize'))}
  return ()=>host.remove();
 },[zen,host]);
 return <><div style={{display:'contents'}} ref={ref}/>{createPortal(children,host)}{zen&&<Presenter/>}</>;
}
const noop=()=>{};
const reject=async()=>false;
function ExampleScope({children,mode,observe}:{children:ReactNode;mode:typeof modes[number];observe:()=>void}){
 const {examples,ready,project:privateProject}=useWorkshop();
 const {zen,screen,path}=useSettings();
 const [item,selectItem]=useState('');
 const data=useMemo(()=>demoView(examples,[]),[examples]);
 const selected=zen&&mode==='Jour J'&&screen?.hours;
 // Pour observer hors mariage, seule la famille du cadran est nécessaire.
 // Ni la mémoire, ni les profils même marqués « démo » de ce navigateur.
 const kind=mode==='Observer'&&path[0]!=='recit'?kindOf(privateProject):'mariage';
 const temporary=useMemo(()=>{
  if(kind!=='mariage')return {...capsuleRecord('Espace de présentation',kind),isDemo:true};
  if(!selected)return;
  const p=adapt(createProjectFromBrief({coupleNames:'Horaires autorisés'}));
  const w=p.snapshot.wedding;
  w.timeline=selected.timeline;w.logistics=[];w.music=[];p.actualStarts=selected.recorded;
  return p;
 },[selected,kind]);
 const base=temporary??data?.members[0];
 const projects=useMemo(()=>temporary?[temporary]:data?.projects??[],[temporary,data]);
 const sources=useMemo(()=>temporary?[]:data?.directory??[],[temporary,data]);
 const circle=useCircle(base,projects,sources,null,false,false);
 const project=circle.state?.project;
 const agenda=useMemo(()=>project&&agendaFor(project,projects,item),[project,projects,item]);
 if(!project||!agenda)return ready?<p className="load">L’exemple est indisponible.</p>:<Loading/>;
 const open=(key='')=>{
  if(isTool(key)||['ai','me','circle','offres','documents','decisions',''].includes(key)){
   observe();go(key?'application/'+key:'application');
  }
 };
 const value:Shell={circle,project,projects,agenda,sources,examples,ready,active:true,open,item,selectItem,
  demo:async()=>{},visit:async()=>{},trial:null,setTrial:noop,preview:null,panel:zen?path[1]||'':'',busy:false,
  impact:null,projectImpact:noop,composing:false,compositionMode:noop,draft:[],order:noop,pickAgent:noop,
  workshopIntent:'',compose:noop,save:reject,create:reject,activate:noop,drop:async()=>{},undo:async()=>{},canUndo:false};
 return <Workshop.Provider value={value}>{children}</Workshop.Provider>;
}
export function ShareHours(){
 const {project}=useWorkshop(),{present}=useSettings();
 const [ids,choose]=useState<Set<string>>(new Set()),[actual,include]=useState(false);
 const items=project.snapshot.wedding.timeline;
 if(!items.length||project.locks.includes('planning'))return null;
 return <details className="safe-share"><summary>Présenter des horaires au groupe</summary>
 <p>Sélectionnez les moments à projeter une seule fois. Seuls les horaires, durées et liens entre ces moments seront visibles, sans noms ni lieux. Vérifiez que vous avez leur accord.</p>
 {items.map(e=><label key={e.id}><input type="checkbox" checked={ids.has(e.id)} onChange={()=>{const n=new Set(ids);if(!n.delete(e.id))n.add(e.id);choose(n)}}/>{e.title}</label>)}
 <label><input type="checkbox" checked={actual} onChange={e=>include(e.target.checked)}/>Inclure les débuts réellement notés</label>
 <button className="btn outline" disabled={!ids.size} onClick={()=>{present({mode:'Jour J',hours:approvedHours(project,ids,actual)});choose(new Set());include(false)}}>Autoriser et présenter</button></details>;
}
export function Replay({entry}:{entry:EngineEvent}){
 const {present}=useSettings();
 return <button className="text-action replay-entry" title="Projeter uniquement les outils et l’état, sans rejouer l’action" onClick={()=>present({mode:'Connexions',trace:recordedEvent(entry)})}><RotateCcw size={14}/>Rejouer le chemin</button>;
}
const modes=['Observer','Connexions','Jour J'] as const;
function Presenter(){
 const {path,screen}=useSettings();
 const day=path[1]==='jour-j'||path[0]==='recit'&&path[1]==='6';
 const [mode,switchMode]=useState<typeof modes[number]>(screen?.mode??(day?'Jour J':path[1]==='connexion'?'Connexions':'Observer'));
 const [route,remember]=useState(path);
 if(route!==path){
   remember(path);
   if(path[1]==='jour-j')switchMode('Jour J');
   else if(path[1]==='connexion')switchMode('Connexions');
   else if(isTool(path[1]))switchMode('Observer');
 }
 const story=path[0]==='recit'&&mode==='Observer';
 useEffect(()=>{document.querySelector<HTMLElement>('.screen-nav [aria-pressed=true]')?.focus()},[]);
 return <div className="theatre" data-mode={mode}>
  <div className="screen-top"><div className="segment screen-nav" role="group" aria-label="Vue collective">{modes.map((n,i)=>{
   const Icon=i===0?Eye:i===1?Network:Clock;
   return <button key={n} aria-pressed={mode===n} onClick={()=>switchMode(n)}><Icon/>{n}</button>;
  })}</div></div>
  <ExampleScope mode={mode} observe={()=>switchMode('Observer')}>{mode==='Jour J'?<DaySession enabled><CollectiveDay/></DaySession>:mode==='Connexions'?<Flow key={screen?.trace?.origin??'demo'}/>:story?<Story/>:<Observe/>}</ExampleScope>
 </div>;
}
function CollectiveDay(){
 const {screen}=useSettings();const {mode,current,inside,relations,pick,visible}=useDay()!;
 const {active}=useWorkshop();
 return <section className="public-stage collective-day">
  <div className="projection-title">{screen?.hours?'Horaires autorisés · sans noms':'Exemple · Camille & Gabriel'} · {mode}</div>
  <div className="wheel-area"><Wheel/></div>
  <div className="collective-transport">
   <div className="collective-caption" aria-live="polite">{current?<>{!inside?'À venir · ':''}{current.title} · {mode==='Réel'&&current.observed===undefined?'prévu, sans relevé':current.conflict?'conflit à vérifier':current.durationMinutes+' min'}{relations.length>0&&<details><summary>Liens du moment</summary>{relations.map(({event:e,cause,together})=><button key={e.id} className="text-action" onClick={()=>pick(e.id)}>{cause||'En même temps'} · {e.title}{cause&&together?' · simultané':''}</button>)}</details>}</>:active&&visible.length===0?'Pas de moment visible.':''}</div>
   <DayControls/>
  </div>
 </section>;
}
function Observe(){
 const {path}=useSettings();
 const shell=useWorkshop();const l=useStrata();
 const id=isTool(path[1])?path[1]:undefined;
 const [selected,select]=useState<string>('');
 const [families,list]=useState<Family[]>([]);
 const atelier=path[1]==='atelier';
 useEffect(()=>{if(!atelier)return;const ctrl=new AbortController();void catalogue(false,ctrl.signal).then(list).catch(()=>{});return()=>ctrl.abort()},[atelier]);
 const [jobs,setJobs]=useState(false);
 const axis:Axis|undefined=atelier&&families.length?{name:jobs?'Métiers':'Cognition',part:selected,incoming:[],center:()=>{setJobs(!jobs);select('')},nodes:families.filter(f=>f.axe===(jobs?'metier':'cognition')).map(f=>({key:f.id,label:f.nom,short:short[f.id],icon:signs[f.id],lit:selected===f.id,pick:()=>select(f.id)}))}:undefined;
 const desc=families.find(f=>f.id===selected);
 const kind=kindOf(shell.project);
 const other=path[1]==='offres'?(kind==='projet'?'Ressources':'Formules'):path[1]==='documents'?'Documents':path[1]==='decisions'?'Décisions':'';
 const info=l.activeTool?.label||desc?.nom||other||(id?toolName(id):l.dial==='AI'?'Talents et ressources':l.dial==='ME'?'Identité et mémoire':l.dial==='+'?'Connexions et organisation':atelier?'Atelier métiers':'Les outils de votre capsule');
 const status=id&&kind==='mariage'?stateOf(id,shell.project,shell.circle.state!.report):'';
 const hint=status==='alert'?'Point à vérifier dans cet exemple.':status==='pending'?'Décision à relire dans cet exemple.':'Disponible dans cet exemple.';
 return <section className="public-stage">
  <div className="projection-title">{atelier?'Registre · sans données privées':kind==='mariage'?'Exemple · outils du mariage':'Exemple · sans données privées'}</div>
  <div className="wheel-area"><Wheel navigation={l} axis={axis}/></div>
  <div className="observation" aria-live="polite"><strong>{info}</strong>
   <p>{desc?.description??(id||other?hint+' Quittez le plein écran pour ouvrir les actions de cet outil.':l.dial?'Choisissez un pictogramme. Les valeurs privées restent masquées.':atelier?'Choisissez une famille. Touchez le + pour changer d’axe.':'Touchez un outil pour l’observer ou ouvrez Connexions pour suivre ses effets.')}</p>
   {id||other||l.dial?<button className="text-action" onClick={()=>go('application')}><ArrowLeft size={15}/>Ensemble</button>:<button className="text-action" onClick={()=>go('recit')}>Découvrir <ChevronRight size={15}/></button>}
  </div>
 </section>;
}
function Why({frame,close,tool}:{frame:Frame;close:()=>void;tool?:AgentId}){
 const {speak,reading}=useSettings();
 const cap=frame.cap&&getCapabilityById(frame.cap);
 const [data,list]=useState<Family[]>([]);
 useEffect(()=>{const ctrl=new AbortController();void catalogue(false,ctrl.signal).then(list).catch(()=>{});return()=>ctrl.abort()},[]);
 const tags=cap?data.filter(f=>f.axe==='metier'?cap.trades!=='tous'&&cap.trades.some(t=>t===f.id):cap.faculties.some(t=>t===f.id)).map(f=>f.nom):[];
 const facts={'Pourquoi':frame.why,'Données':frame.input,'Résultat':frame.result,'Limite':frame.limit,'Suite':frame.next};
 return <Modal title={tool?toolName(tool):frame.label} close={close}>
  <div className="column tight trace-explanation"><b>{frame.state} · {frame.label}</b>
  {cap&&<p>{cap.name}{tags.length>0&&<small>{tags.join(' · ')}</small>}</p>}
  <dl>{Object.entries(facts).map(([name,value])=><div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
  <button className="text-action self-start" onClick={()=>speak(Object.values(facts).join(' '))}>{reading?<Square/>:<Volume2/>}{reading?'Arrêter':'Lire'}</button></div>
 </Modal>;
}
function Flow(){
 const {screen,motion}=useSettings();
 const {project:demo,projects,sources}=useWorkshop();
 const [trace,read]=useState<Trace|undefined>(screen?.trace);
 const providers=sources.filter(s=>s.demo&&['sax','dj','traiteur','photo'].includes(s.id));
 const [sender,source]=useState<Source|undefined>(providers.find(s=>s.id===screen?.source));
 const [count,change]=useState(screen?.count??100);
 const walk=useMemo(()=>trace??(sender?connectionWalk(demo,projects,sources,sender):mealWalk(demo,count)),[trace,sender,count,demo,projects,sources]);
 const [at,seek]=useState(0),[reading,play]=useState(motion),[why,explain]=useState<{frame:Frame;tool?:AgentId}>();
 const index=Math.min(at,walk.frames.length-1),frame=walk.frames[index],last=index===walk.frames.length-1;
 const front=!index&&!trace&&!sender&&screen?.count!==undefined;
 const playing=reading&&!last;
 const [animated,remember]=useState(motion);
 if(animated!==motion){remember(motion);if(!motion)play(false)}
 useEffect(()=>{
  if(!playing)return;
  const id=setTimeout(()=>{seek(index+1);if(index+2>=walk.frames.length)play(false)},front?3400:2400);
  return()=>clearTimeout(id);
 },[playing,index,walk,front]);
 function move(i:number){seek(i);play(false)}
 function choose(s?:Source){read(undefined);source(s);seek(0);play(motion)}
 function inspect(next:Frame,tool?:AgentId){play(false);explain({frame:next,tool})}
 const done=walk.frames.slice(0,index+1);
 const incoming=trace?[{id:'record',name:'Lecture',active:true,choose:()=>inspect(walk.frames[0])}]:sender?providers.map(s=>({id:s.id,name:s.role.split(' · ')[0]||s.name,active:s.id===sender.id,choose:()=>s.id===sender.id?inspect(walk.frames[0]):choose(s)})):
  [{id:'effectif',name:'Invités',active:true,choose:()=>inspect(walk.frames[0])},{id:'repas',name:'Traiteur',active:index>0,choose:()=>inspect(walk.frames[1])},{id:'places',name:'Places',active:index>=3,choose:()=>inspect(walk.frames[3])}];
 const axis:Axis={name:'Connexions de CIRCLE +',part:frame.tools[0],center:()=>inspect(frame),centerLabel:'Pourquoi cette étape ?',incoming,nodes:AGENT_ORDER.map(k=>{
  const reached=[...done].reverse().find(f=>f.tools.includes(k)),possible=walk.frames.find(f=>f.tools.includes(k));
  return {key:k,label:toolName(k),lit:!!reached,tool:k,pick:()=>inspect(reached??(possible?{...possible,state:'Sélectionnée',result:'Pas encore parcourue.'}:{label:toolName(k),tools:[],state:'Disponible',input:'Aucune entrée reçue.',result:'Non sollicité.',why:'Aucun lien documenté avec ce parcours.',limit:'Pas de relation supposée.',next:'Choisir un outil relié au +.'}),k)};
 })};
 return <section className="public-stage flow-stage">
  <div className="trace-picker"><label className="sr-only" htmlFor="traces">Parcours des connexions</label><select id="traces" value={trace?'lecture':sender?.id||'repas'} onChange={e=>e.target.value==='lecture'?(read(screen?.trace),move(0)):choose(providers.find(s=>s.id===e.target.value))}>
    {screen?.trace&&<option value="lecture">{screen.trace.origin} · lecture seule</option>}
    <option value="repas">Exemple · 80 à 100 invités</option>{providers.map(s=><option key={s.id} value={s.id}>Exemple · {s.role.split(' · ')[0]||s.name}</option>)}
   </select></div>
  <div className="wheel-area">{front?<button className="flow-front" aria-label="Révéler les connexions" onClick={()=>move(1)}><Capsule/><span>Révéler les connexions <ArrowRight size={17}/></span></button>:<Wheel axis={axis}/>}</div>
  <div className="trace-caption">
   <div className="trace-words" aria-live="polite"><small>{index+1} / {walk.frames.length} · {frame.state}</small><h2>{frame.label}</h2><p>{frame.result}</p></div>
   <div className="trace-transport">
    <button className="icon" disabled={index===0} aria-label="Étape précédente" onClick={()=>move(index-1)}><ArrowLeft/></button>
    <button className="icon edged" aria-label={playing?'Pause':last?'Rejouer':'Lire le parcours'} onClick={()=>{if(last)seek(0);play(!playing)}}>{playing?<Pause/>:last?<RotateCcw/>:<Play/>}</button>
    <button className="icon" disabled={last} aria-label="Étape suivante" onClick={()=>move(index+1)}><ArrowRight/></button>
    {!trace&&!sender&&<label>{count} invités<input type="range" aria-label="Effectif de l’exemple" min={80} max={100} value={count} onChange={e=>{change(+e.target.value);move(0)}}/></label>}
    <button className="text-action" onClick={()=>inspect(frame)}><Info size={16}/>Pourquoi ?</button>
   </div>
  </div>
  {why&&<Why {...why} close={()=>explain(undefined)}/>}
 </section>;
}

import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {ArrowRight,ArrowUpRight,CalendarDays,Check,ChevronDown,ChevronLeft,ChevronRight,Clock3,FileText,Grid2X2,ImagePlus,LayoutDashboard,MapPin,Orbit,Users,Wallet,X} from 'lucide-react';
import {useWorkshop} from '../context';
import {useSettings,euro} from '../../settings';
import {portal} from '../../edition';
import {DEMO_PROJECT_ID} from '../../agentic/engine/projectFactory';
import {cleanName,kindOf,profileOf} from '../../capsules/model';
import {ProviderList} from '../../capsules/Network';
import {ZeroLink} from '../../monde/Entry';
import {toolName} from '../presentation';
import {assess,provenceId,provenance} from './engine';
import {sections,useMarriage,type Tab} from './session';
import {Intent,Study} from './Try';
import {Budget,Organisation,Decisions,Team} from './Sections';
import {Memory} from './Memory';
import {Face} from '../../guide/CirclesPlan';
import {Journey} from '../../guide/Frame';
import {Guidance} from '../../intention/Path';
import {weddingSteps} from '../../intention/model';
import Steps from './Steps';

type Photo={asset:string;description:string;album:string;position:number};
async function albums(signal:AbortSignal){
  const r=await fetch(portal?'/api/albums':'/mariage/albums.json',{signal});
  if(!r.ok)throw Error();
  const rows:Photo[]=await r.json();
  if(!Array.isArray(rows)||!rows.every(t=>/^\/(?:mariage|identites)\/[a-z-]+\.webp$/.test(t.asset)&&typeof t.description==='string'))throw Error();
  return rows;
}
function Gallery({guided=false}:{guided?:boolean}){
  const {project:p}=useWorkshop(),b=useMarriage()!;
  const art=p.isDemo?p.importV2===provenance?'provence':p.id===DEMO_PROJECT_ID?'mont-noir':'':'';
  const [photos,set]=useState<Photo[]>([]),[issue,show]=useState(false),[retry,load]=useState(0);
  const [slide,display]=useState(0),box=useRef<HTMLDialogElement>(null);
  const touch=useRef(0);
  useEffect(()=>{
    if(!art)return;
    const controller=new AbortController();
    albums(controller.signal).then(rows=>{const list=rows.filter(t=>t.album===art).sort((a,b)=>a.position-b.position);if(!list.length)throw Error();set(list)}).catch(()=>{if(!controller.signal.aborted)show(true)});
    return ()=>controller.abort();
  },[art,retry]);
  const images=p.snapshot.wedding.memories.flatMap(x=>x.image?[{asset:x.image,description:x.title}]:[]);
  if(profileOf(p).portrait)images.push({asset:profileOf(p).portrait!,description:'Portrait du mariage'});
  const gallery=[...images,...photos];
  if(!gallery.length){
    if(art)return <div className="book-placeholder" role="status">{issue?<button className="book-chip" onClick={()=>{show(false);load(retry+1)}}>Recharger les illustrations</button>:'Chargement des illustrations…'}</div>;
    return <button className={'book-placeholder'+(guided?' start-add-image':'')} onClick={()=>b.board('memoire','photos')}><ImagePlus size={guided?18:33}/>Ajouter une photo du projet<small>Sur cet appareil uniquement</small></button>;
  }
  const open=(n:number)=>{display(n);box.current?.showModal()};
  const turn=(n:number)=>display(i=>(i+n+gallery.length)%gallery.length);
  const caption=(n:number)=>n<images.length?'Photo privée':`Illustration · ${art==='provence'?'Provence':'Mont Noir'}`;
  const visible=gallery[slide]??gallery[0];
  return <div className="book-gallery" aria-label="Galerie du mariage" data-count={Math.min(4,gallery.length)}>
    {gallery.slice(0,4).map((pic,i)=><button key={i} className="book-photo" onClick={()=>open(i)} aria-label={'Agrandir · '+pic.description}>
      <img src={pic.asset} alt={pic.description} fetchPriority={!i?'high':'auto'}/>{!i&&<span>{caption(0)}</span>}
    </button>)}
    <button className="show-album" onClick={()=>open(0)}><Grid2X2 size={14}/>Voir {gallery.length===1?'la photo':`les ${gallery.length} photos`}</button>
    <dialog className="book-lightbox" ref={box} aria-label="Galerie en plein format" onKeyDown={e=>{if(e.key==='ArrowLeft')turn(-1);if(e.key==='ArrowRight')turn(1)}} onClick={e=>{if(e.target===box.current)box.current.close()}} onTouchStart={e=>touch.current=e.touches[0].clientX} onTouchEnd={e=>{const d=touch.current-e.changedTouches[0].clientX;if(Math.abs(d)>60)turn(Math.sign(d))}}>
      <button aria-label="Fermer la galerie" onClick={()=>box.current?.close()}><X/></button>
      <img src={visible.asset} alt={visible.description}/>
      {gallery.length>1&&<><button aria-label="Photo précédente" onClick={()=>turn(-1)}><ChevronLeft/></button><button aria-label="Photo suivante" onClick={()=>turn(1)}><ChevronRight/></button></>}
      <p aria-live="polite">{slide+1} / {gallery.length} · {caption(slide)} · {visible.description}</p>
    </dialog>
  </div>;
}
function Selector(){
  const {project,projects,busy,activate,create,demo,open}=useWorkshop();
  const {notice}=useSettings();const b=useMarriage()!;
  const [loading,wait]=useState(false);
  const list=projects.filter(q=>kindOf(q)==='mariage');
  async function choose(id:string){
    if((b.sim||b.intent||b.proposal||b.phrase||b.brief||Object.keys(b.scratch).length)&&!confirm('Changer de mariage ? Les essais et les brouillons non enregistrés seront fermés.'))return;
    wait(true);
    try{
      if(list.some(q=>q.id===id))activate(id);
      else if(id===DEMO_PROJECT_ID){await demo(undefined,'tableau/projet');return}
      else if(id===provenceId){const {provence}=await import('./exchange');if(!await create(await provence()))return}
      else if(id==='spaces'){open('projets');return}
      open('tableau/projet');
    }catch{notice('Impossible d’ouvrir ce mariage. Vérifiez les ressources et le stockage.')}finally{wait(false)}
  }
  return <label className="album-select"><select aria-label="Mariage ouvert" disabled={busy||loading} value={project.id} onChange={e=>void choose(e.target.value)}>
    {list.map(q=><option key={q.id} value={q.id}>{q.id===DEMO_PROJECT_ID?'Mont Noir · Démo':q.id===provenceId?'Provence · Démo':cleanName(q.name)+(q.isDemo?' · Démo':'')}</option>)}
    {!list.some(q=>q.id===DEMO_PROJECT_ID)&&<option value={DEMO_PROJECT_ID}>Mont Noir · Démo</option>}
    {!list.some(q=>q.id===provenceId)&&<option value={provenceId}>Provence · Démo</option>}
    <option value="spaces">Tous mes espaces…</option>
  </select><ChevronDown size={14}/></label>;
}
function BoardTitle({overview}:{overview:()=>void}){
  const {project}=useWorkshop(),b=useMarriage()!;
  const f=project.snapshot.wedding.profile;
  return <div className="use-title">
    <div className="book-title-row">
      <h1>{b.tab==='projet'?f.coupleNames:sections[b.tab]}</h1>
      <div className="book-switch" role="group" aria-label="Vue du mariage">
        <button aria-pressed="true" onClick={overview}>{b.fromSteps?'Retour aux étapes':<><LayoutDashboard/>Tableau de bord</>}</button>
        <button onClick={b.dial}><Orbit/>Cadran</button><button onClick={b.day}><Clock3/>Jour J</button>
      </div>
    </div>
    {b.tab==='projet'&&<div className="book-facts">
      <button onClick={()=>b.board('memoire','identite')}><MapPin/>{f.venue||'Préciser le lieu'}</button>
      <button onClick={b.day}><CalendarDays/>{f.dateLabel||'Ajouter la date'}</button>
      <button onClick={()=>b.instrument('invites','fiche','Projet')}><Users/>{f.expectedGuests} invités</button>
      <button onClick={()=>b.board('budget','')}><Wallet/>Enveloppe prévue : {euro(f.budgetCap)}</button>
    </div>}
  </div>;
}
function ProjectView(){
  const {project:p}=useWorkshop(),b=useMarriage()!;
  const r=assess(p),w=p.snapshot.wedding,f=w.profile,v=profileOf(p);
  const vision=v.objectives||(!p.isDemo?p.preferences:'')||(p.id===DEMO_PROJECT_ID?'Une cérémonie sur la terrasse du Mont Noir, un cocktail en musique dans la cour d’honneur et une soirée dansante sous la verrière.':'Décrivez la journée que vous souhaitez partager.');
  const days=r.days===null?'Date à préciser':r.days===0?'Jour J':r.days>0?`${r.days} jours avant le jour J`:'Date passée';
  return <>
    <section className="detail-hero">{!p.isDemo?<div><Guidance/><Gallery guided/></div>:<Gallery/>}
      <div className="book-details">
        <div className="book-vision" id="book-fiche"><div className="book-row"><h2>À propos de votre journée</h2><button className="book-text" onClick={()=>b.board('memoire','identite')}>Modifier <ArrowUpRight/></button></div><p>{vision}</p></div>
        <button className="book-progress" onClick={()=>b.board('organisation','')}><span>{days}</span><span>{r.tasks.length?`${r.progress} % du plan accompli`:'Préparer le plan'}</span><progress aria-label="Tâches accomplies" value={r.progress} max="100"/></button>
        <div className="next-actions"><div className="book-row"><h2>{p.isDemo?'Prochaines actions':'Tâches du mariage'}</h2><button className="book-text" onClick={()=>b.board('organisation','')}>Tout voir <ArrowRight/></button></div>
          {r.open.slice(0,2).map(t=><button onClick={()=>b.board('organisation',t.id)} key={t.id} className="book-task"><i/><span>{t.title}<small>{[t.owner,t.due].filter(Boolean).join(' · ')||toolName(t.domain)+' · À planifier'}</small></span><ChevronRight/></button>)}
          {!r.open.length&&<button className="book-text" onClick={()=>b.board('organisation','ajouter')}>Ajouter une tâche <ArrowRight/></button>}
        </div>
      </div>
    </section>
    <section className="book-part"><div className="book-row"><h2>Les repères</h2><div className="book-row"><ZeroLink compact/><button className="book-text" onClick={b.dial}>Ouvrir le cadran <ArrowRight/></button></div></div>
      <div className="book-facts-grid">
        <button onClick={b.day}><small>Le grand jour <CalendarDays/></small><strong>{f.dateLabel||'Date à préciser'}</strong><span>{w.timeline.length} moments</span></button>
        <button onClick={()=>b.instrument('invites','reperes','Projet')} id="book-reperes"><small>Invités <Users/></small><strong>{r.guests} personnes prévues</strong><span>{r.confirmed} confirmées · {r.seats} places</span></button>
        <button onClick={()=>b.board('budget','')}><small>Prévu · Engagé <Wallet/></small><strong>{euro(r.planned)}</strong><span>{euro(r.committed)} engagés</span></button>
        <button onClick={()=>b.board('decisions','')}><small>À trancher <Check/></small><strong>{r.waiting.length} décision(s)</strong><span>{r.waiting[0]?.title||'Aucun avis en attente'}</span></button>
      </div></section>
    <section className="book-part book-pair"><div><h2>Points à vérifier</h2>
      {r.alerts.slice(0,5).map(a=><button key={a.id} id={'book-'+a.id} className="book-task" onClick={()=>b.instrument(a.tool,a.id,'Projet')}><span><b>{a.blocking?'Blocage · ':''}{a.title}</b><small>{a.why} {a.next}</small></span><ChevronRight/></button>)}
      {!r.alerts.length&&<p>Aucun signal sur les données renseignées.</p>}</div>
      <div id="book-journal"><h2>Le fil du mariage</h2>{p.snapshot.events.slice(0,3).map(e=><p className="book-event" key={e.id}>{e.message}<small>{e.timestamp}</small></p>)}<button className="book-text" onClick={()=>b.instrument('memoire','journal','Le fil du mariage')}><FileText/>Voir le journal <ArrowRight/></button></div></section>
    <section className="book-part directory"><div className="book-row"><h2>Prestataires</h2><button className="book-chip" onClick={()=>b.instrument('prestataires/musique','prestataires','Prestataires')}>Artistes et musique <ArrowUpRight/></button></div>
      <button className="book-text" onClick={()=>b.instrument('prestataires','prestataires','Prestataires')}>Gérer les prestataires ({w.vendors.length}) <ArrowRight/></button>
      <div id="book-prestataires" className="mt-4">{p.id===DEMO_PROJECT_ID?<ProviderList/>:<button className="book-chip" onClick={()=>b.instrument('connexions')}>Explorer les connexions <ArrowRight/></button>}</div>
    </section>
  </>;
}
export default function Board(){
  const b=useMarriage()!, {busy,active,project}=useWorkshop(),{toggle,cfg}=useSettings();
  const {tab,row,board}=b;
  const steps=weddingSteps(project),step=tab==='projet'?steps.findIndex(t=>row==='pas-'+t.stage):-1;
  const ref=useRef<HTMLElement>(null);
  useLayoutEffect(()=>{
    const frame=requestAnimationFrame(()=>{
      if(!row)return;
      const el=document.getElementById('book-'+row);
      if(el){el.scrollIntoView({block:'center'});el.setAttribute('tabindex','-1');el.focus({preventScroll:true})}
    });return()=>cancelAnimationFrame(frame);
  },[row,tab]);
  useLayoutEffect(()=>{
    if(b.expanded&&ref.current&&ref.current.getBoundingClientRect().top<75)ref.current.scrollIntoView({block:'start'});
  },[b.expanded]);
  if(step!==-1)return <Steps key={row} tasks={steps} index={step}/>;
  const led=b.expanded;
  const tabs=Object.keys(sections) as Tab[],index=tabs.indexOf(tab);
  const entries=tabs.map(t=>({label:sections[t],run:()=>{b.expand(false);board(t,'');window.scrollTo(0,0)}}));
  return <Journey course="tableau" index={index} steps={entries} wedding={steps[0].to} actions={<Selector/>}>
      <BoardTitle overview={entries[0].run}/>
      {tab==='budget'&&row==='bilan-guide'&&<button className="book-text" onClick={()=>board('projet','pas-bilan')}><ChevronLeft/>Retour · Bilan</button>}
      <section ref={ref} aria-label="Capsule AIME" className="book-capsule">
        <div className="use-paper board-plan">
          <i/><i/><i/><i/>
          <div className="book-capbar">
            <button aria-label="AI · Spécialistes" onClick={entries[tabs.indexOf('equipe')].run}><Face part="AI"/><small>Spécialistes</small></button>
            <button className="book-plus" aria-label="Orchestration · CIRCLE +" aria-expanded={led} onClick={()=>b.expand(!led)}><Face part="+"/><small>CIRCLE +</small></button>
            <button aria-label="ME · Mémoire" onClick={()=>{b.expand(false);board('memoire','identite')}}><Face part="ME"/><small>Mémoire</small></button>
          </div>
          <div className="board-test"><b>Tester une intention</b><Intent/></div>
        </div>
        {led?<Study/>:b.sim?<button className="resume-study" onClick={()=>b.expand(true)}>Simulation {b.stale?'à recalculer':'en cours'} · {b.sim.label}<ChevronRight size={16}/></button>:null}
        {!active&&<button className="book-chip" disabled={busy} onClick={()=>toggle(cfg.chain.includes('wedding')?'organize':'wedding')}>Activer les outils Mariage</button>}
      </section>
      {tab==='projet'&&project.isDemo&&<div className="vow-strip"><b>Mariage guidé · Démo</b><div>{steps.map((t,i)=><button key={t.stage} onClick={()=>board('projet','pas-'+t.stage)}>{i+1}. {t.short}<ChevronRight/></button>)}</div></div>}
      {tab==='projet'?<ProjectView/>:tab==='budget'?<Budget/>:tab==='organisation'?<Organisation/>:tab==='decisions'?<Decisions/>:tab==='equipe'?<Team/>:<Memory/>}
      <div className="use-pager">
        {index>0?<button aria-label={'Étape précédente : '+entries[index-1].label} onClick={entries[index-1].run}><ChevronLeft/>{entries[index-1].label}</button>:<button onClick={()=>board('projet','pas-maries')}><ChevronLeft/>Mariage guidé</button>}
        <button aria-label={index===entries.length-1?'Retour au projet':'Étape suivante : '+entries[index+1].label} onClick={entries[(index+1)%entries.length].run}>{index===entries.length-1?'Retour au projet':entries[index+1].label}<ArrowRight/></button>
      </div>
      <footer><span>AIME® · Architecture Intelligente de la Mémoire Ensemble</span><button className="book-text" onClick={()=>b.instrument('autorisations')}>Autorisations <ArrowUpRight/></button></footer>
  </Journey>;
}

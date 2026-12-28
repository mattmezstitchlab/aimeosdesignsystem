import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, lazy, Suspense, type ReactNode } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Clock,
  SlidersHorizontal,
  Layers,
  LayoutDashboard,
  List,
  LockKeyhole,
  Orbit,
  Plus,
  RotateCcw,
  Settings2,
  X,
} from 'lucide-react';
import { AGENT_ORDER } from '../agentic/data/demoWedding';
import { appendEvent } from '../agentic/engine/orchestrator';
import { go, read, selected, useSettings, weddingOn, membersLabel } from '../settings';
import { Loading, SkillIcon } from '../components/Common';
import { all, initial, installDemo, insertMarriages, normalize, remove, store, allowed, ident, rememberProfile,protectCommitments, type Project } from './local';
import {portal} from '../edition';
import {agendaFor,capsuleRecord,checkLinkedRows,cleanName,demoRecords,exampleRecord,examples,fields,forDisk,kinds,kindOf,packProfile,personOf,sceneTrial,sourcesOf,type Trial,type CatalogRow,type Field} from '../capsules/model';
import {message,useCircle} from '../capsules/circle';
import {Network,PreviewNotice,LinkCards,Balance,Participations,Collaborators} from '../capsules/Network';
import {OtherPanel,BuilderNav} from '../capsules/Builder';
import {Circles} from '../capsules/Circles';
import {LayerStage,LayerControls,LayerPanel,useStrata} from '../capsules/Strata';
import {Signature,Explore,DialPanel} from '../capsules/Focus';
import {PersonalButton,JoinSpaces} from '../capsules/Personal';
import { Workshop, useWorkshop, type Adoption } from './context';
import { BookContext, sections, useBook, useMarriage } from './brief/session';
import { reviseEstimate } from './brief/engine';
import { SimulationLinks, MarriagePrism } from './brief/Try';
import './brief/book.css';
import {ProjectionBoundary} from '../presentation/Presenter';
import type { AgentId } from '../agentic/engine/types';
import type { TwinRosaceSummary } from '../agentic/engine/consequenceSimulator';
import { getDefaultOperationalCapability } from '../agentic/engine/capabilities';
import { isTool, toolName } from './presentation';
import {DayPanel,DaySession} from './DayDial';
import Dial, {ToolIcon} from './Wheel';
import {gatePage,inMonde} from '../monde/data';
import {wantsMarriageFile} from '../agentic/engine/axes';
import Home from '../intention/Home';
import {SpaceDashboard,StepReturn} from '../intention/Path';
const Monde=lazy(()=>import('../monde/Pages'));
const History=lazy(()=>import('../vivant/History'));
const Projection=lazy(()=>import('./Projection'));
const Board=lazy(()=>import('./brief/Board'));
const Workplace = lazy(() => import('./Instruments'));
const Actions = lazy(() => import('./Controls'));
const Engines = lazy(() => import('./Engines'));
const Atelier = lazy(() => import('../atelier/Atelier'));
function keyFrom(raw=''){
  try{return decodeURIComponent(raw)}catch{return ''}
}
export default function Workspace({children,working=false}:{children?:ReactNode;working?:boolean}) {
  const { cfg, path, notice, refresh, pref, gl, toggle, motion,zen } = useSettings();
  const [projects, setProjects] = useState<Project[]>([]),
    [id, choose] = useState(''),
    [busy, loading] = useState(true),
    [item, selectItem] = useState(()=>keyFrom(path[2])),
    [undoP, revert] = useState<Project>();
  const [error, show] = useState('');
  const [opening,markOpen]=useState(true);
  const [catalog,loadCatalog]=useState<CatalogRow[]>([]),[ready,loaded]=useState(false);
  const [trial,setTrial]=useState<Trial|null>(null);
  const sources=useMemo(()=>sourcesOf(projects,catalog),[projects,catalog]);
  // Le premier feuillet ne substitue jamais un mariage à l’identité de la personne.
  // La fiche vierge reste en mémoire jusqu’à la première action d’enregistrement.
  const sheet=useMemo(()=>working?capsuleRecord(kinds.personnelle,'personnelle'):undefined,[working]);
  const own=working&&(!path[1]||path[1]==='capsule');
  const record=own?personOf(projects)??sheet:projects.find(x=>x.id===id)??sheet;
  const circle=useCircle(record,projects,sources,trial,motion,gl&&!pref.flat&&!working);
  const p=circle.state?.project,preview=circle.state?.preview??null;
  const wedding=!p||kindOf(p)==='mariage';
  const agenda=useMemo(()=>p&&agendaFor(preview?.project??p,projects,item),[p,preview,projects,item]);
  useEffect(()=>{
    let stopped=false;
    async function load(){
      try{const data=await examples(false);if(!stopped){loadCatalog(data);loaded(true)}}catch{if(!portal&&!stopped)notice('Annuaire local indisponible. Vos capsules restent accessibles.')}
      if(portal&&!stopped){
        try{const live=await examples(true);if(!stopped)loadCatalog(live)}
        catch{if(!stopped&&!document.querySelector('.story'))console.info('AIME · Édition locale des exemples.');}
      }
      if(!stopped)loaded(true);
    }
    void load();return()=>{stopped=true};
  },[notice]);
  const selectedId=p?.id===id?id:undefined,selectedKind=p&&kindOf(p);
  useEffect(()=>{
    if(!selectedId||!selectedKind)return;
    try{
      const kind=JSON.stringify(selectedKind);
      localStorage.setItem('aime.living.type',kind);sessionStorage.setItem('aime.living.type',kind);
      if(selectedKind==='mariage')sessionStorage.setItem('aime.living.mariage',JSON.stringify(selectedId));
      refresh();
    }catch{/* Le projet reste ouvert. */}
  },[selectedId,selectedKind,refresh]);
  const [impact,projectImpact]=useState<Pick<TwinRosaceSummary,'affectedAgents'>|null>(null);
  const [composing,compositionMode]=useState(false);
  const [draft,order]=useState<AgentId[]>([]);
  function pickAgent(id:AgentId){
    if(!getDefaultOperationalCapability(id))return notice('Cet outil ne propose pas d’automatisme.');
    if(draft.includes(id))order(draft.filter(k=>k!==id));
    else if(draft.length<8)order([...draft,id]);
    else notice('Un automatisme contient huit étapes au maximum.');
  }
  const panel = path[0] === 'application' ? path[1] || '' : '';
  const home=path[0]==='accueil'&&!zen;
  const [arrival,guide]=useState('');
  const active = !wedding||weddingOn(cfg);
  const open = useCallback((key = '') => go('application' + (key ? '/' + key : '')), []);
  // Une demande privée passe d’AI au + en mémoire, jamais dans l’URL.
  const [workshopIntent,intention]=useState('');
  function compose(text:string){
    if(wantsMarriageFile(text,wedding))return open(gatePage);
    intention(text.trim().slice(0,600));open('atelier');
  }
  const activate=useCallback((key: string,selection='')=>{
    choose(key);
    guide('');
    intention('');
    setTrial(null);
    try{localStorage.setItem('aime.living.projet', JSON.stringify(key));sessionStorage.setItem('aime.living.projet', JSON.stringify(key))}catch{notice('Sélection temporaire. Stockage des préférences bloqué.')}
    revert(undefined);
    projectImpact(null);compositionMode(false);order([]);
    selectItem(selection);
    refresh();
  },[notice,refresh]);
  const boot=useCallback(async(signal?:AbortSignal)=>{
    try {
      let list = await all();
      if(signal?.aborted)return;
      // Une visite ou une proposition d’accueil ne crée aucun mariage par défaut.
      if(home||(working&&!list.length)){setProjects(list);return;}
      if(!list.length&&location.hash.startsWith('#/application/demo'))return;
      if (!list.length) {
        await store(initial());
        list = await all();
      }
      if(signal?.aborted)return;
      setProjects(list);
      const remembered = read('projet', '');
      activate(list.find((c) => c.id === remembered)?.id || list[0].id,keyFrom(location.hash.split('/')[3]));
    } catch {
      show('Le stockage local est bloqué. Autorisez IndexedDB pour ouvrir votre mémoire.');
    } finally {
      if(!signal?.aborted){loading(false);markOpen(false)}
    }
  },[activate,home,working]);
  useEffect(() => {
    if(id)return;
    const controller=new AbortController();
    void Promise.resolve(controller.signal).then(boot);
    return ()=>controller.abort();
  }, [boot,id]);
  // Les onglets partagent la mémoire locale, mais jamais la sélection courante.
  // Le signal ne contient aucune donnée du projet. Les références sont relues et filtrées.
  useEffect(()=>{
    if(!id)return;
    let stopped=false;
    function sync(e:StorageEvent){
      if(e.key!=='aime.living.revision')return;
      void all().then(fresh=>{
        if(stopped)return;
        setProjects(prev=>{
          const own=prev.find(q=>q.id===id);
          // Ne pas écraser une saisie locale. Le contrôle de révision interdit les écritures obsolètes.
          return own?[own,...fresh.filter(q=>q.id!==id)]:fresh;
        });
      }).catch(()=>{if(!stopped)notice('Impossible de relire les partages. Rouvrez la capsule.')});
    }
    window.addEventListener('storage',sync);
    return()=>{stopped=true;window.removeEventListener('storage',sync)};
  },[id,notice]);
  // La nouvelle route ne doit jamais hériter de la simulation de la fiche précédente.
  const [page,entered]=useState(path);
  if(page!==path){
    entered(path);
    projectImpact(null);compositionMode(false);order([]);
    if(panel!=='atelier')intention('');
    selectItem(keyFrom(path[2]));
    if(!inMonde(panel)&&!['connexion','connexions','jour-j','organisation','circle','offres','documents','apparence','tableau'].includes(path[1])&&!isTool(path[1])&&path[1])setTrial(null);
    if(!['connexion','connexions'].includes(path[1]))circle.show('ensemble');
    if(path[1]==='connexion')setTrial(t=>t&&t.source===path[2]?t:null);
    if(path[0]==='recit')setTrial(null);
    if(home){guide('');setTrial(null)}
  }
  if(!active&&trial)setTrial(null);
  const routeWedding=useEffectEvent(()=>{
    if(zen||panel!=='mariage'||busy||!p)return;
    const choices=projects.filter(q=>kindOf(q)==='mariage');
    const host=choices.find(q=>q.id===read('mariage',''))??choices.find(q=>!q.isDemo)??choices[0];
    if(!host){go('studio/nouveau/mariage');return;}
    if(host.id!==p.id)activate(host.id);
    open(isTool(path[2])?path[2]:path[2]==='jumeau'?'jumeau/weather_plan_b':'');
  });
  // Même sens de participation depuis les deux côtés du + : la personne apporte
  // ses talents à l’espace. Un lien historique inverse reste consultable.
  const join=useEffectEvent(()=>{
    if(zen||!p||busy||p.isDemo||kindOf(p)!=='personnelle'||path[1]!=='connexion')return;
    const collective=projects.find(c=>c.id===path[2]&&!c.isDemo&&kindOf(c)!=='personnelle');
    if(!collective||p.links?.some(l=>l.source===collective.id))return;
    activate(collective.id);go(path[0]+'/connexion/'+encodeURIComponent(p.id));
  });
  useEffect(()=>{
    if(zen||!p||busy||(panel!=='mariage'&&path[1]!=='connexion'))return;
    // Attendre le montage de la route et annuler une redirection devenue caduque.
    const frame=requestAnimationFrame(()=>panel==='mariage'?routeWedding():join());
    return()=>cancelAnimationFrame(frame);
  },[panel,path,p,projects,busy,zen]);
  const demoOpened=useRef(false);
  const demoTrial=useRef<Trial|null>(null);
  const enterDemo=useEffectEvent(()=>{
    if(path[2]==='guide'){void demo(undefined,'tableau/projet/pas-maries');return;}
    void demo(path[2],!path[2]?'tableau/projet':isTool(path[3])||['jour-j','circle','ai','me'].includes(path[3])?path[3]:undefined);
  });
  useEffect(()=>{
    if(panel!=='demo'){demoOpened.current=false;return;}
    if(zen||!ready||busy||demoOpened.current)return;
    demoOpened.current=true;
    enterDemo();
  },[panel,ready,busy,zen]);
  useEffect(()=>{
    if(!demoTrial.current||panel==='demo'||busy||!ready||!p)return;
    if(demoTrial.current.target===p.id)setTrial(demoTrial.current);
    demoTrial.current=null;
  },[panel,p,busy,ready]);
  async function importBatch(records:Project[],selected:string){
    if(busy||preview)return false;
    loading(true);
    try{
      const list=await insertMarriages(records,selected);
      setProjects(list);activate(selected);
      if(!weddingOn(cfg))toggle('wedding');
      return true;
    }catch{notice('Impossible d’importer cette sélection. Aucun remplacement.');return false}
    finally{loading(false)}
  }
  async function create(next: Project) {
    if (busy) return false;
    if(kindOf(next)==='personnelle'&&!next.isDemo&&personOf(projects)){
      notice('Votre capsule existe déjà. Ouvrez-la dans le sélecteur de projets.');return false;
    }
    try {
      loading(true);
      await store({ ...next, capsule:next.capsule&&packProfile(next.capsule),revision: '', snapshot: normalize(next.snapshot) });
      setProjects(await all());
      activate(next.id);
      if(kindOf(next)==='mariage'&&!weddingOn(cfg))toggle('wedding');
      if(!next.isDemo)notice(kindOf(next)==='personnelle'?'Ma capsule · sur cet appareil.':'Espace ouvert sur cet appareil.');
      return true;
    } catch (e) {
      notice(e instanceof Error&&e.message.startsWith('Votre capsule')?e.message:'Création impossible. Vérifiez le stockage disponible.');
      return false;
    } finally {
      loading(false);
    }
  }
  async function visit(key:string,dial=false){
    const row=catalog.find(x=>x.id===key);
    if(projects.some(q=>q.id===key))activate(key);
    else if(!row||!await create(exampleRecord(row)))return;
    if(dial)open();else go('studio/identite');
  }
  async function demo(source?:string,destination?:string){
    if(busy)return;
    loading(true);
    try{
      const rows=catalog.length?catalog:await examples(false);
      const records=demoRecords(rows);
      const list=await installDemo(records);
      const host=list.find(c=>c.id===records[0].id)!;
      const guest=sourcesOf(list,rows).find(s=>s.id===(source||records[1].id)&&s.demo&&s.kind==='professionnelle');
      setProjects(list);activate(host.id);
      if(!weddingOn(cfg))toggle('wedding');
      // L’exemple de la landing est repris sur copie, sans accord implicite.
      if(panel==='demo'&&source&&guest&&!['ai','me','circle','decouvrir'].includes(path[3]))
        demoTrial.current=sceneTrial(host,guest,path[4],Number(path[5]));
      if(panel==='demo'&&path[2]==='guide'&&destination){location.replace('#/application/'+destination);return;}
      open(destination||(source&&guest?'connexion/'+encodeURIComponent(guest.id):'connexions'));
    }catch{
      const reason='Impossible d’ouvrir les quatre capsules. Vérifiez le stockage local et l’annuaire.';
      if(p){notice(reason);if(panel==='demo')open('projets');}
      else{show(reason);demoOpened.current=false;}
    }finally{loading(false)}
  }
  async function drop(key: string) {
    if (projects.length < 2 || busy) return;
    if(projects.some(q=>q.links?.some(c=>c.source===key&&!c.detached)))return notice('Déconnectez cette capsule des projets concernés avant de la supprimer.');
    if (!confirm('Supprimer définitivement ce projet de cet appareil, documents compris ?')) return;
    try {
      loading(true);
      const list = await remove(key,projects.find(v=>v.id===key)?.revision||'');
      setProjects(list);
      if(!list.length){await boot();return;}
      if (key === id||!list.some(p=>p.id===id)) activate(list[0].id);
      notice('Projet supprimé localement.');
    } catch {
      notice('Suppression impossible.');
    } finally {
      loading(false);
    }
  }
  async function save(next: Project, label: string, touched: AgentId[] = [], connectionChange=false,adoption?:Adoption) {
    if (!p || busy || next.id !== p.id) return false;
    if(sheet?.id===p.id&&!p.revision)return create(next);
    if(next.revision!==p.revision||adoption&&p.snapshot.seenKeys.includes(adoption.key)){
      notice('Révision obsolète ou action déjà enregistrée.');return false;
    }
    const prev=p.snapshot.wedding,changed=next.snapshot.wedding;
    if(wedding&&(prev.profile.expectedGuests!==changed.profile.expectedGuests||prev.profile.cateringPerGuest!==changed.profile.cateringPerGuest)){
      const priced=reviseEstimate(changed);
      if(priced.budget.some((l,i)=>l.planned!==prev.budget[i]?.planned))touched=Array.from(new Set<AgentId>([...touched,'budget']));
      next={...next,snapshot:{...next.snapshot,wedding:priced}};
    }
    if (preview&&!connectionChange){notice('Fermez la simulation avant de modifier le projet.');return false;}
    if (!allowed(p, touched)) {
      notice('Écriture verrouillée dans ME → Autorisations.');
      return false;
    }
    if (touched.length && !active) {
      notice('Activez Mariage pour modifier ses outils.');
      return false;
    }
    loading(true);
    try {
      if(!connectionChange)checkLinkedRows(p,next);
      if(connectionChange){
        const fresh=await all();
        if(fresh.length!==projects.length||fresh.some(q=>!projects.some(prev=>prev.id===q.id&&prev.revision===q.revision))){
          setTrial(null);setProjects(fresh);revert(undefined);
          if(!fresh.some(q=>q.id===p.id))await boot();
          throw Error('Une capsule a changé. Comparez à nouveau avant de valider.');
        }
      }
      protectCommitments(p.snapshot.wedding,next.snapshot.wedding);
      // Une saisie en cours reste dans le même enregistrement, sans texte au journal ni avis par frappe.
      const checkpoint=!label&&!!next.parcours;
      const snap = checkpoint?p.snapshot:appendEvent(normalize(rememberProfile(p.snapshot,next.snapshot,label)), {
        source: 'user',
        targets: touched,
        phase: 'SYNCHRONISER',
        idempotencyKey: adoption?.key??ident(),
        cycle:adoption?.cycle,
        simulated: p.isDemo,
        message: label,
      });
      if(next.actualStarts){
        const ids=new Set(snap.wedding.timeline.map(e=>e.id));
        next={...next,actualStarts:Object.fromEntries(Object.entries(next.actualStarts).filter(([key])=>ids.has(key)))};
      }
      await store(forDisk({ ...next, capsule:next.capsule&&packProfile(next.capsule),snapshot: snap }));
      const stored=await all();
      if(connectionChange)setTrial(null);
      setProjects(stored);
      if(!checkpoint)revert(p);
      refresh();
      // Le guide affiche sa confirmation près du champ, sans masquer l’étape suivante.
      if(!checkpoint&&!(panel==='tableau'&&path[3]?.startsWith('pas-')))notice(label);
      return true;
    } catch (e) {
      notice(e instanceof Error ? e.message : 'Impossible de sauvegarder.');
      return false;
    } finally {
      loading(false);
    }
  }
  async function undo() {
    if (
      p &&
      undoP &&
      undoP.id === id &&
      (await save({ ...undoP, revision: p.revision }, 'Dernière modification annulée.', [],true))
    )
      revert(undefined);
  }
  if(home)return <Home projects={projects} busy={busy} error={error} create={create}
    retry={()=>{show('');loading(true);void boot()}}
    enter={(key,intent,guided)=>{
      // La création active déjà le nouvel espace. Une reprise ne réécrit rien.
      if(intent)activate(key);
      guide(intent);open(guided?'tableau/projet/pas-maries':'tableau/projet');
    }}/>;
  if (error)
    return (
      <section className="load">
        <p>{error}</p>
        <button className="btn" onClick={()=>{show('');loading(true);void boot()}}>
          Réessayer
        </button>
      </section>
    );
  if (!p||!agenda||working&&opening||!zen&&(panel==='demo'||panel==='mariage')) return <Loading />;
  return (
    <Workshop.Provider
      value={{
        circle,
        project: p,
        projects,agenda,
        sources,examples:catalog,ready,demo,visit,trial,setTrial,preview,
        panel,
        item,
        active,
        busy,
        impact,projectImpact,composing,compositionMode,draft,order,pickAgent,
        open,workshopIntent,compose,arrival,
        selectItem,
        save,
        create,
        importBatch,
        activate,
        drop,
        undo,
        canUndo: !!undoP,
      }}
    >
      <ProjectionBoundary><Reading key={p.id}>{children}</Reading></ProjectionBoundary>
    </Workshop.Provider>
  );
}
// La session privée ne traverse jamais la frontière de projection collective.
function Reading({children}:{children?:ReactNode}){
  const book=useBook(),{active,panel}=useWorkshop();
  const {path}=useSettings();
  const [origin,remember]=useState('application');
  const [reading,bookmark]=useState<import('../vivant/History').Session>({});
  const [founderRoute,rememberFounder]=useState('');
  const monde=inMonde(panel);
  const route=path.join('/');
  if(panel==='parcours'&&path[2]==='fondateur'&&route!==founderRoute)rememberFounder(route);
  const fromFounder=founderRoute&&(path[2]==='parcours'||path[3]==='parcours'||path[3]==='temoignages');
  if(!monde&&route!==origin&&(path[0]==='application'||path[0]==='studio'))remember(route);
  return <BookContext.Provider value={book}>
    {children??<DaySession enabled={panel==='jour-j'&&active}>
      {monde?<Suspense fallback={<Loading/>}>{panel==='parcours'?<History origin={origin} session={reading} update={bookmark}/>:<Monde origin={fromFounder?founderRoute:origin}/>}</Suspense>:book.onBoard?book.wedding?<Suspense fallback={<Loading/>}><Board/></Suspense>:<ChooseWedding/>:<SpaceSurface/>}
    </DaySession>}
  </BookContext.Provider>;
}
// Depuis une entreprise ou une identité, aucun mariage n’est créé ni substitué sans choix.
function ChooseWedding(){
 const {projects,activate,busy,open}=useWorkshop();
 const choices=projects.filter(p=>kindOf(p)==='mariage');
 return <SpaceDashboard>
  {!!choices.length&&<section className="start-other"><h2>Mes mariages</h2><div className="hyp-choices wedding-choice">
  {choices.map(p=><button key={p.id} disabled={busy} className="row-btn" onClick={()=>activate(p.id)}><LayoutDashboard/><span>{cleanName(p.name)}<small>{p.isDemo?'Démonstration':'Mariage'} · {p.snapshot.wedding.profile.dateLabel||'Date à préciser'}</small></span><ChevronRight className="ml-auto"/></button>)}
  <button className="book-chip" onClick={()=>go('studio/nouveau/mariage')}><Plus/>Créer un mariage</button>
  {!choices.some(p=>p.isDemo)&&<button className="book-chip" disabled={busy} onClick={()=>open('demo')}>Démo mariage</button>}
  </div></section>}
 </SpaceDashboard>;
}
function SpaceSurface(){
  const {panel,project:p,circle,open,preview,impact,composing,draft,busy,active,canUndo,undo,trial}=useWorkshop();
  const {path,pref,present}=useSettings();
  const l=useStrata();
  const book=useMarriage()!;
  const simulation=book.wedding&&!preview&&book.sim;
  const wedding=kindOf(p)==='mariage',operational=!l.showing&&!l.dial;
  const sender=circle.state?.ports.find(port=>circle.pulse?.sources.includes(port.id));
  const mode=panel==='jour-j'?'day':panel&&(preview||['essais','jumeau','convergence','synapse'].includes(panel))?'test':'all';
  const pending=p.snapshot.validations.filter(v=>v.status==='pending').length+(circle.state?.adjustments.length??0);
  useEffect(()=>{
    const back=(e:KeyboardEvent)=>{if(e.key==='Escape'&&operational&&panel&&!e.defaultPrevented&&!document.querySelector('dialog[open]'))open()};
    window.addEventListener('keydown',back);return()=>window.removeEventListener('keydown',back);
  },[open,operational,panel]);
  const surface=(stage?:ReactNode,controls?:ReactNode)=><main className={'workspace shell ' + (panel ? 'inspecting' : '')+(stage?' atelier':'')}>
        <section className={'work-stage'+(l.showing?' layer-stage':l.dial?' focus-stage':'')}>
          <div className="work-top">
            <button className="title-link" title="Choisir un projet" onClick={() => open(panel==='projets'?'':'projets')}>
              <span className="eyeline">
                <i />
                {p.isDemo ? 'Démonstration' : wedding?'Sur cet appareil':kinds[kindOf(p)]}
              </span>
              <span>
                {cleanName(p.name)}
                <ChevronDown size={17} />
              </span>
            </button>
            {operational?<div className="capsule-links">
            {!panel&&<button className="text-action" onClick={()=>open('menu')}><List size={17}/>Outils</button>}
            <button className="open-user" onClick={l.overview}>
              Mes cercles<Circles identity={{...l.identity,portrait:l.identity.portrait??l.sample}} part="ME" solo="avatar" select={l.overview}/>
            </button></div>:(l.dial||l.current&&!l.target)?<button className="text-action" onClick={l.overview}><ArrowLeft size={16}/>Mes cercles</button>:<button className="text-action" onClick={()=>open()}><ArrowLeft size={16}/>Cadran</button>}
          </div>
          {stage??(l.showing?<><LayerStage lens={l}/><LayerControls lens={l}/></>:<div className="wheel-area"><Dial navigation={l}/></div>)}
          {l.dial&&<div className="focus-footer"><Explore lens={l}/><button className="text-action" onClick={()=>open()}><Orbit size={17}/>Ensemble</button></div>}
          {operational&&!stage&&<><div className="wheel-legend">
            {pref.level==='connexions'&&<button className="explain-flow" onClick={()=>present({mode:'Connexions'})}>Voir un parcours du + <ChevronRight size={15}/></button>}
            {simulation&&mode!=='day'&&!composing?<div className="sim-caption"><button onClick={()=>open('essais')}>{book.stale?'À recalculer':'Simulation'} · {simulation.affected.length} outils</button><button onClick={book.prism}>Prisme <ChevronRight size={14}/></button></div>:sender&&circle.pulse&&circle.pulse.stage!=='review'?<span className="hub-legend">{message(sender,circle.pulse)}</span>:preview?<button className="legend-trial" onClick={()=>open('connexion/'+preview.link.source)}>Simulation · {preview.link.name}<ChevronRight size={15}/></button>:impact?.affectedAgents.length?<span>Simulation · {impact.affectedAgents.length} outils concernés</span>:composing?<span>Choisissez les outils dans l’ordre {draft.length>0&&'· '+draft.length+' / 8'}</span>:!active?<span>Votre projet reste disponible dans ME.</span>:mode==='day'?<span>24 heures · 144 graduations de 10 minutes</span>:pending?(
              <button onClick={()=>open('decisions')}><i/>{pending} décision{pending>1?'s':''} à relire<ChevronRight size={14}/></button>
            ):null}
          </div>
          <div className="segment dial-modes" role="group" aria-label="Mode du cadran">
            {wedding&&<button className="book-back" onClick={()=>book.board()}><LayoutDashboard/>Tableau de bord</button>}
            <button aria-pressed={mode==='all'} onClick={() => wedding&&mode==='day'?book.dial():open()}><Orbit/>{wedding&&(!panel||mode==='day'||mode==='test')?'Cadran':'Ensemble'}</button>
            <button aria-pressed={mode==='test'} onClick={() => open(preview?'connexion/'+preview.link.source:wedding?'essais':'connexions')}><SlidersHorizontal/>Et si…</button>
            <button aria-pressed={mode==='day'} onClick={() => wedding&&!preview?book.day():open('jour-j')}><Clock/>{wedding?'Jour J':'Journée'}</button>
          </div></>}
        </section>
        {panel && (
          <aside className="inspector rail" aria-label="Informations et actions">
            <div className="drawer-top">
              <button
                className="icon"
                title="Menu de la capsule"
                aria-label="Menu de la capsule"
                onClick={() => open(panel === 'menu' ? '' : 'menu')}
              >
                {panel==='menu'?<ArrowLeft/>:<List/>}
              </button>
              {!operational||stage||mode==='day'?<Signature lens={l}/>:<button className="text-action explore-disc" onClick={()=>l.choose(panel==='planning'?'calendrier':panel==='projets'?'projets':panel==='decisions'?'decisions':panel==='connexions'||panel==='connexion'?'connexions':mode==='test'?'simulations':'organisation')}><Layers size={16}/>Couches du +</button>}
              <div className="flex items-center gap-1 ml-auto">
                <button
                  className="icon"
                  disabled={busy || !canUndo||!!preview}
                  title="Annuler la dernière modification"
                  aria-label="Annuler la dernière modification"
                  onClick={undo}
                >
                  <RotateCcw />
                </button>
                <button className="icon edged" onClick={() => open()} aria-label="Fermer le panneau">
                  <X />
                </button>
              </div>
            </div>
            <div className="drawer-scroll rail-body" key={p.id + panel+(!operational?path.slice(2).join('/'):panel==='connexion'?path[2]+(trial?.mode??''):panel==='essais'?(path[2]==='mini-site'?'faire-part':path[2]??''):'')}>
              <Suspense fallback={<Loading />}>
                {book.fromSteps?<StepReturn/>:wedding&&(book.mark.row||book.mark.tab!=='projet'||!operational||stage)&&<button className="text-action return-book" onClick={()=>book.board()}><ArrowLeft size={15}/>Retour · {book.mark.label||sections[book.mark.tab]}</button>}
                <SimulationLinks/>
                {panel!=='connexion'&&panel!=='connexions'&&<PreviewNotice/>}
                {controls??(l.showing?book.sim&&path[3]==='et-si'&&l.depth?<MarriagePrism lens={l}/>:<LayerPanel lens={l}/>:l.activeTool?<DialPanel lens={l}/>:<Panel/>)}
              </Suspense>
            </div>
          </aside>
        )}
      </main>;
  return panel==='atelier'?<Suspense fallback={<Loading/>}><Atelier key={p.id+':'+path[2]} render={surface}/></Suspense>:surface();
}
function Panel() {
  const { project, panel, open, active, preview } = useWorkshop();
  const { toggle, cfg } = useSettings();
  if(panel==='connexion'||panel==='connexions')return <Network/>;
  if(kindOf(project)!=='mariage'&&panel!=='jour-j'){
    if(panel==='documents')return <div className="column"><LinkCards id="contrats"/>{preview?<h2>Documents</h2>:<Actions/>}</div>;
    if(panel==='offres')return <div className="column"><LinkCards id="logistique"/><LinkCards id="musique"/>{!preview&&<OtherPanel page={panel}/>}</div>;
    if(['autorisations','decisions','sauvegarde'].includes(panel))return <Actions/>;
    if(panel==='planning')return <Workplace id="planning"/>;
    if(panel==='budget')return <div className="column"><Balance/><LinkCards id="budget"/><Participations/>{preview?<h2>Budget</h2>:<OtherPanel page={panel}/>}</div>;
    if(panel==='prestataires')return <div className="column">
      <h2>{membersLabel(kindOf(project))}</h2>
      {!preview&&<Collaborators team/>}
      <Participations/><JoinSpaces/><LinkCards id="prestataires"/>
      <button className="row-btn" onClick={()=>open('circle')}><Plus/>Connexions et organisation<ChevronRight className="ml-auto"/></button>
    </div>;
    if(fields.includes(panel as Field))return <div className="column"><h2>{toolName(panel as Field)}</h2><LinkCards id={panel as Field}/><button className="btn outline" onClick={()=>open('circle')}>Mes connexions</button></div>;
    return <OtherPanel page={panel}/>;
  }
  if(panel==='essais'||panel==='jour-j')return !active?<div className="column"><h2>Mariage</h2><Activate/></div>:panel==='essais'?<Projection/>:<DayPanel/>;
  if (['menu', 'liste'].includes(panel))
    return (
      <div className="column">
        <h2>{panel === 'menu' ? cleanName(project.name) : 'Mes outils'}</h2>
        {panel === 'menu' && <><BuilderNav/><PersonalButton/></>}
        {!active ? <Activate />:<>
        <div className="instruments-list">
          {AGENT_ORDER.map((id) => (
            <button key={id} onClick={() => open(id)}>
              <ToolIcon id={id}/>
              {toolName(id)}
              {project.locks.includes(id) && <LockKeyhole size={13} />}
            </button>
          ))}
        </div>
        <button className="row-btn" onClick={() => open('moteurs')}><Settings2/>Solutions<ChevronRight className="ml-auto"/></button>
        <button className="row-btn" onClick={() => open('formules')}><Layers/>Automatismes<ChevronRight className="ml-auto"/></button>
        </>}
        {!!cfg.chain.length&&<h3>Mes compétences</h3>}
        {selected(cfg).map((s) => (
          <button className="row-btn" key={s.id} onClick={() => open('skill-' + s.id)}>
            <SkillIcon s={s} />
            {s.name}
          </button>
        ))}
      </div>
    );
  if (isTool(panel))
    return active ? (
      <Workplace id={panel} />
    ) : (
      <div className="column">
        <h2>{toolName(panel)}</h2>
        <Activate />
      </div>
    );
  if (['moteurs', 'genesis', 'jumeau', 'convergence', 'autopilot', 'synapse', 'formules'].includes(panel))
    return panel !== 'moteurs' && !active ? (
      <div className="column">
        <h2>Mariage</h2>
        <p>Activez Mariage pour retrouver vos outils et vos automatismes.</p>
        <button
          className="btn light"
          onClick={() => toggle(cfg.chain.includes('wedding') ? 'organize' : 'wedding')}
        >
          Activer Mariage et Organisation
        </button>
      </div>
    ) : (
      <Engines />
    );
  return <Actions />;
}
function Activate() {
  const { cfg, toggle } = useSettings();
  return (
    <>
      <p className="body-copy">
        Activez Mariage pour utiliser les douze outils. Votre projet
        reste sur cet appareil.
      </p>
      <button
        className="btn light"
        onClick={() => toggle(cfg.chain.includes('wedding') ? 'organize' : 'wedding')}
      >
        Activer Mariage <Plus />
      </button>
    </>
  );
}

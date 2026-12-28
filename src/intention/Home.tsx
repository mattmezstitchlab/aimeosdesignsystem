import {useEffect,useMemo,useRef,useState,type FormEvent} from 'react';
import {ArrowLeft,ArrowRight,ArrowUpRight,BookOpen,BriefcaseBusiness,CalendarDays,Ellipsis,Feather,Handshake,Heart,LockKeyhole,Music,Pause,PenTool,Play,UserRound,Wrench,X} from 'lucide-react';
import {Modal} from '../components/Common';
import {pilot} from '../design-system/reference';
import {Journey} from '../guide/Frame';
import {orient} from '../guide/orientation';
import {wantsMarriageFile} from '../agentic/engine/axes';
import {parseIntent,genesis} from '../wedding/brief/engine';
import {portal} from '../edition';
import {go,guide,read,useSettings,weddingOn,type Kind} from '../settings';
import {cleanName,isKind,kindOf,kinds,personOf} from '../capsules/model';
import type {Shell} from '../wedding/context';
import {draft,pathFor,spaceNames,suggestedKind} from './model';
import {PathList} from './Path';

const marks={mariage:Heart,evenement:CalendarDays,creation:PenTool,personnelle:UserRound,professionnelle:BriefcaseBusiness,association:Handshake,artisanat:Wrench,musique:Music};
type Starter={id:keyof typeof marks;position:number;nom:string;phrase:string};
async function starters(remote:boolean,signal:AbortSignal){
  const url=(portal||import.meta.env.VITE_PUBLICATIONS==='oui')&&remote?'/api/intentions':'/intentions.json';
  const response=await fetch(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(6000)])});
  if(!response.ok)throw Error();
  const data:Starter[]=await response.json();
  if(!Array.isArray(data)||data.length!==Object.keys(marks).length||new Set(data.map(d=>d.id)).size!==data.length||!data.every(d=>Object.hasOwn(marks,d.id)&&typeof d.nom==='string'&&d.nom.length<=32&&typeof d.phrase==='string'&&d.phrase.length<=300&&Number.isInteger(d.position)))throw Error();
  return data.sort((a,b)=>a.position-b.position);
}

type Props=Pick<Shell,'create'|'projects'|'busy'> & {error:string;retry:()=>void;enter:(id:string,intent:string,guided:boolean)=>void};
export default function Home({projects,create,busy,error,retry,enter}:Props){
  const {path,cfg,motion}=useSettings();
  const [text,write]=useState(''),[review,submit]=useState(''),[issue,report]=useState('');
  const preview=path[1]==='preparation'&&!!review;
  const film=useRef<HTMLVideoElement>(null);
  const [playing,setPlaying]=useState(false),[filmError,setFilmError]=useState(false);
  const filmAction=playing?'Mettre la vidéo en pause':'Lire la vidéo';
  useEffect(()=>{
    const video=film.current;
    if(!video)return;
    // Le média peut avoir échoué avant l’affichage de la page par Suspense.
    if(video.error)return setFilmError(true);
    if(motion)void video.play().catch(()=>{});else video.pause();
  },[motion,preview]);
  const [examples,show]=useState<Starter[]>(),[attempt,reload]=useState(0),[more,expand]=useState(false);
  const [target,choose]=useState(''),[name,rename]=useState('');
  const field=useRef<HTMLTextAreaElement>(null),heading=useRef<HTMLHeadingElement>(null),guard=useRef(false);
  const own=projects.filter(p=>!p.isDemo),person=personOf(own);
  const existing=own.find(p=>'open:'+p.id===target);
  const kind=existing?kindOf(existing):isKind(target)?target:'projet';
  const gate=wantsMarriageFile(review,kind==='mariage');
  const suggestion=useMemo(()=>text.trim()?orient(text)[0]:undefined,[text]);
  const fresh=useMemo(()=>preview&&!gate&&isKind(target)?draft(review,target,name):undefined,
    [target,review,preview,gate,name]);
  const proposed=existing??fresh;
  useEffect(()=>{
    const controller=new AbortController(),{signal}=controller;
    async function load(){
      try{
        const local=await starters(false,signal);if(!signal.aborted)show(local);
      }catch{if(!signal.aborted)show([])}
      if(!signal.aborted&&(portal||import.meta.env.VITE_PUBLICATIONS==='oui')){
        try{const live=await starters(true,signal);if(!signal.aborted)show(live)}catch{/* Édition embarquée. */}
      }
    }
    void load();return()=>controller.abort();
  },[attempt]);
  useEffect(()=>{
    if(preview)heading.current?.focus({preventScroll:true});
    else if(review)field.current?.focus({preventScroll:true});
  },[preview,review]);
  function select(value:string,intent:string){
    choose(value);report('');
    if(!isKind(value))return;
    const data=genesis(intent).data;
    rename(value==='mariage'?(data.coupleProvided?data.coupleNames:''):spaceNames[value]);
  }
  function prepare(e:FormEvent){
    e.preventDefault();
    if(busy)return;
    const value=text.trim();
    if(!/[\p{L}\p{N}]/u.test(value)){report('Décrivez ce que vous souhaitez créer en quelques mots.');field.current?.focus();return}
    const type=suggestedKind(value);
    const weddings=own.filter(p=>kindOf(p)==='mariage');
    const selected=read('projet','');
    const wedding=weddings.length===1?weddings[0]:weddings.find(p=>p.id===selected);
    const change=wedding&&['projet','mariage'].includes(type)&&typeof parseIntent(value,wedding)!=='string'&&/en (plus|moins)|de (plus|moins)|r[ée]duire|retard|d[ée]caler|passer [àa]/i.test(value);
    const reuse=type==='personnelle'?person:change?wedding:undefined;
    if(value!==review)select(reuse?'open:'+reuse.id:type,value);
    submit(value);go('accueil/preparation');
  }
  async function launch(e:FormEvent){
    e.preventDefault();
    if(guard.current||busy||error||!proposed||gate)return;
    if(!existing&&!name.trim()&&kind!=='mariage'){report('Indiquez un nom pour cet espace.');return}
    guard.current=true;
    try{
      if(!existing&&!await create(proposed)){report('Création impossible. Vérifiez vos espaces et le stockage disponible.');return}
      enter(proposed.id,existing?review:'',!existing&&kind==='mariage');
    }finally{guard.current=false}
  }
  function example(row:Starter,detail=false){
    const Icon=marks[row.id];
    return <button type="button" key={row.id} onClick={()=>{
      expand(false);report('');write(row.phrase);
      requestAnimationFrame(()=>{field.current?.focus();field.current?.setSelectionRange(row.phrase.length,row.phrase.length)});
    }}><Icon/><span>{row.nom}{detail&&<small>{row.phrase}</small>}</span></button>;
  }
  const edit=()=>{report('');go('accueil')};
  const steps=[
    {label:'Décrire mon idée',hint:'Écrivez votre intention ou partez d’un exemple.',run:()=>preview?edit():field.current?.focus()},
    {label:'Vérifier mon projet',hint:'Choisissez un espace et vérifiez les étapes proposées.',run:()=>preview?heading.current?.focus():field.current?.form?.requestSubmit()},
  ];
  return <Journey course="intention" index={preview?1:0} steps={steps} actions={preview?
    <button type="button" className="use-orient" onClick={edit}><ArrowLeft/>Modifier l’intention</button>:
    <a className="use-orient" href="#/recit"><Play/><span>Découvrir AIME<sup>®</sup></span></a>}>
    {!preview?<>
      <div className="start-main">
        <div className="use-title">
          <h1>Tout commence par une <em>intention.</em></h1>
          <p className="start-first" id="start-first">Décrivez votre projet ou choisissez une idée.</p>
        </div>
        <section className="use-paper start-scene" aria-label="Exemple de projet">
          <i/><i/><i/><i/>
          {!filmError&&<div className="start-film" aria-hidden="true">
            <video ref={film} src="/accueil.mp4" autoPlay={motion} loop muted playsInline disablePictureInPicture
              onPlaying={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onError={()=>setFilmError(true)} />
          </div>}
          <div className="use-legend"><span>Fig. 01 <em>/</em> Mariage</span></div>
          <a className="start-wedding-demo" href="#/application/demo/guide">
            <img src="/identites/couple.webp" alt=""/>
            <span>{pilot.snapshot.wedding.profile.coupleNames}<small>Démo en 4 étapes</small></span>
            <b>Essayer le mariage guidé <ArrowUpRight/></b>
          </a>
          {filmError?<small role="status">Vidéo indisponible.</small>:<button className="start-player" type="button" aria-label={filmAction} title={filmAction} onClick={()=>{
            const video=film.current;
            if(video?.paused)void video.play().catch(()=>setFilmError(true));else video?.pause();
          }}>{playing?<Pause/>:<Play/>}</button>}
        </section>
        <label className="start-label" htmlFor="start-text">Votre intention</label>
        <form className="start-input use-formline" onSubmit={prepare}>
          <div className="use-input"><Feather aria-hidden="true"/>
          <textarea ref={field} id="start-text" name="intention" aria-label="Votre intention" aria-describedby="start-first" rows={1} maxLength={600} placeholder="Que souhaitez-vous créer ?" value={text} onChange={e=>{write(e.target.value);report('')}} onKeyDown={e=>{
            if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();e.currentTarget.form?.requestSubmit()}
          }} autoComplete="off" spellCheck={false} enterKeyHint="go"/>
          {text&&<button className="start-clear" type="button" aria-label="Effacer l’intention" onClick={()=>{write('');report('');field.current?.focus()}}><X/></button>}
          </div>
          <button className="start-submit use-main-action" aria-label="Préparer mon projet" title="Préparer mon projet" disabled={busy}>{busy?<span className="start-wait"/>:<><span>Continuer</span><ArrowRight/></>}</button>
        </form>
        {issue&&<p role="alert">{issue}</p>}
        <div className="start-links">
          <div className="start-examples" role="group" aria-label="Exemples d’intentions">
            {!examples?<span role="status" className="start-wait"/>:examples.length?<>{examples.slice(0,3).map(row=>example(row))}<button type="button" aria-haspopup="dialog" onClick={()=>expand(true)}><Ellipsis/><span>Plus d’idées</span></button></>:<button onClick={()=>reload(n=>n+1)}>Recharger les exemples</button>}
          </div>
          <a className="start-guide" href={'#/'+(suggestion?.to??guide)}><BookOpen/>Mode d’emploi <ArrowUpRight/></a>
        </div>
      </div>
      {more&&<Modal title="Idées de départ" close={()=>expand(false)}><div className="start-ideas">{examples?.map(row=>example(row,true))}</div></Modal>}
    </>:<form className="start-review" onSubmit={launch}>
      <div className="use-title">
        <h1 tabIndex={-1} ref={heading}>{gate?'Dossier mariage':kind==='mariage'?'Votre mariage.':'Votre parcours.'}</h1>
        {!gate&&<p className="start-quote">{review}</p>}
      </div>
      {!gate&&<a className="start-guide" href={'#/'+(suggestion?.to??guide)}><BookOpen/>Mode d’emploi{suggestion&&' · '+suggestion.label}<ArrowUpRight/></a>}
      {!wantsMarriageFile(review)&&<div className="start-fields">
        <label>Espace<select value={target} disabled={busy} onChange={e=>select(e.target.value,review)}>
          {!proposed&&!gate&&<option value={target} disabled>Espace indisponible</option>}
          <optgroup label="Nouvel espace">{(Object.keys(kinds) as Kind[]).filter(k=>k!=='personnelle'||!person).map(k=><option key={k} value={k}>{kinds[k]}</option>)}</optgroup>
          {own.length>0&&<optgroup label="Reprendre sans modifier">{own.map(p=><option value={'open:'+p.id} key={p.id}>Reprendre · {cleanName(p.name)} ({kinds[kindOf(p)]})</option>)}</optgroup>}
        </select></label>
        {fresh&&<label>{kind==='personnelle'?'Votre nom':kind==='mariage'?'Prénoms des mariés':'Nom de l’espace'}<input name="nom" required={kind!=='mariage'} placeholder={kind==='mariage'?'À compléter':undefined} maxLength={80} value={name} disabled={busy} onChange={e=>{rename(e.target.value);report('')}}/></label>}
      </div>}
      {gate?<>
        <p className="start-warning"><LockKeyhole/>Ce service n’est pas connecté. Point zéro permet de simuler les contrôles avec des données fictives. Votre texte n’est ni transmis ni enregistré.</p>
        <button type="button" className="start-continue use-main-action" onClick={()=>go('application/point-zero')}>Voir la simulation Point zéro <ArrowRight/></button>
      </>:!proposed?<p role="alert">Cet espace a changé. Choisissez à nouveau un espace.</p>:<>
        <div className="use-paper start-preview"><i/><i/><i/><i/><PathList path={pathFor(proposed,review,!existing||kind!=='mariage'||weddingOn(cfg),!!existing)}/></div>
        {error?<p role="alert">{error} <button type="button" onClick={retry}>Réessayer</button></p>:<>
          {issue&&<p role="alert">{issue}</p>}
          <div className="start-confirm">
            <p className="start-local"><LockKeyhole size={14}/>{existing?'Reprise sans modification. Cette intention reste temporaire.':'Crée un espace et y conserve votre intention sur cet appareil.'}</p>
            <button className="start-continue use-main-action" disabled={busy}>{busy?'Préparation en cours…':kind==='mariage'&&!existing?'Commencer par les mariés':'Ouvrir le tableau de bord'}<ArrowRight/></button>
          </div>
        </>}
      </>}
    </form>}
  </Journey>;
}

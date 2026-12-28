import {lazy, useState, type FormEvent} from 'react';
import {ArrowRight,ArrowUpRight,Check,ChevronRight,FolderPlus,Plus,Search,X} from 'lucide-react';
import {Switch} from '../components/Common';
import {Example} from '../components/StoryScenes';
import {Identity,Talents} from '../capsules/Builder';
import {Portrait,type Visual} from '../capsules/Personal';
import {capsuleRecord,cleanName,encodeSource,isKind,kindOf,kinds,matchesNeed,needsOf,profileOf,type Kind} from '../capsules/model';
import {useConnections} from '../capsules/Network';
import {CapsulePlan,Token} from '../design-system/Ink';
import {LessonInk} from './lessons';
import {useWorkshop} from '../wedding/context';
import {ident} from '../wedding/local';
import {Planning} from '../wedding/Instruments';
import {go,useSettings} from '../settings';
import {calendarDate,spaceNames} from '../intention/model';
import {destination} from './usage';

const Controls=lazy(()=>import('../wedding/Controls'));
const field=(data:FormData,name:string)=>String(data.get(name)??'').trim();

function Personal({layer}:{layer:string}){
  const {project:p,busy,save}=useWorkshop();
  const v=profileOf(p);
  const [image,picture]=useState<Visual>({portrait:v.portrait,portraitPublic:v.portraitPublic});
  const [saved,report]=useState(false);
  const [error,warn]=useState('');
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    const data=new FormData(e.currentTarget);
    const name=layer==='identite'?field(data,'name')||spaceNames.personnelle:p.name;
    const capsule={...v};
    if(layer==='identite')Object.assign(capsule,image,{role:field(data,'role')});
    if(layer==='parcours')capsule.background=field(data,'background');
    if(layer==='organisation')Object.assign(capsule,{objectives:field(data,'objectives'),resources:field(data,'resources'),constraints:field(data,'constraints')});
    const w=p.snapshot.wedding;
    const snapshot=p.name===name?p.snapshot:{...p.snapshot,wedding:{...w,profile:{...w.profile,coupleNames:name}}};
    const ok=await save({...p,name,snapshot,capsule},'Capsule mise à jour.');
    report(ok);warn(ok?'':'Enregistrement impossible. Vérifiez le stockage et la version de la capsule.');
  }
  return <form className="column" onSubmit={submit} onChange={()=>{report(false);warn('')}}>
    {layer==='identite'?<>
      <Portrait value={image} change={v=>{picture(v);report(false)}} disabled={busy}/>
      <label className="input">Nom ou pseudonyme<input name="name" autoComplete="nickname" maxLength={120} defaultValue={p.name===spaceNames.personnelle?'':p.name} placeholder="Ex. Camille Martin"/></label>
      <label className="input">Activité ou rôle<input name="role" maxLength={100} defaultValue={v.role} placeholder="Ex. Photographe"/></label>
      <small>Le nom et le rôle sont visibles dans l’annuaire de cet appareil. La photo reste privée sauf si vous choisissez de l’afficher.</small>
    </>:layer==='parcours'?<>
      <label className="input">Mon expérience<textarea name="background" rows={5} maxLength={3000} defaultValue={v.background} placeholder="Activités, apprentissages, moments importants…"/></label>
      <small>Ce texte reste privé dans ME.</small>
    </>:<>
      <label className="input">Mon objectif<textarea maxLength={2000} rows={3} name="objectives" defaultValue={v.objectives} placeholder="Ce que je souhaite réaliser…"/></label>
      <label className="input">Ressources disponibles<input name="resources" maxLength={400} defaultValue={v.resources}/></label>
      <label className="input">Contraintes à prévoir<input name="constraints" maxLength={400} defaultValue={v.constraints}/></label>
    </>}
    <button className="btn light" disabled={busy}>{saved?<><Check/>Enregistré</>:<>Enregistrer<ArrowRight/></>}</button>
    {error&&<small role="alert">{error}</small>}
  </form>;
}

function Skills({privateOnly}:{privateOnly:boolean}){
  const {project:p,busy,save}=useWorkshop();
  const v=profileOf(p);
  const known=v.acquired??[],list=[...v.talents,...known];
  const [value,write]=useState(''),[error,warn]=useState('');
  async function update(talents:string[],acquired:string[]){
    const offers=v.offers.map(o=>o.skills?{...o,skills:o.skills.filter(t=>talents.includes(t))}:o);
    const ok=await save({...p,capsule:{...v,talents,acquired,offers}},'Compétences enregistrées.');
    warn(ok?'':'La modification n’a pas été enregistrée.');
    return ok;
  }
  async function submit(e:FormEvent){
    e.preventDefault();const text=value.trim();
    if(!text)return warn('Donnez un nom à cette compétence.');
    if(list.some(t=>t.localeCompare(text,'fr',{sensitivity:'base'})===0))return warn('Cette compétence existe déjà.');
    if(await update(privateOnly?v.talents:[...v.talents,text],privateOnly?[...known,text]:known))write('');
  }
  return <div className="column">
    <form className="column" onSubmit={submit}>
      <label className="input">{privateOnly?'Nouvelle compétence':'Nouveau talent'}<input value={value} maxLength={90} name="talent" autoComplete="off" onChange={e=>{write(e.target.value);warn('')}} placeholder="Ex. Photographie"/></label>
      <button className="btn light" disabled={busy}><Plus/>{privateOnly?'Ajouter dans ME':'Proposer dans AI'}</button>
      {error&&<small role="alert">{error}</small>}
    </form>
    <small>Activez les talents à montrer dans l’annuaire local. Les désactiver les retire des formules et les conserve dans ME.</small>
    <fieldset className="column tight" disabled={busy}>
      {list.map(t=>{
        const active=v.talents.includes(t);
        return <div key={t} className="use-skill">
          <Switch label={t} detail={active?'Proposé dans AI':'Privé dans ME'} value={active} onChange={on=>void update(on?[...v.talents,t]:v.talents.filter(k=>k!==t),on?known.filter(k=>k!==t):[...known,t])}/>
          {!active&&<button type="button" className="icon" aria-label={'Retirer '+t} onClick={()=>void update(v.talents,known.filter(k=>k!==t))}><X/></button>}
        </div>;
      })}
    </fieldset>
  </div>;
}

function Directory({services=false,needs=false}:{services?:boolean;needs?:boolean}){
  const {peers}=useConnections();
  const {project,ready,activate,open,create,busy}=useWorkshop();
  const [query,search]=useState(()=>needs?needsOf(project).trim():'');
  const found=peers.filter(s=>(!services||s.offers.length)&&(!query.trim()||matchesNeed(s,query).length||s.name.toLowerCase().includes(query.trim().toLowerCase())));
  async function inspect(id:string){
    if(!project.revision){if(!await create(project))return;}
    else activate(project.id);
    open('connexion/'+encodeSource(id));
  }
  return <div className="column">
    {needs?<><label className="input">Besoin du projet<textarea rows={2} maxLength={2000} value={query} onChange={e=>search(e.target.value)} placeholder="Ex. Saxophone pour le cocktail"/></label>
      <small>Seuls les talents et les services déclarés sont recherchés. Votre demande reste privée.</small></>:
      <label className="input">{services?'Rechercher un service':'Rechercher une capsule'}<span className="use-input"><Search/><input type="search" value={query} onChange={e=>search(e.target.value)} placeholder="Nom, talent ou activité…"/></span></label>}
    {!ready?<p role="status">Lecture de l’annuaire…</p>:!found.length?<p role="status">Aucune fiche ne correspond.</p>:found.map(s=><details key={s.id}>
      <summary>{s.name} · {s.demo?'Démo':kinds[s.kind]}</summary>
      <p>{s.role||kinds[s.kind]}</p>
      {!!s.talents.length&&<p>{s.talents.join(' · ')}</p>}
      {s.offers.map(o=><p key={o.id}>{o.name}{o.price!==null&&' · '+o.price+' €'}</p>)}
      <button className="book-action" onClick={()=>void inspect(s.id)} disabled={busy}>{project.revision?'Explorer la connexion':'Créer ma capsule et explorer'}<ArrowUpRight/></button>
    </details>)}
    <small>Les fiches de démonstration sont fictives. Une consultation ne crée aucun accord.</small>
  </div>;
}

function Decisions(){
  const {project:p,save,busy}=useWorkshop();
  const [note,write]=useState('');
  async function record(e:FormEvent){
    e.preventDefault();if(!note.trim())return;
    const doc={id:ident(),title:'Décision · '+new Date().toLocaleDateString('fr-FR'),body:note.trim()};
    if(await save({...p,docs:[doc,...p.docs]},'Note privée conservée dans ME.'))write('');
  }
  return <div className="column">
    <Controls page="decisions"/>
    <form className="column" onSubmit={record}>
      <label className="input">Noter une décision privée<textarea maxLength={2000} value={note} onChange={e=>write(e.target.value)} placeholder="Ce que j’ai décidé…"/></label>
      <button className="btn light" disabled={busy||!note.trim()}>Conserver dans mes documents</button>
    </form>
    {p.docs.filter(d=>d.title.startsWith('Décision · ')).map(d=><details key={d.id}><summary>{d.title}</summary><p>{d.body}</p></details>)}
  </div>;
}

export function Projects(){
  const {projects,project,create,busy,activate,open}=useWorkshop();
  const {path}=useSettings();
  const [kind,select]=useState<Kind>(()=>path[1]==='projets'&&isKind(path[2])&&path[2]!=='personnelle'?path[2]:'projet'),[error,warn]=useState('');
  const spaces=projects.filter(p=>kindOf(p)!=='personnelle');
  const wedding=kind==='mariage';
  async function start(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(busy)return;
    const data=new FormData(e.currentTarget),name=field(data,'name'),label=field(data,'date');
    if(!name)return warn('Indiquez un nom pour reconnaître votre projet.');
    const day=calendarDate(label,label);
    if(label&&!day.dateLabel)return warn('Cette date n’existe pas. Corrigez-la ou indiquez une période.');
    const p=capsuleRecord(name,kind,{objectives:field(data,'objectives')},undefined,label);
    if(label)p.snapshot.wedding.profile.dateISO=day.dateISO;
    if(await create(p)){
      if(wedding)open('tableau/projet/pas-maries');else go(destination('calendrier'));
    }else warn('Impossible de créer ce projet sur cet appareil.');
  }
  return <div className="use-projects">
    <form className="column" onSubmit={start} onChange={()=>warn('')}>
      <h3>Créer un projet</h3>
      <label className="input">Type de projet<select value={kind} name="kind" onChange={e=>select(e.target.value as Kind)}>{(Object.keys(kinds) as Kind[]).filter(k=>k!=='personnelle').map(k=><option value={k} key={k}>{kinds[k]}</option>)}</select></label>
      <label className="input">{wedding?'Prénoms des mariés':'Nom du projet'}<input required name="name" maxLength={120} placeholder={wedding?'Ex. Camille et Jules':'Ex. Notre exposition'}/></label>
      <label className="input">Date ou période (facultatif)<input name="date" maxLength={60} placeholder="JJ/MM/AAAA ou période"/></label>
      <label className="input">Intention (facultatif)<textarea name="objectives" rows={2} maxLength={2000} placeholder="Ce que vous souhaitez réaliser…"/></label>
      {error&&<p role="alert">{error}</p>}
      <button className="btn light" disabled={busy}><FolderPlus/>{wedding?'Commencer le mariage guidé':'Créer le projet'}</button>
    </form>
    <div className="column">
      <h3>Reprendre un projet</h3>
      {!spaces.length&&<p>Vos projets apparaîtront ici dès leur création.</p>}
      {spaces.map(p=><div key={p.id} className="use-project">
        <button className="row-btn" disabled={busy} onClick={()=>{activate(p.id);open('tableau/projet')}}><span>{p.name}<small>{kinds[kindOf(p)]}{p.isDemo?' · Démo':p.id===project.id?' · Sélectionné':''}</small></span><ArrowUpRight/></button>
        <button className="book-action" onClick={()=>{activate(p.id);go(destination('calendrier'))}}>Calendrier<ChevronRight/></button>
        {kindOf(p)==='mariage'&&<button className="book-action" onClick={()=>{activate(p.id);open('tableau/projet/pas-maries')}}>Mariage guidé<ChevronRight/></button>}
      </div>)}
      <a className="book-action" href="#/accueil">Partir d’une intention <ArrowUpRight/></a>
      <a className="book-action" href="#/application/demo/guide">Essayer le mariage guidé <ArrowUpRight/></a>
    </div>
  </div>;
}

function Calendar(){
  const {active,project:p,save,busy,agenda,open,activate}=useWorkshop();
  const {toggle}=useSettings();
  if(!active)return <button className="btn light" onClick={()=>toggle('wedding')}>Activer les outils Mariage</button>;
  if(p.locks.includes('planning'))return <><p>Calendrier verrouillé pour cet espace.</p><button className="btn outline" onClick={()=>{activate(p.id);open('autorisations')}}>Gérer les autorisations</button></>;
  return <fieldset disabled={busy} className="column use-calendar">
    {agenda.days.flatMap(d=>d.events.filter(e=>agenda.incoming.has(e.id)).map(e=><p key={e.id}>{d.date} · {e.title}</p>))}
    <Planning apply={(patch,label)=>save({...p,snapshot:{...p.snapshot,wedding:{...p.snapshot.wedding,...patch}}},label,['planning'])}/>
  </fieldset>;
}

export function SpaceAction({backup}:{backup:boolean}){
  const {project:p,projects,busy,activate}=useWorkshop();
  return <div className="column">
    {!!projects.length&&<label className="input">Espace sélectionné<select disabled={busy} aria-label="Espace sélectionné" value={p.id} onChange={e=>activate(e.target.value)}>{projects.map(q=><option key={q.id} value={q.id}>{cleanName(q.name)} · {kinds[kindOf(q)]}{q.isDemo?' · Démo':''}</option>)}</select></label>}
    {!p.revision&&<small>{backup?'Aucune capsule enregistrée. Vous pouvez restaurer une copie.':'Ajouter un moment créera votre capsule personnelle sur cet appareil.'}</small>}
    {backup?<Controls page="sauvegarde"/>:<Calendar/>}
  </div>;
}

function Simulation(){
  const {examples,ready}=useWorkshop();
  return <div className="use-demo"><small>Exemple de mariage · Données fictives</small>
    <LessonInk.Provider value={{examples,ready,token:node=><Token size={64}>{node}</Token>,mini:active=><svg viewBox="-545 -172 1090 344"><CapsulePlan tiny selected={active}/></svg>}}>
      <Example compact/>
    </LessonInk.Provider>
  </div>;
}

export function LayerAction({layer}:{layer:string}){
  switch(layer){
    case 'identite':case 'parcours':case 'organisation':return <Personal layer={layer}/>;
    case 'acquis':case 'talents':case 'mobilisables':return <Skills privateOnly={layer==='acquis'}/>;
    case 'formules':return <Talents only="formules"/>;
    case 'services':return <Directory services/>;
    case 'possibilites':return <Directory needs/>;
    case 'calendrier':return <Calendar/>;
    case 'connexions':return <Directory/>;
    case 'projets':return <Projects/>;
    case 'decisions':return <Decisions/>;
    case 'simulations':return <Simulation/>;
    case 'preferences':return <Identity only="preferences"/>;
    default:return <Controls page="documents"/>;
  }
}

import {useEffect,useRef,useState} from 'react';
import {ArrowLeft,ArrowRight,ArrowUpRight,BookOpen,CalendarDays,Check,ChevronDown,ChevronRight,CloudDownload,Compass,FolderKanban,Heart,Info,LockKeyhole,Search,UserRound} from 'lucide-react';
import {Loading} from '../components/Common';
import {DeviceNote,Frame,Overlay,RailFoot,Shortcuts} from './Frame';
import {groups,type Part} from '../capsules/Circles';
import {layers} from '../capsules/levels';
import {portal} from '../edition';
import {go,guide,num,useSettings} from '../settings';
import {useWorkshop} from '../wedding/context';
import {spaceNames} from '../intention/model';
import {CirclesPlan,LayerPlan} from './CirclesPlan';
import {checkpoints,destination,order,pages,parts,readCards,sectionOf,type Cards,type Layer,type Page} from './usage';
import {orient} from './orientation';
import {LayerAction,Projects,SpaceAction} from './Actions';
import '../design-system/system.css';

type Pop='help'|'progress'|'drawing'|'index'|'device'|'orient';
const dialogs={progress:'Mes repères',help:'Aide et exemples',drawing:'Capsule AI + ME',index:'Mon parcours',device:'Sur cet appareil',orient:'Que souhaitez-vous faire ?'};
const firstPage=destination('capsule');
const icons={capsule:UserRound,projets:FolderKanban,calendrier:CalendarDays,sauvegarde:CloudDownload};

function Orientation({rows,close}:{rows:Layer[];close:()=>void}){
  const [query,search]=useState('');
  const matches=orient(query),first=query.trim()?matches[0]:undefined;
  const actions=(matches.length?matches:orient('')).slice(0,7);
  // Consulter une fiche n’enregistre ni la recherche ni un nom en cours de saisie.
  function visit(to:string){close();go(to)}
  return <div onKeyDown={e=>{
    if(e.nativeEvent.isComposing)return;
    if(e.key==='Escape'){e.preventDefault();close();return}
    if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;
    const controls=Array.from(e.currentTarget.querySelectorAll<HTMLElement>('input,.use-link'));
    const i=controls.indexOf(e.target as HTMLElement);
    if(i>=0){e.preventDefault();controls[i+(e.key==='ArrowDown'?1:-1)]?.focus()}
  }}>
    <form className="use-find" role="search" onSubmit={e=>{e.preventDefault();if(first)visit(first.to)}}>
      <Search/><input aria-label="Rechercher une action" type="search" placeholder="Ex. Ajouter une photo" autoComplete="off" maxLength={300} value={query} onChange={e=>search(e.target.value)} enterKeyHint="go"/>
      {first&&<button aria-label={'Ouvrir : '+first.label}><ArrowRight/></button>}
    </form>
    <div role="status" className="use-found">{!matches.length?'Aucun résultat. Essayez un autre mot ou choisissez une action.':first?`${actions.length} résultat${actions.length>1?'s':''} dans le mode d’emploi`:'Choisissez une action ou décrivez votre besoin.'}</div>
    {actions.map(item=>{
      const layer=rows.find(l=>l.key===item.card);
      const page=sectionOf(item.to.split('/')[1]);
      const Icon=layer?.icon??(item.card?item.section==='Mariage'?Heart:icons[page]:BookOpen);
      const hint=layer?`${layer.group} · ${layer.label}`:item.card?[pages[page],item.section].filter(Boolean).join(' · '):item.section;
      return <button className="use-link" key={item.to} onClick={()=>visit(item.to)}><Icon/><span>{item.label}<small>{hint}</small></span><ChevronRight/></button>;
    })}
  </div>;
}

function Rail({rows,layer,page,progress,move,show,settings}:{rows:Layer[];layer?:Layer;page:Page;progress:ReturnType<typeof checkpoints>;move:(to:string)=>void;show:(kind:Pop)=>void;settings:()=>void}){
  const [part,choose]=useState<Part|undefined>(layer?.group),[expanded,expand]=useState(page==='capsule');
  const current=useRef<HTMLDivElement>(null);
  useEffect(()=>{const nav=current.current,here=nav?.querySelector('[aria-current="page"]');if(nav&&here){
    const a=here.getBoundingClientRect(),b=nav.getBoundingClientRect();
    if(a.bottom>b.bottom-18||a.top<b.top)nav.scrollTop+=a.top-b.top-b.height*.42;
  }},[layer?.key,page]);
  return <nav className="use-rail" aria-label="Mon parcours">
    <button className="use-progress" aria-label="Détail de ma progression" onClick={()=>show('progress')}>
      <span className="use-small">Mon parcours <Info/><b>{progress.percent} %</b></span>
      <progress aria-label="Repères renseignés" max={progress.facts.length} value={progress.filled}/>
    </button>
    <div className="use-scroll" ref={current}>
      <ol className="use-steps">
        {order.map((key,i)=>{
          const here=page===key,first=key==='capsule';
          const facts=progress.facts.filter(f=>f.page===key),filled=facts.filter(f=>f.ok).length;
          return <li key={key} className={here?'current':''}>
            <div className="use-step">
              <button onClick={()=>{if(here&&first&&!layer)expand(!expanded);else move(destination(key))}} aria-current={here&&!layer?'page':undefined} aria-expanded={here&&first&&!layer?expanded:undefined}>
                <span>{num(i+1)}</span><b>{pages[key]}</b>
                {filled>0&&<small aria-label={`${filled} sur ${facts.length} repères renseignés`}>{first?`${filled}/${facts.length}`:<Check/>}</small>}
              </button>
              {first&&<button className="use-arrow" aria-label="Couches de ma capsule" aria-expanded={expanded} onClick={()=>expand(!expanded)}><ChevronDown/></button>}
            </div>
            {first&&expanded&&<div className="use-groups">{groups.map(g=>{
              const open=g===part;
              return <div key={g}><button className="use-part" aria-expanded={open} onClick={()=>choose(open?undefined:g)}><span>{g}</span>{parts[g]}<ChevronDown/></button>
                {open&&<ul>{rows.filter(l=>l.group===g).map(l=><li key={l.key}><button onClick={()=>move(destination('capsule',l.key))} aria-current={l.key===layer?.key?'page':undefined}>{l.label}{progress.saved[l.key]&&<Check aria-label="Renseigné"/>}</button></li>)}</ul>}
              </div>;
            })}</div>}
          </li>;
        })}
      </ol>
      <Shortcuts/>
    </div>
    <RailFoot help={()=>show('help')} settings={settings}/>
  </nav>;
}

// Le dessin, le menu et la vue agrandie passent par la même action de création.
// Explorer une couche sans saisir de nom ne crée aucun enregistrement.
function useEntry(home:boolean,close:()=>void){
  const {project:p,save,busy}=useWorkshop();
  const existing=!!p.revision;
  const original=p.name===spaceNames.personnelle?'':p.name;
  const [draft,set]=useState<string>(),[error,warn]=useState('');
  const name=draft??original;
  const changed=!!name.trim()&&name.trim()!==original;
  const pending=useRef(false);
  async function move(to:string,submit=false){
    if(pending.current)return;
    close();
    if(!submit&&!(home&&changed&&to.startsWith(firstPage+'/capsule/')))return go(to);
    if(busy)return;
    const value=name.trim()||spaceNames.personnelle;
    if(existing&&p.name===value){set(undefined);return go(to)}
    pending.current=true;
    const origin=location.hash;
    try{
      const w=p.snapshot.wedding;
      const ok=await save({...p,name:value,snapshot:{...p.snapshot,wedding:{...w,profile:{...w.profile,coupleNames:value}}}},'Nom enregistré.');
      if(ok){set(undefined);warn('');if(location.hash===origin)go(to)}
      else warn('Votre capsule n’a pas été enregistrée. Vérifiez le stockage ou rechargez la page.');
    }finally{pending.current=false}
  }
  const form=<form onSubmit={e=>{e.preventDefault();void move(destination('capsule','identite'),true)}} className="use-create">
      <label htmlFor="use-name">Nom de ma capsule <small>(facultatif)</small></label>
      <div className="use-formline">
        <div className="use-input"><UserRound/><input id="use-name" name="name" autoComplete="nickname" maxLength={120} value={name} disabled={busy} aria-describedby="use-name-hint" onChange={e=>{set(e.target.value);warn('')}} placeholder="Ex. Camille Martin"/></div>
        <button className="use-main-action" disabled={busy}>{!existing?'Créer ma capsule':name.trim()!==original?'Enregistrer':'Configurer ma capsule'}<ArrowRight/></button>
      </div>
      {error&&<p role="alert">{error}</p>}
      <div className="use-formnote"><span id="use-name-hint"><LockKeyhole/>{changed?'Choisir un cercle enregistre ce nom sur cet appareil.':'Vos données restent sur cet appareil.'}</span><button type="button" onClick={()=>move(destination('projets'))}>{existing?'Mes projets':'Passer cette étape'}<ChevronRight/></button></div>
    </form>;
  return {move,form};
}

function SideNote({page,move}:{page:Page;move:(to:string)=>void}){
  const {project:p}=useWorkshop();
  const Icon=icons[page];
  return <aside className="use-tips"><Icon/>
    <h3>{p.revision?p.name:'Ma capsule'}</h3>
    {page==='calendrier'?<><p>Le calendrier affiche les moments de l’espace sélectionné. Changer d’espace ne déplace pas vos rendez-vous.</p><button className="book-action" onClick={()=>move(destination('projets'))}>Mes projets<ArrowRight/></button></>:<><p>Sauvegardez chaque espace séparément. Gardez votre phrase secrète à part pour pouvoir restaurer votre copie.</p><button className="book-action" onClick={()=>move(guide+'/manuel')}>Lire mon manuel<ArrowUpRight/></button></>}
  </aside>;
}

export default function Usage(){
  const {path,openSettings}=useSettings();
  const workshop=useWorkshop();
  const {project:p,projects}=workshop;
  const rows=layers(workshop),page=sectionOf(path[1]),idx=order.indexOf(page);
  const active=page==='capsule'?rows.find(l=>l.key===path[2]):undefined;
  const home=page==='capsule'&&!active;
  const [pop,show]=useState<Pop>(),[cards,load]=useState<Cards>(),[attempt,retry]=useState(0),[error,fail]=useState(false);
  const [split,display]=useState(false);
  const area=useRef<HTMLDivElement>(null);
  const route=path.join('/');
  useEffect(()=>{
    const ac=new AbortController();
    async function fetchCards(){
      let ok=false;
      try{const data=await readCards(false,ac.signal);if(!ac.signal.aborted){load(data);ok=true;}}catch{/* L’édition du portail peut prendre le relais. */}
      if(!ac.signal.aborted&&(portal||import.meta.env.VITE_PUBLICATIONS==='oui')){
        try{const data=await readCards(true,ac.signal);if(!ac.signal.aborted){load(data);ok=true;}}catch{/* L’édition locale reste utilisable. */}
      }
      if(!ac.signal.aborted)fail(!ok);
    }
    void fetchCards();return()=>ac.abort();
  },[attempt,p.revision]);
  useEffect(()=>{
    const box=area.current;
    if(box)box.scrollTop=0;
    const original=document.title;
    document.title=(active?.name??pages[page])+' · Mode d’emploi AIME®';
    return()=>{document.title=original};
  },[active?.name,page,route]);
  useEffect(()=>{function hide(){show(undefined)}window.addEventListener('hashchange',hide);return()=>window.removeEventListener('hashchange',hide)},[]);
  function close(){show(undefined)}
  const {move,form}=useEntry(home,close);
  function open(key:string){move(destination('capsule',key))}
  function tune(){close();openSettings()}
  const card=cards?.[active?.key??'page-'+page];
  const checkpointsList=checkpoints(projects);
  const rail=<Rail key={route} rows={rows} layer={active} page={page} progress={checkpointsList} move={move} show={show} settings={tune}/>;
  const group=active&&rows.filter(l=>l.group===active.group);
  const previous=active&&group?.[group.indexOf(active)-1];
  const following=active&&group?.[group.indexOf(active)+1];
  const other=following?destination('capsule',following.key):active?firstPage:destination(order[idx+1]??'capsule');
  const pageContent=<>
        {!card?error?<div role="alert" className="use-alert">Consignes indisponibles. <button onClick={()=>{fail(false);retry(n=>n+1)}}>Réessayer</button></div>:<Loading/>:
          <main className={'use-page'+(home?' use-home':'')} key={route}>
            <div className="use-title">
              <div className="use-small use-tag">Étape {num(idx+1)} <span>/</span> {num(order.length)}{active&&<><b/> {active.group} · {parts[active.group]}</>}
                {home&&<button className="use-orient" aria-haspopup="dialog" onClick={()=>show('orient')}><Compass/><span className="hidden sm:inline">{dialogs.orient}</span><span className="sm:hidden">Me guider</span></button>}
              </div>
              <h1>{home&&p.revision?'Ma capsule.':card.titre}</h1>
              <p>{home&&p.revision?'Sélectionnez un cercle pour modifier votre capsule à votre rythme.':card.consigne}</p>
            </div>
            {home?<><CirclesPlan rows={rows} open={open} split={split} display={display} zoom={()=>show('drawing')}/>{form}</>:<>
              <div className={'use-forms'+(page==='projets'||active?.key==='projets'?' project-form':'')}>
                <div className="use-edit">
                  {active?<LayerAction layer={active.key}/>:page==='projets'?<Projects/>:<SpaceAction backup={page==='sauvegarde'}/>}
                </div>
                {active?active.key!=='projets'&&<LayerPlan rows={rows} active={active} open={open}/>:page!=='projets'&&<SideNote page={page} move={move}/>}
              </div>
              <div className="use-pager"><button onClick={()=>move(active?destination('capsule',previous?.key):destination(order[idx-1]))}><ArrowLeft/>{active?previous?.label??'Ma capsule':pages[order[idx-1]]}</button>
                <button onClick={()=>move(other)}>{following?.label??(active?'Vue d’ensemble':pages[order[idx+1]]??'Retour à ma capsule')}<ArrowRight/></button>
              </div>
            </>}
          </main>}
  </>;
  return <Frame title={pages[page]} to={destination(page)} layer={active?.label} amount={checkpointsList.percent+' %'}
    area={area} rail={rail} show={show} tune={tune} overlay={pop&&<Overlay close={close} kind={pop} label={dialogs[pop]}>
      {pop==='orient'?<Orientation rows={rows} close={close}/>:pop==='index'?rail:pop==='drawing'?<CirclesPlan rows={rows} open={open} split={split} display={display}/>:pop==='progress'?<>
        <p>{checkpointsList.filled} sur {checkpointsList.facts.length} repères renseignés. Ils dépendent uniquement de vos données enregistrées. Tous sont facultatifs, aucune étape n’est bloquée.</p>
        {checkpointsList.facts.map(f=><button className="use-link" key={f.name} onClick={()=>move(f.route)}><span className="use-checked" aria-label={f.ok?'Renseigné':'Facultatif'}>{f.ok&&<Check/>}</span>{f.name}<ChevronRight/></button>)}
      </>:pop==='device'?<DeviceNote backup={()=>move(destination('sauvegarde'))}/>:<>
        <p>ME garde votre profil et vos compétences. AI présente les talents que vous choisissez de proposer. Le + vous relie à vos projets.</p>
        <p>Dans le menu du parcours, dépliez un cercle et choisissez une couche. Vous pouvez avancer dans l’ordre de votre choix.</p>
        <button className="use-link" onClick={()=>show('orient')}><Compass/>Me guider selon mon besoin<ChevronRight/></button>
        <button className="use-link" onClick={()=>show('progress')}><Info/>Comprendre ma progression<ChevronRight/></button>
        <button className="use-link" onClick={()=>move(guide+'/etapes/1')}><BookOpen/>Pas à pas et exemples<ChevronRight/></button>
        <button className="use-link" onClick={()=>move(guide+'/manuel')}><BookOpen/>Mon manuel personnel · PDF<ChevronRight/></button>
        <button className="use-link" onClick={()=>move(guide+'/dossier')}><Compass/>Dossier technique<ChevronRight/></button>
      </>}
    </Overlay>}>{pageContent}</Frame>;
}

import {useEffect,useLayoutEffect,useRef,useState,type ReactNode,type Ref} from 'react';
import {flushSync} from 'react-dom';
import {ArrowUpRight,BookOpen,ChevronDown,ChevronRight,CircleHelp,Database,Feather,Heart,Info,LayoutDashboard,Maximize,PanelLeft,Settings,UserRound,X} from 'lucide-react';
import {SiteMenu} from '../components/SiteMenu';
import {Sign} from '../design-system/Ink';
import {pens} from '../design-system/reference';
import {go,guide,num,useSettings} from '../settings';
import './usage.css';
import './journey.css';

export function Overlay({close,label,children,kind}:{close:()=>void;label:string;children:ReactNode;kind:string}){
  const el=useRef<HTMLDialogElement>(null);
  useLayoutEffect(()=>{
    const d=el.current!;d.showModal();return()=>d.close();
  },[]);
  useEffect(()=>{
    if(kind==='orient'&&!matchMedia('(pointer:coarse)').matches)el.current?.querySelector('input')?.focus();
  },[kind]);
  return <dialog ref={el} aria-label={label} className={'use-pop pop-'+kind} onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===el.current)close()}}>
    <div><header><h2>{label}</h2><button className="use-icon" aria-label="Fermer" onClick={close}><X/></button></header>{children}</div>
  </dialog>;
}

export function DeviceNote({backup}:{backup:()=>void}){
  return <>
    <p>Votre capsule et vos projets sont enregistrés dans ce navigateur, sans synchronisation entre appareils. Les personnes qui utilisent ce profil peuvent les consulter.</p>
    <p>Avant d’effacer les données du navigateur ou de changer d’appareil, exportez une copie de chaque espace.</p>
    <button className="use-link" onClick={backup}><Database/>Sauvegarde et restauration<ChevronRight/></button>
  </>;
}

const names={capsule:'Ma capsule',intention:'Nouvelle intention',mariage:'Mariage guidé',tableau:'Tableau de bord'};
type Course=Exclude<keyof typeof names,'capsule'>;
export function Shortcuts({current='capsule',wedding}:{current?:keyof typeof names;wedding?:string}){
  return <div className="use-shortcuts"><h3 className="use-small">Accès rapides</h3>
    {current!=='capsule'&&<a href={'#/'+guide}><UserRound/>{names.capsule}<ArrowUpRight/></a>}
    {current!=='intention'&&<a href="#/accueil"><Feather/>{names.intention}<ArrowUpRight/></a>}
    {current!=='mariage'&&<a href={'#/'+(wedding||'application/demo/guide')}><Heart/>{names.mariage}<ArrowUpRight/></a>}
    {current!=='tableau'&&<a href="#/application/tableau/projet"><LayoutDashboard/>{names.tableau}<ArrowUpRight/></a>}
  </div>;
}
export function RailFoot({help,settings}:{help:()=>void;settings:()=>void}){
  return <div className="use-foot"><button onClick={help}><CircleHelp/>Aide et exemples</button><button onClick={settings}><Settings/>Réglages</button></div>;
}

type Panel='index'|'help'|'device';
type FrameProps={title:string;to?:string;layer?:string;amount:string;rail:ReactNode;area:Ref<HTMLDivElement>;children:ReactNode;overlay?:ReactNode;show:(panel:Panel)=>void;tune:()=>void;course?:Course;leave?:()=>boolean};
// Le cadre ne sélectionne ni n’enregistre un projet. Chaque vue garde ses propres actions.
export function Frame({title,to,layer,amount,rail,area,children,overlay,show,tune,course,leave}:FrameProps){
  const {pref,setZen}=useSettings();
  return <div className={'use-book'+(course?' journey':'')} data-course={course} style={pens(true,pref.contrast,devicePixelRatio||1)} onClickCapture={e=>{
    if(!leave||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    const link=(e.target as Element).closest<HTMLAnchorElement>('a[href^="#/"]');
    if(link&&link.hash!==location.hash&&!leave()){e.preventDefault();e.stopPropagation()}
  }}>
    <header className="use-head">
      <a className="use-brand" href={'#/'+guide} aria-label="AIME · Accueil"><Sign/><span>AIME<sup>®</sup></span></a>
      <div className="use-top">
        <nav aria-label="Fil d’Ariane"><a href={'#/'+guide}><BookOpen/>Mode d’emploi</a><ChevronRight/>
          {to?<a href={'#/'+to}>{title}</a>:<span aria-current="page">{title}</span>}{layer&&<><ChevronRight/><span>{layer}</span></>}
        </nav>
        <button className="use-local" onClick={()=>show('device')}><i/>Sur cet appareil</button>
        <span className="use-divider"/>
        <button className="use-icon" title="Aide et exemples" aria-label="Aide" onClick={()=>show('help')}><CircleHelp/></button>
        {course&&course!=='intention'&&<button className="use-icon course-screen" title="Plein écran" aria-label="Plein écran" onClick={()=>setZen(true)}><Maximize/></button>}
        <SiteMenu settings={tune}/>
      </div>
    </header>
    <div className="use-layout">
      <div className="use-index">{rail}</div>
      <button type="button" className="use-mob" onClick={()=>show('index')} aria-label="Ouvrir mon parcours" aria-haspopup="dialog"><PanelLeft/>Mon parcours <b>{amount}</b><span>{title}</span><ChevronDown/></button>
      <div className="use-scroll-main" ref={area}>{children}</div>
    </div>
    {overlay}
  </div>;
}

type Step={label:string;hint?:string;run:()=>void;locked?:boolean;external?:boolean};
type JourneyProps={course:Course;steps:Step[];index:number;children:ReactNode;actions?:ReactNode;wedding?:string;leave?:()=>boolean};
const panels={help:'Aide et exemples',device:'Sur cet appareil',index:'Mon parcours',progress:'Les étapes du parcours'};

// Ici le trait représente la position dans le parcours, jamais un pourcentage de données saisies.
export function Journey({course,steps,index,children,actions,wedding,leave}:JourneyProps){
  const {openSettings,path}=useSettings();
  const [pop,show]=useState<keyof typeof panels>();
  const area=useRef<HTMLDivElement>(null);
  const here=steps[index],title=names[course],route=path.join('/');
  const position=`${num(index+1)} / ${num(steps.length)}`;
  const close=()=>show(undefined);
  function tune(){close();openSettings()}
  function visit(step:Step){
    if(step.locked)return;
    // Refermer le tiroir avant de déplacer le focus vers un champ du feuillet.
    if(pop)flushSync(close);
    if(!step.external){
      if(area.current)area.current.scrollTop=0;
      window.scrollTo(0,0);
    }
    step.run();
  }
  useLayoutEffect(()=>{
    if(area.current)area.current.scrollTop=0;
  },[route]);
  useEffect(()=>{
    const old=document.title;
    document.title=here.label+' · '+title+' · AIME®';
    window.addEventListener('hashchange',close);
    return()=>{window.removeEventListener('hashchange',close);document.title=old};
  },[here.label,title]);
  const rail=<nav className="use-rail" aria-label="Mon parcours">
    <button type="button" className="use-progress" aria-label="Détail des étapes" onClick={()=>show('progress')}>
      <span className="use-small">Mon parcours <Info/><b>{position}</b></span>
      <progress aria-label="Position dans le parcours" max={steps.length} value={index+1}/>
    </button>
    <div className="use-scroll">
      <ol className="use-steps">{steps.map((step,i)=><li className={i===index?'current':''} key={step.label}>
        <div className="use-step"><button type="button" aria-current={i===index?'step':undefined} aria-label={step.label} disabled={step.locked} title={step.locked?step.hint:undefined} onClick={()=>visit(step)}>
          <span aria-hidden="true">{num(i+1)}</span><b>{step.label}</b>{step.external&&<ArrowUpRight/>}
        </button></div>
        {step.hint&&<div className="course-hint">{step.hint}</div>}
      </li>)}</ol>
      <Shortcuts current={course} wedding={wedding}/>
    </div>
    <RailFoot help={()=>show('help')} settings={tune}/>
  </nav>;
  const overlay=pop&&<Overlay key={pop} label={panels[pop]} kind={pop} close={close}>
    {pop==='index'?rail:pop==='device'?<DeviceNote backup={()=>{if(!leave||leave()){close();go(guide+'/sauvegarde')}}}/>:pop==='progress'?<>
      <p>Étape {index+1} sur {steps.length} · {title}. La barre indique votre position, pas le nombre de tâches terminées.</p>
      {steps.map((step,i)=><button key={step.label} className="use-link" onClick={()=>visit(step)} disabled={step.locked} aria-current={i===index?'step':undefined}>{num(i+1)}<span>{step.label}</span><ChevronRight/></button>)}
    </>:<>
      <p><b>{here.label}.</b> {here.hint||'Utilisez le menu Mon parcours pour passer directement à une autre étape.'}</p>
      <button className="use-link" onClick={()=>show('progress')}><Info/>Voir les étapes<ChevronRight/></button>
      <a className="use-link" href={'#/'+guide+'/etapes/1'}><BookOpen/>Pas à pas et exemples<ChevronRight/></a>
      <a className="use-link" href={'#/'+guide+'/manuel'}><BookOpen/>Mon manuel personnel · PDF<ChevronRight/></a>
      <a className="use-link" href="#/recit"><ArrowUpRight/>Découvrir AIME®<ChevronRight/></a>
    </>}
  </Overlay>;
  return <Frame title={title} course={course} amount={position} area={area} rail={rail} show={show} tune={tune} overlay={overlay} leave={leave}>
    <main className={'use-page '+(course==='intention'?'start-home':'w-book')}>
      <div className={course==='intention'?'start-page':course==='mariage'?'book-wrap vows':'book-wrap'}>
        <div className="course-top">
          <div className={'use-small use-tag'+(course==='mariage'?' vow-step':'')} aria-live="polite">Étape {num(index+1)} <span>/</span> {num(steps.length)}</div>
          {actions}
        </div>
        {children}
      </div>
    </main>
  </Frame>;
}

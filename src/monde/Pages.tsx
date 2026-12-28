import {useEffect,useRef,useState} from 'react';
import {ArrowLeft,ArrowRight,CircleDot} from 'lucide-react';
import {go,useSettings} from '../settings';
import {useWorkshop} from '../wedding/context';
import {Loading} from '../components/Common';
import {ProfileView} from './Profile';
import {Organisation} from './Organisation';
import {Point} from './Request';
import {focusPart,gatePage,profilePage,publication,worldPage,type Publication} from './data';
import './monde.css';

export default function Pages({origin}:{origin:string}){
  const {panel,open}=useWorkshop(),{zen,path}=useSettings();
  const profile=panel==='fiche',id=profile?'sax':'association';
  const [info,set]=useState<{data:Publication;offline:boolean}>(),[failed,fail]=useState(false),[retry,load]=useState(0);
  const ref=useRef<HTMLElement>(null);
  const fromFounder=origin.startsWith('application/parcours/fondateur');
  const back=()=>go(origin||'application');
  useEffect(()=>{
    const control=new AbortController();
    publication(id,control.signal).then(data=>{if(!control.signal.aborted)set(data)}).catch(()=>{if(!control.signal.aborted)fail(true)});
    return ()=>control.abort();
  },[id,retry]);
  useEffect(()=>{
    if(zen||!info)return;
    const esc=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!e.defaultPrevented&&!document.querySelector('dialog[open]')&&!((e.target as HTMLElement)?.matches('input,textarea,select')))go(origin||'application')};
    window.addEventListener('keydown',esc);
    const frame=requestAnimationFrame(()=>{
      if(profile&&path[3]==='temoignages')return focusPart('temoignages');
      ref.current?.querySelector<HTMLElement>('h1')?.focus({preventScroll:true});window.scrollTo(0,0);
    });
    return ()=>{window.removeEventListener('keydown',esc);cancelAnimationFrame(frame)};
  },[panel,zen,info,origin,path,profile]);
  if(failed)return <section className="load" role="alert">Lecture indisponible.<button className="btn light" onClick={()=>{fail(false);load(retry+1)}}>Réessayer</button><button className="btn" onClick={back}>Revenir</button></section>;
  if(!info||profile!==('proofs' in info.data))return <Loading/>;
  const {data}=info;
  return <main className="w-book monde" ref={ref}>
    <div className="book-wrap monde-wrap">
      <div className="monde-nav">
        <button className="book-text monde-back" onClick={back}><ArrowLeft/><span>{fromFounder?'Retour au parcours':origin.includes('prestataires')?'Prestataires':origin.includes('connexion')||origin.includes('talents')||origin.endsWith('/ai')?'Recherche':origin.includes('tableau')?'Tableau de bord':origin.includes('atelier')?'Atelier métiers':'Ma capsule'}</span></button>
        {profile?<nav aria-label="Fiche artiste">
          <button onClick={fromFounder?back:()=>open('parcours/fondateur/fiche')}>Parcours</button>
          <button onClick={()=>focusPart('scenes')}>Prestations</button><button onClick={()=>focusPart('temoignages')}>Avis</button><button onClick={()=>focusPart('reportages')}>Reportages</button><button onClick={()=>focusPart('preuves')}>Sources</button>
          <button className="book-chip" onClick={()=>open(gatePage+'/fiche')}>Mon mariage <ArrowRight/></button>
        </nav>:<nav aria-label="Association">
          {path[2]==='fiche'&&<button onClick={()=>open(profilePage)}>Fiche artiste</button>}
          <button aria-current={panel===worldPage?'page':undefined} onClick={()=>open(worldPage+(path[2]==='fiche'?'/fiche':''))}>LE MONDE AIME</button>
          <button aria-current={panel===gatePage?'page':undefined} onClick={()=>open(gatePage+(path[2]==='fiche'?'/fiche':''))}><CircleDot/>Point zéro</button>
        </nav>}
      </div>
      {info.offline&&<small role="status">Catalogue en ligne indisponible. Édition intégrée, sans mise à jour distante.</small>}
      {'proofs' in data?<ProfileView data={data}/>:panel===worldPage?<Organisation data={data}/>:<Point data={data}/>}
      <footer><span>AIME® · {profile?'Fiche prestataire':'LE MONDE AIME'}</span><button className="book-text" onClick={back}><ArrowLeft/>Retour</button></footer>
    </div>
  </main>;
}

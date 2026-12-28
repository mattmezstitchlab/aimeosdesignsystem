import {ArrowUpRight, ChevronRight, CircleDot, Music2, Plus, UsersRound} from 'lucide-react';
import {useWorkshop} from '../wedding/context';
import {kindOf} from '../capsules/model';
import {gatePage,profilePage,worldPage} from './data';

export function ZeroLink({compact=false}:{compact?:boolean}){
  const {open}=useWorkshop();
  return compact?<button className="book-chip point-chip" onClick={()=>open(gatePage)}><CircleDot/>Point zéro <ArrowUpRight/></button>:
    <button className="row-btn" aria-label="Point zéro" onClick={()=>open(gatePage)}><CircleDot/><span>Point zéro<small>Demande de dossier mariage</small></span><ChevronRight className="ml-auto"/></button>;
}
export function MondeLink(){
  const {open}=useWorkshop();
  return <button className="row-btn" aria-label="LE MONDE AIME" onClick={()=>open(worldPage)}><UsersRound/><span>LE MONDE AIME<small>Association et missions</small></span><ChevronRight className="ml-auto"/></button>;
}
export function MusicDirectory(){
  const {open,item,project,sources}=useWorkshop();
  const wedding=kindOf(project)==='mariage';
  const expanded=item==='musique'||item==='saxophoniste';
  return <div className="column tight">
    <button className="row-btn artist-list-trigger" aria-label="Musique" aria-expanded={expanded} onClick={()=>open(expanded?'prestataires':'prestataires/musique')}><Music2/><span>Musique<small>Artistes et accompagnement</small></span><ChevronRight className={'ml-auto '+(expanded?'rotate-90':'')}/></button>
    {expanded&&<div className="column tight artist-list">
      <small>Par ordre alphabétique, sans classement ni réservation.</small>
      {sources.filter(s=>s.id!==project.id&&(!project.isDemo||s.demo)&&(s.id==='sax'&&s.demo||s.access.includes('musique')||/saxophoniste|musicien|\bdj\b/i.test(s.role))).sort((a,b)=>a.name.localeCompare(b.name,'fr')).map(s=>{
        const artist=s.id==='sax'&&s.demo;
        return <button className="row-btn" key={s.id} aria-label={artist?'Matt Mez Sax':s.name} onClick={()=>open(artist?profilePage:'connexion/'+encodeURIComponent(s.id))}>
          {artist&&<img src="/identites/matt-mez-sax.webp" className="size-10 rounded-full object-cover" alt=""/>}<span>{artist?'Matt Mez Sax':s.name}<small>{artist?'Saxophone alto · Lille · Fiche artiste':s.role+(s.demo?' · Démo':'')}</small></span><ArrowUpRight className="ml-auto"/>
        </button>;
      })}
      {wedding&&item!=='saxophoniste'&&<button className="btn outline" onClick={()=>open('prestataires/saxophoniste')}><Plus/>Choisir un autre saxophoniste</button>}
    </div>}
  </div>;
}

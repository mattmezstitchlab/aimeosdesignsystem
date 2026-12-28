import {BookOpen,ChevronRight,Waypoints} from 'lucide-react';
import {useWorkshop} from '../wedding/context';
import {edges,type Layer} from './relations';

export function MemoryEntry({layer}:{layer?:string}){
 const {project,open}=useWorkshop();
 const rows=project.parcours?.entries??[];
 const linked=layer?rows.flatMap(e=>{
   const reason=edges(e,rows).get(layer as Layer);
   return reason?[{e,reason}]:[];
 }):[];
 return <>
   {(!layer||layer==='parcours')&&<button type="button" className="row-btn" aria-label="Mémoire vivante" onClick={()=>open('parcours')}><BookOpen/><span>Mémoire vivante<small>Mon parcours{rows.length?' · '+rows.length+' chapitre'+(rows.length>1?'s':''):' et mes expériences'}</small></span><ChevronRight className="ml-auto"/></button>}
   {!!linked.length&&<details className="memory-references"><summary>Parcours · {linked.length} lien{linked.length>1?'s':''}</summary>{linked.map(({e,reason})=><button type="button" className="row-btn" key={e.id} onClick={()=>open('parcours/liens/'+e.id+'/'+layer)}><Waypoints/><span>{e.title}<small>{e.date} · Prisme</small>{layer!=='parcours'&&<small>{reason}</small>}</span><ChevronRight className="ml-auto"/></button>)}</details>}
 </>;
}

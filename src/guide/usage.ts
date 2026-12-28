import {z} from 'zod';
import {portal} from '../edition';
import {guide,guidePages} from '../settings';
import {personOf,profileOf,linked,kindOf} from '../capsules/model';
import {layers} from '../capsules/levels';
import {levels} from '../design-system/reference';
import {spaceNames} from '../intention/model';
import type {Project} from '../wedding/local';

export const pages=guidePages;
export type Page=keyof typeof pages;
export const order=Object.keys(pages) as Page[];
export const parts={AI:'Talents','+':'Connexions',ME:'Identité'};
export type Layer=ReturnType<typeof layers>[number];
export const destination=(page:Page,key?:string)=>guide+(key?'/capsule/'+key:page==='capsule'?'':'/'+page);
export const sectionOf=(v?:string):Page=>order.find(key=>key===v)??'capsule';

const line=z.string().trim().min(1).max(320);
const fiche=z.object({id:line,titre:line,consigne:line});
export type Cards=Record<string,z.infer<typeof fiche>>;
export async function readCards(remote:boolean,signal:AbortSignal){
  const response=await fetch((portal||import.meta.env.VITE_PUBLICATIONS==='oui')&&remote?'/api/fiches':'/fiches.json',{signal:AbortSignal.any([signal,AbortSignal.timeout(6200)])});
  if(!response.ok)throw Error('Consignes indisponibles');
  const data=z.array(fiche).parse(await response.json());
  const cards:Cards=Object.fromEntries(data.map(row=>[row.id,row]));
  if(!levels.every(l=>Object.hasOwn(cards,l.key))||!order.every(p=>Object.hasOwn(cards,'page-'+p)))throw Error('Consignes incomplètes');
  return cards;
}

// Le décompte est dérivé des fiches enregistrées. Ni l’URL, ni un simple passage
// sur une page, ni la publication dans l’annuaire n’apportent de point.
export function checkpoints(projects:Project[]){
  const person=personOf(projects),v=person&&profileOf(person);
  const real=projects.filter(p=>!p.isDemo);
  const calendar=(p:Project)=>p.snapshot.wedding.timeline.some(e=>!linked(e.id)&&e.title.trim()&&!(kindOf(p)==='mariage'&&/^e\d+$/.test(e.id)));
  const record=(name:string,value:unknown,key?:string,page:Page='capsule')=>({name,page,ok:!!value,route:destination(page,key)});
  const facts=[
    record('Nom, activité ou photo',person&&(person.name!==spaceNames.personnelle&&person.name.trim()||v?.role.trim()||v?.portrait),'identite'),
    record('Parcours ou expérience',v?.background?.trim(),'parcours'),
    record('Compétence acquise',v?.acquired?.length||v?.talents.length,'acquis'),
    record('Document personnel',person?.docs.length,'documents'),
    record('Service ou formule',v?.offers.length,'formules'),
    record('Objectif, ressources ou contraintes',v?.objectives.trim()||v?.resources.trim()||v?.constraints.trim(),'organisation'),
    record('Projet nommé',real.some(p=>kindOf(p)!=='personnelle'&&p.name.trim()&&p.name!==spaceNames[kindOf(p)]),undefined,'projets'),
    record('Moment ajouté au calendrier',real.some(calendar),undefined,'calendrier'),
  ];
  const saved:Record<string,boolean>={};
  for(const l of levels)saved[l.key]=!!facts.find(f=>f.route===destination('capsule',l.key))?.ok;
  const filled=facts.filter(f=>f.ok).length;
  return {facts,filled,percent:Math.round(100*filled/facts.length),saved:{...saved,
    talents:!!v?.talents.length,services:!!v?.offers.length,mobilisables:!!v?.talents.length,
    preferences:!!v&&[v.privatePrefs,v.contact,v.availability,v.terms,v.sheet].some(s=>s?.trim()),
    connexions:!!person?.links?.some(l=>!l.detached)||!!person&&real.some(p=>p.links?.some(l=>!l.detached&&l.source===person.id)),
    calendrier:!!person&&calendar(person),projets:facts.some(f=>f.route===destination('projets')&&f.ok),
    decisions:!!person?.snapshot.validations.length||!!person?.docs.some(d=>d.title.startsWith('Décision · ')),
  } as Record<string,boolean>};
}

import {timetable,type Project} from './local';
import {appointmentId,isPilot,linked,type Preview,type agendaFor} from '../capsules/model';
import type {TimelineEvent,WeddingDataState} from '../agentic/engine/types';
import {minutesToAngle} from '../agentic/engine/radial';
import type {adjustments} from '../capsules/programme';

export const rings={moments:'Moments',services:'Prestataires',preparation:'Préparatifs et logistique',changes:'Changements et conflits'};
export type Ring=keyof typeof rings;
export type View='Prévu'|'Simulé'|'Réel';
export type Delay={id:string;minutes:number};
type Day=ReturnType<typeof agendaFor>['day'];
export type DayEvent=TimelineEvent & {
  ring:Exclude<Ring,'changes'>; planned?:number; simulated?:number; observed?:number;
  note?:string; conflict:boolean; changed:boolean; trial:boolean; recordable:boolean;
  parentMoment?:string;
  origin:'timeline'|'logistics'|'music';
};
export const wrap=(n:number)=>((n%1440)+1440)%1440;
export const dayName=(s:string)=>s.replace(' (proposition)','');
function layer(e:TimelineEvent):DayEvent['ring']{
  if(linked(e.id)||e.ownerAgent==='prestataires')return 'services';
  if(e.ownerAgent==='logistique'||/préparatif|installation|navette|livraison|mise en place/i.test(e.title))return 'preparation';
  return 'moments';
}
// La feuille de route n'est jamais copiée dans le projet. Un trajet est une heure
// ponctuelle, tandis que les durées des prestations proviennent des créneaux.
function additions(w:WeddingDataState,events:TimelineEvent[]){
  const extra:TimelineEvent[]=[];
  for(const leg of w.logistics){
    extra.push({id:'leg/'+leg.id,title:leg.label,zone:leg.from+' → '+leg.to,startMinutes:leg.timeMinutes,durationMinutes:0,
      ownerAgent:'logistique',status:leg.status==='ready'?'confirmed':'pending'});
  }
  for(const song of w.music){
    // Le morceau lié à une prestation est un autre point de lecture du même créneau.
    if(linked(song.id)||events.some(e=>linked(e.id)&&e.startMinutes===song.startMinutes&&e.durationMinutes===song.durationMinutes&&e.title.startsWith(song.performer+' ·')))continue;
    extra.push({id:'cue/'+song.id,title:song.performer+' · '+song.title,zone:song.moment,
      startMinutes:song.startMinutes,durationMinutes:song.durationMinutes,ownerAgent:'musique',status:'pending'});
  }
  return extra;
}
export function dayEvents(project:Project,day:Day,view:View,preview:Preview|null,delay:Delay|undefined,reviews:ReturnType<typeof adjustments>):DayEvent[]{
  const w=project.snapshot.wedding, alternate=preview?.project.snapshot.wedding??w;
  const pilot=isPilot(project);
  const local=new Set(w.timeline.map(e=>e.id));
  const incoming=day.events.filter(e=>!local.has(e.id)&&!preview?.slots.some(o=>o.id===e.id));
  const rows=(m:WeddingDataState)=>day.local?[...m.timeline,...incoming,...additions(m,m.timeline)]:day.events;
  const plan=rows(w), draft=rows(alternate);
  const schedule=day.local?timetable(alternate,pilot,delay):[];
  const planned=day.local?timetable(w,pilot):[];
  const pending=new Map(reviews.flatMap(r=>r.changes.map(c=>[appointmentId(r.source,c.id),c] as const)));
  const base=new Map(plan.map(e=>[e.id,e]));
  const sim=new Map(schedule.map(e=>[e.id,e]));
  const actual=new Map(planned.map(e=>[e.id,e]));
  const proposed=new Map(draft.map(e=>[e.id,e.startMinutes]));
  const simulated=view==='Simulé', shown=simulated?draft:plan;
  const links=(simulated?preview?.project:undefined)?.links??project.links;
  const anchors=new Map(links?.filter(l=>!l.detached&&l.fields.includes('planning')).flatMap(l=>l.slots.map(slot=>[appointmentId(l.source,slot.id),slot.anchor?.id] as const)));
  const result=shown.map((event):DayEvent=>{
    const {id}=event;
    const origin=id.startsWith('leg/')?'logistics':id.startsWith('cue/')?'music':'timeline';
    const ring=origin==='music'?'services':layer(event);
    const row=(simulated?sim:actual).get(id);
    const original=base.get(id);
    const observed=local.has(id)?project.actualStarts?.[id]:undefined;
    const alternative=sim.get(id)?.recalculatedStartMinutes??proposed.get(id);
    const startMinutes=simulated?alternative??event.startMinutes:view==='Réel'?observed??event.startMinutes:event.startMinutes;
    const durationMinutes=simulated&&row?row.recalculatedDurationMinutes:event.durationMinutes;
    const trial=!!(simulated&&preview?.slots.some(e=>e.id===id));
    const edit=pending.get(id);
    const trialIssue=trial&&preview?.errors.find(x=>/conflit|limite|dépasse|début|horaire/i.test(x)&&(!x.includes('«')||x.includes(event.title.split(' · ').at(-1)!)));
    const limit=row?.contractLimitMinutes;
    const exceeded=limit!==undefined&&startMinutes+durationMinutes>limit;
    const alert=origin==='logistics'&&w.logistics.some(l=>'leg/'+l.id===id&&l.status==='alert');
    const conflict=!!trialIssue||row?.status==='conflict'||exceeded||alert||edit?.proposed===null;
    const constraint=simulated&&delay?.id===id&&delay.minutes&&row?.status!=='conflict'
      ?`Départ simulé avec ${delay.minutes} min de retard.`:row?.constraintNote;
    const note=trialIssue||(exceeded?'Fin après la limite convenue.':alert?'Trajet à vérifier.':edit&&!trial?'À revoir avec le prestataire.':constraint);
    const changed=!!(conflict||trial||edit||event.status==='shifted'||startMinutes!==original?.startMinutes||durationMinutes!==original?.durationMinutes||note);
    return {...event,origin,ring,startMinutes,durationMinutes,trial,planned:original?.startMinutes,simulated:alternative,observed,
      dependsOnEventIds:row?.dependsOnEventIds??event.dependsOnEventIds,parentMoment:anchors.get(id),
      note,conflict,changed,recordable:local.has(id)&&!trial};
  });
  // Les décalages ne modifient pas les accords. Montrer au centre ce qui ne
  // tient plus dans le créneau parent, même quand on n'a pas déplacé le prestataire.
  if(simulated||view==='Réel'){
    const now=new Map(result.map(e=>[e.id,e]));
    if(view==='Réel')for(const e of result){
      const dependencies=actual.get(e.id)?.dependsOnEventIds??[];
      for(const id of dependencies){
        const previous=now.get(id);
        if(!previous||previous.observed===undefined&&e.observed===undefined)continue;
        const overlap=previous.startMinutes+previous.durationMinutes-e.startMinutes;
        if(overlap>0){
          e.conflict=e.changed=true;
          e.note=`Chevauchement de ${overlap} min avec « ${dayName(previous.title)} » d’après les débuts relevés et les durées prévues.`;
          break;
        }
      }
    }
    for(const slot of result.filter(e=>linked(e.id))){
      const parent=slot.parentMoment&&now.get(slot.parentMoment);
      if(!parent)continue;
      const outside=Math.max(parent.startMinutes-slot.startMinutes,slot.startMinutes+slot.durationMinutes-parent.startMinutes-parent.durationMinutes);
      if(outside>0){slot.conflict=slot.changed=true;slot.note=`${outside} min hors de « ${parent.title} ». Vérifiez l’horaire ensemble.`;}
    }
  }
  return result.sort((a,b)=>a.startMinutes-b.startMinutes);
}
const during=(e:DayEvent,minute:number)=>wrap(minute-e.startMinutes)<Math.max(e.durationMinutes,1);
export function focusAt(events:DayEvent[],minute:number,preferred=''){
  const active=events.filter(e=>during(e,minute));
  return active.find(e=>e.id===preferred)??active.find(e=>e.trial)??active.at(-1)??events.find(e=>e.startMinutes>=minute)??events[0];
}
// Un voisin horaire n'est pas forcément une dépendance. Les flèches de suivi
// utilisent seulement les contraintes du moteur et les moments associés par le +.
export function relatedMoments(visible:DayEvent[],current:DayEvent|undefined,minute:number){
  if(!current)return [];
  return visible.flatMap(event=>{
    if(event.id===current.id)return [];
    const together=during(current,minute)&&during(event,minute);
    const cause=current.dependsOnEventIds?.includes(event.id)?'Dépend de':event.dependsOnEventIds?.includes(current.id)?'Conditionne':
      current.parentMoment===event.id?'Pendant':event.parentMoment===current.id?'Intervention':'';
    if(!together&&!cause)return [];
    return [{event,together,cause}];
  }).sort((a,b)=>Number(b.together)-Number(a.together));
}
// Chaque arc conserve ses bornes exactes. Seul le médaillon peut glisser sur
// sa propre couronne lorsque deux interventions sont très proches.
export function markers(events:DayEvent[]){
  const used=new Map<string,number[]>();
  const counts=new Map<string,number>();
  for(const e of events)counts.set(e.ring,(counts.get(e.ring)??0)+1);
  return events.map(event=>{
    const {ring}=event;
    const r=ring==='moments'?165:ring==='services'?210:255;
    const a=minutesToAngle(event.startMinutes), b=a+event.durationMinutes/4;
    const middle=(a+b)/2;
    const angles=used.get(ring)??[];
    const separation=Math.min(45*180/(Math.PI*r),300/counts.get(ring)!);
    let angle=middle;
    for(let n=0;n<100&&angles.some(other=>Math.abs(((angle-other+900)%360)-180)<separation-.001);n++){
      angle=middle+(n%2?-1:1)*(Math.floor(n/2)+1)*separation;
    }
    angles.push(angle);used.set(ring,angles);
    return {event,a,b,r,angle};
  });
}

import type {Guest,TimelineEvent,WeddingDataState} from '../agentic/engine/types';
import {computeBudgetTotals,computeCagnotteTotals,computeGuestStats,computeTableStats,recalculateCateringLine} from '../agentic/engine/calculations';
import {timetable} from './local';

// Les essais ne passent pas par save. Ils projettent la même source sur plusieurs
// outils, sans inventer des convives, ni écrire dans la mémoire de l’exemple.
export function seating(w:WeddingDataState,ids:string[],answer:Guest['rsvp'],target?:string){
 const guests=w.guests.map(g=>ids.includes(g.id)?{...g,rsvp:answer,tableId:answer==='confirmed'?target??g.tableId:null}:g);
 const meal=recalculateCateringLine({...w,guests});
 const simulated={...w,guests,budget:meal.budget};
 const tables=computeTableStats(simulated),stats=computeGuestStats(simulated),budget=computeBudgetTotals(simulated);
 const needed=Math.ceil(stats.confirmed/(w.tables[0]?.capacity||8));
 return {tables,stats,budget,needed,meal,delta:budget.actual-computeBudgetTotals(w).actual};
}
export function finance(w:WeddingDataState,fee:number,amount:number){
 const {confirmed}=computeCagnotteTotals(w);
 const contribution=Math.max(0,Math.min(fee,confirmed,amount));
 return {confirmed,contribution,missing:fee-contribution,remaining:confirmed-contribution};
}
export function speech(w:WeddingDataState,minutes:number,pilot=true){
 const dinner=w.timeline.find(e=>e.id==='e7'),dance=w.timeline.find(e=>e.id==='e8');
 if(!dinner||!dance)return;
 const agenda=timetable(w,pilot);
 const service=agenda.find(e=>e.id===dinner.id)!;
 const startMinutes=service.recalculatedStartMinutes+service.recalculatedDurationMinutes;
 // Seuls le titre public, l'heure et la durée peuvent entrer dans la projection.
 const slot:TimelineEvent={id:'parole',ownerAgent:'planning',title:'Discours',zone:dinner.zone,startMinutes,durationMinutes:minutes,minDurationMinutes:minutes,dependsOnEventIds:[dinner.id],status:'pending'};
 const before=agenda.find(e=>e.id===dance.id)!;
 const after=timetable({...w,timeline:w.timeline.map(e=>e.id===dinner.id?{...e,durationMinutes:e.durationMinutes+minutes}:e)},pilot);
 const next=after.find(e=>e.id===dance.id)!;
 const room=before.recalculatedStartMinutes-startMinutes-minutes;
 const changes=new Map(after.map(e=>[e.id,e]));
 const programme=minutes?[...w.timeline.map(e=>{
   const row=e.id===dinner.id?service:changes.get(e.id)!;
   return {...e,startMinutes:row.recalculatedStartMinutes,durationMinutes:row.recalculatedDurationMinutes};
 }),slot].sort((a,b)=>a.startMinutes-b.startMinutes):w.timeline;
 return {slot,next,room,shift:next.recalculatedStartMinutes-before.recalculatedStartMinutes,programme};
}
export function programmeForSite(w:WeddingDataState,allowTime:boolean){
 return allowTime?w.timeline.filter(e=>e.status==='confirmed'&&['e4','e5','e7','e8'].includes(e.id)).map(({title,startMinutes})=>({title,startMinutes})):[];
}

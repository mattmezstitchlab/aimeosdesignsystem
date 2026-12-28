import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, RotateCcw } from 'lucide-react';
import { runDigitalTwinSimulation } from '../agentic/engine/consequenceSimulator';
import { computeBudgetTotals, computeExpectedCatering, computeGuestStats, computeTableStats, recalculateCateringLine } from '../agentic/engine/calculations';
import { formatMinutes } from '../agentic/engine/radial';
import type { AgentId, DecisionPreference, WeddingDataState } from '../agentic/engine/types';
import { euro, useSettings } from '../settings';
import { Switch } from '../components/Common';
import Experience,{ExperienceLinks} from '../components/Experiences';
import {weddingExamples} from '../reference/chapters';
import { useWorkshop } from './context';
import {isPilot,linkOf} from '../capsules/model';
import {useMarriage} from './brief/session';
import {forecastMealRate} from './brief/engine';
import {Hypotheses,Intent,Study} from './brief/Try';
import { allowed, ident, protectCommitments, timetable } from './local';

// Toujours sur la copie du simulateur, même lorsque le nombre ne change pas.
export function reception(w: WeddingDataState, guests: number, perTable: number, price = w.profile.cateringPerGuest, cap = w.profile.budgetCap) {
  const { twinWedding: copy } = runDigitalTwinSimulation(w, { scenarioId: 'custom', targetGuestCount: guests, customBudgetCapEur: cap });
  copy.profile.cateringPerGuest = price;
  copy.budget = recalculateCateringLine(copy).budget;
  const meal = computeExpectedCatering(copy);
  const total = computeBudgetTotals(copy);
  const tables = Math.ceil(meal.confirmedCount / perTable);
  return { guests: meal.confirmedCount, cost: meal.expectedActual, tables, total };
}
function Slider({label, value, change, min, max, step=1, suffix=''}:{label:string; value:number; change:(n:number)=>void; min:number; max:number; step?:number; suffix?:string}) {
  const shown = suffix === '€' ? euro(value) : value.toLocaleString('fr-FR')+suffix;
  return <label className="range"><span>{label}<b>{shown}</b></span>
    <input type="range" aria-label={label} aria-valuetext={shown} min={min} max={max} step={step} value={value} onChange={e=>change(e.currentTarget.valueAsNumber)}/>
  </label>;
}
export function Guests({previewOnly=false}:{previewOnly?:boolean}) {
  const {project:p,save,busy,projectImpact,sources}=useWorkshop();
  const {snapshot:s}=p, w=s.wedding, profile=w.profile;
  const capacity=w.tables[0]?.capacity || 8;
  const confirmed=computeGuestStats(w).confirmed;
  const [guests,setGuests]=useState(previewOnly&&confirmed?confirmed:profile.expectedGuests);
  const rates=previewOnly?sources.flatMap(v=>{
    const link=linkOf(p,v.id);
    if(v.id===p.id||p.isDemo!==v.demo||!v.access.includes('budget')||link&&(link.detached||!link.fields.includes('budget')))return [];
    return v.offers.filter(o=>o.perGuest&&o.price!==null).map(o=>({name:v.name+' · '+o.name,price:o.price!}));
  }):[];
  const [seats,setSeats]=useState(capacity);
  const [price,setPrice]=useState(profile.cateringPerGuest);
  const [cap,setCap]=useState(profile.budgetCap);
  const proposed=useMemo(()=>reception(w,guests,seats,price,cap),[w,guests,seats,price,cap]);
  const resize=seats!==capacity, unitChanged=price!==profile.cateringPerGuest;
  const separateRate=forecastMealRate(w.budget)!==undefined;
  const touched:AgentId[]=[];
  if(guests!==profile.expectedGuests)touched.push('invites');
  if(resize && w.tables.length)touched.push('placement');
  if(cap!==profile.budgetCap || unitChanged)touched.push('budget');
  const next:WeddingDataState={...w,profile:{...profile,expectedGuests:guests,cateringPerGuest:price,budgetCap:cap},
    tables:resize?w.tables.map(t=>({...t,capacity:seats})):w.tables};
  if(unitChanged)next.budget=recalculateCateringLine(next).budget;
  let warning='';
  try { protectCommitments(w,next); } catch(e){if(e instanceof Error)warning=e.message;}
  if(guests!==profile.expectedGuests&&guests<confirmed)warning=`${confirmed} personnes ont déjà confirmé leur présence. Vérifiez les réponses avant de réduire le nombre prévu.`;
  if(profile.capacity&&guests>profile.capacity)warning='La capacité déclarée du lieu est dépassée.';
  if(separateRate&&unitChanged)warning='Le tarif importé est indicatif dans cette comparaison. Modifiez le poste du traiteur dans le tableau de bord.';
  if(resize&&computeTableStats(next).some(t=>t.overbooked))warning='Une table compte déjà plus de personnes. Revoyez les places avant de valider.';
  if(!allowed(p,touched))warning='Un des outils est en lecture seule. Vous pouvez toujours comparer les possibilités.';
  const reset=()=>{setGuests(profile.expectedGuests);setCap(profile.budgetCap);setPrice(profile.cateringPerGuest);setSeats(capacity)};
  const delta=proposed.tables-w.tables.length;
  const perGuest=w.budget.some(l=>l.perGuestUnit);
  useEffect(()=>{
    const affectedAgents:AgentId[]=[];
    if(guests!==profile.expectedGuests)affectedAgents.push('invites');
    if(guests!==profile.expectedGuests||resize)affectedAgents.push('placement');
    if(guests!==profile.expectedGuests||unitChanged||cap!==profile.budgetCap)affectedAgents.push('budget');
    projectImpact(affectedAgents.length?{affectedAgents}:null);
    return()=>projectImpact(null);
  },[guests,profile,resize,seats,price,unitChanged,cap,projectImpact]);
  return <>
    <div className="info" aria-live="polite">
      <strong>{euro(proposed.cost)} de repas · {proposed.tables} table{proposed.tables!==1?'s':''}</strong>
      <p>{guests} × {euro(price)} par repas. {delta>0?`Il faudrait ${delta} table${delta>1?'s':''} de plus.`:`${proposed.tables*seats-guests} places libres sur ces tables.`}</p>
      {perGuest?<small>Avec les autres dépenses engagées : {euro(proposed.total.actual)}. {proposed.total.overBudget?'Dépassement':'Marge'} : {euro(Math.abs(proposed.total.remaining))}.</small>:<small>Aucun poste de repas lié aux réponses : le repas est présenté séparément du budget.</small>}
    </div>
    <Slider label="Invités prévus" min={1} max={Math.max(300,profile.expectedGuests,confirmed)} value={guests} change={setGuests}/>
    {rates.map((rate,i)=><button key={i} className="row-btn" onClick={()=>setPrice(rate.price)}>{rate.name} · {euro(rate.price)} par repas</button>)}
    <Slider label="Budget" min={100} max={Math.max(60000,profile.budgetCap*2)} step={100} suffix="€" value={cap} change={setCap}/>
    <Slider label="Prix par repas" min={0} max={Math.max(350,profile.cateringPerGuest,...rates.map(o=>o.price))} suffix="€" value={price} change={setPrice}/>
    <Slider label="Places par table" min={1} max={Math.max(20,capacity)} value={seats} change={setSeats}/>
    <small>Estimation si tout le monde vient, avec des tables de même taille. {separateRate?'La prévision importée suit l’effectif et non les réponses.':'Le vrai budget suit les réponses confirmées.'}</small>
    {warning&&<small role="status">{warning}</small>}
    {!previewOnly&&!!touched.length&&<>
      <button className="btn light" disabled={busy||!!warning} onClick={()=>{
        const actual=computeExpectedCatering(next);
        const message=`Conserver ces réglages dans « ${p.name} » ?\n${guests} invités prévus · ${euro(cap)} de budget · ${euro(price)} par repas.${resize && w.tables.length?`\nLes ${w.tables.length} tables existantes passeront à ${seats} places.`:''}\nAucun ajout d’invité ou de table. ${actual.confirmedCount} réponses confirmées : ${euro(actual.expectedActual)} de repas.`;
        if(confirm(message))void save({...p,snapshot:{...s,wedding:next}},'Prévisions mises à jour. Les réponses restent intactes.',touched);
      }}><Check/>Conserver ces réglages</button>
      <button className="text-action" onClick={reset}><RotateCcw/>Revenir au projet</button>
    </>}
  </>;
}
function Hours(){
  const {project,open,projectImpact}=useWorkshop();
  const {wedding:w}=project.snapshot;
  const [slot,setSlot]=useState(w.timeline.find(e=>e.id==='e4')?.id??w.timeline[0]?.id);
  const [delay,setDelay]=useState(30);
  const pilot=isPilot(project);
  const schedule=useMemo(()=>timetable(w,pilot,{id:slot,minutes:delay}),[w,pilot,slot,delay]);
  const rows=schedule.filter(e=>e.id===slot||e.deltaMinutes||e.constraintNote);
  useEffect(()=>{
    if(!delay||!slot)return;
    const affected=new Set<AgentId>(['planning']);
    const base=timetable(w,pilot);
    for(const row of schedule){
      const prior=base.find(v=>v.id===row.id),entry=w.timeline.find(v=>v.id===row.id);
      if(prior&&entry&&(row.deltaMinutes!==prior.deltaMinutes||row.recalculatedDurationMinutes!==prior.recalculatedDurationMinutes||row.constraintNote!==prior.constraintNote))affected.add(entry.ownerAgent);
    }
    projectImpact({affectedAgents:[...affected]});
    return()=>projectImpact(null);
  },[slot,delay,w,pilot,schedule,projectImpact]);
  if(!w.timeline.length)return <button className="btn outline" onClick={()=>open('planning')}>Choisir un premier horaire</button>;
  return <>
    <label className="input">Moment à décaler<select value={slot} onChange={e=>setSlot(e.target.value)}>{w.timeline.map(e=><option key={e.id} value={e.id}>{e.title}</option>)}</select></label>
    <Slider label="Retard possible" value={delay} change={setDelay} min={0} max={180} step={5} suffix=" min"/>
    <div className="column tight" aria-live="polite">{rows.map(e=><div className="info" key={e.id}>
      <b>{e.title}</b><p>{formatMinutes(e.plannedStartMinutes)} → {formatMinutes(e.recalculatedStartMinutes)}{e.recalculatedStartMinutes>=1440?' le lendemain':''} · {e.recalculatedDurationMinutes} min</p>
      {e.constraintNote&&<small>{e.constraintNote.replace('Démarrage réel','Démarrage simulé')}</small>}
    </div>)}</div>
    <small>Seuls les horaires reliés dans ce projet sont recalculés. Aucun horaire n’est déplacé.</small>
    <button className="btn outline" onClick={()=>open('jour-j/'+encodeURIComponent(slot)+'/'+delay)}>Voir dans Jour J <ArrowRight/></button>
    <button className="text-action" onClick={()=>open('planning/'+encodeURIComponent(slot))}>Voir le calendrier <ArrowRight/></button>
  </>;
}
export function Choices(){
  const {project:p,save,busy}=useWorkshop();
  const {wedding:w}=p.snapshot;
  const [choice,pick]=useState<'dj_unavailable'|'remove_vendor'|'change_venue'>('dj_unavailable');
  const [essential,requireIt]=useState<boolean>();
  const label=choice==='dj_unavailable'?'Musique avec DJ':choice==='remove_vendor'?'Décoration florale et fleurs':'Réception au domaine';
  const existing=w.preferences?.find(v=>v.label===label);
  const required=essential??(existing?.strength==='indispensable');
  const preference:DecisionPreference={...existing,id:existing?.id??'preview',domain:choice==='change_venue'?'logistics':'vendors',label,strength:required?'indispensable':'flexible',note:'Choix de réception',updatedAt:existing?.updatedAt??''};
  const rest=(w.preferences??[]).filter(v=>v.id!==preference.id);
  const result=runDigitalTwinSimulation({...w,preferences:[...rest,preference]}, {scenarioId:choice});
  const concerned=result.incompatibleConstraints.filter(v=>v.includes(label));
  const owner=choice==='change_venue'?'logistique':'prestataires';
  return <>
    <label className="input">Une envie à préserver<select value={choice} onChange={e=>{pick(e.target.value as typeof choice);requireIt(undefined)}}>
      <option value="dj_unavailable">Musique avec DJ</option><option value="remove_vendor">Décoration florale</option><option value="change_venue">Réception au domaine</option>
    </select></label>
    <Switch label="Indispensable" value={required} onChange={requireIt}/>
    <div className="info" aria-live="polite"><b>{choice==='dj_unavailable'?'Si le DJ est indisponible…':choice==='remove_vendor'?'Si on renonce aux fleurs…':'Si le lieu change…'}</b>
      <p>{concerned.length?concerned.join(' '):'Votre choix reste flexible pour cette hypothèse.'}</p>
      <small>{result.incompatibleConstraints.length?`${result.incompatibleConstraints.length} point${result.incompatibleConstraints.length>1?'s':''} à revoir.`:'Aucun conflit détecté.'} Rien n’est réservé.</small></div>
    <button disabled={busy||p.locks.includes(owner)||existing?.strength===preference.strength} className="btn outline" onClick={()=>{
      const preferences=[...rest,{...preference,id:existing?.id??ident(),updatedAt:new Date().toISOString()}];
      void save({...p,snapshot:{...p.snapshot,wedding:{...w,preferences}}},'Préférence enregistrée : '+label+'.',[owner]);
    }}>{p.locks.includes(owner)?'Lecture seule':'Enregistrer cette préférence'}</button>
    {w.preferences?.map(row=><div className="list-block" key={row.id}>{row.label}<small>{row.strength}</small></div>)}
  </>;
}
export default function Projection(){
  const {project,active,open}=useWorkshop();
  const {toggle,path}=useSettings();
  const book=useMarriage();
  const [tab,select]=useState(path[2]==='preferences'?'Envies':'Réception');
  const example=weddingExamples.find(scene=>scene.id===path[2]);
  if(path[0]==='application'&&example)return <div className="column adjustments">
    <button className="text-action" onClick={()=>open('essais')}>← Et si…</button>
    <h2>{example.title}</h2><p>{example.lead}</p><small>Camille & Gabriel · Exemple sans engagement.</small>
    <Experience compact id={example.id}/>
    <ExperienceLinks/>
  </div>;
  if(!active)return <button className="btn light" onClick={()=>toggle('wedding')}>Activer Mariage</button>;
  const linked=book?.wedding&&path[0]==='application'&&path[2]!=='preferences';
  if(linked&&book.sim)return <div className="column adjustments"><Intent dark/><Study dark/></div>;
  return <div className="column adjustments">
    <h2>Et si…</h2>
    {linked&&<><Intent dark/>{book.error&&<p role="alert">{book.error}</p>}<Hypotheses/></>}
    <p className="body-copy">Essayez sans modifier votre mariage. Vous seul décidez de garder un réglage.</p>
    <button className="text-action self-start" onClick={e=>e.currentTarget.closest('.adjustments')?.querySelector('.experience-links button')?.scrollIntoView({block:'center'})}>Découvrir les exemples de Camille et Gabriel <ArrowRight size={15}/></button>
    <div className="segment"><button aria-pressed={tab==='Réception'} onClick={()=>select('Réception')}>Réception</button><button aria-pressed={tab==='Horaires'} onClick={()=>select('Horaires')}>Horaires</button><button aria-pressed={tab==='Envies'} onClick={()=>select('Envies')}>Préférences</button></div>
    {tab==='Réception'?<Guests key={project.revision}/>:tab==='Horaires'?<Hours/>:<Choices/>}
    <button className="row-btn" onClick={()=>open('jumeau')}>Plus de scénarios <ArrowRight size={16}/></button>
    <button className="row-btn" onClick={()=>open('convergence')}>Solutions <ArrowRight size={16}/></button>
    <ExperienceLinks/>
  </div>;
}

// Adaptation d’AIME Mariage 6657589 : aucune bibliothèque ni copie persistante parallèle.
import { AGENT_ORDER } from '../../agentic/data/demoWedding';
import { CAPABILITY_REGISTRY, getCapabilityById } from '../../agentic/engine/capabilities';
import { normalizeWords } from '../../agentic/engine/axes';
import { computeBudgetTotals, computeEconomicBreakdown, computeGuestStats } from '../../agentic/engine/calculations';
import { DOMAIN_OWNER_AGENT, traceImpacts } from '../../agentic/engine/collectiveMemory';
import { createProjectFromBrief, parseWeddingIntent } from '../../agentic/engine/projectFactory';
import { formatMinutes } from '../../agentic/engine/radial';
import type { AgentId, AgentMission, BudgetLine, DependencyDomain, WeddingDataState } from '../../agentic/engine/types';
import { emptyProfile, isPilot, kindOf, linked, profileOf } from '../../capsules/model';
import { euro } from '../../settings';
import { adapt, allowed, protectCommitments, timetable, type Project } from '../local';
import { toolName } from '../presentation';

const unique = <T,>(values:T[])=>[...new Set(values)];
const money=(n:number)=>Math.round((n+Number.EPSILON)*100)/100;
const domain=(id:AgentId)=>(Object.keys(DOMAIN_OWNER_AGENT) as DependencyDomain[]).find(k=>DOMAIN_OWNER_AGENT[k]===id)!;
export const provenance='demo-camille-gabriel';
export const provenceId='v2-'+provenance;
export const missions=(p:Project)=>AGENT_ORDER.flatMap(id=>p.snapshot.agents[id].missions.map(t=>({...t,domain:id})));
export const planOf=(w:WeddingDataState)=>w.securityChecks.find(x=>x.category==='urgence'&&/plan b|repli/i.test(x.label));
export const ceremony=(w:WeddingDataState)=>w.timeline.find(x=>x.id===w.profile.ceremonyId)??w.timeline.find(x=>/ceremonie/.test(normalizeWords(x.title)));
export const rate=(w:WeddingDataState,b:BudgetLine)=>b.perGuestUnit?w.profile.cateringPerGuest:b.forecastUnit;
export const variable=(b:BudgetLine)=>!!b.perGuestUnit||b.forecastUnit!==undefined;
export const travel=(b:BudgetLine)=>/navette|transport|bus/.test(normalizeWords(b.category));
export const paper=(b:BudgetLine)=>/invitation|papeterie|faire.part|impression/.test(normalizeWords(b.category));
export const food=(b:BudgetLine)=>!!b.perGuestUnit||/traiteur|repas|menu|couvert/.test(normalizeWords(b.category));
// Les tarifs v2 de transport ou de papeterie ne sont jamais des prix de repas.
export function forecastMealRate(lines:BudgetLine[]){
  const meal=lines.filter(l=>food(l)&&l.forecastUnit!==undefined);
  return meal.length?meal.reduce((n,l)=>n+l.forecastUnit!,0):undefined;
}
export const primaryCost=(b:BudgetLine):AgentId=>food(b)?'invites':travel(b)?'logistique':paper(b)?'communication':'prestataires';
export function closeDeps(seeds:AgentId[]){
  return unique(seeds.flatMap(id=>traceImpacts(domain(id),[],AGENT_ORDER.length).affectedAgents));
}
export function reviseEstimate(w:WeddingDataState){
  const n=w.profile.expectedGuests;
  return {...w,budget:w.budget.map(l=>{
    const unit=rate(w,l);
    return unit===undefined?l:{...l,planned:money(n*unit)};
  })};
}
export function setPlan(w:WeddingDataState,text:string){
  const current=planOf(w);
  const entry={id:current?.id??'plan-b-meteo',category:'urgence' as const,label:current?.label??'Plan B météo',status:'attention' as const,detail:text};
  return {...w,securityChecks:current?w.securityChecks.map(r=>r===current?entry:r):[...w.securityChecks,entry]};
}
export function changeMission(p:Project,id:AgentId,t:AgentMission){
  const s=p.snapshot,agent=s.agents[id];
  const rows=agent.missions;
  const next=rows.some(r=>r.id===t.id)?rows.map(r=>r.id===t.id?t:r):[t,...rows];
  return {...p,snapshot:{...s,agents:{...s.agents,[id]:{...agent,missions:next}}}};
}
export function prerequisites(p:Project,t:AgentMission){
  const all=missions(p);
  return (t.requires??[]).map(k=>all.find(r=>r.id===k)).filter(r=>r?.status!=='done').map(r=>r?.title??'Prérequis introuvable');
}
export function flipTask(p:Project,id:AgentId,t:AgentMission){
  const done=t.status==='done';
  if(!done&&prerequisites(p,t).length)throw Error('Terminez les prérequis avant de clore cette tâche.');
  if(done&&missions(p).some(r=>r.status==='done'&&r.requires?.includes(t.id)))throw Error('Rouvrez d’abord la tâche qui dépend de celle-ci.');
  return changeMission(p,id,{...t,status:done?'todo':'done',progress:done?0:100});
}
export type Alert={id:string;tool:AgentId;title:string;why:string;next:string;blocking:boolean};
export function assess(p:Project){
  const {wedding:w,validations}=p.snapshot, {profile:f}=w;
  const b=computeBudgetTotals(w),responses=computeGuestStats(w);
  const planned=money(b.planned),committed=money(b.actual),paid=money(b.paid);
  const guests=f.expectedGuests,meals=guests,margin=money(f.budgetCap-planned);
  const seats=w.tables.reduce((a,t)=>a+t.capacity,0);
  const size=f.tableSize||w.tables[0]?.capacity||0;
  const tablesNeeded=size?Math.ceil(guests/size):null;
  const priced=w.budget.filter(l=>food(l)&&variable(l)&&rate(w,l));
  const catering=priced.length?money(priced.reduce((v,l)=>v+l.planned,0)):null;
  const costPerMeal=priced.length?priced.reduce((v,l)=>v+(rate(w,l)??0),0):null;
  const tasks=missions(p),open=tasks.filter(t=>t.status!=='done'),waiting=validations.filter(d=>d.status==='pending');
  const alerts:Alert[]=[];
  function alert(id:string,tool:AgentId,title:string,why:string,next:string,blocking=false){alerts.push({id,tool,title,why,next,blocking})}
  if(margin<0)alert('over','budget','Prévision au-dessus du plafond',`${euro(-margin)} à couvrir.`,'Revoir les postes flexibles avant tout engagement.',true);
  if(committed>f.budgetCap)alert('contract','budget','Engagements au-dessus du plafond',`${euro(committed-f.budgetCap)} de dépassement.`,'Vérifier les accords déjà pris.',true);
  if(guests>0&&!f.capacity)alert('limit','logistique','Jauge du lieu à vérifier',`${guests} invités prévus, capacité non renseignée.`,'Demander la capacité assise au lieu.');
  if(f.capacity&&guests>f.capacity)alert('capacity','invites','Jauge dépassée',`${guests} invités pour ${f.capacity} places autorisées.`,'Revoir la liste ou le lieu avant de confirmer.',true);
  if(seats<guests)alert('seats','placement','Places manquantes',`${seats} places pour ${guests} personnes.`,'Compléter le plan de table.');
  if(responses.total!==guests)alert('names','invites','Liste et objectif différents',`${responses.total} inscrits pour ${guests} prévus.`,'Vérifier la liste avant de préparer les invitations.');
  for(const v of w.vendors.filter(t=>t.status==='unavailable'||t.status==='missing'))alert('vendor-'+v.id,'prestataires',v.specialty+(v.status==='unavailable'?' indisponible':' à choisir'),v.name,'Chercher une alternative et contrôler les clauses.',!!v.critical);
  if((f.outdoor||f.rain)&&!planOf(w)?.detail.trim())alert('weather','securite','Pas de plan B écrit','Une partie de la journée est prévue dehors ou la pluie est signalée.','Préciser le lieu de repli et les accès.');
  if(f.accessible)alert('access','logistique','Accessibilité à vérifier','Un parcours accessible est demandé.','Contrôler le sol, les sanitaires et le repli de plain-pied.');
  for(const d of waiting)alert('choice-'+d.id,d.agentId,d.title,d.description,d.impact);
  const byTrack=new Map<AgentId,number>();
  for(const e of [...w.timeline].sort((x,y)=>x.startMinutes-y.startMinutes)){
    if(e.startMinutes<(byTrack.get(e.ownerAgent)??0))alert('time-'+e.id,'planning','Créneaux rapprochés',e.title,'Vérifier les durées et le temps de transfert.');
    byTrack.set(e.ownerAgent,e.startMinutes+Math.max(15,e.durationMinutes));
  }
  const d=Date.parse(f.dateISO+'T00:00:00Z'),today=Date.parse(new Date().toISOString().slice(0,10)+'T00:00:00Z');
  const days=Number.isFinite(d)?Math.round((d-today)/86400000):null;
  if(days!==null&&days>=0&&days<22&&open.length)alert('due','planning','Jour J dans moins de trois semaines',`${open.length} tâches encore ouvertes.`,open[0].title);
  return {guests,meals,listed:responses.total,confirmed:responses.confirmed,invites:Math.max(0,guests-responses.total),catering,costPerMeal,seats,size,tables:w.tables.length,tablesNeeded,
    shuttle:f.shuttleSeats?Math.ceil(guests/f.shuttleSeats):null,cap:f.budgetCap,margin,committed,planned,paid,remainingPay:money(committed-paid),available:money(f.budgetCap-committed),
    tasks,open,waiting,progress:tasks.length?Math.round(100*(tasks.length-open.length)/tasks.length):0,days,alerts:alerts.sort((a,b)=>Number(b.blocking)-Number(a.blocking))};
}
export type Assessment=ReturnType<typeof assess>;
export function reports(p:Project,r=assess(p)){
  const profile=profileOf(p);
  function group(name:string,tools:AgentId[],finding:string,evidence:string,next:string){
    const capabilities=CAPABILITY_REGISTRY.filter(c=>tools.includes(c.agentId)&&!c.studioOnly);
    return {name,tools,finding,evidence,next,capabilities,formulas:p.formulas.filter(f=>f.agents.some(a=>tools.includes(a)))};
  }
  return [group('Budget',['budget','cagnotte','contrats'],r.margin>=0?'Le prévu tient dans l’enveloppe.':'Le prévisionnel dépasse l’enveloppe.',`${euro(r.planned)} prévus sur ${euro(r.cap)}. ${euro(r.committed)} engagés, dont ${euro(r.paid)} réglés.`,r.margin<0?'Comparer les devis modifiables, sans toucher aux contrats signés.':'Vérifier les prochaines échéances avant de réserver.'),
    group('Planning',['planning','logistique','prestataires','musique','placement'],`${r.open.length} tâches ouvertes.`,r.open.slice(0,2).map(t=>t.title+(t.due?' · '+t.due:'')).join(' ; ')||'Aucune tâche ouverte dans les douze instruments.',r.seats<r.guests?'Vérifier les sièges manquants.':'Confirmer les horaires et les responsables.'),
    group('Décisions',['communication','contrats'],`${r.waiting.length} décisions en attente.`,r.waiting.slice(0,2).map(t=>t.title).join(' ; ')||'Aucune décision à trancher.',r.waiting.length?'Comparer les conséquences, puis donner un avis explicite.':'Consigner le prochain choix.'),
    group('Mémoire',['souvenirs','securite','invites'],profile.constraints||'Aucune contrainte saisie dans ME.',`${p.docs.length} documents · ${r.confirmed} présences confirmées sur ${r.guests} prévues.`,r.invites?'Compléter la liste avant de contacter les invités.':'Relire les préférences et conserver une sauvegarde.')];
}

export type Hypothesis={type:'guests';value:number}|{type:'budget';delta:number}|{type:'delay';minutes:number}|{type:'vendor';vendorId:string}|{type:'weather';plan?:string};
export function parseIntent(text:string,p:Project):Hypothesis|'create'|'genesis'|'ask'{
  const n=normalizeWords(text),w=p.snapshot.wedding;
  if(/(nouveau mariage|creer (un |mon |le )?mariage|mariage .*\d+ (invites|convives).*budget)/.test(n))return 'genesis';
  const count=n.match(/(\d+) *(?:personnes?|invites?|convives?|repas|couverts?)/);
  if(count){
    const absolute=/de \d+ a \d+|passer a|au total/.test(n),qty=Number(count[1]);
    const reduction=/en moins|de moins|retirer|reduire de/.test(n);
    const more=/de plus|en plus|supplement|ajout|inviter|\+/.test(n);
    if(absolute||more||reduction||/prevoir/.test(n))return {type:'guests',value:absolute||(!more&&!reduction)?qty:w.profile.expectedGuests+(reduction?-qty:qty)};
  }
  if(/budget|enveloppe|euro|€|economie/.test(n)&&/redu|baiss|moins|econom|dimin|augment|[+-]\s*\d/.test(n)){
    const amount=n.match(/\d+(?:[ .]\d{3})*(?:[,.]\d{1,2})?/);
    if(amount)return {type:'budget',delta:(/augment|\+/.test(n)?1:-1)*Number(amount[0].replace(/ |\.(?=\d{3})/g,'').replace(',','.'))};
  }
  if(/retard|decal|repouss/.test(n)){
    const h=n.match(/(\d+)\s*h(?:eures?)?\s*(\d+)?/),m=n.match(/(\d+)\s*min/);
    return {type:'delay',minutes:h?Number(h[1])*60+Number(h[2]||0):m?Number(m[1]):30};
  }
  if(/absen|indisponib|annul|desist/.test(n)){
    const v=w.vendors.find(x=>[x.name,...x.specialty.split(/\W+/)].some(k=>k.length>=3&&n.includes(normalizeWords(k))));
    return {type:'vendor',vendorId:v?.id??''};
  }
  if(/plan b|meteo|pluie|repli/.test(n))return {type:'weather'};
  return /imagin|theme|creer|deco|musique|palette|discours|papeterie|faire.part|scenographie|menu|site|poeme/.test(n)?'create':'ask';
}
const compare=(label:string,before:string|number,after:string|number)=>({label,before:String(before),after:String(after)});
const unknown='À préciser';
const cost=(v:number|null)=>v===null?unknown:euro(v);
export function simulate(p:Project,h:Hypothesis){
  if(kindOf(p)!=='mariage')throw Error('Choisissez un mariage.');
  const w=p.snapshot.wedding,base=assess(p);
  const assumptions:string[]=[],missing:string[]=[],blocked:string[]=[],solutions:string[]=[],changes:string[]=[];
  const rows:ReturnType<typeof compare>[]=[];
  const tools=new Set<AgentId>(),touch=(...ids:AgentId[])=>ids.forEach(id=>tools.add(id));
  let draft:Project={...p,snapshot:{...p.snapshot,wedding:structuredClone(w)}};
  let next=draft.snapshot.wedding;
  const task=(tool:AgentId,id:string,title:string)=>{
    const old=draft.snapshot.agents[tool].missions.find(t=>t.id===id);
    if(old&&old.status!=='done')return;
    draft=changeMission(draft,tool,{id,title,owner:old?.owner||w.profile.coupleNames,due:old?.due||'À planifier',progress:0,status:'todo'});
    changes.push('Tâche : '+title);touch(tool);
  };
  let label='',origin:AgentId,prism:string;
  let delay:{id:string;minutes:number}|undefined;
  const capIds:string[]=[];
  if(h.type==='guests'){
    const target=h.value;
    if(!Number.isInteger(target)||target<1||target>10000)throw Error('Choisissez de 1 à 10 000 invités.');
    origin='invites';prism='repas';label=`Passer de ${base.guests} à ${target} invités`;
    if(target===base.guests)blocked.push('L’effectif est déjà à cette valeur.');
    if(target<base.confirmed)blocked.push(`${base.confirmed} présences sont déjà confirmées.`);
    if(w.profile.capacity&&target>w.profile.capacity)blocked.push('La capacité déclarée du lieu est dépassée.');
    next.profile.expectedGuests=target;
    next=reviseEstimate(next);
    touch('invites');changes.push('Modifier l’effectif prévisionnel, sans ajouter de réponse.');
    if(next.budget.some((b,i)=>b.planned!==w.budget[i].planned)){touch('budget');changes.push('Recalculer les prévisions variables.');}
    if(!base.costPerMeal)missing.push('Tarif du repas à confirmer : pas de coût calculable sans prix unitaire.');
    if(!next.profile.capacity)missing.push('Jauge réelle du lieu à vérifier.');
    if(!base.size)missing.push('Places par table non renseignées.');
    if(!w.profile.shuttleSeats)missing.push('Capacité des navettes et nombre de voyageurs inconnus.');
    if(!w.budget.some(b=>travel(b)&&variable(b)))missing.push('Transport sans prix par personne : forfait inchangé.');
    if(!w.budget.some(b=>paper(b)&&variable(b)))missing.push('Tarif des invitations et regroupements par foyer à vérifier.');
    const extra=base.size?Math.max(0,Math.ceil((target-base.seats)/base.size)):0;
    if(extra>200)blocked.push('Plus de 200 tables à préparer : revoyez la capacité.');
    else if(extra){
      for(let i=0;i<extra;i++){
        const n=next.tables.length+1;
        next.tables.push({id:`table-${p.revision||'draft'}-${n}`,name:`Table ${n} · proposée`,capacity:base.size,angleDeg:360*(n-1)/(base.tables+extra)});
      }
      changes.push(`Ajouter ${extra} table(s) proposée(s) de ${base.size} places, sans placement automatique.`);touch('placement');
    }
    if(target!==base.guests)task('communication','invite-adjust','Ajuster les invitations au nouvel effectif');
    if(base.costPerMeal)assumptions.push(`${target} repas × ${euro(base.costPerMeal)} par convive${p.importV2?' (tarif affiché arrondi)':''}. Source : postes au couvert.`);
    assumptions.push('Une invitation et un trajet au maximum par personne, si tout le monde participe. Aucun RSVP, contrat, forfait ou paiement ne change.');
    solutions.push(`Vérifier la jauge et demander un devis pour ${target} personnes avant tout envoi.`,`Conserver ${base.guests} places et préparer une liste d’attente. Aucun surcoût retenu.`, 'Demander une variante de menu. Gain inconnu sans nouveau tarif.');
    capIds.push('atelier.repas','logistique.check_dependencies','communication.draft_notice');
  }else if(h.type==='budget'){
    origin='budget';prism='budget.savings_plan';label=(h.delta>0?'Augmenter':'Réduire')+' l’enveloppe de '+euro(Math.abs(h.delta));
    if(!Number.isFinite(h.delta)||base.cap+h.delta<=0||base.cap+h.delta>1e9)throw Error('Le plafond proposé doit être positif et inférieur ou égal à un milliard.');
    if(!h.delta)blocked.push('Le montant est inchangé.');
    next.profile.budgetCap=money(base.cap+h.delta);touch('budget');changes.push('Modifier uniquement le plafond du projet.');
    assumptions.push('Une baisse d’enveloppe n’est pas une économie réalisée. Les devis, contrats, prévisions et règlements sont conservés.');
    const fixed=computeEconomicBreakdown(w).nonCompressibleTotal;
    assumptions.push('Engagements protégés : '+euro(fixed)+' (sommes signées et paiements hors de ces contrats).');
    if(h.delta<0&&next.profile.budgetCap<base.committed)missing.push('Les engagements actuels dépassent le plafond visé. Aucun désengagement automatique.');
    solutions.push('Étudier les postes flexibles avec les prestataires avant de décider.','Garder la marge actuelle et comparer plusieurs devis.');
    capIds.push('atelier.bilan','budget.savings_plan');
  }else if(h.type==='delay'){
    origin='planning';prism='planning.shift_timeline';label=`Cérémonie retardée de ${h.minutes} min`;
    if(!Number.isInteger(h.minutes)||h.minutes<1||h.minutes>180)throw Error('Choisissez un retard de 1 à 180 minutes.');
    const start=ceremony(w);touch('planning');
    if(!start){blocked.push('Aucune cérémonie identifiée au calendrier.');missing.push('Ajouter la cérémonie dans Calendrier.');}
    else{
      delay={id:start.id,minutes:h.minutes};
      const old=timetable(w,isPilot(p)),shifted=timetable(w,isPilot(p),delay);
      for(const e of shifted){
        const before=old.find(t=>t.id===e.id)!,entry=next.timeline.find(x=>x.id===e.id)!;
        if(e.status==='conflict'&&before.status!=='conflict')blocked.push(e.constraintNote||'Conflit de calendrier.');
        if(before.recalculatedStartMinutes===e.recalculatedStartMinutes&&before.recalculatedDurationMinutes===e.recalculatedDurationMinutes)continue;
        if(e.recalculatedStartMinutes>=1440)blocked.push('Début reporté au lendemain : à replanifier manuellement.');
        rows.push(compare(entry.title,`${formatMinutes(entry.startMinutes)} · ${entry.durationMinutes} min`,`${formatMinutes(e.recalculatedStartMinutes)} · ${e.recalculatedDurationMinutes} min`));
        entry.startMinutes=e.recalculatedStartMinutes;entry.durationMinutes=e.recalculatedDurationMinutes;entry.status='shifted';
        if(!linked(entry.id))touch(entry.ownerAgent);else blocked.push('Créneau de collaboration à renégocier séparément.');
      }
      if(old.find(e=>e.id===start.id)?.fixed){
        changes.push('Horaire fixe : seule une demande de révision sera enregistrée, sans déplacer le programme.');
      }else changes.push('Reporter les horaires et durées indiqués, pas les débuts constatés.');
      if(p.importV2)assumptions.push('Version 2 : ordre et intervalles du programme utilisés comme dépendances indicatives. Durées à valider.');
    }
    assumptions.push('Seuls les successeurs dépendants peuvent bouger. Les marges absorbent une partie du retard.');
    solutions.push('Contrôler la durée du cocktail et les limites du lieu.','Conserver le programme et consulter les intervenants concernés.');
    capIds.push('planning.shift_timeline');
  }else if(h.type==='vendor'){
    origin='prestataires';prism='besoins';
    const v=next.vendors.find(r=>r.id===h.vendorId);
    label=v?`${v.name} · indisponibilité`:'Prestataire absent';
    if(!v){blocked.push('Choisissez le prestataire concerné.');missing.push('Aucun prestataire sélectionné.');}
    else{
      if(linked(v.id))blocked.push('Collaboration active : revoyez l’accord dans Connexions.');
      if(v.status==='unavailable')blocked.push('Déjà signalé indisponible.');
      rows.push(compare(v.specialty,v.status==='confirmed'?'Confirmé':v.status==='delayed'?'En retard':'À vérifier','Indisponible'));
      v.status='unavailable';v.delayMinutes=0;touch('prestataires');changes.push('Signaler l’indisponibilité dans sa fiche.');
      task('prestataires','alternative-'+v.id,'Trouver une alternative · '+v.specialty);
    }
    assumptions.push('Aucun accord n’est résilié. Les montants restent engagés.');missing.push('Conditions de remplacement et devis à obtenir.');
    solutions.push('Demander un remplacement au prestataire.','Relire les clauses de report avant un nouvel accord.');
    capIds.push('prestataires.prepare_update','contrats.check_deadlines');
  }else{
    origin='securite';prism='atelier.programme';label='Plan B météo';
    const old=planOf(w)?.detail||'',plan=(h.plan??(old||'Repli intérieur de plain-pied à confirmer avec le lieu.')).trim();
    if(!plan||plan.length>400)blocked.push('Indiquez un repli en 400 caractères maximum.');
    if(!old)missing.push('Repli non confirmé par le lieu.');
    next=setPlan(next,plan);next.profile.rain=true;
    rows.push(compare('Repli',old||'Aucun plan écrit',plan));rows.push(compare('Pluie',w.profile.rain?'Signalée':'Non signalée','À vérifier'));
    changes.push('Inscrire le repli comme point à vérifier dans Sécurité.');touch('securite');
    task('logistique','plan-b-check','Vérifier la capacité et les accès du repli');
    assumptions.push('Hypothèse de pluie, sans météo en direct ni nouvelle réservation.');
    solutions.push('Confirmer le repli intérieur et son accès.','Comparer une tente et un changement d’horaire, à chiffrer.');
    capIds.push('planning.activate_plan_b','logistique.check_dependencies');
  }
  draft={...draft,snapshot:{...draft.snapshot,wedding:next}};
  const after=assess(draft);
  if(h.type==='guests')rows.push(compare('Invités prévus',base.guests,after.guests),compare('Repas',base.meals,after.meals),compare('Traiteur prévu',cost(base.catering),cost(after.catering)),compare('Tables au plan',base.tables,after.tables),compare('Places',base.seats,after.seats),compare('Invitations à compléter',base.invites,after.invites),compare('Rotations au maximum',base.shuttle??unknown,after.shuttle??unknown),compare('Présences confirmées',base.confirmed,after.confirmed));
  if(h.type==='guests'){
    for(const l of next.budget.filter(b=>!food(b)&&variable(b))){
      const before=w.budget.find(b=>b.id===l.id)!;
      rows.push(compare(l.category,euro(before.planned),euro(l.planned)));
    }
  }
  rows.push(compare('Enveloppe',euro(base.cap),euro(after.cap)),compare('Prévision',euro(base.planned),euro(after.planned)),compare('Engagé',euro(base.committed),euro(after.committed)),compare('Payé',euro(base.paid),euro(after.paid)),compare('Reste à payer',euro(base.remainingPay),euro(after.remainingPay)),compare('Marge prévisionnelle',euro(base.margin),euro(after.margin)));
  const touched=[...tools];
  const trace=traceImpacts(domain(origin),p.formulas);
  const affected=unique([origin,...touched,...trace.direct.map(t=>t.agentId),...(h.type==='guests'?['contrats' as const]:[])]);
  const locked=touched.filter(t=>!allowed(p,[t]));
  if(locked.length)blocked.push('Lecture seule : '+locked.map(toolName).join(', '));
  try{protectCommitments(w,next)}catch(e){blocked.push((e as Error).message)}
  const revision=p.revision,id=p.id,key='projet:'+id+':'+revision+':essai';
  return {id,revision,key,h,label,origin,prism,base,after,rows,assumptions,missing,solutions,blocked,changes,draft,touched,affected,indirect:closeDeps([origin]).filter(t=>!affected.includes(t)),
    caps:capIds.map(c=>getCapabilityById(c)!),trace,delay};
}
export type Simulation=ReturnType<typeof simulate>;
export function buildCycle(s:Simulation){
  return [
    ['Observer',s.label],['Comprendre',toolName(s.origin)],['Anticiper',s.after.alerts[0]?.title||'Aucun signal supplémentaire'],
    ['Simuler',`${s.base.guests} → ${s.after.guests} repas · ${euro(s.base.margin)} → ${euro(s.after.margin)} de marge`],
    ['Coordonner',s.affected.map(toolName).join(' · ')],['Proposer',s.solutions[0]],['Vérifier',s.missing.join(' ')||'Révision et autorisations locales'],['Mémoriser',s.changes.join(' ')]
  ].map(([step,detail])=>({step,detail}));
}
// Un seul chemin d’adoption ; les sorties d’une copie ne valent jamais ordre d’envoi.
export function retain(active:Project,s:Simulation,confirmed:boolean){
  if(!confirmed)throw Error('Confirmation humaine requise.');
  if(kindOf(active)!=='mariage'||active.id!==s.id||active.revision!==s.revision||active.snapshot.seenKeys.includes(s.key))throw Error('Projet ou révision modifié. Recalculez la simulation.');
  const run=simulate(active,s.h);
  if(run.blocked.length||!allowed(active,run.touched))throw Error(run.blocked[0]||'Lecture seule.');
  if(JSON.stringify(s.rows)!==JSON.stringify(run.rows))throw Error('Les valeurs ont changé. Recalculez.');
  let next=run.draft;
  const frozen=run.delay&&timetable(active.snapshot.wedding,isPilot(active)).some(e=>e.id===run.delay?.id&&e.fixed);
  if(frozen)next={...active,snapshot:{...active.snapshot,validations:[{id:run.key,agentId:'planning',title:run.label,description:'Autorisation des participants requise avant tout déplacement.',impact:run.rows.filter(r=>r.before!==r.after).map(r=>`${r.label} : ${r.before} → ${r.after}`).join(' · '),status:'pending',severity:'approval',createdAt:new Date().toISOString(),actionType:'update_schedule'},...active.snapshot.validations]}};
  const touched:AgentId[]=frozen?['planning']:run.touched;
  return {next,touched,key:run.key,cycle:buildCycle(run),label:(frozen?'Demande enregistrée · ':'Simulation retenue · ')+run.label};
}
export function genesis(raw:string){
  const source=raw.trim();
  const town=source.match(/\sà\s+([A-ZÀ-Ý][\p{L}’' -]{1,50}?)(?=,|\.|\s+avec\b|\s+pour\b|\s+budget\b|$)/u)?.[1];
  const data=parseWeddingIntent({rawIntent:source,venue:town});
  const budget=source.match(/(\d[\d\s]*)\s*(?:euros?|€)/i)?.[1];
  const cap=budget?Number(budget.replace(/\s/g,'')):data.budgetCap;
  const people=data.guestCount;
  return {data,source,scenarios:[
    {name:'Économique',people:Math.max(1,Math.round(people*.75)),cap:Math.round(cap*.75),text:'Liste resserrée et menu unique.'},
    {name:'Équilibré',people,cap,text:'Les valeurs tirées de la phrase, sans supplément.'},
    {name:'Expérience prioritaire',people,cap:Math.round(cap*1.2),text:'Même effectif, enveloppe proposée majorée de 20 %.'},
  ]};
}
export function fromScenario(raw:string,index:number){
  const {scenarios,data}=genesis(raw),choice=scenarios[index];
  if(!choice||!raw.trim()||choice.cap<1||choice.cap>1e9||choice.people>10000)throw Error('Précisez la phrase et le budget.');
  const p=adapt(createProjectFromBrief({rawIntent:raw,guestCount:choice.people,budgetCap:choice.cap,venue:data.venueProvided?data.venue:undefined}));
  p.capsule={...emptyProfile('mariage'),objectives:raw};
  p.name=data.coupleProvided?data.coupleNames:'Nouveau mariage · '+choice.name;
  p.snapshot.wedding.profile.coupleNames=p.name;
  return p;
}

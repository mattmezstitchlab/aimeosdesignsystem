// Adaptateur strict, chargé uniquement pour une migration. N’ouvre pas le store du projet source.
import { z } from 'zod';
import { createProjectFromBrief } from '../../agentic/engine/projectFactory';
import { AGENT_ORDER } from '../../agentic/data/demoWedding';
import type { AgentId, EngineEvent, Guest, WeddingDataState } from '../../agentic/engine/types';
import { emptyProfile, forDisk, kindOf } from '../../capsules/model';
import { adapt, normalize as normalizeSnapshot, restore, type Project } from '../local';
import { forecastMealRate, provenance } from './engine';

const id=z.string().max(100).regex(/^[a-zA-Z0-9_-]+$/).refine(k=>!Object.hasOwn(Object.prototype,k));
const title=z.string().trim().min(1).max(200),text=z.string().max(4000),flag=z.boolean();
const money=z.number().min(0).max(1e9),qty=z.number().int().min(0).max(10000);
const time=z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const date=z.string().refine(d=>d===''||/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().startsWith(d));
const domains={calendrier:'planning',invites:'invites',tables:'placement',budget:'budget',cagnotte:'cagnotte',prestataires:'prestataires',contrats:'contrats',logistique:'logistique',musique:'musique',messages:'communication',souvenirs:'souvenirs',securite:'securite'} as const;
const domain=z.enum(Object.keys(domains) as (keyof typeof domains)[]);
const notes=z.array(z.object({id,title,status:text,note:text,domain})).max(500);
const row=z.object({
  id,title,dateISO:date,dateLabel:text,place:text,venueCapacity:qty,guestsTarget:qty,tableSize:qty,budgetEnvelope:money,vision:text,
  accessibility:flag,outdoor:flag,weatherRisk:z.enum(['aucun','noté','pluie']),planB:text,ceremonyStart:time,curfew:time,potGoal:money,potCollected:money,
  expenses:z.array(z.object({id,name:title,planned:money,committed:money,paid:money,note:text,scalesWithGuests:flag,flexible:flag,unit:money.optional()}).refine(b=>b.paid<=b.committed)).max(500),
  tasks:z.array(z.object({id,title,category:text,due:text,owner:text,done:flag,domain})).max(1000),
  decisions:z.array(z.object({id,title,category:text,date:text,status:z.enum(['Validée','À trancher']),context:text,options:text})).max(1000),
  parties:z.array(z.object({id,name:title,count:qty,confirmed:qty,declined:qty,tableId:z.string().max(100),dietary:text}).refine(g=>g.confirmed+g.declined<=g.count)).max(1000),
  tables:z.array(z.object({id,name:title,seats:qty.positive()})).max(500),
  vendors:z.array(z.object({id,name:title,role:text,status:z.enum(['confirmé','option','manquant','indisponible']),cost:money,from:time,until:time,critical:flag})).max(500),
  contracts:z.array(z.object({id,vendorId:id,title,status:z.enum(['brouillon','envoyé','signé']),amount:money,note:text})).max(500),
  logistics:notes,music:notes,messages:notes,souvenirs:notes,
  timeline:z.array(z.object({id,time,title,track:z.enum(['ceremonie','prestataires','logistique','alertes']),owner:text})).max(500),
  creations:z.array(z.object({id,kind:title,title,body:text,palette:text,status:z.enum(['proposé','retenu']),source:z.enum(['déterministe','génératif'])})).max(500),
  journal:z.array(z.object({id,at:text,reason:text,summary:text})).max(500),calcLog:z.array(z.object({id,at:text,step:title,detail:text})).max(1000),
  lastEffect:z.object({summary:text,deltas:z.array(z.object({label:title,before:text,after:text})).max(80)}).nullable()
});
const library=z.object({version:z.literal(2),activeId:id,consent:flag,weddings:z.array(row).min(1).max(30)});
type Legacy=z.infer<typeof row>;
const unique=(a:{id:string}[])=>new Set(a.map(x=>x.id)).size===a.length;
const minute=(s:string)=>Number(s.slice(0,2))*60+Number(s.slice(3));
export function parseLibrary(raw:string){
  if(raw.length>8000000)throw Error('Archive trop volumineuse.');
  let data:unknown;
  try{data=JSON.parse(raw)}catch{throw Error('JSON illisible. Vérifiez la sauvegarde.')}
  const check=library.safeParse(data);
  if(!check.success)throw Error('Format aime-mariage-v2 invalide : '+check.error.issues[0].path.join('.')+'.');
  const {weddings,activeId}=check.data;
  if(!unique(weddings)||!weddings.some(t=>t.id===activeId))throw Error('Doublon ou mariage actif introuvable.');
  let persons=0;
  for(const m of weddings){
    for(const [key,items] of Object.entries(m)){
      // Les deux journaux v2 réutilisent leurs numéros après rotation : réindexer à l’import.
      if(Array.isArray(items)&&!['journal','calcLog'].includes(key)&&!unique(items))throw Error('Identifiant répété dans '+key+'.');
    }
    if(m.parties.some(g=>g.tableId&&!m.tables.some(t=>g.tableId===t.id))||m.contracts.some(c=>!m.vendors.some(v=>v.id===c.vendorId)))throw Error('Table ou prestataire référencé introuvable.');
    const total=m.parties.reduce((s,g)=>s+g.count,0);persons+=total;
    if(total>10000||persons>20000)throw Error('Trop de personnes à convertir en une fois.');
  }
  return {version:2,activeId,consent:false,weddings} as const;
}
function convert(m:Legacy){
  const project=adapt(createProjectFromBrief({coupleNames:m.title,dateLabel:m.dateLabel,venue:m.place,guestCount:m.guestsTarget,budgetCap:m.budgetEnvelope}));
  project.id='v2-'+m.id;project.importV2=m.id;project.isDemo=m.id===provenance;
  project.name=project.isDemo?m.title+' · Provence (Démo)':m.title;
  project.capsule={...emptyProfile('mariage'),objectives:m.vision};
  project.preferences='';project.missingFields=[];
  const s=project.snapshot;
  for(const key of AGENT_ORDER){
    const a=s.agents[key];a.memory=[];a.activity=[];
    a.missions=m.tasks.filter(t=>domains[t.domain]===key).map(t=>({id:'v2-'+t.id,title:t.title,owner:t.owner,due:t.due,category:t.category,progress:t.done?100:0,status:t.done?'done':'todo'}));
  }
  const doc=(id:string,title:string,body:string,skill:AgentId)=>project.docs.push({id:'v2-'+id,title,body,skill});
  const guests:Guest[]=[];
  const seats=new Map(m.tables.map(t=>[t.id,t.seats]));
  for(const g of m.parties){
    const fits=!!g.tableId&&(seats.get(g.tableId)??0)>=g.confirmed;
    if(fits)seats.set(g.tableId,seats.get(g.tableId)!-g.confirmed);
    doc('g-'+g.id,g.name,`Groupe v2 de ${g.count} personnes. Régimes du groupe : ${g.dietary||'à vérifier'}. Table souhaitée : ${m.tables.find(t=>t.id===g.tableId)?.name||'non précisée'}.${!fits&&g.tableId?' Groupe à replacer : capacité insuffisante.':''}`,'invites');
    for(let i=0;i<g.count;i++){
      const rsvp=i<g.confirmed?'confirmed':i<g.confirmed+g.declined?'declined':'pending';
      guests.push({id:`v2-${g.id}-${i}`,name:`${g.name} · place ${i+1}`,group:'Groupe importé',rsvp,dietary:'',tableId:fits&&rsvp==='confirmed'?g.tableId:null});
    }
  }
  const sequence=[...m.timeline].sort((a,b)=>minute(a.time)-minute(b.time));
  const ceremony=sequence.find(x=>x.track==='ceremonie'&&x.time===m.ceremonyStart)??sequence.find(x=>x.track==='ceremonie');
  const beatKey=(key:string)=>'v2-'+key;
  const tracks={ceremonie:'planning',logistique:'logistique',prestataires:'prestataires',alertes:'securite'} as const;
  // Un forfait n’a pas de tarif unitaire, même avant la première sérialisation JSON.
  const budget=m.expenses.map(e=>{
    const labels=normalize(e.name),matches=m.vendors.filter(v=>normalize(v.role).some(term=>labels.includes(term)));
    const vendor=matches.length===1?matches[0].name:'Non attribué';
    return {id:'v2-'+e.id,category:e.name,vendor,planned:e.planned,actual:e.committed,paid:e.paid,note:e.note,flexible:e.flexible,
      ...(e.scalesWithGuests?{forecastUnit:e.unit??(m.guestsTarget?e.planned/m.guestsTarget:0)}:{})};
  });
  const wedding:WeddingDataState={
    profile:{coupleNames:m.title,dateLabel:m.dateLabel.replace(/^(samedi|dimanche) /i,''),dateISO:m.dateISO,venue:m.place,budgetCap:m.budgetEnvelope,cagnotteTarget:m.potGoal,expectedGuests:m.guestsTarget,cateringPerGuest:forecastMealRate(budget)??0,capacity:m.venueCapacity,tableSize:m.tableSize,accessible:m.accessibility,outdoor:m.outdoor,rain:m.weatherRisk==='pluie',...(ceremony?{ceremonyId:beatKey(ceremony.id)}:{}),curfew:m.curfew},
    guests,tables:m.tables.map((t,i)=>({id:t.id,name:t.name,capacity:t.seats,angleDeg:i*360/m.tables.length})),
    contributions:m.potCollected?[{id:'collecte-v2',contributor:'Collecte déclarée · v2',amount:m.potCollected,purpose:'Cagnotte',dateLabel:'Non datée',status:'confirmed',simulated:project.isDemo}]:[],
    budget,
    vendors:m.vendors.map(v=>({id:v.id,name:v.name,specialty:v.role,amount:v.cost,status:({'confirmé':'confirmed',option:'pending',manquant:'missing',indisponible:'unavailable'} as const)[v.status],delayMinutes:0,contact:'',hours:v.from+' – '+v.until,critical:v.critical})),
    contracts:m.contracts.map(c=>{const vendorName=m.vendors.find(v=>v.id===c.vendorId)!.name;
      doc('contrat-'+c.id,c.title,`${vendorName} · ${c.status} · ${c.amount} € déclarés. ${c.note}`,'contrats');
      const lines=budget.filter(l=>l.vendor===vendorName);
      const matched=lines.length===1&&lines[0].actual===c.amount&&m.contracts.filter(t=>t.vendorId===c.vendorId).length===1;
      return {id:c.id,title:c.title,vendorName,status:c.status==='signé'?'signed':'pending_signature',dueDate:matched?'Solde estimé · v2':'Montant brut à rapprocher · v2',amountDue:matched?c.amount-lines[0].paid:c.amount};}),
    logistics:[],music:[],memories:[],
    messages:m.messages.map(n=>({id:n.id,subject:n.title,body:n.note,recipient:'À préciser',channel:'email',status:'draft',simulated:project.isDemo})),
    securityChecks:[{id:'plan-b-meteo',label:'Plan B météo',category:'urgence',detail:m.planB,status:'attention'}],
    timeline:sequence.map((e,i)=>{
      const start=minute(e.time),duration=Math.max(1,(sequence[i+1]?minute(sequence[i+1].time):start+15)-start);
      const follows=!!i&&!!ceremony&&start>minute(ceremony.time)&&e.track!=='alertes';
      return {id:beatKey(e.id),title:e.title,ownerAgent:tracks[e.track],zone:'Durée estimée · v2',linkedGuestGroup:e.owner,startMinutes:start,durationMinutes:duration,minDurationMinutes:duration,status:'pending',dependsOnEventIds:follows?[beatKey(sequence[i-1].id)]:[]};
    })
  };
  for(const list of ['music','logistics','souvenirs','messages'] as const)for(const n of m[list])doc(list+'-'+n.id,n.title,n.status+' · '+n.note,domains[n.domain]);
  for(const c of m.creations)doc('creation-'+c.id,c.title,[c.kind,c.source,c.status,c.body,c.palette].join('\n'),'souvenirs');
  if(m.calcLog.length)doc('calculs','Journal des calculs · v2',m.calcLog.map(e=>[e.at,e.step,e.detail].join(' · ')).join('\n'),'souvenirs');
  if(m.lastEffect)doc('effet','Dernier effet · v2',[m.lastEffect.summary,...m.lastEffect.deltas.map(r=>`${r.label} : ${r.before} → ${r.after}`)].join('\n'),'souvenirs');
  doc('source','Reprise du programme · v2',`Cérémonie ${m.ceremonyStart} · limite ${m.curfew}. Météo : ${m.weatherRisk}. Durées et ordre déduits des intervalles, à vérifier. Les places numérotées représentent les réponses de groupe et non des identités.`,'planning');
  const history:EngineEvent[]=m.journal.map((j,i)=>({id:'v2-event-'+i,idempotencyKey:'v2-log-'+i,timestamp:j.at,source:'user',targets:[],phase:'SYNCHRONISER',message:j.reason+' · '+j.summary,simulated:project.isDemo,costEstimateEur:0,status:'ok'}));
  const validations=m.decisions.map(d=>({id:'v2-'+d.id,title:d.title,description:d.context,status:d.status==='Validée'?'approved' as const:'pending' as const,createdAt:d.date,impact:d.category+' · '+d.context,actionType:'notify_guests' as const,agentId:(/traiteur|budget/i.test(d.category)?'budget':'communication') as AgentId,severity:'approval' as const,payload:{options:d.options}}));
  project.snapshot=normalizeSnapshot({...s,wedding,validations,memoryMeta:{},events:history,seenKeys:history.map(e=>e.idempotencyKey),pulses:[]});
  if(JSON.stringify(project).length>7900000)throw Error('Mariage trop volumineux pour être restauré sans perte.');
  return project;
}
function normalize(s:string){return s.toLowerCase().split(/[^a-zà-ÿ]+/).filter(x=>x.length>=4)}
export function migrate(raw:string){
  const source=parseLibrary(raw);
  return {activeId:'v2-'+source.activeId,version:2,consent:false,projects:source.weddings.map(convert)};
}
export function backup(p:Project){
  if(kindOf(p)!=='mariage')throw Error('Ce projet n’est pas un mariage.');
  const raw=JSON.stringify({kind:'aime-mariage-astra',version:3,consent:false,project:forDisk(p)});
  if(new Blob([raw]).size>24000000)throw Error('Copie trop grande : réduisez d’abord les photos.');
  return raw;
}
export async function inspectArchive(raw:string){
  if(raw.length>24000000)throw Error('Archive trop volumineuse.');
  const data=JSON.parse(raw);
  if(data?.version===2)return migrate(raw);
  if(data?.kind&&!(data.kind==='aime-mariage-astra'&&data.version===3))throw Error('Version non prise en charge.');
  const native=data.kind?data.project:data;
  const {copy}=await restore(JSON.stringify(native),'');
  if(kindOf(copy)!=='mariage')throw Error('Utilisez ME pour restaurer un autre univers.');
  copy.restoreKey=String(native.id)+':'+String(native.revision||native.updatedAt);
  delete (copy as {consent?:unknown}).consent;
  if(copy.capsule)copy.capsule.publish=[];
  return {activeId:copy.id,version:3,consent:false,projects:[copy]};
}
export async function provence(){
  const res=await fetch('/mariage/provence.json');
  if(!res.ok)throw Error('Exemple indisponible.');
  const result=migrate(await res.text());
  if(result.projects.length!==1||result.projects[0].importV2!==provenance)throw Error('Exemple non reconnu.');
  return result.projects[0];
}

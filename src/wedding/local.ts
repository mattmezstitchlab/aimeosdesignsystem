import { createStore, values, update, del, get, promisifyRequest } from 'idb-keyval';
import { AGENT_ORDER } from '../agentic/data/demoWedding';
import { createProjectFromBrief, type WeddingProjectRecord } from '../agentic/engine/projectFactory';
import { recomputeAgentMetrics } from '../agentic/engine/orchestrator';
import { computeTableStats,computeEconomicBreakdown } from '../agentic/engine/calculations';
import type { AgentId, EngineSnapshot, WeddingDataState } from '../agentic/engine/types';
import { createInitialLiveState, recomputeScheduleWithConstraints } from '../agentic/engine/temporalEngine';
import { applyMemoryOverride,buildCollectiveMemoryReport } from '../agentic/engine/collectiveMemory';
import { validateFormula,type AimeFormula } from '../agentic/engine/formulaEngine';
import { openAimeArchive } from '../agentic/services/portableArchive';
import type { Commitment, Profile } from '../capsules/model';
import type { Workbook } from '../atelier/production';
import type { Journal } from '../vivant/model';
export interface Doc {
  id: string;
  title: string;
  body: string;
  skill?: string;
}
export type Project = WeddingProjectRecord & {
  docs: Doc[]; locks: AgentId[]; revision: string; capsule?:Profile; links?:Commitment[];
  importV2?:string;
  restoreKey?:string;
  atelier?:Workbook;
  parcours?:Journal;
  // L’heure constatée appartient à cette mémoire. Ce n’est pas le début convenu.
  actualStarts?:Record<string,number>;
  // Références de travail seulement. forDisk rétablit les lignes locales avant tout export ou écriture.
  localRows?:Pick<WeddingDataState,'vendors'|'music'>;
};
export const ident = () => crypto.randomUUID();
// RC1 : la fabrique et Genesis numérotent six propositions e1..e6. Le jumeau
// et Convergence identifient la cérémonie par e4, le dîner par e7 et la soirée par e8.
// Ne convertir que le modèle indicatif reconnu, jamais un événement de l'utilisateur.
export function adapt(p: WeddingProjectRecord): Project {
  let {snapshot}=p;
  const w = snapshot.wedding;
  const legacy = !p.isDemo && w.timeline.some(e=>e.id==='e3'&&e.title==='Cérémonie (proposition)')
    && w.timeline.some(e=>e.id==='e6'&&e.title.startsWith('Soirée')) && !w.timeline.some(e=>e.id==='e7'||e.id==='e8');
  if(legacy){
    const map=new Map(Object.entries({e2:'e3',e3:'e4',e4:'e5',e5:'e7',e6:'e8'}));
    const key=(k:string)=>map.get(k)??k;
    const timeline=w.timeline.map(e=>({...e,id:key(e.id),dependsOnEventIds:e.dependsOnEventIds?.map(key)}));
    snapshot={...snapshot,wedding:{...w,timeline}};
  }
  return {...p,snapshot,docs:[],locks:[],revision:''};
}
// Les clauses du mariage pilote sont codées par identifiant. N’appliquer à un
// projet personnel que les contraintes réellement inscrites sur ses événements.
export function timetable(w: WeddingDataState, pilot:boolean, delay?:{id:string;minutes:number}) {
  const state=createInitialLiveState();
  if(delay)state.eventDelaysMinutes[(pilot?'':'local:')+delay.id]=delay.minutes;
  if(pilot)return recomputeScheduleWithConstraints(w,state);
  const scoped=w.timeline.map(e=>({...e,id:'local:'+e.id,dependsOnEventIds:e.dependsOnEventIds?.map(k=>'local:'+k)}));
  return recomputeScheduleWithConstraints({...w,timeline:scoped},state).map(e=>({...e,id:e.id.slice(6),dependsOnEventIds:e.dependsOnEventIds.map(k=>k.slice(6))}));
}
export function rememberProfile(before:EngineSnapshot,after:EngineSnapshot,note:string){
  if(JSON.stringify(before.wedding.profile)===JSON.stringify(after.wedding.profile))return after;
  let meta=after.memoryMeta;
  const records=buildCollectiveMemoryReport(before).records;
  for(const entry of buildCollectiveMemoryReport(after).records){
    if(!entry.id.startsWith('mem:profile.'))continue;
    const prior=records.find(r=>r.id===entry.id);
    if(!prior||entry.value===prior.value)continue;
    const change=applyMemoryOverride(meta,entry.id,{origin:'user',validationStatus:'validated',note,previousValue:prior.value,newValue:entry.value});
    if(!change.applied)throw Error(change.blockedReason);
    meta=change.meta;
  }
  return {...after,memoryMeta:meta};
}
export const initial = () => adapt(createProjectFromBrief({ coupleNames: 'Mon mariage' }));
let cached:ReturnType<typeof createStore>;
const database = () => cached ??= createStore('aime-living-v1', 'projets');
export async function all() {
  return (await values<Project>(database())).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}
export async function find(id: string) {
  return get<Project>(id, database());
}
function notifyRevision(){
  try{localStorage.setItem('aime.living.revision',ident())}catch{/* L’enregistrement IndexedDB est indépendant. */}
}
// Installation idempotente, dans une seule transaction, y compris si deux onglets
// ouvrent simultanément la démo. Une capsule déjà modifiée n'est jamais réinitialisée.
export async function installDemo(records:Project[]){
  let changed=false;
  const prepared=records.map(p=>({...p,revision:ident(),snapshot:normalize(p.snapshot),updatedAt:new Date().toISOString()}));
  await database()('readwrite',db=>{
    for(const record of prepared){
      const read=db.get(record.id);
      read.onsuccess=()=>{
        if(!read.result){db.add(record,record.id);changed=true;}
        else if(!read.result.capsule&&record.capsule?.kind==='mariage'){
          db.put({...read.result,capsule:record.capsule,revision:ident()},record.id);changed=true;
        }
      };
    }
    return promisifyRequest(db.transaction);
  });
  if(changed)notifyRevision();
  return all();
}
// L'aperçu est sans écriture. Vérifier de nouveau les doublons dans la transaction
// d'ajout, y compris si un autre onglet a importé le fichier depuis l'aperçu.
export async function insertMarriages(records:Project[],activeId:string){
  if(!records.some(p=>p.id===activeId)||records.length>30||records.some(p=>p.revision||p.capsule&&p.capsule.kind!=='mariage'))throw Error('Sélection invalide.');
  const prepared=records.map(p=>({...p,snapshot:normalize(p.snapshot),revision:ident(),updatedAt:new Date().toISOString()}));
  let collision=false;
  await database()('readwrite',db=>{
    const cursor=db.openCursor();
    cursor.onsuccess=()=>{
      const current=cursor.result;
      if(!current){for(const record of prepared)db.add(record,record.id);return;}
      const existing=current.value as Project;
      if(prepared.some(p=>p.id===existing.id||p.restoreKey&&p.restoreKey===existing.restoreKey)){
        collision=true;return;
      }
      current.continue();
    };
    return promisifyRequest(db.transaction);
  });
  if(collision)throw Error('Version déjà présente. Aucun remplacement.');
  notifyRevision();
  return all();
}
export async function store(p: Project) {
  const db = database();
  const next = { ...p, updatedAt: new Date().toISOString(), revision: ident() };
  if(!p.isDemo&&p.capsule?.kind==='personnelle'&&!p.revision){
    // Le contrôle et l’ajout partagent la même transaction, même avec deux onglets.
    let exists=false;
    await db('readwrite',records=>{
      const cursor=records.openCursor();
      cursor.onsuccess=()=>{
        const row=cursor.result;
        if(!row){records.add(next,p.id);return;}
        const value=row.value as Project;
        if(!value.isDemo&&value.capsule?.kind==='personnelle'){exists=true;return;}
        row.continue();
      };
      return promisifyRequest(records.transaction);
    });
    if(exists)throw Error('Votre capsule existe déjà sur cet appareil. Retrouvez-la dans le sélecteur de projets.');
    notifyRevision();
    return get<Project>(p.id,db);
  }
  await update<Project>(
    p.id,
    (old) => {
      if ((old?.revision || '') !== p.revision)
        throw Error('Ce projet a changé dans une autre fenêtre. Rechargez la page.');
      return next;
    },
    db,
  );
  notifyRevision();
  return get<Project>(p.id, db);
}
export async function remove(id: string,revision:string) {
  const saved=await find(id);
  if(!saved||saved.revision!==revision)throw Error('Projet modifié.');
  await del(id, database());
  notifyRevision();
  return all();
}
export function formulaWrites(f:AimeFormula){
  return Array.from(new Set([...f.agents,...f.steps.map(step=>step.agentId)]));
}
export function allowed(p: Project, ids: AgentId[]) {
  return !p.locks.some((id) => ids.includes(id));
}
// Dernier contrôle commun aux formulaires, cycles et formules, juste avant la persistance.
export function protectCommitments(prev:WeddingDataState,next:WeddingDataState){
  const signed=new Set(computeEconomicBreakdown(prev).signedVendors);
  if(prev.contracts.some(c=>c.status==='signed'&&!next.contracts.some(n=>n.id===c.id&&n.status==='signed'&&n.vendorName===c.vendorName&&n.amountDue===c.amountDue)))
    throw Error('Contrat signé : modification interdite.');
  const lines=new Map(next.budget.map(l=>[l.id,l]));
  for(const old of prev.budget){
    const row=lines.get(old.id);
    if(old.paid>0&&(!row||row.actual<old.paid))throw Error('Modification sous le montant déjà réglé. Vérifiez le poste.');
    if(!signed.has(old.vendor))continue;
    if(!row||old.vendor!==row.vendor||(!old.perGuestUnit&&row.actual!==old.actual)||(old.perGuestUnit&&next.profile.cateringPerGuest!==prev.profile.cateringPerGuest))
      throw Error('Un poste sous contrat signé ne peut être modifié.');
  }
  if(prev.profile.budgetCap!==next.profile.budgetCap&&next.profile.budgetCap<computeEconomicBreakdown(next).nonCompressibleTotal)
    throw Error('Le plafond est inférieur aux engagements protégés.');
}
export function normalize(s: EngineSnapshot) {
  const snap = recomputeAgentMetrics(s);
  if (computeTableStats(snap.wedding).some((t) => t.overbooked))
    throw Error('Une table dépasse sa capacité.');
  return snap;
}
function valid(t: unknown): asserts t {
  if (!t) throw Error('Fichier incompatible ou incomplet. Le projet ouvert reste intact.');
}
export async function restore(text: string, password: string) {
  if (text.length > 32000000) throw Error('Archive trop volumineuse.');
  let p = JSON.parse(text);
  if (p?.kind === 'aime-archive') {
    valid(p.iterations === 120000 && p.version === 1);
    p = JSON.parse(await openAimeArchive(text, password));
  }
  const str = (v: unknown) => typeof v === 'string';
  const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v<1e12;
  valid(str(p?.id) && str(p?.name) && p.name.trim() && p.name.length <= 200 && str(p.createdAt));
  valid((p.importV2===undefined||str(p.importV2))&&(p.restoreKey===undefined||str(p.restoreKey)));
  delete p.consent;
  const s = p.snapshot as EngineSnapshot;
  const w = s?.wedding;
  valid(w?.profile && s.agents && typeof p.isDemo==='boolean' && Array.isArray(p.formulas) && Array.isArray(p.missingFields) && p.missingFields.every(str));
  valid(
    str(w.profile.coupleNames) &&
      str(w.profile.dateLabel) &&
      str(w.profile.venue) &&
      num(w.profile.budgetCap) &&
      num(w.profile.cateringPerGuest) &&
      num(w.profile.expectedGuests) &&
      num(w.profile.cagnotteTarget),
  );
  valid([w.profile.tableSize,w.profile.capacity,w.profile.shuttleSeats].every(n=>n===undefined||num(n)&&Number.isInteger(n)&&n<=10000));
  valid([w.profile.accessible,w.profile.outdoor,w.profile.rain].every(x=>x===undefined||typeof x==='boolean'));
  for (const key of [
    'timeline',
    'guests',
    'tables',
    'budget',
    'contributions',
    'contracts',
    'vendors',
    'logistics',
    'music',
    'messages',
    'memories',
    'securityChecks',
  ] as const) {
    const list = w[key];
    valid(
      Array.isArray(list) &&
        list.length <= 10000 &&
        list.every((r) => str(r.id)&&r.id.length>0&&r.id.length<200&&!Object.hasOwn(Object.prototype,r.id)) &&
        new Set(list.map((r) => r.id)).size === list.length,
    );
  }
  valid(
    w.guests.every(
      (g) =>
        str(g.name) && str(g.dietary) &&
        ['confirmed', 'pending', 'declined'].includes(g.rsvp) &&
        (g.tableId === null || g.rsvp==='confirmed'&&w.tables.some((t) => t.id === g.tableId)),
    ),
  );
  valid(w.tables.every((t) => num(t.capacity) && Number.isInteger(t.capacity) && t.capacity>0 && str(t.name)&&Number.isFinite(t.angleDeg)));
  if(p.actualStarts!==undefined){
    valid(p.actualStarts&&typeof p.actualStarts==='object'&&!Array.isArray(p.actualStarts));
    const ids=new Set(w.timeline.map(e=>e.id));
    valid(Object.entries(p.actualStarts).every(([id,v])=>ids.has(id)&&typeof v==='number'&&Number.isInteger(v)&&v>=0&&v<1440));
  }
  valid(
    w.timeline.every(
      (e) =>
        str(e.title) && str(e.zone) && num(e.startMinutes) && e.startMinutes<1440 && num(e.durationMinutes) && e.durationMinutes<=1440 && AGENT_ORDER.includes(e.ownerAgent) &&
        (e.dependsOnEventIds===undefined||Array.isArray(e.dependsOnEventIds)&&e.dependsOnEventIds.every(str)) &&
        (e.linkedVendorIds===undefined||Array.isArray(e.linkedVendorIds)&&e.linkedVendorIds.every(str)) &&
        (e.contractLimitMinutes===undefined||num(e.contractLimitMinutes)),
    ),
  );
  valid(w.budget.every((l) => str(l.category) && str(l.vendor) && num(l.actual) && num(l.planned) && num(l.paid)&&l.paid<=l.actual&&
    (l.note===undefined||str(l.note))&&(l.forecastUnit===undefined||num(l.forecastUnit)&&!l.perGuestUnit)));
  valid(w.memories.filter(m=>m.image!==undefined).length<=4&&w.memories.every(m=>m.image===undefined||str(m.image)&&m.image.length<=900000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(m.image)));
  valid(w.contributions.every((c) => num(c.amount) && str(c.contributor)&&str(c.purpose)));
  valid(w.messages.every(m=>str(m.body)&&str(m.subject)&&str(m.recipient))&&w.music.every(c=>str(c.title)&&str(c.moment)&&num(c.durationMinutes)&&num(c.startMinutes)&&num(c.energy)&&str(c.performer)));
  valid(w.logistics.every(l=>str(l.label)&&str(l.from)&&str(l.to)&&num(l.timeMinutes))&&w.memories.every(m=>str(m.title)&&str(m.author))&&w.securityChecks.every(c=>str(c.label)&&str(c.detail)));
  valid(!w.preferences||Array.isArray(w.preferences)&&w.preferences.every(v=>str(v.label)&&str(v.id)));
  valid(
    w.contracts.every((c) => str(c.vendorName) && str(c.title) && str(c.dueDate) && num(c.amountDue)) &&
      w.vendors.every((v) => str(v.name) && str(v.specialty) && num(v.amount) &&num(v.delayMinutes)&&['confirmed','delayed','pending','unavailable','missing'].includes(v.status)&&(!v.hours||str(v.hours))),
  );
  valid(
    Array.isArray(s.validations) &&
      s.validations.every((v) => AGENT_ORDER.includes(v.agentId) && str(v.title) && str(v.impact)&&str(v.description)&&str(v.id)&&str(v.createdAt)&&['approved','rejected','pending'].includes(v.status)) &&
      Array.isArray(s.events) && s.events.every(e=>str(e.timestamp)&&str(e.message)&&str(e.id)&&Array.isArray(e.targets)&&e.targets.every(k=>AGENT_ORDER.includes(k))&&
        (e.cycle===undefined||Array.isArray(e.cycle)&&e.cycle.length<=8&&e.cycle.every(t=>str(t.step)&&str(t.detail)))) &&
      Array.isArray(s.seenKeys)&&s.seenKeys.every(str)&&Array.isArray(s.pulses)&&s.pulses.every(p=>AGENT_ORDER.includes(p.from)&&AGENT_ORDER.includes(p.to)),
  );
  if(s.autopilot)valid(Array.isArray(s.autopilot.history)&&s.autopilot.history.every(h=>str(h.summary)&&Array.isArray(h.phases)&&h.phases.every(v=>str(v.note)))&&Array.isArray(s.autopilot.processedKeys)&&Array.isArray(s.autopilot.missions));
  if(s.synapse)valid(Array.isArray(s.synapse.experiences)&&s.synapse.experiences.every(e=>str(e.id)&&str(e.expectedOutcome)&&str(e.initialSituation)&&e.features&&Array.isArray(e.reuseConditions)&&Array.isArray(e.mobilizedAgents))&&Array.isArray(s.synapse.genericMethods));
  if(s.memoryMeta)valid(Object.values(s.memoryMeta).every(meta=>Array.isArray(meta.history)&&meta.history.every(e=>str(e.previousValue)&&str(e.newValue)&&str(e.at))));
  for (const id of AGENT_ORDER) {
    const a = s.agents[id];
    valid(
      a?.id === id &&
        a.index===AGENT_ORDER.indexOf(id)&&str(a.name)&&str(a.shortName)&&str(a.role)&&str(a.color)&&
        Array.isArray(a.missions) && a.missions.every(t=>str(t.id)&&str(t.title)&&(!t.owner||str(t.owner))&&(!t.due||str(t.due))&&
          (t.requires===undefined||Array.isArray(t.requires)&&t.requires.length<=12&&t.requires.every(str))) &&
        Array.isArray(a.permissions) && a.permissions.every(k=>str(k.id)&&str(k.action)&&str(k.reason)) &&
        Array.isArray(a.dependencies)&&a.dependencies.every((d) => AGENT_ORDER.includes(d)),
    );
  }
  const tasks=AGENT_ORDER.flatMap(key=>s.agents[key].missions);
  const known=new Set(tasks.map(t=>t.id));
  valid(known.size===tasks.length);
  // Résolution topologique itérative : références inconnues et cycles rejetés.
  const done=new Set<string>();
  let pending=tasks;
  while(pending.length){
    const left=pending.filter(t=>{
      if(t.requires?.some(k=>!done.has(k)))return true;
      done.add(t.id);return false;
    });
    valid(left.length<pending.length);pending=left;
  }
  for (const f of p.formulas as AimeFormula[])
    valid(
      str(f.name)&&str(f.id)&&str(f.description)&&Array.isArray(f.agents)&&Array.isArray(f.steps)&&f.steps.length<=8&&
      f.agents.every((id: AgentId) => AGENT_ORDER.includes(id)) &&
        Array.isArray(f.history) && f.history.every(h=>str(h.summary)) &&
        validateFormula(f).valid,
    );
  if(p.atelier!==undefined||p.formulas.some((f:AimeFormula)=>f.atelier!==undefined)){
    const {validWorkbook}=await import('../atelier/production');
    const {validRecipe}=await import('../atelier/formules');
    if(p.atelier!==undefined)valid(validWorkbook(p.atelier));
    for(const formula of p.formulas as AimeFormula[]){
      if(formula.atelier===undefined)continue;
      valid(validRecipe(formula));
      // Restaurer la recette privée, pas la permission accordée à une autre mémoire.
      formula.atelier.grants=[];
    }
  }
  if (p.docs)
    valid(Array.isArray(p.docs) && p.docs.every((d: Doc) => str(d.id) && str(d.title) && str(d.body)));
  if(p.parcours!==undefined){
    const {parseJournal,resetRights}=await import('../vivant/model');
    p.parcours=resetRights(parseJournal(p.parcours));
  }
  if (p.locks) valid(Array.isArray(p.locks) && p.locks.every((id: AgentId) => AGENT_ORDER.includes(id)));
  if (p.capsule!==undefined || p.links!==undefined) {
    const {validProfile,validLinks}=await import('../capsules/model');
    if(p.capsule!==undefined)valid(validProfile(p.capsule));
    // Un visuel restauré dans un autre annuaire reste privé jusqu’à un nouvel accord.
    if(p.capsule?.portraitPublic)p.capsule.portraitPublic=false;
    if(p.links!==undefined){
      valid(validLinks(p.links));
      // Rétablir les décisions, jamais les autorisations de lecture d'une autre capsule.
      p.links=p.links.map((link:Commitment)=>({...link,detached:true}));
    }
  }
  const id = ident();
  if (s.synapse)
    s.synapse.experiences = s.synapse.experiences
      .filter((e) => e.projectId === p.id)
      .map((e) => ({ ...e, projectId: id }));
  const imported=adapt(p);
  delete imported.localRows;
  const copy: Project = {
    ...imported,
    id,
    revision: '',
    name: p.capsule?.kind==='personnelle'&&!p.isDemo?p.name:p.name.slice(0, 145) + ' · copie',
    docs: p.docs ?? [],
    locks: p.locks ?? [],
    snapshot: normalize(imported.snapshot),
  };
  delete (copy as Project & { configuration?: unknown }).configuration;
  return { copy, configuration: p.configuration };
}

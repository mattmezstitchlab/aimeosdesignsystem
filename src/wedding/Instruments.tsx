import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowRight, ChevronRight, LockKeyhole, Minus, Plus } from 'lucide-react';
import {
  computeBudgetTotals,
  computeCagnotteTotals,
  computeContractTotals,
  computeEconomicBreakdown,
  computeDetailedSavingsPlan,
  computeGuestStats,
  computeTableStats,
  computeExpectedCatering,
  computeVendorSummary,
  recalculateCateringLine,
} from '../agentic/engine/calculations';
import { computeExplicitAgentMetric } from '../agentic/engine/metrics';
import { EVENT_CONSTRAINTS } from '../agentic/engine/temporalEngine';
import { getCapabilitiesForAgent } from '../agentic/engine/capabilities';
import { evaluateConvergence } from '../agentic/engine/proactiveEngine';
import { formatMinutes } from '../agentic/engine/radial';
import type { AgentId, Guest, TimelineEvent, WeddingDataState } from '../agentic/engine/types';
import { minute } from '../lib/wedding/model';
import { useWorkshop } from './context';
import { food } from './brief/engine';
import {LinkCards,Adjustments} from '../capsules/Network';
import {MusicDirectory} from '../monde/Entry';
import {adjustments,timingConflict} from '../capsules/programme';
import {isPilot,kindOf,linked,sourceId,vendorSource} from '../capsules/model';
import {IdentityRow} from '../capsules/Circles';
import { useSettings, euro, plain } from '../settings';
import { ident } from './local';
import { linksOf, toolName } from './presentation';
function DataForm({
  act,
  submit,
  children,
}: {
  act: (f: FormData) => void | Promise<unknown>;
  submit: string;
  children: ReactNode;
}) {
  const { busy } = useWorkshop();
  return (
    <form
      className="column tight"
      onSubmit={(e) => {
        e.preventDefault();
        const el = e.currentTarget;
        if (!el.checkValidity()) return;
        Promise.resolve(act(new FormData(el))).then((ok) => {
          if (ok === true) el.reset();
        });
      }}
    >
      {children}
      <button disabled={busy} className="btn light">
        {submit} <ArrowRight />
      </button>
    </form>
  );
}
export function Input({
  label,
  name,
  type = 'text',
  value,
  min = 0,
  max = 100000000,
  optional = false,
  step,
}: {
  label: string;
  name: string;
  type?: string;
  value?: string | number;
  min?: number;
  max?: number;
  optional?: boolean;
  step?: number;
}) {
  return (
    <label className="input">
      {label}
      <input
        name={name}
        type={type}
        required={!optional}
        min={type === 'number' ? min : undefined}
        max={type === 'number' ? max : undefined}
        step={type === 'number' ? (step ?? 0.01) : undefined}
        pattern={type === 'text' ? '.*\\S.*' : undefined}
        defaultValue={value}
        maxLength={150}
      />
    </label>
  );
}
function Stats({ data }: { data: Record<string, string | number> }) {
  const entries=Object.entries(data).filter(([,value])=>value!==0);
  if(!entries.length)return null;
  return (
    <div className="stats">
      {entries.map(([name, value]) => (
        <div key={name}>
          <span>{name}</span>
          <strong>{value}</strong>
        </div>
      ))}
    </div>
  );
}
const txt = (f: FormData, k = 'name') => String(f.get(k) || '').trim();
const date = () => new Date().toLocaleDateString('fr-FR');
function SharedCalendar(){
  const {agenda,project,open,item}=useWorkshop();
  const focus=agenda.day.events.find(e=>e.id===item)??agenda.day.events[0];
  const choose=(id='')=>open('jour-j'+(id?'/'+encodeURIComponent(id):''));
  return <>
    <button className="row-btn open-shared-day" onClick={()=>choose(focus?.id)}>
      {kindOf(project)==='mariage'?'Voir sur le cadran Jour J':'Voir sur le cadran de la journée'}<ChevronRight className="ml-auto"/>
    </button>
    {agenda.days.map((day,i)=>{
      const shared=day.events.filter(e=>agenda.incoming.has(e.id));
      if(!shared.length)return null;
      return <div className="column tight shared-slots" key={i}>
        <h3>Créneaux confirmés · {day.date||'Date à préciser'}</h3>
        {shared.map(e=><button className="row-btn" key={e.id} onClick={()=>choose(e.id)}>
          <span>{formatMinutes(e.startMinutes)} · {e.title}<small>{e.durationMinutes} min · Voir sur le cadran</small></span><ChevronRight className="ml-auto"/>
        </button>)}
      </div>;
    })}
  </>;
}
export function Planning({ apply }: { apply: Patch }) {
  const { project:actual, item, selectItem,preview,open,sources } = useWorkshop();
  const project=preview?.project??actual;
  const { notice } = useSettings();
  const w = project.snapshot.wedding;
  const events = w.timeline.slice().sort((a, b) => a.startMinutes - b.startMinutes);
  const ev = events.find((e) => e.id === item) || events[0];
  const locked = (e: TimelineEvent) => e.fixed || (isPilot(project) && EVENT_CONSTRAINTS[e.id]?.fixed);
  const limitFor = (e:TimelineEvent)=>e.contractLimitMinutes ?? (isPilot(project)?EVENT_CONSTRAINTS[e.id]?.contractLimitMinutes:undefined);
  function shift(e: TimelineEvent, d: number) {
    if(preview)return;
    if (locked(e)) {
      notice('Horaire fixe. Dans « Et si… », essayez un retard sans le déplacer.');
      return;
    }
    const start = e.startMinutes + d;
    const limit = limitFor(e);
    if (start < 0 || start >= 1440 || (limit!==undefined && start + e.durationMinutes > limit)) {
      notice('Limite horaire ou contractuelle dépassée.');
      return;
    }
    const timeline = w.timeline.map((x) =>
      x.id === e.id ? { ...x, startMinutes: start, status: 'shifted' as const } : x,
    );
    const reversed=timeline.find(x=>x.dependsOnEventIds?.some(id=>(x.id===e.id||id===e.id)&&timeline.some(parent=>parent.id===id&&parent.startMinutes>x.startMinutes)));
    if(reversed){notice('« '+reversed.title+' » doit suivre le moment dont il dépend. Essayez le décalage dans Jour J.');return;}
    const conflict=timingConflict(w,timeline,isPilot(project));
    if (conflict) {
      notice(conflict.constraintNote || 'Conflit d’horaires.');
      return;
    }
    const edits=adjustments({...project,snapshot:{...project.snapshot,wedding:{...w,timeline}}},sources);
    const review=edits.length?`\nCIRCLE + préparera une révision pour ${edits.map(v=>v.name).join(', ')}. Les créneaux convenus restent inchangés jusqu’à validation.`:'';
    if (confirm(`Déplacer « ${e.title} » à ${formatMinutes(start)} ?${review}`))
      void apply({ timeline }, 'Horaire ajusté localement.');
  }
  return (
    <>
      {ev && (
        <div className="info">
          <b>{ev.title}</b>
          <p>
            {formatMinutes(ev.startMinutes)} · {ev.durationMinutes} min · {ev.zone}
          </p>
          {limitFor(ev)!==undefined&&<small>Fin contractuelle : {formatMinutes(limitFor(ev)!)}{limitFor(ev)!>=1440?' le lendemain':''}</small>}
          {locked(ev) ? (
            <small>Horaire fixe · modification protégée</small>
          ) : (
            <div className="flex gap-2 mt-2">
              <button className="btn mini-btn" aria-label="Avancer de 10 minutes" onClick={() => shift(ev, -10)}>
                <Minus />
                10 min
              </button>
              <button className="btn mini-btn" aria-label="Retarder de 10 minutes" onClick={() => shift(ev, 10)}>
                <Plus />
                10 min
              </button>
            </div>
          )}
          {linked(ev.id)?<button className="tag-btn mt-3" onClick={()=>open('connexion/'+sourceId(ev.id))}>Revoir la connexion</button>:<button className="tag-btn mt-3" onClick={()=>{
            const approved=ev.status!=='confirmed';
            if(approved&&!confirm(`Confirmer « ${ev.title} » à ${formatMinutes(ev.startMinutes)} dans votre calendrier ?`))return;
            void apply({timeline: w.timeline.map(entry=>entry.id===ev.id?{...entry,status:approved?'confirmed':'pending'}:entry)},approved?'Horaire confirmé localement.':'Horaire à revoir.');
          }}>{ev.status==='confirmed'?'Marquer à revoir':'Confirmer cet horaire'}</button>}
        </div>
      )}
      {events.map((e) => (
        <button
          key={e.id}
          className={'row-btn ' + (e.id === ev?.id ? 'chosen' : '')}
          onClick={() => selectItem(e.id)}
          onKeyDown={k=>{if(['ArrowLeft','ArrowRight'].includes(k.key)){k.preventDefault();shift(e,k.key==='ArrowRight'?10:-10)}}}
        >
          {formatMinutes(e.startMinutes)} · {e.title}
          <span className="ml-auto">
            {locked(e) ? <LockKeyhole size={14} /> : e.durationMinutes + ' min'}
          </span>
        </button>
      ))}
      <h3>Ajouter un moment</h3>
      <DataForm
        submit="Ajouter au calendrier"
        act={(f) => {
          const startMinutes=minute(txt(f,'at')),durationMinutes=Number(f.get('duration'));
          const end=txt(f,'end');
          const after=events.find(e=>!linked(e.id)&&e.id===txt(f,'after'));
          if(after&&after.startMinutes+after.durationMinutes>startMinutes){notice('Ce moment doit commencer après la fin de « '+after.title+' ».');return;}
          const contractLimitMinutes=end?minute(end)+(minute(end)<startMinutes?1440:0):undefined;
          if(contractLimitMinutes!==undefined&&startMinutes+durationMinutes>contractLimitMinutes){notice('La durée dépasse la limite contractuelle.');return;}
          return apply(
            {
              timeline: [
                ...w.timeline,
                {
                  id: ident(),
                  title: txt(f),
                  zone: txt(f, 'zone'),
                  startMinutes,durationMinutes,contractLimitMinutes,fixed:f.has('fixed'),
                  dependsOnEventIds:after?[after.id]:undefined,
                  ownerAgent: 'planning',
                  status: 'pending',
                },
              ],
            },
            'Moment ajouté.',
          );
        }}
      >
        <Input name="name" label="Moment" />
        <Input name="zone" label="Lieu" />
        <div className="two">
          <Input name="at" label="Heure" type="time" />
          <Input name="duration" label="Durée (min)" type="number" min={1} max={1440} step={1} />
        </div>
        <details><summary>Contraintes horaires</summary>
          {events.some(e=>!linked(e.id))&&<label className="input">Commence après<select name="after">
            <option value="">Moment indépendant</option>
            {events.filter(e=>!linked(e.id)).map(e=><option key={e.id} value={e.id}>{formatMinutes(e.startMinutes)} · {e.title}</option>)}
          </select></label>}
          <Input name="end" type="time" label="Fin contractuelle au plus tard (facultatif)" optional/>
          <label className="flex gap-2 items-center mt-3"><input type="checkbox" name="fixed"/>Départ à heure fixe</label>
          <small>Une limite antérieure au départ est comprise comme le lendemain.</small>
        </details>
      </DataForm>
    </>
  );
}
type Patch = (patch: Partial<WeddingDataState>, label: string) => Promise<boolean>;
function Savings({w}:{w:WeddingDataState}){
 const [amount,setAmount]=useState('');
 const total=Number(amount);
 const plan=Number.isFinite(total)&&total>0&&total<=100000000?computeDetailedSavingsPlan(w,total):undefined;
 return <details>
  <summary>Étudier des économies</summary>
  <label className="input">Objectif (€)<input type="number" name="goal" value={amount} onChange={e=>setAmount(e.target.value)} min={.01} step={.01} max={100000000}/></label>
  {plan?<div className="column tight" aria-live="polite">
   <Stats data={{Calculable:euro(plan.calculableTotal),'À négocier':euro(plan.hypotheticalTotal),'Manque':euro(plan.unmetTarget)}}/>
   {plan.suggestions.map(row=><p key={row.id}><b>{row.category} · {euro(row.saving)}</b><br/>{row.detail}</p>)}
   {plan.incompressibleLines.map((l,i)=><small key={i}>{l.vendor} · {euro(l.lockedAmount)} protégés. {l.reason}</small>)}
   <small>{plan.honestyNote}</small>
   </div>: amount?<small>Saisissez un objectif positif inférieur ou égal à 100 000 000 €.</small>:<p>Projection sur les lignes du budget, sans modification du projet.</p>}
 </details>
}
function pendingWork(id:AgentId,w:WeddingDataState){
  switch(id){
    case 'invites':return w.guests.filter(g=>g.rsvp==='pending').map(g=>({id:g.id,label:'Réponse à préciser · '+g.name}));
    case 'planning':return w.timeline.filter(e=>e.status!=='confirmed').map(e=>({id:e.id,label:formatMinutes(e.startMinutes)+' · '+e.title}));
    case 'placement':return w.guests.filter(g=>g.rsvp==='confirmed'&&!g.tableId).map(g=>({id:g.id,label:'Placer '+g.name}));
    case 'cagnotte':return w.contributions.filter(c=>c.status==='promised').map(c=>({id:c.id,label:'Promesse à vérifier · '+c.contributor+' · '+euro(c.amount)}));
    case 'prestataires':return w.vendors.filter(v=>v.status!=='confirmed').map(v=>({id:v.id,label:(v.status==='delayed'?'Retard':'À confirmer')+' · '+v.name}));
    case 'contrats':return w.contracts.filter(c=>c.status!=='signed').map(c=>({id:c.id,label:c.title+' · '+c.dueDate}));
    case 'logistique':return w.logistics.filter(l=>l.status!=='ready').map(l=>({id:l.id,label:'Trajet à vérifier · '+l.label}));
    case 'communication':return w.messages.filter(m=>m.status==='draft').map(m=>({id:m.id,label:'Relire · '+m.subject}));
    case 'securite':return w.securityChecks.filter(k=>k.status!=='ok').map(k=>({id:k.id,label:k.label}));
    default:return [];
  }
}
// Le parcours guidé ne change que la ligne visible. Même formulaire, même calcul et même sauvegarde.
export default function Instruments({ id,guided }: { id: AgentId;guided?:{id:string;saved:(key:string)=>void} }) {
  const { project:actual, save, item, selectItem, open, preview, sources,busy } = useWorkshop();
  const project=preview?.project??actual;
  const wedding=kindOf(project)==='mariage';
  const { notice } = useSettings();
  const { snapshot: s } = project;
  const w = s.wedding,
    agent = s.agents[id];
  const [q, query] = useState('');
  const [tab,choose]=useState<'view'|'todo'|'history'>('view');
  const readOnly = project.locks.includes(id);
  const metric = computeExplicitAgentMetric(id, w);
  const related=linksOf(id,project);
  const report=useMemo(()=>evaluateConvergence(s),[s]);
  const priorities=report.priorities.filter(p=>p.agentId===id);
  const alerts=report.predictiveAlerts.filter(a=>a.agentId===id);
  const history=s.events.filter(e=>e.source===id||e.targets?.includes(id));
  const decisions=s.validations.filter(v=>v.agentId===id&&v.status!=='pending');
  const tasks=pendingWork(id,w);
  const missions=wedding?agent.missions:[];
  const total=priorities.length+alerts.length+tasks.length+missions.filter(m=>m.status!=='done').length;
  useEffect(() => {
    if(tab==='view'&&(item==='ajouter'&&(id==='planning'||id==='invites')||item==='saxophoniste'&&id==='prestataires')){
      const field=document.querySelector<HTMLInputElement>('.tool-overview input[name="name"]');
      if(field&&!field.matches(':disabled')){
        field.focus({preventScroll:true});
        field.closest('form')?.scrollIntoView({block:'center'});
      }
      return;
    }
    if (item && tab==='view') document.getElementById('row-' + item)?.scrollIntoView({ block: 'nearest' });
  }, [item,tab,id]);
  const apply: Patch = async (patch, label) => {
    const wedding = { ...w, ...patch };
    const touched: AgentId[] = [id];
    if (patch.guests || patch.profile?.cateringPerGuest !== undefined) {
      const r = recalculateCateringLine(wedding);
      if (r.changed) {
        wedding.budget = r.budget;
        touched.push('budget');
      }
      if (
        id === 'invites' &&
        w.guests.some((g) => g.tableId && wedding.guests.find((a) => a.id === g.id)?.tableId !== g.tableId)
      )
        touched.push('placement');
    }
    const ok=await save({ ...project, snapshot: { ...s, wedding } }, label, touched);
    const key=guided?.id||patch.guests?.[0]?.id||patch.vendors?.[0]?.id;
    if(ok&&key)guided?.saved(key);
    return ok;
  };
  const block = (key: string, title: string, info: string, control?: ReactNode) => (
    <div id={'row-' + key} className={'list-block ' + (key === item ? 'chosen' : '')} key={key}>
      <div>
        <b>{guided?(id==='invites'?'Réponse de l’invité':'Disponibilité'):title}</b>
        <small>{info}</small>
      </div>
      {control}
    </div>
  );
  function content() {
    switch (id) {
      case 'planning':
        return <Planning apply={apply} />;
      case 'invites': {
        const t = computeGuestStats(w);
        return (
          <>
            {!guided&&<Stats data={{ Confirmés: t.confirmed, Attente: t.pending, Absents: t.declined }} />}
            {!guided&&!!t.total&&<small>{euro(computeExpectedCatering(w).expectedActual)} de repas · {t.unseated} personne{t.unseated!==1?'s':''} à placer</small>}
            {!guided?.id&&<DataForm
              submit="Ajouter l’invité"
              act={(f) => {
                const g: Guest = {
                  id: ident(),
                  name: txt(f),
                  group: txt(f, 'group') as Guest['group'],
                  rsvp: txt(f, 'rsvp') as Guest['rsvp'],
                  tableId: null,
                  dietary: txt(f, 'food'),
                };
                return apply({ guests: [g, ...w.guests] }, 'Invité ajouté · budget actualisé.');
              }}
            >
              <Input name="name" label="Nom de l’invité" />
              <div className="two">
                <label className="input">
                  Groupe
                  <select name="group">
                    <option>Amis</option>
                    <option>Témoins</option>
                  </select>
                </label>
                <label className="input">
                  Réponse
                  <select name="rsvp">
                    <option value="pending">En attente</option>
                    <option value="confirmed">Confirmé</option>
                    <option value="declined">Absent</option>
                  </select>
                </label>
              </div>
              <Input name="food" label="Repas ou allergie (facultatif)" optional />
            </DataForm>}
            {!guided&&w.guests.length > 5 && (
              <label className="input">
                Rechercher un invité
                <input value={q} onChange={(e) => query(e.target.value)} />
              </label>
            )}
            {w.guests
              .filter((g) => guided?g.id===guided.id:g.name.toLowerCase().includes(q.toLowerCase()) || g.id === item)
              .map((g) =>
                block(
                  g.id,
                  g.name,
                  [g.dietary, g.tableId ? w.tables.find((t) => t.id === g.tableId)?.name : '']
                    .filter(Boolean)
                    .join(' · '),
                  <select
                    aria-label={'Réponse de ' + g.name}
                    value={g.rsvp}
                    onChange={(e) => {
                      const rsvp = e.target.value as Guest['rsvp'];
                      void apply(
                        {
                          guests: w.guests.map((k) =>
                            k.id === g.id
                              ? { ...k, rsvp, tableId: rsvp === 'confirmed' ? k.tableId : null }
                              : k,
                          ),
                        },
                        'Réponse enregistrée · places et traiteur actualisés.',
                      );
                    }}
                  >
                    <option value="confirmed">Confirmé</option>
                    <option value="pending">En attente</option>
                    <option value="declined">Absent</option>
                  </select>,
                ),
              )}
          </>
        );
      }
      case 'placement': {
        const tables = computeTableStats(w),
          t = computeGuestStats(w);
        return (
          <>
            <Stats
              data={{
                Installés: t.seated,
                'À placer': t.unseated,
                'Places libres': tables.reduce((a, t) => a + t.free, 0),
              }}
            />
            <DataForm
              submit="Ajouter une table"
              act={(f) =>
                apply(
                  {
                    tables: [
                      ...w.tables,
                      {
                        id: ident(),
                        name: txt(f),
                        capacity: Number(f.get('size')),
                        angleDeg: 360 / (w.tables.length + 1),
                      },
                    ],
                  },
                  'Table ajoutée.',
                )
              }
            >
              <div className="two">
                <Input name="name" label="Table" />
                <Input name="size" type="number" min={1} max={100} step={1} label="Places" />
              </div>
            </DataForm>
            {tables.map((t) =>
              block(
                t.id,
                t.name + ` · ${t.occupied}/${t.capacity}`,
                t.occupants.map((g) => g.name).join(', ') || 'Table libre',
              ),
            )}
            <h3>Invités confirmés</h3>
            {!t.confirmed && (
              <button className="row-btn" onClick={() => open('invites')}>
                Ajouter des invités <ChevronRight />
              </button>
            )}
            {w.guests
              .filter((g) => g.rsvp === 'confirmed')
              .map((g) =>
                block(
                  g.id,
                  g.name,
                  g.dietary,
                  <select
                    value={g.tableId || ''}
                    aria-label={'Place de ' + g.name}
                    onChange={(e) =>
                      apply(
                        {
                          guests: w.guests.map((p) =>
                            p.id === g.id ? { ...p, tableId: e.target.value || null } : p,
                          ),
                        },
                        'Placement mis à jour.',
                      )
                    }
                  >
                    <option value="">À placer</option>
                    {tables.map((t) => (
                      <option key={t.id} value={t.id} disabled={!t.free && t.id !== g.tableId}>
                        {t.name}
                      </option>
                    ))}
                  </select>,
                ),
              )}
          </>
        );
      }
      case 'budget': {
        const b = computeBudgetTotals(w),
          k = computeEconomicBreakdown(w),
          c = computeExpectedCatering(w);
        const forecasts=w.budget.filter(l=>food(l)&&l.forecastUnit!==undefined);
        return (
          <>
            <Stats data={{ Plafond: euro(b.cap), Engagé: euro(b.actual), Disponible: euro(b.remaining) }} />
            {s.memoryMeta?.['mem:profile.budgetCap']?.validationStatus==='assumed' && <small>Plafond indicatif de départ · à préciser ci-dessous.</small>}
            <div className="info">
              {forecasts.length?<><b>Traiteur prévu · {euro(forecasts.reduce((v,l)=>v+l.planned,0))}</b>
                <p>{w.profile.expectedGuests} repas prévus. Les réponses ne modifient pas les engagements importés.</p>
                <button className="text-action" onClick={()=>open('tableau/budget/'+encodeURIComponent(forecasts[0].id))}>Voir le tarif prévisionnel <ArrowRight size={14}/></button></>:<><b>Traiteur · {euro(c.expectedActual)}</b><p>
                {c.confirmedCount} confirmés × {euro(c.unitCost)}. Avec les réponses en attente :{' '}
                {euro(c.projectedWithPending)}.
              </p></>}
              <small>
                Prévu : {euro(b.planned)} · Déjà réglé : {euro(b.paid)} · Non compressible :{' '}
                {euro(k.nonCompressibleTotal)}
              </small>
            </div>
            <DataForm
              submit="Valider et recalculer"
              act={(f) => {
                const budgetCap = Number(f.get('cap')),
                  cateringPerGuest = forecasts.length?c.unitCost:Number(f.get('unit'));
                if (budgetCap < k.nonCompressibleTotal) {
                  notice('Plafond inférieur aux engagements non compressibles.');
                  return;
                }
                if (
                  w.budget.some((l) => l.perGuestUnit && k.signedVendors.includes(l.vendor)) &&
                  cateringPerGuest !== c.unitCost
                ) {
                  notice('Contrat signé : tarif protégé.');
                  return;
                }
                return apply(
                  { profile: { ...w.profile, budgetCap, cateringPerGuest } },
                  'Budget recalculé.',
                );
              }}
            >
              <div className="two" key={b.cap + '-' + c.unitCost}>
                <Input name="cap" type="number" min={1} label="Plafond (€)" value={b.cap} />
                {!forecasts.length&&<Input name="unit" type="number" label="Par confirmé (€)" value={c.unitCost} />}
              </div>
            </DataForm>
            <Savings w={w}/>
            <h3>Ajouter une dépense</h3>
            <DataForm
              submit="Inscrire au budget"
              act={(f) => {
                const amount = Number(f.get('sum'));
                return apply(
                  {
                    budget: [
                      {
                        id: ident(),
                        vendor: txt(f, 'vendor'),
                        category: txt(f),
                        planned: amount,
                        actual: amount,
                        paid: 0,
                      },
                      ...w.budget,
                    ],
                  },
                  'Dépense enregistrée. Aucun paiement effectué.',
                );
              }}
            >
              <Input name="name" label="Poste" />
              <div className="two">
                <Input name="vendor" label="Prestataire" />
                <Input name="sum" type="number" min={0.01} label="Montant (€)" />
              </div>
            </DataForm>
            {w.budget.map((l) =>{
              const signed=k.signedVendors.includes(l.vendor);
              return <details key={l.id} id={'row-'+l.id} open={item===l.id||undefined} className={item===l.id?'chosen':''}>
                <summary>{l.category} · {euro(l.actual)} {signed?' · signé':''}</summary>
                <p>{l.vendor} · prévu {euro(l.planned)} · réglé {euro(l.paid)}</p>
                {signed&&<small>Poste protégé par un contrat déclaré signé.</small>}
                {l.perGuestUnit&&<small>L’engagement est calculé sur les réponses confirmées.</small>}
                {linked(l.id)&&<button className="tag-btn mt-2" onClick={()=>open('connexion/'+sourceId(l.id))}>Revoir la collaboration</button>}
                {!linked(l.id)&&(!l.perGuestUnit&&!signed || l.actual>0)&&<DataForm submit="Valider ce poste" act={f=>{
                  const actual=f.has('actual')?Number(f.get('actual')):l.actual,paid=f.has('paid')?Number(f.get('paid')):l.paid;
                  if(paid>actual){notice('Le montant réglé ne peut pas dépasser l’engagement.');return;}
                  if(actual!==l.actual&&!confirm('Enregistrer cet engagement déclaré ? Aucune signature ni réservation.'))return;
                  if(paid!==l.paid&&!confirm('Ce montant a-t-il déjà été réglé hors d’AIME ? Aucun virement ne sera effectué.'))return;
                  return apply({budget:w.budget.map(row=>row.id===l.id?{...row,actual,paid}:row)},'Poste actualisé. Aucun paiement effectué.');
                }}>
                  {!signed&&!l.perGuestUnit&&<Input type="number" name="actual" label="Engagement (€)" min={l.paid} value={l.actual}/>}
                  <Input type="number" name="paid" label="Déjà réglé (€)" min={l.paid} value={l.paid}/>
                </DataForm>}
                {!linked(l.id)&&!signed&&!l.perGuestUnit&&l.paid===0&&<button className="tag-btn mt-2" onClick={()=>{if(confirm('Retirer ce poste sans engagement contractuel ni paiement enregistré ?'))void apply({budget:w.budget.filter(row=>row.id!==l.id)},'Poste retiré.')}}>Retirer ce poste</button>}
              </details>;
            })}
          </>
        );
      }
      case 'cagnotte': {
        const totals = computeCagnotteTotals(w);
        return (
          <>
            <Stats
              data={{
                Objectif: euro(totals.target),
                Confirmé: euro(totals.confirmed),
                Promis: euro(totals.promised),
              }}
            />
            <p className="body-copy">Suivi déclaratif, sans collecte ni transaction.</p>
            <DataForm
              submit="Enregistrer la promesse"
              act={(f) =>
                apply(
                  {
                    contributions: [
                      {
                        id: ident(),
                        contributor: txt(f),
                        amount: Number(f.get('sum')),
                        purpose: txt(f, 'purpose'),
                        dateLabel: date(),
                        status: 'promised',
                      },
                      ...w.contributions,
                    ],
                  },
                  'Promesse ajoutée.',
                )
              }
            >
              <Input name="name" label="Participant" />
              <div className="two">
                <Input name="sum" type="number" min={0.01} label="Montant (€)" />
                <Input name="purpose" label="Destination" />
              </div>
            </DataForm>
            {w.contributions.map((c) =>
              block(
                c.id,
                c.contributor + ' · ' + euro(c.amount),
                c.purpose,
                c.status === 'confirmed' ? (
                  <small>Confirmé</small>
                ) : (
                  <button
                    className="tag-btn"
                    onClick={() => {
                      if (confirm('Déclarer ce versement déjà reçu, hors de l’application ?'))
                        void apply(
                          {
                            contributions: w.contributions.map((v) =>
                              v.id === c.id ? { ...v, status: 'confirmed' } : v,
                            ),
                          },
                          'Réception déclarée.',
                        );
                    }}
                  >
                    Reçu
                  </button>
                ),
              ),
            )}
          </>
        );
      }
      case 'prestataires': {
        const v = computeVendorSummary(w);
        const other=item==='saxophoniste';
        return (
          <>
            {!guided&&<Stats data={{ Total: v.total, Confirmés: v.confirmed, Retards: v.delayed }} />}
            {other&&<small>Autre saxophoniste · simple contact, sans réservation. Le devis peut rester à préciser.</small>}
            {!guided?.id&&<DataForm
              key={other?'saxophoniste':'contact'}
              submit="Ajouter un prestataire"
              act={(f) =>
                apply(
                  {
                    vendors: [
                      {
                        id: ident(),
                        name: txt(f),
                        specialty: txt(f, 'specialty'),
                        status: 'pending',
                        delayMinutes: 0,
                        contact: txt(f, 'contact'),
                        amount: Number(f.get('sum')),
                        ...((other||guided)&&!f.get('sum')?{quotePending:true}:{}),
                      },
                      ...w.vendors,
                    ],
                  },
                  'Contact ajouté, sans réservation.',
                )
              }
            >
              <Input label={guided?'Nom du prestataire':'Nom'} name="name" />
              <Input label={guided?'Contact (facultatif)':'Contact'} name="contact" optional />
              <div className="two">
                <Input name="specialty" label="Prestation" value={other?'Saxophoniste':undefined} />
                <Input name="sum" type="number" label={guided?'Devis (€, facultatif)':'Devis (€)'} optional={other||!!guided} />
              </div>
            </DataForm>}
            {w.vendors.filter(v=>!guided||v.id===guided.id).map((v) => {
              const key=vendorSource(project,v.id);
              const peer=sources.find(s=>s.id===key);
              const entry=block(
                v.id,
                linked(v.id)?v.name:v.name + ' · ' + (v.quotePending===true?'Devis à préciser':euro(v.amount)),
                [v.specialty,guided&&!linked(v.id)?v.quotePending?'Devis à préciser':'Devis : '+euro(v.amount):v.contact,v.hours].filter(Boolean).join(' · '),
                linked(v.id)?<button className="tag-btn" onClick={()=>open('connexion/'+sourceId(v.id))}>Capsule</button>:<select
                  value={v.status}
                  aria-label={'Statut de ' + v.name}
                  onChange={(e) => {
                    const status = e.target.value as typeof v.status;
                    void apply(
                      {
                        vendors: w.vendors.map((x) =>
                          v.id === x.id ? { ...x, status, delayMinutes: status === 'delayed' ? 30 : 0 } : x,
                        ),
                      },
                      'Disponibilité mise à jour.',
                    );
                  }}
                >
                  <option value="pending">En attente</option>
                  <option value="confirmed">Confirmé</option>
                  <option value="delayed">Retard +30 min</option>
                  <option value="missing">À choisir</option>
                  <option value="unavailable">Indisponible</option>
                </select>,
              );
              if(guided)return entry;
              return <IdentityRow key={v.id} source={peer??{id:v.id,name:v.name,kind:'professionnelle',role:v.specialty}}
                label={peer?'Explorer la collaboration':'Ouvrir l’annuaire'} action={()=>open(peer?'connexion/'+encodeURIComponent(peer.id):'connexions')}>{entry}</IdentityRow>;
            })}
          </>
        );
      }
      case 'contrats': {
        const c = computeContractTotals(w);
        return (
          <>
            <Stats data={{ Contrats: c.total, Signés: c.signed, 'À régler': euro(c.amountDue) }} />
            <p className="body-copy">
              Pas de signature intégrée. Un contrat déclaré signé est protégé. Les dépenses se saisissent
              dans Budget. Seules les lignes associées au nom exact du prestataire sont protégées par les calculs budgétaires.
            </p>
            <DataForm
              submit="Référencer le contrat"
              act={(f) =>
                apply(
                  {
                    contracts: [
                      {
                        id: ident(),
                        title: txt(f),
                        vendorName: txt(f, 'vendor'),
                        status: 'pending_signature',
                        amountDue: Number(f.get('sum')),
                        dueDate: txt(f, 'due'),
                      },
                      ...w.contracts,
                    ],
                  },
                  'Contrat référencé.',
                )
              }
            >
              <Input name="name" label="Titre" />
              <Input name="vendor" label="Prestataire (nom exact du budget)" />
              <div className="two">
                <Input name="due" type="date" label="Échéance" />
                <Input name="sum" type="number" label="Solde (€)" />
              </div>
            </DataForm>
            {w.contracts.map((c) =>
              block(
                c.id,
                c.title,
                c.vendorName + ' · ' + c.dueDate + ' · ' + euro(c.amountDue),
                c.status === 'signed' ? (
                  <LockKeyhole size={16} />
                ) : (
                  <button
                    className="tag-btn"
                    onClick={() => {
                      if (confirm('Ce contrat est-il déjà signé en dehors d’AIME ?'))
                        void apply(
                          {
                            contracts: w.contracts.map((d) =>
                              d.id === c.id ? { ...d, status: 'signed' } : d,
                            ),
                          },
                          'Signature externe déclarée.',
                        );
                    }}
                  >
                    Déjà signé
                  </button>
                ),
              ),
            )}
          </>
        );
      }
      case 'logistique':
        return (
          <>
            <div className="info">
              <b>Lieu · {w.profile.venue}</b>
            </div>
            <DataForm
              submit="Ajouter le trajet"
              act={(f) =>
                apply(
                  {
                    logistics: [
                      {
                        id: ident(),
                        label: txt(f),
                        from: txt(f, 'from'),
                        to: txt(f, 'to'),
                        timeMinutes: minute(txt(f, 'at')),
                        status: 'pending',
                        dependency: '',
                      },
                      ...w.logistics,
                    ],
                  },
                  'Trajet ajouté.',
                )
              }
            >
              <div className="two">
                <Input name="name" label="Trajet" />
                <Input name="at" type="time" label="Heure" />
                <Input name="from" label="Départ" />
                <Input name="to" label="Arrivée" />
              </div>
            </DataForm>
            {w.logistics.map((l) =>
              block(
                l.id,
                l.label + ' · ' + formatMinutes(l.timeMinutes),
                l.from + ' → ' + l.to,
                l.status === 'ready' ? (
                  <small>Prêt</small>
                ) : (
                  <button
                    className="tag-btn"
                    onClick={() =>
                      apply(
                        {
                          logistics: w.logistics.map((a) =>
                            a.id === l.id ? { ...a, status: 'ready' } : a,
                          ),
                        },
                        'Trajet marqué prêt.',
                      )
                    }
                  >
                    Valider
                  </button>
                ),
              ),
            )}
          </>
        );
      case 'musique':
        return (
          <>
            <DataForm
              submit="Ajouter à la sélection"
              act={(f) =>
                apply(
                  {
                    music: [
                      ...w.music,
                      {
                        id: ident(),
                        title: txt(f),
                        moment: txt(f, 'moment'),
                        performer: txt(f, 'artist'),
                        startMinutes: minute(txt(f, 'at')),
                        durationMinutes: Number(f.get('duration')),
                        energy: Number(f.get('energy')),
                      },
                    ],
                  },
                  'Titre ajouté.',
                )
              }
            >
              <Input name="name" label="Titre" />
              <div className="two">
                <Input name="artist" label="Artiste" />
                <Input name="moment" label="Moment" />
                <Input name="at" label="Heure" type="time" />
                <Input name="duration" label="Durée (min)" type="number" min={1} max={1440} />
              </div>
              <Input name="energy" label="Énergie (1 à 5)" type="number" min={1} max={5} step={1} />
            </DataForm>
            {w.music.map((c) =>
              block(c.id, c.title, c.performer + ' · ' + c.moment, formatMinutes(c.startMinutes)),
            )}
          </>
        );
      case 'communication':
        return (
          <>
            <p className="body-copy">Brouillons locaux. Aucun message ne part d’AIME.</p>
            <DataForm
              submit="Créer le brouillon"
              act={(f) =>
                apply(
                  {
                    messages: [
                      {
                        id: ident(),
                        recipient: txt(f, 'to'),
                        subject: txt(f),
                        channel: 'email',
                        body: txt(f, 'body'),
                        status: 'draft',
                        simulated: false,
                      },
                      ...w.messages,
                    ],
                  },
                  'Brouillon local créé.',
                )
              }
            >
              <Input name="to" label="Destinataire" />
              <Input name="name" label="Objet" />
              <label className="input">
                Texte
                <textarea name="body" required maxLength={4000} />
              </label>
            </DataForm>
            {w.messages.map((m) =>
              block(
                m.id,
                m.subject,
                m.recipient + ' · ' + m.body,
                m.status === 'draft' ? (
                  <button
                    className="tag-btn"
                    onClick={() =>
                      save(
                        {
                          ...project,
                          snapshot: {
                            ...s,
                            validations: [
                              {
                                id: ident(),
                                agentId: id,
                                title: m.subject,
                                description: m.body,
                                impact: 'Avis local uniquement · aucun envoi.',
                                severity: 'approval',
                                status: 'pending',
                                createdAt: date(),
                                actionType: 'notify_guests',
                                payload: { draft: m.id },
                              },
                              ...s.validations,
                            ],
                            wedding: {
                              ...w,
                              messages: w.messages.map((v) =>
                                v.id === m.id ? { ...v, status: 'awaiting_approval' } : v,
                              ),
                            },
                          },
                        },
                        'Relecture ajoutée aux décisions.',
                        [id],
                      )
                    }
                  >
                    Relire
                  </button>
                ) : (
                  <button className="tag-btn" onClick={() => open('decisions')}>
                    {m.simulated ? 'Exemple' : 'Décisions'}
                  </button>
                ),
              ),
            )}
          </>
        );
      case 'souvenirs':
        return (
          <>
            <small>Gardez un mot ou le lien vers un album. Les photos elles-mêmes ne sont pas enregistrées.</small>
            <DataForm
              submit="Garder le souvenir"
              act={(f) =>
                apply(
                  {
                    memories: [
                      {
                        id: ident(),
                        title: txt(f),
                        type: 'note',
                        author: txt(f, 'author'),
                        dateLabel: date(),
                      },
                      ...w.memories,
                    ],
                  },
                  'Note conservée dans ME.',
                )
              }
            >
              <Input name="author" label="Auteur" />
              <Input name="name" label="Souvenir" />
            </DataForm>
            {w.memories.map((m) => block(m.id, m.title, m.author + ' · ' + m.dateLabel))}
          </>
        );
      case 'securite':
        return (
          <>
            {w.securityChecks.map((k) =>
              block(
                k.id,
                plain(k.label),
                plain(k.detail),
                <span>{k.status === 'blocked' ? 'Bloqué' : k.status === 'ok' ? 'OK' : 'Attention'}</span>,
              ),
            )}
            <button className="btn outline" onClick={() => open('autorisations')}>
              Gérer les autorisations <ArrowRight />
            </button>
            <button className="btn outline" onClick={() => open('sauvegarde')}>
              Sauvegarder et restaurer
            </button>
          </>
        );
    }
  }
  if(guided)return <fieldset disabled={busy||readOnly||!!preview}>{content()}</fieldset>;
  return (
    <div className="column tool-panel">
      <h2>{toolName(id)}</h2>
      <div role="group" aria-label={'Vues · '+toolName(id)} className="segment tool-tabs">
        <button aria-pressed={tab==='view'} onClick={()=>choose('view')}>Aperçu</button>
        <button aria-pressed={tab==='todo'} onClick={()=>choose('todo')}>À faire{total>0&&<i/>}</button>
        <button aria-pressed={tab==='history'} onClick={()=>choose('history')}>Historique</button>
      </div>
      {tab==='todo'&&<div className="column">
        {!total&&<p>Rien à vérifier dans cet outil pour le moment.</p>}
        {!preview&&missions.map(t=><button className="row-btn" key={t.id} onClick={()=>open('tableau/organisation/'+encodeURIComponent(t.id))}><span>{t.title}<small>{[t.status==='done'?'Terminée':'À faire',t.owner,t.due].filter(Boolean).join(' · ')}</small></span><ChevronRight className="ml-auto"/></button>)}
        {priorities.map(p=>{
          const decision=s.validations.find(v=>v.id===p.validationId);
          return <div className="info" key={p.id}>
            <small>{p.simulated?'Simulation · ':''}{decision?'Décision à prendre':p.kind==='deadline'?'Échéance':p.kind==='conflict'?'À vérifier':'À prévoir'}</small>
            <b>{decision?.payload?.draft?p.title:plain(p.title)}</b>
            <p>{decision?.payload?.draft?p.description:plain(p.description)}</p>
            {decision&&<button className="tag-btn" onClick={()=>open('decisions/'+encodeURIComponent(decision.id))}>Relire la décision <ArrowRight size={15}/></button>}
          </div>;
        })}
        {alerts.map(a=><div key={a.id} className="info">
          <small>{a.epistemic==='fact'?'Constat':a.epistemic==='forecast'?'À anticiper':'Hypothèse'}</small>
          <b>{plain(a.title)}</b><p>{plain(a.detail)}</p>
          <div className="chips">{a.relatedAgents.map(k=><button className="tag-btn" key={k} onClick={()=>open(k)}>{toolName(k)}</button>)}</div>
        </div>)}
        {tasks.map(t=><button key={t.id} className="row-btn" onClick={()=>{query('');selectItem(t.id);choose('view')}}>{t.label}<ChevronRight className="ml-auto"/></button>)}
        <button className="btn outline" onClick={()=>choose('view')}>Voir l’aperçu <ArrowRight/></button>
        {wedding&&<button className="text-action" onClick={()=>open('autopilot')}>Assistance automatique <ArrowRight/></button>}
      </div>}
      {tab==='history'&&<div className="column">
        {!history.length&&!decisions.length&&<p>Aucune modification enregistrée dans cet outil.</p>}
        {!!decisions.length&&<h3>Décisions</h3>}
        {decisions.map(v=><button key={v.id} className="row-btn" onClick={()=>open('decisions/'+encodeURIComponent(v.id))}>{v.status==='approved'?'Accord':'Refus'} · {v.title}<ChevronRight className="ml-auto"/></button>)}
        {!!history.length&&<h3>Dernières modifications</h3>}
        {history.map(e=><div key={e.id} className="list-block"><div><p>{e.source==='user'?e.message:plain(e.message)}</p><small>{e.timestamp}{e.simulated?' · Simulation':''}{e.status==='blocked'?' · Bloqué':''}</small></div></div>)}
        <button className="row-btn" onClick={()=>open('memoire')}>Voir le journal de ME <ChevronRight className="ml-auto"/></button>
      </div>}
      <div className="column tool-overview" hidden={tab!=='view'}>
      {id==='planning'&&<SharedCalendar/>}
      {id==='planning'&&<Adjustments/>}
      {id==='prestataires'&&wedding&&<MusicDirectory/>}
      {id==='musique'&&wedding&&<button className="row-btn" onClick={()=>open('prestataires/musique')}>Prestataires · Musique <ChevronRight className="ml-auto"/></button>}
      <LinkCards id={id}/>
      {(id==='communication'?w.messages.length>0:id==='souvenirs'?w.memories.length>0:metric.ratio>0)&&<div className="split metric">
        <span>{id==='communication'?'Messages préparés':plain(metric.label)}</span>
        <strong>{id==='communication'?w.messages.length:id==='souvenirs'?w.memories.length:metric.valueLabel}</strong>
      </div>}
      {readOnly && (
        <button className="row-btn" onClick={() => open('autorisations')}>
          <LockKeyhole />
          Lecture seule · Gérer
        </button>
      )}
      <fieldset disabled={readOnly||!!preview} className="column">
        {content()}
      </fieldset>
      {wedding&&<><details>
        <summary>Calculs et règles</summary>
        <p>
          {id==='communication'?'Tous les messages enregistrés dans ce projet, y compris les brouillons. Aucun envoi.':id==='souvenirs'?'Nombre de souvenirs enregistrés dans ce projet.':plain(metric.formula)+' · '+plain(metric.source)}
        </p>
        {getCapabilitiesForAgent(id).filter(c=>!c.studioOnly).map((c) => (
          <div className="list-block" key={c.id}>
            <div>
              <b>{plain(c.name)}</b>
              <small>
                {plain(c.description)} ·{' '}
                {c.status === 'a_connecter'
                  ? 'Non connecté'
                  : c.status === 'simule'
                    ? 'Simulation'
                    : 'Règle locale'}
              </small>
            </div>
          </div>
        ))}
      </details>
      <h3>Outils liés</h3>
      <div className="chips">
        {(related?.direct.map(d=>d.agentId)??agent.dependencies).map((a) => (
          <button className="tag-btn" key={a} onClick={() => open(a)}>
            {toolName(a)}
          </button>
        ))}
      </div>
      {related&&<details>
        <summary>Pourquoi ces relations ?</summary>
        {related.direct.map(d=><button key={d.domain} className="row-btn" onClick={()=>open(d.agentId)}>{toolName(d.agentId)} · {plain(d.reason)}<ChevronRight size={15}/></button>)}
        {related.indirect.length>0&&<small>Effets indirects : {related.indirect.map(d=>toolName(d.agentId)).join(' · ')}</small>}
        {related.linkedFormulaIds.map(key=><button key={key} className="row-btn" onClick={()=>open('formules/'+encodeURIComponent(key))}>Automatisme · {project.formulas.find(f=>f.id===key)?.name}<ArrowRight size={15}/></button>)}
      </details>}
      </>}
      </div>
    </div>
  );
}

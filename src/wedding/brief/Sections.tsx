import {useState,type FormEvent} from 'react';
import {ArrowRight,ArrowUpRight,Check,ChevronRight,Plus,Undo2} from 'lucide-react';
import {AGENT_ORDER} from '../../agentic/data/demoWedding';
import {wantsMarriageFile} from '../../agentic/engine/axes';
import {gatePage} from '../../monde/data';
import {computeCagnotteTotals,computeEconomicBreakdown} from '../../agentic/engine/calculations';
import {type AgentId,type BudgetLine,type ValidationItem} from '../../agentic/engine/types';
import {linked} from '../../capsules/model';
import {euro,plain,useSettings} from '../../settings';
import {useWorkshop} from '../context';
import {allowed,ident} from '../local';
import {linksOf,toolName} from '../presentation';
import {ToolIcon} from '../Wheel';
import {assess,changeMission,flipTask,food,forecastMealRate,missions,prerequisites,primaryCost,rate,reports,variable} from './engine';
import {composeCreation,deterministicCreation,kinds,type Creation} from './compose';
import {useDraft,useMarriage} from './session';

function Line({l}:{l:BudgetLine}){
  const {project:p,save,busy,active}=useWorkshop();const b=useMarriage()!;
  const w=p.snapshot.wedding,selected=b.row===l.id;
  const signed=computeEconomicBreakdown(w).signedVendors.includes(l.vendor);
  const {input,edited,outdated,reset}=useDraft('budget-'+l.id);
  const {notice}=useSettings();
  const [err,error]=useState('');
  const frozen=linked(l.id)||!active||!allowed(p,['budget']);
  const tools:AgentId[]=food(l)?['invites','placement','prestataires','budget']:Array.from(new Set<AgentId>([primaryCost(l),'prestataires','contrats','budget']));
  async function commit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();error('');
    if(outdated||frozen||busy)return;
    const planned=variable(l)?l.planned:Number(input('planned',l.planned).value);
    const actual=signed||l.perGuestUnit?l.actual:Number(input('actual',l.actual).value);
    const paid=Number(input('paid',l.paid).value);
    if(paid>actual||paid<l.paid){error('Le payé doit rester entre le montant déjà réglé et l’engagement.');return}
    if(paid!==l.paid&&!confirm('Confirmez le règlement déjà effectué hors d’AIME. Aucun paiement ne sera émis.'))return;
    if(actual!==l.actual&&!confirm('Enregistrer l’engagement déclaré, sans signer ni réserver ?'))return;
    const unit=Number(input('unit',l.forecastUnit??0).value);
    const row={...l,planned:l.forecastUnit!==undefined&&!signed?Math.round(unit*w.profile.expectedGuests*100)/100:planned,actual,paid,...(l.forecastUnit!==undefined&&!signed?{forecastUnit:unit}:{})};
    const budget=w.budget.map(a=>a.id===l.id?row:a);
    const forecast=forecastMealRate(budget);
    const profile=forecast===undefined?w.profile:{...w.profile,cateringPerGuest:forecast};
    if(await save({...p,snapshot:{...p.snapshot,wedding:{...w,profile,budget}}},`Poste actualisé · ${l.category}. Aucun paiement.`,['budget'])){reset();notice('Montants enregistrés. Aucun paiement.');}
  }
  return <div className="book-cost" id={'book-'+l.id} data-selected={selected}>
    <button className="cost-summary" aria-expanded={selected} onClick={()=>b.board('budget',selected?'':l.id)}>
      <span><b>{l.category}</b><small>{l.vendor}{signed?' · signé':''}{edited?' · brouillon':''}</small></span>
      <span><small>Prévu</small>{euro(l.planned)}</span><span><small>Engagé</small>{euro(l.actual)}</span><span><small>Payé</small>{euro(l.paid)}</span><ChevronRight/>
    </button>
    {selected&&<div className="cost-detail">
      <div><b>Voir sur le cadran</b><div className="hyp-choices">{tools.map(t=><button className="book-chip" key={t} onClick={()=>b.instrument(t+(t==='budget'?'/'+encodeURIComponent(l.id):''),l.id,l.category)}><ToolIcon id={t}/>{toolName(t)}<ArrowUpRight size={13}/></button>)}</div></div>
      {variable(l)&&<p>{w.profile.expectedGuests} invités prévus × {euro(rate(w,l)??0)} par personne. {l.perGuestUnit?'L’engagement suit les présences confirmées. Tarif modifiable dans l’instrument Budget.':'L’engagement importé reste indépendant des réponses.'}</p>}
      {l.note&&<p>{l.note}</p>}
      {signed&&<p>Engagement signé protégé. Un changement de prévision n’est pas un avenant.</p>}
      {!frozen?<form className="book-form money-fields" onSubmit={commit}>
        {l.forecastUnit!==undefined?<label>Tarif prévisionnel (€)<input type="number" min="0" step="any" required max="1000000" disabled={signed} {...input('unit',l.forecastUnit)}/></label>:<label>Prévu (€)<input type="number" min="0" max="100000000" step="0.01" required disabled={variable(l)} {...input('planned',l.planned)}/></label>}
        <label>Engagé (€)<input type="number" required step="0.01" min={l.paid} max="100000000" disabled={signed||l.perGuestUnit} {...input('actual',l.actual)}/></label>
        <label>Payé (€)<input type="number" required min={l.paid} max="100000000" step="0.01" {...input('paid',l.paid)}/></label>
        <button className="ink-button" disabled={busy||!edited||outdated}>Enregistrer le poste</button>
        {edited&&<button type="button" className="book-text" onClick={()=>{error('');reset()}}>Rétablir</button>}
        {(err||outdated)&&<p role="alert" className="wide">{outdated?'Projet modifié. Rétablissez les valeurs avant de corriger.':err}</p>}
      </form>:<p>Poste en lecture seule ou géré par une collaboration.</p>}
    </div>}
  </div>;
}
export function Budget(){
  const {project:p,canUndo,undo,busy}=useWorkshop(),b=useMarriage()!;
  const w=p.snapshot.wedding,r=assess(p),pot=computeCagnotteTotals(w);
  return <>
    <div className="book-finance">{Object.entries({'Enveloppe':r.cap,'Prévision':r.planned,'Engagé':r.committed,'Payé':r.paid,'Reste à payer':r.remainingPay,'Marge':r.margin}).map(([key,value])=><div key={key}><small>{key}</small><strong>{euro(value)}</strong></div>)}</div>
    <details className="book-how"><summary>Comment lire ces montants ?</summary>
      <p>Enveloppe : plafond du projet. Prévision : somme des postes prévus. Engagé : somme des engagements déclarés, incluant les sommes déjà réglées. Payé : somme des règlements déclarés, acomptes compris une seule fois. Ni les contrats ni les fiches prestataires ne s’ajoutent aux lignes.</p>
      <p>Reste à payer = engagé − payé. Marge prévisionnelle = enveloppe − prévision. Disponible sur les engagements = enveloppe − engagé, soit {euro(r.available)}. La cagnotte ne vient pas automatiquement en déduction.</p>
    </details>
    <div className="book-row"><h2>Les postes</h2><button className="book-chip" onClick={()=>b.instrument('budget','postes','Budget')}>Ouvrir l’instrument Budget <ArrowUpRight/></button></div>
    <div id="book-postes" className="costs"><div className="cost-summary"><span>Poste · Prestataire</span><span>Prévu</span><span>Engagé</span><span>Payé</span></div>
      {w.budget.map(l=><Line l={l} key={l.id}/>)}{!w.budget.length&&<p>Inscrivez un premier poste dans l’instrument Budget.</p>}
    </div>
    <div className="book-row book-part"><button className="book-text" onClick={()=>b.instrument('cagnotte','postes','Budget')}>Cagnotte · {euro(pot.confirmed)} collectés sur {euro(w.profile.cagnotteTarget)} <ArrowUpRight/></button>
      {canUndo&&<button className="book-text" disabled={busy} onClick={undo}><Undo2/>Annuler la dernière modification</button>}
      <button className="book-text" onClick={()=>{b.write('Réduire le budget de 3 000 €');b.tryNow({type:'budget',delta:-3000});window.scrollTo(0,0)}}>Simuler une baisse de 3 000 € <ArrowRight/></button>
    </div>
  </>;
}
function Assignment({task:t}:{task:ReturnType<typeof missions>[number]}){
  const {project:p,save,busy,active}=useWorkshop();
  const {input,reset,outdated,edited}=useDraft('assignment-'+t.id);
  async function commit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    if(outdated||!edited)return;
    const data=new FormData(e.currentTarget);
    const next=changeMission(p,t.domain,{...t,owner:String(data.get('owner')).trim(),due:String(data.get('due')).trim()});
    if(await save(next,'Tâche replanifiée · '+t.title,[t.domain]))reset();
  }
  return <form onSubmit={commit}>
    <input aria-label={'Responsable · '+t.title} maxLength={120} placeholder="Responsable" {...input('owner',t.owner)}/>
    <input aria-label={'Échéance · '+t.title} maxLength={100} placeholder="Échéance" {...input('due',t.due)}/>
    {outdated?<button type="button" className="book-chip" onClick={reset}>Projet modifié · Rétablir</button>:<button aria-label={'Enregistrer · '+t.title} className="book-chip" disabled={!edited||busy||!active||!allowed(p,[t.domain])}><Check size={15}/></button>}
  </form>;
}
export function Organisation(){
  const {project:p,save,busy,active}=useWorkshop();const b=useMarriage()!,{notice}=useSettings();
  const r=assess(p);
  const current=r.tasks.find(t=>t.id===b.row);
  const [filter,choose]=useState<AgentId|''>(current?.domain??(AGENT_ORDER.find(t=>t===b.row)??''));
  const {input,reset,outdated}=useDraft('task');
  const shown=r.tasks.filter(t=>!filter||t.domain===filter);
  async function add(e:FormEvent<HTMLFormElement>){
    e.preventDefault();const data=new FormData(e.currentTarget),name=String(data.get('title')).trim(),id=String(data.get('tool')) as AgentId;
    const requires=String(data.get('req')||'');
    if(outdated||!name||!AGENT_ORDER.includes(id)||requires&&!r.tasks.some(t=>t.id===requires))return notice('Vérifiez la tâche, son domaine et ses prérequis.');
    // Un nouvel identifiant ne peut pointer que vers une tâche déjà créée.
    const next=changeMission(p,id,{id:ident(),title:name,owner:String(data.get('owner')).trim(),due:String(data.get('due')),status:'todo',requires:requires?[requires]:[],progress:0});
    if(await save(next,'Tâche inscrite · '+name,[id])){reset();choose(id)}
  }
  return <>
    <div className="book-tools">{AGENT_ORDER.map(t=><button key={t} aria-pressed={filter===t} onClick={()=>choose(filter===t?'':t)}><ToolIcon id={t}/>{toolName(t)}</button>)}</div>
    <div className="book-row"><h2>{filter?toolName(filter):'Toutes les tâches'} <small>· {shown.filter(t=>t.status==='done').length} / {shown.length}</small></h2><button className="book-chip" onClick={()=>b.instrument(filter||'planning',current?.id||filter||'plan','Organisation')}>Voir sur le cadran <ArrowUpRight/></button></div>
    {filter&&<p className="book-how">Dépendances · {linksOf(filter,p)?.direct.map(t=>toolName(t.agentId)+' : '+t.reason).join(' · ')}. <button className="book-text" onClick={()=>choose('')}>Tout afficher</button></p>}
    <div className="book-missions" id="book-plan">{shown.map(t=>{
      const done=t.status==='done',deps=prerequisites(p,t);
      return <div key={t.id} id={'book-'+t.id} className="book-task" data-selected={t.id===b.row}>
        <button className="task-check" type="button" aria-label={t.title} aria-pressed={done} disabled={busy||!active||!allowed(p,[t.domain])} onClick={()=>{
          try{void save(flipTask(p,t.domain,t),(done?'Tâche rouverte · ':'Tâche terminée · ')+t.title,[t.domain])}catch(e){notice((e as Error).message)}
        }}>{done?<Check/>:null}</button>
        <span><b>{t.title}</b><small>{toolName(t.domain)} · {done?'Terminée':deps.length?'Attend : '+deps.join(', '):'À faire'}</small></span>
        <Assignment task={t}/>
        <button className="book-text" aria-label={'Ouvrir '+toolName(t.domain)+' · '+t.title} onClick={()=>b.instrument(t.domain,t.id,t.title)}><ArrowUpRight/></button>
      </div>;
    })}</div>
    {!shown.length&&<p>Pas de tâche inscrite dans cette sélection.</p>}
    <section id="book-ajouter" className="book-part"><h2>Ajouter une tâche</h2>
      <form className="book-form" onSubmit={add}>
        <label>Tâche<input maxLength={160} required {...input('title')}/></label><label>Domaine<select {...input('tool',filter||'planning')}>{AGENT_ORDER.map(t=><option key={t} value={t}>{toolName(t)}</option>)}</select></label>
        <label>Responsable<input maxLength={120} {...input('owner')}/></label><label>Échéance<input type="date" {...input('due')}/></label>
        <label>Après la tâche<select {...input('req')}><option value="">Aucun prérequis</option>{missions(p).map(t=><option key={t.id} value={t.id}>{t.title}</option>)}</select></label>
        {outdated?<button type="button" className="book-chip" onClick={reset}>Projet modifié · Rétablir</button>:<button className="ink-button" disabled={busy||!active}><Plus/>Ajouter la tâche</button>}
      </form></section>
  </>;
}
export function Decisions(){
  const {project:p,save,busy,active}=useWorkshop(),b=useMarriage()!;
  const s=p.snapshot;const {input,reset,outdated}=useDraft('choice');
  const {notice}=useSettings();
  async function add(e:FormEvent<HTMLFormElement>){
    e.preventDefault();const data=new FormData(e.currentTarget),get=(name:string)=>String(data.get(name)??'').trim();
    if(outdated||!get('title')||!get('options').split(/[;·\n]/).some(x=>x.trim())||!get('impact'))return notice('Renseignez la décision, les options et leurs conséquences.');
    const d:ValidationItem={id:ident(),agentId:get('domain') as AgentId,title:get('title'),description:get('description'),impact:get('impact'),createdAt:new Date().toISOString(),actionType:'notify_guests',severity:'approval',status:'pending',payload:{options:get('options')}};
    if(await save({...p,snapshot:{...s,validations:[d,...s.validations]}},'Décision ouverte · '+d.title,[d.agentId]))reset();
  }
  function decide(d:ValidationItem,choice:string){
    if(!confirm(`Confirmer « ${choice} » dans le journal local ? Aucun envoi, engagement ou paiement.`))return;
    const status=choice==='Refuser'?'rejected':'approved';
    void save({...p,snapshot:{...s,validations:s.validations.map(x=>x.id===d.id?{...x,status,payload:{...x.payload,choice}}:x)}},`Avis · ${d.title} : ${choice}`,[d.agentId]);
  }
  return <>
    <div className="book-row"><p>Un avis reste local. Il ne remplace ni une modification du projet ni une signature.</p><button className="book-chip" onClick={()=>b.instrument('decisions','choix','Décisions')}>Journal du cadran <ArrowUpRight/></button></div>
    <div className="book-pair" id="book-choix">{s.validations.map(d=><article className="book-section" key={d.id} id={'book-'+d.id}>
      <div className="book-row"><small>{toolName(d.agentId)} · {d.status==='pending'?'À trancher':d.status==='approved'?'Validée':'Refusée'}</small><button className="book-text" onClick={()=>b.instrument('decisions/'+encodeURIComponent(d.id),d.id,d.title)}>Voir dans le + <ArrowUpRight/></button></div>
      <h2>{d.title}</h2><p>{d.description}</p><p><b>Conséquences · </b>{d.impact}</p>
      {d.status==='pending'?<div className="hyp-choices">{Array.from(new Set([...(typeof d.payload?.options==='string'&&d.payload.options.trim()?d.payload.options.split(/[;·\n]/).map(s=>s.trim()).filter(Boolean):['Approuver']),'Refuser'])).map(option=><button className="book-chip" key={option} disabled={busy||!active||!allowed(p,[d.agentId])} onClick={()=>decide(d,option)}>{option}</button>)}</div>:<p>{String(d.payload?.choice||'Avis enregistré')} · {/^\d{4}-/.test(d.createdAt)?d.createdAt.slice(0,10):d.createdAt}{!d.payload?.choice&&typeof d.payload?.options==='string'&&<small>Options étudiées · {d.payload.options}</small>}</p>}
    </article>)}</div>
    <section className="book-part"><h2>Nouvelle décision</h2><form className="book-form" onSubmit={add}>
      <label>Décision<input maxLength={140} required {...input('title')}/></label><label>Domaine<select {...input('domain','planning')}>{AGENT_ORDER.map(t=><option key={t} value={t}>{toolName(t)}</option>)}</select></label>
      <label>Contexte<input maxLength={500} {...input('description')}/></label><label>Options, séparées par « ; »<input maxLength={500} required {...input('options')}/></label>
      <label>Conséquences<input maxLength={600} required {...input('impact')}/></label>{outdated?<button type="button" className="book-chip" onClick={reset}>Projet modifié · Rétablir</button>:<button className="ink-button" disabled={busy||!active}>Ajouter la décision</button>}
    </form></section>
    <section className="book-part"><h2>Historique des avis</h2>{s.events.filter(e=>/^(Avis|Décision|Accord|Refus)/.test(e.message)).map(e=><p key={e.id}>{e.timestamp} · {e.message}</p>)}<button className="book-text" onClick={()=>b.instrument('memoire','choix','Décisions')}>Historique complet <ArrowRight/></button></section>
  </>;
}
function CreationArea(){
  const {project:p,save,busy,compose,active}=useWorkshop(),b=useMarriage()!;
  const {kind,brief,proposal}=b;
  const [consent,allow]=useState(false),[summary,review]=useState(''),[pending,wait]=useState(false);
  const change=()=>{allow(false);b.setProposal(undefined)};
  async function generate(assist:boolean){
    if(wantsMarriageFile(brief,true)||assist&&wantsMarriageFile(summary,true)){change();b.instrument(gatePage,'creation','Création');return}
    const approved=assist&&consent;allow(false);wait(true);
    try{
      const local=deterministicCreation(kind,brief,assess(p));
      const result=await composeCreation(local,kind,summary,approved);
      b.setProposal({...result,revision:p.revision});
    }finally{wait(false)}
  }
  async function keep(){
    if(!proposal||p.revision!==proposal.revision)return;
    const q=proposal.proposal;
    const doc={id:ident(),title:q.title,skill:'creation',body:[proposal.source,q.body,q.palette,...q.constraints].join('\n')};
    if(await save({...p,docs:[doc,...p.docs]},'Proposition retenue · '+q.title,['souvenirs'])){b.setProposal(undefined);b.board('memoire','documents')}
  }
  return <section id="book-creation" className="book-part">
    <div className="book-row"><h2>Créer avec l’Atelier</h2><button className="book-text" onClick={()=>b.instrument('atelier','creation','Création')}>Atelier métiers <ArrowUpRight/></button></div>
    <p>La proposition locale reste sur cet appareil. C’est une piste de travail, pas un livrable commandé.</p>
    <div className="book-form"><label>Type de proposition<select value={kind} onChange={e=>{change();b.setKind(e.target.value as Creation)}}>{Object.entries(kinds).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
      <label>Demande de création<input value={brief} maxLength={600} onChange={e=>{change();b.setBrief(e.target.value)}} placeholder="Une réception sur le thème du cinéma italien"/></label>
      <button className="ink-button" disabled={pending} onClick={()=>void generate(false)}>Proposer localement</button>
    </div>
    <details className="book-how"><summary>Rédaction assistée · non connectée</summary>
      <p>Le service distant n’est pas activé. Si un service est relié ultérieurement, seuls la rubrique et le résumé ci-dessous pourront partir. N’y inscrivez aucune donnée privée.</p>
      <div className="book-form"><label>Résumé autorisé (400 caractères)<textarea value={summary} maxLength={400} onChange={e=>{allow(false);review(e.target.value)}}/></label>
        <div><small>Données prévues pour un appel</small><p>{kinds[kind]} · {summary.trim()||'Aucun résumé'}</p></div>
        <label className="book-check"><input type="checkbox" checked={consent} onChange={e=>allow(e.target.checked)}/>J’autorise uniquement cet appel avec ce résumé.</label>
        <button className="book-chip" disabled={pending} onClick={()=>void generate(true)}>Essayer avec ce résumé</button>
      </div>
    </details>
    {proposal&&<article className="book-section" aria-live="polite"><small>{proposal.source} · {proposal.message}</small><h2>{proposal.proposal.title}</h2><p>{proposal.proposal.body}</p><p>{proposal.proposal.palette}</p>{proposal.proposal.constraints.map(line=><p key={line}>{line}</p>)}
      {proposal.revision!==p.revision&&<p role="alert">Refaites la proposition sur la nouvelle révision.</p>}
      <div className="hyp-choices"><button className="ink-button" disabled={busy||!active||proposal.revision!==p.revision||!allowed(p,['souvenirs'])} onClick={()=>void keep()}>Conserver dans ME</button>
        <button className="book-chip" onClick={()=>compose((kind==='paper'?'Créer un faire-part graphique':kind==='menu'?'Calculer les repas et les tables':kind==='music'?'Programme musical':kinds[kind])+' · '+proposal.proposal.body)}>Composer dans l’Atelier <ArrowRight size={15}/></button><button className="book-text" onClick={change}>Écarter</button></div></article>}
  </section>;
}
export function Team(){
  const {project:p}=useWorkshop(),b=useMarriage()!;
  const {notice}=useSettings();
  return <>
    <div className="book-row"><p>Quatre regards sur les mêmes données. Le + coordonne les règles locales des douze domaines.</p><button className="ink-button" onClick={()=>document.getElementById('book-creation')?.scrollIntoView({block:'start'})}>Créer une proposition <ArrowRight/></button></div>
    <div className="book-pair">{reports(p).map((r,i)=><article className="book-section" key={r.name} id={'book-team-'+i}>
      <small>0{i+1} · Analyse locale exécutée</small><h2>{r.name}</h2><strong>{r.finding}</strong><p><b>Preuves · </b>{r.evidence}</p><p><b>À faire · </b>{r.next}</p>
      <div className="hyp-choices">{r.tools.map(t=><button key={t} className="book-chip" onClick={()=>b.instrument(t,'team-'+i,'Équipe · '+r.name)}><ToolIcon id={t}/>{toolName(t)}</button>)}</div>
      <details><summary>Capacités, métiers et permissions</summary>{r.capabilities.map(c=><div key={c.id} className="book-event"><b>{plain(c.name)} · {c.status==='a_connecter'?'À connecter':p.locks.includes(c.agentId)?'Verrouillée':b.sim?.caps.some(v=>v.id===c.id)||c.status==='simule'?'Simulée':'Disponible'}</b><p>{c.inputs.join(', ')} → {c.outputs.join(', ')}</p><small>{c.trades==='tous'?'Tous métiers':c.trades.join(' · ')} · {c.requiresHumanValidation?'Validation humaine':'Lecture du registre, sans lancement'}</small></div>)}
        {r.formulas.map(f=><button key={f.id} className="book-text" onClick={()=>f.enabled?b.instrument(f.atelier?'atelier/'+f.id:'formules','team-'+i,r.name):notice('Formule désactivée.')}>{f.name}<ArrowUpRight/></button>)}
        <button className="book-text" onClick={()=>b.instrument('atelier/registre','team-'+i,r.name)}>Ouvrir le registre <ArrowUpRight/></button>
      </details>
    </article>)}</div>
    <CreationArea/>
  </>;
}

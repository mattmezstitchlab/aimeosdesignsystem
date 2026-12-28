import {useEffect,useRef,useState,type FormEvent} from 'react';
import {ArrowLeft,ArrowRight,ArrowUpRight,Check,Heart,LockKeyhole,Plus} from 'lucide-react';
import {computeExpectedCatering,computeGuestStats,computeVendorSummary} from '../../agentic/engine/calculations';
import {DEMO_PROJECT_ID} from '../../agentic/engine/projectFactory';
import {linked} from '../../capsules/model';
import {Journey} from '../../guide/Frame';
import {PathList} from '../../intention/Path';
import {calendarDate,weddingInfo,type Task,type WeddingStep} from '../../intention/model';
import {euro,go,guide,useSettings} from '../../settings';
import {useWorkshop} from '../context';
import {allowed} from '../local';
import Instruments from '../Instruments';
import {assess} from './engine';
import {useMarriage,useDraft} from './session';
import './steps.css';

// Les étapes lisent le mariage actif. La position n’est pas un taux d’achèvement.
function Couple({form,next}:{form:ReturnType<typeof useDraft>;next:()=>void}){
  const {project:p,save,busy}=useWorkshop();
  const {input,edited,outdated,reset}=form;
  const [error,fail]=useState('');
  const w=p.snapshot.wedding,f=w.profile,info=weddingInfo(p);
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(busy||outdated)return;
    const data=new FormData(e.currentTarget),value=(key:string)=>String(data.get(key)??'').trim();
    const coupleNames=value('couple'),date=value('date'),venue=value('venue');
    if(!coupleNames)return fail('Indiquez les prénoms des mariés.');
    if(!edited)return next();
    const day=calendarDate(date,date);
    if(date!==info.date&&date&&!day.dateLabel)return fail('Cette date n’existe pas. Corrigez-la ou indiquez une période.');
    const profile={...f,coupleNames,venue:venue===info.venue?f.venue:venue,
      ...(date===info.date?{}:{dateLabel:date,dateISO:day.dateISO})};
    const name=coupleNames===f.coupleNames?p.name:coupleNames+(p.isDemo?' (Démo)':'');
    if(await save({...p,name,snapshot:{...p.snapshot,wedding:{...w,profile}}},'Informations des mariés enregistrées.',['planning','logistique','securite'])){
      reset();next();
    }else fail('La fiche n’a pas été enregistrée. Vérifiez la version et les autorisations.');
  }
  return <form id="book-identite" onSubmit={submit} onChange={()=>fail('')}>
    <p>{p.isDemo?'Vérifiez les informations du couple, puis passez aux réponses des invités.':'Commencez par les prénoms. Vous pourrez préciser la date et le lieu plus tard.'}</p>
    <div className="book-form">
      <label className="wide">Prénoms des mariés<input required maxLength={160} placeholder="Vos deux prénoms" {...input('couple',info.names)}/></label>
      <label>Date ou période<input maxLength={120} placeholder="JJ/MM/AAAA ou saison" {...input('date',info.date)}/></label>
      <label>Lieu de réception<input maxLength={240} placeholder="Ville ou domaine" {...input('venue',info.venue)}/></label>
    </div>
    {(outdated||error)&&<p role="alert">{outdated?'Le mariage a changé. Rétablissez la fiche avant de continuer.':error}</p>}
    <div className="vow-actions">
      {edited&&<button type="button" className="book-text" onClick={()=>{reset();fail('')}}>Rétablir</button>}
      <button className="ink-button" disabled={busy||outdated}>{edited?'Enregistrer et continuer':'Suivant : les invités'} <ArrowRight/></button>
    </div>
  </form>;
}

function Contacts({guests,dirty,change}:{guests:boolean;dirty:boolean;change:(value:boolean)=>void}){
  const {project:p,busy}=useWorkshop(),b=useMarriage()!;
  const w=p.snapshot.wedding,tool=guests?'invites':'prestataires';
  const rows=guests?w.guests:w.vendors;
  const [chosen,pick]=useState<string>(),[previous,report]=useState<number>();
  const person=chosen===undefined?rows.find(t=>'rsvp' in t?t.rsvp==='pending':t.status==='pending'&&!linked(t.id))??rows[0]:rows.find(t=>t.id===chosen);
  const stats=computeGuestStats(w),meals=computeExpectedCatering(w),suppliers=computeVendorSummary(w);
  const difference=guests&&previous!==undefined?meals.expectedActual-previous:0;
  function select(id:string,done=false){pick(id);change(false);report(done?meals.expectedActual:undefined)}
  const pending=person&&('rsvp' in person?person.rsvp:person.status)==='pending';
  function instruction(){
    if(!person)return guests?'Indiquez le nom et la réponse de votre invité. En cas de doute, gardez « En attente ».':'Ajoutez un prestataire et sa spécialité. Vous pourrez ensuite noter sa réponse.';
    if(!guests&&linked(person.id))return 'Ce prestataire est relié au mariage. Ouvrez sa capsule pour consulter votre accord.';
    if(pending&&p.isDemo)return guests?`Choisissez « Confirmé » pour ${person.name} et observez le coût des repas.`:`Choisissez « Confirmé » pour simuler l’accord de ${person.name}. Aucune réservation n’est faite.`;
    return guests?'Notez la réponse de chaque invité. Le coût des repas suit les présences confirmées.':'Notez la disponibilité du prestataire. Un devis ne crée ni dépense ni réservation.';
  }
  return <>
    <p>{instruction()}</p>
    {!!rows.length&&<div className="vow-totals" aria-live="polite">{guests?<><b>{stats.confirmed} présence{stats.confirmed>1?'s':''} · {stats.pending} en attente · {stats.declined} absence{stats.declined>1?'s':''}</b><span>Repas estimés : {stats.confirmed} × {euro(meals.unitCost)} = {euro(meals.expectedActual)}</span></>:<><b>{suppliers.confirmed} sur {suppliers.total} confirmé{suppliers.confirmed>1?'s':''}</b><span>{suppliers.pending} en attente · {suppliers.delayed} en retard</span></>}</div>}
    {!!rows.length&&<div className="vow-person">
      {person&&<label className="book-field">{guests?'Invité':'Prestataire'}
        <select value={person.id} disabled={busy} onChange={e=>select(e.target.value)}>
          {rows.map(r=><option key={r.id} value={r.id}>{r.name}{('rsvp' in r?r.rsvp:r.status)==='pending'?' · En attente':''}</option>)}
        </select>
      </label>}
      <button className="book-chip" disabled={busy} onClick={()=>select(person?'':rows[0].id)}>{person?<><Plus/>{guests?'Nouvel invité':'Nouveau prestataire'}</>:<><ArrowLeft/>Annuler l’ajout</>}</button>
    </div>}
    <div className="vow-entry" onChange={()=>{report(undefined);if(!person)change(true)}}>
      <Instruments id={tool} guided={{id:person?.id??'',saved:id=>select(id,true)}}/>
    </div>
    {previous!==undefined&&person&&<p className="vow-saved" role="status"><Check/>Enregistré sur cet appareil{difference!==0&&` · ${difference>0?'+':''}${euro(difference)} de repas`}</p>}
    {dirty&&<p className="vow-unsaved">Validez l’ajout avant de continuer.{!rows.length&&<button className="book-text" onClick={()=>{document.querySelector<HTMLFormElement>('.vow-entry form')?.reset();change(false)}}>Annuler l’ajout</button>}</p>}
    {!dirty&&<button className="book-text vow-more" disabled={busy} onClick={()=>b.instrument(tool,b.row,guests?'Invités':'Prestataires')}>{guests?'Ouvrir la liste complète':'Tous les prestataires et les contacts'} <ArrowUpRight/></button>}
  </>;
}

function Summary(){
  const {project:p}=useWorkshop(),b=useMarriage()!;
  const w=p.snapshot.wedding,info=weddingInfo(p),g=computeGuestStats(w),v=computeVendorSummary(w),c=computeExpectedCatering(w),r=assess(p);
  const estimate=p.snapshot.memoryMeta?.['mem:profile.budgetCap']?.validationStatus==='assumed';
  const unavailable=w.vendors.filter(s=>s.status==='unavailable'||s.status==='missing').length;
  return <>
    <p>{info.date||'Date à préciser'} · {info.venue||'Lieu à préciser'}</p>
    <div className="vow-review">
      <button onClick={()=>b.board('projet','pas-invites')}><span>Invités<small>{g.pending} en attente · {g.declined} absence{g.declined>1?'s':''}</small></span><b>{g.total?`${g.confirmed} / ${g.total} présent${g.confirmed>1?'s':''}`:'Ajouter un invité'}</b><ArrowUpRight/></button>
      <button onClick={()=>b.instrument('placement',b.row,'Bilan')}><span>Tables<small>{g.unseated} à placer</small></span><b>{g.seated} placé{g.seated>1?'s':''}</b><ArrowUpRight/></button>
      <button onClick={()=>b.board('projet','pas-prestataires')}><span>Prestataires<small>{v.pending} en attente · {v.delayed} en retard{unavailable>0&&` · ${unavailable} à remplacer`}</small></span><b>{v.total?`${v.confirmed} / ${v.total} confirmé${v.confirmed>1?'s':''}`:'Ajouter un contact'}</b><ArrowUpRight/></button>
      <button onClick={()=>b.instrument('budget',b.row,'Bilan')}><span>Repas estimés<small>{g.confirmed} × {euro(c.unitCost)}</small></span><b>{euro(c.expectedActual)}</b><ArrowUpRight/></button>
      <button onClick={()=>b.board('budget','bilan-guide')}><span>Budget prévu<small>{estimate?'Estimation':'Enveloppe'} : {euro(r.cap)}</small></span><b>{euro(r.planned)}</b><ArrowUpRight/></button>
    </div>
    <p>{g.unseated?'Ouvrez « Tables » pour placer les invités confirmés. ':''}Vérifiez les horaires dans le programme du jour J.</p>
    <div className="vow-links"><a className="book-text" href={'#/'+guide+'/dossier/audit'}>Tests et limites <ArrowUpRight/></a>
      {p.isDemo&&<a className="book-text" href="#/studio/nouveau/mariage">Créer mon mariage <ArrowRight/></a>}
    </div>
  </>;
}

export default function Steps({tasks,index}:{tasks:WeddingStep[];index:number}){
  const {project:p,busy,preview,active}=useWorkshop(),b=useMarriage()!;
  const {cfg,toggle}=useSettings();
  const [dirty,change]=useState(false);
  const form=useDraft('maries');
  const heading=useRef<HTMLHeadingElement>(null);
  const task=tasks[index],{stage}=task,first=stage==='maries',last=stage==='bilan';
  const frozen=!last&&(!active||preview||!allowed(p,first?['planning','logistique','securite']:[task.tool!]));
  useEffect(()=>{heading.current?.focus({preventScroll:true})},[]);
  function leave(){
    if(busy)return false;
    if(dirty||first&&form.edited){
      if(!confirm('Quitter cette étape sans enregistrer les modifications ?'))return false;
      if(first)form.reset();
    }
    return true;
  }
  function visit(t:Task){if(t!==task&&leave())go(t.to)}
  const steps=tasks.map(t=>({label:t.stage==='bilan'?t.title:'Les '+t.short.toLowerCase(),hint:t.detail,run:()=>visit(t)}));
  return <Journey course="mariage" index={index} steps={steps} leave={leave} actions={
    <button className="use-orient" onClick={()=>{if(leave())b.board('projet','')}}>Tableau de bord <ArrowUpRight/></button>}>
    <div className="use-title">
      <h1 ref={heading} tabIndex={-1} id="pas-titre">{last?'Le bilan':steps[index].label}.</h1>
      <div className="vow-couple">{p.id===DEMO_PROJECT_ID?<img alt="" src="/identites/couple.webp"/>:<Heart/>}
        <span>{p.snapshot.wedding.profile.coupleNames}</span>
        <small><LockKeyhole/>{p.isDemo?'Démo · Données fictives':'Sur cet appareil'}</small>
      </div>
    </div>
    <div className="use-paper start-guidance">
      <i/><i/><i/><i/>
      <PathList path={{tasks,total:tasks.length,completed:index+1,restrictions:[]}} follow={visit} current={index}/>
    </div>
    <section className="vow-body" aria-labelledby="pas-titre">
          {frozen?<div><p>{preview?'Terminez la simulation avant de modifier ce mariage.':!active?'Les outils du mariage sont désactivés.':'Cette étape est en lecture seule.'}</p>
            <button className="book-chip" onClick={()=>preview?b.instrument('connexion/'+preview.link.source,b.row,task.short):!active?toggle(cfg.chain.includes('wedding')?'organize':'wedding'):b.instrument('autorisations',b.row,task.short)}>{preview?'Revoir la simulation':!active?'Activer les outils Mariage':'Gérer les autorisations'}</button>
          </div>:first?<Couple form={form} next={()=>go(tasks[1].to)}/>:last?<Summary/>:<Contacts guests={stage==='invites'} dirty={dirty} change={change}/>}
          {(!first||frozen)&&<div className="vow-actions">
            {!first&&<button className="book-text" disabled={busy} onClick={()=>visit(tasks[index-1])}><ArrowLeft/>{tasks[index-1].short}</button>}
            <button className="ink-button" disabled={dirty||busy} onClick={()=>last?b.instrument('jour-j',b.row,'Bilan'):visit(tasks[index+1])}>{last?'Voir le jour J':tasks[index+1].stage==='bilan'?'Voir le bilan':'Suivant : les '+tasks[index+1].short.toLowerCase()} <ArrowRight/></button>
          </div>}
          <p className="vow-note">{p.isDemo?'Réponses simulées. Vos changements restent dans la démo sur cet appareil.':'Vous saisissez les réponses sur cet appareil.'} Pas d’envoi d’invitations, de réservation ni de paiement en ligne.</p>
    </section>
  </Journey>;
}

// Chargé uniquement avec le portail ET le branchement explicite du service privé.
import {useCallback,useEffect,useRef,useState} from 'react';
import {createClient} from '@supabase/supabase-js';
import {useWorkshop} from '../wedding/context';
import {kindOf} from '../capsules/model';
import {Local,RequestForm,Summary} from './Request';
import {actions,states} from './contract';
import type {Association,Case,Inbox,Order,Submit} from './data';

const url=import.meta.env.VITE_SUPABASE_URL,anon=import.meta.env.VITE_SUPABASE_ANON_KEY;
// Session déjà établie par l'hôte. Son contenu local ne décide JAMAIS des droits.
const auth=url&&anon?createClient(url,anon,{auth:{detectSessionInUrl:false,autoRefreshToken:false}}).auth:null;
const endpoint='/api/point-zero';
const when=(s:string)=>new Date(s).toLocaleString('fr-FR');
async function contact(token:string,body?:object){
  const response=await fetch(endpoint,{method:body?'POST':'GET',credentials:'omit',redirect:'error',cache:'no-store',
    headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(10000)});
  const data=await response.json();
  if(!response.ok)throw Error(data.error||'Service indisponible.');
  return data;
}
function FileView({entry,admin,busy,send,data,available,editable,canAssist}:{entry:Case;admin:boolean;busy:boolean;send:Submit;data:Association;available:boolean;editable:boolean;canAssist:boolean}){
  const r=entry.record!;
  const [reason,type]=useState(''),[edit,show]=useState(false);
  const [assisted,permit]=useState(false);
  const active=!['refused','withdrawn','released'].includes(r.status);
  function action(a:keyof typeof actions){
    const needs=a==='more'||a==='refuse';
    const text=actions[a];
    return <button className="book-chip" key={a} disabled={busy||admin&&!available||needs&&!reason.trim()} onClick={()=>{
      if(!confirm(`${text} · version ${r.version} ?`+(a==='release'?' Après relecture, au seul compte auteur.':'')))return;
      const assist=a==='generate'&&canAssist&&assisted&&r.preview?{consent:true as const,preview:r.preview}:undefined;
      permit(false);void send({action:a,confirm:true,assist,...(needs?{reason:reason.trim()}:{} )});
    }}>{text}</button>;
  }
  return <article className="zero-form">
    <small>{entry.project} · demande {r.id} · version {r.version}</small><h3>{states[r.status]}</h3><small>{when(r.date)} · auteur {r.author}</small>
    {entry.expires&&<small>Conservation jusqu’au {when(entry.expires)}</small>}
    {r.fields&&<Summary fields={r.fields}/>}{r.reason&&<p>Motif : {r.reason}</p>}
    {r.draft&&<div><h3>{r.status==='review'?'Brouillon privé · à relire':'Dossier remis'}</h3><p>{r.draft.summary}</p>
      <h4>Faits déclarés</h4>{r.draft.declared.map(t=><p key={t}>{t}</p>)}
      {r.draft.reports.map(m=><article key={m.specialist}><h4>{m.specialist}</h4><p>Constat : {m.fact}</p><p>Hypothèse : {m.hypothesis}</p><p>Proposition : {m.proposal}</p></article>)}
      <p>Éléments manquants : {r.draft.missing.join(', ')||'Aucun champ vide'}</p>
      {r.draft.assistance&&<p><b>{r.draft.assistance.status}</b> {r.draft.assistance.text}</p>}
    </div>}
    {admin&&['waiting','review','authorized','preparing'].includes(r.status)&&<>
      {r.status==='preparing'&&<p>En cas d’interruption, demandez une nouvelle version au couple. Aucun redémarrage automatique.</p>}
      <label>Motif ou complément demandé<input maxLength={180} value={reason} onChange={e=>type(e.target.value)}/></label>
      <div className="artist-actions">{action('more')}{action('refuse')}</div>
      {r.status==='authorized'&&canAssist&&r.preview&&<div><p>Aperçu autorisé par le couple : {r.preview}</p><label className="zero-check"><input type="checkbox" disabled={busy||!available} checked={assisted} onChange={e=>permit(e.target.checked)}/>Confirmer cet unique appel à l’IA externe lors de la préparation.</label></div>}
      {r.status==='waiting'&&action('authorize')}{r.status==='authorized'&&action('generate')}{r.status==='review'&&!!r.draft&&action('release')}
    </>}
    {!admin&&<>{active&&editable&&(edit?<RequestForm data={data} source={{}} existing={r} canAssist={canAssist} busy={busy} onCancel={()=>show(false)} onSubmit={send}/>:<button className="book-chip" onClick={()=>show(true)}>Modifier · nouvelle autorisation requise</button>)}
      {active&&action('withdraw')}{action('erase')}</>}
    <details><summary>Historique des transitions</summary>{entry.journal.map((e,i)=><p key={i}>{when(e.at)} · {e.who} · v{e.version} · {actions[e.action]}</p>)}</details>
  </article>;
}
export default function Private({data:d}:{data:Association}){
  const {project:p}=useWorkshop();
  const [inbox,read]=useState<Inbox>(),[msg,note]=useState(''),[loading,load]=useState(!!auth),[busy,start]=useState(false);
  const session=useRef(''),pending=useRef(false);
  const refresh=useCallback(async(token:string)=>{
    try{
      if(!token)throw Error();
      const result:Inbox=await contact(token);
      if(typeof result.president!=='boolean'||!Array.isArray(result.projects))throw Error();
      if(session.current===token)read(result);
    }catch{if(session.current===token)read(undefined)}finally{if(session.current===token)load(false)}
  },[]);
  useEffect(()=>{
    const subscriber=auth?.onAuthStateChange((_,s)=>{session.current=s?.access_token||'';note('');read(undefined);load(true);void refresh(session.current)});
    return ()=>{session.current='';subscriber?.data.subscription.unsubscribe()};
  },[refresh]);
  async function send(entry:Case,order:Order){
    if(pending.current||!session.current)return;
    const token=session.current;pending.current=true;start(true);note('');
    try{
      const {project,seq,revision,record:r}=entry;
      const result:Case=await contact(token,{project,seq,revision,...(r?{id:r.id,version:r.version}:{}),...order});
      if(result.project!==project||result.revision!==revision||result.seq!==seq+(order.action==='generate'?2:1))throw Error();
      if(token===session.current)note(result.record?`Enregistrement confirmé · ${result.record.id} · version ${result.record.version}.`:'Demande supprimée.');
    }catch{if(token===session.current)note('Opération non confirmée. Vérifiez vos droits, les champs et la version avant de recommencer.')}
    finally{if(token===session.current)await refresh(token);pending.current=false;start(false)}
  }
  if(loading)return <p role="status">Vérification de la session…</p>;
  if(!inbox)return <><p role="alert">Espace privé inaccessible. Relisez vos demandes après reconnexion avant de réessayer.</p><Local data={d}/></>;
  const current=inbox.projects.find(g=>g.project===p.id&&g.revision===p.revision&&kindOf(p)==='mariage'&&!p.isDemo);
  const {profile,budget}=p.snapshot.wedding;
  const rows=inbox.projects.filter(g=>g.record);
  return <><div className="book-row"><h2>{inbox.president?'Demandes à instruire':'Mes demandes'}</h2><button disabled={busy} className="book-chip" onClick={()=>void refresh(session.current)}>Actualiser</button></div>
    {msg&&<p role="status">{msg}</p>}
    <small>Conservation : {inbox.days} jours à compter du dépôt.</small>
    {!inbox.available&&<p>Présidence absente · les demandes attendent, sans délégation.</p>}
    {!inbox.canAssist&&<small>IA externe non connectée. Seules les règles de préparation internes sont disponibles.</small>}
    {!inbox.president&&current&&!current.record&&<RequestForm data={d} key={current.revision+':'+current.seq} busy={busy} canAssist={inbox.canAssist} onSubmit={o=>send(current,o)} source={{day:profile.dateISO,place:profile.venue,budget:profile.budgetCap,guests:profile.expectedGuests,commitments:Math.round(budget.reduce((sum,b)=>sum+b.actual,0)*100)/100}}/>}
    {!inbox.president&&!current&&<p>Ce projet ou cette révision n’est pas rattaché au compte vérifié. Dépôt bloqué.</p>}
    {rows.map(g=><FileView key={g.project+':'+g.revision+':'+g.seq} entry={g} data={d} busy={busy} canAssist={inbox.canAssist} available={inbox.available} editable={g===current} send={o=>send(g,o)} admin={inbox.president}/>)}
    {!rows.length&&<p>Aucune demande enregistrée.</p>}
  </>;
}

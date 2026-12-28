import {ArrowRight,ArrowLeft,Check,Orbit,RotateCcw,Triangle,SlidersHorizontal,ChevronRight} from 'lucide-react';
import {useWorkshop} from '../context';
import {toolName} from '../presentation';
import {useMarriage,type Book} from './session';
import {planOf,type Hypothesis} from './engine';
import {useSettings} from '../../settings';
import {facets} from '../../atelier/prism';
import type {Lens} from '../../capsules/Strata';

export function Intent({dark=false}:{dark?:boolean}){
  const ctx=useMarriage();
  if(!ctx?.wedding)return null;
  const {intent,write,submit,expand,expanded}=ctx;
  return <form className={'book-intent'+(dark?' night':'')} onSubmit={e=>{e.preventDefault();submit()}}>
    <input aria-label="Intention" value={intent} maxLength={600} onChange={e=>write(e.target.value)} placeholder={dark?'Inviter 20 personnes de plus…':'Ex. Inviter 20 personnes de plus'}/>
    {!dark&&<button type="button" className="hyp-toggle" aria-expanded={expanded} onClick={()=>expand(!expanded)}><SlidersHorizontal size={16}/>Et si…</button>}
    <button type="submit" className={dark?'btn light':'ink-button'}>{ctx.sim&&intent?'Recalculer':'Relier'}<ArrowRight size={16}/></button>
  </form>;
}
export function Hypotheses(){
  const ctx=useMarriage()!;
  const {project}=useWorkshop();const w=project.snapshot.wedding;
  const example=(name:string,h:Hypothesis)=> <button type="button" className="book-chip" aria-pressed={ctx.sim?.h.type===h.type} onClick={()=>{ctx.write(name);ctx.tryNow(h)}}>{name}</button>;
  return <div className="hyp-examples">{example('Inviter 20 personnes de plus',{type:'guests',value:w.profile.expectedGuests+20})}{example('Réduire le budget de 3 000 €',{type:'budget',delta:-3000})}{example('Retard de cérémonie',{type:'delay',minutes:30})}{example('Prestataire absent',{type:'vendor',vendorId:''})}{example('Plan B météo',{type:'weather'})}</div>;
}
function Adjustment({book:b}:{book:Book}){
  const {project:p}=useWorkshop(),w=p.snapshot.wedding;
  const h=b.sim!.h;
  const {adjust:draft,editAdjustment:edit}=b;
  if(h.type==='vendor')return <label>Prestataire indisponible<select value={h.vendorId} onChange={e=>b.tryNow({...h,vendorId:e.target.value})}><option value="">Choisissez une fiche</option>{w.vendors.map(v=><option key={v.id} value={v.id}>{v.specialty} · {v.name}</option>)}</select></label>;
  if(h.type==='weather')return <label>Repli proposé<textarea maxLength={400} value={h.plan??planOf(b.sim!.draft.snapshot.wedding)?.detail??''} onChange={e=>b.tryNow({...h,plan:e.target.value})}/></label>;
  const val=h.type==='guests'?h.value:h.type==='delay'?h.minutes:Math.abs(h.delta);
  return <form className="hyp-edit" onSubmit={e=>{
    e.preventDefault();const n=Number(draft||val);
    b.write(h.type==='guests'?`Passer à ${n} invités`:h.type==='delay'?`Retard de cérémonie de ${n} min`:`${h.delta<0?'Réduire':'Augmenter'} le budget de ${n} €`);
    b.tryNow(h.type==='guests'?{...h,value:n}:h.type==='delay'?{...h,minutes:n}:{...h,delta:Math.sign(h.delta||-1)*n});
  }}>
    <label>{h.type==='guests'?'Nombre d’invités simulé':h.type==='delay'?'Retard en minutes':h.delta>0?'Hausse souhaitée (€)':'Réduction souhaitée (€)'}<input type="number" value={draft??val} required min={1} step={h.type==='budget'?'0.01':1} max={h.type==='guests'?10000:h.type==='delay'?180:1e9} onChange={e=>edit(e.target.value)} onFocus={e=>e.target.select()}/></label>
    <button className="book-chip" type="submit">Ajuster</button>
  </form>;
}
export function Study({dark=false}:{dark?:boolean}){
  const b=useMarriage()!,s=b.sim;
  const {busy,active,preview}=useWorkshop();
  return <div className={'hypothesis'+(dark?' night':'')} aria-label="Simulation du mariage">
    {!s&&<><h2>Et si…</h2><p>Comparez les effets avant de décider. Rien n’est enregistré pendant l’essai.</p><Hypotheses/></>}
    {b.error&&<p role="alert">{b.error}</p>}
    {s&&<>
      <div className="hyp-title"><div><small>Simulation · non appliquée</small><h2 aria-live="polite">{s.label}</h2></div>
        <div className="hyp-choices">{!dark&&<button className="book-chip" onClick={b.dial}><Orbit size={16}/>Voir le cadran</button>}<button className="book-chip" onClick={b.prism}><Triangle size={16}/>Prisme</button>{s.delay&&<button className="book-chip" onClick={b.day}>Voir dans Jour J</button>}</div>
      </div>
      <div className="hyp-compare">
        <table><thead><tr><th>Repère</th><th>Avant</th><th>Après</th></tr></thead><tbody>{s.rows.map((r,i)=><tr key={i} data-diff={r.before!==r.after}><th scope="row">{r.label}</th><td>{r.before}</td><td>{r.after}</td></tr>)}</tbody></table>
        <div className="hyp-notes">
          <Adjustment book={b} key={JSON.stringify(s.h.type==='weather'?'weather':s.h)}/>
          {s.assumptions.map(line=><p key={line}>{line}</p>)}
          {!!s.missing.length&&<details open><summary>Données manquantes</summary>{s.missing.map(m=><p key={m}>{m}</p>)}</details>}
          <details><summary>Autres possibilités</summary>{s.solutions.map(m=><p key={m}>{m}</p>)}</details>
          <details><summary>Outils concernés · {s.affected.length}</summary><div className="hyp-choices">{s.affected.map(t=><button key={t} className="book-chip" onClick={()=>b.instrument(t)}>{toolName(t)}</button>)}</div></details>
        </div>
      </div>
      <p className="hyp-confirm"><b>À confirmer :</b> {s.changes.join(' ')||'Aucune modification.'}</p>
      {b.dirty?<p role="alert">L’intention a changé. Recalculez avant de retenir.</p>:b.stale?<p role="alert">Le projet a changé. <button className="book-chip" onClick={()=>b.tryNow(s.h)}>Recalculer sur cette révision</button></p>:s.blocked.map(t=><p key={t} role="alert">{t}</p>)}
      {b.adjust!==undefined&&<small>Utilisez « Ajuster » pour recalculer avant de retenir.</small>}
      <div className="hyp-choices"><button className={dark?'btn light':'ink-button'} disabled={!!s.blocked.length||busy||!active||!!preview||b.stale||b.adjust!==undefined} onClick={()=>void b.keep()}><Check size={16}/>Retenir</button><button className="book-chip" disabled={busy} onClick={b.discard}>Abandonner</button><button className="book-text" onClick={()=>{b.discard();b.expand(true)}}><RotateCcw size={14}/>Autre hypothèse</button></div>
    </>}
  </div>;
}
export function SimulationLinks(){
  const b=useMarriage();const {panel,open}=useWorkshop();
  const {path}=useSettings();
  if(!b?.wedding||!b.sim||panel==='essais'||panel==='atelier'||path[3]==='et-si')return null;
  return <div className="study-links"><small>{b.stale?'À recalculer':'Simulation'} · {b.sim.label}</small><div><button onClick={()=>open('essais')}>Comparer <ChevronRight size={14}/></button><button onClick={b.prism}><Triangle size={13}/>Voir au Prisme</button></div></div>;
}
export function MarriagePrism({lens:l}:{lens:Lens}){
  const b=useMarriage()!,s=b.sim!, {open,project}=useWorkshop();
  const factors=l.study?.layers.filter(t=>t.at<=l.depth)??[];
  return <section className="column prism-panel">
    <button className="text-action" onClick={()=>open('essais')}><ArrowLeft size={16}/>Retour à la simulation</button>
    <h2>Prisme · {l.depth} / 4</h2><b>{s.label}</b><small>Simulation {b.stale?'à recalculer':'· aucun engagement'}</small>
    <div className="prism-steps">{facets.map((f,i)=><button key={f} aria-current={i+1===l.depth?'step':undefined} data-ready={i<l.depth} onClick={()=>l.showPrism(i+1)}>{f}</button>)}</div>
    <div className="prism-list">{factors.map(f=><button key={f.key} aria-pressed={l.selected.key===f.key} onClick={()=>l.focusLayer(f.key)}>{l.rows.find(t=>t.key===f.key)?.label}</button>)}</div>
    <p>{factors.find(f=>f.key===l.selected.key)?.reason}</p>
    <h3>Sources · {toolName(s.origin)} → CIRCLE +</h3>
    <p>Profil, postes et programme du mariage ouvert. {s.base.guests} invités prévus et {s.base.confirmed} réponses positives.</p>
    {s.rows.filter(r=>r.before!==r.after).map((r,i)=><p key={i}>{r.label} : {r.before} → {r.after}</p>)}
    {l.depth>=2&&<><h3>Capacités associées</h3>{s.caps.map(c=><div className="list-block" key={c.id}><span>{c.name}<small>{c.status==='a_connecter'?'À connecter':project.locks.includes(c.agentId)?'Bloquée':'Simulation · pas d’exécution externe'}</small><small>{c.inputs.join(', ')} → {c.outputs.join(', ')}</small></span></div>)}
      {s.trace.direct.map(t=><button key={t.domain} className="row-btn" onClick={()=>open(t.agentId)}><span>{toolName(t.agentId)}<small>{t.reason}</small></span></button>)}
      {!!s.indirect.length&&<small>Liens indirects possibles, non exécutés : {s.indirect.map(toolName).join(' · ')}.</small>}
      <button className="text-action" onClick={()=>open('atelier/registre')}>Registre et métiers <ArrowRight size={15}/></button></>}
    {l.depth>=3&&<><h3>Hypothèses et limites</h3>{[...s.assumptions,...s.missing].map(t=><p key={t}>{t}</p>)}<small>Lecture locale. Aucun transfert des documents ou préférences ME.</small></>}
    {l.depth>=4&&<><h3>Décision humaine</h3>{[...s.changes,...s.blocked].map(t=><p key={t}>{t}</p>)}<p>Alternative : {s.solutions[1]}</p><button className="btn light" onClick={()=>open('essais')}>Vérifier avant de retenir <ArrowRight/></button></>}
    {l.depth<4&&<button className="btn light" onClick={()=>l.showPrism(l.depth+1)}>Révéler · {facets[l.depth]}</button>}
    <button className="text-action" onClick={b.dial}>Revenir au cadran</button>
  </section>;
}

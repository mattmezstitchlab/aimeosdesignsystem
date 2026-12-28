import {useId,useState} from 'react';
import {ArrowRight,ChevronDown,Plus,RotateCcw} from 'lucide-react';
import {Disc} from '../components/Capsule';
import {getCapabilityById} from '../agentic/engine/capabilities';
import {useWorkshop} from '../wedding/context';
import {gatePage,type Association,type Mission,type Role} from './data';
import {normalizeWords} from '../agentic/engine/axes';

export function Convergence({data,choose}:{data:Association;choose?:(m:Mission)=>void}){
  const id=useId();
  return <div className="zero-circle">
    <svg viewBox="0 0 460 239" role="img" aria-label="Les quatre spécialistes convergent vers CIRCLE +. Le point zéro reste humain.">
      <defs><linearGradient id={id} x2="1" y2="1"><stop stopColor="#93e8fc"/><stop offset="1" stopColor="#c3abfc"/></linearGradient></defs>
      <g fill="none" stroke={`url(#${id})`}>
        <circle cx="230" cy="119" r="114" opacity=".32" strokeDasharray="1 4" strokeWidth="5"/><circle cx="230" cy="119" r="92" opacity=".3"/>
        {data.missions.filter(m=>!m.extra).map((m,i)=><g key={m.id} transform={'translate(230 119) scale('+(i%2?1:-1)+','+(i>1?1:-1)+')'}>
          <path d="M150 75 C103 75 95 53 58 32" opacity=".85" strokeWidth="1.5"/><path d="M62 40 56 31 68 31"/>
          <circle cx="153" cy="75" r="15" fill="#13283d" strokeWidth="1.6"/><circle cx="153" cy="75" r="5.5" fill={`url(#${id})`}/>
        </g>)}
      </g>
      <g transform="translate(230 119) scale(.36) translate(-588 -380)"><Disc/></g>
    </svg>
    {data.missions.filter(m=>!m.extra).map(m=>choose?<button key={m.id} type="button" onClick={()=>choose(m)}>{m.name}</button>:<span key={m.id}>{m.name}</span>)}
  </div>;
}
function MissionCard({mission:m}:{mission:Mission}){
  const c=getCapabilityById(m.cap);
  return <article className="mission-card" id={'mission-'+m.id} tabIndex={-1}>
    <small>Assistance · à connecter</small><h3>{m.name}</h3>
    <dl><dt>Responsable humain</dt><dd>{m.owner}</dd><dt>Sources autorisées</dt><dd>{m.source}</dd>
    <dt>Résultat attendu</dt><dd>{m.result}</dd><dt>Incertitudes</dt><dd>{m.doubt}</dd><dt>Validation attendue</dt><dd>{m.approval}</dd></dl>
    <small>Registre · {c?.name||'Capacité à définir'} · {c?.status==='operationnel'?'disponible dans son outil':c?.status==='simule'?'simulée':'à connecter'}</small>
  </article>;
}
export function Organisation({data:d}:{data:Association}){
  const {open}=useWorkshop();
  const [tab,change]=useState<'roles'|'missions'>('roles');
  const [extras,add]=useState<string[]>([]),[omitted,omit]=useState<string[]>([]);
  const [proposed,propose]=useState<Role[]>([]),[error,warn]=useState('');
  const roles=[...d.roles,...proposed];
  const toggle=(list:string[],id:string)=>list.includes(id)?list.filter(i=>i!==id):[...list,id];
  const groups=[...new Set(roles.map(r=>r.group))];
  function select(m:Mission){
    change('missions');requestAnimationFrame(()=>{const el=document.getElementById('mission-'+m.id);el?.focus({preventScroll:true});el?.scrollIntoView({block:'center'})});
  }
  return <>
    <section className="association-intro">
      <div><div className="monde-kicker">L’association</div><h1 tabIndex={-1}>{d.name}</h1>
        <p>Président et coordinateur humain, point zéro :</p><strong>{d.founder}</strong>
        <div><button className="book-text" onClick={()=>open('parcours/fondateur/association')}>Parcours du fondateur <ArrowRight/></button></div>
        <p>Identité indiquée par le fondateur, à rattacher à son compte vérifié. Un nom ou une adresse e-mail ne confère aucun droit.</p>
        <button className="book-chip" onClick={()=>open(gatePage)}>Demande de dossier mariage <ArrowRight/></button>
      </div>
      <div className="night-card"><Convergence data={d} choose={select}/><p>Le + coordonne les spécialistes. La présidence reste humaine.</p></div>
    </section>
    <div className="monde-tabs" aria-label="Organisation proposée" role="group">
      <button aria-pressed={tab==='roles'} onClick={()=>change('roles')}>Fonctions humaines</button>
      <button aria-pressed={tab==='missions'} onClick={()=>change('missions')}>Missions assistées</button>
    </div>
    {tab==='roles'?<section className="org-roles">
      <h2>Organisation proposée</h2><p>À rapprocher des statuts avant toute attribution. L’ajout et la désactivation ci-dessous modifient uniquement cette proposition pendant la lecture. Aucun mandat n’est créé.</p>
      <small>Registres internes, votes, adhésions, délégations et comptes : non connectés. Aucun dossier accessible depuis cet organigramme.</small>
      <details className="role-editor"><summary>Proposer une fonction</summary>
        <p>Indiquez une fonction prévue par les statuts, sans nom ni coordonnées. Cette proposition temporaire ne donne aucun droit.</p>
        <form className="proof-editor" onSubmit={e=>{
          e.preventDefault();const form=e.currentTarget,v=new FormData(form);
          const title=String(v.get('role')).trim(),article=String(v.get('article')).trim();
          if(!title||!article||/@|https?:|\d(?:[ .-]?\d){8}/i.test(title+article))return warn('Précisez la fonction et l’article sans coordonnées.');
          if(/presiden/.test(normalizeWords(title))||roles.some(r=>normalizeWords(title)===normalizeWords(r.title)))return warn('Cette fonction est déjà prévue ou réservée à la présidence.');
          propose([...proposed,{title,id:crypto.randomUUID(),group:'Fonctions à examiner',optional:true,work:`Article ${article} à vérifier avant toute attribution. Aucun mandat.`}]);
          warn('');form.reset();
        }}>
          <label>Intitulé de la fonction<input required name="role" maxLength={64} autoComplete="off"/></label>
          <label>Article des statuts<input required name="article" maxLength={32} autoComplete="off"/></label>
          <button type="submit" className="ink-button"><Plus/>Ajouter à la proposition</button>
          {error&&<p role="alert">{error}</p>}
        </form>
        <small role="status">{proposed.length>0&&`Dernier ajout : ${proposed.at(-1)?.title} · à pourvoir, sans mandat.`}</small>
      </details>
      {groups.map(group=><div key={group} className="org-group"><h3>{group}</h3><div>{roles.filter(r=>r.group===group).map(r=>{
        const disabled=omitted.includes(r.id);
        return <article key={r.id}><div><strong>{r.title}</strong><small>{r.id==='president'?d.founder+' · identité déclarée':disabled?'Hors proposition':(r.optional?'Si les statuts le prévoient · ':'')+'À pourvoir'}</small><p>{r.work}</p></div>
          {r.id!=='president'&&r.id!=='ag'&&<button className="book-text" aria-label={(disabled?'Ajouter':'Désactiver')+' · '+r.title} onClick={()=>omit(toggle(omitted,r.id))}>{disabled?<><Plus/>Ajouter</>:'Désactiver'}</button>}</article>;
      })}</div></div>)}
      {(!!omitted.length||!!proposed.length)&&<button className="book-chip" onClick={()=>{omit([]);propose([]);warn('')}}><RotateCcw/>Rétablir la proposition</button>}
    </section>:<section className="org-missions">
      <h2>Les assistants de l’équipe</h2><p>Les missions décrivent le travail envisagé, sans lecture de données internes. Les responsables restent à habiliter selon les statuts. Aucun assistant ne peut incarner le président, voter, recevoir un mandat, signer ou exercer un pouvoir bancaire.</p>
      <details className="mission-picker" open><summary>Compétences sur demande · {extras.length} ajoutée(s)<ChevronDown/></summary>
        <div className="artist-actions">{d.missions.filter(m=>m.extra).map(m=><button className="book-chip" key={m.id} aria-pressed={extras.includes(m.id)} onClick={()=>add(toggle(extras,m.id))}>{extras.includes(m.id)?'Retirer':'Ajouter'} · {m.name}</button>)}</div>
      </details>
      <div className="missions-grid">{d.missions.filter(m=>!m.extra||extras.includes(m.id)).map(m=><MissionCard mission={m} key={m.id}/>)}</div>
      <button className="book-chip" onClick={()=>open('atelier/registre')}>Registre des capacités <ArrowRight/></button>
    </section>}
  </>;
}

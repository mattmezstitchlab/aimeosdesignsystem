import {lazy,Suspense,useRef,useState,type FormEvent} from 'react';
import {ArrowLeft,ArrowRight,LockKeyhole,Pencil,ShieldCheck,Trash2} from 'lucide-react';
import {Loading} from '../components/Common';
import {useWorkshop} from '../wedding/context';
import {portal} from '../edition';
import {Convergence} from './Organisation';
import {validate,worldPage,type Association,type Case,type Fields,type Submit} from './data';
import {assistantPreview,labels,moments,replies,display} from './contract';

const Private=portal&&import.meta.env.VITE_POINT_ZERO==='actif'?lazy(()=>import('./Private')):null;
const fieldKeys=Object.keys(labels) as (keyof Fields)[];
export function Summary({fields}:{fields:Fields}){
  return <dl className="zero-summary">{fieldKeys.map(k=>fields[k]!==undefined&&<div key={k}><dt>{labels[k]}</dt><dd>{display(k,fields[k])}</dd></div>)}</dl>;
}
export function RequestForm({data:d,onSubmit,busy=false,source,existing,onCancel,canAssist=false}:{data:Association;onSubmit?:Submit;busy?:boolean;source?:Fields;existing?:Case['record'];onCancel?:()=>void;canAssist?:boolean}){
  const local=!onSubmit;
  const example=source??d.example;
  const [fields,set]=useState<Fields>(()=>existing?.fields??{day:example.day,place:example.place,music:'decide'});
  const [review,read]=useState(false),[consent,agree]=useState(false),[error,warn]=useState('');
  const [assisted,permit]=useState(false);
  const preview=!local&&canAssist&&review?assistantPreview({music:fields.music,reply:fields.reply}):'';
  const title=useRef<HTMLHeadingElement>(null);
  function move(){requestAnimationFrame(()=>{title.current?.focus({preventScroll:true});title.current?.scrollIntoView({block:'nearest'})})}
  function edit(){agree(false);permit(false);read(false);warn('');move()}
  function update(key:keyof Fields,value?:string|number){
    const next={...fields};if(value===''||value===undefined)delete next[key];else next[key]=value;
    set(next);agree(false);permit(false);warn('');
  }
  function clear(){edit();set({music:'decide'});onCancel?.()}
  function submit(e:FormEvent){
    e.preventDefault();if(busy)return;
    const issue=validate(fields);if(issue){warn(issue);return}
    if(!review){read(true);move();return}
    if(!onSubmit||!consent)return;
    const assist=preview&&assisted?{consent:true as const,preview}:undefined;
    agree(false);permit(false);void onSubmit({action:existing?'amend':'submit',fields,consent:true,assist});
  }
  const options=(choices:Record<string,string>)=>Object.entries(choices).map(([k,v])=><option value={k} key={k}>{v}</option>);
  return <form onSubmit={submit} className="zero-form">
    <small>{local?'Exemple fictif · Camille & Gabriel':`Demande privée · version ${(existing?.version??0)+1}`}</small>
    <h2 ref={title} tabIndex={-1}>{review?'Résumé destiné à Matthieu':'Votre demande de dossier'}</h2>
    {!review?<>
      {local?<p>Essayez avec des choix fictifs. Aucune donnée de votre capsule n’est utilisée. Vos choix s’effacent en quittant cette page.</p>:<p>Choisissez les seuls éléments utiles. Pas de noms d’invités, de coordonnées ou de documents.</p>}
      <div className="zero-fields">
        <label>Date envisagée{local?<select value={fields.day??''} onChange={e=>update('day',e.target.value)}><option value="">À définir</option><option value={example.day}>{display('day',example.day)}</option></select>:<input type="date" value={fields.day??''} onChange={e=>update('day',e.target.value)}/>}</label>
        <label>Lieu{local?<select value={fields.place??''} onChange={e=>update('place',e.target.value)}><option value="">À définir</option><option>{example.place}</option></select>:<input maxLength={90} value={fields.place??''} onChange={e=>update('place',e.target.value)}/>}</label>
        <label className="wide">Accompagnement musical<select value={fields.music??'decide'} onChange={e=>update('music',e.target.value)}>{options(moments)}</select></label>
        <label className="wide">Réponse souhaitée<select required value={fields.reply??''} onChange={e=>update('reply',e.target.value)}><option value="">Choisir une réponse…</option>{options(replies)}</select></label>
      </div>
      <details><summary>Précisions facultatives</summary>
        {fieldKeys.filter(k=>!['day','place','music','reply'].includes(k)).map(k=>{
          const numeric=['guests','budget','commitments'].includes(k);
          if(local)return example[k]!==undefined?<label key={k} className="zero-check"><input type="checkbox" checked={fields[k]!==undefined} onChange={e=>update(k,e.target.checked?example[k]:undefined)}/>{labels[k]} · {display(k,example[k])}</label>:null;
          return <label key={k}>{labels[k]}<input value={fields[k]??''} type={numeric?'number':'text'} min={k==='guests'?1:0} max={k==='guests'?10000:1000000000} step={k==='guests'?1:.01} maxLength={180} onChange={e=>update(k,numeric&&e.target.value?Number(e.target.value):e.target.value)}/>
            {numeric&&example[k]!==undefined&&<button className="book-text" type="button" onClick={()=>update(k,example[k])}>Reprendre du projet : {display(k,example[k])}</button>}
          </label>;
        })}
      </details>
      <small>Cette demande à l’association est distincte des prestations de Matt Mez Sax. Aucun musicien imposé, aucune réservation, prise de contact ou mise en paiement.</small>
      <button className="ink-button" disabled={busy}>Relire ma demande <ArrowRight/></button>
    </>:<>
      <p>Destinataire prévu : {d.founder}, présidence de {d.name}. La réponse sera réservée au compte auteur.</p>
      <Summary fields={fields}/>
      <small>Avec ce seul résumé : identifiants du projet et de l’auteur, date, version et périmètre. Aucun autre élément de la capsule. L’accord ne génère pas de dossier.</small>
      {preview&&<div><p>Aperçu pour une proposition musicale facultative : {preview}</p><label className="zero-check"><input type="checkbox" disabled={busy} checked={assisted} onChange={e=>permit(e.target.checked)}/>J’autorise un seul appel à l’IA externe avec ce texte, pour cette version, après accord de la présidence.</label></div>}
      <label className="zero-check"><input type="checkbox" disabled={busy} checked={consent} onChange={e=>agree(e.target.checked)}/><span>{local?'Je simule mon accord pour la transmission de ce seul résumé à Matthieu.':'J’autorise expressément la transmission de ce seul résumé et de ces identifiants à Matthieu pour cette version.'}</span></label>
      {local&&<p className="zero-block" role="status">{consent?'Accord de démonstration uniquement. ':''}Transmission bloquée : aucun serveur sécurisé et aucun compte président vérifié ne sont reliés à cette démonstration.</p>}
      <button className="ink-button" disabled={local||!consent||busy}><LockKeyhole/>{busy?'Enregistrement…':existing?'Transmettre la nouvelle version':'Transmettre à Matthieu'}</button>
      <button className="book-text" type="button" disabled={busy} onClick={edit}><Pencil/>Modifier le résumé</button>
    </>}
    {(review||onCancel||fields.reply)&&<button className="book-text" type="button" disabled={busy} onClick={clear}><Trash2/>{onCancel?'Annuler les modifications':'Effacer la préparation'}</button>}
    {error&&<p role="alert">{error}</p>}
  </form>;
}
export function Point({data:d}:{data:Association}){
  const {open}=useWorkshop();
  return <section className="zero-page">
    <div className="zero-story"><div className="monde-kicker">LE MONDE AIME · Mariage</div>
      <h1 tabIndex={-1}>Point zéro</h1>
      <p>Le couple prépare sa demande. Seul {d.founder}, président et coordinateur humain indiqué par le fondateur, peut autoriser la préparation d’un dossier.</p>
      <div className="night-card"><Convergence data={d}/></div>
      <ol><li>Vous choisissez les informations à transmettre.</li><li>Matthieu examine cette version. En son absence, elle attend.</li><li>Après autorisation, les spécialistes préparent un brouillon.</li><li>Matthieu relit le brouillon et valide séparément sa remise.</li></ol>
      <button className="book-text" onClick={()=>open(worldPage)}><ArrowLeft/>Organisation de LE MONDE AIME</button>
    </div>
    <div className="zero-work">
      {Private?<Suspense fallback={<Loading/>}><Private data={d}/></Suspense>:<Local data={d}/>}
      <small className="zero-privacy"><ShieldCheck/>Les simulations et sauvegardes personnelles restent libres et distinctes. {Private?'Aucun appel externe sans accord distinct.':'IA externe non connectée : aucun appel ni partage.'}</small>
    </div>
  </section>;
}
export function Local({data}:{data:Association}){
  return <><div className="simulation-only" role="status"><i/>Simulation locale · rien n’a été transmis</div><RequestForm data={data}/><small className="empty-inbox">Mes demandes · accès privé non connecté. Aucune réception ni autorisation simulée.</small></>;
}

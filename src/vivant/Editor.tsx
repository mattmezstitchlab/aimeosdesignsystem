import {useEffect,useRef,useState,type FormEvent} from 'react';
import {Check,FilePlus2,Link2,Plus,Trash2} from 'lucide-react';
import {profileOf} from '../capsules/model';
import {useWorkshop} from '../wedding/context';
import {checks,details,detailKeys,formats,issue,origins,validURL,isDay,type Chapter,type Asset} from './model';
import {assetOf} from './exchange';
import {examine,split} from './relations';
import {Media,Sheet} from './Media';

const toggle=(list:string[],k:string)=>list.includes(k)?list.filter(x=>x!==k):[...list,k];
export function Editor({initial,rows,checkpoint,save,leave}:{initial:Chapter;rows:Chapter[];checkpoint:(v:Chapter)=>Promise<boolean>;save:(v:Chapter)=>Promise<boolean>;leave:(keep:boolean)=>Promise<boolean>}){
 const {project,busy}=useWorkshop();
 const [v,set]=useState(initial),[err,report]=useState(''),[reading,wait]=useState(false),[pending,hold]=useState(false);
 const [persisted,remember]=useState(initial);
 const changed=v!==persisted;
 const saving=useRef(false),errorBox=useRef<HTMLParagraphElement>(null);
 const present={...v,docs:v.docs.filter(k=>project.docs.some(d=>d.id===k)),offers:v.offers.filter(k=>project.capsule?.offers.some(o=>o.id===k))};
 const check=examine(present,rows),profile=profileOf(project),existing=rows.some(e=>e.id===v.id);
 const patch=(update:Partial<Chapter>)=>{report('');set(prev=>({...prev,...update}))};
 const replace=(idx:number,delta:Partial<Asset>)=>patch({media:v.media.map((m,j)=>j===idx?{...m,...delta}:m)});
 const cite=(idx:number,delta:Partial<Chapter['citations'][number]>)=>patch({citations:v.citations.map((m,j)=>j===idx?{...m,...delta}:m)});
 useEffect(()=>{
   if(!changed||pending||busy||err||reading)return;
   const task=window.setTimeout(async()=>{
     if(saving.current)return;
     saving.current=true;
     try{if(await checkpoint(v))remember(v);else report('Brouillon non sauvegardé. Vérifiez la taille, la révision et le stockage.')}finally{saving.current=false}
   },480);
   return ()=>clearTimeout(task);
 },[changed,v,busy,err,checkpoint,reading,pending]);
 useEffect(()=>{
   if(!changed)return;
   const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=true};
   window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);
 },[changed]);
 async function execute(fn:()=>Promise<boolean>){
   if(saving.current||reading||busy||pending)return;
   report('');hold(true);saving.current=true;
   try{if(!await fn())report('Enregistrement refusé. Vérifiez la taille, les droits et la révision.')}finally{hold(false);saving.current=false}
 }
 async function close(keep:boolean){
  if(!keep&&!confirm('Écarter les modifications de ce brouillon ? Le chapitre conservé reste intact.'))return;
  await execute(async()=>{if(keep&&changed&&!await checkpoint(v))return false;return leave(keep)});
 }
 function done(e:FormEvent){
   e.preventDefault();const problem=issue(present);
   if(problem){report(problem);requestAnimationFrame(()=>errorBox.current?.focus());return}
   void execute(()=>save(present));
 }
 async function add(files:File[]){
  if(!files.length)return;
  if(v.media.length+files.length>8)return report('Huit pièces par chapitre au maximum.');
  wait(true);report('');
  try{const items=await Promise.all(files.map(assetOf));set(p=>({...p,media:[...p.media,...items]}))}
  catch(e){report((e as Error).message)}finally{wait(false)}
 }
 return <Sheet wide title={existing?'Modifier le chapitre':'Ajouter un chapitre'} close={()=>void close(true)}>
  <form className="life-form" onSubmit={done} noValidate>
   <div className="life-grid"><label>Année ou période<input name="period" placeholder="Été 2004, 1999–2001…" autoFocus value={v.date} maxLength={80} onChange={e=>patch({date:e.target.value})}/></label>
    <label className="life-tick"><input type="checkbox" checked={v.approx} onChange={e=>patch({approx:e.target.checked})}/>Date approximative</label></div>
   <label>Titre du chapitre<input name="titre" placeholder="Un moment de votre parcours" maxLength={150} value={v.title} onChange={e=>patch({title:e.target.value})}/></label>
   <label>Récit<textarea name="story" rows={4} maxLength={5000} value={v.story} onChange={e=>patch({story:e.target.value})}/></label>
   <details><summary>Expériences et compétences</summary><div className="life-grid">
    {detailKeys.map(k=><label key={k}>{details[k]}{k==='testimony'?<textarea rows={2} name={k} maxLength={1400} value={v[k]} onChange={e=>patch({[k]:e.target.value})}/>:<input maxLength={600} name={k} value={v[k]} onChange={e=>patch({[k]:e.target.value})}/>}</label>)}
   </div><small>Séparez les éléments par des virgules.</small>
   {!!check.ideas.length&&<div className="life-potential"><b>Pistes tirées du récit</b><p>Choisissez celles que vous reconnaissez. Elles ne sont ni certifiées ni publiées dans l’annuaire.</p><div className="life-tools">{check.ideas.map(i=><button type="button" className="book-chip" key={i.label} title={'Mot repéré : '+i.why} onClick={()=>patch({skills:[...split(v.skills),i.label].join(', ')})}><Plus/>{i.label}</button>)}</div></div>}
   {!!profile.offers.length&&<><h4>Relier une prestation de AI</h4>{profile.offers.map(o=><label className="life-tick" key={o.id}><input type="checkbox" checked={v.offers.includes(o.id)} onChange={()=>patch({offers:toggle(v.offers,o.id)})}/>{o.name}</label>)}</>}
   {rows.some(e=>e.id!==v.id&&e.connect&&e.state==='active')&&<><h4>Relier d’autres chapitres dans le +</h4>{rows.filter(e=>e.id!==v.id&&e.connect&&e.state==='active').map(e=><label className="life-tick" key={e.id}><input type="checkbox" checked={v.links.includes(e.id)} onChange={()=>patch({links:toggle(v.links,e.id)})}/>{e.title}</label>)}</>}
   </details>
   <details><summary>Photos, vidéos et justificatifs · {v.media.length+v.docs.length}</summary>
    <p>JPEG, PNG, WebP et PDF jusqu’à 3 Mo, MP4 et WebM jusqu’à 6 Mo. 12 Mo par parcours après encodage, brouillon compris.</p>
    <label className="book-chip life-file"><FilePlus2/>Ajouter des fichiers<input type="file" accept={Object.keys(formats).join(',')} multiple disabled={reading||v.media.length>=8} onChange={e=>{void add(Array.from(e.target.files??[]));e.target.value=''}}/></label>
    {reading&&<p role="status">Lecture des fichiers…</p>}
    {v.media.map((a,i)=><div key={i} className="life-asset"><Media item={a}/><label>Crédit et description<input value={a.credit} maxLength={240} onChange={e=>replace(i,{credit:e.target.value})}/></label>
     {!a.data.startsWith('data:application/')&&<label className="life-tick"><input type="checkbox" checked={a.share} onChange={e=>replace(i,{share:e.target.checked})}/>Autoriser ce média dans la copie de lecture si le chapitre y figure. Droits et métadonnées vérifiés par moi.</label>}
     <button type="button" className="book-text" onClick={()=>patch({media:v.media.filter((_,j)=>i!==j)})}><Trash2/>Retirer ce fichier</button></div>)}
    {!!project.docs.length&&<><h4>Documents privés dans ME</h4>{project.docs.map(d=><label className="life-tick" key={d.id}><input type="checkbox" checked={v.docs.includes(d.id)} onChange={()=>patch({docs:toggle(v.docs,d.id)})}/>{d.title}</label>)}</>}
   </details>
   <details><summary>Origine, publications et vérification</summary>
    <div className="life-grid"><label>Origine<select value={v.origin} onChange={e=>patch({origin:e.target.value as Chapter['origin']})}>{origins.map(t=><option key={t}>{t}</option>)}</select></label>
    <label>Statut de vérification<select value={v.check} onChange={e=>patch({check:e.target.value as Chapter['check']})}>{checks.map(t=><option key={t}>{t}</option>)}</select></label></div>
    {v.citations.map((r,i)=><div key={i} className="life-ref"><div className="life-grid"><label>Nom de la source<input maxLength={180} value={r.label} onChange={e=>cite(i,{label:e.target.value})}/></label><label>Date de consultation<input type="date" value={r.consulted} max={new Date().toISOString().slice(0,10)} onChange={e=>cite(i,{consulted:e.target.value})}/></label></div>
     <label>URL de la source<input type="url" placeholder="https://…" maxLength={1500} value={r.url} onChange={e=>cite(i,{url:e.target.value})}/></label>
     {(!!r.url&&!validURL(r.url)||!isDay(r.consulted))&&<p role="alert">Vérifiez le lien et la date.</p>}
     <button type="button" className="book-text" onClick={()=>patch({citations:v.citations.filter((_,j)=>i!==j)})}><Trash2/>Retirer la référence</button>
    </div>)}
    <button type="button" className="book-chip" disabled={v.citations.length>=12} onClick={()=>patch({citations:[...v.citations,{label:'',url:'',consulted:''}]})}><Link2/>Ajouter une source</button>
   </details>
   {(present.docs.length<v.docs.length||present.offers.length<v.offers.length)&&<p className="life-caution">Une pièce de ME ou une prestation de AI a été retirée. Son lien sera détaché à l’enregistrement.</p>}
   <fieldset><legend>Confidentialité</legend>
    <label className="life-tick"><input name="draft" type="checkbox" checked={v.state==='draft'} onChange={e=>patch({state:e.target.checked?'draft':'active',archivedFrom:undefined,reader:false,connect:false,media:e.target.checked?v.media.map(a=>({...a,share:false})):v.media})}/>Brouillon privé</label>
    {v.state==='draft'&&<small>Décochez « Brouillon privé » pour terminer ce chapitre. Vous pourrez ensuite choisir ses liens et sa visibilité.</small>}
    <label className="life-tick"><input type="checkbox" disabled={v.state!=='active'} checked={v.connect} onChange={e=>patch({connect:e.target.checked})}/>Autoriser les liens avec mes couches et le Prisme dans cet espace</label>
    <label className="life-tick"><input type="checkbox" disabled={v.state!=='active'} checked={v.reader} onChange={e=>patch({reader:e.target.checked})}/>Inclure le texte, les personnes citées et les sources dans la copie de lecture</label>
    {v.state==='hidden'||v.state==='archived'?<small>Ce chapitre reste masqué ou archivé. Rétablissez-le avant d’autoriser des liens.</small>:<small>Aucune mise en ligne. Les documents privés et les références aux autres éléments de ME sont toujours exclus.</small>}
   </fieldset>
   {check.related.filter(x=>x.warning).map(x=><p key={x.other.id} className="life-caution">{x.why} · {x.other.title}</p>)}
   <div className="life-save">
    {err&&<p ref={errorBox} tabIndex={-1} role="alert">{err}</p>}
    <small role="status">{changed?'Sauvegarde du brouillon…':initial===v&&!project.parcours?.work?'Saisie privée · sauvegarde automatique':'Brouillon enregistré sur cet appareil'}</small>
    <div className="life-tools"><button type="button" disabled={pending||reading||busy} className="book-text" onClick={()=>void close(false)}>Abandonner</button><button className="ink-button" disabled={pending||busy||reading}><Check/>Enregistrer</button></div>
   </div>
  </form>
 </Sheet>;
}

import {useState,type FormEvent} from 'react';
import {ArrowUpRight,Download,FileText,Plus,Upload} from 'lucide-react';
import {profileOf} from '../../capsules/model';
import {download,euro,useSettings} from '../../settings';
import {useWorkshop} from '../context';
import {allowed,ident} from '../local';
import {fromScenario,genesis,planOf,setPlan} from './engine';
import type {inspectArchive} from './exchange';
import {useDraft,useMarriage} from './session';

type Import=Awaited<ReturnType<typeof inspectArchive>>;
export function Transfer(){
  const {project:p,projects,importBatch,busy}=useWorkshop();const b=useMarriage()!;
  const [stage,set]=useState<Import>(),[error,fail]=useState(''),[reading,wait]=useState(false),[ready,check]=useState(false);
  const [omitted,skip]=useState(0);
  const {notice}=useSettings();
  async function backup(){
    fail('');
    try{const io=await import('./exchange');download('mariage-astra-v3.json',io.backup(p));notice('Sauvegarde préparée. Ce fichier contient des données privées.')}
    catch(e){fail((e as Error).message)}
  }
  async function preview(file:File){
    set(undefined);check(false);skip(0);fail('');wait(true);
    try{
      if(file.size>24000000)throw Error('Le fichier dépasse 24 Mo.');
      const io=await import('./exchange');const next=await io.inspectArchive(await file.text());
      const fresh=next.projects.filter(a=>!projects.some(x=>x.id===a.id||a.restoreKey&&x.restoreKey===a.restoreKey));
      if(!fresh.length)throw Error('Cette version est déjà présente. Aucun doublon ni remplacement.');
      // Les exports de la bibliothèque v2 incluent aussi sa démo. Ne pas
      // empêcher de reprendre les autres mariages si Provence est déjà là.
      skip(next.projects.length-fresh.length);
      set({...next,projects:fresh,activeId:fresh.find(p=>p.id===next.activeId)?.id??fresh[0].id});
    }catch(e){fail(e instanceof SyntaxError?'Fichier JSON illisible.':(e as Error).message)}finally{wait(false)}
  }
  async function save(){
    if(!ready||!stage||!importBatch)return;
    if(await importBatch(stage.projects,stage.activeId)){b.board('projet','');notice('Copie importée. Consentement IA réinitialisé.')}
    else fail('Import refusé. Vérifiez les doublons et l’espace libre.');
  }
  return <section className="book-part" id="book-transfert">
    <h2>Sauvegarde et restauration</h2><p>Cette copie personnelle n’est pas un dossier de mariage et ne passe pas par Point zéro. Le JSON contient les données privées du mariage actif, en clair. Pour une sauvegarde chiffrée, utilisez le format .aime dans ME. Les liens d’accès et le consentement ne sont pas réactivés.</p>
    <div className="hyp-choices"><button className="ink-button" disabled={busy} onClick={()=>void backup()}><Download/>Sauvegarder en JSON</button>
      <label className="book-chip file-choice"><Upload/>Importer un JSON<input type="file" aria-label="Importer un JSON" disabled={busy||reading} accept="application/json,.json" onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void preview(file)}}/></label>
      <button className="book-chip" onClick={()=>b.instrument('sauvegarde','transfert','Sauvegarde')}>Sauvegarde .aime <ArrowUpRight/></button></div>
    {reading&&<p role="status">Vérification du fichier…</p>}
    {error&&<p role="alert">{error}</p>}
    {stage&&<div className="book-section"><h3>Copie depuis {stage.version===2?'aime-mariage-v2':'Astra'} · {stage.projects.length} mariage(s)</h3>
      {omitted>0&&<p role="status">{omitted} identifiant(s) déjà présent(s) écarté(s). Les versions sur cet appareil seront conservées, même si le fichier a changé.</p>}
      {stage.projects.map(t=><p key={t.id}>{t.name} · {t.snapshot.wedding.profile.expectedGuests} invités · {euro(t.snapshot.wedding.profile.budgetCap)} {t.id===stage.activeId?'· sera ouvert':''}</p>)}
      <p>Import additif : aucun projet remplacé. Consentement IA remis à zéro. Les groupes, tarifs et horaires importés sont à relire.</p>
      <label className="book-check"><input type="checkbox" checked={ready} onChange={e=>check(e.target.checked)}/>J’ai conservé ma sauvegarde et vérifié les projets.</label>
      <div className="hyp-choices"><button className="ink-button" onClick={()=>void save()} disabled={!ready||busy}>Confirmer l’import</button><button className="book-chip" onClick={()=>set(undefined)}>Annuler</button></div></div>}
  </section>;
}
function Photos(){
  const {project:p,busy,save,active}=useWorkshop();const w=p.snapshot.wedding;
  const [issue,show]=useState(''),[preparing,wait]=useState(false);
  const pics=w.memories.filter(m=>m.image);
  const off=busy||preparing||!active||!allowed(p,['souvenirs']);
  async function add(file:File){
    wait(true);show('');
    try{
      if(!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>8000000)throw Error();
      const photo=await createImageBitmap(file);
      const frame=document.createElement('canvas'),ratio=Math.min(1,1400/Math.max(photo.width,photo.height));
      frame.width=Math.max(1,Math.round(photo.width*ratio));frame.height=Math.max(1,Math.round(photo.height*ratio));
      frame.getContext('2d')!.drawImage(photo,0,0,frame.width,frame.height);photo.close();
      const image=frame.toDataURL('image/jpeg',0.8);
      if(image.length>900000)throw Error();
      const pic={id:ident(),title:'Photo du projet',type:'photo' as const,author:'ME',dateLabel:new Date().toISOString().slice(0,10),image};
      await save({...p,snapshot:{...p.snapshot,wedding:{...w,memories:[pic,...w.memories]}}},'Photo privée ajoutée au mariage.',['souvenirs']);
    }catch{show('Choisissez une photo JPEG, PNG ou WebP plus petite (8 Mo maximum).')}finally{wait(false)}
  }
  return <section className="book-part" id="book-photos"><h2>Photos du projet</h2><p>Maximum quatre images privées. Elles ne sont ni publiées ni présentées en plein écran collectif.</p>
    <div className="hyp-choices">{pics.map(m=><button key={m.id} className="book-chip" disabled={off} onClick={()=>{if(confirm('Retirer cette photo privée du mariage ?'))void save({...p,snapshot:{...p.snapshot,wedding:{...w,memories:w.memories.filter(row=>row.id!==m.id)}}},'Photo retirée.',['souvenirs'])}}><img alt={m.title} width="52" src={m.image}/>Retirer</button>)}
    {!off&&pics.length<4&&<label className="book-chip file-choice"><Plus/>Ajouter une photo<input type="file" aria-label="Ajouter une photo" accept="image/png,image/jpeg,image/webp" onChange={e=>{const f=e.target.files?.[0];if(f)void add(f)}}/></label>}
    </div>{issue&&<p role="alert">{issue}</p>}{preparing&&<p role="status">Préparation de la photo…</p>}</section>;
}
function Generator(){
  const {create,busy}=useWorkshop();const b=useMarriage()!,{notice}=useSettings();
  const {phrase,setPhrase}=b;const {data,scenarios}=genesis(phrase);
  async function choose(i:number){
    try{const q=fromScenario(phrase,i);if(await create(q))b.board('projet','')}
    catch(e){notice((e as Error).message)}
  }
  return <section className="book-part" id="book-genese"><h2>Créer un mariage depuis une phrase</h2>
    <p>Trois scénarios indicatifs. Créer un autre espace laisse celui-ci intact, sans reprendre les personnes, les documents ni les accords.</p>
    <label className="book-field">Votre projet<textarea value={phrase} maxLength={1200} onChange={e=>setPhrase(e.target.value)} placeholder="Mariage intime de 60 invités à Lyon, budget 15 000 euros."/></label>
    {phrase.trim()&&<><p>{data.guestsProvided?'Effectif indiqué':'Effectif proposé'} · {data.budgetProvided?'Budget indiqué':'Budget à confirmer'} · {data.venueProvided?data.venue:'Lieu manquant'} · {data.dateProvided?data.dateLabel:'Date à préciser'}</p>
      <div className="book-scenarios">{scenarios.map((v,i)=><div className="book-section" key={v.name}><h3>{v.name}</h3><p>{v.people} personnes · {euro(v.cap)}</p><p>{v.text}</p><button className="book-chip" disabled={busy} onClick={()=>void choose(i)}>Créer · {v.name}</button></div>)}</div></>}
  </section>;
}
export function Memory(){
  const {project:p,save,busy,active}=useWorkshop(),b=useMarriage()!;
  const w=p.snapshot.wedding,pr=profileOf(p),f=w.profile;
  const {input,edited,outdated,reset}=useDraft('identity');
  const {notice}=useSettings();
  async function update(e:FormEvent<HTMLFormElement>){
    e.preventDefault();const data=new FormData(e.currentTarget),get=(key:string)=>String(data.get(key)??'').trim();
    const coupleNames=get('couple'),dateLabel=get('date');
    if(!coupleNames)return notice('Le nom du projet est obligatoire.');
    if(/^\d{4}-\d\d-\d\d$/.test(dateLabel)&&(!Number.isFinite(Date.parse(dateLabel))||!new Date(dateLabel).toISOString().startsWith(dateLabel)))return notice('Date invalide. Utilisez AAAA-MM-JJ ou une période.');
    const profile={...f,coupleNames,venue:get('venue'),dateLabel,dateISO:dateLabel===f.dateLabel?f.dateISO:/^\d{4}-\d\d-\d\d$/.test(dateLabel)?dateLabel:'',capacity:Number(get('capacity')),shuttleSeats:Number(get('shuttle')),accessible:get('access')==='oui',outdoor:get('garden')==='oui'};
    const plan=get('plan');const base=plan===(planOf(w)?.detail??'')?w:setPlan(w,plan);
    const next={...p,name:coupleNames+(p.isDemo?' (Démo)':''),capsule:{...pr,objectives:get('vision'),constraints:get('limits')},snapshot:{...p.snapshot,wedding:{...base,profile}}};
    if(await save(next,'Informations du mariage enregistrées.',['planning','logistique','securite']))reset();
  }
  return <>
    <div id="book-identite" className="book-row"><h2>Votre journée</h2><button className="book-text" onClick={()=>b.instrument('me','identite','Identité')}>Ouvrir ME <ArrowUpRight/></button></div>
    <button className="book-chip" onClick={()=>b.instrument('parcours','identite','Mémoire vivante')}>Mémoire vivante · Parcours <ArrowUpRight/></button>
    <form className="book-form" onSubmit={update}>
      <label>Couple ou nom du projet<input maxLength={160} required {...input('couple',f.coupleNames)}/></label>
      <label>Date ou période<input maxLength={120} {...input('date',f.dateLabel)}/></label>
      <label>Lieu<input maxLength={240} {...input('venue',f.venue)}/></label><label>Capacité du lieu<input type="number" min="1" max="10000" placeholder="À préciser" {...input('capacity',f.capacity||'')}/></label>
      <label>Intentions<textarea maxLength={2000} {...input('vision',pr.objectives)}/></label><label>Contraintes<textarea maxLength={1000} {...input('limits',pr.constraints)}/></label>
      <label>Parcours accessible demandé<select {...input('access',f.accessible?'oui':'non')}><option>non</option><option>oui</option></select></label>
      <label>Temps en extérieur<select {...input('garden',f.outdoor?'oui':'non')}><option>non</option><option>oui</option></select></label>
      <label>Plan B<input maxLength={400} {...input('plan',planOf(w)?.detail||'')}/></label>
      <label>Places par rotation de navette<input type="number" min="1" max="1000" placeholder="À confirmer" {...input('shuttle',f.shuttleSeats||'')}/></label>
      <div className="hyp-choices wide"><button className="ink-button" disabled={!edited||outdated||busy||!active||!allowed(p,['planning','logistique','securite'])}>Enregistrer les informations</button>{edited&&<button type="button" className="book-chip" onClick={reset}>Rétablir</button>}{outdated&&<p role="alert">Le projet a changé. Rétablissez les valeurs avant de modifier.</p>}</div>
    </form>
    <section className="book-part" id="book-documents"><div className="book-row"><h2>Documents et préférences</h2><button className="book-chip" onClick={()=>b.instrument('documents','documents','Documents')}><FileText/>Gérer les documents</button></div>
      <div className="hyp-choices">{w.preferences?.map(t=><span key={t.id}>{t.label} · {t.strength}</span>)}<button className="book-text" onClick={()=>b.instrument('essais/preferences','documents','Préférences')}>Revoir mes préférences <ArrowUpRight/></button></div>
      {p.docs.map(d=><button className="book-task" key={d.id} onClick={()=>b.instrument('documents/'+encodeURIComponent(d.id),'documents','Documents')}><FileText/><span>{d.title}</span><ArrowUpRight/></button>)}
    </section>
    <Photos/><Generator/><Transfer/>
    <section className="book-part" id="book-journal"><div className="book-row"><h2>Historique du mariage</h2><button className="book-text" onClick={()=>b.instrument('memoire','journal','Historique')}>Journal et rejeu <ArrowUpRight/></button></div>
      {p.snapshot.events.map(e=><article className="book-event" key={e.id}><small>{e.timestamp} · {e.simulated?'Démonstration ou simulation':'Opération locale'}</small><p>{e.message}</p>{e.cycle&&<details><summary>Relire les étapes enregistrées</summary>{e.cycle.map(t=><p key={t.step}><b>{t.step}</b> · {t.detail}</p>)}</details>}</article>)}
    </section>
  </>;
}

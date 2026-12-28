import {useEffect,useRef,useState} from 'react';
import {Archive,ArchiveRestore,ArrowDown,ArrowLeft,ArrowRight,ArrowUp,ArrowUpRight,BookOpen,Check,ChevronDown,ChevronLeft,ChevronRight,Download,Eye,EyeOff,Expand,List,LockKeyhole,PenLine,Plus,RotateCcw,Trash2,Waypoints,X} from 'lucide-react';
import {Loading} from '../components/Common';
import {useWorkshop} from '../wedding/context';
import {useMarriage} from '../wedding/brief/session';
import {allowed,ident} from '../wedding/local';
import {profileOf,cleanName} from '../capsules/model';
import {go,num,useSettings} from '../settings';
import {profilePage,worldPage} from '../monde/data';
import {linked,fresh,states,move,put,remove,period,parseJournal,resumeWork,nameOf,forReader,visible,getFounder,detailKeys,details,type Journal,type Chapter,type Founder} from './model';
import {Citations,Analysis,Connections} from './Connections';
import {Editor} from './Editor';
import {Transfer} from './Transfer';
import {Media,Sheet} from './Media';
import '../wedding/brief/book.css';
import './living.css';

type Place={id?:string;night?:boolean};
export type Session={mine?:Place;author?:Place};
type Props={origin:string;session:Session;update:(next:Session)=>void};
export default function History(props:Props){
 const {path}=useSettings(),founder=path[2]==='fondateur';
 const [reference,read]=useState<{book:Founder;offline:boolean}>(),[failed,fail]=useState(false),[attempt,retry]=useState(0);
 useEffect(()=>{
  if(!founder)return;
  const c=new AbortController();
  void getFounder(c.signal).then(result=>{if(!c.signal.aborted)read(result)}).catch(()=>{if(!c.signal.aborted)fail(true)});
  return ()=>c.abort();
 },[founder,attempt]);
 if(founder&&!reference){
   if(failed)return <div className="load" role="alert">Le parcours n’est pas disponible.<button className="btn light" onClick={()=>{fail(false);retry(attempt+1)}}>Réessayer</button><button className="btn" onClick={()=>go(props.origin)}>Revenir</button></div>;
   return <Loading/>;
 }
 return <Life {...props} key={path.join('/')} book={founder?reference?.book:undefined} offline={founder&&reference?.offline}/>;
}
function Intro({book:b,zoom}:{book:Founder;zoom:()=>void}){
 const {open}=useWorkshop();
 return <section className="life-intro">
  <button className="life-photo" onClick={zoom} aria-label="Agrandir le portrait"><img alt={b.alt} width={2048} height={1365} fetchPriority="high" src={b.photo}/><span><Expand/></span></button>
  <div className="life-lead"><div className="life-kicker">Parcours du fondateur</div>
   <h1 tabIndex={-1}>{b.title.split(' à ')[0]} <em>à {b.title.split(' à ')[1]}</em></h1>
   <blockquote>{b.quote}</blockquote>
   <button className="life-by" onClick={()=>open(profilePage+'/parcours')}><img src={b.profile.photo} alt=""/><span><b>{b.profile.signature}</b><small>{b.profile.name} · Fiche artiste</small></span><ArrowUpRight/></button>
  </div>
 </section>;
}
function revealChapter(){
 requestAnimationFrame(()=>{
  const time=document.querySelector<HTMLElement>('.life-time');
  const mast=document.querySelector<HTMLElement>('.life-mast');
  if(!time||!mast||document.querySelector('.life-rule input:active'))return;
  const offset=time.getBoundingClientRect().top-mast.offsetHeight;
  if(offset< -1||offset>100)window.scrollBy(0,offset);
 });
}
function Time({rows,index,goTo,menu}:{rows:Chapter[];index:number;goTo:(n:number)=>void;menu:()=>void}){
 const n=rows.length,row=rows[index];
 const step=(i:number)=>goTo(Math.max(0,Math.min(n-1,i)));
 const percent=(i:number)=>n>1?i/(n-1)*100:0;
 return <section className="life-time" aria-label="Navigation chronologique">
  <div className="life-time-line">
   <button onClick={menu} className="life-list"><List/>{n} chapitre{n>1?'s':''}<ChevronDown/></button>
   <div className="life-current" aria-live="polite"><strong>{num(index+1)}</strong><span>{nameOf(row)}</span></div>
   <div className="life-pagers"><button className="life-round" aria-label="Chapitre précédent" disabled={!index} onClick={()=>step(index-1)}><ChevronLeft/></button><button aria-label="Chapitre suivant" disabled={index===n-1} className="life-round" onClick={()=>step(index+1)}><ChevronRight/></button></div>
  </div>
  {n>1&&<div className="life-track"><div className="life-rule"><span style={{width:percent(index)+'%'}}/>
   {rows.map((e,i)=>(i===index||i===n-1||i%Math.ceil(n/22)===0)&&<i key={e.id} style={{left:percent(i)+'%'}} data-state={i===index?'active':i<index?'past':'future'}/>)}
   <input aria-label="Curseur temporel" type="range" value={index+1} min="1" max={n} step="1" aria-valuetext={`${index+1} sur ${n} · ${period(row)} · ${nameOf(row)}`} onChange={e=>step(+e.target.value-1)} onPointerUp={revealChapter}/></div>
   <div className="life-scale"><span>{period(rows[0])}</span><b>{period(row)}</b><span>{period(rows[n-1])}</span></div>
  </div>}
  {n===1&&<small className="life-single-date">{period(row)}</small>}
 </section>;
}
function Life({origin,session,update,book,offline}:Props&{book?:Founder;offline?:boolean}){
 const {path,zen}=useSettings(),{project,save,open,preview,busy}=useWorkshop();
 const marriage=useMarriage();
 const branch=book?'author':'mine';
 const prev=session[branch];
 const initial=path[2]==='liens'?path[3]:book&&/^\d+$/.test(path[3]||'')?'source-'+Number(path[3]):prev?.id;
 // Au premier affichage aussi, suivre le chapitre par identifiant et non par sa position.
 const [id,choose]=useState(initial??(book?undefined:project.parcours?.entries[0]?.id)),[night,setNight]=useState(path[2]==='liens'||!!prev?.night);
 const [reader,projectReading]=useState(false),[selectedReader,chooseReader]=useState(0),[problem,fail]=useState('');
 const [modal,show]=useState<'photo'|'toc'|'transfer'|''>('');
 const [editing,edit]=useState<Chapter>(),[detailsOpen,inspect]=useState(false);
 const first=useRef<HTMLElement>(null),resume=useRef(!!initial&&!!book&&!night);
 const journal:Journal=project.parcours??{entries:[]};
 const rows=book?.entries??(reader?forReader(journal):journal.entries);
 const index=reader?Math.min(selectedReader,Math.max(0,rows.length-1)):Math.max(0,rows.findIndex(e=>e.id===id));
 const row=rows[index];
 const locked=!!preview||!allowed(project,['souvenirs']);
 const mine=!reader&&!book;
 const studio=mine&&!locked;
 const canEdit=studio&&!journal.work;
 const from=path[3];
 const back=()=>{
   if(reader){toggleReader();return}
   if(book&&from==='accueil')return go('recit');
   if(book&&from==='fiche')return open(profilePage);
   if(book&&from==='association')return open(worldPage);
   if(book&&from==='moi')return open('parcours');
   if(marriage?.wedding&&origin.startsWith('application/tableau'))return marriage.board();
   go(origin||'application');
 };
 const backLabel=reader?'Quitter l’aperçu':book&&from==='accueil'?'Découvrir':book&&from==='fiche'?'Fiche artiste':book&&from==='association'?'Association':book&&from==='moi'?'Mon parcours':origin.includes('tableau')?'Tableau de bord':origin.includes('couches')?'Couches':'Ma capsule';
 useEffect(()=>{
  const f=requestAnimationFrame(()=>{
   window.scrollTo(0,0);first.current?.querySelector<HTMLElement>('h1')?.focus({preventScroll:true});
   if(resume.current){resume.current=false;revealChapter()}
  });
  return()=>cancelAnimationFrame(f);
 },[reader]);
 useEffect(()=>{
  function key(e:KeyboardEvent){
   if(e.defaultPrevented||zen||document.querySelector('dialog[open]')||(e.target as HTMLElement)?.matches('input,video,textarea,select'))return;
   if(e.key==='Escape'){e.preventDefault();back()}
   if(['ArrowLeft','ArrowRight'].includes(e.key)&&row){e.preventDefault();goTo(index+(e.key==='ArrowLeft'?-1:1))}
  }
  window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);
 });
 function mark(next:string|undefined,dark=night){choose(next);update({...session,[branch]:{id:next,night:dark}})}
 function goTo(i:number){if(i<0||i>=rows.length)return;if(reader)chooseReader(i);else mark(rows[i].id);show('');inspect(false);revealChapter()}
 function switchMode(dark:boolean){
   if(night===dark)return;
   setNight(dark);if(!reader)mark(row?.id,dark);
   if(!dark&&book)revealChapter();else window.scrollTo(0,0);
 }
 function toggleReader(){
   show('');chooseReader(Math.max(0,journal.entries.filter(visible).findIndex(v=>v.id===row?.id)));
   setNight(reader&&(!!prev?.night||path[2]==='liens'));projectReading(!reader);inspect(false);
 }
 async function change(next:Journal,quiet=false){
  if(!studio||busy)return false;
  fail('');
  try{
    const valid=parseJournal(next);
    const ok=await save({...project,parcours:valid},quiet?'':'Parcours mis à jour dans ME.',[]);
    if(!ok)fail('Modification non enregistrée. Vérifiez le stockage et la révision de l’espace.');return ok;
  }catch(e){fail(e instanceof Error&&e.name!=='ZodError'?e.message:'Données de parcours invalides. Vérifiez les champs.');return false}
 }
 async function status(state:Chapter['state']){
  const archivedFrom=state==='archived'&&row.state!=='archived'?row.state:undefined;
  const next={...row,archivedFrom,state:row.state==='archived'?row.archivedFrom??'active':state,reader:false,connect:false,media:row.media.map(a=>({...a,share:false}))};
  if(next.state==='active'&&(!row.date.trim()||!row.story.trim()||!row.title.trim()))next.state='draft';
  await change(put(journal,next));
 }
 async function drop(){
   if(!confirm('Supprimer ce chapitre et ses pièces de la mémoire active ?'))return;
   const next=remove(journal,row.id);
   if(await change(next))mark(next.entries[Math.min(index,next.entries.length-1)]?.id);
 }
 const editRow=canEdit&&row?()=>edit(row):undefined;
 const common={book,reader,index,rows,goTo,edit:editRow};
 const offers=!mine||!row?[]:profileOf(project).offers.filter(o=>row.offers.includes(o.id));
 const person=book?.profile;
 return <main className={'w-book life'+(night?' is-night':'')} ref={first}>
 <div className="book-wrap life-wrap">
  <div className="life-mast">
   <button className="life-back" onClick={back}><ArrowLeft/>{backLabel}</button>
   <nav aria-label="Vues du parcours" className="life-switch"><button aria-pressed={!night} onClick={()=>switchMode(false)}><BookOpen/>Parcours</button><button aria-pressed={night} onClick={()=>switchMode(true)}><Waypoints/>Connexions</button></nav>
   {book?<button className="life-my" onClick={()=>open('parcours')}>Mon parcours<ArrowUpRight/></button>:reader?<button className="life-my" onClick={toggleReader}><X/>Aperçu public</button>:<button className="life-my" onClick={()=>open('parcours/fondateur/moi')}>Parcours du fondateur<ArrowUpRight/></button>}
  </div>
  {offline&&<small role="status">Édition intégrée · catalogue en ligne indisponible.</small>}
  {book&&!night&&<Intro book={book} zoom={()=>show('photo')}/>}
  {!book&&<section className="life-owner">
   <div><div className="life-kicker">{reader?'Aperçu public · sans publication':'ME · '+cleanName(project.name)}</div><h1 tabIndex={-1}>{reader?'Parcours':'Mémoire vivante'}</h1></div>
   {!reader&&<div className="life-tools">
    <button className="book-chip" onClick={toggleReader}><Eye/>Aperçu public</button>
    <button className="book-chip" onClick={()=>show('transfer')}><Download/>Sauvegarde</button>
    {studio&&!journal.work&&<button className="ink-button" disabled={busy||rows.length>=250} onClick={()=>edit(fresh(ident()))}><Plus/>Ajouter un chapitre</button>}
   </div>}
  </section>}
  {mine&&locked&&<p className="life-note"><LockKeyhole/>{preview?'Fermez la simulation pour modifier vos chapitres.':'Écriture verrouillée dans ME · Autorisations · Souvenirs.'}</p>}
  {mine&&journal.work&&<div className="life-note"><PenLine/><span>Brouillon non finalisé · {nameOf(journal.work)}</span><button className="book-chip" disabled={busy||locked} onClick={()=>edit(resumeWork(journal))}>Reprendre le brouillon</button></div>}
  {problem&&<p role="alert">{problem}</p>}
  {row?<>
    <Time rows={rows} index={index} menu={()=>show('toc')} goTo={goTo}/>
    {mine&&<div className="life-commands"><small><LockKeyhole/>{states[row.state]}{visible(row)?' · copie de lecture':''}{linked(row)?' · relié':''}</small>
     {canEdit&&<div className="life-tools"><button className="book-chip" disabled={busy} onClick={editRow}><PenLine/>{row.state==='draft'?'Compléter':'Modifier'}</button>
       <button className="life-round" aria-label="Monter" title="Monter" disabled={!index||busy} onClick={()=>void change(move(journal,row.id,-1))}><ArrowUp/></button><button className="life-round" aria-label="Descendre" title="Descendre" disabled={index===rows.length-1||busy} onClick={()=>void change(move(journal,row.id,1))}><ArrowDown/></button>
       {row.state==='hidden'?<button className="book-chip" disabled={busy} onClick={()=>void status('active')}><RotateCcw/>Rétablir</button>:row.state==='active'&&<button className="book-chip" disabled={busy} onClick={()=>void status('hidden')}><EyeOff/>Masquer</button>}
       {row.state==='archived'?<button className="book-chip" disabled={busy} onClick={()=>void status('active')}><ArchiveRestore/>Désarchiver</button>:<button className="book-chip" disabled={busy} onClick={()=>void status('archived')}><Archive/>Archiver</button>}
       <button className="life-round" title="Supprimer" aria-label="Supprimer" disabled={busy} onClick={()=>void drop()}><Trash2/></button>
     </div>}
    </div>}
    {night?<Connections {...common} layer={path[2]==='liens'?path[4]:undefined}/>:<>
     <article className="life-chapter" key={row.id}>
      <div className="life-date"><span>{num(index+1)}</span><b>{period(row)}</b></div>
      <div className="life-text"><h2>{nameOf(row)}</h2><p>{row.story||'Récit à compléter.'}</p>
        {!!row.media.length&&<div className="life-media">{row.media.map((m,i)=><Media item={m} key={i}/>)}</div>}
        {!book&&<dl>{detailKeys.filter(k=>row[k]).map(k=><div key={k}><dt>{details[k]}</dt><dd>{row[k]}</dd></div>)}
         {row.docs.map(k=>{const d=project.docs.find(doc=>doc.id===k);return <div key={k}><dt>Justificatif</dt><dd>{d?<button className="life-ref-button" onClick={()=>open('documents/'+encodeURIComponent(k))}>{d.title}<ArrowUpRight/></button>:'Document retiré de ME'}</dd></div>})}
         {!!offers.length&&<div><dt>AI</dt><dd>{offers.map(o=>o.name).join(' · ')}</dd></div>}
        </dl>}
        <Citations row={row}/>
        {book&&row.awards&&<small>2018 et 2019 sont citées par Scènes de Mariage. Un troisième prix reste à documenter.</small>}
        {book&&index===3&&<small>Le diplôme est mentionné dans le récit. Aucun justificatif joint.</small>}
        {book&&index===12&&<button className="life-ref-button" onClick={()=>open(worldPage+'/parcours')}>Organisation de LE MONDE AIME <ArrowUpRight/></button>}
        {linked(row)&&<button className="life-ref-button" onClick={()=>switchMode(true)}><Waypoints/>Explorer les connexions<ArrowRight/></button>}
        {!reader&&linked(row)&&<details open={detailsOpen} onToggle={e=>inspect(e.currentTarget.open)}><summary>Prisme · examiner ce chapitre</summary>{detailsOpen&&<Analysis {...common}/>}</details>}
      </div>
      <button className="life-next" onClick={()=>index<rows.length-1?goTo(index+1):show('toc')}><span>{index<rows.length-1?'Chapitre suivant':'Sommaire'}</span><ArrowRight/></button>
     </article>
     {book&&person&&<section className="life-portrait-note"><div className="life-kicker">Le fondateur</div><h2>{person.signature}</h2><p>{book.roles}. Fondateur d’AIME® et président de LE MONDE AIME.</p><small>Fonctions déclarées par le fondateur. Les liens cités ne constituent pas une certification. Portrait du parcours : {book.credit}.</small>
      <div className="life-tools"><button className="ink-button" onClick={()=>open(profilePage+'/parcours')}>{person.name} · Prestations et avis<ArrowRight/></button><button className="book-chip" onClick={()=>open(worldPage+'/parcours')}>LE MONDE AIME<ArrowUpRight/></button></div></section>}
    </>}
   </>:<section className="life-empty"><BookOpen/><h2>{reader?'Aucun chapitre visible':'Votre premier chapitre'}</h2><p>{reader?'Seuls les chapitres que vous avez explicitement choisis apparaissent dans la copie de lecture.':'Un concert, une formation, un projet commun… Racontez un moment et associez-y vos sources. Votre saisie reste privée par défaut.'}</p>
    {reader?<button className="book-chip" onClick={toggleReader}>Revenir à ma mémoire</button>:!locked&&!journal.work&&<button className="ink-button" onClick={()=>edit(fresh(ident()))}>Commencer mon parcours <ArrowRight/></button>}
   </section>}
  <footer><small>{book?'AIME® · Mémoire vivante':reader?'Aperçu local · rien n’est publié':'Sur cet appareil · sauvegarde automatique'}</small><button className="life-back" onClick={back}><ArrowLeft/>Retour</button></footer>
 </div>
 {modal==='toc'&&<Sheet title="Sommaire" close={()=>show('')}><ol className="life-toc">{rows.map((e,i)=><li key={e.id}><button onClick={()=>goTo(i)} aria-current={i===index?'step':undefined}><span>{num(i+1)}</span><span>{nameOf(e)}<small>{period(e)}{mine?' · '+states[e.state]:''}</small></span>{i===index?<Check/>:<ChevronRight/>}</button></li>)}</ol></Sheet>}
 {modal==='photo'&&book&&<Sheet title={book.profile.name} wide close={()=>show('')}><img alt={book.alt} src={book.photo}/><small>Photographie · {book.credit}</small></Sheet>}
 {mine&&modal==='transfer'&&<Transfer journal={journal} save={async next=>{if(!await change(next))return false;mark(next.entries[0]?.id);return true}} close={()=>show('')} locked={locked} preview={toggleReader}/>}
 {studio&&editing&&<Editor initial={editing} rows={rows} checkpoint={v=>change({...journal,work:v},true)} save={async v=>{
   if(!await change(put(journal,v)))return false;edit(undefined);mark(v.id);return true;
 }} leave={async keep=>{if(!keep&&journal.work&&!await change({entries:rows},true))return false;edit(undefined);return true}}/>}
 </main>;
}

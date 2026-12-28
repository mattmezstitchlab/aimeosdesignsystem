import {lazy,Suspense,useState} from 'react';
import {Download,Eye,Upload} from 'lucide-react';
import {portal} from '../edition';
import {download} from '../settings';
import {useWorkshop} from '../wedding/context';
import {fileOf,forReader,weight,type Journal} from './model';
import {readingCopy,inspect,merge} from './exchange';
import {Sheet} from './Media';

const Private=portal?lazy(()=>import('./PrivateCopy')):null;
export function Transfer({journal,save,preview,close,locked}:{journal:Journal;save:(data:Journal)=>Promise<boolean>;preview:()=>void;close:()=>void;locked:boolean}){
 const {project,busy}=useWorkshop();
 const [incoming,see]=useState<Journal>(),[err,warn]=useState(''),[reading,wait]=useState(false),[confirmed,confirm]=useState(false);
 const [mode,pick]=useState<'merge'|'replace'|'drafts'>('merge');
 const exported=forReader(journal);
 const archive=()=>download('parcours-aime.json',fileOf(project,journal));
 const checked=(s:string)=>{try{see(inspect(s,project.id));pick('merge');confirm(false);warn('')}catch{warn('Fichier incorrect, doublon, média illisible ou lien non autorisé. Aucun chapitre remplacé.')}};
 const drafts=incoming?.entries.filter(e=>e.state==='draft');
 async function apply(){
   if(!incoming||busy||reading||locked||!confirmed)return;
   try{
     const target=mode==='replace'?incoming:merge(journal,mode==='drafts'?{entries:drafts??[]}:incoming);
     if(mode!=='replace'&&target.entries.length===journal.entries.length&&!!target.work===!!journal.work)throw Error('Aucune nouveauté : ces identifiants existent déjà.');
     if(mode==='replace'&&(journal.entries.length||journal.work))archive();
     if(await save(target))close();else warn('Restauration refusée. Vérifiez la révision du projet.');
   }catch(e){warn(e instanceof Error?e.message:'Restauration impossible.')}
 }
 return <Sheet title="Sauvegarde et restauration" close={close}>
  <div className="life-form"><div><h3>Ma version modifiable</h3><p>Sauvegarde privée en clair, avec les brouillons, les archives et les pièces de ce parcours. Les documents de ME restent dans la capsule.</p>
   <button className="book-chip" onClick={archive}><Download/>Exporter le JSON · {(weight(journal)/1e6).toLocaleString('fr-FR',{maximumFractionDigits:2})} Mo</button></div>
   <div><h3>Copie de lecture</h3><p>{exported.length} chapitre(s) autorisé(s). Pas de publication. Relisez les noms et les crédits avant de partager le fichier.</p><div className="life-tools"><button className="book-chip" onClick={preview}><Eye/>Prévisualiser</button><button className="book-chip" disabled={!exported.length} onClick={()=>download('parcours-lecture.html',readingCopy(exported),'text/html;charset=utf-8')}><Download/>Exporter la lecture</button></div></div>
   {!locked&&<div><h3>Restaurer sur cet appareil</h3><p>JSON Parcours ou HTML modifiable d’origine. Seules les données des chapitres seront lues. Tous les liens de partage sont désactivés à la reprise.</p>
    <label className="book-chip life-file"><Upload/>Choisir ma sauvegarde<input type="file" accept=".html,.json" aria-label="Importer mon parcours" disabled={reading} onChange={async e=>{
      const f=e.target.files?.[0];e.target.value='';if(!f)return;see(undefined);warn('');wait(true);
      try{if(f.size>12500000)throw Error();checked(await f.text())}catch{warn('Fichier illisible ou supérieur à 12,5 Mo.')}finally{wait(false)}
    }}/></label></div>}
   {Private&&!locked&&<Suspense fallback={<small>Accès au portail…</small>}><Private project={project.id} raw={fileOf(project,journal)} restore={checked}/></Suspense>}
   {reading&&<p role="status">Lecture de la sauvegarde…</p>}
   {incoming&&!locked&&<div className="life-incoming"><b>{incoming.entries.length} chapitre(s) dont {drafts?.length} brouillon(s){incoming.work?' et une saisie en cours':''}</b>
     <label>Mode de restauration<select value={mode} onChange={e=>{pick(e.target.value as typeof mode);confirm(false)}}><option value="merge">Ajouter les identifiants manquants</option>{!!drafts?.length&&<option value="drafts">Ajouter seulement les brouillons manquants</option>}<option value="replace">Remplacer après téléchargement d’une sauvegarde</option></select></label>
     <label className="life-tick"><input type="checkbox" checked={confirmed} onChange={e=>confirm(e.target.checked)}/>Je suis autorisé à reprendre ce contenu privé dans cet espace.</label>
     <button className="ink-button" disabled={busy||!confirmed} onClick={()=>void apply()}>Restaurer ce parcours</button>
   </div>}
   {err&&<p role="alert">{err}</p>}
  </div>
 </Sheet>;
}

import {useState} from 'react';
import {createClient} from '@supabase/supabase-js';
import {sealAimeArchive,openAimeArchive} from '../agentic/services/portableArchive';

// Seulement si le responsable du portail a activé son service de comptes.
export default function PrivateCopy({project,raw,restore}:{project:string;raw:string;restore:(v:string)=>void}){
 const [password,enter]=useState(''),[error,warn]=useState(''),[waiting,wait]=useState(false);
 const [copy,read]=useState<{revision:string|null;archive?:string}>();
 async function request(method:string,archive?:string){
   const client=createClient(import.meta.env.VITE_SUPABASE_URL,import.meta.env.VITE_SUPABASE_ANON_KEY,{auth:{autoRefreshToken:false,detectSessionInUrl:false}});
   const {data:{session}}=await client.auth.getSession();
   if(!session)throw Error('Aucun compte rattaché. Sauvegarde locale uniquement.');
   const get=method==='GET';
   const res=await fetch('/api/parcours'+(get?'?project='+encodeURIComponent(project):''),{method,headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:get?undefined:JSON.stringify({project,revision:copy?.revision,archive}),cache:'no-store'});
   if(!res.ok)throw Error('Opération indisponible. Vérifiez votre compte et la version distante.');
   return res.json();
 }
 async function act(method:string){
   if(waiting)return;
   wait(true);warn('');
   try{
     if(method==='read'&&copy?.archive){restore(await openAimeArchive(copy.archive,password));return}
     if(method==='DELETE'&&!confirm('Supprimer seulement la copie chiffrée du serveur ?'))return;
     if(method!=='GET'){
      const archive=method==='DELETE'?undefined:await sealAimeArchive(raw,password);
      if(archive&&archive.length>3500000)throw Error('Copie supérieure à 3,5 Mo. Exportez le fichier sur votre appareil.');
      await request(method,archive);
     }
     read(await request('GET'));
   }catch(e){warn(e instanceof Error?e.message:'Serveur indisponible.')}
   finally{wait(false);enter('')}
 }
 return <details><summary>Copie chiffrée sur le portail · facultatif</summary><p>Un compte vérifié est nécessaire. Seule la copie de ce parcours sera transmise, chiffrée avant l’envoi. Aucune synchronisation en arrière-plan.</p>
  <button className="book-chip" disabled={waiting} onClick={()=>void act('GET')}>Vérifier ma copie</button>
  {copy&&<><label>Phrase secrète · 8 caractères au minimum<input type="password" autoComplete="off" value={password} onChange={e=>enter(e.target.value)}/></label>
  <div className="life-tools"><button className="book-chip" disabled={waiting||password.length<8} onClick={()=>void act(copy.revision?'PUT':'POST')}>{copy.revision?'Remplacer la copie chiffrée':'Envoyer cette copie chiffrée'}</button>
   {copy.revision&&<><button className="book-chip" disabled={waiting||password.length<8} onClick={()=>void act('read')}>Relire ma copie</button><button className="book-text" disabled={waiting} onClick={()=>void act('DELETE')}>Supprimer du serveur</button></>}
  </div></>}{waiting&&<p role="status">Lecture…</p>}{error&&<p role="alert">{error}</p>}
 </details>;
}

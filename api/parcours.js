import supabase from './db-client.js';
import {createHash,randomUUID} from 'node:crypto';

// La biographie est publique ; une copie personnelle facultative n’est accessible
// qu'au titulaire authentifié. Jamais d'accès par prénom, rôle ou projet seul.
const bucket='aime-parcours-prive';
function sealed(value){
  if(typeof value!=='string'||value.length>3500000)return false;
  try{
    const env=JSON.parse(value);
    return env.kind==='aime-archive'&&env.version===1&&env.iterations===120000&&env.cipher==='AES-GCM'&&
      Object.keys(env).every(k=>['kind','version','product','createdAt','kdf','iterations','cipher','salt','iv','data'].includes(k))&&
      [env.salt,env.iv,env.data].every(v=>typeof v==='string'&&/^[A-Za-z0-9+/]+=*$/.test(v));
  }catch{return false}
}
export default async function handler(req,res){
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  res.setHeader('Cache-Control','private, no-store');
  try{
    if(req.method==='GET'&&req.query.id==='fondateur'){
      const {data,error}=await supabase.from('aime_monde').select('publication').eq('id','parcours').single();
      const p=data?.publication;
      if(error||p?.events?.length!==14||p.events.some(e=>e.draft||e.hidden||e.private||e.state))throw Error();
      res.setHeader('Cache-Control','public, max-age=300');
      return res.status(200).json(p);
    }
    if(!['GET','POST','PUT','DELETE'].includes(req.method))return res.status(405).json({error:'Méthode inconnue.'});
    const token=req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1];
    if(!token)return res.status(401).json({error:'Compte requis.'});
    const {data:{user},error:denied}=await supabase.auth.getUser(token);
    if(denied||!user||user.role!=='authenticated'||user.app_metadata?.aime_verified_human!==true)return res.status(403).json({error:'Compte non rattaché.'});
    const project=req.method==='GET'?req.query.project:req.body?.project;
    if(typeof project!=='string'||!/^[a-zA-Z0-9_-]{1,120}$/.test(project))return res.status(400).json({error:'Espace inconnu.'});
    const id=createHash('sha256').update(user.id+':'+project).digest('hex');
    const query=()=>supabase.from('aime_vivant_copies');
    const {data:row,error}=await query().select('revision').eq('user_id',user.id).eq('id',id).maybeSingle();
    if(error)throw error;
    const store=supabase.storage.from(bucket),path=revision=>user.id+'/'+revision+'.bin';
    if(req.method==='GET'){
      if(!row)return res.status(200).json({revision:null});
      const f=await store.download(path(row.revision));
      if(f.error||!f.data)throw Error();
      return res.status(200).json({revision:row.revision,archive:await f.data.text()});
    }
    const conflict=()=>res.status(409).json({error:'Copie différente. Actualisez avant de continuer.'});
    const previous=row?.revision;
    if(req.method==='POST'?!!row:!row||previous!==req.body?.revision)return conflict();
    const scoped=q=>q.eq('user_id',user.id).eq('id',id).eq('revision',previous).select('revision').maybeSingle();
    if(req.method==='DELETE'){
      const result=await scoped(query().delete());
      if(result.error)throw result.error;
      if(!result.data)return conflict();
      const removed=await store.remove([path(previous)]);
      if(removed.error)throw removed.error;
      return res.status(200).json({ok:true});
    }
    const archive=req.body.archive;
    if(!sealed(archive))return res.status(400).json({error:'Copie chiffrée attendue, 3,5 Mo maximum.'});
    const revision=randomUUID();
    const file=await store.upload(path(revision),Buffer.from(archive),{contentType:'application/octet-stream',upsert:false});
    if(file.error)throw file.error;
    const result=previous?await scoped(query().update({revision})):await query().insert({id,user_id:user.id,revision}).select('revision').single();
    if(result.error||!result.data){
      await store.remove([path(revision)]);
      if(result.error&&result.error.code!=='23505')throw result.error;
      return conflict();
    }
    if(previous){const removed=await store.remove([path(previous)]);if(removed.error)throw removed.error}
    return res.status(previous?200:201).json(result.data);
  }catch{return res.status(503).json({error:'Copie indisponible. La mémoire locale est conservée.'})}
}

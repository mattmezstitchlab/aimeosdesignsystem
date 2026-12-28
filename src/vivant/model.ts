import {z} from 'zod';
import {portal} from '../edition';
import {publication,type Profile} from '../monde/data';
import type {Project} from '../wedding/local';

export const origins=['Récit personnel','Biographie','Publication','Témoignage','Document','À documenter'] as const;
export const checks=['Déclaré','Source citée','À confirmer','Contrôlé par l’auteur'] as const;
export const states={draft:'Brouillon privé',active:'Conservé',hidden:'Masqué',archived:'Archivé'};
export const details={place:'Lieu',people:'Personnes',groups:'Organisations',skills:'Compétences acquises',work:'Réalisations',services:'Prestations',awards:'Distinctions',testimony:'Témoignages'};
export type Detail=keyof typeof details;
export const detailKeys=Object.keys(details) as Detail[];
export const text=(n:number)=>z.string().max(n);
const id=z.string().regex(/^[A-Za-z0-9_-]{1,100}$/);
export function validURL(s:string){
  try{const v=new URL(s);return /^https?:\/\//i.test(s)&&!!v.hostname&&!v.username&&!v.password&&!/[\s<>]/.test(s)}catch{return false}
}
export const isDay=(s:string)=>!s||(/^\d\d\d\d-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().startsWith(s)&&s<=new Date().toISOString().slice(0,10));
const source=z.strictObject({label:text(180),url:text(1500),consulted:text(10).default('')});
export type Citation=z.infer<typeof source>;
// Les bits du premier octet de taille font varier la fin du préfixe base64 WebM.
// Comparer les octets du conteneur, pas les caractères de sa représentation.
export const formats={'image/jpeg':'\xff\xd8\xff','image/png':'\x89PNG\r\n\x1a\n','image/webp':'RIFF','application/pdf':'%PDF-','video/mp4':'ftyp','video/webm':'\x1a\x45\xdf\xa3'};
export function validMedia(value:string){
  if(typeof value!=='string'||value.length>8100000)return false;
  const match=value.match(/^data:([\w/+.-]+);base64,/);if(!match||!Object.hasOwn(formats,match[1]))return false;
  const body=value.slice(match[0].length),kind=match[1] as keyof typeof formats;
  if(body.length<12||body.length%4||body.length>(kind.startsWith('video/')?8000000:4000000)||!/^[a-zA-Z0-9+/]+={0,2}$/.test(body))return false;
  try{
    const head=atob(body.slice(0,24));
    return head.startsWith(formats[kind],kind==='video/mp4'?4:0)&&(kind!=='image/webp'||head.slice(8,12)==='WEBP');
  }catch{return false}
}
const asset=z.strictObject({name:text(140),data:z.string().refine(validMedia),credit:text(240),share:z.boolean()});
export type Asset=z.infer<typeof asset>;
const brief=text(600).default('');
const strings=z.array(id).max(80).default([]);
const entry=z.strictObject({
 id,date:text(80),approx:z.boolean().default(false),title:text(150),story:text(5000),origin:z.enum(origins),check:z.enum(checks),
 state:z.enum(['draft','active','hidden','archived']),reader:z.boolean().default(false),connect:z.boolean().default(false),
 archivedFrom:z.enum(['draft','active','hidden']).optional(),
 place:brief,people:brief,groups:brief,skills:brief,work:brief,services:brief,awards:brief,testimony:text(1400).default(''),
 citations:z.array(source).max(12).default([]),media:z.array(asset).max(8).default([]),docs:strings,offers:strings,links:strings,
});
export type Chapter=z.infer<typeof entry>;
// Une saisie peut pointer uniquement vers les pièces du chapitre en cours de modification.
// La copie du brouillon ne doit pas doubler le poids d'une vidéo déjà conservée.
const workingAsset=asset.extend({data:z.union([z.string().regex(/^piece:[0-7]$/),asset.shape.data])});
const working=entry.extend({media:z.array(workingAsset).max(8).default([])});
const shell=z.strictObject({entries:z.array(entry).max(250),work:working.optional()});
export type Journal=z.infer<typeof shell>;
export function resumeWork(j:Journal):Chapter|undefined{
 const w=j.work;if(!w)return;
 const old=j.entries.find(e=>e.id===w.id);
 return {...w,media:w.media.map(a=>{
   if(!a.data.startsWith('piece:'))return a;
   const original=old?.media[Number(a.data.slice(6))];
   if(!original)throw Error('Pièce du brouillon introuvable.');
   return {...a,data:original.data};
 })};
}
export const fresh=(key:string):Chapter=>entry.parse({id:key,date:'',title:'',story:'',origin:'Récit personnel',check:'Déclaré',state:'draft'});
export const visible=(v:Chapter)=>v.state==='active'&&v.reader;
export const linked=(v:Chapter)=>v.state==='active'&&v.connect;
export const period=(v:Chapter)=>(v.approx?'Vers ':'')+(v.date||'Période à préciser');
export const nameOf=(v:Chapter)=>v.title.trim()||'Chapitre à compléter';
export const weight=(j:Journal)=>new Blob([JSON.stringify(j)]).size;
export const limit=12000000;
export function issue(v:Chapter){
  if(v.state!=='draft'&&!(v.state==='archived'&&v.archivedFrom==='draft')&&(!v.date.trim()||!v.title.trim()||!v.story.trim()))return 'Ajoutez une période, un titre et un récit ou conservez ce chapitre en brouillon.';
  if(v.citations.some(c=>c.url&&!validURL(c.url)||!isDay(c.consulted)))return 'Vérifiez les adresses http ou https et les dates de consultation.';
  if(v.check==='Source citée'&&!v.citations.length)return 'Citez la source ou indiquez que le récit reste à confirmer.';
  if(v.check==='Contrôlé par l’auteur'&&!v.citations.some(c=>c.consulted&&c.url)&&!v.media.some(m=>m.data.startsWith('data:application/pdf'))&&!v.docs.length)return 'Ajoutez un document ou une référence datée pour indiquer votre contrôle.';
  if(v.citations.some(c=>!c.label.trim()&&!c.url))return 'Nommez la source ou retirez la ligne vide.';
  if(v.state!=='active'&&(v.reader||v.connect))return 'Seuls les chapitres conservés peuvent être reliés ou inclus dans une lecture.';
  if(v.media.some(a=>a.share&&(!a.credit.trim()||a.data.startsWith('data:application/'))))return 'Décrivez et créditez les médias choisis pour la lecture. Les documents restent privés.';
}
export function parseJournal(data:unknown):Journal{
  const j=shell.parse(data),ids=new Set(j.entries.map(e=>e.id));
  if(ids.size!==j.entries.length||j.entries.some(e=>issue(e)||e.links.some(k=>k===e.id||!ids.has(k))))throw Error('Chronologie invalide ou identifiants en double.');
  const w=resumeWork(j);
  if(w){
    const old=j.entries.find(e=>e.id===w.id);
    if(!old&&j.entries.length===250||w.links.some(k=>k===w.id||!ids.has(k)))throw Error('Brouillon incompatible avec ce parcours.');
    j.work={...w,media:w.media.map(a=>{
      const index=old?.media.findIndex(item=>item.data===a.data)??-1;
      return index<0?a:{...a,data:'piece:'+index};
    })};
  }
  if(weight(j)>limit)throw Error('Limite du parcours : 12 Mo avec les fichiers encodés. Retirez un média.');
  return j;
}
// Une sauvegarde ne vaut pas autorisation de lecture, même sur le même appareil.
export function resetRights(j:Journal,detach=false):Journal{
  const privateEntry=(e:Chapter):Chapter=>({...e,connect:false,reader:false,media:e.media.map(a=>({...a,share:false})),
    ...(detach?{docs:[],offers:[],check:e.check==='Contrôlé par l’auteur'?'À confirmer':e.check}:{})});
  return {entries:j.entries.map(privateEntry),...(j.work?{work:privateEntry(j.work)}:{})};
}
export function forReader(j:Journal):Chapter[]{
  const ok=j.entries.filter(visible);
  return ok.map((e,i)=>({...e,id:'lecture-'+(i+1),docs:[],offers:[],links:[],
    media:e.media.filter(a=>a.share&&!a.data.startsWith('data:application/')).map(a=>({...a,name:''}))}));
}
export function remove(j:Journal,id:string):Journal{
  const clean=(e:Chapter)=>({...e,links:e.links.filter(k=>k!==id)});
  return {entries:j.entries.filter(e=>e.id!==id).map(clean),...(j.work&&j.work.id!==id?{work:clean(j.work)}:{})};
}
export function move(j:Journal,id:string,direction:number){
 const entries=j.entries.slice(),i=entries.findIndex(e=>e.id===id),to=i+direction;
 if(i<0||to<0||to>=entries.length)return j;
 entries.splice(to,0,...entries.splice(i,1));return {...j,entries};
}
export function put(j:Journal,e:Chapter):Journal{
  return {entries:j.entries.some(v=>v.id===e.id)?j.entries.map(v=>v.id===e.id?e:v):[...j.entries,e]};
}
export function fileOf(p:Project,j:Journal){return JSON.stringify({format:'aime-parcours-v1',space:p.id,journal:j})}
const proof=z.strictObject({label:text(180),url:text(1500).refine(validURL),consulted:z.null()});
const record=z.strictObject({title:text(150),date:text(80),story:text(5000),origin:z.enum(origins),refs:z.array(text(40)),place:brief,people:brief,groups:brief,skills:brief,work:brief,services:brief,awards:brief});
const header=z.strictObject({title:text(150),quote:text(500),roles:text(240),photo:z.literal('/identites/matt-mez-parcours.webp'),alt:text(200),credit:text(120),proofs:z.record(id,proof),events:z.array(record).length(14)});
export function readFounder(json:unknown,profile:Profile){
  const {events,proofs,...meta}=header.parse(json);
  const entries=events.map(({refs,...r},i)=>{
    const citations=refs.map(key=>{
      const src=key.startsWith('fiche:')?profile.proofs[key.slice(6)]:proofs[key];
      if(!src?.url||!validURL(src.url))throw Error('Référence absente.');
      return {label:src.label,url:src.url,consulted:''};
    });
    return entry.parse({...r,id:'source-'+(i+1),state:'active',check:citations.length?'Source citée':'Déclaré',reader:true,connect:true,citations});
  });
  return {...meta,profile,entries};
}
export type Founder=ReturnType<typeof readFounder>;
export async function getFounder(signal:AbortSignal){
  const read=async(url:string)=>{
    const r=await fetch(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(5200)])});
    if(!r.ok)throw Error();return r.json();
  };
  const info=await publication('sax',signal);
  if(!('reviews' in info.data))throw Error();
  let offline=info.offline;
  if(portal||import.meta.env.VITE_PUBLICATIONS==='oui'){
    try{return {book:readFounder(await read('/api/parcours?id=fondateur'),info.data),offline}}catch{if(signal.aborted)throw Error();offline=true}
  }
  return {book:readFounder(await read('/monde/parcours.json'),info.data),offline};
}

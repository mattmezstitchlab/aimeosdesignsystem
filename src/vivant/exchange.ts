import {fresh,parseJournal,resetRights,validURL,validMedia,period,nameOf,details,detailKeys,origins,formats,type Chapter,type Asset,type Journal} from './model';

export function fromHTML(raw:string):Journal{
  // N'instancier ni document, ni script, ni image distante. Le bloc JSON de données est le seul élément admis.
  const blocks=Array.from(raw.matchAll(/<script\s+id="chapters"\s+type="application\/json"(?:\s+data-uid="[0-9]+")?\s*>([\s\S]*?)<\/script\s*>/gi));
  if(blocks.length!==1)throw Error('Bloc de chapitres absent ou ambigu.');
  const data=JSON.parse(blocks[0][1]);
  if(!Array.isArray(data)||data.length>250)throw Error('Liste de chapitres invalide.');
  return parseJournal({entries:data.map((r:unknown,i:number)=>{
    if(!Array.isArray(r)||r.length<4||r.length>11||!r.every((v,j)=>j===8?typeof v==='boolean':typeof v==='string')||!origins.includes(r[3]))throw Error('Chapitre non reconnu.');
    const citations=[4,9].filter(j=>r[j]||r[j+1]).map(j=>({label:r[j]||'Source',url:r[j+1]||'',consulted:''}));
    return {...fresh('import-'+(i+1)),date:r[0],title:r[1],story:r[2],origin:r[3],citations,check:citations.length?'Source citée':r[8]?'À confirmer':'Déclaré',
      state:r[8]?'draft':'active',media:r[6]?[{data:r[6],credit:r[7]||'',name:'Photo',share:false}]:[]};
  })});
}
export function inspect(raw:string,space:string):Journal{
  if(raw.length>12500000)throw Error('Fichier trop volumineux.');
  if(raw.trimStart().startsWith('<'))return fromHTML(raw);
  const x=JSON.parse(raw);
  if(x?.format!=='aime-parcours-v1'||typeof x.space!=='string')throw Error('Ce fichier n’est pas une sauvegarde Parcours.');
  return resetRights(parseJournal(x.journal),x.space!==space);
}
export function merge(old:Journal,received:Journal){
  const keys=new Set(old.entries.map(e=>e.id));
  const added=received.entries.filter(e=>!keys.has(e.id));
  const kept=new Set(added.map(e=>e.id));
  return parseJournal({entries:[...old.entries,...added.map(e=>({...e,links:e.links.filter(k=>kept.has(k))}))],work:old.work??(received.work&&!keys.has(received.work.id)?{...received.work,links:received.work.links.filter(k=>kept.has(k))}:undefined)});
}
export async function assetOf(file:File):Promise<Asset>{
  if(!Object.hasOwn(formats,file.type)||file.size>(file.type.startsWith('video/')?6000000:3000000))throw Error('Choisissez un JPEG, PNG, WebP ou PDF de 3 Mo maximum, ou une vidéo MP4 ou WebM de 6 Mo maximum.');
  const data=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(Error('Fichier illisible.'));reader.readAsDataURL(file)});
  if(!validMedia(data))throw Error('Le format et le contenu du fichier ne correspondent pas.');
  if(file.type.startsWith('image/')){
    const bitmap=await createImageBitmap(file);const large=bitmap.width*bitmap.height>35000000;bitmap.close();
    if(large)throw Error('La photo dépasse 35 mégapixels.');
  }
  return {name:file.name.slice(0,140),credit:'',data,share:false};
}
const esc=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
// Construction par liste blanche depuis la projection, jamais par clonage du DOM de l'éditeur.
export function readingCopy(rows:Chapter[]){
  return `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; media-src data:"><title>Parcours · AIME®</title><style>body{background:#fffefa;color:#142536;max-width:720px;margin:auto;padding:6%;font:17px/1.6 system-ui;overflow-wrap:anywhere}h1,h2{font:normal 2em/1.1 Georgia}article{border-top:1px solid #bbc6cc;padding-block:2em}p{white-space:pre-wrap}a,small{color:#3e5c71}img,video{max-width:100%;border-radius:15px}figure{margin:20px 0}</style><header>AIME®<h1>Parcours</h1></header>`+rows.filter(e=>e.state==='active'&&e.reader).map(e=>`<article><small>${esc(period(e))}</small><h2>${esc(nameOf(e))}</h2><p>${esc(e.story)}</p>`+
  e.media.filter(a=>a.share&&validMedia(a.data)&&!a.data.startsWith('data:application/')).map(a=>`<figure>${a.data.startsWith('data:image/')?`<img src="${a.data}" alt="${esc(a.credit)}">`:`<video controls src="${a.data}"></video>`}<figcaption>${esc(a.credit)}</figcaption></figure>`).join('')+
  detailKeys.filter(k=>e[k]).map(k=>`<p><b>${details[k]}</b> · ${esc(e[k])}</p>`).join('')+`<small>${esc(e.origin)} · ${esc(e.check)}</small>`+e.citations.map(c=>`<p>${validURL(c.url)?`<a target="_blank" rel="noreferrer noopener" href="${esc(c.url)}">${esc(c.label||c.url)}</a>`:esc(c.label)}${c.consulted?' · '+esc(c.consulted):''}</p>`).join('')+'</article>').join('')+'</html>';
}

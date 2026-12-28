import {normalizeWords} from '../agentic/engine/axes';
import type {Chapter} from './model';

// Les clés sont celles des couches du Studio. Une relation est une projection, pas une copie de la pièce.
export const layers={
  parcours:['ME','Parcours'],acquis:['ME','Acquis'],documents:['ME','Preuves'],identite:['ME','Identité'],
  projets:['+','Projets'],connexions:['+','Rencontres'],organisation:['+','Collectifs'],
  possibilites:['AI','Portfolio'],services:['AI','Prestations'],mobilisables:['AI','Compétences'],talents:['AI','Talents'],formules:['AI','Capacités'],
} as const;
export type Layer=keyof typeof layers;
export const keys=Object.keys(layers) as Layer[];
export const split=(s:string)=>s.split(/[,;\n]/).map(v=>v.trim()).filter(Boolean);
const unique=(terms:string[])=>Array.from(new Map(terms.map(k=>[normalizeWords(k),k])).values());
export function edges(e:Chapter,context?:Chapter[]){
  const graph=new Map<Layer,string>();
  if(!e.connect||e.state!=='active')return graph;
  graph.set('parcours','Le récit et sa période appartiennent à ce chapitre de ME.');
  graph.set('identite','Cette expérience est rattachée à cette capsule, sans déduction d’identité.');
  if(e.skills){
    graph.set('acquis','Savoir-faire déclaré : '+e.skills+'.');
    graph.set('mobilisables','Compétences citées dans cette expérience : '+e.skills+'. Aucun ajout automatique à l’annuaire.');
    graph.set('talents','Ce chapitre illustre le savoir-faire « '+e.skills+' ».');
  }
  if(e.citations.length||e.media.length||e.docs.length||e.testimony)graph.set('documents',[
    e.citations.length?'Références : '+e.citations.map(c=>c.label||c.url).join(', ')+'.':'',
    e.media.length||e.docs.length?'Pièces rattachées au chapitre : '+(e.media.length+e.docs.length)+'.':'',
    e.testimony?'Témoignage fourni par l’auteur.':'',
    e.skills&&(e.docs.length||e.media.some(a=>a.data.startsWith('data:application/')))?'Le justificatif est associé au savoir-faire déclaré, sans certification.':''
  ].filter(Boolean).join(' '));
  if(e.services||e.offers.length)graph.set('services',(e.services?'Contexte de prestation : '+e.services+'. ':'Prestation reliée par son identifiant dans AI. ')+(e.testimony?'L’avis est une source de la prestation. ':'')+'Aucune réservation.');
  if(e.work||e.awards||e.media.some(a=>!a.data.startsWith('data:application/')))graph.set('possibilites',e.work||e.awards||'Média choisi pour illustrer cette expérience.');
  const connection=context?context.some(t=>t.state==='active'&&t.connect&&t.id!==e.id&&(e.links.includes(t.id)||t.links.includes(e.id))):!!e.links.length;
  if(e.people||connection||e.groups)graph.set('connexions',([e.people,e.groups].filter(Boolean).join(' · ')||'Chapitres reliés')+' · mise en relation dans cette mémoire, sans invitation.');
  if(e.groups)graph.set('organisation','Organisation mentionnée : '+e.groups+'. Aucun mandat conféré.');
  if(e.work||e.groups)graph.set('projets',e.work||'Organisation de référence : '+e.groups+'.');
  if(e.services&&e.skills||e.skills&&e.work)graph.set('formules','Le + rapproche cette expérience des savoir-faire cités pour préparer une activité. Rien n’est exécuté.');
  return graph;
}
export function through(rows:Chapter[],index:number){
 const slice=rows.slice(0,index+1).filter(e=>e.connect&&e.state==='active');
 return {seen:new Set(slice.flatMap(e=>Array.from(edges(e,slice).keys()))),skills:unique(slice.flatMap(e=>split(e.skills))),partners:unique(slice.flatMap(e=>[...split(e.people),...split(e.groups)]))};
}
const patterns:Record<string,RegExp>={
 'Saxophone':/saxo/, 'Composition':/composi|ecrit .*musique/,'Interprétation musicale':/concert|musici|pianist|saxo|guitar|violon|\bdj\b/,
 'Graphisme':/graphis|affiche|visuel|illustrat|logo/,'Conception UX/UI':/ux|interface|webdesign/,'Photographie':/photogra|portrait/,
 'Organisation d’événements':/festival|defile|organisation|evenement|coordonne/,'Animation d’ateliers':/atelier|animati/,
 'Coordination associative':/benevol|presiden|associati|solidair/,'Transmission':/enseign|generation|formation|transmi/,
 'Cuisine':/cuisin|menu|restaurant|traiteur/,'Gestion de projet':/projet|pilotage|coordination/,'Écriture':/memoire|redaction|auteur|roman/,
};
const tokens=(v:string)=>new Set(normalizeWords(v).split(/[^a-z0-9]+/).filter(k=>k.length>4&&!['notre','cette','apres','avant','entre','avec','formation','premiere'].includes(k)));
const same=(a:string,b:string)=>!!a.trim()&&normalizeWords(a)===normalizeWords(b);
export function examine(e:Chapter,rows:Chapter[]){
 const sample=normalizeWords([e.title,e.story,e.work,e.services].join(' '));
 const ideas=Object.entries(patterns).flatMap(([label,rx])=>{
   const hint=sample.match(rx);if(!hint||split(e.skills).some(t=>same(t,label)))return [];
   return [{label,why:sample.slice(hint.index).split(/\s/)[0].replace(/[^a-z0-9]/g,'')}];
 });
 const gaps:string[]=[];
 if(!e.title.trim())gaps.push('Intitulé à préciser.');
 if(!e.date||/preciser|definir/.test(normalizeWords(e.date)))gaps.push('Période à préciser.');
 if(!e.story.trim())gaps.push('Récit manquant.');
 const pdf=e.media.filter(m=>m.data.startsWith('data:application/'));
 if(!e.docs.length&&!pdf.length&&/diplom|certificat/.test(sample))gaps.push('Diplôme ou justificatif non joint.');
 if(!e.citations.length&&!e.docs.length&&!pdf.length)gaps.push('Aucune référence ni pièce justificative jointe.');
 if(e.citations.some(c=>c.url&&!c.consulted))gaps.push('Date de consultation non renseignée.');
 if(e.media.some(m=>!m.credit.trim()))gaps.push('Crédit ou description du média à ajouter.');
 if(e.testimony&&!e.citations.length)gaps.push('Origine du témoignage à documenter.');
 const related:{other:Chapter;why:string;warning:boolean}[]=[];
 const own=tokens(e.work+' '+e.title);
 for(const other of rows){
   if(other.id===e.id||!other.connect||other.state!=='active')continue;
   const title=same(e.title,other.title),date=same(e.date,other.date);
   const tag=split(e.skills).find(k=>split(other.skills).some(v=>same(v,k)));
   const contact=split(e.people+','+e.groups).find(k=>split(other.people+','+other.groups).some(v=>same(v,k)));
   const term=Array.from(tokens(other.work+' '+other.title)).find(t=>own.has(t));
   const ref=e.citations.find(c=>c.url&&other.citations.some(r=>r.url===c.url));
   const contradiction=title&&((!!e.date&&!!other.date&&!date)||(!!e.place&&!!other.place&&!same(e.place,other.place)));
   const why=contradiction?'Même titre, périodes ou lieux différents : contradiction possible':title&&date?'Même titre et même période : doublon possible':contact?'En commun : '+contact:term?'Réalisation proche : « '+term+' »':tag?'Compétence commune : '+tag:ref?'Même source : '+(ref.label||ref.url):'';
   if(why)related.push({other,why,warning:!!contradiction||title&&date});
 }
 return {ideas,gaps,related,proofs:e.docs.length+pdf.length};
}

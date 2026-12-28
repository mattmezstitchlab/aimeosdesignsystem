// Contrat de rédaction facultative, dérivé de compose.functions.ts. Pas de client de modèle dans le site.
import {normalizeWords} from '../../agentic/engine/axes';
import {euro} from '../../settings';
import type {Assessment} from './engine';
export const kinds={
  direction:'Direction artistique',theme:'Thème et ambiance',palette:'Palette',decor:'Décoration',paper:'Papeterie et faire-part',speech:'Discours',menu:'Menus',stage:'Scénographie',music:'Musique',site:'Site de mariage',programme:'Programme',photo:'Photographie',guests:'Accueil des invités'
};
export type Creation=keyof typeof kinds;
export function category(text:string):Creation{
  const s=normalizeWords(text);
  if(/papier|papeterie|invit|faire.part/.test(s))return 'paper';
  if(/musique|orchestre|playlist/.test(s))return 'music';
  if(/discours|toast|voeu/.test(s))return 'speech';
  if(/menu|repas/.test(s))return 'menu';
  if(s.includes('scenographie'))return 'stage';
  if(/deco|fleur/.test(s))return 'decor';
  if(s.includes('site'))return 'site';
  if(s.includes('palette'))return 'palette';
  if(s.includes('photo'))return 'photo';
  return 'theme';
}
export type Proposal={title:string;body:string;palette:string;constraints:string[]};
export type Request={kind:Creation;brief:string;consent:true};
export type Connector=(request:Request,signal:AbortSignal)=>Promise<unknown>;
export function deterministicCreation(kind:Creation,brief:string,r:Assessment):Proposal{
  const idea=brief.trim()||'Une journée simple et chaleureuse';
  const palette=/italien|cinema/.test(normalizeWords(idea))?'Ivoire, rouge tomate, noir et or mat':'Crème, sauge et encre';
  const lines={direction:'Reprendre un même motif sur le papier, le linge et les panneaux de direction.',theme:'Décliner ce fil en trois temps : une entrée marquée par la lumière, un motif sur chaque table et un rappel au bal.',palette,
    decor:`Prévoir ${r.tables||'des'} centres bas qui laissent les convives se voir. Tester la lumière et la hauteur sur une table.`,
    paper:'Recto : « Une journée à partager ». Verso : les prénoms, la date, le lieu et la date de réponse. Vérifier le contraste sur une épreuve papier.',
    speech:'« Nous nous souviendrons longtemps de votre présence. » Raconter un souvenir commun, remercier les proches et terminer par un souhait pour la suite.',
    menu:`Pour ${r.guests} convives prévus : velouté de saison, risotto aux herbes, fruits rôtis. Prévoir une alternative et vérifier régimes et allergènes avec le traiteur.`,
    stage:'Tracer une allée libre jusqu’à la cérémonie, baliser le repli et choisir un fond éclairé de côté pour les photos.',
    music:'Prévoir une entrée instrumentale, un duo acoustique pour le cocktail et un morceau de transition vers le bal. Confirmer les droits et le couvre-feu.',
    site:'Accueil : un mot des mariés. Puis programme autorisé, accès et réponse privée. Aucun nom d’invité ni adresse privée sur une page publique.',
    programme:'Présenter dans l’ordre l’accueil, la cérémonie, les photos et le dîner. N’indiquer que les horaires confirmés.',
    photo:'Préparer trois cadres : un détail du lieu, un portrait à l’ombre et un plan large. Obtenir les accords avant diffusion.',
    guests:'Préparer un accueil de plain-pied, un point de rendez-vous lisible et un contact pour les besoins particuliers.'};
  return {title:kinds[kind],body:`${idea}\n\n${lines[kind]}`,palette,constraints:[`Marge du plan : ${euro(r.margin)}. Aucun prix nouveau n’est inclus.`, 'Proposition de travail, à valider avec les personnes concernées.']};
}
const text=(value:unknown,max:number)=>typeof value==='string'&&value.trim().length>0&&value.length<=max;
export function validResponse(v:unknown):v is Proposal{
  if(!v||typeof v!=='object')return false;
  const p=v as Proposal;
  return Object.keys(p).length===4&&text(p.title,160)&&text(p.body,1200)&&text(p.palette,180)&&Array.isArray(p.constraints)&&p.constraints.length<=6&&p.constraints.every(t=>text(t,240));
}
export async function composeCreation(local:Proposal,kind:Creation,summary:string,consent:boolean,connect?:Connector){
  const fallback=(message:string)=>({proposal:local,source:'Proposition locale',message});
  if(consent!==true)return fallback('Sans accord : aucun envoi.');
  if(!text(summary,400)||!Object.hasOwn(kinds,kind))return fallback('Résumé absent ou trop long.');
  if(!connect)return fallback('Service non connecté. Rien n’a été transmis.');
  const control=new AbortController();let timer:ReturnType<typeof setTimeout>|undefined;
  try{
    const result=await Promise.race([connect({consent:true,kind,brief:summary.trim()},control.signal),new Promise<never>((_,reject)=>{timer=setTimeout(()=>{control.abort();reject(Error())},20000)})]);
    if(!validResponse(result)||JSON.stringify(result).length>20000)return fallback('Réponse non conforme, ignorée.');
    return {proposal:result,source:'Proposition assistée',message:'À relire avant de conserver.'};
  }catch{return fallback('Service indisponible. La proposition locale est conservée.')}
  finally{clearTimeout(timer)}
}

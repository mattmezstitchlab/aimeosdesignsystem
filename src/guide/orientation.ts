import {normalizeWords,wantsMarriageFile} from '../agentic/engine/axes';
import {weddingExamples} from '../reference/chapters';
import {suggestedKind} from '../intention/model';
import {guide,kinds} from '../settings';
import {destination} from './usage';

// Raccourcis de navigation uniquement : la phrase reste en mémoire, jamais dans
// l’adresse. Une demande précise passe avant le type de projet qui la contient.
type Choice={label:string;to:string;card:string;section:string;rank:number};
const words=(s:string)=>normalizeWords(s).replace(/[^a-z0-9+]+/g,' ').trim();
export function orient(input:string){
  const q=words(input).replace(/\bj ai\b/g,'j'),choices:Choice[]=[];
  if(!q&&input.trim())return [];
  if(wantsMarriageFile(input))return [{label:'Comprendre les limites du dossier mariage',to:guide+'/dossier/association',section:'Point zéro · Simulation',card:'',rank:1}];
  const terms=q.split(' ').filter(t=>t.length>=3&&!/^(une|des|pour|que|qui|les|mon|mes|sur|dans|nos|notre|veux|voudrais|souhaite|faire|comment|avec|est|son|ses|puis|peux|besoin|avoir|moi|aimerais|ajouter|creer|voir|trouver|modifier|organiser|gerer|jour|suis|savoir|tout|peut)$/.test(t));
  function link(label:string,to:string,match:boolean,rank:number,card='',section=''){
    const prefix=!match&&terms.some(t=>words(label+' '+card).split(' ').some(w=>w.startsWith(t)));
    if(!q||match||prefix)choices.push({label,to,card,section,rank:match?rank:0});
  }
  function layer(key:string,label:string,match:RegExp,rank=4){
    link(label,destination('capsule',key),match.test(q),rank,key);
  }
  function sheet(key:string,label:string,match:RegExp,rank=5){
    link(label,guide+'/dossier/'+key,match.test(q),rank,'','Dossier technique');
  }
  const kind=suggestedKind(input);
  const project=kind!=='personnelle'&&kind!=='projet'&&kind!=='mariage'?kind:undefined;
  const creating=/\b(organis|prepar|creer|commenc|planifi|lanc)\w* (?:mon|ma|notre|une?|le|la) (projet|evenement|fete|concert|anniversaire|entreprise|association|soiree|festival)\b/.test(q);
  // Dans « Notre mariage à Nantes, 82 invités », le nombre décrit le projet.
  const weddingPlan=/\b(organis|prepar|creer|commenc|planifi)\w* (?:de )?(?:mon|notre|un|le) mariage\b/.test(q)||
    /^(?:(mon|notre|nos|un|le) )?(mariage|noces|on se marie|je me marie|nous nous marions)\b.*\b\d+ (invites?|personnes?|convives?)\b/.test(q);
  const seek=/\b(cherch|recherch|trouv|besoin de|engag|contact|reserv)/.test(q);
  layer('identite','Créer ou modifier mon profil',/\b(identit|profils?\b|photos?\b|portrait|pseudo|prenom|nom\b|avatar|me presenter|mes informations|me\b$)|\b(ma|une|la) capsule\b|^capsule$/,2);
  link('Créer ou reprendre un projet',destination('projets')+(project?'/'+project:''),!!project||/\b(projets?|espaces?|reprendre|continuer)\b/.test(q),project&&creating?5:1,'page-projets',project?kinds[project]:'');
  layer('talents','Proposer un talent',/\b(talents?|savoir faire|aptitudes?)\b|^ai$/,seek?2:4);
  layer('services','Trouver un prestataire',/\b(prestataire|service|prestation|photographe|traiteur|musicien|saxophon|fleuriste|dj\b|artiste|partenaire|fournisseur)/,seek?7:3);
  link('Organiser mon mariage',destination('projets')+'/mariage',kind==='mariage',weddingPlan?5:2,'page-projets',kinds.mariage);
  link('Planifier un rendez-vous',destination('calendrier'),/\b(calend|agenda|rdv|rendez ?vous|horaire|planning|creneau|moment|programme|reunion|planifier une (date|rencontre)|emploi du temps)/.test(q),6,'page-calendrier');
  link('Sauvegarder ou restaurer mes données',destination('sauvegarde'),/\b(sauveg|sauver|restaur|export|recuper|copie|backup|chiffrer mes|changer d appareil|transferer|json|import.*(projet|donnees|capsule))/.test(q),8,'page-sauvegarde');
  layer('calendrier','Organiser ma journée',/\b(ma journee|calendrier personnel|agenda personnel)\b/,7);
  layer('acquis','Ajouter une compétence privée',/\b(acquis|competence|appris|diplome|qualification)/);
  layer('mobilisables','Choisir les compétences visibles',/\b(mobilis|visibl|partag|publi|activ|desactiv|affich|choisi|masqu)\w*.*\b(competence|talent)|\bcompetences? (visibl|mobilis)|\bpropos\w*.*\bcompetence/,7);
  layer('formules','Définir mes prestations et tarifs',/\b(formule|tarif|offre|prix|mes services|mes prestations)|\b(propos|creer|ajout|present)\w*.*\b(service|prestation)/,5);
  layer('connexions','Relier des capsules',/\b(connex|connect|collabor|particip|equipe|membres?|annuaire|lier|relier|associer|rejoindre|contact|reseau|rencontrer|trouver une? (personne|capsule))|\+$/,5);
  layer('possibilites','Rechercher un talent',/\b(possibilit|besoin|recherch|cherch|trouv|decouvr)\w*.*\b(talents?|competences?|quelqu un|savoir faire)|\bpossibilites?\b/,6);
  layer('organisation','Préciser mes objectifs et ressources',/\b(organisation|objectif|ressource|contrainte|intention|moyens)/);
  layer('parcours','Raconter mon parcours',/\b(parcours|experience|histoire|biographie|cv|recit|vie)\b/);
  layer('documents','Ajouter un document ou une note',/\b(document|fichier|note\b|notes\b|texte|archive|memoire)/,5);
  layer('preferences','Gérer les partages et la confidentialité',/\b(preference|confidential|coordonnee|autorisation|partag|prive|masquer|visibilite|disponibilite|qui (peut|voit)|acces a mes)/);
  layer('decisions','Noter une décision',/\b(decision|validation|valider|approuver|arbitrage)/,6);
  layer('simulations','Estimer les repas et les tables',/\b(repas|couverts?|simul\w* un changement|simulations?$|(combien|calcul|estim).*\b(tables?|invites?|personnes?|convives?))/,6);
  const learning=/\b(compren|fonctionn|a quoi sert|que fait|comment ca marche)/.test(q);
  link('Découvrir AIME® pas à pas',guide+'/etapes/1',learning||/\b(debut|commenc|decouvr|utiliser|aide|demarr|guide|pas a pas|aime\b|mode d emploi|conseil|perdu|ai [+] me)/.test(q),learning?3:1,'','Prise en main');
  link('Lire ou imprimer mon manuel',guide+'/manuel',/\b(manuel|imprim|pdf)/.test(q),4,'','Manuel personnel');
  link('Explorer les dessins techniques',guide+'/dossier',/\b(technique|dessin|design system|architecture|planche)/.test(q),4,'','Dossier technique');
  link('Découvrir les outils du mariage',guide+'/chapitres/3',/\b(outils?|instruments?|exemple de mariage|demo mariage)\b/.test(q),4,'','Pas à pas · Mariage');
  link('Suivre le jour J',guide+'/chapitres/6',/\bjour j\b/.test(q),7,'','Pas à pas · Mariage');
  link('Anticiper un retard',guide+'/exemples/essais',/\b(retard|imprevu|decalage|decaler)/.test(q),7,'','Exemple interactif · Mariage');
  sheet('navigation','Choisir une vue',/\b(navig|quelle vue|ou aller)/);
  sheet('tableau','Utiliser le tableau de bord',/\btableau de bord/);
  sheet('couches','Comprendre les couches',/\bcouches?\b/);
  sheet('cadran','Lire le cadran',/\bcadran\b/);
  sheet('atelier','Créer un visuel ou préparer une production',/\b(atelier|graphis|visuel|affiches?\b|logo|production|bougies?|fabrication|artisanat|impression)/,7);
  sheet('parcours','Explorer la mémoire vivante',/\b(memoire vivante|fondateur|chapitre de ma vie)/,6);
  sheet('essais','Comparer des scénarios',/\b(et si|essai|scenario|comparer|simul)/,3);
  sheet('projection','Présenter un projet en plein écran',/\b(projection|projeter|plein ecran)/);
  sheet('demande','Préparer une demande IA',/\b(demande (d |a l )?ia|prompt|intelligence artificielle)/);
  const phrase=` ${q} `;
  for(const example of weddingExamples){
    const key=words(example.id);
    const matches=phrase.includes(` ${key} `)||phrase.includes(` ${key.replace(/s$/,'')} `)||
      example.id==='invites'&&/\b(invit(er|ons|ez)|convive|rsvp|presences?)/.test(q)||example.id==='engagements'&&/\b(contrat|acompte|echeance)/.test(q)||
      example.id==='tables'&&/\b(placer|placement|repartir|places)\b/.test(q)||example.id==='pluie'&&/\bplan b\b/.test(q)||
      example.id==='faire-part'&&/\bfaire ?parts?\b/.test(q)||example.id==='mini-site'&&/\bmini ?sites?\b/.test(q);
    const rank=example.id==='tables'?5:example.id==='prestataires'||example.id==='talents'?2:4;
    link(example.title,guide+'/exemples/'+example.id,matches,rank,'','Exemple interactif · Mariage');
  }
  const results=choices.filter(c=>c.rank>0);
  return results.length?results.sort((a,b)=>b.rank-a.rank):choices;
}

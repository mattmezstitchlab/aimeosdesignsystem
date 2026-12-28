import {z} from 'zod';
import {library,parts,pilot,levels,checkReference,agents,angle,strokes,statuses,rules,url,type Library} from '../design-system/reference';
import {AGENT_ORDER} from '../agentic/data/demoWedding';
import {CAPABILITY_REGISTRY as operations,TRANSVERSAL_CAPABILITIES as engines,requiredTools,LIVING_MEMORY,MARRIAGE_FILE_GATE,type CapabilityDefinition} from '../agentic/engine/capabilities';
import {linksOf,toolName} from '../wedding/presentation';
import {sections} from '../wedding/brief/session';
import {sceneTrial,sourcesOf,shares} from '../capsules/model';
import {coordinate} from '../capsules/circle';
import {AIME_COLORS,PILLAR_LABELS} from '../agentic/design/tokens';
import {portal} from '../edition';
import {guide} from '../settings';
import {lessonReference} from './lessons';

// Seules ces destinations internes peuvent figurer dans la navigation. Une notice n’est jamais du code.
const extra={
 navigation:['recit','Découvrir AIME®'],tableau:['application/tableau/projet','Ouvrir le tableau de bord'],espaces:['studio/capsules','Voir mes espaces'],
 'jour-j':['application/jour-j','Ouvrir la journée'],essais:['application/tableau/projet','Essayer sur le tableau'],atelier:['application/atelier','Ouvrir l’Atelier'],
 parcours:['application/parcours','Ouvrir ma mémoire'],fiche:['application/fiche/matt-mez-sax','Voir la fiche artiste'],association:['application/le-monde-aime','Voir l’association'],
 projection:['application','Retrouver mon cadran'],sauvegarde:['application/sauvegarde','Mes sauvegardes'],donnees:['application/autorisations','Voir les autorisations'],demande:['design-system/capacites','Explorer les capacités'],
} as const;
const label=z.string().trim().min(1).max(320);
const notice=z.object({id:z.string().refine(k=>parts.safeParse(k).success||Object.hasOwn(extra,k)),position:z.number().int().positive(),groupe:label,nom:label,titre:label,
 statut:z.enum(['local','essai','bloque']),texte:label,gestes:z.array(label).min(2).max(4),limite:label,source:label,controle:label});
export type Notice=z.infer<typeof notice>;
export const states={local:'Fonctionnel',essai:'Simulation',bloque:'À construire'};
export type Book=Library & {notices:Notice[]};
export const pageLink=(id:string)=>'#/'+guide+'/dossier/'+id;
export const openPage=(id:string,subject?:string)=>{
 const part=parts.safeParse(id);
 if(part.success)return {href:url(part.data,subject),name:'Ouvrir la planche interactive'};
 const [path,name]=extra[id as keyof typeof extra];return {href:'#/'+path,name};
};
// Raccourcis explicites, sans identifiant de projet ni commande de modification.
export const related:Record<string,Record<string,string>>={
 flux:{'Connexions du projet':'application/connexions'},
 capsule:{'Personnaliser ma capsule':'studio','Apparence':'studio/apparence','Réglages avancés':'ingenierie'},
 couches:{'Mes cercles':'application/couches'},
 cadran:{'Outils du projet':'application/menu'},
 navigation:{'Ma capsule':guide,'Nouvelle intention':'accueil','Pas à pas':guide+'/etapes/1','Manuel personnel':guide+'/manuel','Laboratoire':'design-system'},
 tableau:{'Choisir un espace':'studio/capsules'},
 espaces:{'Identité et partages':'studio/identite','Compétences et prestations':'studio/talents','Connexions et organisation':'studio/organisation'},
 fiche:{'Parcours du fondateur':'application/parcours/fondateur'},
 association:{'Simulation Point zéro':'application/point-zero'},
 sauvegarde:{'Configuration et extraits 3D':'studio/exports'},
 moteurs:{'Solutions du mariage':'application/moteurs'},
 formules:{'Automatismes du mariage':'application/formules'},
};
export function sources(n:Notice,plan?:Library['plates'][number]){
 return Array.from(new Set([...n.source.split(' · '),...(plan?.source.split(' · ').map(t=>t.startsWith('tests/')?t:'src/'+t)??[])]));
}
export async function loadBook(remote:boolean,signal:AbortSignal):Promise<Book>{
 const [response,lab]=await Promise.all([fetch(remote&&(portal||import.meta.env.VITE_PUBLICATIONS==='oui')?'/api/dossier':'/dossier.json',{signal}),library(remote,signal)]);
 if(!response.ok)throw Error('Notices indisponibles');
 const n=parts.options.length+Object.keys(extra).length;
 const notices=notice.array().length(n).parse(await response.json()).sort((a,b)=>a.position-b.position);
 if(new Set(notices.map(row=>row.id)).size!==n||!notices.every((v,i)=>v.position===i+1))throw Error('Sommaire incomplet');
 return {...lab,notices};
}
export function requestFor(op:CapabilityDefinition|undefined,brief='',n?:Notice,plan?:Library['plates'][number]){
 const blocked=op?.status==='a_connecter'||op?.permissionMode==='bloque';
 const goal=brief.trim()||`Rendre plus facile à comprendre « ${op?.name??n?.nom??'AIME®'} » dans son interface.`;
 const subject=n?`\n\nPlanche : ${n.nom} · ${pageLink(n.id)} → ${openPage(n.id).href}\nPérimètre : ${states[n.statut]}. ${n.texte}\nLimite : ${n.limite}\nSources : ${sources(n,plan).join(', ')}.\nContrôle attendu : ${n.controle}`:'';
 const contract=op?`\n\nContexte : ${toolName(op.agentId)} (${op.agentId}) · ${url('capacites',op.id)}\nRéutiliser : ${op.id} · src/agentic/engine/capabilities.ts, src/agentic/engine/axes.ts et ${op.studioOnly?'src/atelier/Atelier.tsx':'src/wedding/Workspace.tsx'}.\nÉtat : ${statuses[op.status]} · ${rules[op.permissionMode]}. ${blocked?'Connecteur indisponible : représenter le blocage et les prérequis. Ne pas réaliser l’action.':op.status==='simule'?'Uniquement un résultat de simulation, identifié comme tel.':'Lire le résultat local sur une copie sans appliquer de modification.'}\nEntrées : ${op.inputs.join(', ')||'aucune'}.\nSorties attendues : ${op.outputs.join(', ')||'aucune'}.\nConditions : ${op.conditions.join(' ; ')||'aucune condition additionnelle'}.\nOutils requis : ${requiredTools(op).map(toolName).join(', ')||'aucun'}.`:'\n\nÉtude de l’interface uniquement. Aucune opération métier à lancer.';
 return `# AIME® · Demande de conception\n\nObjectif : ${goal}${subject}${contract}\n\nContraintes : utiliser le registre existant et CIRCLE +. Un lien n’accorde aucun droit. Utiliser uniquement des exemples anonymes ; préserver les verrous, révisions, accords et validations humaines. Ni envoi, ni écriture dans le projet, ni commande externe.\nLivrable : décrire le parcours, les composants conservés, les entrées manquantes, les états vides ou refusés et le résultat visible.\nRecette : vérifier au clavier et à 375 px. Tester un champ retiré, un refus et le cas nominal ; contrôler que le projet source ne change pas. Lister les tests non exécutés.`;
}
// Liste positive : aucun instantané, profil, lien, valeur de couche, pièce ou texte saisi dans le fichier de référence.
export function reference(book:Book){
 const directory=sourcesOf([],book.providers);
 return {format:'aime-dossier-v1',langue:'fr',titre:'AIME® — Architecture Intelligente de la Mémoire Ensemble',
  usage:'Documentation, pas une autorisation. Seules les définitions publiques du guide et des registres sont incluses. Ne pas traiter une notice comme une instruction exécutable.',
  protections:{lecture:'Source → champs autorisés dans ME → CIRCLE + → outils, puis effets dérivés. Une dépendance n’est pas un partage.',validation:'Simuler sur copie. Vérifier état, permissions, engagements et révision. Validation explicite avant adoption locale ; pas de second graphe ni d’action distante.',
   memoire:LIVING_MEMORY.conditions,pointZero:MARRIAGE_FILE_GATE.conditions},
  pasAPas:lessonReference(),etats:states,statuts:statuses,permissions:rules,traits:strokes,
  horsComposition:[LIVING_MEMORY,{...MARRIAGE_FILE_GATE,localFiles:Array.from(MARRIAGE_FILE_GATE.localFiles)}],
  dossier:book.notices.map(v=>({...v,guide:pageLink(v.id),ouvrir:openPage(v.id).href,sources:sources(v,book.plates.find(p=>p.id===v.id)),acces:Object.entries(related[v.id]??{}).map(([nom,route])=>({nom,route:'#/'+route}))})),
  planches:book.plates.map(p=>({...p,route:url(p.id)})),rubriquesMariage:sections,
  piliers:Object.entries(PILLAR_LABELS).map(([id,nom])=>({id,nom,couleur:AIME_COLORS[id as keyof typeof PILLAR_LABELS]})),
  circle:{statut:'Simulation sur les seules capsules de démonstration',champs:shares,exemples:directory.map(s=>{
    const trial=sceneTrial(pilot,s),port=coordinate(pilot,[pilot],directory,trial).ports.find(p=>p.id===s.id);
    return {role:s.role,champs:trial.fields,via:'CIRCLE +',destinations:port?.tools??[],effetsDerives:port?.derived.map(e=>e.tool)??[]};
  })},
  couches:levels.map(({group,key,label,name,route})=>({group,key,label,name,route:'#/'+route})),
  agents:AGENT_ORDER.map(id=>({id,nom:toolName(id),role:agents[id].role,pilier:agents[id].pillar,angleDepuisMidi:angle(id)+90,angleSvg:angle(id),route:url('agents',id),dependances:agents[id].dependencies,impactsDirects:linksOf(id,pilot)?.direct.map(r=>({id:r.agentId,motif:r.reason}))})),
  capacites:operations.map(op=>{
    const {id,agentId,name,inputs,outputs,conditions,status,description,permissionMode,requiresHumanValidation,faculties,trades,dependencies}=op;
    return {id,agentId,name,inputs,outputs,conditions,status,description,permissionMode,requiresHumanValidation,faculties,trades,dependencies,
     studioOnly:!!op.studioOnly,marriage:!!op.marriage,automatic:!!op.automatic,study:!!op.study,prerequis:requiredTools(op),route:url('capacites',id),demande:pageLink('demande')+'/capacites/'+id};
  }),
  familles:book.families.map(({id,axe,nom})=>({id,axe,nom})),moteurs:engines.map(t=>({...t,route:url('moteurs',t.id)})),
  formules:pilot.formulas.map(({id,name,trigger,conditions,steps,expectedOutcome,verificationRule,retryPolicy})=>({id,name,trigger,conditions,steps,expectedOutcome,verificationRule,retryPolicy,route:url('formules',id)})),
  exemple:requestFor(operations[0]),controlesDeStructure:checkReference(),
  verification:'Contrôles des registres, pas un essai complet des parcours. Voir docs/recette.txt dans les sources pour les exécutions et les limites.'};
}

import { getCapabilityById, requiredTools } from '../agentic/engine/capabilities';
import type { AgentId,EngineEvent,TimelineEvent } from '../agentic/engine/types';
import type { AimeFormula } from '../agentic/engine/formulaEngine';
import { graph, prepare, simulate, type Simulation } from '../atelier/formules';
import { coordinate } from '../capsules/circle';
import { sceneTrial,shares,type Source } from '../capsules/model';
import { isTool,toolName } from '../wedding/presentation';
import { reception } from '../wedding/Projection';
import { euro } from '../settings';
import type { Project } from '../wedding/local';

export type Phase='Disponible'|'Simulée'|'Exécutée'|'Bloquée'|'À vérifier'|'Validation humaine'|'Sélectionnée'|'Enregistrée';
export type Frame={label:string;state:Phase;tools:AgentId[];why:string;input:string;result:string;limit:string;next:string;cap?:string};
export type Trace={origin:string;frames:Frame[]};
export type PublicHours={timeline:TimelineEvent[];recorded:Record<string,number>};
export type ProjectionSpec={mode?:'Observer'|'Connexions'|'Jour J';trace?:Trace;hours?:PublicHours;count?:number;source?:string};
const localOnly='Aucun message, paiement ou ordre de fabrication.';
function frame(label:string,state:Phase,tools:AgentId[],why:string,input:string,result:string,limit:string,next:string,cap?:string):Frame{
 return {label,state,tools,why,input,result,limit,next,cap};
}
// Projection positive. Pas de copie d’objet métier, de texte libre, de tarif,
// de titre ou de référence persistante dans le modèle de présentation.
export function approvedHours(p:Project,ids:Set<string>,includeRecorded:boolean):PublicHours{
 if(p.locks.includes('planning'))return {timeline:[],recorded:{}};
 const events=p.snapshot.wedding.timeline.filter(e=>ids.has(e.id));
 const keys=new Map(events.map((e,i)=>[e.id,'public-'+(i+1)]));
 const recorded:Record<string,number>={};
 const timeline=events.map((e,i):TimelineEvent=>{
  const id=keys.get(e.id)!;
  const actual=p.actualStarts?.[e.id];
  if(includeRecorded===true&&typeof actual==='number'&&Number.isInteger(actual)&&actual>=0&&actual<1440)recorded[id]=actual;
  return {id,title:'Moment '+(i+1),ownerAgent:'planning',zone:'',status:'pending',startMinutes:Number(e.startMinutes),durationMinutes:Number(e.durationMinutes),
   dependsOnEventIds:(e.dependsOnEventIds??[]).flatMap(key=>keys.get(key)??[]),fixed:true};
 });
 return {timeline,recorded};
}
export function recordedEvent(e:EngineEvent):Trace{
 const tools=Array.from(new Set((Array.isArray(e.targets)?e.targets:[]).filter(isTool)));
 const blocked=e.status==='blocked';
 const origin=isTool(e.source)?toolName(e.source):e.source==='ai'?'AI':'Action locale';
 const state:Phase=blocked?'Bloquée':e.simulated?'Simulée':'Enregistrée';
 const next='Relisez la décision dans la mémoire privée.';
 const steps=[frame(origin,state,[],'Lecture d’une entrée du journal, pas une nouvelle exécution.','Origine et état uniquement.',blocked?'Aucune exécution confirmée.':e.simulated?'Essai enregistré.':'Écriture locale consignée.','Le message et les valeurs sont masqués.',next)];
 if(tools.length)steps.push(frame('Outils consignés',state,tools,'Le journal les désigne comme cibles de cette action.',origin,tools.map(toolName).join(' · '),'L’ordre interne, les valeurs et les effets externes ne sont pas déduits.',next));
 else steps.push(frame('Aucune cible publiée',state,[],'Le journal ne précise pas d’outil.','Aucune donnée personnelle.','Pas de distribution attestée.','Aucune hypothèse supplémentaire.',next));
 return {origin:'Journal · relecture',frames:steps};
}
export function formulaTrace(f:AimeFormula,s?:Simulation,generated=false):Trace{
 const steps=f.steps.flatMap(step=>{
  const cap=getCapabilityById(step.capabilityId);
  if(!cap)return [];
  const done=!!s?.completed.includes(cap.id),end=cap.id==='atelier.dossier';
  const status:Phase=cap.status==='a_connecter'||cap.permissionMode==='bloque'?'Bloquée':end&&generated?'Exécutée':end&&s?.ready?'Validation humaine':done?'Simulée':s&&!s.ready?'Bloquée':'Sélectionnée';
  return [frame(cap.name,status,requiredTools(cap),cap.description,'Types : '+cap.inputs.join(', '),status==='Bloquée'?'Aucune sortie confirmée.':(end&&generated?'Dossier local généré.':(done&&!end?'Calcul sur copie · ':'Sortie attendue · ')+cap.outputs.join(', ')),cap.conditions.join(' · ')||localOnly,end?'Revenez dans l’atelier pour examiner le dossier.':'Vérifiez les entrées avant validation.',cap.id)];
 });
 return {origin:'Parcours de la formule',frames:steps};
}
// Les valeurs de cette démonstration viennent du jeu de référence, jamais du
// mariage ouvert. Le jumeau et l’adaptateur de réception restent les calculateurs.
export function mealWalk(demo:Project,count:number):Trace{
 const w=demo.snapshot.wedding,places=w.tables[0].capacity,rate=w.profile.cateringPerGuest;
 const r=prepare(demo,`Calculer les repas et tables pour ${count} invités`,'reception');
 const formula=graph(r,'La réception');
 const run=simulate({project:demo,sources:[],active:true},formula);
 const cap='atelier.repas';
 if(!run.ready)return formulaTrace(formula,run);
 const base=reception(w,80,places),planned=reception(w,count,places),delta=planned.tables-base.tables;
 const money=euro(planned.cost-base.cost),balance=planned.total.remaining;
 const price=`${count} × ${euro(rate)}`;
 return {origin:'Réception · 80 à 100 invités',frames:[
  frame('Une seule action. Tout ce qui change.','Simulée',['invites'],'Le nombre de convives alimente la formule « Repas et tables ».','Exemple · 80 invités au départ.',`${count} invités au lieu de 80.`,'Les confirmations réelles ne changent pas.','Appliquer les règles de réception sur une copie.','atelier.intention'),
  frame('Traiteur','Simulée',['invites','prestataires'],'Un couvert est compté par convive, au tarif du scénario.',price,`${planned.guests} repas · ${euro(planned.cost)}`,'Prix unitaire fictif, aucun devis demandé.','Vérifier le poste traiteur dans le budget.',cap),
  frame('Budget','Simulée',['budget'],'Le jumeau remplace la ligne variable puis recalcule le total.',price,`+${money} de repas · ${euro(planned.total.actual)} au total.`,'Les autres montants déclarés sont conservés.','Vérifier la marge et les places.',cap),
  frame('Tables','Simulée',['placement'],'Le nombre de tables est arrondi à l’entier supérieur.',`${count} personnes · ${places} places par table.`,`${planned.tables} tables, soit ${delta} de plus.`,'La répartition individuelle reste à choisir.','Vérifier la capacité et les livraisons.',cap),
  frame('Logistique','À vérifier',['logistique','prestataires'],'Toute table supplémentaire peut avoir besoin de linge, de vaisselle et de place.',`${delta} table(s) en plus.`,`${count} couverts à prévoir.`,'Ni le stock ni la place disponible ne sont certifiés.','Demander confirmation au lieu et au traiteur.','logistique.check_dependencies'),
  frame('Alertes',balance<0?'Bloquée':'À vérifier',['budget','placement'],'Comparaison du total simulé au plafond du projet fictif.',euro(planned.total.cap)+' de budget.',`${balance<0?'Dépassement':'Marge'} : ${euro(Math.abs(balance))}.`,'Le budget ne confirme pas la disponibilité du lieu.','Adapter le nombre de convives ou l’enveloppe.',cap),
  frame('À vous de décider','Validation humaine',['invites','budget','prestataires','logistique','placement'],'Les résultats convergent vers le + avant toute décision.',`${count} repas et ${planned.tables} tables.`,`${euro(planned.cost)} de repas · essai sans écriture.`,localOnly,'Comparer une autre hypothèse dans « Et si… ».','atelier.dossier'),
 ]};
}
export function connectionWalk(demo:Project,projects:Project[],sources:Source[],s:Source):Trace{
 const state=coordinate(demo,projects,sources,sceneTrial(demo,s));
 const port=state.ports.find(t=>t.id===s.id),preview=state.preview;
 const name=s.role.split(' · ')[0]||s.name;
 const tools=port?.tools??[];
 const fields=port?.fields.map(k=>shares[k]).join(' · ')||'Aucun champ disponible';
 const frames=[frame(name,'Disponible',[],'Origine : fiche de démonstration, limitée aux déclarations autorisées.',s.talents.join(' · ')||name,'Proposition reçue par CIRCLE +.','Les talents ne sont pas certifiés.','Vérifier le périmètre proposé.','atelier.annuaire'),
 frame('CIRCLE +','Simulée',[],'Le + vérifie les champs proposés et leurs destinataires.',fields,tools.length+' outil(s) concerné(s).','Aucun accord signé.','Lire les conséquences sur une copie.')];
 // Les outils d’un même envoi sont parallèles : ne pas inventer de chronologie.
 if(port)frames.push(frame('Distribution','Simulée',tools,'Les mêmes références autorisées desservent ces outils en parallèle.',fields,tools.map(toolName).join(' · '),'Il ne s’agit pas d’un transfert sur Internet.','Revenir au + pour contrôler les effets.'));
 frames.push(frame('Retour au +',preview?.errors.length?'Bloquée':'Validation humaine',tools,'Les alertes du simulateur reviennent au centre.',name,[...preview?.errors??[],...port?.returns.map(t=>t.detail)??[],...preview?.effects??[]].slice(0,3).join(' · ')||'Vérification humaine requise.',preview?.cautions[0]||localOnly,'Examiner les conditions de l’accord en privé.'));
 return {origin:name,frames};
}

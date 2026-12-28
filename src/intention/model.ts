import {normalizeWords, professions, wantsMarriageFile} from '../agentic/engine/axes';
import {requiredTools} from '../agentic/engine/capabilities';
import {createProjectFromBrief} from '../agentic/engine/projectFactory';
import type {AgentId} from '../agentic/engine/types';
import {asGoals,goalsFor,support,tradeOf} from '../atelier/formules';
import {capsuleRecord,emptyProfile,kindOf,profileOf,type Kind} from '../capsules/model';
import {genesis,parseIntent} from '../wedding/brief/engine';
import {adapt,allowed,type Project} from '../wedding/local';
import {euro} from '../settings';

export function suggestedKind(text:string):Kind {
  const s=normalizeWords(text);
  if(wantsMarriageFile(text)||/\b(mariage|maries|noces|wedding|marier|marions|(?:me|se) marie|jour j|nuptial|fiancailles)\b/.test(s))return 'mariage';
  if(/\b(association|benevoles?|associati(?:f|ve)|ong|collectif)\b/.test(s))return 'association';
  if(/\b(entreprise|societe|metier|independant|freelance|start[ -]?up|business|agence|boutique|mon activite|mes prestations|mes services|(?:profil|capsule) pro(?:fessionnel(?:le)?)?)\b/.test(s))return 'professionnelle';
  if(/\b(ma capsule|une capsule|capsule personnelle|mon parcours|mon profil|ma vie|mes talents|mon histoire|mes competences|mes souvenirs|mon identite|cv)\b/.test(s))return 'personnelle';
  if(/\b(evenement|fete|festival|anniversaire|concert|soiree|seminaire|conference|bapteme|reunion|gala|reception|spectacle|journee|repas|diner)\b/.test(s))return 'evenement';
  return 'projet';
}
export const spaceNames:Record<Kind,string>={mariage:'Mon mariage',personnelle:'Ma capsule',evenement:'Mon événement',projet:'Mon projet',association:'Mon association',professionnelle:'Mon entreprise'};

// Une période suffit à la fiche. Seul un jour complet et valide alimente le décompte.
export function calendarDate(text:string,label?:string){
  let iso=text.match(/\b20\d\d-\d\d-\d\d\b/)?.[0];
  const numeric=text.match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](20\d\d)\b/);
  const written=normalizeWords(label??'').match(/^(\d{1,2}) ([a-z]+) (20\d\d)$/);
  if(!iso&&(numeric||written)){
    const [,day,month,year]=(numeric??written)!;
    const format=new Intl.DateTimeFormat('fr-FR',{month:'long'});
    const index=numeric?Number(month):Array.from({length:12},(_,i)=>normalizeWords(format.format(new Date(2020,i,1)))).indexOf(month)+1;
    iso=`${year}-${String(index).padStart(2,'0')}-${day.padStart(2,'0')}`;
  }
  if(!iso)return {dateLabel:label,dateISO:''};
  // Une date impossible ne doit pas être comptée comme une année renseignée.
  if(!Number.isFinite(Date.parse(iso))||!new Date(iso).toISOString().startsWith(iso))return {dateLabel:undefined,dateISO:''};
  return {dateLabel:written?label:iso,dateISO:iso};
}

// Une proposition neuve, sans copie d’un autre espace. Ne pas valider les valeurs
// indicatives en les réinjectant comme des champs déclarés par l’utilisateur.
export function draft(text:string,kind:Kind,name:string){
  const title=name.trim()||spaceNames[kind];
  const {data,scenarios}=genesis(text);
  // Garder la période fournie, jamais une date déduite du seul nom d’un lieu
  // (par exemple « mai » dans « maison »). Le jour exact reste à confirmer.
  const period=data.dateProvided&&(data.dateLabel.startsWith('Période ')||
    (' '+normalizeWords(text).replace(/[^a-z0-9]+/g,' ')+' ').includes(' '+normalizeWords(data.dateLabel)+' '))?data.dateLabel:undefined;
  const {dateLabel:date,dateISO:day}=calendarDate(text,period);
  const parsedCap=scenarios[1].cap;
  const cap=data.budgetProvided?data.budgetCap:/\b(budget|enveloppe|plafond)\b/i.test(text)&&/\d\s*(€|euros?)/i.test(text)&&parsedCap>=1&&parsedCap<=1e9?parsedCap:undefined;
  const venue=data.venueProvided&&data.venue!==period?.split(' ')[0]?data.venue.split(/\s+(?:en|avec|le|pour|budget|et|du|au|dans)\b/i)[0].trim():undefined;
  if(kind!=='mariage'){
    const event=kind==='evenement';
    const record=capsuleRecord(title,kind,{objectives:text},cap,event?date:undefined);
    if(event)Object.assign(record.snapshot.wedding.profile,{dateISO:day,venue:venue??''});
    return record;
  }
  const fresh=adapt(createProjectFromBrief({coupleNames:title,dateLabel:date,venue,budgetCap:cap,guestCount:data.guestsProvided?data.guestCount:undefined}));
  fresh.snapshot.wedding.profile.dateISO=day;
  fresh.capsule={...emptyProfile(kind),objectives:text};
  return fresh;
}

export type Task={title:string;detail:string;to:string;tool?:AgentId;symbol?:'identity'|'couple'|'art'|'talents'|'links'|'history'|'work'|'study'|'notes';locked?:boolean;stage?:string;short?:string};

// Une seule séquence pour la préparation, le tableau et les quatre vues guidées.
export function weddingInfo(p:Project){
  const f=p.snapshot.wedding.profile;
  return {names:f.coupleNames===spaceNames.mariage?'':f.coupleNames,date:f.dateLabel==='Date à définir'?'':f.dateLabel,venue:f.venue==='Lieu à rechercher'?'':f.venue};
}
export type WeddingStep=Task & {stage:'maries'|'invites'|'prestataires'|'bilan';short:string};
export function weddingSteps(p:Project):WeddingStep[]{
  const w=p.snapshot.wedding,f=w.profile,info=weddingInfo(p);
  const missing=[!info.names&&'prénoms',!info.date&&'date',!info.venue&&'lieu'].filter(Boolean);
  const proposed=p.snapshot.memoryMeta?.['mem:profile.budgetCap']?.validationStatus==='assumed';
  const route='application/tableau/projet/pas-';
  return [
    {stage:'maries',short:'Mariés',symbol:'couple',to:route+'maries',title:'Les mariés',detail:missing.length?'À préciser : '+missing.join(', ')+'.':info.date+' · '+info.venue},
    {stage:'invites',short:'Invités',tool:'invites',to:route+'invites',title:'Préparer la liste des invités',detail:`${f.expectedGuests} invités ${p.missingFields.includes('Nombre d’invités')?'proposés':'prévus'} · ${w.guests.length} sur la liste`},
    {stage:'prestataires',short:'Prestataires',tool:'prestataires',to:route+'prestataires',title:'Suivre les prestataires',detail:w.vendors.length?`${w.vendors.length} fiche${w.vendors.length>1?'s':''} · Disponibilités et devis`:'Ajouter un contact et noter sa réponse.'},
    {stage:'bilan',short:'Bilan',tool:'budget',to:route+'bilan',title:'Bilan et jour J',detail:(proposed?'Estimation : ':'Enveloppe : ')+euro(f.budgetCap)+' · '+w.timeline.length+' moments'}
  ];
}
const blockedNames:Record<string,string>={
  'cagnotte.collect_payment':'paiement et encaissement','contrats.esign':'signature électronique',
  'atelier.machine':'fabrication physique','atelier.commande':'réservation et commande',
  'communication.send_external':'envoi ou publication en ligne',
};

// L’aperçu et le tableau lisent exactement les mêmes repères. Aucun changement
// de projet, appel à une IA ni exécution de formule dans cette lecture.
export function pathFor(p:Project,text:string,active:boolean,resume=false){
  const s=normalizeWords(text),v=profileOf(p),kind=kindOf(p),w=p.snapshot.wedding,f=w.profile;
  const wedding=kind==='mariage',event=kind==='evenement',personal=kind==='personnelle';
  const gate=wantsMarriageFile(text,wedding);
  const fields:Record<string,string>={intention:v.objectives};
  if(wedding){
    const info=weddingInfo(p);
    delete fields.intention;
    fields.prénoms=info.names;fields.date=info.date;fields.lieu=info.venue;
  }else if(event){
    fields.date=f.dateLabel==='Date à définir'?'':f.dateLabel;
    fields.lieu=f.venue==='Lieu à rechercher'?'':f.venue;
  }else if(personal){
    fields.nom=p.name===spaceNames.personnelle?'':p.name;
    fields.parcours=v.background??'';
  }else{
    fields[kind==='professionnelle'?'activité':'rôle']=v.role;
    fields.ressources=v.resources;
  }
  const gaps=Object.keys(fields).filter(k=>!fields[k].trim());
  const total=Object.keys(fields).length;
  const tasks:Task[]=[];
  function add(task:Task,tools:AgentId[]=task.tool?[task.tool]:[]){
    if(tasks.some(t=>t.to===task.to))return;
    const locked=tools.length>0&&(!active||!allowed(p,tools));
    tasks.push(locked?{...task,locked,detail:active?'Verrouillé dans ME → Autorisations.':'Activez les outils Mariage pour continuer.'}:task);
  }
  const section=personal&&!fields.nom?'identite':!fields.intention||personal?'parcours':!event&&gaps[0]==='ressources'?'ressources':'informations';
  const known=[fields.date,fields.lieu].filter(Boolean);
  const detail=[...known,gaps.length?'À préciser : '+gaps.join(', ')+'.':!known.length?'Les trois repères sont renseignés.':''].filter(Boolean).join(' · ');
  const identity=section==='ressources'?'studio/talents/ressources':'studio/identite/'+section;
  if(!wedding)add({symbol:'identity',title:gaps.length?'Compléter la capsule':'Relire la capsule',detail,to:identity},event&&section==='informations'?['planning','logistique']:[]);
  const trade=tradeOf(text),goals=asGoals(goalsFor(text,trade));
  const blocked=goals.filter(c=>support(c,p,active)==='À intégrer');
  const missing=new Set(blocked.map(c=>blockedNames[c.id]??c.name));
  if(/\b(tradui|traduct)/.test(s))missing.add('traduction automatique');
  if(/\b(chatgpt|ia generative|generation ia|par ia|avec (?:une |l )?ia)\b/.test(s))missing.add('génération par IA externe');
  if(/\b(site web|mini[ -]?site|site internet|creer (?:un|mon) site)\b/.test(s))missing.add('mise en ligne du site');
  if(/\b(creer|generer|produire|monter|faire)\b.*\b(videos?|films?|podcasts?)\b/.test(s))missing.add('production audio ou vidéo');
  if(!wedding&&/\b(cagnotte|collecte de fonds)\b/.test(s))missing.add('cagnotte dans cet espace (suivi local réservé au mariage)');
  if(!wedding&&/\bplaylist\b/.test(s))missing.add('création de playlist dans cet espace');
  if(/\b(reserver|reservez|reservation|acheter|commander|booker|reserve)\b/.test(s))missing.add(blockedNames['atelier.commande']);
  if(/\b(appeler|contacter|envoy|sms|e[ -]?mail|publier)/.test(s))missing.add(blockedNames['communication.send_external']);
  if(/\b(paiement|payer|virer|encaisser|transferer de l argent|regler la facture)/.test(s))missing.add(blockedNames['cagnotte.collect_payment']);
  const restrictions:string[]=[];
  if(missing.size)restrictions.push('Non disponible : '+[...missing].join(' ; ')+'.');
  const hypothesis=resume&&wedding?parseIntent(text,p):null;
  const specific=Object.values(professions).some(rx=>rx.test(s))||/\b(creation|affiche|chiffrer|cartes?|estimer|maquette|invitations?|talents?)\b/.test(s);
  const useful=goals.filter(c=>!blocked.includes(c));
  const craft=useful.find(c=>['atelier.visuel','atelier.cout','atelier.matieres','atelier.sequence'].includes(c.id)||c.id==='atelier.fiche'&&/\b(fiche|dimension|fabrication|fourniture)/.test(s));
  const visual=craft?.id==='atelier.visuel';
  if(hypothesis&&typeof hypothesis!=='string'){
    add({symbol:'study',title:'Essayer dans « Et si… »',detail:'Comparer sur une copie avant toute décision.',to:'study'});
  }else if(craft&&specific&&!gate){
    add({symbol:visual?'art':'work',title:visual?'Composer le visuel':craft.name,detail:visual?'Gabarit SVG modifiable dans l’Atelier.':'Simulation locale à compléter dans l’Atelier.',to:'compose'},requiredTools(craft));
  }else if(/memoire|souvenir|mon histoire|mon parcours|recit|biographie/.test(s)){
    add({symbol:'history',title:'Raconter mon parcours',detail:'Écrire et relier des chapitres privés.',to:'application/parcours'});
  }
  if(/musique|playlist|morceau|chanson|orchestre/.test(s)&&wedding)add({title:'Choisir les musiques',tool:'musique',detail:'Titres et horaires, sans lecture audio.',to:'application/musique'});
  if(wedding&&/contrat|signature|signer|acompte/.test(s))add({title:'Vérifier les contrats',tool:'contrats',detail:'Suivi des engagements et des échéances.',to:'application/contrats'});
  if(wedding&&/cagnotte|contribution/.test(s))add({title:'Suivre la cagnotte',tool:'cagnotte',detail:'Saisie locale uniquement, sans encaissement.',to:'application/cagnotte'});
  const people:Task=!personal&&professions.musique.test(s)&&!wedding
    ?{title:'Rechercher des musiciens',detail:'Choisir « Musique » dans l’annuaire local. Aucune réservation.',to:'application/connexions',tool:'musique'}
    :{title:personal?'Explorer mes participations':'Relier des capsules',detail:'Annuaire local, sans contact automatique.',to:'application/connexions',symbol:'links'};
  if(people.tool||/prestataire|cherch|trouv|connect|musici|saxophon|photographe|traiteur|dj\b|partenaire|reserver/.test(s))add(people);
  const budget={tool:'budget',title:'Vérifier le budget',detail:f.budgetCap?euro(f.budgetCap)+(wedding&&p.snapshot.memoryMeta?.['mem:profile.budgetCap']?.validationStatus==='assumed'?' · estimation à confirmer.':' de plafond.'):'Plafond à définir.',to:wedding?'application/tableau/budget':'application/budget'} as const;
  if(wedding&&/table|placer|placement|repartir/.test(s))add({title:'Répartir les places',tool:'placement',detail:`${w.tables.length} tables dans le plan actuel.`,to:'application/placement'});
  if(/budget|finance|econom|depense|cagnotte/.test(s))add(budget);
  if(!wedding){
    const meal=useful.find(c=>c.id==='atelier.repas');
    if(!personal&&!craft&&meal)add({symbol:'study',title:'Estimer les repas et les tables',detail:'Simulation à partir de l’effectif et du prix du repas.',to:'compose'},requiredTools(meal));
    if(event)add({tool:'planning',title:'Construire le programme',detail:w.timeline.length?`${w.timeline.length} moment(s) au calendrier.`:'Ajouter le premier moment au calendrier.',to:'application/planning'});
    if(personal||kind==='professionnelle')add({symbol:'talents',title:personal?'Renseigner mes compétences':'Décrire mes services',detail:personal?'Choisir les acquis à mobiliser.':'Ajouter une formule avec son tarif et ses besoins.',to:personal?'studio/identite/acquis':'studio/talents/formules'});
    if(personal)add({symbol:'history',title:'Ouvrir ma mémoire vivante',detail:'Ajouter un chapitre à mon parcours.',to:'application/parcours'});
    if(kind==='projet'&&tasks.length===1&&!missing.size&&!/document|notes?\b|archive/.test(s))restrictions.push('Pas d’outil spécialisé reconnu. La capsule permet de décrire et d’organiser le projet.');
    add(people);
    if(event)add(budget);
    else if(!personal)add({symbol:'notes',title:'Conserver mes documents',detail:'Ajouter des notes privées dans ME.',to:'application/documents'});
  }
  if(gate)restrictions.splice(0,restrictions.length,'Dossier mariage : service non connecté. Seule la simulation Point zéro est disponible.');
  return {tasks:wedding?weddingSteps(p):tasks.slice(0,4),total,completed:total-gaps.length,restrictions,suggestions:wedding?tasks:[]};
}
export type Path=ReturnType<typeof pathFor>;

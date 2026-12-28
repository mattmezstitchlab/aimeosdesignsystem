import {createContext,type ReactNode} from 'react';
import {z} from 'zod';
import {exampleGroups,weddingChapters,weddingExamples} from '../reference/chapters';
import {cleanConfig,guide,selected,weddingOn,type Config} from '../settings';
import {portal} from '../edition';
import {examples,type CatalogRow} from '../capsules/model';

// Une seule liste ordonnée : celle de Découvrir. Les variantes se partagent un numéro de chapitre.
export function contents(cfg:Config,personal:boolean){
 const story=weddingChapters(cfg,selected(cfg),weddingOn(cfg));
 const start=(id:string,menu:string,title:string,lead:string):Entry=>({id,menu,title,lead,track:'etapes',href:'#/'+guide+'/etapes/'+id});
 const etapes=[
  start('1','La capsule AI + ME','Trois gestes pour commencer.','Choisissez AI, + ou ME pour découvrir son rôle.'),
  personal?start('2','Les partages','Que voulez-vous partager ?','Distinguez ce que vous savez faire de ce que vous souhaitez proposer.'):
   start('2','Simuler un changement','Combien de tables ?','Déplacez le curseur pour voir comment le nombre d’invités modifie les repas et les tables.'),
  personal?start('3','Les connexions','Essayez une connexion.','Choisissez une capsule à relier à un de vos projets, sans engagement.'):
   start('3','Les outils du cadran','Choisissez un outil.','Le cadran et le tableau de bord ouvrent le même mariage. Sélectionnez un pictogramme pour en savoir plus.'),
  start('4','La sauvegarde','Gardez une copie.','ME conserve votre projet dans ce navigateur. Une sauvegarde permet de le retrouver sur un autre appareil.')
 ];
 // Ici, le cadran du jour et les douze outils se lisent sans ouvrir le projet.
 const chapitres=story.map((s,i):Entry=>({id:s.id,title:s.title,menu:s.title,number:i+1,track:'chapitres',href:`#/${guide}/chapitres/${i+1}`,
  lead:s.id==='jour'?'Retrouvez les horaires du mariage de démonstration sur le cadran de 24 heures.':s.id==='skills'?'Sélectionnez un des douze outils du mariage pour découvrir son rôle dans les préparatifs.':s.lead,
 }));
 const first=story.filter(c=>c.id==='liens'||c.id==='essais').map(c=>({...c,title:c.eyebrow.split(' · ').at(-1)!}));
 const exemples=[{name:'Premiers essais',parts:first},...exampleGroups].flatMap(group=>group.parts.map((s):Entry=>({
   id:s.id,title:s.title,menu:s.title,lead:s.lead,track:'exemples',group:group.name,href:`#/${guide}/exemples/${s.id}`,
   number:chapitres.find(c=>c.id===s.id)?.number??chapitres.find(c=>c.id===group.parts[0].id)!.number
 })));
 return {etapes,chapitres,exemples};
}
export const sections={etapes:'Prise en main',chapitres:'Chapitres',exemples:'Exemples'};
export type Track=keyof typeof sections;
export type Entry={track:Track;href:string;title:string;menu:string;lead:string;id:string;number?:number;group?:string};
export type Contents=ReturnType<typeof contents>;
export const names={etapes:'Étape',chapitres:'Chapitre',exemples:'Exemple'};
export const sceneKey=(id:string)=>id==='mini-site'?'faire-part':id;
export function storyLink(entry:Entry){
 return '#/recit/'+entry.number+(weddingExamples.some(e=>e.id===entry.id)?'/'+entry.id:'');
}

// Sommaire public du site, sans configuration utilisateur ni valeur d’exercice.
const course=contents(cleanConfig({chain:['wedding']}),false);
const sceneIds=new Set([...course.chapitres,...course.exemples].map(row=>row.id));
export function lessonReference(){
 const scene=(e:Entry)=>({id:e.id,titre:e.title,chapitre:e.number,groupe:e.group,guide:e.href,decouvrir:storyLink(e)});
 return {origine:'Site AIME® · Découvrir',sources:['src/reference/chapters.js','src/guide/Walkthrough.tsx','public/exercices.json'],
  etapes:course.etapes.map(e=>({titre:e.menu,guide:e.href})),chapitres:course.chapitres.map(scene),exemples:course.exemples.map(scene)};
}

// Les illustrations du mode d’emploi n’obtiennent jamais de porte d’écriture de Workspace.
export const LessonInk=createContext<{examples:CatalogRow[];ready:boolean;token:(node:ReactNode)=>ReactNode;mini:(active:boolean)=>ReactNode}|null>(null);
const line=z.string().trim().min(1).max(400);
const hints=z.array(z.object({id:z.string(),geste:line,repere:line}));
export type Hints=Record<string,z.infer<typeof hints>[number]>;
export async function exercises(remote:boolean,signal:AbortSignal){
 const response=await fetch((portal||import.meta.env.VITE_PUBLICATIONS==='oui')&&remote?'/api/exercices':'/exercices.json',{signal});
 if(!response.ok)throw Error('Consignes indisponibles');
 const data=hints.parse(await response.json());
 const map:Hints=Object.fromEntries(data.map(d=>[d.id,d]));
 if(data.length!==sceneIds.size||![...sceneIds].every(id=>Object.hasOwn(map,id)))throw Error('Consignes incomplètes');
 return map;
}
export async function exampleDirectory(){
 const data=await examples(false);
 if(!['sax','dj','traiteur'].every(id=>data.some(d=>d.id===id)))throw Error('Démonstration incomplète');
 return data;
}

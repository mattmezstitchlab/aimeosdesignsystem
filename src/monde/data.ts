import {portal} from '../edition';
import {MARRIAGE_FILE_GATE} from '../agentic/engine/capabilities';
import {labels,moments,replies,states,actions} from './contract';

export type Proof={label:string;url:string|null;consulted:string|null;readerError?:number};
export type Profile={name:string;photo:string;alt:string;signature:string;intro:string[];rating:string;recommendations:string;
  reviews:{name:string;published:string;mark:string;text:string;source:string}[];scenes:{name:string;text:string}[];proofs:Record<string,Proof>};
export type Role={id:string;title:string;work:string;group:string;optional?:boolean};
export type Mission={id:string;name:string;owner:string;source:string;result:string;doubt:string;approval:string;cap:string;extra?:boolean};
export type Fields=Partial<Record<keyof typeof labels,string|number>>;
export type Association={name:string;founder:string;roles:Role[];missions:Mission[];example:Fields};
export type Publication=Association|Profile;
export type Report={specialist:string;fact:string;hypothesis:string;proposal:string};
export type Case={project:string;seq:number;revision:string;expires?:string;journal:{at:string;action:keyof typeof actions;who:string;version:number}[];
  record?:{id:string;version:number;date:string;status:keyof typeof states;author:string;fields?:Fields;reason?:string;preview?:string;
    draft?:{summary:string;declared:string[];reports:Report[];missing:string[];assistance?:{status:string;text?:string}}}};
export type Order={action:keyof typeof actions;fields?:Fields;consent?:boolean;confirm?:boolean;reason?:string;assist?:{consent:true;preview:string}};
export type Inbox={president:boolean;days:number;available:boolean;projects:Case[];canAssist:boolean};
export type Submit=(order:Order)=>Promise<void>;

export async function publication(id:'association'|'sax',signal:AbortSignal){
  const local='/monde/'+id+'.json';
  async function load(url:string){
    const response=await fetch(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(5500)])});
    if(!response.ok)throw Error();
    const data:Publication=await response.json();
    if(id==='sax'){
      if(!('reviews' in data)||data.reviews.length!==8||data.photo!=='/identites/matt-mez-sax.webp'||!data.reviews.every(t=>t.source==='avis')||
        data.scenes.length!==3||!data.signature||!data.intro.length||Object.keys(data.proofs).length!==11||
        Object.entries(data.proofs).some(([key,p])=>key==='autre'?p.url!==null:!p.url||!/^https:\/\/[-a-z0-9.]+\//i.test(p.url)))throw Error();
    }else if(!('missions' in data)||data.missions.length!==12||!data.roles.length||!data.example||!data.founder||'proofs' in data)throw Error();
    return data;
  }
  if(portal||import.meta.env.VITE_PUBLICATIONS==='oui'){
    try{return {data:await load('/api/monde?id='+id),offline:false}}catch{if(signal.aborted)throw Error()}
    return {data:await load(local),offline:true};
  }
  return {data:await load(local),offline:false};
}
export function validate(fields:Fields){
  if(!Object.hasOwn(replies,String(fields.reply))||!Object.hasOwn(moments,String(fields.music)))return 'Précisez la réponse souhaitée et le choix musical.';
  if(Object.values(fields).some(v=>typeof v==='string'&&(!v.trim()||/@|https?:|[<>]|\d(?:[ .-]?\d){8}/i.test(v))))return 'Retirez les coordonnées, liens ou textes vides avant la relecture.';
}
export const profilePage='fiche/matt-mez-sax';
export const worldPage='le-monde-aime';
export const gatePage=MARRIAGE_FILE_GATE.id;
export function inMonde(panel:string){return panel==='parcours'||panel==='fiche'||panel===worldPage||panel===gatePage}
export function focusPart(id:string){
  const el=document.getElementById(id);
  if(el){el.focus({preventScroll:true});el.scrollIntoView({block:'start'})}
}

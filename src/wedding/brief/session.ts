import {createContext,useContext,useRef,useState} from 'react';
import {useSettings} from '../../settings';
import {kindOf} from '../../capsules/model';
import {wantsMarriageFile} from '../../agentic/engine/axes';
import {gatePage} from '../../monde/data';
import {useWorkshop} from '../context';
import {isTool} from '../presentation';
import {category,type Creation,type Proposal} from './compose';
import {parseIntent,retain,simulate,type Hypothesis,type Simulation} from './engine';

export const sections={projet:'Projet',budget:'Budget',organisation:'Organisation',decisions:'Décisions',memoire:'Mémoire',equipe:'Équipe AIME'};
export type Tab=keyof typeof sections;
export type Bookmark={tab:Tab;row:string;label?:string;step?:string};
export const boardRoute=(tab:Tab,row='')=>'tableau/'+tab+(row?'/'+encodeURIComponent(row):'');
function decode(v=''){try{return decodeURIComponent(v)}catch{return ''}}
// Un état de lecture, borné à la durée de montage du projet actif. Jamais sérialisé.
export function useBook(){
  const {project:p,open,busy,save,panel,preview,active,item}=useWorkshop();
  const {path,notice}=useSettings();
  const [intent,setIntent]=useState(''),[sim,store]=useState<Simulation>(),[expanded,expand]=useState(false),[error,warn]=useState('');
  const [dirty,modified]=useState(false);
  function write(value:string){setIntent(value);modified(!!sim);warn('')}
  const [mark,setMark]=useState<Bookmark>({tab:'projet',row:''});
  const [page,enter]=useState<string[]>();
  const [adjust,editAdjustment]=useState<string>();
  const [lastTool,remember]=useState(''),[lastDay,resume]=useState('');
  const [kind,setKind]=useState<Creation>('direction'),[brief,setBrief]=useState(''),[phrase,setPhrase]=useState('');
  const [proposal,setProposal]=useState<{proposal:Proposal;message:string;source:string;revision:string}>();
  const [scratch,pad]=useState<Record<string,string>>({});
  const guard=useRef(false);
  const tab:Tab=Object.hasOwn(sections,path[2])?path[2] as Tab:'projet';
  const row=decode(path[3]);
  const onBoard=panel==='tableau';
  const fromSteps=mark.step===path.join('/');
  if(onBoard&&page!==path){enter(path);setMark({tab,row,step:fromSteps?mark.step:undefined})}
  if(isTool(panel)&&lastTool!==panel+(item?'/'+encodeURIComponent(item):''))remember(panel+(item?'/'+encodeURIComponent(item):''));
  if(panel==='jour-j'&&item&&lastDay!==item)resume(item);
  function board(next=mark.tab,target=mark.row){
    if(next!==mark.tab||target!==mark.row)expand(false);
    open(boardRoute(next,target));
  }
  function instrument(link:string,anchor=row,label?:string){
    if(onBoard)setMark({tab,row:anchor,label});
    open(link);
  }
  // Conserver seulement la destination de l’étape, jusqu’au retour au tableau.
  function followStep(step:string){setMark({tab:'projet',row:'',step})}
  function dial(){instrument(lastTool)}
  function day(){
    const delay=!stale&&sim?.delay;
    const id=delay?delay.id:lastDay;
    instrument('jour-j'+(id?'/'+encodeURIComponent(id):'')+(delay?'/et-si':''));
  }
  function prism(){instrument('couches/ensemble/et-si')}
  function tryNow(h:Hypothesis){
    warn('');expand(true);editAdjustment(undefined);modified(false);
    try{if(preview)throw Error('Terminez d’abord la comparaison de prestataire.');store(simulate(p,h))}
    catch(e){store(undefined);warn((e as Error).message)}
  }
  function submit(){
    if(wantsMarriageFile(intent,true)){open(gatePage);return}
    const action=parseIntent(intent,p);warn('');
    if(action==='create'){setBrief(intent);setKind(category(intent));setProposal(undefined);board('equipe','creation');return}
    if(action==='genesis'){setPhrase(intent);board('memoire','genese');return}
    if(action==='ask'){expand(true);warn('Précisez un changement ou choisissez une hypothèse. L’équipe peut aussi relire le projet.');if(!onBoard&&panel!=='essais')open('essais');return}
    tryNow(action);
    if(!onBoard&&panel!=='essais')open('essais');
  }
  function discard(){store(undefined);warn('');setIntent('');expand(false);editAdjustment(undefined);modified(false)}
  const stale=!!sim&&(dirty||p.id!==sim.id||p.revision!==sim.revision);
  async function keep(){
    if(guard.current||busy||!sim||!active||preview||stale||adjust!==undefined)return;
    guard.current=true;
    try{
      if(!confirm(`Retenir dans « ${p.name} » ?\n${sim.label}\n${sim.changes.join('\n')}\nAucun envoi, paiement ou accord externe.`))return;
      const result=retain(p,sim,true);
      if(await save(result.next,result.label,result.touched,false,{key:result.key,cycle:result.cycle})){
        discard();notice(result.label);
      }else warn('Validation refusée. Rechargez puis vérifiez la révision et les autorisations.');
    }catch(e){warn((e as Error).message)}finally{guard.current=false}
  }
  return {wedding:kindOf(p)==='mariage',intent,write,sim,expanded,expand,error,tab,row,mark,onBoard,board,instrument,fromSteps,followStep,dial,day,prism,tryNow,submit,discard,stale,dirty,keep,kind,setKind,brief,setBrief,proposal,setProposal,phrase,setPhrase,scratch,pad,adjust,editAdjustment};
}
export type Book=ReturnType<typeof useBook>;
export const BookContext=createContext<Book|null>(null);
export const useMarriage=()=>useContext(BookContext);
export function useDraft(key:string){
  const {scratch,pad}=useMarriage()!;
  const {project:p}=useWorkshop();
  const prefix=key+':';
  function input(name:string,fallback:string|number=''){
    return {name,value:scratch[prefix+name]??String(fallback),onChange:(e:{target:{value:string}})=>{const val=e.target.value;pad(old=>({...old,[prefix+name]:val,[prefix+'rev']:old[prefix+'rev']??p.revision}))}};
  }
  const reset=()=>pad(old=>Object.fromEntries(Object.entries(old).filter(([k])=>!k.startsWith(prefix))));
  return {input,reset,edited:scratch[prefix+'rev']!==undefined,outdated:scratch[prefix+'rev']!==undefined&&scratch[prefix+'rev']!==p.revision};
}

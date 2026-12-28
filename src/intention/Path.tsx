import {useEffect,useRef,type ReactNode} from 'react';
import {ArrowLeft,ArrowRight,ArrowUpRight,ChevronRight,FileText,Heart,History,Info,Lightbulb,Link2,LockKeyhole,PenTool,SlidersHorizontal,UserRound,Wrench} from 'lucide-react';
import {CapsulePlan,Token} from '../design-system/Ink';
import {pens} from '../design-system/reference';
import {Journey} from '../guide/Frame';
import {cleanName,kindOf,kinds,profileOf} from '../capsules/model';
import {useWorkshop} from '../wedding/context';
import {useMarriage} from '../wedding/brief/session';
import {parseIntent} from '../wedding/brief/engine';
import {go,useSettings} from '../settings';
import {pathFor,type Path,type Task} from './model';
import '../design-system/system.css';

const symbols={identity:UserRound,couple:Heart,art:PenTool,links:Link2,talents:Lightbulb,history:History,work:Wrench,study:SlidersHorizontal,notes:FileText};
export function PathList({path,follow,current}:{path:Omit<Path,'suggestions'>;follow?:(task:Task)=>void;current?:number}){
  const {pref}=useSettings();
  const wedding=!!path.tasks[0]?.stage;
  return <section className="start-list" aria-label="Étapes de mise en place" style={pens(true,pref.contrast,window.devicePixelRatio||1)}>
    <div className="start-progress"><b>{wedding?follow?'Mariage guidé':'Parcours du mariage':follow?'Mes prochaines étapes':'Étapes de mise en place'}</b><span aria-live="polite">{wedding?'Fiche des mariés':'Capsule'} · {path.completed}/{path.total}</span></div>
    <progress aria-label={current!==undefined?'Étape actuelle':wedding?'Informations des mariés renseignées':'Repères de la capsule renseignés'} max={path.total} value={path.completed}/>
    <ol>{path.tasks.map((t,i)=>{
      const Icon=t.symbol?symbols[t.symbol]:UserRound;
      const row=<><Token size={current===undefined?45:78} id={t.tool} ticks={current!==undefined} selected={current===i}><Icon size={24}/></Token><span><b className="step-long">{wedding&&`${i+1}. `}{t.title}</b>{current!==undefined&&<b className="step-short">{t.short}</b>}<small>{t.detail}</small></span>{t.locked?<LockKeyhole/>:follow&&current===undefined&&<ChevronRight/>}</>;
      return <li key={t.to}>{follow?<button aria-current={current===i?'step':undefined} aria-label={current!==undefined?t.title:undefined} onClick={()=>follow(t)} disabled={t.locked}>{row}</button>:<div>{row}</div>}</li>;
    })}</ol>
    {path.restrictions.map(msg=><p className="start-warning" role="status" key={msg}><Info size={16}/>{msg}</p>)}
  </section>;
}

export function StepReturn(){
  const book=useMarriage(),back=useRef<HTMLButtonElement>(null);
  const {panel}=useWorkshop();
  useEffect(()=>{
    if(!book?.fromSteps||panel==='jour-j'||panel==='atelier')return;
    const frame=requestAnimationFrame(()=>{
      back.current?.focus({preventScroll:true});
      if(innerWidth<=760)back.current?.closest('.rail')?.scrollIntoView({block:'start'});
    });
    return ()=>cancelAnimationFrame(frame);
  },[book?.fromSteps,panel]);
  return book?.fromSteps?<button className="text-action return-book" ref={back} onClick={()=>book.board('projet','')}><ArrowLeft size={15}/>Retour aux étapes</button>:null;
}

function useGuidance(){
  const {project:p,active,compose,arrival}=useWorkshop(),book=useMarriage()!;
  const text=arrival||profileOf(p).objectives;
  const path=pathFor(p,text,active,!!arrival);
  function follow(task:Task){
    if(task.stage)return go(task.to);
    if(task.to==='study'){
      const h=parseIntent(text,p);
      if(typeof h!=='string'){book.write(text);book.tryNow(h);window.scrollTo(0,0)}
      return;
    }
    book.followStep(task.to==='compose'?'application/atelier':task.to);
    if(task.to==='compose')return compose(text);
    go(task.to);
  }
  return {path,follow,arrival};
}
function TaskList({path,follow,arrival}:ReturnType<typeof useGuidance>){
  return <div className="start-guidance">
    {arrival&&<p className="start-brief"><b>Intention temporaire</b> · {arrival}</p>}
    {!!path.suggestions.length&&<div className="hyp-choices start-specific">{path.suggestions.map(t=><button key={t.to} className="book-chip" onClick={()=>follow(t)} disabled={t.locked}>{t.locked?t.detail:t.title}{!t.locked&&<ArrowRight/>}</button>)}</div>}
    <PathList path={path} follow={follow}/>
  </div>;
}
export function Guidance(){
  return <TaskList {...useGuidance()}/>;
}

// Même espace sélectionné, mêmes écrans de travail. Le sélecteur des mariages
// est laissé en dessous, sans ouvrir un mariage à la place d’un autre univers.
export function SpaceDashboard({children}:{children:ReactNode}){
  const {project:p,open}=useWorkshop(),{pref}=useSettings();
  const profile=profileOf(p),guidance=useGuidance();
  const steps=[{label:'Vue d’ensemble',run:()=>window.scrollTo(0,0)},...guidance.path.tasks.map(t=>({label:t.title,run:()=>guidance.follow(t),external:true,locked:t.locked,hint:t.locked?t.detail:undefined}))];
  return <Journey course="tableau" steps={steps} index={0} actions={<button className="use-orient" onClick={()=>go('studio/capsules')}>Mes espaces <ArrowUpRight/></button>}>
    <div className="use-title"><h1>{cleanName(p.name)}</h1>{profile.objectives&&<p>{profile.objectives}</p>}</div>
    <div className="start-space">
      <div className="start-profile use-paper">
        <i/><i/><i/><i/>
        <div className="use-legend"><span>{kinds[kindOf(p)]} <em>/</em> {p.isDemo?'Démonstration':'Sur cet appareil'}</span></div>
        <svg role="group" aria-label="AI, CIRCLE + et ME" viewBox="-550 -179 1100 358" className="ds-vector" style={pens(true,pref.contrast,window.devicePixelRatio||1)}>
          <CapsulePlan open={id=>open(id==='+'?'circle':id.toLowerCase())}/>
        </svg>
        <button onClick={()=>open()} className="ink-button">Retour au cadran <ArrowRight/></button>
      </div>
      <TaskList {...guidance}/>
    </div>
    {children}
  </Journey>;
}

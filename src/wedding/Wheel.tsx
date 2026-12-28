import { useState, useEffect, useRef, useId, type CSSProperties } from 'react';
import { CalendarDays, LockKeyhole, UsersRound, Wallet, Link2, BookOpen, ListChecks, Folder, BriefcaseBusiness, UserRound, Sparkles } from 'lucide-react';
import {ToolIcon} from '../components/ToolIcon';
import { AGENT_ORDER } from '../agentic/data/demoWedding';
import { agentIndexToAngle, polarToCartesian, generateCrownTicks, pointerAngleDeg, shortestAngleDelta } from '../agentic/engine/radial';
import type { AgentId } from '../agentic/engine/types';
import { useWorkshop } from './context';
import {useMarriage} from './brief/session';
import { useSettings, selected, FINISHES, plain, go, membersLabel } from '../settings';
import { SkillIcon } from '../components/Common';
import { Capsule } from '../components/Capsule';
import { isTool, linksOf, stateOf, toolName } from './presentation';
import {DayFace,DayCenter,useDay} from './DayDial';
import {Gateways,Routes,Ray,FlowLabel,useCircuit,type Inlet} from '../capsules/Circuit';
import {outlet} from '../capsules/circle';
import {kindOf,linked,profileOf,sourceId} from '../capsules/model';
import {Circles} from '../capsules/Circles';
import type {Lens} from '../capsules/Strata';

const ticks = generateCrownTicks(500,500,267,316,144);
export {ToolIcon};

// L'animation lit les résultats du calcul ou de la sauvegarde. Changer la
// sélection, l'heure de lecture, la finition ou le zoom ne déclenche aucun envoi.
function useDistribution(clock:ReturnType<typeof useDay>){
  const {project,impact}=useWorkshop();
  const {motion}=useSettings();
  const delay=clock?.mode==='Simulé'?clock.delay:undefined;
  const prior=useRef({project,impact,delay,events:clock?.events});
  const sequence=useRef(0);
  const [signal,setSignal]=useState<{serial:number;tools:AgentId[]}>();
  useEffect(()=>{
    const old=prior.current;
    prior.current={project,impact,delay,events:clock?.events};
    if(!motion||old.project.id!==project.id){setSignal(undefined);return;}
    const changed=new Set<AgentId>();
    if(impact!==old.impact)impact?.affectedAgents.forEach(k=>changed.add(k));
    if(delay!==old.delay&&clock?.mode==='Simulé'){
      changed.add('planning');
      const before=new Map(old.events?.map(e=>[e.id,e]));
      for(const event of clock.events){
        const last=before.get(event.id);
        if(last&&(last.startMinutes!==event.startMinutes||last.durationMinutes!==event.durationMinutes||last.note!==event.note))changed.add(event.ownerAgent);
      }
    }
    if(project.revision!==old.project.revision){
      const update=project.snapshot.events[0];
      if(update?.id!==old.project.snapshot.events[0]?.id)update?.targets.forEach(k=>changed.add(k));
      for(const id of AGENT_ORDER){
        const a=old.project.snapshot.agents[id],b=project.snapshot.agents[id];
        if(a.summaryMetric!==b.summaryMetric||a.state!==b.state||old.project.locks.includes(id)!==project.locks.includes(id))changed.add(id);
      }
    }
    if(changed.size)setSignal({serial:++sequence.current,tools:[...changed]});
  },[project,impact,delay,motion,clock?.events,clock?.mode]);
  useEffect(()=>{
    if(!signal)return;
    const id=window.setTimeout(()=>setSignal(undefined),1350);
    return ()=>window.clearTimeout(id);
  },[signal]);
  return signal;
}

// Une vue du registre sur le cadran existant : aucun nouvel agent ou projet.
export type Axis={
  name:string;part?:string;incoming:Inlet[];center:()=>void;centerLabel?:string;
  nodes:({key:string;label:string;short?:string;lit:boolean;pick:()=>void}&({icon:typeof CalendarDays;tool?:never}|{tool:AgentId;icon?:never}))[];
};
export default function Wheel({navigation,axis}:{navigation?:Lens;axis?:Axis}={}) {
  const {active,project:real,circle,preview,open,panel,item,impact,composing,draft,pickAgent,agenda}=useWorkshop();
  const {gl,pref,motion,cfg,enableGl,toggle,path}=useSettings();
  const clock=useDay(),day=!!clock;
  const closeUp=!!clock?.closeUp;
  const simulation=!clock||clock.mode==='Simulé';
  const project=simulation&&preview?preview.project:real,kind=kindOf(project),wedding=kind==='mariage';
  const dial=day?undefined:axis?'+':navigation?.dial;
  const command=navigation?.command??((key:string)=>path[0]==='studio'?go('studio/'+(key==='ai'?'talents':key==='me'?'identite':'organisation')):open(key));
  const update=useDistribution(clock);
  const otherNodes=axis?.nodes??(dial?navigation!.tools:[
    {key:'planning',icon:CalendarDays,label:'Calendrier'},
    {key:'ai',icon:Sparkles,label:'Talents'},
    {key:'offres',icon:BriefcaseBusiness,label:kind==='projet'?'Ressources':'Formules'},
    {key:'budget',icon:Wallet,label:'Budget'},
    {key:'decisions',icon:ListChecks,label:'Décisions'},
    {key:'documents',icon:Folder,label:'Documents'},
    {key:'me',icon:kind==='personnelle'?UserRound:kind==='projet'?BookOpen:UsersRound,label:kind==='personnelle'?'Identité':kind==='projet'?'Objectifs':kind==='association'?'Association':kind==='evenement'?'Événement':'Entreprise'},
    {key:'prestataires',icon:Link2,label:membersLabel(kind)},
  ]);
  const instruments=wedding&&!dial;
  const book=useMarriage();
  const proposal=instruments&&!preview&&!composing&&!day&&!book?.stale&&path[0]==='application'?book?.sim:undefined;
  const count=instruments?12:otherNodes.length;
  const enabled=active||!!dial;
  const three=gl&&!pref.flat;
  const bed=useRef<HTMLDivElement>(null);
  const model=useRef<ReturnType<typeof import('../scene/crown').mountCrown>|null>(null);
  const svgId=useId();
  const [turn,spin]=useState(0);
  if(day&&turn)spin(0);
  const start=useRef(0);
  const scrubbing=useRef(false);
  const [zoom,setZoom]=useState(1);
  const report=circle.state!.report;
  const focus=clock?.current;
  const source=day?focus?.id??'':item;
  const peer=path[1]==='connexion'?path[2]:linked(source)?sourceId(source):'';
  const circuit=useCircuit(peer,!composing&&!dial,simulation);
  const {selected:shared,pulse,lens}=circuit;
  const stage=motion?pulse?.stage??'rest':'rest';
  const keys=instruments?AGENT_ORDER:otherNodes.map(o=>o.key);
  const changed=update&&!pulse&&!composing&&!dial?[...new Set(update.tools.map(k=>outlet(kind,k)))].filter(k=>keys.includes(k)):[];
  const w=project.snapshot.wedding;
  const quantities:Record<string,number>={planning:day?clock.events.filter(e=>e.origin==='timeline').length:agenda.day.events.length,
    invites:w.guests.length,placement:w.tables.length,budget:w.budget.length,cagnotte:w.contributions.length,
    prestataires:wedding?w.vendors.length:circle.state!.ports.length,contrats:w.contracts.length,logistique:w.logistics.length,musique:w.music.length,
    communication:w.messages.length,souvenirs:w.memories.length,securite:w.securityChecks.length,
    ai:profileOf(project).talents.length,offres:project.capsule?.offers.length??0,documents:project.docs.length,
    decisions:project.snapshot.validations.filter(d=>d.status==='pending').length};
  const updating=['approach','dock','identify','light','dispatch'].includes(stage);
  const visible=pulse?.reverse?pulse.from.map(id=>outlet(kind,id)):(!updating&&lens!=='convergence'?shared?.outlets:[]);
  const current=isTool(panel)?panel:day?'planning':null;
  const related=current&&!day&&wedding&&!shared&&!proposal?linksOf(current,project)?.direct:undefined;
  const finish=FINISHES[cfg.finish];
  const angle=(id:AgentId)=>agentIndexToAngle(AGENT_ORDER.indexOf(id)+turn,12);
  const paint=`url(#${svgId})`;
  useEffect(()=>{
    const surface=bed.current;
    if(!three||!enabled||!surface)return;
    let gone=false;
    const fail=()=>{if(!gone)enableGl(false)};
    void import('../scene/crown').then(m=>{
      if(!gone)model.current=m.mountCrown(surface,cfg.finish,fail,count,day);
    }).catch(fail);
    return ()=>{gone=true;model.current?.dispose();model.current=null};
  },[enabled,three,cfg.finish,enableGl,count,day]);
  const {dock}=circle;
  useEffect(()=>{
    if(stage!=='approach'||!pulse||!three||lens==='distribution')return;
    const root=bed.current?.parentElement;
    const visitor=root?.querySelector<HTMLElement>('[data-gate][aria-current]');
    const inlet=Array.from(root?.querySelectorAll<SVGPathElement>('.live .inlet')??[]).find(p=>p.dataset.origin===visitor?.dataset.gate);
    if(!visitor||!inlet)return;
    let raf=0,stop:(()=>void)|undefined;
    const launch=()=>{
      if(model.current)stop=model.current.approach(visitor,inlet,()=>dock(pulse.serial));
      else raf=requestAnimationFrame(launch);
    };
    launch();return()=>{cancelAnimationFrame(raf);stop?.()};
  },[stage,pulse,three,lens,dock,day,cfg.finish]);
  if(!enabled)return <div className="inactive-capsule column">
    <Capsule commands={command} kind={kind}/>
    <div className="chips">{selected(cfg).map(s=><button className="tag-btn" key={s.id} onClick={()=>open('skill-'+s.id)}><SkillIcon s={s}/>{s.name}</button>)}</div>
    <button className="btn light" onClick={()=>toggle('wedding')}>Activer les 12 outils de Mariage</button>
  </div>;
  const reset=()=>{spin(0);setZoom(1)};
  return (
    <div className={'wheel '+(day?'day ':'')+(three?'physical':'light-wheel')+(closeUp?' day-focus':axis?.incoming.length||circuit.gates.length?' with-gates':'')} data-disc={dial} data-stage={stage} data-lens={lens} role="group" aria-label={axis?.name??(dial?'Cadran '+(dial==='+'?'CIRCLE +':dial):wedding?'Cadran de mon mariage':'Cadran de ma capsule')}
      style={{'--metal':finish.color,'--metal-deep':finish.secondary, '--dial-zoom':zoom} as CSSProperties}
      onPointerDown={e=>{
        if((e.target as Element).closest('button,[role=button],.slot-arc,.link-touch,.day-center'))return;
        const box=e.currentTarget.getBoundingClientRect();
        const distance=Math.hypot(e.clientX-box.left-box.width/2,e.clientY-box.top-box.height/2)/box.width;
        start.current=pointerAngleDeg(e.clientX,e.clientY,box);
        scrubbing.current=day&&(closeUp?distance>=.2&&distance<.49:distance>=.135&&distance<.345);
        if(scrubbing.current)clock?.seek((start.current+90)*4);
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={e=>{
        const root=e.currentTarget;
        if(root.hasPointerCapture(e.pointerId)){
          const next=pointerAngleDeg(e.clientX,e.clientY,root.getBoundingClientRect());
          const delta=shortestAngleDelta(start.current,next);
          if(scrubbing.current)clock?.seek((next+90)*4);
          else if(!day&&Math.abs(delta)>276/count){spin(n=>(n+Math.sign(delta)+count)%count);start.current=next}
        }
        if(!motion||!three||e.pointerType!=='mouse')return;
        model.current?.lighting(e.nativeEvent);
        const b=root.getBoundingClientRect();
        root.style.setProperty('--rx', ((.5-(e.clientY-b.top)/b.height)*6)+'deg');
        root.style.setProperty('--ry', (((e.clientX-b.left)/b.width-.5)*6)+'deg');
      }}
      onPointerLeave={e=>{e.currentTarget.style.removeProperty('--rx');e.currentTarget.style.removeProperty('--ry')}}
      onDoubleClick={reset}
      onWheel={e=>{if(path[0]!=='recit'&&!e.ctrlKey&&!e.metaKey&&e.deltaY&&innerWidth>760)setZoom(n=>Math.max(.8,Math.min(1.07,n-Math.sign(e.deltaY)*.05)))}}
      onKeyDown={e=>{
        if(e.key==='0')reset();
        if(e.key==='+'||e.key==='-')setZoom(n=>Math.max(.8,Math.min(1.07,n+(e.key==='+'?.05:-.05))));
        const dir=e.key==='ArrowRight'||e.key==='ArrowDown'?1:e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:0;
        if(!dir)return;
        if(clock&&(e.target as Element).closest('.moment')){e.preventDefault();clock.seek(clock.time+dir*10);return;}
        const target=(e.target as Element).closest('button[data-tool]');
        if(!target)return;
        e.preventDefault();
        const list=Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('button[data-tool]'));
        list[(list.indexOf(target as HTMLButtonElement)+dir+list.length)%list.length].focus();
      }}>
      <div className="dial-board">
        <div className="dial-track"/>
        {three&&<div ref={bed} className="metal-bed" style={{top:'-20%',height:'120%'}} aria-hidden/>}
        {!closeUp&&!!(axis?.incoming.length||circuit.gates.length)&&<Gateways circuit={circuit} count={count} day={day} incoming={axis?.incoming}/>}
        <svg viewBox={closeUp?'158 158 684 684':'0 0 1000 1000'} className="dial-marks" aria-label={day?'Jour J · 24 heures, une graduation toutes les dix minutes':undefined} aria-hidden={!day}>
          <defs><linearGradient id={svgId} gradientUnits="userSpaceOnUse" x1="230" y1="290" x2="780" y2="675">
            <stop stopColor="#7fe0dd"/><stop offset=".36" stopColor="#72bdf5"/><stop offset=".72" stopColor="#afa8f8"/><stop offset="1" stopColor="#e0a0dc"/>
          </linearGradient></defs>
          {day?<DayFace/>:<>
            <circle cx="500" cy="500" r="300" fill="none" opacity={cfg.rosette?.56:.11} stroke={paint} strokeWidth={1.6}/>
            {ticks.map(t=><line key={t.index} data-crown-tick={t.index} x1={t.x1} x2={t.x2} y1={t.y1} y2={t.y2} strokeWidth={t.isHour?3:1.8} stroke={t.isHour?paint:'currentColor'} opacity={t.isHour?.92:.54}/>)}
          </>}
          {axis&&axis.nodes.map((n,i)=>n.lit&&<Ray key={n.key} round kind="network-ray" to={n.key} angle={agentIndexToAngle(i+turn,count)} label={'CIRCLE + → '+n.label} inspect={n.pick}/>)}
          {!composing&&!closeUp&&!dial&&<g className={day?'day-routes':undefined}>
            {proposal?<g className="hyp-routes">{proposal.affected.map(k=><Ray key={k} kind={k===proposal.origin?'tool-origin':'network-ray'} from={k===proposal.origin} angle={angle(k)} to={k} label={k===proposal.origin?toolName(k)+' → CIRCLE +':'Simulation · '+(proposal.trace.direct.find(t=>t.agentId===k)?.reason||toolName(k))} inspect={()=>open(k)}/>)}</g>:changed.length?<g key={update?.serial} className="value-flow">{changed.map(k=><Ray key={k} kind="link-arc" angle={agentIndexToAngle(keys.indexOf(k)+turn,count)} to={k} label={'Mise à jour · '+(isTool(k)?toolName(k):k)}/>)}</g>:
              <Routes circuit={circuit} keys={keys} turn={turn} current={current} related={related}/>}
          </g>}
        </svg>
        {day?<DayCenter/>:dial&&(navigation||axis)?<div className="wheel-core disc-core" key={dial} data-hub={dial==='+'?'circle':undefined}>
          {axis?<Circles solo="core" part="+" identity={{name:project.name,id:project.id,kind}} coreLabel={'CIRCLE + · '+(axis.centerLabel??(axis.name==='Métiers'?'Voir les familles cognitives':'Voir les métiers'))} select={axis.center}/>:navigation&&<Circles solo="core" part={dial} identity={{...navigation.identity,portrait:navigation.identity.portrait??navigation.sample}} select={navigation.overview}/>}
        </div>:<div className="wheel-core" data-hub="circle" data-updating={!!changed.length}><Capsule commands={command} kind={kind} mini energized={!!changed.length||stage==='light'||stage==='return'||stage==='dock'}/></div>}
        {!day&&!dial&&<FlowLabel circuit={circuit}/>}
        <div id="orbit-4-agent-nodes" hidden={closeUp}>
          {!instruments?otherNodes.map(({key,icon:Icon,label},i)=>{
            const a=agentIndexToAngle(i+turn,count),pos=polarToCartesian(50,50,40,a);
            const entry=axis?.nodes[i];
            const lit=entry?entry.lit:visible?.includes(key)||changed.includes(key);
            const on=axis?axis.part===key:dial?navigation?.activeTool?.key===key||dial==='+'&&!navigation?.activeTool&&key==='organisation':panel===key;
            return <button className={'dial-tool'+(changed.includes(key)?' value-received':'')} key={key} aria-label={label} title={entry?.label} aria-pressed={on} data-source="true" data-tool={key} data-upper={pos.y<49} data-flank={entry&&pos.y>13&&pos.y<17?(pos.x<50?'left':'right'):undefined} data-linked={!!lit} style={{left:pos.x+'%',top:pos.y+'%'}} onClick={()=>entry?entry.pick():dial?navigation?.drill(key):open(panel===key?'':key)}>
              <span className="dial-key"><span className="dial-face">{entry?.tool?<ToolIcon id={entry.tool}/>:Icon&&<Icon/>}</span>{!entry&&pref.detail&&quantities[key]>0&&<span className="key-number">{quantities[key]}</span>}</span><span className="key-label">{entry?.short||label}</span>
            </button>;
          }):AGENT_ORDER.map(id=>{
            const p=polarToCartesian(50,50,40,angle(id));
            const status=stateOf(id,project,report);
            const relation=related?.find(r=>r.agentId===id);
            const on=composing?draft.includes(id):id===current;
            const involved=proposal?proposal.affected.includes(id):!!impact?.affectedAgents.includes(id)||!!visible?.some(f=>f===id)||changed.includes(id)||focus?.ownerAgent===id;
            const description=status==='locked'?'Lecture seule':status==='alert'?'Point à vérifier':status==='pending'?'Décision en attente':'';
            const info=[pref.detail&&quantities[id]>0&&`${quantities[id]} éléments`,description,relation&&plain(relation.reason),focus?.ownerAgent===id&&focus.title,changed.includes(id)&&'Mis à jour',shared&&visible?.includes(id)&&`${shared.pending?'Simulation':'Collaboration'} · ${shared.name}`,(proposal?.affected.includes(id)||impact?.affectedAgents.includes(id))&&'Concerné par cette hypothèse'].filter(Boolean).join(' · ');
            return <button key={id} className={'dial-tool'+(changed.includes(id)?' value-received':'')} aria-label={toolName(id)} aria-pressed={on} title={info||toolName(id)} aria-description={info||undefined}
              data-tool={id} data-upper={p.y<49} data-flank={p.y>13&&p.y<17?(p.x<50?'left':'right'):undefined} data-state={status} data-linked={!!relation||involved} style={{left:p.x+'%',top:p.y+'%'}}
              onClick={()=>composing?pickAgent(id):open(panel===id?'':id)}>
              <span className="dial-key"><span className="dial-face"><ToolIcon id={id}/></span>
                {composing&&on?<span className="key-number">{draft.indexOf(id)+1}</span>:status==='locked'?<span className="key-number"><LockKeyhole size={12}/></span>:pref.detail&&quantities[id]>0?<span className="key-number">{quantities[id]}</span>:<i className="key-indicator"/>}
              </span>
              <span className="key-label">{toolName(id)}</span>
            </button>;
          })}
        </div>
      </div>
      {(turn!==0||Math.abs(zoom-1)>.001)&&<button className="reset-dial tag-btn" onClick={reset}>Recentrer</button>}
    </div>
  );
}

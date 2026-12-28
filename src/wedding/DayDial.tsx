import {createContext,useContext,useEffect,useEffectEvent,useId,useMemo,useState,type ReactNode,type CSSProperties} from 'react';
import {ArrowLeft,ArrowRight,ArrowUpRight,CalendarDays,Camera,ChartNoAxesColumn,Check,ChevronRight,Clock,Disc3,FileMusic,Heart,Music2,Pause,Play,Truck,Users,Utensils,Wine,Flower2,Bus,TriangleAlert,CalendarClock,HandHeart,Maximize2,Minimize2,ListChecks} from 'lucide-react';
import {formatMinutes,generateCrownTicks,minutesToAngle,polarToCartesian,describeArc} from '../agentic/engine/radial';
import {useWorkshop} from './context';
import {useMarriage} from './brief/session';
import {dayFocus} from './presentation';
import {useSettings,go} from '../settings';
import {hour,minute as parseMinute} from '../lib/wedding/model';
import {kindOf,linked,sourceId,endTime,cleanName} from '../capsules/model';
import {TrialTimes,Adjustments,PreviewNotice} from '../capsules/Network';
import {ShareHours} from '../presentation/Presenter';
import {dayEvents,dayName,focusAt,markers,relatedMoments,rings,wrap,type DayEvent,type View,type Delay,type Ring} from './day';
import './journey.css';

const levels:View[]=['Prévu','Simulé','Réel'];
const colors={moments:'#8ad9ff',services:'#b4a5ff',preparation:'#72ead2',changes:'#ffba80'};
const ticks=generateCrownTicks(500,500,286,345,144);
const title=(e:DayEvent)=>dayName(e.title);
function useClock(enabled:boolean){
  const {project,preview,agenda,item,selectItem,circle}=useWorkshop();
  const {path}=useSettings();
  const [mode,setMode]=useState<View>(preview?'Simulé':'Prévu');
  const [scrub,setScrub]=useState<number|null>(null);
  const [playing,run]=useState(false),[speed,rate]=useState(5);
  const [independent,simulate]=useState<Delay>();
  const book=useMarriage();
  // Le tableau ne confie ni le brouillon ni le retard à l’URL. Les anciens
  // liens chiffrés du récit et les essais ponctuels restent indépendants.
  const shared=enabled&&path[3]==='et-si'&&book?.wedding&&!book.stale&&!preview?book.sim?.delay:undefined;
  const delay=shared??independent;
  const [hidden,hide]=useState<Set<Ring>>(new Set());
  const [closeUp,enlarge]=useState(false);
  const isStudio=path[0]==='studio';
  const source=preview?.link.source;
  const cursor=JSON.stringify([enabled,source,agenda.day.date,path[2],path[3],path[4]]);
  const [origin,remember]=useState('');
  const [lastPreview,updated]=useState(preview);
  // Ne pas afficher une image du jour précédent pendant le changement de route.
  if(lastPreview!==preview){updated(preview);if(preview){setScrub(null);run(false)}}
  if(cursor!==origin){
    remember(cursor);
    if(!enabled)enlarge(false);
    run(false);setScrub(null);setMode(source?'Simulé':'Prévu');simulate(undefined);
    // Le changement de page précède la sélection dans l'atelier. Le créneau
    // demandé est celui du lien, jamais le dernier moment affiché.
    const suggested=Number(path[3]);
    if(shared)setMode('Simulé');
    else if(enabled&&path[3]==='reel')setMode('Réel');
    else if(enabled&&path[3]==='prevu')setMode('Prévu');
    else if(enabled&&!source&&Number.isInteger(suggested)&&suggested>=0&&suggested<=180){
      const event=project.snapshot.wedding.timeline.find(e=>encodeURIComponent(e.id)===(path[4]||path[2]));
      if(event&&suggested)simulate({id:event.id,minutes:suggested});
      setMode('Simulé');
    }
  }
  const events=useMemo(()=>enabled?dayEvents(project,agenda.day,mode,preview,delay,circle.state?.adjustments??[]):[],[enabled,mode,agenda,project,preview,delay,circle.state]);
  const visible=useMemo(()=>events.filter(e=>!hidden.has(e.ring)),[events,hidden]);
  const preferred=mode==='Simulé'&&preview?.slots[0]?.id;
  const selected=dayFocus(visible,visible.some(e=>e.id===item)?item:preferred||'') as DayEvent|undefined;
  const time=scrub??wrap(selected?.startMinutes??720);
  const current=scrub===null?selected:focusAt(visible,time,item);
  const inside=!!current&&wrap(time-current.startMinutes)<Math.max(1,current.durationMinutes);
  const relations=useMemo(()=>relatedMoments(visible,current,time),[visible,current,time]);
  const tick=useEffectEvent(()=>setScrub(t=>wrap((t??time)+speed)));
  useEffect(()=>{
    if(!playing||!enabled)return;
    const timer=window.setInterval(tick,1000);
    return()=>clearInterval(timer);
  },[playing,enabled,speed]);
  function seek(n:number){run(false);setScrub(wrap(Math.round(n)))}
  function pick(id:string,keepTime=false){
    const ring=events.find(e=>e.id===id)?.ring;
    if(ring&&hidden.has(ring))toggle(ring);
    run(false);setScrub(keepTime?time:null);selectItem(id);
  }
  function compare(next:View){if(current&&scrub!==null)selectItem(current.id);setMode(next);setScrub(null);run(false)}
  function toggle(k:Ring){
    hide(old=>{const next=new Set(old);if(next.has(k))next.delete(k);else next.add(k);return next});
  }
  function tryDelay(next?:Delay){
    if(next)pick(next.id);
    if(book&&shared){
      if(!next?.minutes)book.discard();
      else if(next.id===shared.id){
        book.write(`Retard de cérémonie de ${next.minutes} min`);
        book.tryNow({type:'delay',minutes:next.minutes});
      }
      return;
    }
    simulate(next);
  }
  return {events,visible,mode,compare,current,inside,time,playing,run,speed,rate,seek,pick,toggle,hidden,delay,shared,simulate:tryDelay,isStudio,relations,closeUp,enlarge};
}
const DayContext=createContext<ReturnType<typeof useClock>|null>(null);
export function DaySession({enabled,children}:{enabled:boolean;children:ReactNode}){
  const clock=useClock(enabled);
  return <DayContext.Provider value={enabled?clock:null}>{children}</DayContext.Provider>;
}
export const useDay=()=>useContext(DayContext);
// Même sélection et même hypothèse dans le récit et le Studio, sans copier le calendrier.
export function useDayPath(){
  const day=useDay();
  if(!day?.current)return 'jour-j';
  const {current,mode,delay}=day;
  const compare=mode==='Simulé'?'/'+(delay?.minutes??0)+(delay?'/'+encodeURIComponent(delay.id):''):mode==='Réel'?'/reel':'/prevu';
  return 'jour-j/'+encodeURIComponent(current.id)+compare;
}
function icon(e:DayEvent){
  const s=e.title;
  if(/matériel|livraison|transport/i.test(s))return Truck;
  if(/navette|bus|rotation/i.test(s))return Bus;
  if(/fleurs|installation/i.test(s))return Flower2;
  if(/accueil|invités/i.test(s))return Users;
  if(/photo|séance|image/i.test(s))return Camera;
  if(/sax/i.test(s))return Music2;
  if(/dîner|repas|menu|traiteur/i.test(s))return Utensils;
  if(/cocktail|vin d’honneur/i.test(s))return Wine;
  if(/dj|bal|danse/i.test(s))return Disc3;
  if(e.origin==='music')return FileMusic;
  if(/cérémonie|mariés/i.test(s))return Heart;
  if(e.ring==='services')return HandHeart;
  return e.ring==='preparation'?Truck:CalendarDays;
}
const displayTime=(n:number)=>`${formatMinutes(n)}${n>=1440?' +1':''}`;
const arc=(r:number,a:number,b:number)=>describeArc(500,500,r,a,b);
const pointer=(r:number,a:number)=>polarToCartesian(500,500,r,a);
export function DayFace(){
  const uid=useId();
  const {visible,current,pick,time,hidden,mode,relations}=useDay()!;
  const placed=useMemo(()=>markers(visible),[visible]);
  const neighbors=new Map(relations.map(r=>[r.event.id,r.together]));
  const pointerAngle=minutesToAngle(time);
  const color=(e:DayEvent)=>!hidden.has('changes')&&e.conflict?'#ff9186':e.trial?'#d4aaff':linked(e.id)?'#86efdc':colors[e.ring];
  const shade=(e:DayEvent)=>mode==='Réel'&&e.observed===undefined&&e.id!==current?.id ? 0.52 : 1;
  return <g className="timepiece">
    <defs>
      <linearGradient id={uid+'alloy'} x1="0" y1="0" x2=".72" y2="1"><stop stopColor="#e8e5df"/><stop offset=".14" stopColor="#797b86"/><stop offset=".33" stopColor="#323740"/><stop offset=".62" stopColor="#aaa8a5"/><stop offset=".82" stopColor="#555964"/><stop offset="1" stopColor="#bbb8b1"/></linearGradient>
      <linearGradient id={uid+'ink'} x1="0" y1="0" x2=".31" y2="1"><stop stopColor="#484d5a"/><stop offset="1" stopColor="#101017"/></linearGradient>
    </defs>
    <circle cx="500" cy="500" r="329" fill="none" stroke={`url(#${uid}alloy)`} strokeWidth="2.5"/>
    {(['moments','services','preparation','changes'] as Ring[]).map((k,i)=>{
      const r=i===3?281:165+45*i;
      return !hidden.has(k)&&<g key={k} data-ring={k} fill="none">
        <circle cx="500" cy="500" r={r} stroke={colors[k]} strokeOpacity={i===3?.25:.33} strokeWidth={i===3?8:13}/>
      </g>;
    })}
    {ticks.map(t=><g key={t.index} transform={`translate(500 500) rotate(${t.angle})`}>
      <line x1={t.isHour?311:t.index%3===0?314:317} x2="323" data-graduation={t.index} data-crown-tick={t.index} data-jour-j={t.index} stroke={t.isHour?'#e7edff':'#929ab1'} strokeWidth={t.isHour?3:1.65}/>
    </g>)}
    {ticks.filter(t=>t.isHour).map(t=>{
      const p=pointer(298,t.angle);
      return <text key={t.index} x={p.x} y={p.y} className="hour-numeral" data-major={t.isQuarterDay} dominantBaseline="central" textAnchor="middle">{String(t.minutes/60).padStart(2,'0')}</text>;
    })}
    <g transform={`translate(500 500) rotate(${pointerAngle})`} className="sweep-hand">
      <path d="M138 0H324" stroke="#fff" strokeWidth="2.3" opacity=".78"/>
      <path d="M327 -9V9L307 0Z" fill="#fff"/><circle cx="138" cy="0" r="4" fill="#fff"/>
    </g>
    {placed.map(({event:e,a,b,r})=>{
      const chosen=e.id===current?.id;
      const start=pointer(r,a);
      return <g key={e.id} fill="none" strokeLinecap="round" opacity={shade(e)} className="slot-arc" onClick={()=>pick(e.id)}>
        <title>{displayTime(e.startMinutes)} · {e.title}</title>
        {b>a&&<><path className={chosen||neighbors.get(e.id)?'arc-lit':''} d={arc(r,a,b)} stroke={color(e)} strokeWidth={chosen?14:10} opacity={chosen||neighbors.get(e.id)?1:.8} strokeDasharray={e.trial?'11 5':undefined}/>
        <path d={arc(r,a,b)} stroke="transparent" strokeWidth={28}/></>}
        <circle cx={start.x} cy={start.y} r={chosen?6:4} fill={chosen?'white':color(e)}/>
        {e.changed&&!hidden.has('changes')&&<path className="delta-arc" d={arc(281,a,a+Math.max(2,b-a))} stroke={e.conflict?'#ff887d':e.trial?'#c9a2ff':colors.changes} strokeWidth="7"/>}
      </g>;
    })}
    {placed.map(({event:e,r,angle})=>{
      const p=pointer(r,angle),Icon=icon(e),chosen=e.id===current?.id,together=neighbors.get(e.id);
      return <g transform={`translate(${p.x} ${p.y})`} data-radial-item={e.id} data-layer={e.ring} role="button" tabIndex={0} key={e.id}
        data-relation={together?'parallel':together===false?'dependency':undefined}
        className={'moment'+(e.trial?' trial-event':linked(e.id)?' agreed-event':'')} aria-label={displayTime(e.startMinutes)+' · '+e.title} aria-pressed={chosen}
        aria-description={e.note||(e.trial?'Simulation':undefined)} onClick={()=>pick(e.id)} opacity={shade(e)}
        onKeyDown={ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();pick(e.id)}}}>
        <title>{displayTime(e.startMinutes)} · {e.title}{e.durationMinutes?' · '+e.durationMinutes+' min':''}{e.conflict?' · conflit':e.trial?' · simulation':''}</title>
        <circle r="22" fill={`url(#${uid}alloy)`}/><circle r="19" fill={chosen?color(e):`url(#${uid}ink)`} stroke={color(e)} strokeWidth="2"/>
        {together!==undefined&&<circle className="relation-ring" r="25" stroke={together?'#e4f6ff':'#b5c3ff'} strokeWidth={together?3:2} fill="none" strokeDasharray={together?undefined:'4 5'}/>}
        <Icon x="-14" y="-14" width="28" height="28" color={chosen?'#10131b':'#fff'} strokeWidth="2.1"/>
        {e.conflict&&!hidden.has('changes')&&<g transform="translate(15 -16)"><circle r="10" fill="#ffaaa1" stroke="#311e21" strokeWidth="1.5"/><path d="M0 -5V1M0 4V6" stroke="#291119" strokeWidth="3"/></g>}
      </g>;
    })}
  </g>;
}
export function DayCenter(){
  const {time,current,inside,mode,visible}=useDay()!;
  const label=current?title(current):'Aucun moment';
  const next=visible.find(e=>e.id!==current?.id&&e.startMinutes>time);
  const remaining=current&&current.durationMinutes-wrap(time-current.startMinutes);
  const caption=!current?mode:!inside?'À '+formatMinutes(current.startMinutes):remaining&&remaining>0?`${remaining} min restantes`:next?'Suite à '+formatMinutes(next.startMinutes):mode;
  return <div className="day-center" data-hub="circle">
    <time className="center-hour" dateTime={hour(time)}>{formatMinutes(time)}</time>
    <div className="center-moment" tabIndex={label.length>35?0:undefined} title={label} data-length={label.length>35?'long':label.length>18?'medium':'normal'}>{label}</div>
    <span className="center-next">{mode==='Réel'&&current?.observed===undefined?'Non relevé':caption}</span>
  </div>;
}
export function DayControls(){
  const d=useDay()!;
  const {mode,compare,playing,run,speed,rate,time,seek,hidden,toggle,closeUp,enlarge}=d;
  const zoomLabel=closeUp?'Retrouver les outils':'Agrandir les couronnes';
  return <div className="transport">
    <div className="time-view"><div role="group" aria-label="Comparer les horaires" className="segment compare-day">
      {levels.map(v=><button key={v} aria-pressed={v===mode} onClick={()=>compare(v)}>{v}</button>)}
    </div>
    <button className="icon edged zoom-rings" aria-label={zoomLabel} title={zoomLabel} aria-pressed={closeUp} onClick={()=>enlarge(!closeUp)}>{closeUp?<Minimize2/>:<Maximize2/>}</button>
    </div>
    <div className="play-row">
      <button className="icon sm" aria-label="Reculer de 10 minutes" title="−10 min" onClick={()=>seek(time-10)}><ArrowLeft/></button>
      <button className="read-time" aria-label={playing?'Pause':'Lecture'} title={playing?'Pause':'Lecture'} onClick={()=>run(!playing)}>{playing?<Pause/>:<Play/>}</button>
      <button className="icon sm" aria-label="Avancer de 10 minutes" title="+10 min" onClick={()=>seek(time+10)}><ArrowRight/></button>
      <input aria-label="Heure affichée" className="time-entry" type="time" value={hour(time)} onChange={e=>{if(e.target.value)seek(parseMinute(e.target.value))}}/>
      <select aria-label="Vitesse de lecture" title="Minutes par seconde" value={speed} onChange={e=>rate(+e.target.value)}>
        {[1,5,15,60].map(n=><option key={n} value={n}>{n} min/s</option>)}
      </select>
    </div>
    <input type="range" aria-label="Parcourir les 24 heures" aria-valuetext={formatMinutes(time)} min="0" max="1439" step="1" value={time} onChange={e=>seek(+e.target.value)}/>
    <div role="group" className="day-filters" aria-label="Couronnes visibles">
      {(Object.keys(rings) as Ring[]).map(k=><button key={k} onClick={()=>toggle(k)} aria-pressed={!hidden.has(k)} style={{'--tone':colors[k]} as CSSProperties} title={(hidden.has(k)?'Afficher ':'Masquer ')+rings[k]}><i/>{rings[k]}</button>)}
    </div>
  </div>;
}
function RecordTime({event:e}:{event:DayEvent}){
  const {project,save,busy,preview}=useWorkshop();
  const [value,set]=useState(hour(e.observed??e.startMinutes));
  const locked=project.locks.includes('planning');
  const submit=(remove:boolean)=>{
    const actualStarts={...project.actualStarts};
    if(remove)delete actualStarts[e.id];else actualStarts[e.id]=parseMinute(value);
    void save({...project,actualStarts},remove?'Relevé retiré.':'Début réel noté. Le calendrier prévu reste intact.',['planning']);
  };
  if(preview||!e.recordable||locked)return <small>{preview?'Fermez la simulation pour noter un début réel.':locked?'Calendrier en lecture seule.':'Horaire de référence uniquement.'}</small>;
  return <form className="record-time" onSubmit={ev=>{ev.preventDefault();submit(false)}}>
    <label className="input">Début constaté<input type="time" required value={value} onChange={ev=>set(ev.target.value)}/></label>
    <button className="tag-btn" disabled={busy||!value||parseMinute(value)===e.observed}><Check size={15}/>Noter l’heure</button>
    {e.observed!==undefined&&<button type="button" className="text-action" disabled={busy} onClick={()=>submit(true)}>Retirer le relevé</button>}
  </form>;
}
function DelayControl(){
  const {current,delay,simulate,run,shared,pick}=useDay()!;
  if(!current||!current.recordable)return null;
  if(shared&&shared.id!==current.id)return <button className="text-action" onClick={()=>pick(shared.id)}>Ajuster le retard de la cérémonie <ArrowRight size={15}/></button>;
  const value=delay?.id===current.id?delay.minutes:0;
  return <label className="range"><span>Retard à essayer<b>+{value} min</b></span>
    <input type="range" min="0" max="180" step="5" aria-label="Retard à essayer" value={value} onChange={e=>{run(false);simulate({id:current.id,minutes:+e.target.value})}}/>
  </label>;
}
export function DayPanel(){
  const {project,open,preview,activate,agenda}=useWorkshop();
  const {current,inside,events,mode,pick,hidden,isStudio,delay,simulate,relations}=useDay()!;
  const {days,day,incoming}=agenda;
  const target=current&&incoming.get(current.id);
  const wedding=kindOf(project)==='mariage';
  const trial=mode==='Simulé'&&preview;
  const changes=events.filter(e=>e.changed);
  const w=(trial?trial.project:project).snapshot.wedding;
  const people=current?[...new Set([
    ...w.vendors.filter(v=>current.linkedVendorIds?.includes(v.id)).map(v=>v.name),
    current.linkedGuestGroup,
    current.origin==='music'&&w.music.find(m=>m.id===current.id.slice(4))?.performer,
    linked(current.id)&&(trial?trial.project:project).links?.find(c=>!c.detached&&c.source===sourceId(current.id)&&c.fields.includes('planning'))?.name,
  ].filter(Boolean))]:[];
  const pending=project.snapshot.validations.filter(d=>d.status==='pending'&&(d.actionType==='update_schedule'||d.agentId==='planning'||d.agentId===current?.ownerAgent));
  return <div className="column day-moments">
    <div className="date-summary"><h2>{wedding?'Jour J':'Journée'}</h2>
      {days.length>1?<label className="input">Journée à afficher<select value={days.indexOf(day)} onChange={e=>pick(days[Number(e.target.value)].events[0].id)}>
        {days.map((d,i)=><option key={i} value={i} disabled={!d.events.length}>{d.date||'Date à préciser'}{!!d.events.length&&` · ${d.events.length} moment${d.events.length>1?'s':''}`}</option>)}
      </select></label>:<small>{[day.date,day.local&&project.snapshot.wedding.profile.venue].filter(Boolean).join(' · ')||'Date à préciser'}</small>}
    </div>
    <DayControls/>
    {isStudio&&<PreviewNotice/>}
    {current&&<div className="info day-info" aria-live="polite">
      <b>{!inside&&'À venir · '}{displayTime(current.startMinutes)} · {current.title}</b>
      <p>{current.zone}{current.durationMinutes>0?' · '+current.durationMinutes+' min · fin '+endTime(current.startMinutes+current.durationMinutes):''}</p>
      <small>Participants · {people.join(', ')||'à préciser'}</small>
      <small>{current.trial||mode==='Simulé'&&current.startMinutes!==current.planned?'Simulation · aucun engagement':mode==='Réel'&&current.observed!==undefined?'Début constaté':target||linked(current.id)?'Accord local · horaire validé':current.origin!=='timeline'?'Horaire de référence':current.status==='confirmed'?'Horaire confirmé':current.status==='shifted'?'Horaire décalé':'Horaire à confirmer'}</small>
      <dl className="time-comparison">{[current.planned,current.simulated,current.observed].map((n,i)=><div key={i} data-active={mode===levels[i]}><dt>{levels[i]}</dt><dd>{n===undefined?'—':displayTime(n)}</dd></div>)}</dl>
      {mode==='Réel'&&<><small>{current.observed===undefined?'Aucun début noté. L’heure prévue sert de repère.':'Relevé sur cet appareil uniquement.'}</small><RecordTime key={current.id+String(current.observed)} event={current}/></>}
      {mode==='Simulé'&&!preview&&<DelayControl/>}
      {current.note&&<p className={current.conflict?'timing-issue':'day-effect'}>{current.note}</p>}
      {current.conflict&&<small>Proposition · vérifiez les horaires liés avec les participants avant de modifier le calendrier.</small>}
      {!relations.some(r=>r.cause)&&<small>Pas de dépendance déclarée sur les pistes visibles.</small>}
      {relations.length>0&&<div className="moment-relations">{relations.map(({event,together,cause})=>{
        const Icon=icon(event);
        return <button key={event.id} data-alongside={together} onClick={()=>pick(event.id,together)}>
          <Icon/><span><small>{together?'En même temps':cause} · {displayTime(event.startMinutes)}</small>{title(event)}</span><ChevronRight/>
        </button>;
      })}</div>}
      {target?<button className="text-action" onClick={()=>{activate(target);open('connexion/'+encodeURIComponent(project.id))}}>Voir l’accord dans l’autre capsule <ChevronRight size={15}/></button>:current.origin==='timeline'?<>
        {linked(current.id)&&<button className="text-action" onClick={()=>open('connexion/'+sourceId(current.id))}>Source · {(preview?.project??project).links?.find(c=>c.source===sourceId(current.id))?.name??'Capsule'} <ChevronRight size={15}/></button>}
        <button className="text-action" onClick={()=>open('planning/'+encodeURIComponent(current.id))}>Voir dans le calendrier <ChevronRight size={15}/></button>
      </>:<button className="text-action" onClick={()=>open(current.ownerAgent+'/'+encodeURIComponent(current.id.slice(4)))}>Voir dans {current.origin==='music'?'Musique':'Logistique'} <ChevronRight size={15}/></button>}
    </div>}
    {mode==='Simulé'&&!!delay?.minutes&&<>
      <div className="column tight day-shifts"><h3>Conséquences du retard</h3>
      {events.filter(e=>e.id!==delay.id&&e.simulated!==undefined&&e.planned!==undefined&&e.simulated!==e.planned).map(e=><button key={e.id} className="text-action" onClick={()=>pick(e.id)}>{title(e)} · {displayTime(e.planned!)} → {displayTime(e.startMinutes)}</button>)}
      <small>Les moments indépendants et vos engagements restent inchangés.</small></div>
      <button className="text-action" onClick={()=>simulate(undefined)}>Retirer le retard de {delay.minutes} min</button>
    </>}
    {!preview&&pending.length>0&&<button className="row-btn" onClick={()=>open('decisions')}><ListChecks/><span>{pending.length} décision{pending.length>1?'s':''} à prendre<small>{pending[0].title}</small></span><ChevronRight className="ml-auto"/></button>}
    {trial?<><TrialTimes/>{trial.errors.map(note=><small role="alert" className="timing-issue" key={note}>{note}</small>)}{[...trial.cautions,...trial.effects].map(note=><small key={note}>{note}</small>)}</>:!preview&&<><Adjustments/><button className="row-btn" onClick={()=>isStudio?go('studio/connexions'):open('connexions')}><CalendarClock/>Simuler une intervention<ChevronRight className="ml-auto"/></button></>}
    {!!changes.length&&!hidden.has('changes')&&<div className="day-alerts"><h3>À vérifier · {changes.length}</h3>{changes.map(e=><button className="text-action" key={e.id} onClick={()=>pick(e.id)}>{e.conflict?<TriangleAlert size={15}/>:<ChartNoAxesColumn size={15}/>}<span>{title(e)} · {e.note||(e.trial?'Intervention proposée':displayTime(e.startMinutes))}</span></button>)}</div>}
    {!preview&&day.local&&<ShareHours/>}
    <h3>Moments de la journée</h3>
    {!events.length&&<p>Ajoutez un moment au calendrier ou reliez une capsule pour retrouver ici les horaires partagés.</p>}
    {events.map(e=><button className={'row-btn '+(current?.id===e.id?'chosen':'')} key={e.id} aria-pressed={current?.id===e.id} onClick={()=>pick(e.id)}>
      <b>{displayTime(e.startMinutes)}</b><span>{e.title}{e.note&&<small>{e.note}</small>}</span>
    </button>)}
    <button className="btn outline" onClick={()=>open('planning')}><Clock/>Ouvrir le calendrier</button>
  </div>;
}
export function DayStoryControls(){
  const {project,open}=useWorkshop();
  const {current,mode,inside,relations,pick}=useDay()!;
  const destination=useDayPath();
  const parallel=relations.find(r=>r.together)?.event;
  return <div className="story-transport">
    <p className="eyeline">{cleanName(project.name)}{project.isDemo?' · Démonstration':''}</p>
    <DayControls/>
    <div className="day-highlight">{current?<><b>{!inside&&'À venir · '}{displayTime(current.startMinutes)} · {title(current)}</b>
      <small>{mode==='Réel'&&current.observed===undefined?'Début non relevé · horaire prévu':current.note||[current.zone,current.durationMinutes?current.durationMinutes+' min':''].filter(Boolean).join(' · ')}</small>
      {parallel&&<button className="text-action" onClick={()=>pick(parallel.id,true)}>En même temps · {title(parallel)} <ChevronRight size={14}/></button>}</>:'Aucun moment sur ces couronnes.'}</div>
    {mode==='Simulé'&&<DelayControl/>}
    <button className="btn light" onClick={()=>open(destination)}>{kindOf(project)==='mariage'?'Ouvrir le jour J':'Ouvrir ma journée'} <ArrowUpRight/></button>
  </div>;
}

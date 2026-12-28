import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, lazy, Suspense, type TouchEvent } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Heart,
  PenTool,
  CirclePlay,
  FileText,
  ListChecks,
  LayoutGrid,
  BookOpen,
  Network,
  CircleHelp,
  ChevronDown,
  Mouse,
  Pause,
  Volume2,
} from 'lucide-react';
import { weddingChapters, exampleGroups } from '../reference/chapters';
import {DaySession} from '../wedding/DayDial';
import {useWorkshop} from '../wedding/context';
import {kindOf,profileOf} from '../capsules/model';
import {
  useSettings,
  selected,
  num,
  guide,
  go,
} from '../settings';
import Filaments from '../components/Filaments';
import { Capsule } from '../components/Capsule';
import { RouteButton, SkillIcon, Loading } from '../components/Common';
import Constellation from '../capsules/Constellation';
import type { Project } from '../wedding/local';
const Scene=lazy(()=>import('../components/StoryScenes'));
const Trajectory=lazy(()=>import('../capsules/Trajectory'));
function Memories({project}:{project?:Project}){
  const stats=project&&{notes:project.docs.length};
  return <>
   <RouteButton to="application/documents"><FileText/>Documents {!!stats?.notes&&`· ${stats.notes}`}</RouteButton>
   <RouteButton to="application/me" style="btn light">Ouvrir ME <ArrowUpRight/></RouteButton>
   <RouteButton to="application/memoire"><ListChecks/>Journal</RouteButton>
  </>
}
export default function Story() {
  const { cfg, speak, reading, path, zen, motion, present } = useSettings();
  const {project:record,active}=useWorkshop();
  const wedding=kindOf(record)==='mariage';
  const [open, setOpen] = useState<false|'chapters'|'examples'|'about'>(false);
  const menu=useRef<HTMLDivElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const [trace,follow]=useState('');
  const last = useRef(0),
    travel = useRef(0),
    settle = useRef(0),
    touch = useRef<{x:number;y:number}|null>(null),
    section = useRef<HTMLDivElement>(null);
  const chosen=selected(cfg);
  const book=weddingChapters(cfg,chosen,active);
  const links=record?.links?.filter(c=>!c.detached)??[];
  const saved=profileOf(record);
  if(!wedding){
    book[1]={...book[1],eyebrow:'AI · Vos talents',title:'Tout commence par vous.',lead:'Décrivez ce que vous savez faire. AI retrouve les compétences déclarées qui répondent à un besoin.'};
    book[2]={...book[2],title:record?.name||'Votre capsule',lead:saved?.talents.length?'Talents déclarés : '+saved.talents.join(', ')+'.':'Dans Ma capsule, ajoutez vos compétences et vos prestations. Votre mémoire reste séparée.',selection:''};
    book[5]={...book[5],eyebrow:'Votre calendrier · 24 heures',title:'Votre journée.',lead:'Touchez le cadran pour retrouver vos moments et les horaires convenus avec les autres capsules.'};
  }
  if(links.length)book[2]={...book[2],lead:links.map(l=>l.name).join(', ')+' · '+links.length+' connexion'+(links.length>1?'s':'')+' validée'+(links.length>1?'s':'')+'. Retrouvez uniquement les informations autorisées.'};
  const index = Math.min(book.length - 1, Math.max(0, (Number.parseInt(path[1]) || 1) - 1));
  const group=exampleGroups.find(g=>g.parts[0].id===book[index].id);
  const chapter={...book[index],...group?.parts.find(part=>part.id===path[2])},hero=index===0;
  const tracing=hero&&!!trace;
  // Le recto et son déploiement appartiennent tous deux au premier chapitre.
  const cover=hero&&!path[1]&&!tracing&&!zen;
  const opening=index<3&&!tracing;
  const example=!!group;
  const {id,title,lead,eyebrow}=tracing?{...chapter,eyebrow:'Simulation locale · Mariage',title:'Camille & Gabriel',lead:'Choisissez une capsule. CIRCLE + reçoit ses informations autorisées et les distribue aux outils concernés.'}:chapter;
  const count=book.length;
  const step = useCallback((n: number,exampleId='') => {
    if (n >= -1 && n < count) {
      section.current?.style.setProperty('--direction',n<index?'-1':'1');
      go(n<0?'recit':'recit/' + (n + 1)+(exampleId?'/'+exampleId:''));
      setOpen(false);
      follow('');
    }
  },[count,index]);
  const advance=useCallback((direction:number)=>{
    if(cover&&direction<0)return;
    step(cover?0:index+direction);
  },[cover,index,step]);
  if(zen&&open)setOpen(false);
  if(index!==0&&trace)follow('');
  useEffect(()=>{
    if(open&&menu.current?.isConnected)menu.current.querySelector('button')?.focus({preventScroll:true});
  },[open]);
  useLayoutEffect(()=>{
    section.current?.scrollTo(0,0);
    section.current?.style.removeProperty('--pull');
    travel.current=0;
    touch.current=null;
    return ()=>clearTimeout(settle.current);
  },[id,cover,tracing,zen,motion]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      const view=section.current;
      if(!view?.isConnected||e.altKey||e.metaKey||e.ctrlKey)return;
      if(e.key==='Escape'&&menu.current){setOpen(false);trigger.current?.focus();return}
      if (open||e.target instanceof Element && e.target.closest('input,select,textarea,dialog,.wheel,.level-pop'))
        return;
      if (document.querySelector('dialog[open]')) return;
      if(['ArrowDown','ArrowUp','PageDown','PageUp','ArrowLeft','ArrowRight','Home','End'].includes(e.key))e.preventDefault();
      if(['ArrowDown','PageDown','ArrowUp','PageUp'].includes(e.key)){
        const direction=e.key.endsWith('Down')?1:-1;
        if(direction===1?view.scrollTop+view.clientHeight<view.scrollHeight-2:view.scrollTop>2){
          view.scrollBy(0,direction*Math.max(48,view.clientHeight*.78));
          return;
        }
        advance(direction);
      }
      if (e.key==='ArrowLeft') advance(-1);
      if (e.key==='ArrowRight') advance(1);
      if (e.key === 'Home') step(-1);
      if (e.key === 'End') step(count - 1);
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [count,step,advance,open]);
  // Le geste décale les plans sans remonter la scène WebGL à chaque pixel.
  // Une planche plus haute que l’écran se lit d’abord par défilement natif.
  const shift = (dy:number,gesture:'wheel'|'drag'|'release') => {
    const el = section.current;
    if (!el?.isConnected || open || zen || Date.now()-last.current < (motion?670:310)) return;
    clearTimeout(settle.current);
    const rest=()=>{travel.current=0;el.style.removeProperty('--pull')};
    if ((dy>0&&(index===count-1||el.scrollTop+el.clientHeight<el.scrollHeight-2)) || (dy<0&&(cover||el.scrollTop>2)))return rest();
    const wheel=gesture==='wheel';
    const distance=wheel?travel.current+dy:dy;
    travel.current=distance;
    if(motion)el.style.setProperty('--pull',String(Math.max(-1,Math.min(1,distance/(wheel?155:180)))));
    if(gesture==='drag')return;
    const finish=()=>{
      if(!el.isConnected||document.querySelector('dialog[open],.reader-pocket')||Math.abs(distance)<(wheel?26:64))return rest();
      last.current=Date.now();
      advance(Math.sign(distance));
    };
    if(wheel&&Math.abs(distance)<120)settle.current=window.setTimeout(finish,110);
    else finish();
  };
  // Le défilement concerne aussi la zone de l’en-tête, mais jamais une boîte
  // de dialogue ou un contrôle en cours de manipulation.
  const onWheel=useEffectEvent((e:WheelEvent)=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||!e.deltaY||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;
    if(e.target instanceof Element&&e.target.closest('dialog,select,textarea,.level-pop,.center-moment'))return;
    const unit=e.deltaMode===1?16:e.deltaMode===2?window.innerHeight:1;
    shift(e.deltaY*unit,'wheel');
  });
  useEffect(()=>{
    const wheel=(e:WheelEvent)=>onWheel(e);
    window.addEventListener('wheel',wheel,{passive:true});
    return ()=>window.removeEventListener('wheel',wheel);
  },[]);
  function swipe(e:TouchEvent,done:boolean){
    if(!touch.current)return;
    const point=e.changedTouches[0],{x,y}=touch.current;
    const dy=y-point.clientY;
    shift(e.touches.length>1||Math.abs(x-point.clientX)>Math.abs(dy)?0:dy,done?'release':'drag');
    if(done||e.touches.length>1)touch.current=null;
  }
  const createRoute=active?'application/genesis':'application/circle';
  return (
    <DaySession enabled={id==='jour'&&active}><main
      className={'story ' + (hero ? 'hero' : 'chapter') + ' story-' + id+(opening?' opening':'')}
      data-cover={cover||undefined}
      aria-label={cover?title+' '+lead:undefined}
      onTouchStart={e=>{touch.current=e.touches.length===1&&!(e.target as Element).closest('input,select,textarea,.wheel,.level-pop')?{x:e.touches[0].clientX,y:e.touches[0].clientY}:null}}
      onTouchMove={e=>swipe(e,false)} onTouchEnd={e=>swipe(e,true)}
      onTouchCancel={()=>{touch.current=null;shift(0,'release')}}
    >
      <div ref={section} className="story-viewport">
        <div className="story-sheet" key={opening?'opening':id==='mini-site'?'faire-part':id}>
          {cover&&<a className="founder-entry" href="#/application/parcours/fondateur/accueil" aria-label="Parcours du fondateur"><img src="/identites/matt-mez-sax.webp" alt=""/>Parcours du fondateur <ArrowUpRight size={16}/></a>}
          <div className="story-copy" key={id} aria-live="polite" inert={cover}>
            {group?<div className="story-family" role="group" aria-label={group.name}>
              <small>Simulation</small>{group.parts.map(t=><button key={t.id} aria-current={t.id===id} onClick={()=>step(index,t.id)}>{t.title}</button>)}
            </div>:<div className="kicker">{eyebrow}</div>}
            <h1>{title}</h1>
            <p>{lead}{hero&&!tracing&&<> <button className="follow-circle" onClick={()=>follow('sax')}><CirclePlay size={16}/>Suivre une connexion</button></>}</p>
          </div>
          <div className="product-floor">
            <Filaments />
            {tracing?<Suspense fallback={<Loading/>}><Trajectory source={trace} choose={follow}/></Suspense>:opening?<Constellation frame={id} connected={hero&&!cover}/>:example||['liens','essais','jour'].includes(id)?<Suspense fallback={<Loading/>}><Scene scene={id}/></Suspense>:(
              <Capsule
                kind={kindOf(record)}
                asm={id==='me'?'separated':'assembled'}
                mini
                focus={id}
                commands={(panel) => go('application/' + panel)}
              />
            )}
            {id==='skills'&&<div className="attached-skills" aria-label={chapter.selection}>
              {links.length?links.slice(0,4).map(l=><button className="tag-btn" key={l.source} onClick={()=>go('application/connexion/'+l.source)}>{l.name}</button>):wedding&&chosen.map((s,i)=><button key={s.id} className="tag-btn" onClick={()=>go('application/skill-'+s.id)} style={{animationDelay:`${i*.1+.25}s`}}><SkillIcon s={s} size={17}/>{s.name}</button>)}
            </div>}
          </div>
          {!example&&<div className="story-actions" key={'actions-'+id}>
            {id==='jour'&&active?<Suspense fallback={<Loading/>}><Scene scene="lecture"/></Suspense>:tracing?<>
              <button className="btn outline" onClick={()=>follow('')}><ArrowLeft/>Retour</button>
              <RouteButton to={'application/demo/'+trace+'/jour-j'} style="btn light">Simuler dans Jour J <ArrowUpRight/></RouteButton>
            </>:hero ? (
              <>
                <button className="btn light" onClick={() => advance(1)}>
                  {cover?'Découvrir AIME':'Continuer'} <ArrowDown />
                </button>
                <RouteButton to="application/atelier"><PenTool/>Atelier métiers</RouteButton>
                <RouteButton to="application/demo">
                  <Heart />
                  Démo mariage
                </RouteButton>
              </>
            ) : id === 'skills' ? (
              <RouteButton to={links.length?'studio/connexions':'studio/talents'} style="btn light">{links.length?'Voir les connexions':'Choisir mes compétences'} <ArrowUpRight/></RouteButton>
            ) : id==='me'?<Memories project={record}/>:!wedding?<RouteButton to={id==='ai'?'studio/talents':'application/demo'} style="btn light">{id==='ai'?'Déclarer mes talents':'Essayer la démo'} <ArrowUpRight/></RouteButton>:id === 'ai' ? (
              <RouteButton to={createRoute} style="btn light">{active?'Raconter notre histoire':'Activer Mariage'} <ArrowUpRight/></RouteButton>
            ) : (
              <RouteButton to={!active?'application/circle':id==='jour'?'application/jour-j':id==='liens'?'application/essais':'application/jumeau'} style="btn light">
                {!active?'Activer Mariage':id==='jour'?'Ouvrir le jour J':id==='liens'?'Essayer avec mes chiffres':'Explorer les scénarios'} <ArrowUpRight/>
              </RouteButton>
            )}
          </div>}
        </div>
      </div>
      <div className="markers" aria-label="Chapitres">
        {book.map((ch, i) => (
          <button
            key={ch.id}
            className={i === index ? 'current' : ''}
            onClick={() => step(i)}
            title={ch.title}
            aria-label={'Chapitre ' + (i + 1) + ' : ' + ch.title}
            aria-current={index === i ? 'step' : undefined}
          >
            <i />
          </button>
        ))}
      </div>
      <footer className="reader">
        <div className="reader-start">
          <button ref={trigger} className="reader-mode" aria-expanded={!!open} onClick={() => setOpen(open?false:'chapters')}>
            <i />
            Chapitres
            <ChevronDown />
          </button>
          <span className="divider" />
          <button className="speak" aria-label={reading?'Arrêter':'Lire'} onClick={() => speak(title + ' ' + lead + (chapter.selection?' '+chapter.selection:''))}>
            {reading ? <Pause /> : <Volume2 />}
            <span>{reading ? 'Arrêter' : 'Lire'}</span>
          </button>
          {open && (
            <>
              <div className="dismiss" onClick={() => setOpen(false)} />
              <div ref={menu} className="reader-pocket" key={open}>
              {open==='examples'?<div className="level-pop example-index">
                <button className="text-action" onClick={()=>setOpen('chapters')}><ArrowLeft size={15}/>Chapitres</button>
                <div><small>Premiers essais</small><button onClick={()=>step(3)}>La réception</button><button onClick={()=>step(4)}>L’imprévu</button></div>
                {exampleGroups.map(g=><div key={g.name}><small>{g.name}</small>{g.parts.map(part=><button key={part.id} className={id===part.id?'chosen':''} onClick={()=>step(book.findIndex(c=>c.id===g.parts[0].id),part.id)}>{part.title}</button>)}</div>)}
              </div>:open==='about'?<div className="level-pop pocket-about">
                <button className="text-action" onClick={()=>setOpen('chapters')}><ArrowLeft size={15}/>Chapitres</button>
                <h2>Pourquoi AIME® ?</h2>
                <p>Architecture Intelligente de la Mémoire Ensemble. Une seule identité peut participer à plusieurs projets. Le mariage est le premier univers, pas la limite du système.</p>
                <p><b>ME</b> garde vos informations et préférences. <b>AI</b> rassemble les compétences et les ressources que vous choisissez de mobiliser. Le <b>+</b> les relie à une demande et vous laisse décider.</p>
                <p>Un geste peut changer les repas, les places et le budget. Les exemples font les calculs sur une copie. Ils ne passent pas commande et n’envoient rien.</p>
                <p>Pour transmettre un savoir-faire, partagez le modèle d’une formule avec votre accord. Votre identité, vos documents et vos essais n’en font pas partie.</p>
                <p>Les données restent dans le profil de ce navigateur. Elles ne sont pas chiffrées sur cet appareil. Gardez une sauvegarde chiffrée avant d’en changer.</p>
                <button className="text-action" onClick={()=>speak(menu.current?.querySelector('.pocket-about')?.textContent??'')}><Volume2 size={16}/>{reading?'Arrêter':'Écouter'}</button>
              </div>:<div className="level-pop pocket-index">
                <div className="pocket-links">
                  <button onClick={()=>{setOpen(false);present({mode:'Connexions',count:100})}}><Network/>Une seule action. Tout ce qui change.</button>
                  <button onClick={()=>setOpen('examples')}><LayoutGrid/>Exemples</button>
                  <button onClick={()=>go(cover?guide:guide+(example||id==='liens'||id==='essais'?'/exemples/'+id:'/chapitres/'+(index+1)))}><BookOpen/>Mode d’emploi</button>
                  <button onClick={()=>setOpen('about')}><CircleHelp/>Pourquoi AIME® ?</button>
                </div>
                <div className="chapter-list">
                <small>Chapitres</small>
                {book.map((part,i) => (
                  <button
                    key={part.id}
                    className={index===i?'chosen':''}
                    onClick={()=>step(i)}
                  >
                    {num(i+1)} · {part.title}
                  </button>
                ))}
                </div>
              </div>}
              </div>
            </>
          )}
        </div>
        {zen&&<div className="presented-story"><b>{title}</b><span>{lead}</span></div>}
        <button className="scroll-invite" onClick={() => index===count-1?step(-1):advance(1)}>
          <Mouse />
          {index === book.length - 1 ? 'Retour au début' : 'Défiler pour explorer'}
        </button>
        <div className="reader-end">
          <span className="counter">
            <strong>{num(index + 1)}</strong>
            <span>/</span>
            {num(book.length)}
          </span>
          <button
            className="icon edged"
            aria-label="Chapitre précédent"
            disabled={cover}
            onClick={() => advance(-1)}
          >
            <ArrowLeft />
          </button>
          <button
            className="icon edged"
            aria-label="Chapitre suivant"
            disabled={index === book.length - 1}
            onClick={() => advance(1)}
          >
            <ArrowRight />
          </button>
        </div>
      </footer>
    </main></DaySession>
  );
}

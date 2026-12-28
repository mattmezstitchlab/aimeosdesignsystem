import {ArrowUpRight,CircleDot,Layers,Maximize2} from 'lucide-react';
import {Mesh,Key} from '../design-system/Ink';
import {polar} from '../design-system/reference';
import {groups,type Part} from '../capsules/Circles';
import {num} from '../settings';
import {parts,type Layer} from './usage';

// Trois vues orthogonales. Le tissage et les clés de couches restent ceux du
// Design System ; les cotes de cette planche sont des unités de dessin.
export function Face({part}:{part:Part}){
  const plus=part==='+';
  return <svg className="ds-vector use-face" viewBox="-120 -120 240 240" aria-hidden="true">
    <circle r="109" className="ds-axes"/>
    <path className="ds-axes" d="M0 -120V120M-120 0H120"/>
    <circle className="use-boundary" r="100" fill="white"/>
    <circle r="96" className="ds-detail"/>
    <circle r="82" className="ds-detail"/>
    {Array.from({length:96},(_,i)=>{
      const a=polar(i%8===0?83:i%4===0?87:90,i*3.75),b=polar(94,i*3.75);
      return <line key={i} className={i%8===0?'ds-contour':'ds-construction'} x1={a.x} y1={a.y} x2={b.x} y2={b.y}/>;
    })}
    <path className="ds-contour" d="M0-115v14M0 101v14M-115 0h14M101 0h14"/>
    {plus?<>
      <Mesh size={79}/><circle r="31" fill="white" className="ds-contour"/>
      <path d="M-14 0h28M0-14v28" className="use-cross"/>
    </>:<>
      <circle r="77.5" className="ds-construction"/>
      <path d="M0-77v17m0 120v17M-77 0h17M60 0h17" className="ds-detail"/>
      <text y="20" x={part==='AI'?-1:-2} textAnchor="middle" fontSize="58" fontWeight="530" letterSpacing="-3.6">{part}</text>
    </>}
    {part!=='AI'&&<Pin x={-100}/>}{part!=='ME'&&<Pin x={100}/>}
  </svg>;
}
function Pin({x}:{x:number}){
  return <g transform={`translate(${x},0)`}><circle r="4.4" fill="white" className="ds-contour"/><circle r="2" fill="currentColor" stroke="none"/></g>;
}

function Stack({part,rows,open,current}:{part:Part;rows:Layer[];open:(k:string)=>void;current?:string}){
  const half=(rows.length-1)*19;
  return <svg className="ds-vector use-stack" viewBox="-126 -155 252 310" role="group" aria-label={'Couches : '+parts[part]}>
    <path d="M0-153V153M-112 -128V128M112 -128V128" className="ds-axes"/>
    {rows.map((l,i)=><Key label={l.name} key={l.key} pressed={l.key===current} action={()=>open(l.key)}>
      <g transform={`translate(0 ${38*i-half+8})`} data-layer-id={l.key}>
        <path d={i?'M-112 -19v38a112 29 0 0 0 224 0v-38a112 29 0 0 1-224 0Z':'M-112 0v19a112 29 0 0 0 224 0V0'} className="ds-ring use-band" fill="white"/>
        {i?<path d="M-112 0a112 29 0 0 0 224 0" className="ds-contour"/>:<ellipse rx="112" ry="29" className="use-band" fill="white"/>}
        <path d={i?'M-105 0a105 25 0 0 0 210 0':'M-105 0a105 25 0 1 0 210 0a105 25 0 1 0-210 0'} className="ds-construction"/>
        {!i&&<text y="6" fontSize="23" fontWeight="570" textAnchor="middle">{part}</text>}
        <text y="43" fontSize="13" textAnchor="middle" fontWeight="480">{l.label}</text>
      </g>
    </Key>)}
    <path className="ds-contour" d="M-4-145h8M-4 145h8"/>
  </svg>;
}

type PlanProps={rows:Layer[];open:(k:string)=>void;zoom?:()=>void;split:boolean;display:(value:boolean)=>void};
export function CirclesPlan({rows,open,zoom,split,display}:PlanProps){
  return <section className={'use-paper use-plan'+(split?' separated':'')} aria-label="Plan de la capsule AI + ME">
    <i/><i/><i/><i/>
    <div className="use-legend"><span>Fig. 01 <em>/</em> AI + ME</span>
      <div className="use-views" role="group" aria-label="Vue du dessin">
        <button type="button" aria-pressed={!split} onClick={()=>display(false)}><CircleDot/>Vue de face</button>
        <button type="button" aria-pressed={split} onClick={()=>display(true)}><Layers/>Couches</button>
      </div>
      {zoom&&<button type="button" aria-label="Agrandir le dessin" title="Agrandir le dessin" onClick={zoom}><Maximize2/></button>}
    </div>
    <div className="use-plates">
      {groups.map(part=>{
        const group=rows.filter(l=>l.group===part);
        const select=()=>open(part==='+'?'connexions':group[0].key);
        const label=<span className="use-cap">{parts[part]}<ArrowUpRight/></span>;
        return split?<div key={part} className="use-piece"><Stack part={part} rows={group} open={open}/><button type="button" onClick={select}>{label}</button></div>:
          <button type="button" key={part} className="use-piece" onClick={select} aria-label={part+' · '+parts[part]}><Face part={part}/>{label}</button>;
      })}
    </div>
  </section>;
}
export function LayerPlan({active,rows,open}:{active:Layer;rows:Layer[];open:(key:string)=>void}){
  const group=rows.filter(l=>l.group===active.group);
  return <div className="use-paper use-slice"><i/><i/><i/><i/>
    <div className="use-legend"><span>{active.group} <em>/</em> {parts[active.group]}</span></div>
    <Stack rows={group} part={active.group} current={active.key} open={open}/>
    <small>Couche {num(group.indexOf(active)+1)} / {num(group.length)}</small>
  </div>;
}

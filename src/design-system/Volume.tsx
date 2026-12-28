import {useMemo} from 'react';
import type {Mesh as ThreeMesh,Vector3} from 'three';
import {recovered} from '../reference/circle';
import {useSettings,type Params,type Config} from '../settings';
import type {Assembly,Camera} from '../scene/viewer';
import {Axes,Mesh} from './Ink';

// Méridiennes récupérées dans les vrais tampons du cœur. Aucune lumière, matière ou texture n’est rendue.
function profiles(cfg:Config,params:Params){
 const model=recovered({...cfg},params);
 try{
  return model.circle.children.map(o=>{
   const mesh=o as ThreeMesh,position=mesh.geometry.getAttribute('position');
   const sections=new Map<number,{z:number;r:number;ri:number}>();
   for(let i=0;i<position.count;i++){
    const z=+position.getZ(i).toFixed(6),r=Math.hypot(position.getX(i),position.getY(i));
    const section=sections.get(z)??{z,r,ri:r};section.r=Math.max(r,section.r);section.ri=Math.min(r,section.ri);sections.set(z,section);
   }
   const profile=Array.from(sections.values()).sort((a,b)=>a.z-b.z);
   mesh.geometry.computeBoundingBox();
   const corner:Vector3=mesh.geometry.boundingBox!.max;
   return {name:o.name,z0:Number(o.userData.z0),offset:Number(o.userData.ex),profile,r:corner.x,ri:Math.min(...profile.map(p=>p.ri))};
  });
 }finally{model.dispose()}
}
export default function Volume({camera,asm,wire,axes,labels}:{camera:Camera;asm:Assembly;wire:boolean;axes:boolean;labels:boolean}){
 const {cfg,params}=useSettings();
 const pieces=useMemo(()=>profiles(cfg,params),[cfg,params]);
 // Orientation/courses de scene/viewer. Projection parallèle, sans unité de fabrication.
 const pitch=camera==='top'?Math.PI/2:camera==='34'?-.28:0;
 const yaw=camera==='back'?Math.PI:camera==='side'?Math.PI/2:camera==='34'?-.76:0;
 const x=Math.sin(yaw),y=Math.sin(pitch)*Math.cos(yaw),s=Math.hypot(x,y),c=Math.abs(Math.cos(yaw)*Math.cos(pitch));
 const turn=s<.001?0:Math.atan2(y,x)*180/Math.PI;
 const spread=asm==='exploded'?1:asm==='separated'?.34:0;
 const focus=430/(params.dia/20+spread*.38);
 const back=camera==='back';
 // Les faces du tissage et du fond sont dans l’ouverture, pas derrière le fût.
 const parts=pieces.map((p,i)=>({...p,i,z:p.z0+(p.offset-.88)*spread})).sort((a,b)=>(a.z-b.z)*(back?-1:1));
 return <g>
  {axes&&<Axes w={678} h={477}/>}
  <g transform={`rotate(${turn}) scale(${focus})`}>
   {parts.map(({profile,r,ri,z,name,i})=>{
    const edge=profile.at(-1)!.z;
    const band=profile.map(p=>`${s*p.z},${p.r}`).concat([...profile].reverse().map(p=>`${s*p.z},${-p.r}`)).join(' ');
    const offset=z*s;
    const paint=wire?'none':'white';
    const rim=i<2, width=rim?'ds-contour':'ds-detail';
    const perimeter=(R:number)=>`M0 ${R}a${R*c} ${R} 0 1 1 0 ${-2*R}a${R*c} ${R} 0 1 1 0 ${2*R}`;
    // En trois quarts une paroi se referme sur son demi-cercle avant, pas sur
    // le diamètre : l’ouverture doit rester vide pour laisser voir le tissage.
    const wall=(R:number,bore=false)=>`M${-edge*s} ${-R}a${R*c} ${R} 0 0 ${bore?1:0} 0 ${2*R}H${edge*s}a${R*c} ${R} 0 0 ${bore?0:1} 0 ${-2*R}Z`;
    return <g className={width} transform={`translate(${offset} 0)`} key={name} data-piece={name}>
      {c<.001?(rim?<><polygon points={band} fill={paint}/>{profile.filter((_,j)=>j%2===0).map(p=><path key={p.z} d={`M${p.z} ${-p.r}V${p.r}`} className="ds-construction"/>) }{wire&&<><path d={`M${-edge} ${ri}H${edge} M${-edge} ${-ri}H${edge}`} strokeDasharray="3 3"/></>}</>:<line y1={-r} y2={r}/>):i===4?<g transform={`scale(${c} 1)`}><Mesh size={r/1.13*1.117}/></g>:<>
       {rim&&s>.01&&<><path d={wall(r)} fill={paint}/><path d={wall(ri,true)} fill={paint}/>
        {wire&&<g transform={`translate(${-edge*s} 0)`}><path d={perimeter(r)+perimeter(ri)} strokeDasharray="3 3" className="ds-construction"/></g>}
        {profile.filter((_,j)=>j%2===0).map(p=><path key={p.z} className="ds-construction" d={`M${p.z*s} ${-p.r}a${p.r*c} ${p.r} 0 0 0 0 ${p.r*2}`}/>)}</>}
       <g transform={`translate(${s*edge} 0)`}>
        <path d={perimeter(r)+(ri>.001?perimeter(ri):'')} fill={paint} fillRule="evenodd"/>
        {rim&&<><ellipse rx={profile[0].r*c} ry={profile[0].r} className="ds-construction"/><ellipse rx={profile[0].ri*c} ry={profile[0].ri} className="ds-construction"/></>}
        {wire&&rim&&Array.from({length:24},(_,j)=>{const a=Math.PI*j/12;return <line key={j} x1={ri*c*Math.cos(a)} x2={r*c*Math.cos(a)} y1={ri*Math.sin(a)} y2={r*Math.sin(a)} className="ds-construction"/>})}
       </g>
      </>}
    </g>;
   })}
  </g>
  {labels&&<text y="501" textAnchor="middle" fontSize="25" className="ds-code">CIRCLE +  /  {back?'REVERS':'PROJECTION PARALLÈLE'}</text>}
 </g>;
}

import * as THREE from 'three';
import { FINISHES, type Config } from '../settings';
import {arrive} from './transit';

// La même projection frontale que le cadran accessible (100 unités par diamètre).
// Les bagues, les chanfreins et les poussoirs sont des volumes de l'interface,
// distincts des pièces industrielles exportables du cœur.
export function mountCrown(host:HTMLElement,finish:Config['finish'],fail:()=>void,count=12,day=false){
  const canvas=document.createElement('canvas');
  const options={alpha:true,antialias:true,powerPreference:'low-power'} as const;
  const context=canvas.getContext('webgl2',options)??canvas.getContext('webgl',options);
  if(!context||!('drawingBufferWidth' in context))throw Error('WebGL indisponible');
  const renderer=new THREE.WebGLRenderer({canvas,context,...options});
  const camera=new THREE.OrthographicCamera(-50,50,70,-50,.1,220);
  camera.position.z=100;
  const scene=new THREE.Scene();
  const f=FINISHES[finish];
  const edge=new THREE.MeshPhongMaterial({color:f.color,shininess:34,specular:0xffffff,side:THREE.DoubleSide});
  const steel=new THREE.MeshPhongMaterial({color:f.secondary,shininess:68,specular:0xb2bfd0,side:THREE.DoubleSide});
  const dark=new THREE.MeshPhongMaterial({color:0x171820,shininess:12,specular:0x404352,side:THREE.DoubleSide});
  const key=new THREE.DirectionalLight(0xfff8ec,2.5), rim=new THREE.DirectionalLight(0xa9c7ff,1.45);
  key.position.set(-42,58,40);rim.position.set(65,-36,15);
  scene.add(new THREE.HemisphereLight(0xf2f6ff,0x4e5472,1.03),key,rim);
  const shapes:THREE.BufferGeometry[]=[];
  function lathe(group:THREE.Group,points:number[][],material:THREE.Material,segments=160){
    const geometry=new THREE.LatheGeometry(points.map(([r,h])=>new THREE.Vector2(r,h)),segments);
    shapes.push(geometry);
    const piece=new THREE.Mesh(geometry,material);
    piece.rotation.x=Math.PI/2;group.add(piece);
  }
  const base=new THREE.Group();
  if(day){
    // Un liseré au seul pourtour des heures. Les pistes portent l’information.
    lathe(base,[[32.66,-.08],[32.83,.17],[33.02,.21],[33.13,.08]],steel,300);
  }else{
    lathe(base,[[39.55,0],[39.78,.19],[40,.22],[40.27,.12],[40.42,-.1]],dark,300);
    lathe(base,[[39.87,.2],[39.98,.32],[40.08,.23]],steel,300);
    lathe(base,[[29.94,-.1],[30.15,.13],[30.45,.07],[30.62,-.16]],steel,300);
    lathe(base,[[26.55,-.3],[26.64,-.12],[26.80,-.04],[27,-.17]],dark,270);
  }
  const keycap=new THREE.Group();
  lathe(keycap,[[5.53,-.6],[6.11,-.14],[6.23,.34],[6.20,1.1],[6.05,1.55]],steel,96);
  lathe(keycap,[[5.38,1.3],[5.52,1.7],[5.81,1.94],[6,1.78],[6.16,1.48],[6.2,1.1]],edge,96);
  lathe(keycap,[[0,2.06],[4.16,2.03],[5.14,1.9],[5.42,1.78],[5.63,1.38]],dark,96);
  if(count!==12)keycap.scale.setScalar(1.16);
  for(let i=0;i<count;i++){
    const button=keycap.clone();
    button.position.set(40*Math.sin(i*2*Math.PI/count),40*Math.cos(i*2*Math.PI/count),.24);
    base.add(button);
  }
  scene.add(base);
  let frame=0;
  const draw=()=>{frame=0;renderer.render(scene,camera)};
  const resize=()=>{
    const side=Math.min(1500,Math.round(host.clientWidth*Math.min(2,Math.max(1.35,devicePixelRatio))));
    if(side>0){renderer.setSize(side,Math.round(side*1.2),false);draw()}
  };
  function lighting(e:PointerEvent){
    const box=host.getBoundingClientRect();
    key.position.set(-42+32*((e.clientX-box.left)/box.width-.5),58-32*((e.clientY-box.bottom)/box.width+.5),40);
    if(!frame)frame=requestAnimationFrame(draw);
  }
  host.appendChild(canvas);canvas.addEventListener('webglcontextlost',fail);
  const observer=new ResizeObserver(resize);observer.observe(host);resize();
  let stop:(()=>void)|undefined;
  function approach(source:HTMLElement,track:SVGPathElement,onDock:()=>void){
    stop?.();stop=arrive(scene,source,track,draw,onDock);
    return stop;
  }
  return {lighting,approach,dispose(){
    stop?.();
    observer.disconnect();cancelAnimationFrame(frame);canvas.removeEventListener('webglcontextlost',fail);
    shapes.forEach(g=>g.dispose());edge.dispose();steel.dispose();dark.dispose();renderer.dispose();renderer.forceContextLoss();canvas.remove();
  }};
}

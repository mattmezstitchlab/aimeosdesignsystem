import * as THREE from 'three';

// Relief de présentation seulement. La face est le dessin de la capsule
// sélectionnée, dans la finition courante, pas une nouvelle pièce exportable.
export function arrive(scene:THREE.Scene,button:HTMLElement,path:SVGPathElement,draw:()=>void,onDock:()=>void){
  const ai=button.querySelector('.modules'),center=button.querySelector('.circle-fallback');
  if(!ai||!center){onDock();return;}
  const face=new Image();
  const group=new THREE.Group();
  const texture=new THREE.Texture(face);
  texture.colorSpace=THREE.SRGBColorSpace;
  const trim=new THREE.MeshPhongMaterial({color:0x84bcd4,emissive:0x214c72,shininess:32,specular:0xe0f1ff});
  const front=new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false});
  front.color.setScalar(1.35);
  const shape=new THREE.Shape();
  shape.absarc(407,0,112,-Math.PI/2,Math.PI/2,false);
  shape.absarc(-407,0,112,Math.PI/2,Math.PI*1.5,false);shape.closePath();
  const body=new THREE.ExtrudeGeometry(shape,{depth:57,bevelSize:7,bevelThickness:8,bevelSegments:4,curveSegments:28});
  const disc=new THREE.CylinderGeometry(151,151,80,64).rotateX(Math.PI/2).translate(0,0,29);
  const image=new THREE.PlaneGeometry(1096,350).translate(0,0,70);
  group.add(new THREE.Mesh(body,trim),new THREE.Mesh(disc,trim),new THREE.Mesh(image,front));
  const length=path.getTotalLength(),side=path.getPointAtLength(0).x<500?-1:1;
  let raf=0,retired=false;
  let last=0,t=0;
  function dispose(){
    if(retired)return;
    retired=true;cancelAnimationFrame(raf);face.onload=face.onerror=null;
    scene.remove(group);body.dispose();image.dispose();disc.dispose();front.dispose();trim.dispose();texture.dispose();draw();
  }
  function move(time:number){
    if(retired)return;
    if(!path.isConnected){dispose();return;}
    // Conserver des positions intermédiaires sur les GPU lents, même au premier affichage.
    t+=last?Math.min(125,time-last)/1260:0;
    last=time;
    if(t>=1){dispose();onDock();return;}
    const a=Math.sin(Math.PI*t),pos=path.getPointAtLength(length*(.86*t+.14*t*t));
    // Présenter le profil dans l’intervalle libre entre les poussoirs. La
    // face revient parallèle à la rosace pour la dernière phase d’aimantation.
    const throat=THREE.MathUtils.smoothstep(pos.y,-90,47)*(1-THREE.MathUtils.smoothstep(pos.y,205,315));
    const latch=THREE.MathUtils.smoothstep(pos.y,325,485);
    group.position.set((pos.x-500)/10,(500-pos.y)/10,5+16*a);
    group.rotation.set(-.34*a,side*.42*a,side*1.48*throat,'ZXY');
    group.scale.setScalar((.019-.0075*throat)*(1-latch));
    draw();raf=requestAnimationFrame(move);
  }
  face.onload=()=>{if(!retired){texture.needsUpdate=true;scene.add(group);raf=requestAnimationFrame(move)}};
  face.onerror=()=>{dispose();onDock()};
  face.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="1096" height="350" viewBox="40 205 1096 350"><style>.half rect:last-of-type{stroke:#89d8ff;stroke-width:16px}.half text{font-size:110px}</style>${ai.innerHTML}${center.innerHTML}</svg>`);
  return dispose;
}

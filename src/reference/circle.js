// AIME® — extrait PDF, 26 pages, SHA-256 572d62716f2110f39de7ec0d2350ebebfa9b15903cf541da29a4c91c59a1b2b9
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { FINISHES } from './registry';
export function lights(scene,renderer){
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = new RoomEnvironment();
  const map=pmrem.fromScene(env, 0.04);
  scene.environment = map.texture;
  pmrem.dispose(); env.dispose();
  // Cinematic 3-point lighting matching the reference brushed titanium look
  const keyLight = new THREE.DirectionalLight(0xfff5e8, 2.0);
  keyLight.position.set(-5, 6, 8);
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0xb2d4ff, 1.05);
  rimLight.position.set(6, -1.5, 4);
  scene.add(rimLight);
  const rosetteGlow = new THREE.PointLight(0x7fbdf8, 1.4, 8);
  rosetteGlow.position.set(0, 0, 2.2);
  scene.add(rosetteGlow);
  return () => map.dispose();
}
export function recovered(config,params) {
  const A={FINISHES}, S={config,params}, PI=Math.PI;
  // Brushed metal procedural bump texture
  function brushedTexture() {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const x = c.getContext('2d');
    x.fillStyle = '#808080';
    x.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y++) {
      const v = 112 + Math.floor(Math.random() * 34);
      x.fillStyle = `rgb(${v},${v},${v})`;
      x.fillRect(0, y, 512, 1);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 2);
    return t;
  }
  const brushBump = brushedTexture();
  // Materials
  const metal = new THREE.MeshStandardMaterial({
    color: 0x9b9388, metalness: 0.92, roughness: 0.28, bumpMap: brushBump, bumpScale: 0.008, envMapIntensity: 1.05
  });
  const metal2 = new THREE.MeshStandardMaterial({
    color: 0x555049, metalness: 0.9, roughness: 0.34, bumpMap: brushBump, bumpScale: 0.006, envMapIntensity: 0.85
  });
  const ceramic = new THREE.MeshStandardMaterial({
    color: 0x1b1c20, metalness: 0.14, roughness: 0.56, envMapIntensity: 0.35
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x090a0f, metalness: 0.18, roughness: 0.65, envMapIntensity: 0.2
  });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe2c286, metalness: 1.0, roughness: 0.24 });
  const magnetMat = new THREE.MeshStandardMaterial({ color: 0xc9ced8, metalness: 1.0, roughness: 0.18 });
  const pcbMat = new THREE.MeshStandardMaterial({ color: 0x1a5648, metalness: 0.3, roughness: 0.5 });
  const battMat = new THREE.MeshStandardMaterial({ color: 0x8d93a0, metalness: 0.72, roughness: 0.34 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, transparent: true, opacity: 0.08, roughness: 0.04, clearcoat: 1.0, clearcoatRoughness: 0.03, depthWrite: false
  });
  const basic = o => new THREE.MeshBasicMaterial(Object.assign({ toneMapped: false }, o));
  function applyFinish() {
    const f = A.FINISHES[S.config.finish];
    metal.color.set(f.color);
    metal.roughness = f.roughness;
    metal.metalness = f.metalness;
    metal2.color.set(f.secondary);
  }
  function setXray(on) {
    [metal, metal2, ceramic].forEach(m => {
      if (m.transparent !== on) {
        m.transparent = on;
        m.depthWrite = !on;
        m.needsUpdate = true;
      }
      m.opacity = on ? 0.24 : 1.0;
    });
  }
  // Canvas texture helpers
  function mkTex(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }
  function mkGradient(x, w) {
    const g = x.createLinearGradient(w * 0.12, w * 0.12, w * 0.88, w * 0.88);
    g.addColorStop(0.0, '#7fe0dd');
    g.addColorStop(0.35, '#72bdf5');
    g.addColorStop(0.68, '#afa8f8');
    g.addColorStop(1.0, '#e0a0dc');
    return g;
  }
  function mkLabel(text, width, color = '#f5f2ec', size = 180, weight = 400) {
    const t = mkTex(1024, 256, (x, w, h) => {
      x.fillStyle = color;
      x.font = `${weight} ${size}px -apple-system, BlinkMacSystemFont, Helvetica, Arial, sans-serif`;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText(text, w / 2, h / 2, w - 24);
    });
    return new THREE.Mesh(new THREE.PlaneGeometry(width, width / 4), basic({ map: t, transparent: true, depthWrite: false }));
  }
  // Exact woven spirograph rosette (40 translucent overlapping gradient circles) matching Image 1
  const rosetteTex = mkTex(1024, 1024, (x, w) => {
    x.strokeStyle = mkGradient(x, w);
    x.lineWidth = 3.1;
    const k = w / 2 / 1.13;
    for (let i = 0; i < 40; i++) {
      const a = i / 40 * PI * 2;
      x.beginPath();
      x.arc(w / 2 + Math.cos(a) * 0.312 * k, w / 2 + Math.sin(a) * 0.312 * k, 0.805 * k, 0, PI * 2);
      x.stroke();
    }
  });
  const ringGradTex = mkTex(512, 512, (x, w) => {
    x.fillStyle = mkGradient(x, w);
    x.fillRect(0, 0, w, w);
  });
  // Smooth elliptical ground shadow texture
  const shadowTex = mkTex(512, 256, (x, w, h) => {
    const g = x.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(0,0,0,0.82)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.38)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
  });
  // Geometry builders
  const ex = (shape, depth, bevel = 0.05, seg = 72) => {
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: seg });
    g.translate(0, 0, -depth / 2);
    return g;
  };
  const annulus = (r, ri) => {
    const s = new THREE.Shape();
    s.absarc(0, 0, r, 0, PI * 2, false);
    const h = new THREE.Path();
    h.absarc(0, 0, ri, 0, PI * 2, true);
    s.holes.push(h);
    return s;
  };
  const rrect = (w, h, r) => {
    const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
  };
  const layer = (group, obj, name, z = 0, off = 0, flags = {}) => {
    obj.name = name;
    obj.position.z = z;
    Object.assign(obj.userData, { z0: z, ex: off }, flags);
    group.add(obj);
    return obj;
  };
  const mesh = (g, m) => new THREE.Mesh(g, m);
  const dims = () => {
    const p = S.params;
    return { R: p.dia / 20, RI: p.aper / 20, T: p.th / 10, HH: p.h / 20, half: p.len / 20, tol: p.tol / 10, mag: p.mag / 20 };
  };
  // Build CIRCLE +
  function buildCircle() {
    const { R, RI, T } = dims();
    const g = new THREE.Group();
    g.name = 'CIRCLE'; g.userData.pick = 'circle';
    const f = T / 2;
    layer(g, mesh(ex(annulus(R - 0.04, RI + 0.04), T - 0.04, 0.055, 96), metal), 'anneau_titane', 0, 0, { stl: 1 });
    layer(g, mesh(ex(annulus(RI + 0.14, RI), 0.06, 0.025, 96), metal2), 'lunette_interne', f + 0.055, 0.55);
    layer(g, mesh(new THREE.RingGeometry(R * 0.82, R * 0.855, 128), basic({ map: ringGradTex })), 'anneau_lumineux', f + 0.075, 1.1, { lum: 1 });
    layer(g, mesh(new THREE.CircleGeometry(RI + 0.01, 96), darkMat), 'fond_cavite', 0.02, 0);
    const ros = mesh(new THREE.PlaneGeometry((RI - 0.02) * 2.04, (RI - 0.02) * 2.04), basic({ map: rosetteTex, transparent: true, depthWrite: false }));
    layer(g, ros, 'rosace', f + 0.02, 1.85, { lum: 1, spin: 1 });
    // Fin des cinq couches complètes. Le bouton reste celui du SVG du PDF.
    return g;
  }
  applyFinish();
  const circle=buildCircle();
  return {circle, setXray, applyFinish, config:S.config, dispose(){
    circle.traverse(o=>{if(o.geometry)o.geometry.dispose(); if(o.material)o.material.dispose()});
    [metal,metal2,ceramic,darkMat,goldMat,magnetMat,pcbMat,battMat,glassMat,brushBump,ringGradTex,rosetteTex,shadowTex].forEach(m=>m.dispose());
  }};
}

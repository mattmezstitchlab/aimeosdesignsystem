import * as THREE from 'three';
import { recovered, lights } from '../reference/circle';
import type { Config, Params } from '../settings';
export type Assembly = 'assembled' | 'separated' | 'exploded';
export const cameras = { front: 'Face', '34': '3/4', side: 'Profil', top: 'Dessus', back: 'Dos' };
export type Camera = keyof typeof cameras;
interface Options {
  cfg: Config;
  params: Params;
  motion: boolean;
  asm: Assembly;
  camera: Camera;
  xray: boolean;
  zoom: number;
  compact: boolean;
  energized?: boolean;
}
export type Viewer = ReturnType<typeof mount>;
// Une seule présentation WebGL à la fois. Ne jamais recalculer le PMREM (lumière
// du studio) lors du passage du récit au studio ou au radial.
function equipment() {
  const element = document.createElement('canvas');
  const context =
    element.getContext('webgl2', { antialias: true, alpha: true }) ||
    element.getContext('webgl', { antialias: true, alpha: true });
  if (!context) throw Error('WebGL indisponible');
  const renderer = new THREE.WebGLRenderer({ canvas: element, context, antialias: true, alpha: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(26, 1, 0.1, 300);
  const dropEnv = lights(scene, renderer);
  return {
    renderer,
    scene,
    camera,
    dispose() {
      dropEnv();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
let parked: ReturnType<typeof equipment> | undefined;
let retire = 0;
// Adaptateur de visualisation limité aux couches effectivement livrées par le PDF.
export function mount(el: HTMLElement, options: Options, fail: () => void) {
  clearTimeout(retire);
  const gpu = parked ?? equipment();
  parked = undefined;
  const { renderer, scene, camera } = gpu;
  renderer.setPixelRatio(
    options.compact
      ? Math.max(1.75, Math.min(devicePixelRatio, 2))
      : Math.min(devicePixelRatio, innerWidth < 900 ? 1.5 : 2),
  );
  const canvas = renderer.domElement;
  el.appendChild(canvas);
  canvas.addEventListener('webglcontextlost', fail);
  let model = recovered({ ...options.cfg }, options.params);
  scene.add(model.circle);
  let state = options,
    raf = 0,
    down = false,
    startX = 0,
    startY = 0,
    spin = 0,
    tip = 0,
    goalX = 0,
    goalY = 0,
    spread = 0,
    wantSpread = 0,
    dirty = true,
    prev = 0;
  const color = new THREE.Color();
  const invalidate = () => {
    dirty = true;
    if (!raf) raf = requestAnimationFrame(render);
  };
  const apply = (next: Options) => {
    if (JSON.stringify(next.params) !== JSON.stringify(state.params)) {
      scene.remove(model.circle);
      model.dispose();
      model = recovered({ ...next.cfg }, next.params);
      scene.add(model.circle);
    }
    state = next;
    model.config.finish = state.cfg.finish;
    model.applyFinish();
    model.setXray(state.xray);
    goalX = state.camera === 'top' ? Math.PI / 2 : state.camera === '34' ? -0.28 : 0;
    if(state.energized&&state.motion&&state.compact)goalX=-.17;
    goalY =
      state.camera === 'back'
        ? Math.PI
        : state.camera === 'side'
          ? Math.PI / 2
          : state.camera === '34'
            ? -0.76
            : 0;
    wantSpread = state.asm === 'exploded' ? 1 : state.asm === 'separated' ? 0.34 : 0;
    model.circle.children.forEach((o: THREE.Object3D) => {
      if (o.userData.lum) {
        const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial;
        m.color.copy(color.setScalar(state.cfg.rosette ? state.energized?2.25:1 : 0.032));
      }
    });
    invalidate();
  };
  apply(state);
  tip = goalX;
  spin = goalY;
  spread = wantSpread;
  const resize = () => {
    const w = el.clientWidth || 300,
      h = el.clientHeight || 300;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    invalidate();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(el);
  resize();
  const onDown = (e: PointerEvent) => {
    if (state.compact) return;
    canvas.setPointerCapture(e.pointerId);
    down = true;
    startX = e.clientX;
    startY = e.clientY;
  };
  const onMove = (e: PointerEvent) => {
    if (!down) return;
    goalY += (e.clientX - startX) * 0.011;
    goalX += (e.clientY - startY) * 0.011;
    startX = e.clientX;
    startY = e.clientY;
    invalidate();
  };
  const onUp = () => {
    down = false;
  };
  canvas.onpointerdown = onDown;
  canvas.onpointermove = onMove;
  canvas.onpointerup = canvas.onpointercancel = onUp;
  function render(time: number) {
    raf = 0;
    if (document.hidden) return;
    const moving = Math.abs(goalY - spin) + Math.abs(goalX - tip) + Math.abs(spread - wantSpread) > 0.0008;
    const pulse = state.motion && state.cfg.rosette;
    if (pulse || moving) raf = requestAnimationFrame(render);
    if (!dirty && !moving && (!pulse || time - prev < 90)) return;
    dirty = false;
    prev = time;
    const k = state.motion ? (down ? 0.42 : 0.15) : 1;
    tip += (goalX - tip) * k;
    spin += (goalY - spin) * k;
    spread += (wantSpread - spread) * k;
    const R = state.params.dia / 20;
    camera.position.z = state.compact
      ? ((R + 0.015) * 192) / 158 / Math.tan((13 * Math.PI) / 180) + state.params.th / 20 + 0.04
      : (R * 1.31 + spread * 0.89) /
          Math.min(1, camera.aspect) /
          Math.tan((13 * Math.PI) / 180) /
          state.zoom +
        0.32;
    camera.updateProjectionMatrix();
    model.circle.rotation.set(tip, spin, 0);
    model.circle.children.forEach((o: THREE.Object3D) => {
      const d = o.userData;
      o.position.z = d.z0 + (d.ex - 0.88) * spread;
      if (d.spin) o.rotation.z = pulse ? time * 0.000027 : 0;
    });
    renderer.render(scene, camera);
  }
  document.addEventListener('visibilitychange', invalidate);
  return {
    update: apply,
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener('webglcontextlost', fail);
      document.removeEventListener('visibilitychange', invalidate);
      canvas.onpointerdown = canvas.onpointermove = canvas.onpointerup = canvas.onpointercancel = null;
      scene.remove(model.circle);
      model.dispose();
      canvas.remove();
      if (renderer.getContext().isContextLost() || parked) {
        gpu.dispose();
        return;
      }
      parked = gpu;
      retire = window.setTimeout(() => {
        parked?.dispose();
        parked = undefined;
      }, 45000);
    },
  };
}

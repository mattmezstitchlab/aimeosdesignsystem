import { recovered } from '../reference/circle';
import { download, type Config, type Params } from '../settings';
import type { Object3D } from 'three';
export async function exportPart(format: 'STL' | 'GLB', cfg: Config, params: Params) {
  const model = recovered({ ...cfg }, params);
  try {
    const obj = model.circle;
    if (format === 'STL') {
      const { STLExporter } = await import('three/addons/exporters/STLExporter.js');
      obj.children.slice().forEach((o: Object3D) => {
        if (!o.userData.stl) obj.remove(o);
      });
      obj.scale.setScalar(10);
      obj.updateMatrixWorld(true);
      download('AIME-anneau-etude-mm.stl', new STLExporter().parse(obj), 'model/stl');
    } else {
      const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
      obj.scale.setScalar(0.01);
      obj.children.forEach((o: Object3D) => {
        if (o.userData.lum) o.visible = cfg.rosette;
      });
      const data = await new GLTFExporter().parseAsync(obj, { binary: true });
      if (!(data instanceof ArrayBuffer)) throw Error();
      download('AIME-CIRCLE-partiel.glb', data, 'model/gltf-binary');
    }
  } finally {
    model.dispose();
  }
}

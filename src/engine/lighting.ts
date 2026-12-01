// LightingSystem: sınırlı gölgeli endüstriyel aydınlatma. Tek gölge kaynağı (anahtar ışık);
// gölge haritası yalnızca fabrika zeminini kapsar.
import {
  AmbientLight,
  Color,
  DirectionalLight,
  HemisphereLight,
  PointLight,
  type Object3D,
  type Scene,
} from "three";
import type { QualityProfile } from "./quality.ts";

export type LightRig = {
  key: DirectionalLight;
  lights: Object3D[];
  dispose(): void;
};

export function createLighting(
  scene: Scene,
  q: QualityProfile,
  area: { halfX: number; halfZ: number },
): LightRig {
  const lights: Object3D[] = [];
  const hemi = new HemisphereLight(new Color("#dfe8ee"), new Color("#4a4237"), 1.15);
  const ambient = new AmbientLight(new Color("#ffffff"), q.shadows ? 0.25 : 0.45);
  const key = new DirectionalLight(new Color("#fff1dc"), q.shadows ? 2.1 : 1.6);
  key.position.set(-6, 14, 9);
  key.target.position.set(0, 0, 0);
  lights.push(hemi, ambient, key, key.target);
  if (q.shadows) {
    key.castShadow = true;
    key.shadow.mapSize.set(q.shadowMapSize, q.shadowMapSize);
    const r = Math.max(area.halfX, area.halfZ) + 1.5;
    const cam = key.shadow.camera;
    cam.left = -r;
    cam.right = r;
    cam.top = r;
    cam.bottom = -r;
    cam.near = 1;
    cam.far = 40;
    key.shadow.bias = -0.0008;
    key.shadow.normalBias = 0.02;
    cam.updateProjectionMatrix();
  }
  if (q.extraLights) {
    // Sıcak tavan lambaları: gölgesiz, kısa menzilli.
    for (const [x, z] of [
      [-2.5, -3.5],
      [3, -1],
    ]) {
      const p = new PointLight(new Color("#ffd9a0"), 6, 7, 2);
      p.position.set(x, 3.2, z);
      lights.push(p);
    }
  }
  for (const l of lights) scene.add(l);
  return {
    key,
    lights,
    dispose() {
      for (const l of lights) {
        l.removeFromParent();
        // three r187: gölge haritasının derinlik dokusu hedefle birlikte bırakılmıyor.
        (l as DirectionalLight).shadow?.map?.depthTexture?.dispose();
        (l as { dispose?: () => void }).dispose?.();
      }
    },
  };
}

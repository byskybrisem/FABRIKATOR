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
  hemi: HemisphereLight;
  ambient: AmbientLight;
  lights: Object3D[];
  /** Atölye tavan lambaları (yalnız HIGH): iç aydınlatma gündüz de yanar (yoğunluk 4), gece 10. */
  lamps: PointLight[];
  dispose(): void;
};

/** Gün ışığı eğrisi (yerel saat 0–24): güneş açısı, renk, ortam; gece hol ve sokak lambaları. */
export function daylight(hour: number) {
  const h = ((hour % 24) + 24) % 24;
  const sun = Math.max(0, Math.sin(((h - 6) / 12) * Math.PI)); // 06:00–18:00
  const dusk = Math.max(0, 1 - Math.abs(h - 18.5) / 1.5) + Math.max(0, 1 - Math.abs(h - 6.5) / 1.5);
  const night = Math.max(0, Math.min(1, (0.25 - sun) / 0.25));
  const warm = new Color("#ffd29a"),
    noon = new Color("#fff1dc"),
    moon = new Color("#9fb4d9");
  const key = night >= 1 ? moon.clone() : noon.clone().lerp(warm, Math.min(1, dusk * 0.8));
  if (night > 0 && night < 1) key.lerp(moon, night);
  return {
    night,
    key,
    // Gece okunaklılık tabanı: oyun sahnesi gece de net görünmeli (ay ışığı + soğuk ton).
    keyIntensity: 0.5 + sun * 1.7,
    hemi: 0.45 + sun * 0.75,
    ambient: 0.16 + sun * 0.14,
    sky: new Color("#1b2124").lerp(new Color("#0b1016"), night),
    elevation: 0.35 + sun * 0.6,
  };
}

export function applyDaylight(rig: LightRig, hour: number) {
  const d = daylight(hour);
  rig.key.color.copy(d.key);
  rig.key.intensity = d.keyIntensity * (rig.key.castShadow ? 1 : 0.8);
  rig.hemi.intensity = d.hemi;
  rig.hemi.color.set("#dfe8ee").lerp(new Color("#8fa2c8"), d.night);
  // LOW (Lambert, ortam yansıması yok) gece daha çok dolgu ışığı ister: okunaklılık.
  rig.ambient.intensity = d.ambient + (rig.key.castShadow ? 0 : 0.15 + d.night * 0.55);
  for (const l of rig.lamps) l.intensity = 4 + d.night * 6;
  return d;
}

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
  const lamps: PointLight[] = [];
  if (q.extraLights) {
    // Sıcak tavan lambaları: gölgesiz, kısa menzilli.
    for (const [x, z] of [
      [-2.5, -3.5],
      [3, -1],
    ]) {
      const p = new PointLight(new Color("#ffd9a0"), 6, 7, 2);
      p.position.set(x, 3.2, z);
      lights.push(p);
      lamps.push(p);
    }
  }
  for (const l of lights) scene.add(l);
  return {
    key,
    hemi,
    ambient,
    lamps,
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

// Paylaşılan sınıf materyalleri: bütün Blender varlıkları yedi materyali paylaşır (az çizim
// çağrısı, az shader). Renk köşe renginde (palet x pişirilmiş AO). MEDIUM/HIGH profilde
// prosedürel normal ve pürüzlülük ayrıntı dokuları; LOW profilde ucuz Lambert.
import {
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshStandardMaterial,
  NoColorSpace,
  RepeatWrapping,
  RGBAFormat,
  Vector2,
  type Material,
} from "three";
import type { AssetManager } from "../assets.ts";
import type { LuxuryStyle } from "../luxury.ts";
import type { MaterialClass } from "./format.ts";

type Spec = { metal: number; rough: number; normal: number; detail: Detail };
type Detail = "brushed" | "peel" | "grain" | "smooth" | "wood" | "none";
export const CLASS_SPECS: Record<MaterialClass, Spec> = {
  metal: { metal: 0.8, rough: 0.36, normal: 0.25, detail: "brushed" },
  paint: { metal: 0.2, rough: 0.5, normal: 0.12, detail: "peel" },
  matte: { metal: 0.0, rough: 0.9, normal: 0.18, detail: "grain" },
  plastic: { metal: 0.0, rough: 0.42, normal: 0.08, detail: "smooth" },
  wood: { metal: 0.0, rough: 0.72, normal: 0.2, detail: "wood" },
  glass: { metal: 0.2, rough: 0.06, normal: 0, detail: "none" },
  light: { metal: 0, rough: 1, normal: 0, detail: "none" },
};

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Döşenebilir yükseklik alanı (64²) -> normal haritası (RG) + pürüzlülük (G kanalı ayrı doku). */
export function detailHeight(kind: Detail, size = 64): Float32Array {
  const h = new Float32Array(size * size);
  const r = rng(kind.length * 977 + 13);
  const noise = new Float32Array(size * size).map(() => r());
  const at = (x: number, y: number) => noise[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let v = 0;
      if (kind === "brushed") v = (at(x, y) + at(x + 1, y) + at(x + 2, y) + at(x - 1, y)) / 4;
      else if (kind === "peel") v = (at(x, y) + at(x + 1, y) + at(x, y + 1) + at(x + 1, y + 1)) / 4;
      else if (kind === "grain") v = at(x, y) * 0.7 + (at(x * 3, y * 3) > 0.92 ? -0.6 : 0);
      else if (kind === "wood") v = Math.sin((y + Math.sin(x * 0.2) * 3) * 0.9) * 0.35 + at(x, y) * 0.3;
      else v = 0;
      h[y * size + x] = v;
    }
  return h;
}

function detailTextures(assets: AssetManager, kind: Detail) {
  const size = 64;
  const normal = assets.texture("detail-n:" + kind, () => {
    const h = detailHeight(kind, size);
    const px = new Uint8Array(size * size * 4);
    const H = (x: number, y: number) => h[((y + size) % size) * size + ((x + size) % size)];
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const dx = (H(x + 1, y) - H(x - 1, y)) * 2,
          dy = (H(x, y + 1) - H(x, y - 1)) * 2;
        const l = Math.hypot(dx, dy, 1);
        px.set([((-dx / l) * 0.5 + 0.5) * 255, ((-dy / l) * 0.5 + 0.5) * 255, (1 / l) * 255, 255], (y * size + x) * 4);
      }
    return tex(px, size);
  });
  const rough = assets.texture("detail-r:" + kind, () => {
    const h = detailHeight(kind, size);
    const px = new Uint8Array(size * size * 4);
    for (let i = 0; i < size * size; i++) {
      const g = Math.max(0, Math.min(255, 200 + h[i] * 90));
      px.set([g, g, g, 255], i * 4);
    }
    return tex(px, size);
  });
  return { normal, rough };
}

function tex(px: Uint8Array, size: number) {
  const t = new DataTexture(px, size, size, RGBAFormat);
  t.colorSpace = NoColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

export type MaterialQuality = { cheap: boolean; detail: boolean };

/** Sınıf materyali (önbellekli: bütün sahne aynı örneği kullanır). */
export function classMaterial(assets: AssetManager, cls: MaterialClass, q: MaterialQuality): Material {
  return assets.material(`cls:${cls}:${q.cheap ? 1 : 0}${q.detail ? 1 : 0}`, () => {
    const s = CLASS_SPECS[cls];
    if (cls === "light") return new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    if (cls === "glass") {
      const m = q.cheap
        ? new MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.42 })
        : new MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.38, roughness: s.rough, metalness: s.metal });
      m.depthWrite = false;
      return m;
    }
    if (q.cheap) return new MeshLambertMaterial({ vertexColors: true });
    const m = new MeshStandardMaterial({ vertexColors: true, roughness: s.rough, metalness: s.metal });
    if (q.detail && s.detail !== "none" && s.normal > 0) {
      const d = detailTextures(assets, s.detail);
      m.normalMap = d.normal;
      m.normalScale = new Vector2(s.normal, s.normal);
      m.roughnessMap = d.rough;
    }
    return m;
  });
}

/** Andon ve ikaz lambaları: yanık hâl (ışık hesabından bağımsız). */
export function lampMaterial(assets: AssetManager, tone: "red" | "amber" | "green" | "blue" | "white" | "orange") {
  const hex = { red: "#ff3b30", amber: "#ffab2e", green: "#38d66b", blue: "#3aa0ff", white: "#fff4d6", orange: "#ff7a2a" }[tone];
  return assets.material("lamp:" + tone, () => new MeshBasicMaterial({ color: new Color(hex), toneMapped: false }));
}

/**
 * Lüks görünüm: "metal" sınıfı (makine çerçevesi, korkuluk, direk) pirinç tonuna çekilir veya
 * eski haline döner. Paylaşılan tek materyalin parametreleri yerinde değişir: yeni materyal,
 * shader derlemesi veya çizim çağrısı eklenmez; sonradan yüklenen sektör paketleri de aynı
 * (güncel) materyali kullanır.
 */
export function applyLuxuryMetal(assets: AssetManager, q: MaterialQuality, style: LuxuryStyle) {
  const m = classMaterial(assets, "metal", q) as MeshStandardMaterial | MeshLambertMaterial;
  const spec = CLASS_SPECS.metal;
  const b = style.on ? style.brass : null;
  m.color.set(b ? b.color : "#ffffff");
  m.emissive.set(b ? b.emissive : "#000000");
  if ("metalness" in m) {
    m.metalness = b ? b.metalness : spec.metal;
    m.roughness = b ? b.roughness : spec.rough;
  }
}

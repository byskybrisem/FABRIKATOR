// Parametrik model sistemi: ürünler ve ham maddeler elle modellenmez, arketip +
// parametre + palet tanımından birleştirilmiş tek geometri olarak üretilir.
// Yeni ürün = PRODUCT_PREFABS içine bir satır. Blender'da üretilen GLB modeller
// aynı kimlikle `assets/3d/manifest.json` üzerinden bu tanımların yerini alabilir.
import { Euler, Matrix4, Quaternion, Vector3, type BufferGeometry } from "three";
import { mergeParts, type AssetManager, type AtlasTile, type Part } from "./assets.ts";
// Salt okunur katalog verisi (ürün ailesi ve rengi); ekonomi fonksiyonu çağrılmaz.
import { items } from "../production/catalog.ts";
import { fnv, paletteFromColor, type Palette, type PartSpec, type Shape } from "./models/products/kit.ts";
import { PRODUCT_MODELS, productParts } from "./models/products/index.ts";

export { paletteFromColor };
export type { Palette, PartSpec, Shape };

type Params = Record<string, number>;

const box = (
  size: PartSpec["size"],
  at: PartSpec["at"],
  color: string,
  rot?: PartSpec["rot"],
): PartSpec => ({ shape: "box", size, at, color, rot });
const cyl = (
  size: PartSpec["size"],
  at: PartSpec["at"],
  color: string,
  rot?: PartSpec["rot"],
): PartSpec => ({ shape: "cyl", size, at, color, rot });

/** Arketipler: ölçüleri metre. Taban y=0'da durur. */
export const ARCHETYPES = {
  chair(p: Params, c: Palette): PartSpec[] {
    const w = p.w ?? 0.46,
      seat = p.seat ?? 0.45,
      back = p.back ?? 0.45,
      leg = 0.045;
    const parts: PartSpec[] = [box([w, 0.05, w], [0, seat, 0], c.main)];
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const)
      parts.push(box([leg, seat, leg], [(x * (w - leg)) / 2, seat / 2, (z * (w - leg)) / 2], c.dark));
    for (const x of [-1, 1])
      parts.push(box([leg, back, leg], [(x * (w - leg)) / 2, seat + back / 2, -(w - leg) / 2], c.dark));
    parts.push(box([w, 0.12, 0.03], [0, seat + back - 0.08, -(w - leg) / 2], c.main));
    parts.push(box([w, 0.06, 0.025], [0, seat + back * 0.45, -(w - leg) / 2], c.accent));
    if (p.v === 1)
      for (const x of [-1, 1]) parts.push(box([0.04, 0.04, w * 0.8], [(x * (w + 0.02)) / 2, seat + 0.2, 0], c.dark));
    return parts;
  },
  table(p: Params, c: Palette): PartSpec[] {
    const w = p.w ?? 1.1,
      d = p.d ?? 0.7,
      h = p.h ?? 0.74,
      leg = 0.06;
    const parts = [box([w, 0.05, d], [0, h - 0.025, 0], c.main)];
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const)
      parts.push(box([leg, h - 0.05, leg], [(x * (w - leg * 2)) / 2, (h - 0.05) / 2, (z * (d - leg * 2)) / 2], c.dark));
    parts.push(box([w - 0.2, 0.06, 0.02], [0, h - 0.09, (d - leg * 2) / 2], c.accent));
    if (p.v === 1) parts.push(box([w * 0.35, 0.1, d * 0.5], [0, h - 0.1, 0], c.dark));
    return parts;
  },
  shelf(p: Params, c: Palette): PartSpec[] {
    const w = p.w ?? 0.8,
      h = p.h ?? 1.2,
      d = p.d ?? 0.3,
      levels = p.levels ?? 4,
      t = 0.03;
    const parts = [
      box([t, h, d], [-(w - t) / 2, h / 2, 0], c.dark),
      box([t, h, d], [(w - t) / 2, h / 2, 0], c.dark),
      box([w, h, 0.01], [0, h / 2, -d / 2 + 0.005], c.accent),
    ];
    for (let i = 0; i < levels; i++)
      parts.push(box([w - t * 2, t, d], [0, t / 2 + (i * (h - t)) / (levels - 1), 0], c.main));
    if (p.v === 1) parts.push(box([w * 0.46, h * 0.5, 0.02], [-w * 0.24, h * 0.3, d / 2], c.accent));
    return parts;
  },
  /** Bilinmeyen/yeni ürün için ambalajlı koli; sektör rengiyle ayırt edilir. */
  crate(p: Params, c: Palette): PartSpec[] {
    const s = p.s ?? 0.5;
    const parts = [
      box([s, s * 0.8, s], [0, s * 0.4, 0], c.main),
      box([s + 0.01, 0.05, 0.08], [0, s * 0.8, 0], c.accent),
      box([0.08, s * 0.8 + 0.01, s + 0.01], [0, s * 0.4, 0], c.accent),
    ];
    // Ambalaj etiketi (v=1) veya koyu bant (v=2): aynı renkli kolilerin ayırt edilmesi.
    if (p.v === 1) parts.push(box([s * 0.4, s * 0.3, 0.012], [-s * 0.22, s * 0.42, s / 2 + 0.006], c.dark));
    if (p.v === 2) parts.push(box([s + 0.012, 0.04, s + 0.012], [0, s * 0.25, 0], c.dark));
    return parts;
  },
  plank(p: Params, c: Palette): PartSpec[] {
    const l = p.l ?? 1.2,
      t = p.t ?? 0.04,
      w = p.w ?? 0.16;
    const parts = [box([l, t, w], [0, t / 2, 0], c.main)];
    // Uç bandı (v=1) veya çift ton kenar (v=2).
    if (p.v === 1) parts.push(box([0.05, t + 0.004, w + 0.004], [l / 2 - 0.025, t / 2, 0], c.accent));
    if (p.v === 2) parts.push(box([l, t * 0.4, w * 0.25], [0, t * 0.8, w * 0.38], c.dark));
    return parts;
  },
  /** Bağlantı kutusu: üstü açık karton kutu; içinde L-braketler, cıvatalar ve somunlar, açık kapaklar. */
  kitBox(p: Params, c: Palette): PartSpec[] {
    const s = p.s ?? 0.3,
      k = s / 0.3,
      w = s,
      h = s * 0.5,
      d = s * 0.8,
      t = 0.012 * Math.max(0.7, k);
    const steel = "#aab2b6",
      dark = "#5a6266";
    const parts: PartSpec[] = [
      box([w, t, d], [0, t / 2, 0], c.dark),
      box([w, h, t], [0, h / 2, d / 2 - t / 2], c.main),
      box([w, h, t], [0, h / 2, -d / 2 + t / 2], c.main),
      box([t, h, d - 2 * t], [w / 2 - t / 2, h / 2, 0], c.main),
      box([t, h, d - 2 * t], [-w / 2 + t / 2, h / 2, 0], c.main),
      // Açık kapaklar (uzun kenarlardan dışa).
      box([w, t, h * 0.7], [0, h + h * 0.28, d / 2 + h * 0.2], c.main, [-0.9, 0, 0]),
      box([w, t, h * 0.7], [0, h + h * 0.28, -d / 2 - h * 0.2], c.dark, [0.9, 0, 0]),
      // Ön yüzde etiket.
      box([w * 0.4, h * 0.3, 0.004], [-w * 0.18, h * 0.55, d / 2 + 0.002], c.accent),
    ];
    // L-braketler: iki dik plaka.
    for (const [x, z, yaw] of [[-w * 0.24, -d * 0.12, 0.3], [w * 0.12, -d * 0.2, -0.2]] as const) {
      parts.push(box([w * 0.26, 0.012 * k, w * 0.09], [x, t + 0.006 * k, z], steel, [0, yaw, 0]));
      parts.push(box([w * 0.26, h * 0.95, 0.012 * k], [x, t + h * 0.475, z - w * 0.045], steel, [0, yaw, 0]));
    }
    // Cıvatalar (dik, gövde + altıgen başlık) ve somunlar.
    for (const [x, z, hb] of [[w * 0.3, d * 0.1, 0.34], [w * 0.12, d * 0.22, 0.28], [-w * 0.2, d * 0.2, 0.3]] as const) {
      parts.push(cyl([0.014 * k, w * hb, 0.014 * k], [x, t + (w * hb) / 2, z], dark));
      parts.push(box([0.03 * k, 0.018 * k, 0.03 * k], [x, t + w * hb + 0.009 * k, z], dark));
    }
    for (const [x, z] of [[w * 0.3, -d * 0.2], [w * 0.38, d * 0.0]] as const) parts.push(cyl([0.03 * k, 0.016 * k, 0.03 * k], [x, t + 0.008 * k, z], steel));
    if (p.v === 1) parts.push(box([w * 0.9, 0.04 * k, d * 0.1], [0, t + 0.02 * k, d * 0.38], c.accent));
    return parts;
  },
  pallet(p: Params, c: Palette): PartSpec[] {
    const l = p.l ?? 1.2,
      d = p.d ?? 1.0,
      k = l / 1.2;
    const parts: PartSpec[] = [];
    for (const z of [-0.5, 0, 0.5]) parts.push(box([l, 0.1, 0.12], [0, 0.05, z * d * 0.88], c.dark));
    for (let i = 0; i < 6; i++) parts.push(box([0.16 * k, 0.025, d], [(-0.5 + i * 0.2) * k, 0.112, 0], c.main));
    return parts;
  },
  /** Kumaş topu: karton masura üzerinde sarılı kumaş. */
  roll(p: Params, c: Palette): PartSpec[] {
    const l = p.l ?? 1.4,
      r = p.r ?? 0.16;
    return [
      cyl([r * 2, l, r * 2], [0, r, 0], c.main, [0, 0, Math.PI / 2]),
      cyl([r * 0.5, l + 0.04, r * 0.5], [0, r, 0], c.dark, [0, 0, Math.PI / 2]),
      cyl([r * 2.02, 0.06, r * 2.02], [l * (p.band ?? 0.3), r, 0], c.accent, [0, 0, Math.PI / 2]),
      ...(p.v === 1 ? [cyl([r * 2.02, 0.06, r * 2.02], [-l * (p.band ?? 0.3), r, 0], c.accent, [0, 0, Math.PI / 2])] : []),
      ...(p.v === 2
        ? [-1, 1].map((x) => cyl([r * 2.3, 0.03, r * 2.3], [(x * l) / 2, r, 0], c.dark, [0, 0, Math.PI / 2]))
        : []),
    ];
  },
  /** Çuval (un, buğday, çimento, granül): yumuşak, şişkin yuvarlak gövde, bağlı/kıvrık ağız, baskı bandı. */
  sack(p: Params, c: Palette): PartSpec[] {
    const w = p.w ?? 0.45,
      h = p.h ?? 0.18,
      d = p.d ?? 0.7,
      hh = h * 1.4;
    return [
      // Şişkin gövde (alt tabanı y=0'da, yuvarlak köşe ve üst).
      { shape: "sph", size: [w, hh, d * 0.9], at: [0, hh / 2, -d * 0.04], color: c.main },
      // Bağlı ağız: daralan boyun, ip ve açılan uç.
      { shape: "cone", size: [w * 0.5, d * 0.22, hh * 0.55], at: [0, hh * 0.45, d * 0.43], color: c.main, rot: [Math.PI / 2, 0, 0], taper: 0.45 },
      box([w * 0.2, hh * 0.1, 0.015], [0, hh * 0.45, d * 0.52], c.dark),
      // Baskı paneli (gövdeye yatık oturur).
      box([w * 0.3, 0.012, d * 0.2], [0, hh * 0.93, -d * 0.04], c.accent),
      ...(p.v === 1 ? [box([w * 1.0, hh * 0.28, d * 0.16], [0, hh * 0.45, -d * 0.04], c.accent)] : []),
    ];
  },
  /** İstiflenebilir plastik kasa: et kalınlığı, tutamak boşluğu, kaburgalar. */
  tub(p: Params, c: Palette): PartSpec[] {
    const w = p.w ?? 0.6,
      h = p.h ?? 0.32,
      d = p.d ?? 0.4,
      t = 0.025;
    const parts: PartSpec[] = [box([w, t, d], [0, t / 2, 0], c.main)];
    for (const z of [-1, 1]) parts.push(box([w, h, t], [0, h / 2, (z * (d - t)) / 2], c.main));
    for (const x of [-1, 1]) parts.push(box([t, h, d], [(x * (w - t)) / 2, h / 2, 0], c.main));
    for (const z of [-1, 1]) parts.push(box([w * 0.3, h * 0.14, 0.03], [0, h * 0.78, z * (d / 2 + 0.003)], c.dark));
    for (const x of [-0.3, 0, 0.3]) parts.push(box([0.02, h * 0.8, 0.03], [x * w, h * 0.42, d / 2 + 0.004], c.accent));
    if (p.v === 1) parts.push(box([w * 1.02, 0.02, d * 1.02], [0, h + 0.01, 0], c.dark));
    return parts;
  },
  /** Delikli metal plaka yığını. */
  plate(p: Params, c: Palette): PartSpec[] {
    const w = p.w ?? 0.5,
      d = p.d ?? 0.35,
      n = p.n ?? 6;
    const parts: PartSpec[] = [];
    for (let i = 0; i < n; i++) parts.push(box([w, 0.012, d], [0, 0.006 + i * 0.014, 0], i % 2 ? c.main : c.dark));
    if (p.v === 1) parts.push(box([w * 1.01, n * 0.014, 0.02], [0, (n * 0.014) / 2, d / 2], c.accent));
    else
      for (const x of [-1, 1])
        for (const z of [-1, 1])
          parts.push(cyl([0.04, 0.01, 0.04], [(x * w) / 3, n * 0.014 + 0.002, (z * d) / 3], c.accent));
    return parts;
  },
  /** Delikli beton briket. */
  block(p: Params, c: Palette): PartSpec[] {
    const w = p.w ?? 0.4,
      h = p.h ?? 0.2,
      d = p.d ?? 0.2;
    const extra = p.v === 1 ? [box([w * 1.01, h * 0.08, d * 1.01], [0, h * 0.96, 0], c.accent)] : [];
    return [
      ...extra,
      box([w, h * 0.25, d], [0, h * 0.125, 0], c.main),
      box([w, h * 0.75, d * 0.18], [0, h * 0.625, -d * 0.41], c.main),
      box([w, h * 0.75, d * 0.18], [0, h * 0.625, d * 0.41], c.main),
      box([w * 0.1, h * 0.75, d], [-w * 0.45, h * 0.625, 0], c.main),
      box([w * 0.1, h * 0.75, d], [0, h * 0.625, 0], c.dark),
      box([w * 0.1, h * 0.75, d], [w * 0.45, h * 0.625, 0], c.main),
    ];
  },
  /** Elektronik kart: kart, entegreler, konnektör, antistatik tepsi. */
  board(p: Params, c: Palette): PartSpec[] {
    const w = p.w ?? 0.3,
      d = p.d ?? 0.2;
    // Bileşen dizilimi: k=0 tek büyük entegre + iki küçük, k=1 sıra entegre, k=2 çift büyük, k=3 ızgara.
    const k = p.k ?? 0;
    const chips: PartSpec[] =
      k === 1
        ? [-0.3, -0.1, 0.1].map((x) => box([w * 0.14, 0.01, d * 0.5], [w * x, 0.043, 0], "#1d1f22"))
        : k === 2
          ? [-1, 1].map((z) => box([w * 0.3, 0.012, d * 0.3], [-w * 0.15, 0.044, z * d * 0.25], "#1d1f22"))
          : k === 3
            ? [0, 1, 2, 3].map((i) => box([w * 0.16, 0.01, d * 0.16], [-w * 0.25 + (i % 2) * w * 0.25, 0.043, (i < 2 ? -1 : 1) * d * 0.22], "#1d1f22"))
            : [
                box([w * 0.25, 0.012, d * 0.25], [-w * 0.15, 0.044, 0], "#1d1f22"),
                box([w * 0.12, 0.01, d * 0.12], [w * 0.2, 0.043, d * 0.2], "#1d1f22"),
                box([w * 0.12, 0.01, d * 0.12], [w * 0.2, 0.043, -d * 0.2], "#1d1f22"),
              ];
    return [
      box([w + 0.04, 0.03, d + 0.04], [0, 0.015, 0], c.dark),
      box([w, 0.008, d], [0, 0.034, 0], c.main),
      ...chips,
      box([w * 0.08, 0.02, d * 0.5], [w * 0.44, 0.048, 0], c.accent),
      cyl([0.02, 0.025, 0.02], [-w * 0.38, 0.05, d * 0.3], "#c9cdd0"),
    ];
  },
  /** Rulmanlı mil yatağı gövdesi: taban, gövde, bilezik, cıvatalar. */
  housing(p: Params, c: Palette): PartSpec[] {
    const r = p.r ?? 0.11;
    return [
      box([r * 4, r * 0.5, r * 1.4], [0, r * 0.25, 0], c.main),
      cyl([r * 2.2, r * 1.3, r * 2.2], [0, r * 1.2, 0], c.main, [Math.PI / 2, 0, 0]),
      cyl([r * 1.3, r * 1.4, r * 1.3], [0, r * 1.2, 0], c.accent, [Math.PI / 2, 0, 0]),
      cyl([r * 0.7, r * 1.45, r * 0.7], [0, r * 1.2, 0], c.dark, [Math.PI / 2, 0, 0]),
      cyl([r * 0.25, r * 0.15, r * 0.25], [-r * 1.6, r * 0.55, 0], c.dark),
      cyl([r * 0.25, r * 0.15, r * 0.25], [r * 1.6, r * 0.55, 0], c.dark),
      // Soğutma kanatları (v=1) veya ön flanş (v=2).
      ...(p.v === 1 ? [-1, 0, 1].map((i) => box([r * 0.12, r * 0.5, r * 1.3], [i * r * 0.5, r * 2.5, 0], c.dark)) : []),
      ...(p.v === 2 ? [cyl([r * 2.8, r * 0.2, r * 2.8], [0, r * 1.2, r * 0.7], c.dark, [Math.PI / 2, 0, 0])] : []),
    ];
  },
  /** Sargı bobini / iplik konisi kolisi. */
  cones(p: Params, c: Palette): PartSpec[] {
    const parts: PartSpec[] = [box([0.62, 0.04, 0.42], [0, 0.02, 0], c.dark)];
    const rc = p.r ?? 0.17;
    for (let i = 0; i < (p.n ?? 6); i++) {
      const x = -0.2 + (i % 3) * 0.2,
        z = i < 3 ? -0.1 : 0.1;
      parts.push(cyl([rc, 0.2, rc], [x, 0.14, z], i % 2 && p.v !== 1 ? c.main : c.accent));
      parts.push(cyl([0.04, 0.24, 0.04], [x, 0.16, z], c.dark));
    }
    return parts;
  },
  /** Sac rulo (bobin). */
  coil(p: Params, c: Palette): PartSpec[] {
    const r = p.r ?? 0.35,
      w = p.w ?? 0.5;
    return [
      box([r * 2.2, 0.12, w + 0.1], [0, 0.06, 0], "#7c5b39"),
      cyl([r * 2, w, r * 2], [0, r + 0.12, 0], c.main, [Math.PI / 2, 0, 0]),
      cyl([r * 0.9, w + 0.01, r * 0.9], [0, r + 0.12, 0], c.dark, [Math.PI / 2, 0, 0]),
      box([0.04, r * 2.04, 0.04], [0, r + 0.12, w / 2 - 0.05], c.accent),
    ];
  },
  /** Alaşım kütüğü demeti. */
  billets(p: Params, c: Palette): PartSpec[] {
    const parts: PartSpec[] = [];
    const th = p.r ?? 0.14,
      len = p.l ?? 0.9;
    for (let i = 0; i < (p.n ?? 7); i++) {
      const row = i < 4 ? 0 : 1,
        k = row ? i - 4 : i;
      parts.push(cyl([th, len, th], [-0.22 + k * 0.15 + row * 0.075, th / 2 + row * 0.13, 0], c.main, [Math.PI / 2, 0, 0]));
    }
    parts.push(box([0.7, 0.02, 0.05], [0, 0.18, 0.3], c.accent));
    parts.push(box([0.7, 0.02, 0.05], [0, 0.18, -0.3], c.accent));
    return parts;
  },
  /** Kapaklı tambur / varil. */
  drum(p: Params, c: Palette): PartSpec[] {
    const r = p.r ?? 0.29,
      h = p.h ?? 0.88;
    return [
      cyl([r * 2, h, r * 2], [0, h / 2, 0], c.main),
      cyl([r * 2.04, 0.03, r * 2.04], [0, h * 0.33, 0], c.dark),
      cyl([r * 2.04, 0.03, r * 2.04], [0, h * 0.66, 0], c.dark),
      cyl([r * 0.3, 0.02, r * 0.3], [r * 0.5, h + 0.01, 0], c.accent),
      // Üst kapak halkası (v=1) veya etiket bandı (v=2).
      ...(p.v === 1 ? [cyl([r * 2.1, 0.05, r * 2.1], [0, h, 0], c.accent)] : []),
      ...(p.v === 2 ? [cyl([r * 2.02, h * 0.2, r * 2.02], [0, h * 0.5, 0], c.accent)] : []),
    ];
  },
  /** Endüstriyel makara (bant). */
  roller(p: Params, c: Palette): PartSpec[] {
    const d = p.d ?? 0.09,
      l = p.l ?? 0.9;
    return [
      cyl([d, l, d], [0, 0, 0], c.main, [Math.PI / 2, 0, 0]),
      // Uç kapakları (v=1) veya orta bant (v=2).
      ...(p.v === 1 ? [-1, 1].map((z) => cyl([d * 1.15, 0.03, d * 1.15], [0, 0, (z * l) / 2], c.accent, [Math.PI / 2, 0, 0])) : []),
      ...(p.v === 2 ? [cyl([d * 1.04, l * 0.12, d * 1.04], [0, 0, 0], c.accent, [Math.PI / 2, 0, 0])] : []),
    ];
  },
} satisfies Record<string, (p: Params, c: Palette) => PartSpec[]>;

export type Archetype = keyof typeof ARCHETYPES;
export type Prefab = {
  archetype: Archetype;
  params?: Params;
  palette: Palette;
  tile?: "wood" | "steel" | "concrete";
  /** Elle tasarlanmış ürün modeli kimliği (models/products); varsa arketip yalnız uyumluluk içindir. */
  model?: string;
};

const WOOD: Palette = { main: "#c8925a", dark: "#8d5d36", accent: "#a87346" };

/** Oyundaki her ürün ve malzemenin modeli. Kimlik = katalogdaki kimlik. */
export const PREFABS: Record<string, Prefab> = {
  chair: { archetype: "chair", palette: WOOD },
  table: { archetype: "table", palette: { ...WOOD, main: "#b98250" } },
  shelf: { archetype: "shelf", palette: { main: "#d2a36c", dark: "#7a5232", accent: "#9b6b43" } },
  board: { archetype: "plank", palette: WOOD },
  kit: { archetype: "kitBox", tile: "concrete", palette: { main: "#a98658", dark: "#6d5639", accent: "#3e6f9a" } },
  pallet: { archetype: "pallet", palette: { main: "#a57d50", dark: "#7c5b39", accent: "#7c5b39" } },
  roller: { archetype: "roller", params: { l: 0.9 }, palette: { main: "#9aa3a6", dark: "#4b5457", accent: "#4b5457" } },
  // Sanayi ürünleri (industry.ts sektör ürünleri) ve ham maddeleri.
  "textile:product": { archetype: "roll", tile: "steel", palette: { main: "#e9e2d2", dark: "#8d6e4c", accent: "#3e6f9a" } },
  "textile:material": { archetype: "cones", tile: "steel", palette: { main: "#f2eee6", dark: "#9b7a52", accent: "#d9d2c0" } },
  "plastics:product": { archetype: "tub", tile: "steel", palette: { main: "#2c6fb0", dark: "#1d4f80", accent: "#255f98" } },
  "plastics:material": { archetype: "sack", tile: "steel", params: { w: 0.5, h: 0.2, d: 0.75 }, palette: { main: "#e8eaea", dark: "#9aa3a6", accent: "#2c6fb0" } },
  "food:product": { archetype: "sack", tile: "steel", palette: { main: "#f3efe6", dark: "#b5a98c", accent: "#c0392b" } },
  "food:material": { archetype: "sack", tile: "steel", params: { w: 0.5, h: 0.22, d: 0.8 }, palette: { main: "#c9a764", dark: "#8d6e3c", accent: "#5d7a46" } },
  "metal:product": { archetype: "plate", tile: "steel", palette: { main: "#a7aeb1", dark: "#7f878a", accent: "#3f4447" } },
  "metal:material": { archetype: "coil", tile: "steel", palette: { main: "#9aa3a6", dark: "#5a6266", accent: "#2f6aa3" } },
  "building:product": { archetype: "block", tile: "concrete", palette: { main: "#b2afa6", dark: "#9c998f", accent: "#8b877d" } },
  "building:material": { archetype: "sack", tile: "concrete", params: { w: 0.45, h: 0.16, d: 0.65 }, palette: { main: "#a8a8a3", dark: "#6d7579", accent: "#d9822b" } },
  "electronics:product": { archetype: "board", tile: "steel", palette: { main: "#1f6b45", dark: "#2f6aa3", accent: "#e3b02f" } },
  "electronics:material": { archetype: "board", tile: "steel", params: { w: 0.34, d: 0.24 }, palette: { main: "#2a7f55", dark: "#26292b", accent: "#c9cdd0" } },
  "automotive:product": { archetype: "housing", tile: "steel", palette: { main: "#5c7d96", dark: "#c8cdd0", accent: "#dfe3e6" } },
  "automotive:material": { archetype: "billets", tile: "steel", palette: { main: "#c8cdd0", dark: "#6d7579", accent: "#d9822b" } },
  "fashion:product": { archetype: "crate", tile: "steel", palette: { main: "#c2407a", dark: "#6d2244", accent: "#ecece6" } },
  "fashion:material": { archetype: "cones", tile: "steel", palette: { main: "#efe6d2", dark: "#9b7a52", accent: "#c99a2e" } },
};

/** Sektör kimliği -> ürün ve ham madde modeli (sanayi kataloğu, industry.ts). */
export const SECTOR_GOODS = (id: string) => ({ product: id + ":product", material: id + ":material" });

/**
 * Ürün aileleri: yeni katalog ürünü için ölçü ve renk varyantıyla anlamlı model üretir
 * (ör. "Plastik" ailesinde farklı kasa boyları). Ekonomi kataloğu ayrıdır; bu tablo yalnız
 * görsel altyapıdır ve sahte ürün eklemez.
 */
export const FAMILIES: Record<string, { archetype: Archetype; params: Record<string, [number, number]>; tile: Prefab["tile"] }> = {
  furniture: { archetype: "table", params: { w: [0.6, 1.8], d: [0.4, 0.9], h: [0.45, 0.9] }, tile: "wood" },
  seating: { archetype: "chair", params: { w: [0.4, 0.55], seat: [0.4, 0.5], back: [0.3, 0.6] }, tile: "wood" },
  storage: { archetype: "shelf", params: { w: [0.5, 1.2], h: [0.8, 2.0], levels: [2, 6] }, tile: "wood" },
  textile: { archetype: "roll", params: { l: [0.8, 1.8], r: [0.1, 0.22] }, tile: "steel" },
  plastic: { archetype: "tub", params: { w: [0.3, 0.8], h: [0.15, 0.45], d: [0.25, 0.6] }, tile: "steel" },
  bulk: { archetype: "sack", params: { w: [0.35, 0.6], h: [0.12, 0.26], d: [0.5, 0.9] }, tile: "steel" },
  sheet: { archetype: "plate", params: { w: [0.3, 0.9], d: [0.2, 0.6], n: [3, 10] }, tile: "steel" },
  masonry: { archetype: "block", params: { w: [0.3, 0.6], h: [0.1, 0.3], d: [0.1, 0.3] }, tile: "concrete" },
  electronic: { archetype: "board", params: { w: [0.15, 0.45], d: [0.1, 0.35] }, tile: "steel" },
  machined: { archetype: "housing", params: { r: [0.06, 0.18] }, tile: "steel" },
  liquid: { archetype: "drum", params: { r: [0.2, 0.32], h: [0.5, 0.95] }, tile: "steel" },
  coil: { archetype: "coil", params: { r: [0.2, 0.5], w: [0.3, 0.8] }, tile: "steel" },
  boxed: { archetype: "crate", params: { s: [0.3, 0.8] }, tile: "wood" },
};

/** Aile + kimlikten deterministik prefab (aynı kimlik her cihazda aynı model). */
export function familyPrefab(family: keyof typeof FAMILIES, id: string, palette?: Palette): Prefab {
  const f = FAMILIES[family];
  let h = 2166136261;
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const params: Params = {};
  let k = 0;
  for (const [name, [a, b]] of Object.entries(f.params)) {
    const u = ((h >>> (k * 5)) & 31) / 31;
    params[name] = name === "levels" || name === "n" ? Math.round(a + (b - a) * u) : +(a + (b - a) * u).toFixed(3);
    k++;
  }
  const hue = h % 360;
  return {
    archetype: f.archetype,
    params,
    tile: f.tile,
    palette: palette ?? { main: `hsl(${hue}, 35%, 55%)`, dark: `hsl(${hue}, 30%, 32%)`, accent: `hsl(${(hue + 40) % 360}, 45%, 45%)` },
  };
}

/** Arketipe özgü parametre aralıkları ([en az, en çok]); `v`/`k`: aksesuar ve dizilim varyantı (tamsayı). */
export const NET_RANGES: Record<Archetype, Record<string, [number, number]>> = {
  plank: { l: [0.8, 1.6], t: [0.02, 0.07], w: [0.1, 0.3], v: [0, 2] },
  pallet: { l: [1.0, 1.3], d: [0.8, 1.1] },
  plate: { w: [0.3, 0.9], d: [0.2, 0.6], n: [3, 10], v: [0, 1] },
  table: { w: [0.6, 1.8], d: [0.4, 0.9], h: [0.45, 0.9], v: [0, 1] },
  shelf: { w: [0.5, 1.2], h: [0.8, 2.0], d: [0.25, 0.45], levels: [2, 6], v: [0, 1] },
  crate: { s: [0.3, 0.8], v: [0, 2] },
  chair: { w: [0.4, 0.55], seat: [0.4, 0.5], back: [0.3, 0.6], v: [0, 1] },
  block: { w: [0.3, 0.6], h: [0.1, 0.3], d: [0.1, 0.3], v: [0, 1] },
  cones: { r: [0.13, 0.2], n: [4, 6], v: [0, 1] },
  roll: { l: [0.8, 1.8], r: [0.1, 0.22], band: [0.1, 0.4], v: [0, 2] },
  housing: { r: [0.06, 0.18], v: [0, 2] },
  board: { w: [0.15, 0.45], d: [0.1, 0.35], k: [0, 3] },
  coil: { r: [0.2, 0.5], w: [0.3, 0.8] },
  billets: { r: [0.1, 0.18], l: [0.6, 1.1], n: [5, 7] },
  drum: { r: [0.2, 0.32], h: [0.5, 0.95], v: [0, 2] },
  roller: { l: [0.5, 1.2], d: [0.05, 0.14], v: [0, 2] },
  tub: { w: [0.3, 0.8], h: [0.15, 0.45], d: [0.25, 0.6], v: [0, 1] },
  sack: { w: [0.35, 0.6], h: [0.12, 0.26], d: [0.5, 0.9], v: [0, 1] },
  kitBox: { s: [0.2, 0.45], v: [0, 1] },
};
const INT_PARAMS = new Set(["levels", "n", "v", "k"]);
const WOOD_ARCHETYPES = new Set<string>(["plank", "pallet", "table", "shelf", "crate", "chair", "kitBox"]);

/** Aynı kimlikten bağımsız 0–1 değerler: her parametre kendi karışımını alır. */
const unit = (h: number, k: number) => {
  let x = Math.imul(h ^ Math.imul(k + 1, 0x9e3779b1), 0x85ebca6b) >>> 0;
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35) >>> 0;
  x ^= x >>> 16;
  return (x >>> 0) / 4294967295;
};

const NET_CACHE = new Map<string, Prefab | null>();
/** Katalogdaki ağ ürünü/ham maddesi için ailesinden, rengi ve kimliğinden türetilen model. */
function netPrefab(id: string): Prefab | null {
  if (NET_CACHE.has(id)) return NET_CACHE.get(id)!;
  const it = Object.hasOwn(items, id) ? items[id] : undefined;
  let out: Prefab | null = null;
  if (it && it.store === "net" && Object.hasOwn(ARCHETYPES, it.family)) {
    const archetype = it.family as Archetype;
    const h = fnv(id);
    const params: Params = {};
    let k = 0;
    for (const [name, [a, b]] of Object.entries(NET_RANGES[archetype])) {
      const u = unit(h, k++);
      params[name] = INT_PARAMS.has(name) ? Math.min(b, a + Math.floor(u * (b - a + 1))) : +(a + (b - a) * u).toFixed(3);
    }
    const tile = it.branch === "building" && archetype === "block" ? "concrete" : WOOD_ARCHETYPES.has(archetype) ? "wood" : "steel";
    out = { archetype, params, tile, palette: paletteFromColor(it.color, id) };
    if (Object.hasOwn(PRODUCT_MODELS, id)) out.model = id;
  }
  NET_CACHE.set(id, out);
  return out;
}

/** Ayırt edici imza: arketip + parametreler + palet (testler ve katalog denetimi). */
export const prefabSignature = (id: string) => {
  const p = prefabFor(id);
  if (p.model) return JSON.stringify(productParts(p.model));
  return JSON.stringify([p.archetype, p.params ?? {}, p.palette]);
};

/** Ürün kimliği için model: elle tanımlı, katalog ailesinden türetilen veya tanımsız için renkli koli. */
export function prefabFor(id: string, family?: keyof typeof FAMILIES): Prefab {
  if (Object.hasOwn(PREFABS, id)) return PREFABS[id];
  if (family) return familyPrefab(family, id);
  const net = netPrefab(id);
  if (net) return net;
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const hue = h % 360;
  return {
    archetype: "crate",
    palette: { main: "#b48a5a", dark: "#7c5b39", accent: `hsl(${hue}, 45%, 45%)` },
  };
}

const q = new Quaternion(),
  e = new Euler(),
  v = new Vector3(),
  s = new Vector3();

export function partsToGeometry(assets: AssetManager, specs: PartSpec[], tile: AtlasTile = "wood"): BufferGeometry {
  const parts: Part[] = specs.map((p) => {
    e.set(...(p.rot ?? [0, 0, 0]));
    q.setFromEuler(e);
    const geometry =
      p.shape === "box"
        ? assets.box
        : p.shape === "cyl"
          ? assets.cylinder(10)
          : p.shape === "cone"
            ? assets.cone(p.taper ?? 0)
            : p.shape === "sph"
              ? assets.sphere()
              : assets.torus(p.tube ?? 0.25);
    return {
      geometry,
      matrix: new Matrix4().compose(v.set(...p.at), q, s.set(...p.size)),
      color: p.color,
      tile: p.tile ?? tile,
    };
  });
  // Her parça kendi döşemesine eşlenir (mergeParts); toplu toAtlas gerekmez.
  return mergeParts(parts);
}

/** Önbellekli prefab geometrisi: aynı ürünün bütün kopyaları bu tek geometriyi paylaşır. */
export function prefabGeometry(assets: AssetManager, id: string) {
  return assets.geometry("prefab:" + id, () => {
    const p = prefabFor(id);
    if (p.model) return partsToGeometry(assets, productParts(p.model), p.tile ?? "wood");
    return partsToGeometry(assets, ARCHETYPES[p.archetype](p.params ?? {}, p.palette), p.tile ?? "wood");
  });
}

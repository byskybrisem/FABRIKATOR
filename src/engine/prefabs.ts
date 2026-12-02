// Parametrik model sistemi: ürünler ve ham maddeler elle modellenmez, arketip +
// parametre + palet tanımından birleştirilmiş tek geometri olarak üretilir.
// Yeni ürün = PRODUCT_PREFABS içine bir satır. Blender'da üretilen GLB modeller
// aynı kimlikle `assets/3d/manifest.json` üzerinden bu tanımların yerini alabilir.
import { Euler, Matrix4, Quaternion, Vector3, type BufferGeometry } from "three";
import { mergeParts, toAtlas, type AssetManager, type Part } from "./assets.ts";

export type Shape = "box" | "cyl";
export type PartSpec = {
  shape: Shape;
  /** Genişlik (x), yükseklik (y), derinlik (z). */
  size: [number, number, number];
  /** Parçanın merkezi. */
  at: [number, number, number];
  rot?: [number, number, number];
  color: string;
};

type Params = Record<string, number>;
export type Palette = { main: string; dark: string; accent: string };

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
    return parts;
  },
  /** Bilinmeyen/yeni ürün için ambalajlı koli; sektör rengiyle ayırt edilir. */
  crate(p: Params, c: Palette): PartSpec[] {
    const s = p.s ?? 0.5;
    return [
      box([s, s * 0.8, s], [0, s * 0.4, 0], c.main),
      box([s + 0.01, 0.05, 0.08], [0, s * 0.8, 0], c.accent),
      box([0.08, s * 0.8 + 0.01, s + 0.01], [0, s * 0.4, 0], c.accent),
    ];
  },
  plank(p: Params, c: Palette): PartSpec[] {
    return [box([p.l ?? 1.2, p.t ?? 0.04, p.w ?? 0.16], [0, (p.t ?? 0.04) / 2, 0], c.main)];
  },
  kitBox(p: Params, c: Palette): PartSpec[] {
    const s = p.s ?? 0.3;
    return [
      box([s, s * 0.6, s * 0.8], [0, s * 0.3, 0], c.main),
      box([s * 0.6, 0.01, s * 0.3], [0, s * 0.6 + 0.005, 0], c.accent),
    ];
  },
  pallet(_p: Params, c: Palette): PartSpec[] {
    const parts: PartSpec[] = [];
    for (const z of [-0.5, 0, 0.5]) parts.push(box([1.2, 0.1, 0.12], [0, 0.05, z * 0.88], c.dark));
    for (let i = 0; i < 6; i++) parts.push(box([0.16, 0.025, 1.0], [-0.5 + i * 0.2, 0.112, 0], c.main));
    return parts;
  },
  /** Kumaş topu: karton masura üzerinde sarılı kumaş. */
  roll(p: Params, c: Palette): PartSpec[] {
    const l = p.l ?? 1.4,
      r = p.r ?? 0.16;
    return [
      cyl([r * 2, l, r * 2], [0, r, 0], c.main, [0, 0, Math.PI / 2]),
      cyl([r * 0.5, l + 0.04, r * 0.5], [0, r, 0], c.dark, [0, 0, Math.PI / 2]),
      cyl([r * 2.02, 0.06, r * 2.02], [l * 0.3, r, 0], c.accent, [0, 0, Math.PI / 2]),
    ];
  },
  /** Çuval (un, buğday, çimento, granül): şişkin gövde, dikişli ağız, baskı bandı. */
  sack(p: Params, c: Palette): PartSpec[] {
    const w = p.w ?? 0.45,
      h = p.h ?? 0.18,
      d = p.d ?? 0.7;
    return [
      box([w, h, d], [0, h / 2, 0], c.main),
      box([w * 0.9, h * 0.35, d * 0.92], [0, h + h * 0.12, 0], c.main),
      box([w * 0.92, 0.02, 0.05], [0, h * 0.75, d / 2 - 0.02], c.dark),
      box([w * 0.6, 0.005, d * 0.35], [0, h * 1.31, 0], c.accent),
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
    return parts;
  },
  /** Delikli metal plaka yığını. */
  plate(p: Params, c: Palette): PartSpec[] {
    const w = p.w ?? 0.5,
      d = p.d ?? 0.35,
      n = p.n ?? 6;
    const parts: PartSpec[] = [];
    for (let i = 0; i < n; i++) parts.push(box([w, 0.012, d], [0, 0.006 + i * 0.014, 0], i % 2 ? c.main : c.dark));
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
    return [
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
    return [
      box([w + 0.04, 0.03, d + 0.04], [0, 0.015, 0], c.dark),
      box([w, 0.008, d], [0, 0.034, 0], c.main),
      box([w * 0.25, 0.012, d * 0.25], [-w * 0.15, 0.044, 0], "#1d1f22"),
      box([w * 0.12, 0.01, d * 0.12], [w * 0.2, 0.043, d * 0.2], "#1d1f22"),
      box([w * 0.12, 0.01, d * 0.12], [w * 0.2, 0.043, -d * 0.2], "#1d1f22"),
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
    ];
  },
  /** Sargı bobini / iplik konisi kolisi. */
  cones(p: Params, c: Palette): PartSpec[] {
    const parts: PartSpec[] = [box([0.62, 0.04, 0.42], [0, 0.02, 0], c.dark)];
    for (let i = 0; i < 6; i++) {
      const x = -0.2 + (i % 3) * 0.2,
        z = i < 3 ? -0.1 : 0.1;
      parts.push(cyl([0.17, 0.2, 0.17], [x, 0.14, z], i % 2 ? c.main : c.accent));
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
    for (let i = 0; i < 7; i++) {
      const row = i < 4 ? 0 : 1,
        k = row ? i - 4 : i;
      parts.push(cyl([0.14, 0.9, 0.14], [-0.22 + k * 0.15 + row * 0.075, 0.07 + row * 0.13, 0], c.main, [Math.PI / 2, 0, 0]));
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
    ];
  },
  /** Endüstriyel makara (bant). */
  roller(p: Params, c: Palette): PartSpec[] {
    return [cyl([0.09, p.l ?? 0.9, 0.09], [0, 0, 0], c.main, [Math.PI / 2, 0, 0])];
  },
} satisfies Record<string, (p: Params, c: Palette) => PartSpec[]>;

export type Archetype = keyof typeof ARCHETYPES;
export type Prefab = { archetype: Archetype; params?: Params; palette: Palette; tile?: "wood" | "steel" | "concrete" };

const WOOD: Palette = { main: "#c8925a", dark: "#8d5d36", accent: "#a87346" };

/** Oyundaki her ürün ve malzemenin modeli. Kimlik = katalogdaki kimlik. */
export const PREFABS: Record<string, Prefab> = {
  chair: { archetype: "chair", palette: WOOD },
  table: { archetype: "table", palette: { ...WOOD, main: "#b98250" } },
  shelf: { archetype: "shelf", palette: { main: "#d2a36c", dark: "#7a5232", accent: "#9b6b43" } },
  board: { archetype: "plank", palette: WOOD },
  kit: { archetype: "kitBox", palette: { main: "#a98658", dark: "#6d5639", accent: "#3e6f9a" } },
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

/** Tanımsız ürün kimliği için deterministik renkli koli (çökme yerine yer tutucu). */
export function prefabFor(id: string, family?: keyof typeof FAMILIES): Prefab {
  const p = PREFABS[id];
  if (!p && family) return familyPrefab(family, id);
  if (p) return p;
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

export function partsToGeometry(assets: AssetManager, specs: PartSpec[], tile: "wood" | "steel" | "concrete" = "wood"): BufferGeometry {
  const parts: Part[] = specs.map((p) => {
    e.set(...(p.rot ?? [0, 0, 0]));
    q.setFromEuler(e);
    return {
      geometry: p.shape === "box" ? assets.box : assets.cylinder(10),
      matrix: new Matrix4().compose(v.set(...p.at), q, s.set(...p.size)),
      color: p.color,
    };
  });
  return toAtlas(mergeParts(parts), tile);
}

/** Önbellekli prefab geometrisi: aynı ürünün bütün kopyaları bu tek geometriyi paylaşır. */
export function prefabGeometry(assets: AssetManager, id: string) {
  return assets.geometry("prefab:" + id, () => {
    const p = prefabFor(id);
    return partsToGeometry(assets, ARCHETYPES[p.archetype](p.params ?? {}, p.palette), p.tile ?? "wood");
  });
}

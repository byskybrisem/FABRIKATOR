// Ürün modelleri için yardımcılar: parça kurucuları, ortak malzeme renkleri, palet türetme ve
// aşama tabanları (palet / tepsi). Katalog içe aktarmaz (sözleşme: docs/PRODUCT_MODELS.md).
import { Euler, Matrix4 } from "three";
import type { AtlasTile } from "../../assets.ts";

export type Shape = "box" | "cyl" | "cone" | "sph" | "tor";
export type PartSpec = {
  shape: Shape;
  /** Eksen hizalı sınır kutusu (döndürmeden önce): genişlik (x), yükseklik (y), derinlik (z). */
  size: [number, number, number];
  /** Parçanın merkezi. */
  at: [number, number, number];
  rot?: [number, number, number];
  color: string;
  /** cone: üst yarıçap / alt yarıçap (0–1). */
  taper?: number;
  /** tor: halka kalınlığı / dış çap (0.1–0.5). */
  tube?: number;
  /** Parçanın atlas dokusu; yoksa prefabın döşemesi. */
  tile?: AtlasTile;
  /** Alt montaj adı (çizimde kullanılmaz; testler denetler). */
  tag?: string;
};
export type Palette = { main: string; dark: string; accent: string };
export type ModelFn = (c: Palette) => PartSpec[];
export type Stage = "raw" | "semi" | "final";

export type Opts = { rot?: [number, number, number]; tile?: AtlasTile; tag?: string; taper?: number; tube?: number };
type V3 = [number, number, number];

const make = (shape: Shape, size: V3, at: V3, color: string, o: Opts = {}): PartSpec => {
  const p: PartSpec = { shape, size, at, color };
  if (o.rot) p.rot = o.rot;
  if (o.tile) p.tile = o.tile;
  if (o.tag) p.tag = o.tag;
  if (o.taper !== undefined) p.taper = o.taper;
  if (o.tube !== undefined) p.tube = o.tube;
  return p;
};
export const box = (size: V3, at: V3, color: string, o?: Opts) => make("box", size, at, color, o);
export const cyl = (size: V3, at: V3, color: string, o?: Opts) => make("cyl", size, at, color, o);
export const cone = (size: V3, at: V3, color: string, o?: Opts) => make("cone", size, at, color, o);
export const sph = (size: V3, at: V3, color: string, o?: Opts) => make("sph", size, at, color, o);
export const tor = (size: V3, at: V3, color: string, o?: Opts) => make("tor", size, at, color, o);

/** Ortak malzeme renkleri: aynı malzeme her üründe aynı sabiti kullanır. */
export const COL = {
  woodLight: "#c9985f",
  woodDark: "#7a4f2c",
  steel: "#aab2b6",
  steelDark: "#5a6266",
  chrome: "#e4e8ea",
  rubber: "#1f2326",
  plasticBlack: "#2a2d30",
  plasticWhite: "#eceeee",
  glass: "#a9d2e0",
  cardboard: "#b48a5a",
  paper: "#f3f1ea",
  fabricLight: "#d9d3c4",
  fabricGrey: "#8d8f92",
  fabricDark: "#3f4043",
  labelRed: "#c0392b",
  labelBlue: "#2f6aa3",
  labelGreen: "#3f7a4f",
  gold: "#d8b04a",
  copper: "#b87333",
  palletWood: "#b08957",
  palletDark: "#80603a",
  tray: "#6b757b",
  trayRim: "#4d565b",
  trayMark: "#e3b02f",
} as const;

// ---------- Palet ----------

export const fnv = (id: string) => {
  let h = 2166136261;
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h;
};

const hex2 = (n: number) => Math.round(Math.max(0, Math.min(255, n * 255))).toString(16).padStart(2, "0");
function hslToHex(h: number, s: number, l: number) {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return "#" + hex2(f(0)) + hex2(f(8)) + hex2(f(4));
}
function hexToHsl(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  const n = m ? parseInt(m[1], 16) : 0xb48a5a;
  const r = ((n >> 16) & 255) / 255,
    g = ((n >> 8) & 255) / 255,
    b = (n & 255) / 255;
  const mx = Math.max(r, g, b),
    mn = Math.min(r, g, b),
    l = (mx + mn) / 2,
    d = mx - mn;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}

/** Ana renkten palet: ana = katalog rengi, koyu = aynı tonun koyusu, vurgu = kimliğe göre kayan ton. */
export function paletteFromColor(color: string, id: string): Palette {
  const [h, s, l] = hexToHsl(color);
  const hh = fnv(id + ":accent");
  const accentHue = (h + 40 + (hh % 140)) % 360;
  return {
    main: /^#[0-9a-f]{6}$/i.test(color) ? color.toLowerCase() : hslToHex(h, s, l),
    dark: hslToHex(h, Math.min(1, s * 0.9), Math.max(0.08, l * 0.58)),
    accent: hslToHex(accentHue, 0.55, l > 0.75 || l < 0.2 ? 0.5 : Math.min(0.62, Math.max(0.38, l))),
  };
}

// ---------- Aşama tabanları ----------

const rotMat = new Matrix4(),
  rotEuler = new Euler();
/** Parçaların x/z ayak izi (döndürme muhafazakâr: dönmüş kutunun eksen hizalı sınırı). */
export function footprint(parts: PartSpec[]) {
  let x0 = Infinity,
    x1 = -Infinity,
    z0 = Infinity,
    z1 = -Infinity;
  for (const p of parts) {
    let hx = p.size[0] / 2,
      hz = p.size[2] / 2;
    if (p.rot && (p.rot[0] || p.rot[1] || p.rot[2])) {
      rotMat.makeRotationFromEuler(rotEuler.set(...p.rot));
      const e = rotMat.elements;
      const [sx, sy, sz] = [p.size[0] / 2, p.size[1] / 2, p.size[2] / 2];
      hx = Math.abs(e[0]) * sx + Math.abs(e[4]) * sy + Math.abs(e[8]) * sz;
      hz = Math.abs(e[2]) * sx + Math.abs(e[6]) * sy + Math.abs(e[10]) * sz;
    }
    x0 = Math.min(x0, p.at[0] - hx);
    x1 = Math.max(x1, p.at[0] + hx);
    z0 = Math.min(z0, p.at[2] - hz);
    z1 = Math.max(z1, p.at[2] + hz);
  }
  return { x0, x1, z0, z1, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0 };
}

const lift = (parts: PartSpec[], dy: number): PartSpec[] => parts.map((p) => ({ ...p, at: [p.at[0], p.at[1] + dy, p.at[2]] }));

export const PALLET_H = 0.07;
export const TRAY_H = 0.018;

/** Aşama dili: raw = ahşap palet, semi = çelik taşıma tepsisi, final = taban yok. */
export function withStage(stage: Stage, parts: PartSpec[]): PartSpec[] {
  if (stage === "final" || !parts.length) return parts;
  const f = footprint(parts);
  const W = Math.min(1.09, f.w + 0.04),
    D = Math.min(1.09, f.d + 0.04);
  if (stage === "raw") {
    const base: PartSpec[] = [];
    // 3 taşıyıcı ayak (x boyunca) + 5 üst tahta (z boyunca).
    for (const k of [-1, 0, 1])
      base.push(box([W, 0.045, 0.09], [f.cx, 0.0225, f.cz + k * (D / 2 - 0.045)], COL.palletDark, { tile: "wood", tag: "pallet" }));
    for (let i = 0; i < 5; i++) {
      const bw = (W - 0.04) / 5;
      base.push(box([bw, 0.025, D], [f.cx - W / 2 + bw / 2 + 0.01 + i * (bw + 0.005), 0.0575, f.cz], COL.palletWood, { tile: "wood", tag: "pallet" }));
    }
    return [...base, ...lift(parts, PALLET_H)];
  }
  const base: PartSpec[] = [
    box([W, TRAY_H, D], [f.cx, TRAY_H / 2, f.cz], COL.tray, { tile: "steel", tag: "tray" }),
    box([W, 0.016, 0.012], [f.cx, TRAY_H + 0.008, f.cz - D / 2 + 0.006], COL.trayRim, { tile: "steel", tag: "tray" }),
    box([0.012, 0.016, D - 0.024], [f.cx - W / 2 + 0.006, TRAY_H + 0.008, f.cz], COL.trayRim, { tile: "steel", tag: "tray" }),
    box([0.012, 0.016, D - 0.024], [f.cx + W / 2 - 0.006, TRAY_H + 0.008, f.cz], COL.trayRim, { tile: "steel", tag: "tray" }),
    box([W, 0.016, 0.012], [f.cx, TRAY_H + 0.008, f.cz + D / 2 - 0.006], COL.trayRim, { tile: "steel", tag: "tray" }),
    box([Math.min(0.3, W * 0.5), 0.012, 0.004], [f.cx, TRAY_H + 0.008, f.cz + D / 2 + 0.002], COL.trayMark, { tile: "steel", tag: "tray" }),
  ];
  return [...base, ...lift(parts, TRAY_H)];
}

/** Rengi çarparak koyulaştırır (k < 1) veya açar (k > 1); ton ayrımı için (kenar, dikiş, bant). */
export function shade(hex: string, k: number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  const n = m ? parseInt(m[1], 16) : 0x808080;
  const ch = (s: number) => Math.round(Math.max(0, Math.min(255, ((n >> s) & 255) * k)));
  return "#" + [16, 8, 0].map((s) => ch(s).toString(16).padStart(2, "0")).join("");
}

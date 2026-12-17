// Kurumsal dünya: EmpireView'dan (tesis genişletmeleri, parseller, filo, enerji, holding, mega
// projeler, prestij, süren yapımlar) deterministik bir yerleşim planı üretir ve planı üç.js
// nesnelerine çevirir. Sahne ekonomiden bağımsızdır: yalnız `EmpireView` okunur, hiçbir komut çağrılmaz.
//
// Yerleşim: mevcut sanayi bölgesinin (|x|,|z| <= ~40) dışında 16 m'lik hücreler (20 m aralık, 4 m yol).
// Her sahip (holding kulesi, santral, filo parkı, tesis, parsel, mega proje...) kendi hücresine kurulur;
// böylece alanlar ayrıktır. Çizim bütçesi: duran her şey 4 birleşik ağda (mat, metal, cam, ışık);
// kamyon, panel ve türbin rotorları üst sınırlı örneklemedir.
import {
  CylinderGeometry,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  Object3D,
  Quaternion,
  SphereGeometry,
  Vector3,
  Color,
  type BufferGeometry,
} from "three";
import { mergeParts, type AssetManager, type Part } from "../assets.ts";
import { PROFILES, type QualityTier } from "../quality.ts";
import type { EmpireView } from "../../empire/types.ts";

// ---------- Tipler ----------

export type EmpireKind =
  | "apron" | "pad" | "stripe" | "slab" | "marker" | "scaffold" | "crane"
  | "hall" | "warehouse" | "dock" | "qc" | "robot" | "cooler" | "stack" | "bridge" | "tank" | "equip"
  | "tower" | "dome" | "mast" | "gantry"
  | "panel" | "turbine" | "rotor" | "battery"
  | "van" | "truck" | "semi"
  | "monument" | "helipad" | "pedestal" | "sign" | "fin" | "arch";
export type EmpireMat = "matte" | "metal" | "glass" | "glow";
export type EmpireAnim = "none" | "spin" | "swing";

export type EmpireItem = {
  id: string;
  kind: EmpireKind;
  /** Hücre sahibi: "hq", "santral", "plaza", "energy", "fleet", "fac:<kol>", "parcel:<id>", "mega:<id>". */
  owner: string;
  /** Taban merkezi (oyun metresi) ve yükseklik (alt yüzey). */
  x: number;
  y: number;
  z: number;
  /** Ölçü: genişlik (x), yükseklik, derinlik (z) metre; döndürme (y ekseni, rad). */
  sx: number;
  sy: number;
  sz: number;
  rot: number;
  /** Renk anahtarı (empireColor): "branch:<kol>", "corp", "gold", "closed"... */
  color: string;
  /** Ana malzeme sınıfı. */
  mat: EmpireMat;
  anim: EmpireAnim;
  /** Seviye/varyant (kat, bay sayısı, makine seviyesi...). */
  v: number;
  /** Aşama 0–5 (5: tamamlandı, ışıklı). 4: cam var, ışık yok. */
  stage: number;
  /** Yer kaplama (x/z, metre): döndürme dahil eksen hizalı kutu. */
  fw: number;
  fd: number;
  /** Başka bir yapının üstünde/altında veya zemin işareti: örtüşme testine girmez. */
  over: boolean;
};

export type EmpireCell = { owner: string; i: number; j: number; x: number; z: number };

export const CELL_HALF = 8;
const CELL_PITCH = 20;
/** Her tür için çizim üst sınırları (kalite kademesine göre). */
export const EMPIRE_CAPS = {
  LOW: { van: 3, truck: 3, semi: 2, panel: 32, turbine: 4, crane: 3 },
  MEDIUM: { van: 6, truck: 5, semi: 4, panel: 64, turbine: 8, crane: 5 },
  HIGH: { van: 8, truck: 8, semi: 6, panel: 96, turbine: 12, crane: 6 },
} as const;
const MAX_FACILITIES = 8,
  MAX_PARCELS = 24,
  MAX_MEGAS = 11;

const COL: Record<string, string> = {
  wall: "#b9b2a4",
  concrete: "#8d8f8a",
  roof: "#4b5457",
  steel: "#9aa3a6",
  dark: "#2c3134",
  glass: "#9fc7d6",
  glassDark: "#4f7482",
  lamp: "#ffe2a8",
  safety: "#e3b02f",
  orange: "#e8742a",
  corp: "#c8452c",
  gold: "#d9a82a",
  closed: "#6d7072",
  asphalt: "#3b3e40",
  grass: "#4f6a3d",
  soil: "#5d5040",
  panel: "#23395f",
  white: "#ecece6",
  rubber: "#22262a",
  red: "#c0392b",
  "branch:furniture": "#c18c55",
  "branch:textile": "#8a5fb0",
  "branch:plastics": "#2f8fbf",
  "branch:food": "#6aa84f",
  "branch:fashion": "#c2407a",
  "branch:metal": "#7d8a94",
  "branch:building": "#c9a227",
  "branch:electronics": "#2fb8a0",
  "branch:automotive": "#d1493c",
};
export const empireColor = (key: string) => COL[key] ?? COL.wall;

// ---------- Izgara ----------

/** Hücre indeksi → dünya koordinatı. |i| <= 1 mevcut sanayi bölgesidir; dışı 8 m kaydırılır (ağaç kuşağı). */
const coord = (i: number) => i * CELL_PITCH + (Math.abs(i) >= 2 ? Math.sign(i) * 8 : 0);
/** Doğu (x+) halkası Moda sütunu (sanayi bölgesi x ≈ 52'ye uzar) kadar dışarıda. */
const coordX = (i: number) => coord(i) + (i >= 2 ? 20 : 0);
const GRID: [number, number][] = (() => {
  const out: [number, number][] = [];
  for (let r = 2; r <= 4; r++)
    for (let i = -r; i <= r; i++)
      for (let j = -r; j <= r; j++) if (Math.max(Math.abs(i), Math.abs(j)) === r) out.push([i, j]);
  return out.sort((a, b) => {
    const ra = Math.max(Math.abs(a[0]), Math.abs(a[1])),
      rb = Math.max(Math.abs(b[0]), Math.abs(b[1]));
    return ra - rb || Math.abs(a[0]) + Math.abs(a[1]) - Math.abs(b[0]) - Math.abs(b[1]) || a[0] - b[0] || a[1] - b[1];
  });
})();

type Owner = { id: string };
const sortStr = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const clampN = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.floor(Number.isFinite(n) ? n : 0)));

/** Hangi sahiplerin hücresi var (sıra sabit). */
function owners(view: EmpireView): Owner[] {
  const out: Owner[] = [];
  const prest = new Set(view.prestige);
  const b = view.builds ?? [];
  const hq = clampN(view.hq, 0, 3) > 0;
  if (hq) out.push({ id: "hq" });
  if (view.energy.santral > 0 || b.some((x) => x.kind === "energy" && x.key.includes("santral"))) out.push({ id: "santral" });
  const plaza =
    ["heykel", "muze1", "muze2", "muze3", "imparatorluk"].some((p) => prest.has(p as never)) ||
    (prest.has("cati" as never) && !hq) ||
    b.some((x) => x.kind === "prestige");
  if (plaza) out.push({ id: "plaza" });
  const e = view.energy;
  if (e.gunes > 0 || e.ruzgar > 0 || e.depolama > 0 || b.some((x) => x.kind === "energy" && !x.key.includes("santral")))
    out.push({ id: "energy" });
  const f = view.fleet;
  if ((f.kamyonet ?? 0) + (f.kamyon ?? 0) + (f.tir ?? 0) > 0) out.push({ id: "fleet" });
  for (const fac of [...view.facilities].sort((a, c) => sortStr(a.branch, c.branch)).slice(0, MAX_FACILITIES))
    out.push({ id: "fac:" + fac.branch });
  for (const p of [...view.parcels].sort((a, c) => sortStr(a.id, c.id)).slice(0, MAX_PARCELS)) out.push({ id: "parcel:" + p.id });
  for (const m of [...view.megas].sort((a, c) => sortStr(a.id, c.id)).slice(0, MAX_MEGAS)) out.push({ id: "mega:" + m.id });
  return out;
}

function cellsFor(view: EmpireView): EmpireCell[] {
  return owners(view).map((o, n) => {
    const [i, j] = GRID[n];
    return { owner: o.id, i, j, x: coordX(i), z: coord(j) };
  });
}

/** Planın kullandığı hücreler (sınama ve kamera). */
export function empireCells(view: EmpireView | undefined): EmpireCell[] {
  return !view || !view.on ? [] : cellsFor(view);
}

export type Bounds = { minX: number; maxX: number; minZ: number; maxZ: number };
export const BASE_BOUNDS: Bounds = { minX: -32, maxX: 52, minZ: -32, maxZ: 32 };

/**
 * Kamera sınırı: taban sınır + kullanılan hücrelerin dışı + pay (kademe 4 ve üstünde bir hücre daha).
 * Boş/kapalı görünümde taban sınırın kopyası.
 */
export function empireBounds(view: EmpireView | undefined, base: Bounds = BASE_BOUNDS): Bounds {
  const out = { ...base };
  const cells = empireCells(view);
  if (!cells.length) return out;
  const pad = CELL_HALF + 2 + ((view?.tier ?? 0) >= 4 ? 6 : 0);
  for (const c of cells) {
    out.minX = Math.min(out.minX, c.x - pad);
    out.maxX = Math.max(out.maxX, c.x + pad);
    out.minZ = Math.min(out.minZ, c.z - pad);
    out.maxZ = Math.max(out.maxZ, c.z + pad);
  }
  return out;
}

// ---------- Plan ----------

const ZERO_FP = (it: { sx: number; sz: number; rot: number }) => {
  const c = Math.abs(Math.cos(it.rot)),
    s = Math.abs(Math.sin(it.rot));
  return { fw: c * it.sx + s * it.sz, fd: s * it.sx + c * it.sz };
};

type Opts = { y?: number; rot?: number; color?: string; mat?: EmpireMat; anim?: EmpireAnim; v?: number; stage?: number; over?: boolean };

class Planner {
  items: EmpireItem[] = [];
  private n = new Map<string, number>();
  count: Record<string, number> = {};
  readonly caps: (typeof EMPIRE_CAPS)[QualityTier];
  readonly detail: boolean;
  constructor(caps: (typeof EMPIRE_CAPS)[QualityTier], detail: boolean) {
    this.caps = caps;
    this.detail = detail;
  }
  cell!: EmpireCell;
  begin(c: EmpireCell) {
    this.cell = c;
  }
  /** Hücre içi yerel (lx, lz) konumunda öğe. Dönüş: eklendi mi (üst sınırlar). */
  put(kind: EmpireKind, lx: number, lz: number, sx: number, sy: number, sz: number, o: Opts = {}): boolean {
    const cap = (this.caps as Record<string, number>)[kind];
    const used = this.count[kind] ?? 0;
    if (cap !== undefined && used >= cap) return false;
    this.count[kind] = used + 1;
    const key = this.cell.owner + ":" + kind;
    const k = this.n.get(key) ?? 0;
    this.n.set(key, k + 1);
    const rot = o.rot ?? 0;
    const fp = ZERO_FP({ sx, sz, rot });
    this.items.push({
      id: `${key}:${k}`,
      kind,
      owner: this.cell.owner,
      x: round(this.cell.x + lx),
      y: o.y ?? 0,
      z: round(this.cell.z + lz),
      sx,
      sy,
      sz,
      rot,
      color: o.color ?? "wall",
      mat: o.mat ?? "matte",
      anim: o.anim ?? "none",
      v: o.v ?? 0,
      stage: o.stage ?? 5,
      fw: round(fp.fw),
      fd: round(fp.fd),
      over: o.over ?? false,
    });
    return true;
  }
}
/** Türbin kameraya (+x,+z) bakar; rotor göbeği gövdenin önünde. */
const TURBINE_YAW = -Math.PI / 4;
const HUB = { x: 0.32, z: 0.32 };
const round = (n: number) => Math.round(n * 1000) / 1000;

/** Dört kutu: yer işareti çitleri (arsa/mega arazi). */
function plotMarks(p: Planner, size: number, color: string) {
  p.put("marker", 0, 0, size, 0.9, size, { color, over: true });
}

export function empireLayout(view: EmpireView | undefined, tier: QualityTier): EmpireItem[] {
  return planFor(view, tier).items;
}

function planFor(view: EmpireView | undefined, tier: QualityTier): { items: EmpireItem[]; cells: EmpireCell[] } {
  if (!view || !view.on) return { items: [], cells: [] };
  const cells = cellsFor(view);
  if (!cells.length) return { items: [], cells };
  const p = new Planner(EMPIRE_CAPS[tier], tier !== "LOW");
  const prest = new Set<string>(view.prestige);
  const cellOf = (owner: string) => cells.find((c) => c.owner === owner);
  const hqLv = clampN(view.hq, 0, 3);

  // Zemin: bütün hücreleri örten çim ve her hücrede asfalt + beton zemin.
  {
    const b = empireBounds(view, { minX: 1e9, maxX: -1e9, minZ: 1e9, maxZ: -1e9 });
    p.begin({ owner: "ground", i: 0, j: 0, x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2 });
    p.put("apron", 0, 0, b.maxX - b.minX, 0.2, b.maxZ - b.minZ, { color: "grass", over: true });
  }
  for (const c of cells) {
    p.begin(c);
    p.put("pad", 0, 0, 19, 0.1, 19, { color: "asphalt", over: true, v: 0 });
    p.put("pad", 0, 0, 16.4, 0.14, 16.4, { color: "concrete", over: true, v: 1 });
  }
  const accentOf = (branch: string) => (branch ? "branch:" + branch : "corp");

  for (const c of cells) {
    p.begin(c);
    const [kind, id] = c.owner.split(":") as [string, string | undefined];
    if (c.owner === "hq") {
      const lv = hqLv;
      const pod = 1.9;
      p.put("hall", 0, 0, 14, pod, 10, { color: "corp", v: 0, stage: 5 });
      const floors = [0, 6, 10, 16][lv];
      p.put("tower", -2.6, -1, 5.6, floors * 0.85, 5.6, { y: pod, v: lv, over: true, mat: "glass" });
      if (prest.has("lobi")) p.put("qc", 0, 6.6, 8, 2.8, 2.8, { color: "gold", mat: "glass" });
      if (prest.has("cati")) p.put("helipad", 3.6, 1.5, 4.4, 0.12, 4.4, { y: pod, over: true, color: "white" });
      if (prest.has("kurumsalkimlik") && p.detail) p.put("sign", -7.6, 6.5, 0.4, 3.2, 1.6, { color: "corp" });
      if (prest.has("imparatorluk")) p.put("mast", 5.2, -3.2, 0.6, 5, 0.6, { y: pod, over: true, color: "gold", mat: "glow" });
    } else if (c.owner === "santral") {
      p.put("hall", -2, -3.5, 8, 4.5, 6, { color: "steel", v: 1 });
      p.put("stack", 5, -5, 1.8, 15, 1.8, { color: "red" });
      p.put("cooler", -4.5, 4.5, 4.4, 6, 4.4);
      p.put("cooler", 0.5, 4.5, 4.4, 6, 4.4);
      if (p.detail) p.put("equip", -2, -3.5, 6, 1, 4, { y: 4.5, over: true });
    } else if (c.owner === "plaza") {
      if (prest.has("heykel")) p.put("monument", -3, -3, 4, 5.5, 4, { color: "gold", mat: "metal" });
      const museums = ["muze1", "muze2", "muze3"].filter((m) => prest.has(m));
      museums.forEach((m, k) => p.put("pedestal", -6 + k * 3, 5, 2.4, 1.8, 2.6, { v: Number(m.slice(4)), color: "wall" }));
      if (prest.has("imparatorluk")) p.put("arch", 4.5, -3.5, 5, 5.5, 1.2, { color: "gold" });
      if (prest.has("cati") && !hqLv) p.put("helipad", 5, 4.8, 5.4, 0.14, 5.4, { color: "white" });
      if (prest.has("kurumsalkimlik") && p.detail) p.put("sign", 7.6, -7.0, 0.4, 4, 1.2, { color: "corp" });
    } else if (c.owner === "energy") {
      const e = view.energy;
      const panels = clampN(e.gunes, 0, 6) * 4;
      for (let k = 0; k < Math.min(24, panels); k++)
        p.put("panel", -6.5 + (k % 6) * 1.75, -7 + Math.floor(k / 6) * 1.4, 1.5, 0.9, 1, { mat: "metal", color: "panel" });
      for (let k = 0; k < clampN(e.ruzgar, 0, 3); k++) {
        const z = -5.5 + k * 3.7;
        if (p.put("turbine", 6.2, z, 1.2, 9, 1.2, { color: "white", mat: "metal", rot: TURBINE_YAW }))
          p.put("rotor", 6.2 + HUB.x, z + HUB.z, 2.6, 1, 2.6, { y: 9.2, rot: TURBINE_YAW, anim: "spin", v: k, color: "white", over: true, mat: "metal" });
      }
      for (let k = 0; k < clampN(e.depolama, 0, 4); k++)
        p.put("battery", -5.5 + k * 3.6, 4.4, 3.2, 2.4, 2.2, { color: "wall" });
    } else if (c.owner === "fleet") {
      const f = view.fleet;
      const vans = clampN(f.kamyonet ?? 0, 0, 99),
        trucks = clampN(f.kamyon ?? 0, 0, 99),
        semis = clampN(f.tir ?? 0, 0, 99);
      const fleetColor = prest.has("filorengi") ? "corp" : "white";
      for (let k = 0; k < Math.min(vans, 8); k++) p.put("van", -7 + k * 1.95, -6.5, 2.7, 1.5, 1.5, { rot: Math.PI / 2, color: fleetColor });
      for (let k = 0; k < Math.min(trucks, 8); k++)
        p.put("truck", -7 + k * 2.0, -2.6, 4.4, 2.4, 1.9, { rot: Math.PI / 2, color: k % 3 === 2 && fleetColor === "white" ? "safety" : fleetColor });
      for (let k = 0; k < Math.min(semis, 6); k++)
        p.put("semi", k % 2 ? 4 : -4, 1.2 + Math.floor(k / 2) * 2.5, 7.65, 2.9, 2.0, { color: fleetColor });
      p.put("stripe", 0, -4.6, 15, 0.02, 0.2, { color: "safety", over: true });
      p.put("stripe", 0, 0.1, 15, 0.02, 0.2, { color: "safety", over: true });
    } else if (kind === "fac") {
      const f = view.facilities.find((x) => x.branch === id)!;
      const accent = accentOf(f.branch);
      const closed = f.closed;
      const stage = closed ? 4 : f.util > 0.05 ? 5 : 4;
      const body = closed ? "closed" : accent;
      const halls = Math.min(4, 1 + clampN(f.hat, 0, 3));
      const slots: [number, number][] = [[-4, -5.5], [4, -5.5], [-4, -0.5], [4, -0.5]];
      for (let k = 0; k < halls; k++) {
        p.put("hall", slots[k][0], slots[k][1], 6.4, 3.2 + 0.2 * clampN(f.makine, 0, 5), 4.6, { color: body, v: clampN(f.makine, 0, 5), stage });
        if (prest.has("cephe") && p.detail) p.put("fin", slots[k][0], slots[k][1] + 2.3, 6.4, 3.2, 0.3, { color: "gold", over: true });
      }
      for (let k = 0; k < Math.min(5, clampN(f.robot, 0, 9)); k++)
        p.put("robot", -7.2 + k * 1.2, 3.4, 1.1, 1.8, 1.1, { color: accent });
      for (let k = 0; k < Math.min(3, clampN(f.depo, 0, 9)); k++)
        p.put("warehouse", 0.8 + k * 2.8, 5.4, 2.6, 2.8, 4.4, { color: body, v: 2, stage });
      if (f.kalite > 0) p.put("qc", -5.5, 6.3, 4, 2.6, 3, { color: closed ? "closed" : "corp", stage });
      for (let k = 0; k < Math.min(2, clampN(f.iklim, 0, 9)); k++) p.put("cooler", -2.0, 5.6 + k * 1.6, 1.4, 3.4, 1.4);
      if (f.paket > 0) p.put("bridge", 0, -4, 1.2, 0.5, 6, { y: 2.4, color: accent, over: false });
      if (f.lojistik > 0) p.put("stripe", 0, 2.35, 14, 0.02, 0.3, { color: "safety", over: true });
      if (prest.has("kurumsalkimlik") && p.detail) p.put("sign", -7.7, 0.6, 0.4, 3.2, 1.6, { color: "corp" });
      void closed;
    } else if (kind === "parcel") {
      const pc = view.parcels.find((x) => x.id === id)!;
      const lv = clampN(pc.lv, 1, 3);
      const accent = accentOf(pc.branch);
      switch (pc.use) {
        case "":
          plotMarks(p, 14, accent);
          break;
        case "fabrika":
          for (let k = 0; k < lv; k++) p.put("hall", 0, -4.5 + k * 5, 12, 3.4 + 0.4 * k, 4, { color: accent, v: k + 1 });
          p.put("stack", 7, -6.8, 1.2, 8 + 2 * lv, 1.2, { color: "red" });
          break;
        case "depo":
          for (let k = 0; k < lv; k++) p.put("warehouse", 0, -4.6 + k * 4.6, 12, 3.6 + 0.2 * k, 4.4, { color: accent, v: 4 });
          break;
        case "dagitim":
          p.put("dock", 0, -1.5, 12, 3.4 + 0.3 * lv, 9, { color: accent, v: 2 + lv * 2 });
          p.put("stripe", 0, 4.6, 12, 0.02, 0.3, { color: "safety", over: true });
          break;
        case "gunes":
          for (let r = 0; r < lv * 2; r++)
            for (let k = 0; k < 5; k++) p.put("panel", -5 + k * 2.5, -6 + r * 2.2, 2.2, 1.0, 1.4, { mat: "metal", color: "panel" });
          break;
        case "ruzgar": {
          const at: [number, number][] = [[-4, -4], [4, -4], [0, 4]];
          for (let k = 0; k < lv; k++)
            if (p.put("turbine", at[k][0], at[k][1], 1.2, 8 + lv, 1.2, { color: "white", mat: "metal", rot: TURBINE_YAW }))
              p.put("rotor", at[k][0] + HUB.x, at[k][1] + HUB.z, 2.4 + 0.2 * lv, 1, 2.4 + 0.2 * lv, { y: 8.2 + lv, rot: TURBINE_YAW, anim: "spin", v: k, color: "white", over: true, mat: "metal" });
          break;
        }
        case "kompleks":
          p.put("hall", -2, -3, 8, 3.4 + 0.3 * lv, 6, { color: accent, v: lv });
          p.put("tower", 4.5, -3, 3.4, 6 + 2 * lv, 3.4, { v: lv, mat: "glass", color: accent });
          p.put("stack", 6.9, -6.9, 1.2, 8, 1.2, { color: "red" });
          for (let k = 0; k < 2 + lv; k++) p.put("panel", -5.5 + k * 2.5, 5, 2.2, 1.0, 1.4, { mat: "metal", color: "panel" });
          break;
      }
    } else if (kind === "mega") {
      const m = view.megas.find((x) => x.id === id)!;
      megaItems(p, m.id, clampN(m.ph, 0, 5));
    }
  }

  // Süren yapımlar: vinç (ve parselde/megada iskele), kota sınırlı.
  const crane = (owner: string, lx: number, lz: number) => {
    const c = cellOf(owner);
    if (!c) return;
    p.begin(c);
    p.put("crane", lx, lz, 1.2, 11, 1.2, { color: "safety", over: true });
  };
  for (const b of view.builds ?? []) {
    if (b.kind === "exp") crane("fac:" + b.key.split(":")[0], 7.3, 2.5);
    else if (b.kind === "parcel") crane("parcel:" + b.key, 7.2, 7.2);
    else if (b.kind === "mega") crane("mega:" + b.key, 7.2, -7.2);
    else if (b.kind === "energy") crane(b.key.includes("santral") ? "santral" : "energy", b.key.includes("santral") ? 6.5 : -7.2, b.key.includes("santral") ? 6.5 : 0.5);
    else if (b.kind === "prestige") crane("plaza", -7, 0.6);
    else if (b.kind === "research") crane("hq", 5.5, 6.5);
  }
  return { items: p.items, cells };
}

/** Mega proje: aşamaya göre arazi işaretleri → iskele → bina → ekipman → cam → ışıklı yapı. */
function megaItems(p: Planner, id: string, ph: number) {
  const accent = "corp";
  if (ph === 0) {
    plotMarks(p, 14, "safety");
    p.put("stripe", 0, 0, 12, 0.02, 0.3, { color: "safety", over: true });
    return;
  }
  const shape = megaShape(id);
  p.put("slab", 0, 0, 14, 0.18, 14, { color: "concrete", over: true });
  if (ph === 1) {
    p.put("scaffold", shape.cx, shape.cz, shape.w + 1.2, shape.h * 0.7, shape.d + 1.2, { over: true, color: "safety" });
    return;
  }
  const stage = ph;
  for (const b of shape.parts(stage)) p.put(b.kind, b.x, b.z, b.sx, b.sy, b.sz, { color: accent, ...b.o, stage });
  if (ph >= 3) {
    for (const e of shape.equip) p.put(e.kind, e.x, e.z, e.sx, e.sy, e.sz, { color: "steel", ...e.o, stage });
  }
}

type PartDef = { kind: EmpireKind; x: number; z: number; sx: number; sy: number; sz: number; o?: Opts };
type Shape = { cx: number; cz: number; w: number; d: number; h: number; parts(stage: number): PartDef[]; equip: PartDef[] };

export function megaShape(id: string): Shape {
  switch (id) {
    case "lojistikmerkezi":
      return {
        cx: 0, cz: -2, w: 13, d: 6, h: 4,
        parts: () => [{ kind: "dock", x: 0, z: -1, sx: 13, sy: 4, sz: 8, o: { v: 8 } }],
        equip: [{ kind: "equip", x: -3, z: -3, sx: 3, sy: 1, sz: 2, o: { y: 4, over: true } }],
      };
    case "enerjikompleksi":
      return {
        cx: 0, cz: -2, w: 12, d: 8, h: 5,
        parts: () => [
          { kind: "hall", x: -2.5, z: -3.5, sx: 7, sy: 4.5, sz: 5, o: { color: "steel", v: 1 } },
          { kind: "cooler", x: 3.5, z: -3.5, sx: 4, sy: 6, sz: 4 },
          { kind: "stack", x: 3.5, z: 2, sx: 1.6, sy: 14, sz: 1.6, o: { color: "red" } },
        ],
        equip: [
          { kind: "panel", x: -5, z: 4, sx: 2.2, sy: 1, sz: 1.4, o: { mat: "metal", color: "panel" } },
          { kind: "panel", x: -2.5, z: 4, sx: 2.2, sy: 1, sz: 1.4, o: { mat: "metal", color: "panel" } },
          { kind: "panel", x: 0, z: 4, sx: 2.2, sy: 1, sz: 1.4, o: { mat: "metal", color: "panel" } },
        ],
      };
    case "arastirma":
      return {
        cx: 0, cz: -1.5, w: 10, d: 8, h: 6,
        parts: () => [
          { kind: "hall", x: 0, z: -3, sx: 10, sy: 3, sz: 6, o: { color: "wall", v: 0 } },
          { kind: "dome", x: 0, z: 3.6, sx: 7, sy: 4, sz: 7, o: { mat: "glass", color: "glass" } },
        ],
        equip: [{ kind: "mast", x: -4, z: -3, sx: 0.4, sy: 4, sz: 0.4, o: { y: 3, over: true, color: "steel" } }],
      };
    case "kampus":
      return {
        cx: 0, cz: 0, w: 12, d: 12, h: 7,
        parts: () => [
          { kind: "tower", x: -3.2, z: -3, sx: 5, sy: 6.5, sz: 6, o: { v: 2, mat: "glass" } },
          { kind: "tower", x: 3.2, z: 3, sx: 5, sy: 6.5, sz: 6, o: { v: 2, mat: "glass" } },
          { kind: "hall", x: 3.2, z: -4.5, sx: 5, sy: 2.2, sz: 3, o: { color: "wall" } },
        ],
        equip: [{ kind: "equip", x: -3.2, z: -3, sx: 3, sy: 0.8, sz: 3, o: { y: 6.5, over: true } }],
      };
    case "genelmerkez":
      return {
        cx: 0, cz: 0, w: 11, d: 9, h: 18,
        parts: () => [
          { kind: "hall", x: 0, z: 0, sx: 11, sy: 2, sz: 9, o: { color: "corp" } },
          { kind: "tower", x: -1.5, z: -0.5, sx: 5.2, sy: 15, sz: 5.2, o: { y: 2, v: 3, over: true, mat: "glass" } },
        ],
        equip: [{ kind: "mast", x: 3, z: 2.4, sx: 0.5, sy: 4, sz: 0.5, o: { y: 2, over: true, color: "gold", mat: "glow" } }],
      };
    case "ihracatmerkezi":
      return {
        cx: -1, cz: -2.5, w: 8, d: 6, h: 4,
        parts: () => [
          { kind: "hall", x: -1.5, z: -3, sx: 8, sy: 4, sz: 6, o: { v: 2 } },
          { kind: "gantry", x: 1, z: 3.5, sx: 12, sy: 8, sz: 3.6 },
        ],
        equip: [],
      };
    case "megafabrika":
      return {
        cx: 0, cz: -1.5, w: 12, d: 8, h: 5,
        parts: () => [{ kind: "hall", x: 0, z: -1.5, sx: 12, sy: 5, sz: 8, o: { v: 5 } }, { kind: "stack", x: 5, z: 6, sx: 1.4, sy: 13, sz: 1.4, o: { color: "red" } }],
        equip: [
          { kind: "tank", x: -4, z: 5.5, sx: 2.4, sy: 3, sz: 2.4 },
          { kind: "tank", x: -1.5, z: 5.5, sx: 2.4, sy: 3, sz: 2.4 },
        ],
      };
    case "entegre":
      return {
        cx: 0, cz: 0, w: 12, d: 12, h: 5,
        parts: () => [
          { kind: "hall", x: -3.2, z: -3.2, sx: 5.4, sy: 4.4, sz: 5.4, o: { v: 3 } },
          { kind: "hall", x: 3.2, z: -3.2, sx: 5.4, sy: 4.4, sz: 5.4, o: { v: 3 } },
          { kind: "hall", x: 0, z: 3.4, sx: 12, sy: 4.4, sz: 4.4, o: { v: 3 } },
        ],
        equip: [{ kind: "bridge", x: 0, z: 0, sx: 1.2, sy: 0.5, sz: 2.2, o: { y: 3, over: true } }],
      };
    case "kureselag":
      return {
        cx: 0, cz: 0, w: 12, d: 12, h: 16,
        parts: () => [
          { kind: "hall", x: -2, z: 2, sx: 9, sy: 3.4, sz: 7, o: { v: 2 } },
          { kind: "tower", x: 3.6, z: -3.6, sx: 3.4, sy: 12, sz: 3.4, o: { v: 2, mat: "glass" } },
          { kind: "mast", x: -4.5, z: -4.5, sx: 0.6, sy: 16, sz: 0.6, o: { color: "steel", mat: "glow" } },
        ],
        equip: [{ kind: "dome", x: -4, z: 1, sx: 3.4, sy: 2, sz: 3.4, o: { y: 3.4, over: true, mat: "glass", color: "glass" } }],
      };
    case "uluslararasibolge":
    case "sanayisehri":
    default:
      return {
        cx: 0, cz: 0, w: 13, d: 13, h: 15,
        parts: () => [
          { kind: "tower", x: -4, z: -4, sx: 3.6, sy: 7, sz: 3.6, o: { v: 2, mat: "glass" } },
          { kind: "tower", x: 1, z: -4, sx: 3.6, sy: 11, sz: 3.6, o: { v: 2, mat: "glass" } },
          { kind: "tower", x: 5, z: -1, sx: 3.2, sy: 15, sz: 3.2, o: { v: 3, mat: "glass" } },
          { kind: "hall", x: -2, z: 3.5, sx: 9, sy: 3.2, sz: 5, o: { v: 2 } },
        ],
        equip: [{ kind: "stack", x: 5.4, z: 4.6, sx: 1.2, sy: 9, sz: 1.2, o: { color: "red" } }],
      };
  }
}

// ---------- Geometri ----------

type Cls = EmpireMat;
const _q = new Quaternion(),
  _e = new Euler(),
  _v = new Vector3(),
  _s = new Vector3();

class Out {
  matte: Part[] = [];
  metal: Part[] = [];
  glass: Part[] = [];
  glow: Part[] = [];
  private assets: AssetManager;
  private base: Matrix4;
  constructor(assets: AssetManager, base: Matrix4) {
    this.assets = assets;
    this.base = base;
  }
  private add(cls: Cls, geometry: BufferGeometry, local: Matrix4, color: string) {
    this[cls].push({ geometry, matrix: new Matrix4().multiplyMatrices(this.base, local), color });
  }
  /** y = alt yüzey; rx/ry kutu merkezi çevresinde döner. */
  box(cls: Cls, w: number, h: number, d: number, x: number, y: number, z: number, color: string, ry = 0, rx = 0) {
    _e.set(rx, ry, 0, "YXZ");
    _q.setFromEuler(_e);
    this.add(cls, this.assets.box, new Matrix4().compose(_v.set(x, y + h / 2, z), _q, _s.set(w, h, d)), color);
  }
  cyl(cls: Cls, r: number, h: number, x: number, y: number, z: number, color: string, seg = 8, rz = 0, rx = 0) {
    _e.set(rx, 0, rz);
    _q.setFromEuler(_e);
    this.add(cls, this.assets.cylinder(seg), new Matrix4().compose(_v.set(x, y + h / 2, z), _q, _s.set(r * 2, h, r * 2)), color);
  }
  /** Kol: x ekseni çevresinde `angle` kadar dönen, y yönünde uzanan kutu (rotor kanadı). */
  arm(cls: Cls, w: number, h: number, d: number, y0: number, angle: number, color: string) {
    const local = new Matrix4().makeRotationX(angle).multiply(new Matrix4().compose(_v.set(0, y0 + h / 2, 0), _q.identity(), _s.set(w, h, d)));
    this.add(cls, this.assets.box, local, color);
  }
  cone(cls: Cls, rTop: number, rBot: number, h: number, x: number, y: number, z: number, color: string) {
    const g = this.assets.geometry(`empire:cone:${rTop}:${rBot}`, () => new CylinderGeometry(rTop, rBot, 1, 12));
    _q.identity();
    this.add(cls, g, new Matrix4().compose(_v.set(x, y + h / 2, z), _q, _s.set(1, h, 1)), color);
  }
  dome(cls: Cls, w: number, h: number, d: number, x: number, y: number, z: number, color: string) {
    const g = this.assets.geometry("empire:dome", () => new SphereGeometry(0.5, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2));
    _q.identity();
    this.add(cls, g, new Matrix4().compose(_v.set(x, y, z), _q, _s.set(w, h * 2, d)), color);
  }
}

function lit(it: EmpireItem): Cls {
  return it.stage >= 5 ? "glow" : "glass";
}
const BODY = (it: EmpireItem) => (it.color === "closed" ? COL.closed : COL.wall);

/** Bir öğenin duran parçaları (yerel çerçeve: taban merkezi, +x/+z cepheler kameraya bakar). */
function itemParts(it: EmpireItem, o: Out, detail: boolean) {
  const { sx: w, sy: h, sz: d, v } = it;
  const acc = empireColor(it.color);
  switch (it.kind) {
    case "apron":
      o.box("matte", w, h, d, 0, -0.45, 0, COL.grass);
      break;
    case "pad":
      o.box("matte", w, h, d, 0, v === 0 ? -0.3 : -0.25, 0, v === 0 ? COL.asphalt : COL.concrete);
      break;
    case "stripe":
      o.box("matte", w, h, d, 0, -0.1, 0, acc);
      break;
    case "slab":
      o.box("matte", w, h, d, 0, -0.1, 0, acc);
      break;
    case "marker": {
      const s = w / 2;
      for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        o.box("matte", 0.2, 1.4, 0.2, sx * s, 0, sz * s, COL.orange);
        o.box("matte", 0.6, 0.3, 0.05, sx * s, 1.0, sz * s, COL.safety, 0);
      }
      for (let k = -2; k <= 2; k++) {
        o.box("matte", 0.06, 0.5, 2.4, s, 0.4, k * 2.8, acc);
        o.box("matte", 0.06, 0.5, 2.4, -s, 0.4, k * 2.8, acc);
        o.box("matte", 2.4, 0.5, 0.06, k * 2.8, 0.4, s, acc);
        o.box("matte", 2.4, 0.5, 0.06, k * 2.8, 0.4, -s, acc);
      }
      break;
    }
    case "scaffold": {
      const lv = Math.max(2, Math.round(h / 2.4));
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) o.box("metal", 0.14, h, 0.14, (sx * w) / 2, 0, (sz * d) / 2, COL.steel);
      for (let k = 1; k <= lv; k++) {
        const y = (k * h) / lv - 0.1;
        o.box("metal", w, 0.1, 0.1, 0, y, d / 2, COL.steel);
        o.box("metal", 0.1, 0.1, d, w / 2, y, 0, COL.steel);
        o.box("matte", w, 0.08, 0.7, 0, y - 0.05, d / 2 - 0.35, COL.safety);
      }
      o.box("glass", w, h * 0.7, 0.04, 0, h * 0.2, d / 2 + 0.02, COL.glassDark);
      break;
    }
    case "crane": {
      o.box("matte", 1.4, 0.5, 1.4, 0, 0, 0, COL.concrete);
      for (const [px, pz] of [[-0.4, -0.4], [0.4, -0.4], [0.4, 0.4], [-0.4, 0.4]]) o.box("matte", 0.12, h, 0.12, px, 0.3, pz, acc);
      for (let k = 1; k < 5; k++) o.box("matte", 0.9, 0.08, 0.08, 0, 0.3 + (k * h) / 5, 0.4, acc);
      o.box("matte", 1.2, 0.9, 1.0, 0, h + 0.3, 0, COL.dark);
      break;
    }
    case "hall": {
      const body = it.color === "closed" ? COL.closed : COL.wall;
      o.box("matte", w, h, d, 0, 0, 0, body);
      o.box("metal", w + 0.2, 0.18, d + 0.2, 0, h, 0, COL.roof);
      o.box("matte", w + 0.05, 0.4, d + 0.05, 0, h * 0.62, 0, acc);
      o.box("matte", Math.min(3, w * 0.3), h * 0.62, 0.1, -w * 0.18, 0, d / 2, COL.dark);
      if (it.stage >= 4) {
        const c = lit(it);
        o.box(c, w * 0.34, 0.55, 0.08, w * 0.22, h * 0.34, d / 2, c === "glow" ? COL.lamp : COL.glass);
        o.box(c, 0.08, 0.55, d * 0.6, w / 2, h * 0.34, 0, c === "glow" ? COL.lamp : COL.glass);
      }
      const ribs = Math.max(1, Math.round(w / 3.2));
      for (let k = 0; k < ribs; k++) o.box("glass", (w * 0.7) / ribs, 0.28, d * 0.5, -w * 0.35 + ((k + 0.5) * (w * 0.7)) / ribs, h + 0.18, 0, COL.glassDark);
      if (detail) for (let k = 0; k < Math.min(4, v); k++) o.cyl("metal", 0.22, 0.5, -w / 2 + 0.9 + k * 0.8, h + 0.18, d / 2 - 0.7, COL.steel, 6);
      break;
    }
    case "warehouse": {
      o.box("matte", w, h, d, 0, 0, 0, BODY(it));
      o.box("metal", w + 0.16, 0.14, d + 0.16, 0, h, 0, COL.roof);
      o.box("matte", w + 0.04, 0.3, d + 0.04, 0, h * 0.7, 0, acc);
      const doors = Math.max(1, Math.min(4, v));
      for (let k = 0; k < doors; k++) o.box("matte", (w * 0.7) / doors, h * 0.6, 0.08, -w * 0.35 + ((k + 0.5) * (w * 0.7)) / doors, 0, d / 2, COL.dark);
      if (it.stage >= 5) o.box("glow", w * 0.5, 0.12, 0.06, 0, h * 0.85, d / 2, COL.lamp);
      break;
    }
    case "dock": {
      const depth = d - 3;
      const cz = -d / 2 + depth / 2;
      o.box("matte", w, h, depth, 0, 0, cz, COL.wall);
      o.box("metal", w + 0.2, 0.16, depth + 0.2, 0, h, cz, COL.roof);
      o.box("matte", w + 0.05, 0.4, depth + 0.05, 0, h * 0.7, cz, acc);
      // Rampa: sloplu beton şerit + gölgelik.
      o.box("matte", w, 0.2, 3, 0, 0, d / 2 - 1.5, COL.concrete, 0, 0.06);
      o.box("metal", w, 0.14, 2.6, 0, 2.7, d / 2 - 1.6, COL.steel);
      for (const sx of [-1, 1]) o.box("metal", 0.12, 2.7, 0.12, sx * (w / 2 - 0.3), 0, d / 2 - 0.4, COL.steel);
      const bays = Math.max(2, Math.min(8, v));
      for (let k = 0; k < bays; k++) {
        const x = -w / 2 + ((k + 0.5) * w) / bays;
        o.box("matte", (w / bays) * 0.62, 2.2, 0.08, x, 0.1, d / 2 - 3.0, COL.dark);
        o.box(it.stage >= 5 ? "glow" : "matte", (w / bays) * 0.5, 0.1, 0.08, x, 2.4, d / 2 - 2.98, it.stage >= 5 ? COL.lamp : COL.safety);
      }
      break;
    }
    case "qc": {
      o.box("matte", w, h, d, 0, 0, 0, it.color === "closed" ? COL.closed : COL.wall);
      o.box("metal", w + 0.1, 0.12, d + 0.1, 0, h, 0, acc);
      const c = lit(it) as Cls;
      o.box("glass", w * 0.8, h * 0.6, 0.08, 0, h * 0.2, d / 2, COL.glass);
      o.box("glass", 0.08, h * 0.6, d * 0.7, w / 2, h * 0.2, 0, COL.glass);
      if (c === "glow") o.box("glow", w * 0.8, 0.1, 0.06, 0, h * 0.85, d / 2 + 0.02, COL.lamp);
      break;
    }
    case "robot": {
      o.cyl("metal", 0.42, 0.2, 0, 0, 0, COL.dark, 8);
      o.cyl("metal", 0.2, 0.9, 0, 0.2, 0, acc, 8);
      o.box("metal", 0.16, 0.16, 0.9, 0, 1.0, 0.25, acc, 0, -0.5);
      o.box("metal", 0.12, 0.12, 0.7, 0, 1.15, 0.8, COL.steel, 0, 0.35);
      o.box("glow", 0.1, 0.1, 0.1, 0, 1.0, 1.15, COL.lamp);
      break;
    }
    case "cooler": {
      const r = Math.max(w, d) / 2;
      o.cone("matte", r * 0.62, r, h, 0, 0, 0, COL.concrete);
      o.cyl("matte", r * 0.64, 0.2, 0, h, 0, COL.steel, 12);
      if (detail) o.cyl("glass", r * 0.5, 0.5, 0, h + 0.2, 0, "#d8dfe2", 8);
      break;
    }
    case "stack": {
      const r = w / 2;
      const bands = Math.max(2, Math.round(h / 2.4));
      for (let k = 0; k < bands; k++) o.cyl("matte", r * (1 - (k / bands) * 0.3), h / bands, 0, (k * h) / bands, 0, k % 2 ? COL.white : acc, 8);
      o.box("glow", 0.18, 0.18, 0.18, 0, h + 0.1, 0, it.stage >= 5 ? COL.red : COL.steel);
      break;
    }
    case "bridge": {
      o.box("metal", w, h, d, 0, 0, 0, acc);
      for (const k of [-0.4, 0.4]) o.box("metal", 0.14, it.y, 0.14, 0, -it.y, k * d, COL.steel);
      break;
    }
    case "tank": {
      o.cyl("metal", w / 2, h, 0, 0, 0, COL.steel, 10);
      o.cyl("metal", w / 2 + 0.05, 0.12, 0, h, 0, COL.dark, 10);
      break;
    }
    case "equip": {
      o.box("metal", w, h, d, 0, 0, 0, COL.steel);
      o.box("metal", w * 0.3, h * 1.5, d * 0.4, w * 0.25, 0, 0, COL.dark);
      break;
    }
    case "tower": {
      // Cam gövde + kat bantları; v: seviye. Işıklı aşamada cephe şeritleri.
      const floors = Math.max(2, Math.round(h / 0.85));
      const body = it.mat === "glass" ? "glass" : "matte";
      o.box(body, w, h, d, 0, 0, 0, it.color === "closed" ? COL.closed : COL.glassDark);
      for (let k = 0; k <= floors; k += 2) o.box("metal", w + 0.12, 0.14, d + 0.12, 0, (k * h) / floors, 0, COL.steel);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) o.box("metal", 0.2, h + 0.1, 0.2, (sx * w) / 2, 0, (sz * d) / 2, COL.steel);
      if (it.stage >= 5)
        for (let k = 1; k < floors; k += 3) {
          o.box("glow", w * 0.8, 0.22, 0.06, 0, (k * h) / floors, d / 2 + 0.02, COL.lamp);
          o.box("glow", 0.06, 0.22, d * 0.8, w / 2 + 0.02, (k * h) / floors, 0, COL.lamp);
        }
      o.box("metal", w * 0.7, 0.5, d * 0.7, 0, h, 0, COL.roof);
      if (v >= 3) o.box("glow", 0.12, 3.2, 0.12, 0, h + 0.5, 0, it.stage >= 5 ? COL.gold : COL.steel);
      else if (v >= 2) o.box("metal", 0.1, 1.6, 0.1, 0, h + 0.5, 0, COL.steel);
      break;
    }
    case "dome": {
      o.cyl("matte", w / 2, 0.5, 0, 0, 0, COL.wall, 12);
      o.dome("glass", w, h, d, 0, 0.5, 0, COL.glass);
      if (it.stage >= 5) o.box("glow", 0.12, 0.5, 0.12, 0, 0.5 + h, 0, COL.lamp);
      break;
    }
    case "mast": {
      o.box(it.mat === "glow" ? "metal" : "metal", w, h, d, 0, 0, 0, acc);
      o.box("glow", w * 1.6, 0.3, d * 1.6, 0, h, 0, it.stage >= 5 ? (it.mat === "glow" ? COL.lamp : COL.red) : COL.steel);
      break;
    }
    case "gantry": {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) o.box("metal", 0.3, h, 0.3, (sx * w) / 2.4, 0, (sz * d) / 2.2, COL.safety);
      o.box("metal", w, 0.5, 0.6, 0, h, d / 2.2, COL.safety);
      o.box("metal", w, 0.5, 0.6, 0, h, -d / 2.2, COL.safety);
      o.box("metal", 0.7, 0.4, d, w * 0.1, h - 0.4, 0, COL.dark);
      break;
    }
    case "turbine": {
      o.cone("metal", 0.14, 0.3, h, 0, 0, 0, COL.white);
      o.box("metal", 0.9, 0.5, 0.5, 0.25, h, 0, COL.white);
      break;
    }
    case "battery": {
      o.box("metal", w, h, d, 0, 0, 0, COL.steel);
      for (let k = 0; k < 4; k++) o.box("matte", 0.06, h * 0.8, d + 0.04, -w / 2 + 0.4 + k * (w / 4), h * 0.1, 0, COL.dark);
      o.box("matte", w, 0.2, d, 0, h * 0.7, 0, COL.safety);
      if (it.stage >= 5) o.box("glow", 0.2, 0.12, 0.06, w / 2 - 0.3, h - 0.3, d / 2 + 0.03, COL.lamp);
      break;
    }
    case "monument": {
      o.box("matte", w, 0.8, d, 0, 0, 0, COL.concrete);
      o.box("matte", w * 0.7, 0.5, d * 0.7, 0, 0.8, 0, COL.wall);
      o.box("metal", w * 0.28, h - 1.3, w * 0.28, 0, 1.3, 0, COL.gold, Math.PI / 4);
      o.box("metal", w * 0.5, 0.2, w * 0.5, 0, h - 0.4, 0, COL.gold, 0);
      o.box("metal", w * 0.5, 0.2, w * 0.5, 0, h - 0.15, 0, COL.gold, Math.PI / 4);
      break;
    }
    case "helipad": {
      o.cyl("matte", w / 2, h, 0, 0, 0, COL.concrete, 16);
      o.cyl("matte", w / 2 - 0.2, 0.02, 0, h, 0, COL.safety, 16);
      o.cyl("matte", w / 2 - 0.5, 0.03, 0, h, 0, COL.dark, 16);
      o.box("matte", 0.3, 0.04, w * 0.45, -w * 0.12, h, 0, COL.white);
      o.box("matte", 0.3, 0.04, w * 0.45, w * 0.12, h, 0, COL.white);
      o.box("matte", w * 0.24, 0.04, 0.3, 0, h, 0, COL.white);
      for (let k = 0; k < 8; k++) o.box("glow", 0.14, 0.1, 0.14, Math.cos((k * Math.PI) / 4) * (w / 2 - 0.1), h, Math.sin((k * Math.PI) / 4) * (w / 2 - 0.1), COL.lamp);
      break;
    }
    case "pedestal": {
      o.box("matte", w, 0.5, d, 0, 0, 0, COL.wall);
      if (v === 1) {
        // Buhar makinesi: kazan + volan.
        o.cyl("metal", 0.4, 1.2, 0, 0.55, 0, COL.dark, 8, Math.PI / 2);
        o.cyl("metal", 0.5, 0.12, -0.5, 0.55, 0.2, COL.steel, 10, 0, Math.PI / 2);
      } else if (v === 2) {
        o.box("metal", 1.4, 0.8, 1.0, 0, 0.5, 0, COL.steel);
        o.box("metal", 1.6, 0.14, 0.14, 0, 1.4, 0, COL.dark);
      } else {
        o.cyl("metal", 0.18, 1.0, 0, 0.5, 0, COL.gold, 8);
        o.box("metal", 0.9, 0.14, 0.14, 0.3, 1.45, 0, COL.gold);
      }
      o.box("matte", w, 0.1, 0.1, 0, 0.5, d / 2 + 0.05, acc);
      break;
    }
    case "sign": {
      o.box("matte", 0.18, h, 0.18, 0, 0, 0, COL.dark);
      o.box("matte", 0.14, 1.2, d, 0, h - 1.4, 0, acc);
      o.box("glow", 0.05, 0.2, d * 0.7, 0.09, h - 0.95, 0, COL.lamp);
      break;
    }
    case "fin": {
      const n = Math.max(3, Math.round(w / 0.8));
      for (let k = 0; k < n; k++) o.box("metal", 0.12, h, 0.3, -w / 2 + ((k + 0.5) * w) / n, 0, 0, acc);
      break;
    }
    case "arch": {
      for (const sx of [-1, 1]) o.box("metal", 0.7, h, d, (sx * (w - 0.7)) / 2, 0, 0, COL.gold);
      o.box("metal", w, 0.9, d, 0, h - 0.9, 0, COL.gold);
      o.box("glow", w * 0.6, 0.15, 0.06, 0, h - 0.5, d / 2 + 0.02, COL.lamp);
      break;
    }
    default:
      break;
  }
}

// ---------- Örnekli geometri (kamyon, panel, rotor, jib) ----------

function vehicleParts(kind: "van" | "truck" | "semi", o: Out) {
  const tyre = (x: number, z: number) => o.cyl("matte", 0.32, 0.26, x, 0, z, COL.rubber, 8, 0, Math.PI / 2);
  // Yerel +x ileri; gövde beyaz (örnek rengiyle boyanır), parçalar koyu.
  if (kind === "van") {
    o.box("matte", 1.7, 1.1, 1.4, -0.4, 0.35, 0, COL.white);
    o.box("matte", 1.0, 0.9, 1.4, 0.9, 0.35, 0, COL.white);
    o.box("glass", 0.06, 0.4, 1.2, 1.41, 0.78, 0, COL.glassDark);
    for (const x of [-0.8, 0.9]) for (const z of [-0.62, 0.62]) tyre(x, z);
  } else if (kind === "truck") {
    o.box("matte", 3.0, 1.9, 1.9, -0.7, 0.45, 0, COL.white);
    o.box("matte", 1.2, 1.3, 1.9, 1.55, 0.45, 0, COL.white);
    o.box("glass", 0.06, 0.5, 1.6, 2.16, 1.15, 0, COL.glassDark);
    o.box("matte", 4.4, 0.2, 1.7, 0, 0.3, 0, COL.dark);
    for (const x of [-1.6, 0.3, 1.8]) for (const z of [-0.82, 0.82]) tyre(x, z);
  } else {
    o.box("matte", 4.8, 2.4, 2.0, -1.4, 0.55, 0, COL.white);
    o.box("matte", 1.5, 1.7, 2.0, 3.1, 0.45, 0, COL.white);
    o.box("glass", 0.06, 0.6, 1.7, 3.86, 1.5, 0, COL.glassDark);
    o.box("matte", 7.5, 0.22, 1.8, 0, 0.3, 0, COL.dark);
    for (const x of [-3.4, -2.3, 2.7, 3.4]) for (const z of [-0.9, 0.9]) tyre(x, z);
  }
}

function panelParts(o: Out) {
  o.box("matte", 2.0, 0.07, 1.3, 0, 0.55, 0, COL.panel, 0, -0.5);
  o.box("matte", 1.9, 0.02, 0.04, 0, 0.62, 0, COL.steel, 0, -0.5);
  o.box("metal", 0.1, 0.55, 0.1, 0, 0, -0.1, COL.steel);
}

function rotorParts(o: Out) {
  o.cyl("metal", 0.1, 0.3, 0, 0, 0, COL.white, 8, Math.PI / 2);
  for (let k = 0; k < 3; k++) o.arm("metal", 0.05, 0.95, 0.12, 0.05, (k * Math.PI * 2) / 3, COL.white);
}

function jibParts(o: Out) {
  o.box("matte", 6.5, 0.22, 0.22, 2.2, 0, 0, COL.safety);
  o.box("matte", 1.6, 0.4, 0.5, -1.7, -0.1, 0, COL.dark);
  o.box("matte", 0.04, 1.0, 0.04, 4.6, -1.0, 0, COL.steel);
}

// ---------- Üç.js dünyası ----------

/** Örnekli geometrinin ölçü (uzunluk x, genişlik z): öğe ölçüsüne ölçeklenir. */
const NOMINAL = { panel: [2.0, 1.3], van: [2.7, 1.5], truck: [4.4, 1.9], semi: [7.65, 2.0] } as const;
type Spin = { obj: Object3D; kind: "spin" | "swing"; phase: number; rot: number };

export class EmpireWorld {
  readonly group = new Group();
  private assets: AssetManager;
  private tier: QualityTier;
  private own: { dispose(): void }[] = [];
  private spin: Spin[] = [];
  private sig = "[]";
  private disposed = false;
  private plan: EmpireItem[] = [];
  private motion: boolean;
  private shadows: boolean;
  private detail: boolean;

  constructor(assets: AssetManager, tier: QualityTier) {
    this.assets = assets;
    this.tier = tier;
    const q = PROFILES[tier];
    this.motion = q.ambientMotion;
    this.shadows = q.shadows;
    this.detail = q.details;
    this.group.name = "empire";
    this.group.visible = false;
  }

  get items(): readonly EmpireItem[] {
    return this.plan;
  }

  /** Çizim çağrısı sayısı (görünür ağlar). */
  get drawCalls() {
    let n = 0;
    this.group.traverse((o) => {
      if ((o as Mesh).isMesh) n++;
    });
    return n;
  }

  /** Görünümü uygular. Plan değişmediyse hiçbir şey yeniden kurulmaz. Dönüş: sahne değişti mi. */
  set(view: EmpireView | undefined): boolean {
    if (this.disposed) return false;
    const plan = empireLayout(view, this.tier);
    const sig = JSON.stringify(plan);
    if (sig === this.sig) return false;
    this.sig = sig;
    this.clear();
    this.plan = plan;
    this.group.visible = plan.length > 0;
    if (plan.length) this.build(plan);
    return true;
  }

  private clear() {
    for (const o of [...this.group.children]) this.group.remove(o);
    for (const r of this.own) r.dispose();
    this.own = [];
    this.spin = [];
  }

  private matFor(cls: Cls) {
    const a = this.assets;
    switch (cls) {
      case "matte":
        return a.surface("wall", { vertexColors: true });
      case "metal":
        return a.surface("steel", { vertexColors: true });
      case "glass":
        return a.surface("glass", { vertexColors: true });
      default:
        return a.surface("lamp", { vertexColors: true });
    }
  }

  private cached(key: string, build: (o: Out) => void) {
    return this.assets.geometry(key, () => {
      const o = new Out(this.assets, new Matrix4());
      build(o);
      return mergeParts([...o.matte, ...o.metal, ...o.glass, ...o.glow]);
    });
  }

  private build(plan: EmpireItem[]) {
    const statics: Record<Cls, Part[]> = { matte: [], metal: [], glass: [], glow: [] };
    const inst = new Map<string, EmpireItem[]>();
    const base = new Matrix4();
    for (const it of plan) {
      if (it.kind === "panel" || it.kind === "van" || it.kind === "truck" || it.kind === "semi") {
        const l = inst.get(it.kind) ?? [];
        l.push(it);
        inst.set(it.kind, l);
        continue;
      }
      if (it.kind === "rotor") {
        this.addRotor(it);
        continue;
      }
      if (it.kind === "crane") {
        this.addJib(it);
      }
      _q.setFromAxisAngle(_v.set(0, 1, 0), it.rot);
      base.compose(new Vector3(it.x, it.y, it.z), _q.clone(), new Vector3(1, 1, 1));
      const out = new Out(this.assets, base.clone());
      itemParts(it, out, this.detail);
      for (const c of ["matte", "metal", "glass", "glow"] as Cls[]) statics[c].push(...out[c]);
    }
    for (const c of ["matte", "metal", "glass", "glow"] as Cls[]) {
      if (!statics[c].length) continue;
      const geo = mergeParts(statics[c]);
      const mesh = new Mesh(geo, this.matFor(c));
      mesh.castShadow = this.shadows && c !== "glow";
      mesh.receiveShadow = this.shadows;
      mesh.matrixAutoUpdate = false;
      mesh.name = "empire:" + c;
      this.own.push({ dispose: () => geo.dispose() });
      this.group.add(mesh);
    }
    for (const [kind, list] of inst) this.addInstanced(kind as "panel" | "van" | "truck" | "semi", list);
  }

  private addInstanced(kind: "panel" | "van" | "truck" | "semi", list: EmpireItem[]) {
    const geo =
      kind === "panel"
        ? this.cached("empire:panel", panelParts)
        : this.cached(`empire:${kind}`, (o) => vehicleParts(kind, o));
    const mesh = new InstancedMesh(geo, this.assets.surface("wall", { vertexColors: true }), list.length);
    const m = new Matrix4();
    const c = new Color();
    list.forEach((it, k) => {
      _q.setFromAxisAngle(_v.set(0, 1, 0), it.rot);
      const nom = NOMINAL[kind];
      m.compose(new Vector3(it.x, it.y, it.z), _q.clone(), new Vector3(it.sx / nom[0], it.sz / nom[1], it.sz / nom[1]).setY(1));
      mesh.setMatrixAt(k, m);
      mesh.setColorAt(k, c.set(kind === "panel" ? "#ffffff" : empireColor(it.color)));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = this.shadows;
    mesh.receiveShadow = this.shadows;
    mesh.computeBoundingSphere();
    mesh.name = "empire:" + kind;
    this.own.push({ dispose: () => mesh.dispose() });
    this.group.add(mesh);
  }

  private addRotor(it: EmpireItem) {
    const geo = this.cached("empire:rotor", rotorParts);
    const mesh = new Mesh(geo, this.matFor("metal"));
    mesh.position.set(it.x, it.y, it.z);
    mesh.scale.setScalar(it.sx);
    mesh.rotation.order = "YXZ";
    mesh.rotation.set(it.v * 0.9, it.rot, 0);
    mesh.castShadow = this.shadows;
    mesh.name = "empire:rotor";
    this.group.add(mesh);
    if (this.motion) this.spin.push({ obj: mesh, kind: "spin", phase: it.v * 0.9, rot: it.rot });
  }

  private addJib(it: EmpireItem) {
    const geo = this.cached("empire:jib", jibParts);
    const mesh = new Mesh(geo, this.matFor("matte"));
    mesh.position.set(it.x, it.y + it.sy + 0.75, it.z);
    mesh.rotation.y = it.x * 0.37;
    mesh.name = "empire:jib";
    mesh.castShadow = this.shadows;
    this.group.add(mesh);
    if (this.motion) this.spin.push({ obj: mesh, kind: "swing", phase: it.x * 0.37, rot: it.x * 0.37 });
  }

  /** Dönen rotor ve sallanan vinç kolu; yalnız HIGH profilde hareket eder. Hareket varsa true. */
  update(t: number, _dt: number) {
    if (!this.group.visible || !this.spin.length) return false;
    for (const s of this.spin) {
      if (s.kind === "spin") s.obj.rotation.x = s.phase + t * 0.0012;
      else s.obj.rotation.y = s.rot + Math.sin(t * 0.0004 + s.phase) * 0.6;
    }
    return true;
  }

  stats() {
    return { items: this.plan.length, drawCalls: this.drawCalls, owned: this.own.length, animated: this.spin.length };
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();
    this.plan = [];
    this.sig = "[]";
  }
}

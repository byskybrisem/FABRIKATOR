// Makro ekonomi: döngüler, mevsimler, enflasyon, enerji, kur ve olaylar. Saf: yalnız tohum ve dönemden
// hesaplanır, durum tutmaz. Bütün endeksler baz puan (10000 = 1,0), tam sayı. Ayrıntı: docs/EMPIRE.md bölüm 5.
import { branchIds, type Branch } from "../production/data.ts";

/** FNV/murmur karışımı: tam sayı girdilerden 32 bit işaretsiz karma (rastgelelik yok, tekrar üretilebilir). */
export function hash32(...xs: number[]): number {
  let h = 0x811c9dc5;
  for (const x of xs) {
    const lo = x >>> 0;
    const hi = Math.floor(x / 4294967296) >>> 0;
    h = Math.imul(h ^ lo, 0x01000193);
    h = Math.imul(h ^ hi ^ (h >>> 15), 0x85ebca6b);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}
/** [0, 1) aralığında deterministik kesir. */
export const unit = (...xs: number[]) => hash32(...xs) / 4294967296;

export type MacroPhase = "buyume" | "dengeli" | "durgunluk";
export type EventKind = "sektorKrizi" | "tedarik" | "enerjiKrizi" | "ihracatPatlamasi" | "kurSoku";
export const EVENT_KINDS: EventKind[] = ["sektorKrizi", "tedarik", "enerjiKrizi", "ihracatPatlamasi", "kurSoku"];
export type MacroEvent = { kind: EventKind; branch: Branch | ""; start: number; end: number; label: string };
export type Macro = {
  pd: number;
  phase: MacroPhase;
  /** Döngü değeri (baz puan, işaretli: −10000..10000). */
  cycle: number;
  growth: number;
  demand: Record<Branch, number>;
  infl: Record<Branch, number>;
  price: Record<Branch, number>;
  energy: number;
  wage: number;
  rate: number;
  fx: number;
  exportDemand: number;
  /** Bu dönemde süren olaylar ve 12 dönem içinde başlayacak (duyurulan) olaylar. */
  events: MacroEvent[];
  upcoming: MacroEvent[];
};

const TAU = Math.PI * 2;
export const WEEK = 168;
export const ANNOUNCE = 12;
const BRANCH_NAMES: Record<Branch, string> = {
  furniture: "Mobilya", textile: "Tekstil", plastics: "Plastik", food: "Gıda",
  metal: "Metal", building: "İnşaat malzemeleri", electronics: "Elektronik", automotive: "Otomotiv",
};

export function phaseName(phase: MacroPhase): string {
  return phase === "buyume" ? "Büyüme" : phase === "durgunluk" ? "Durgunluk" : "Dengeli";
}
export function eventLabel(kind: EventKind, branch: Branch | "" = "", up = true): string {
  const b = branch ? BRANCH_NAMES[branch] : "";
  switch (kind) {
    case "sektorKrizi": return `${b} sektöründe talep krizi`;
    case "tedarik": return `${b} tedarik zinciri sorunu`;
    case "enerjiKrizi": return "Enerji fiyat krizi";
    case "ihracatPatlamasi": return "İhracat talebi patlaması";
    default: return up ? "Kur şoku: TL değer kaybediyor" : "Kur şoku: TL değer kazanıyor";
  }
}

type RawEvent = MacroEvent & { up: boolean };
const eventCache = new Map<string, RawEvent | null>();
function weekEvent(seed: number, w: number): RawEvent | null {
  const key = seed + ":" + w;
  const hit = eventCache.get(key);
  if (hit !== undefined) return hit;
  const h = hash32(seed, 0xe7, w);
  let ev: RawEvent | null = null;
  if (h % 100 < 55) {
    const kind = EVENT_KINDS[Math.floor(h / 100) % 5];
    const bi = (h >>> 8) % 8;
    const start = w * WEEK + 24 + ((h >>> 12) % 96);
    const dur = 24 + ((h >>> 16) % 25);
    const up = ((h >>> 20) & 1) === 1;
    const branch: Branch | "" = kind === "sektorKrizi" || kind === "tedarik" ? branchIds[bi] : "";
    ev = { kind, branch, start, end: start + dur, label: eventLabel(kind, branch, up), up };
  }
  if (eventCache.size > 512) eventCache.clear();
  eventCache.set(key, ev);
  return ev;
}
const publicEvent = (e: RawEvent): MacroEvent => ({ kind: e.kind, branch: e.branch, start: e.start, end: e.end, label: e.label });

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
const bp = (v: number, lo: number, hi: number) => Math.round(clamp(v, lo, hi) * 10_000);

let cacheKey = "";
let cacheVal: Macro | null = null;

/** Dönem p'nin makro göstergeleri. Aynı (tohum, dönem) çağrısı önbellekten gelir; sonuç salt okunurdur. */
export function macro(seed: number, pd: number): Macro {
  const key = seed + ":" + pd;
  if (cacheVal && key === cacheKey) return cacheVal;
  const p = Math.max(0, Math.floor(pd));
  const s1 = TAU * unit(seed, 1), s2 = TAU * unit(seed, 2), s3 = TAU * unit(seed, 3), s4 = TAU * unit(seed, 4), s5 = TAU * unit(seed, 5);
  const c = clamp(0.6 * Math.sin((TAU * p) / 216 + s1) + 0.3 * Math.sin((TAU * p) / 552 + s2) + 0.1 * Math.sin((TAU * p) / 37 + s3), -1, 1);
  const phase: MacroPhase = c >= 0.35 ? "buyume" : c <= -0.35 ? "durgunluk" : "dengeli";

  const w = Math.floor(p / WEEK);
  const active: RawEvent[] = [];
  const upcoming: MacroEvent[] = [];
  for (let k = w; k <= w + 1; k++) {
    const e = weekEvent(seed, k);
    if (!e) continue;
    if (e.start <= p && p < e.end) active.push(e);
    else if (e.start > p && e.start - p <= ANNOUNCE) upcoming.push(publicEvent(e));
  }
  // Önceki haftaya taşan olay olmaz (başlangıç + süre ≤ hafta sonu), yine de güvenli olsun.
  if (w > 0) {
    const e = weekEvent(seed, w - 1);
    if (e && e.start <= p && p < e.end) active.push(e);
  }

  const demand = {} as Record<Branch, number>;
  const infl = {} as Record<Branch, number>;
  const price = {} as Record<Branch, number>;
  let inflSum = 0;
  let energyEv = 0;
  let expMul = 1;
  let fxEv = 0;
  for (const e of active) {
    if (e.kind === "enerjiKrizi") energyEv += 0.4;
    else if (e.kind === "ihracatPatlamasi") expMul *= 1.3;
    else if (e.kind === "kurSoku") fxEv += e.up ? 0.12 : -0.12;
  }
  for (let i = 0; i < branchIds.length; i++) {
    const b = branchIds[i];
    let d = 1 + 0.12 * c + 0.06 * Math.sin((TAU * (p + 15 * i)) / 120);
    let f = 1 + 0.08 * Math.sin((TAU * p) / 312 + s4 + i) + 0.04 * c;
    for (const e of active) {
      if (e.branch !== b) continue;
      if (e.kind === "sektorKrizi") d *= 0.75;
      else if (e.kind === "tedarik") f += 0.2;
    }
    d = clamp(d, 0.6, 1.4);
    f = clamp(f, 0.8, 1.4);
    demand[b] = Math.round(d * 10_000);
    infl[b] = Math.round(f * 10_000);
    price[b] = bp(1 + 0.7 * (f - 1) + 0.03 * c, 0.8, 1.4);
    inflSum += f;
  }
  const avgInfl = inflSum / branchIds.length;
  const m: Macro = {
    pd: p,
    phase,
    cycle: Math.round(c * 10_000),
    growth: Math.round(300 * c),
    demand,
    infl,
    price,
    energy: bp(1 + 0.18 * Math.sin((TAU * p) / 312 + s5) + 0.06 * Math.sin((TAU * p) / 53) + energyEv, 0.7, 1.8),
    wage: bp(1 + 0.05 * c + 0.03 * Math.sin((TAU * p) / 600 + s2), 0.8, 1.4),
    rate: bp(1 + 0.6 * (avgInfl - 1) + 0.15 * c, 0.8, 1.4),
    fx: bp(1 + 0.12 * Math.sin((TAU * p) / 408 + s3) + 0.04 * Math.sin((TAU * p) / 71 + s1) + fxEv, 0.75, 1.3),
    exportDemand: Math.round(clamp((1 + 0.1 * c) * expMul, 0.5, 2) * 10_000),
    events: active.map(publicEvent),
    upcoming,
  };
  cacheKey = key;
  cacheVal = m;
  return m;
}

/** Sonraki n dönemin özeti (grafik için). */
export function forecast(seed: number, pd: number, n: number) {
  const out: { pd: number; phase: MacroPhase; cycle: number; energy: number; fx: number; rate: number; demand: number }[] = [];
  const count = Math.max(0, Math.min(240, Math.floor(n)));
  for (let k = 1; k <= count; k++) {
    const m = macro(seed, pd + k);
    let d = 0;
    for (const b of branchIds) d += m.demand[b];
    out.push({ pd: m.pd, phase: m.phase, cycle: m.cycle, energy: m.energy, fx: m.fx, rate: m.rate, demand: Math.round(d / branchIds.length) });
  }
  return out;
}

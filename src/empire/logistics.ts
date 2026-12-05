// Lojistik: filo kapasitesi, kendi filo ile üçüncü taraf maliyeti, teslim güvenilirliği, yanaşma sınırı.
// Saf. Ayrıntı: docs/EMPIRE.md bölüm 10. Hacim birimi m³; araç sabit gideri filo çalışırken ödenir.
import { branchIds, type Branch } from "../production/data.ts";
import { FAC, FREIGHT_3PL, MAX_VEHICLES, REGIONS, RELIABILITY, VEHICLES, vehicleIds, type VehicleId } from "./data.ts";
import { aggOf, capOf, integrationRatio, megaDone, rlv, type Agg } from "./facility.ts";
import { macro, type Macro } from "./macro.ts";
import { corpSeed, type G } from "./state.ts";
import type { Corp } from "./types.ts";

const logiLevels = (c: Corp) => {
  let s = 0;
  let n = 0;
  for (const b of branchIds) {
    const f = c.fac[b];
    if (f) {
      s += f.lv.lojistik;
      n++;
    }
  }
  return { sum: s, n };
};
export const fleetCount = (c: Corp) => vehicleIds.reduce((s, v) => s + c.fleet[v], 0);

/** Filo dönemlik taşıma kapasitesi (m³). */
export function fleetCap(g: G, a: Agg = aggOf(g.corp)): number {
  const c = g.corp;
  let base = 0;
  for (const v of vehicleIds) base += c.fleet[v] * VEHICLES[v].cap;
  if (base === 0) return 0;
  const mult = 1 + Math.min(0.6, 0.1 * a.dagitim) + Math.min(0.45, 0.05 * logiLevels(c).sum);
  return Math.floor(base * mult);
}
/** Araç yanaşma sınırı: lojistik alanı ve dağıtım merkezleriyle artar. */
export function dockLimit(g: G, a: Agg = aggOf(g.corp)): number {
  return 10 + 15 * logiLevels(g.corp).sum + 25 * a.dagitim;
}
/** Nakliye maliyet çarpanı (1 − indirimler, en az 0,4). */
export function freightFactor(g: G, a: Agg = aggOf(g.corp)): number {
  const c = g.corp;
  const { sum, n } = logiLevels(c);
  let best = 0;
  for (const p of c.parcels) best = Math.max(best, REGIONS[p.region].freightBps);
  const d =
    0.03 * rlv(c, "lojistik") + (n > 0 ? (0.08 * sum) / n : 0) + Math.min(0.3, 0.06 * a.dagitim) + 0.05 * a.kompleks +
    (megaDone(c, "lojistikmerkezi") ? 0.2 : 0) + best / 10_000;
  return Math.max(0.4, 1 - d);
}
/** Filo sabit gideri (dönemlik, indirimli). */
export function fleetFixed(g: G, a: Agg = aggOf(g.corp)): number {
  const c = g.corp;
  let s = 0;
  for (const v of vehicleIds) s += c.fleet[v] * VEHICLES[v].fixed;
  return Math.round(s * freightFactor(g, a));
}
const avgFuel = (c: Corp) => {
  let w = 0;
  let t = 0;
  for (const v of vehicleIds) {
    const k = c.fleet[v] * VEHICLES[v].cap;
    w += k * VEHICLES[v].fuel;
    t += k;
  }
  return t > 0 ? w / t : 0;
};

/** Teslim güvenilirliği (baz puan): kendi ve üçüncü taraf hacim oranıyla, dağıtım ve lojistik merkezi bonusuyla. */
export function reliability(g: G, own: number, third: number, a: Agg = aggOf(g.corp)): number {
  const v = own + third;
  const hasFleet = fleetCount(g.corp) > 0;
  const base = v > 0 ? (own * RELIABILITY.own + third * RELIABILITY.thirdParty) / v : hasFleet ? RELIABILITY.own : RELIABILITY.thirdParty;
  const bonus = RELIABILITY.hub * a.dagitim + (megaDone(g.corp, "lojistikmerkezi") ? 150 : 0);
  return Math.min(RELIABILITY.max, Math.floor(base + bonus));
}

export type LogisticsCost = {
  volume: number;
  fleet: number;
  own: number;
  third: number;
  /** Filo sabit gideri (genelde adım 4'te ödenir), değişken kendi ve üçüncü taraf bedeli. */
  fixed: number;
  ownVar: number;
  thirdVar: number;
  /** Değişken toplam (fixed hariç) ve genel toplam. */
  variable: number;
  total: number;
  rel: number;
};
/**
 * `volume` m³ için nakliye. Kendi filo `min(V, F)` taşır, kalanı üçüncü taraf. `fleetOff` filo sabit gideri
 * ödenmediyse filonun çalışmadığı anlamına gelir (kapasite 0, sabit gider 0).
 */
export function logisticsCost(g: G, m: Macro, volume: number, fleetOff = false, a: Agg = aggOf(g.corp)): LogisticsCost {
  const c = g.corp;
  const V = Math.max(0, Math.ceil(volume));
  const F = fleetOff ? 0 : fleetCap(g, a);
  const own = Math.min(V, F);
  const third = V - own;
  const f = freightFactor(g, a);
  const en = 0.5 + (0.5 * m.energy) / 10_000;
  const fixed = fleetOff ? 0 : fleetFixed(g, a);
  const ownVar = Math.round(own * avgFuel(c) * en * f);
  const thirdVar = Math.round(third * FREIGHT_3PL * en * f);
  return {
    volume: V, fleet: F, own, third, fixed, ownVar, thirdVar, variable: ownVar + thirdVar, total: fixed + ownVar + thirdVar,
    rel: reliability(g, own, third, a),
  };
}

/** Tesisler arası iç taşıma hacmi (m³): entegrasyon oranı × alt kol üretimi × hacim × 0,5. */
export function internalVolume(g: G, madeOf: (b: Branch) => number, a: Agg = aggOf(g.corp)): number {
  let v = 0;
  const cap = (x: Branch) => capOf(g, x, a);
  for (const b of branchIds) {
    const made = madeOf(b);
    if (made <= 0) continue;
    const r = integrationRatio(b, cap);
    if (r > 0) v += r * made * FAC[b].vol * 0.5;
  }
  return v;
}

/** Araç alımı engeli (boş = serbest). */
export function fleetBlock(g: G, v: VehicleId, qty: number, a: Agg = aggOf(g.corp)): string {
  const c = g.corp;
  const spec = VEHICLES[v];
  if (!spec) return "Böyle bir araç yok.";
  if (!c.on) return "Önce kurumsal yapıya geçin.";
  if (c.tier < spec.tier) return `Bu araç için ${spec.tier}. kademe gerekir.`;
  if (!Number.isSafeInteger(qty) || qty < 1) return "Adet geçersiz.";
  const total = fleetCount(c) + qty;
  if (total > MAX_VEHICLES) return "Filo sınırına ulaştınız.";
  if (total > dockLimit(g, a)) return "Araç yanaşma sınırı aşılıyor; lojistik alanı veya dağıtım merkezi artırın.";
  if (g.cash + g.bank < spec.price * qty) return "Nakit yetersiz.";
  return "";
}

export type LogisticsReport = {
  volume: number;
  fleet: number;
  own: number;
  third: number;
  /** Son dönemin gerçek lojistik gideri ve tamamen üçüncü taraf olsaydı bedeli. */
  current: number;
  allThird: number;
  saving: number;
  /** Filo doluluğu (baz puan) ve teslim güvenilirliği. */
  fill: number;
  rel: number;
  docks: number;
  vehicles: number;
};
/** Kendi filo ve üçüncü taraf karşılaştırması (son dönem hacmiyle, bugünkü makro). */
export function logisticsReport(g: G): LogisticsReport {
  const c = g.corp;
  const a = aggOf(c);
  const m = macro(corpSeed(g), Math.max(1, c.pd));
  let vol = 0;
  for (const b of branchIds) {
    const f = c.fac[b];
    if (f) vol += (f.last.sold + f.last.con + f.last.exp) * FAC[b].vol;
  }
  vol += internalVolume(g, (b) => c.fac[b]?.last.made ?? 0, a);
  const cur = logisticsCost(g, m, vol, false, a);
  const en = 0.5 + (0.5 * m.energy) / 10_000;
  const allThird = Math.round(cur.volume * FREIGHT_3PL * en * freightFactor(g, a));
  const F = fleetCap(g, a);
  return {
    volume: cur.volume, fleet: F, own: cur.own, third: cur.third, current: cur.total, allThird,
    saving: allThird - cur.total, fill: F > 0 ? Math.floor((cur.own * 10_000) / F) : 0, rel: cur.rel,
    docks: dockLimit(g, a), vehicles: fleetCount(c),
  };
}

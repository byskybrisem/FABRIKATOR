// Sektör iç pazarı: talep ve pazar payı dağıtımı. Saf ve deterministik; tam sayı; talebi ve arzı aşmaz.
// Ayrıntı: docs/EMPIRE.md bölüm 9.
import { branchIds, type Branch } from "../production/data.ts";
import { FAC, RIVALS, rivalIds } from "./data.ts";
import { megaDone, qualityOf } from "./facility.ts";
import type { Macro } from "./macro.ts";
import type { G } from "./state.ts";

/** Sabit sektör iç talebi tabanı: o koldaki rakiplerin başlangıç kapasitesinin %95'i. */
export const D0: Record<Branch, number> = (() => {
  const t = {} as Record<Branch, number>;
  for (const b of branchIds) t[b] = 0;
  for (const id of rivalIds) {
    const s = RIVALS[id];
    t[s.branch] += s.lines * FAC[s.branch].q;
  }
  for (const b of branchIds) t[b] = Math.round(0.95 * t[b]);
  return t;
})();

/** Sektör iç talebi (adet/dönem): makro talep endeksi ve sanayi şehri ile. */
export function demandOf(g: G, b: Branch, m: Macro): number {
  const city = megaDone(g.corp, "sanayisehri") ? 1.1 : 1;
  return Math.round(((D0[b] * m.demand[b]) / 10_000) * city);
}

export type Entry = { supply: number; w: number };
/**
 * `D` adetlik talebi girişlere ağırlık oranında dağıtır: pay = floor(D × w / Σw), arzla sınırlı; artan talep
 * kalan arzı olanlara aynı ağırlıkla yeniden dağıtılır. Toplam ≤ D ve her pay ≤ arz; hepsi tam sayı.
 */
export function allocate(D: number, entries: Entry[]): number[] {
  const out = new Array<number>(entries.length).fill(0);
  let rem = Math.max(0, Math.floor(D));
  for (let round = 0; round < 4 && rem > 0; round++) {
    let W = 0;
    for (let i = 0; i < entries.length; i++) if (entries[i].supply - out[i] > 0 && entries[i].w > 0) W += entries[i].w;
    if (W <= 0) break;
    let given = 0;
    for (let i = 0; i < entries.length; i++) {
      const room = entries[i].supply - out[i];
      if (room <= 0 || entries[i].w <= 0) continue;
      const take = Math.min(room, Math.floor((rem * entries[i].w) / W));
      out[i] += take;
      given += take;
    }
    if (given === 0) break;
    rem -= given;
  }
  return out;
}

export type MarketResult = { d: number; /** Oyuncu tesisinin payı ve bağlı şirketlerin payı. */ player: number; subs: number };
/**
 * Bir kolun pazarını temizler. `playerSupply` oyuncu tesisinin satılabilir arzı. Bağımsız rakiplerin ve
 * bağlı şirketlerin `sold` alanı yazılır (dönem simülasyonu bunu okur).
 */
export function clearMarket(g: G, b: Branch, m: Macro, playerSupply: number): MarketResult {
  const c = g.corp;
  const D = demandOf(g, b, m);
  const f = c.fac[b];
  const entries: Entry[] = [];
  const who: number[] = [];
  const pw = f ? Math.pow(qualityOf(g, b) / 70, 2) * (0.85 + c.rep / 2000) * (f.mode === "ekonomik" ? 1.1 : f.mode === "premium" ? 0.92 : 1) : 0;
  const ps = f ? Math.max(0, playerSupply) : 0;
  entries.push({ supply: ps, w: ps * pw });
  for (let i = 0; i < c.rivals.length; i++) {
    const r = c.rivals[i];
    if (r.branch !== b) continue;
    if (r.status === "birlesti" || r.cap <= 0) {
      r.sold = 0;
      continue;
    }
    const a = Math.pow(r.q / 70, 2) * (r.status === "bagli" ? 1 + 0.02 * c.hq : 1);
    entries.push({ supply: r.cap, w: r.cap * a });
    who.push(i);
  }
  const shares = allocate(D, entries);
  let subs = 0;
  for (let k = 0; k < who.length; k++) {
    const r = c.rivals[who[k]];
    r.sold = shares[k + 1];
    if (r.status === "bagli") subs += r.sold;
  }
  return { d: D, player: shares[0], subs };
}

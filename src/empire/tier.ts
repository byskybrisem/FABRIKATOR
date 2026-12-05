// Kademeler: ölçütler, şartlar, ratchet terfi ve şirket değeri. Saf (promote hariç, g.corp'u günceller).
// Ayrıntı: docs/EMPIRE.md bölüm 4. Not: workshop.ts ile döngüsel içe aktarma yalnız çağrı anında kullanılır.
import { sectors, type Sector } from "../industry.ts";
import { branchOwned } from "../production/engine.ts";
import { branchIds } from "../production/data.ts";
import { EARN_MULT, FAC, TIERS, vehicleIds, type TierReq } from "./data.ts";
import { employeesOf } from "./facility.ts";
import { macro } from "./macro.ts";
import { parcelValue } from "./land.ts";
import { quoteStake, rivalValue } from "./rivals.ts";
import { addRep, corpSeed, ledger, type G } from "./state.ts";

export type TierMetrics = TierReq;

const mean = (xs: number[]) => {
  if (!xs.length) return 0;
  let s = 0;
  for (const x of xs) s += x;
  return Math.trunc(s / xs.length);
};
/** Son 24 dönem kurumsal faaliyet kârı ortalaması (tesis geçmişlerinin toplamı). */
export function earningsAvg(g: G): number {
  let s = 0;
  for (const b of branchIds) {
    const f = g.corp.fac[b];
    if (f) s += mean(f.hist);
  }
  return s;
}

/** Şirket değeri: özkaynak + piyasa değeri farkları + kazanç çarpanı (yalnız kurumsal yapıdayken). */
export function companyValue(g: G): number {
  const c = g.corp;
  const m = macro(corpSeed(g), Math.max(1, c.pd));
  let v = ledger.equity(g);
  for (const p of c.parcels) if (p.own === "buy") v += parcelValue(p, c.pd, m) - p.paid;
  for (const r of c.rivals) {
    if (r.status === "bagli") v += rivalValue(r, m) - (r.paid + r.inj);
    else if (r.status === "bagimsiz" && r.own > 0) v += r.own * quoteStake(r, m).pps - r.paid;
  }
  if (c.on) v += EARN_MULT * Math.max(0, earningsAvg(g));
  return Math.max(0, Math.round(v));
}

export function tierMetrics(g: G): TierMetrics {
  const c = g.corp;
  let produced = g.sold + (g.net?.made ?? 0) + c.made;
  let employees = g.staff + (g.net?.lines.length ?? 0) * 8;
  for (const id of Object.keys(g.plants ?? {}) as Sector[]) {
    const p = g.plants[id];
    if (!p) continue;
    produced += p.cycles * sectors[id].batch;
    employees += sectors[id].crew * 6;
  }
  let techExp = 0;
  for (const b of branchIds) {
    const f = c.fac[b];
    if (!f) continue;
    employees += employeesOf(f, b);
    for (const k of Object.keys(f.lv) as (keyof typeof f.lv)[]) techExp += f.lv[k];
  }
  let subs = 0;
  for (const r of c.rivals) {
    if (r.status !== "bagli") continue;
    subs++;
    employees += (r.cap / FAC[r.branch].q) * 25;
  }
  for (const v of vehicleIds) employees += c.fleet[v] * 1.5;
  employees += c.hq * 150;
  let megas = 0;
  for (const k of Object.keys(c.mega) as (keyof typeof c.mega)[]) if ((c.mega[k]?.ph ?? 0) >= 5) megas++;
  employees += megas * 400;
  let tech = Math.floor(techExp / 10);
  for (const k of Object.keys(c.res) as (keyof typeof c.res)[]) tech += c.res[k] ?? 0;
  let factories = 0;
  for (const b of branchIds) if (branchOwned(g, b)) factories++;
  let share = 0;
  for (const b of branchIds) {
    const k = c.mkt[b];
    if (k && k.d > 0) share = Math.max(share, Math.floor((k.h * 10_000) / k.d));
  }
  return {
    value: companyValue(g),
    produced,
    profit: ledger.profit(g),
    employees: Math.floor(employees),
    factories,
    tech,
    rep: c.on ? c.rep : 300 + 2 * g.rep,
    share,
    subs,
    markets: c.markets.length,
    megas,
  };
}

const KEYS: (keyof TierReq)[] = ["value", "produced", "profit", "employees", "factories", "tech", "rep", "share", "subs", "markets", "megas"];
export function meets(g: G, tier: number, met: TierMetrics = tierMetrics(g)): boolean {
  const spec = TIERS[tier - 1];
  if (!spec) return false;
  for (const k of KEYS) if (met[k] < spec.req[k]) return false;
  return true;
}
/** Geçerli kademe: kurumsal yapıdaysa ratchet kademe; değilse canlı hesap (1 veya 2). */
export function currentTier(g: G): number {
  const c = g.corp;
  if (c.on) return c.tier;
  return meets(g, 2) ? 2 : 1;
}
/** Şartı karşılanan kademelere çıkar (düşmez). Her terfi itibar +25. Terfi sayısını döner. */
export function promote(g: G): number {
  const c = g.corp;
  if (!c.on) return 0;
  let n = 0;
  while (c.tier < 7) {
    const met = tierMetrics(g);
    if (!meets(g, c.tier + 1, met)) break;
    c.tier += 1;
    addRep(c, 25);
    n++;
  }
  return n;
}

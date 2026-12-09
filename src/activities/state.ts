import { engineProduction as P } from "../i18n/engineProduction.ts";
import type { Act } from "./types.ts";

const LIM_LIST = 40, LIM_ENTRIES = 12, LIM_HISTORY = 10;

export function emptyAct(): Act {
  return {
    v: 1,
    costs: 0,
    prizes: 0,
    market: { inspected: [], bought: [], auction: null, vouchers: 0 },
    fair: { entries: [] },
    audit: { day: 0, run: null, history: [] },
    boosts: { wearUntil: 0, energyUntil: 0, qualityUntil: 0 },
  };
}

const rec = (v: unknown): Record<string, any> =>
  typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, any>) : {};
const num = (v: unknown, d = 0) => (Number.isSafeInteger(v) && (v as number) >= 0 ? (v as number) : d);
const strs = (v: unknown, cap: number) =>
  (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []).slice(-cap);
const list = (v: unknown, cap: number) => (Array.isArray(v) ? v.filter((x) => typeof x === "object" && x !== null).slice(-cap) : []);

/** Savunmacı varsayılan birleştirme: eksik veya bozuk alanlar boş değerle doldurulur. */
export function upgradeAct(raw: unknown): Act {
  const e = emptyAct();
  const r = rec(raw);
  const m = rec(r.market), a = rec(r.audit), b = rec(r.boosts);
  return {
    v: 1,
    costs: num(r.costs),
    prizes: num(r.prizes),
    market: {
      inspected: strs(m.inspected, LIM_LIST),
      bought: strs(m.bought, LIM_LIST),
      auction: m.auction && typeof m.auction === "object" ? (structuredClone(m.auction) as Act["market"]["auction"]) : null,
      vouchers: num(m.vouchers),
    },
    fair: { entries: structuredClone(list(rec(r.fair).entries, LIM_ENTRIES)) as Act["fair"]["entries"] },
    audit: {
      day: num(a.day),
      run: a.run && typeof a.run === "object" ? (structuredClone(a.run) as Act["audit"]["run"]) : null,
      history: structuredClone(list(a.history, LIM_HISTORY)) as Act["audit"]["history"],
    },
    boosts: {
      wearUntil: num(b.wearUntil, e.boosts.wearUntil),
      energyUntil: num(b.energyUntil, e.boosts.energyUntil),
      qualityUntil: num(b.qualityUntil, e.boosts.qualityUntil),
    },
  };
}

export function validateAct(a: Act): void {
  const bad = (): never => {
    throw new Error(P.activities.state.inconsistent);
  };
  if (typeof a !== "object" || a === null || a.v !== 1) bad();
  const ok = (v: unknown) => Number.isSafeInteger(v) && (v as number) >= 0;
  if (!ok(a.costs) || !ok(a.prizes)) bad();
  const m = a.market, f = a.fair, au = a.audit, b = a.boosts;
  if (!m || !f || !au || !b) bad();
  if (!Array.isArray(m.inspected) || !Array.isArray(m.bought) || m.inspected.length > LIM_LIST || m.bought.length > LIM_LIST) bad();
  if (!ok(m.vouchers) || (m.auction !== null && (typeof m.auction !== "object" || !Array.isArray(m.auction.rivals)))) bad();
  if (!Array.isArray(f.entries) || f.entries.length > LIM_ENTRIES) bad();
  if (!ok(au.day) || !Array.isArray(au.history) || au.history.length > LIM_HISTORY) bad();
  if (au.run !== null && (typeof au.run !== "object" || !Array.isArray(au.run.revealed) || !Array.isArray(au.run.detailed))) bad();
  if (!ok(b.wearUntil) || !ok(b.energyUntil) || !ok(b.qualityUntil)) bad();
}

export function cloneAct(a: Act): Act {
  return structuredClone(a);
}

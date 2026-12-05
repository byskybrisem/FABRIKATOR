// Static economy tables for the network balance bots (read-only view of the real catalog).
// Nothing here changes game data: every number is derived from src/production/{data,catalog,engine}.ts.
import { items, machines, machineIds, recipeIds, branchIds } from "../../src/production/catalog.ts";
import { supplyQuote, qualityBps, MAX_TIER } from "../../src/production/engine.ts";
import { sectors } from "../../src/industry.ts";

export { items, machines, machineIds, recipeIds, branchIds, sectors };
export const recipes = recipeIds.map((id) => ({ ...items[id].recipe, id, it: items[id], branch: items[id].branch }));
export const recipeOf = Object.fromEntries(recipes.map((r) => [r.id, r]));
export const byMachine = Object.fromEntries(machineIds.map((m) => [m, recipes.filter((r) => r.machine === m)]));
export const machineBranch = (m) => machines[m].branch;
/** Highest recipe tier a machine needs (a line must reach it for every recipe to be unlocked). */
export const maxTierOf = Object.fromEntries(machineIds.map((m) => [m, Math.max(...byMachine[m].map((r) => r.tier))]));
export const minutes = (ms) => ms / 60000;

const REAL_DAY = 24 * 3600 * 1000;
export { REAL_DAY };

/** Unit cost of an input under a sourcing mode: "make" (own lines), "buy" (supplier) or "hybrid" (cheaper). */
export function makeCostModel({ mode, rawSupplier, partSupplier, rawQty }) {
  const memo = new Map();
  const rawUnit = (id) => {
    const q = supplyQuote(id, rawSupplier, rawQty);
    if (q.reason) {
      const b = supplyQuote(id, "bolge", rawQty);
      return b.reason ? Infinity : b.unit;
    }
    return q.unit;
  };
  const buyUnit = (id) => {
    const it = items[id];
    if (!it.buyable) return Infinity;
    if (it.kind === "raw") return rawUnit(id);
    const q = supplyQuote(id, partSupplier, 1);
    return q.reason ? Infinity : q.unit;
  };
  const makeUnit = (id) => {
    const r = recipeOf[id];
    if (!r) return Infinity;
    let c = r.energy + r.labor;
    for (const i of r.inputs) c += unit(i.item) * i.qty;
    return c / r.out;
  };
  function unit(id) {
    if (memo.has(id)) return memo.get(id);
    const it = items[id];
    let v;
    if (it.kind === "raw") v = buyUnit(id);
    else if (it.store === "plant" || it.store === "goods") v = Infinity;
    else if (it.store === "material") v = Math.min(buyUnit(id), mode === "buy" ? Infinity : makeUnit(id));
    else if (mode === "buy") v = buyUnit(id);
    else if (mode === "make") v = makeUnit(id);
    else v = Math.min(buyUnit(id), makeUnit(id));
    memo.set(id, v);
    return v;
  }
  const lotCost = (r) => r.inputs.reduce((s, i) => s + unit(i.item) * i.qty, 0) + r.energy + r.labor;
  const lotRevenue = (r) => {
    const it = r.it;
    const gross = Math.round((it.price * qualityBps(70)) / 10_000) * r.out;
    return gross - Math.round(gross * 0.05) - it.freight * r.out;
  };
  return {
    unit,
    lotCost,
    lotRevenue,
    margin: (r) => lotRevenue(r) - lotCost(r),
    perMinute: (r) => ((lotRevenue(r) - lotCost(r)) * 60_000) / r.time,
  };
}

/** Deterministic LCG, same constants as the legacy balance script. */
export function lcg(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export { MAX_TIER };

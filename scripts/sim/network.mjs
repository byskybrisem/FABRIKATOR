// Seed runner and aggregation for the production-network balance simulation.
// Runs in worker threads (seeds are independent); results are merged in seed order so the output
// does not depend on the worker count.
import { Player } from "./player.mjs";
import { strategies, strategyNames, progressStrategies } from "./strategies.mjs";
import { REAL_DAY, branchIds, recipes } from "./model.mjs";
import { CAPITAL } from "../../src/workshop.ts";
import { branchLines, experience, itemStatus } from "../../src/production/engine.ts";
import { recipeIds } from "../../src/production/catalog.ts";

export const NETWORK_FIRST_SEED = 10001;
export const NETWORK_SEEDS = 10000;
export const CHECKPOINT_DAYS = [1, 2, 3];
export const progressFirstSeed = 30001;

const CONTROL = { ...strategies.fast, name: "workshop", steps: [], noGrow: true };

/** Plays one network seed for 3 real days; returns one snapshot per checkpoint day. */
export function playSeed(seed, role) {
  const cfg = role === "workshop" ? CONTROL : strategies[role];
  const p = new Player(seed, cfg, { days: 3 });
  const rows = [];
  for (const d of CHECKPOINT_DAYS) {
    p.runTo(p.born + d * REAL_DAY);
    rows.push(p.snapshot());
    if (seed % 97 === 0) {
      // The cheap unlock count must equal the real itemStatus rule (not locked / noLine / tier).
      const real = recipeIds.filter((id) => !["locked", "noLine", "tier"].includes(itemStatus(p.g, id, p.t).status)).length;
      if (real !== rows[rows.length - 1].unlocked) throw new Error("unlock count mismatch " + real + " vs " + rows[rows.length - 1].unlocked);
    }
  }
  return { seed, role, rows, cmds: p.cmds, fail: p.fail, lastFail: p.lastFail };
}

export function runNetworkSeeds(first, last, stride, offset) {
  const out = [];
  for (let seed = first + offset; seed <= last; seed += stride) {
    out.push(playSeed(seed, strategyNames[(seed - NETWORK_FIRST_SEED) % strategyNames.length]));
  }
  return out;
}
export function runControlSeeds(count, stride, offset) {
  const out = [];
  for (let i = offset; i < count; i += stride) out.push(playSeed(NETWORK_FIRST_SEED + i, "workshop"));
  return out;
}

const mean = (xs) => xs.reduce((s, x) => s + x, 0) / Math.max(1, xs.length);
const median = (xs) => {
  const s = xs.slice().sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
};

/** Strategy x checkpoint table from the merged per-seed records. */
export function aggregate(records, names) {
  const table = {};
  for (const name of names) {
    const rows = records.filter((r) => r.role === name);
    table[name] = CHECKPOINT_DAYS.map((day, i) => {
      const snaps = rows.map((r) => r.rows[i]);
      const eq = snaps.map((s) => s.equity);
      const made = snaps.reduce((s, x) => s + x.made, 0);
      const scrap = snaps.reduce((s, x) => s + x.scrap, 0);
      return {
        day,
        players: snaps.length,
        averageEquity: Math.round(mean(eq)),
        medianEquity: median(eq),
        minEquity: Math.min(...eq),
        maxEquity: Math.max(...eq),
        gainPerActiveMinute: Math.round(mean(snaps.map((s) => Math.round((s.equity - CAPITAL) / Math.max(1, s.activeMs / 60000))))),
        activeMinutes: Math.round(mean(snaps.map((s) => s.activeMs / 60000)) * 10) / 10,
        averageArms: Math.round(mean(snaps.map((s) => s.arms)) * 100) / 100,
        averageLines: Math.round(mean(snaps.map((s) => s.lines)) * 100) / 100,
        averageRecipesUnlocked: Math.round(mean(snaps.map((s) => s.unlocked)) * 100) / 100,
        scrapRate: made + scrap ? Math.round((scrap / (made + scrap)) * 10000) / 10000 : 0,
        averageUnitsSold: Math.round(mean(snaps.map((s) => s.sold))),
        averageCash: Math.round(mean(snaps.map((s) => s.cash))),
        averageOrdersDelivered: Math.round(mean(snaps.map((s) => s.delivered)) * 100) / 100,
        averageRevenue: Object.fromEntries(["chair", "net", "plant", "order"].map((k) => [k, Math.round(mean(snaps.map((s) => s.revenue[k])))])),
      };
    });
  }
  return table;
}

/** Best vs second best strategy per checkpoint (average equity and average gain over the capital). */
export function dominance(table, names) {
  return CHECKPOINT_DAYS.map((day, i) => {
    const ranked = names.map((n) => ({ strategy: n, equity: table[n][i].averageEquity })).sort((a, b) => b.equity - a.equity);
    const [a, b] = ranked;
    return {
      day,
      best: a.strategy,
      second: b.strategy,
      ratioEquity: Math.round((a.equity / b.equity) * 10000) / 10000,
      ratioGain: Math.round(((a.equity - CAPITAL) / (b.equity - CAPITAL)) * 1000) / 1000,
      ranking: ranked.map((r) => r.strategy),
    };
  });
}

// ── progression (long horizon) ────────────────────────────────────────────────

export function playProgress(seed, role, days) {
  const cfg = progressStrategies[role];
  const p = new Player(seed, cfg, { days, stepMin: 45_000, stepSpan: 30_000 });
  const first = { allArms: null, everyBranchLine: null, allRecipes: null };
  const equityAt = {};
  const expAt = {};
  /** Her kolda ilk ağ hattının kurulduğu gün (ilerleme eğrisi). */
  const branchDay = {};
  const checkpoints = [30, 60, 90, 180];
  for (let d = 1; d <= days; d++) {
    p.runTo(p.born + d * REAL_DAY);
    const g = p.g;
    if (first.allArms === null && 1 + Object.keys(g.plants).length === branchIds.length) first.allArms = d;
    if (first.everyBranchLine === null && branchIds.every((b) => branchLines(g.net, b).length >= 1)) first.everyBranchLine = d;
    if (first.allRecipes === null && p.unlockedCount() === recipes.length) {
      // Confirm with the real itemStatus: no recipe may be locked, without a line or below its tier.
      const blocked = recipeIds.filter((id) => ["locked", "noLine", "tier"].includes(itemStatus(g, id, p.t).status));
      if (!blocked.length) first.allRecipes = d;
    }
    for (const b of branchIds) if (branchDay[b] === undefined && branchLines(g.net, b).length >= 1) branchDay[b] = d;
    if (d % 15 === 0) expAt[d] = experience(g.net);
    if (checkpoints.includes(d)) equityAt[d] = p.g && p.snapshot().equity;
  }
  const s = p.snapshot();
  return { seed, role, first, branchDay, experience: expAt, equity: equityAt, final: { lines: s.lines, arms: s.arms, unlocked: s.unlocked, sold: s.sold, cash: s.cash }, cmds: p.cmds, fail: p.fail };
}

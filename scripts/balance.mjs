// Each seed is a distinct returning player's schedule and trading policy.
// Part 1 (legacy, strategies/checkpoints unchanged): workshop-only bots, no network commands.
// Part 2 (`network` key): production-network strategies, exploit search. `--progress`: long-horizon run.
import assert from "node:assert/strict";
import os from "node:os";
import fs from "node:fs";
import { performance } from "node:perf_hooks";
import { Worker } from "node:worker_threads";
import { advance, assets, debt, due, equity, initial, validate, market, day, CAPITAL } from "../src/workshop.ts";
import { shareQuote } from "../src/exchange.ts";
import { strategyNames } from "./sim/strategies.mjs";
import { aggregate, dominance, NETWORK_FIRST_SEED, NETWORK_SEEDS, CHECKPOINT_DAYS, progressFirstSeed } from "./sim/network.mjs";
import { runExploits } from "./sim/exploits.mjs";
import { SESSION_MS } from "./sim/player.mjs";

const progressOnly = process.argv.includes("--progress");
const checkpoints = [5, 30, 60, 600, 6000];
const names = ["manufacturer", "saver", "investor", "borrower"];
const result = Object.fromEntries(names.map(name => [name, checkpoints.map(() => ({minCash: Infinity, maxCash: 0, equity: 0, players: 0}))]));
const started = performance.now();
let transitions = 0;
for (let seed = 1; seed <= (progressOnly ? 0 : 10000); seed++) {
  let state = seed;
  function random() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  }
  const born = seed * 997;
  let g = initial(born);
  const role = names[(seed - 1) % names.length];
  function run(cmd, at, arg) {
    g = advance(g, cmd, at, arg);
    transitions++;
  }
  function settle(at) {
    for(let cmd = due(g, at); cmd; cmd = due(g, at)) run(cmd, at);
  }
  run("assign",born); run("buy",born); run("start",born);
  let t = born;
  let check = 0;
  while (check < checkpoints.length) {
    const limit = born + checkpoints[check] * 60000;
    // Frequent early visits, then a few sessions per day.
    t = Math.min(limit, t + Math.ceil((0.2 + random()) * (check < 3 ? 3 : 220) * 60000));
    settle(t);
    const offer = market(g,t);
    const sell = Math.min(g.goods.chair.qty,offer.demand);
    if (sell) run("sell",t,sell);
    if (!g.job && g.workers && g.cash >= 450000 && g.goods.chair.qty < 20) {run("buy",t); run("start",t);}
    if (role === "saver" && g.cash > 2000000 && random() < 0.3) run("deposit",t,500000);
    if (role === "borrower" && g.rev < 10 && !g.loans.length) run("borrow",t,{loan:"isletme",qty:500000});
    if (role === "investor") {
      const prices = shareQuote("pine",day(g,t));
      if ((g.portfolio.pine?.shares ?? 0) >= 5 && random() < 0.35) run("shareSell",t,{symbol:"pine",qty:5,quote:prices.bid});
      else if(g.cash > 2000000 && (g.portfolio.pine?.shares ?? 0)<995) run("shareBuy",t,{symbol:"pine",qty:5,quote:prices.ask});
    }
    assert.equal(assets(g)-debt(g),equity(g));
    validate(g);
    if(t === limit) {
      assert.ok(g.sold >= 10 && g.cash >= 0);
      const row = result[role][check++];
      row.minCash=Math.min(row.minCash,g.cash);
      row.maxCash=Math.max(row.maxCash,g.cash);
      row.equity+=equity(g); row.players++;
    }
  }
}
for (const rows of Object.values(result)) for(const row of rows) {
  row.averageEquity = Math.round(row.equity/row.players);
  delete row.equity;
}

const legacyElapsed = Math.round((performance.now()-started)/100)/10;

function workers() {
  const forced = Number(process.env.BALANCE_WORKERS);
  return forced >= 1 ? Math.floor(forced) : Math.max(1, Math.min(8, os.availableParallelism?.() ?? os.cpus().length));
}
function fanOut(make, count) {
  return Promise.all(Array.from({length: count}, (_, offset) => new Promise((resolve, reject) => {
    const w = new Worker(new URL("./sim/worker.mjs", import.meta.url), {workerData: make(offset, count)});
    w.once("message", resolve);
    w.once("error", reject);
    w.once("exit", code => code && reject(new Error("worker exit " + code)));
  })));
}

async function network() {
  const t0 = performance.now();
  const count = workers();
  const parts = await fanOut((offset, stride) => ({kind: "network", first: NETWORK_FIRST_SEED, last: NETWORK_FIRST_SEED + NETWORK_SEEDS - 1,
    stride, offset, controlSeeds: NETWORK_SEEDS / strategyNames.length}), count);
  const records = parts.flatMap(p => p.network).sort((a, b) => a.seed - b.seed);
  const control = parts.flatMap(p => p.control).sort((a, b) => a.seed - b.seed);
  assert.equal(records.length, NETWORK_SEEDS);
  const table = aggregate(records, strategyNames);
  const failures = {};
  let cmds = 0;
  for (const r of records.concat(control)) {
    cmds += r.cmds;
    for (const [k, v] of Object.entries(r.fail)) failures[k] = (failures[k] ?? 0) + v;
  }
  const exploitStarted = performance.now();
  const exploits = runExploits();
  return {
    seeds: NETWORK_SEEDS,
    seedRange: [NETWORK_FIRST_SEED, NETWORK_FIRST_SEED + NETWORK_SEEDS - 1],
    strategyNames,
    perStrategyPlayers: NETWORK_SEEDS / strategyNames.length,
    checkpointsDays: CHECKPOINT_DAYS,
    unit: "kuruş",
    capital: CAPITAL,
    schedule: {sessionsPerDay: 2, sessionMinutes: SESSION_MS / 60000, decisionSeconds: [15, 30], note: "checkpoints at real day ends; both overnight gaps exceed the 8 h offline cap"},
    transitions: cmds,
    rejectedCommands: failures,
    invariants: "every decision: assets-debt===equity, validate(), cash>=0, no negative stock/qty (assert throws otherwise)",
    strategies: table,
    control: {name: "workshop (chairs only, no network commands)", table: aggregate(control, ["workshop"]).workshop},
    dominance: dominance(table, strategyNames),
    exploits,
    workers: count,
    elapsedSeconds: Math.round((performance.now() - t0) / 100) / 10,
    exploitSeconds: Math.round((performance.now() - exploitStarted) / 100) / 10,
  };
}

async function progress() {
  const t0 = performance.now();
  const count = Math.min(workers(), 8);
  const days = 180, seeds = 64;
  const parts = await fanOut((offset, stride) => ({kind: "progress", first: progressFirstSeed, count: seeds, stride, offset, days}), count);
  const rows = parts.flat().sort((a, b) => a.seed - b.seed);
  const stat = xs => {
    const done = xs.filter(x => x !== null && x !== undefined).sort((a, b) => a - b);
    return {reached: done.length, of: xs.length, min: done[0] ?? null, median: done[done.length >> 1] ?? null, max: done[done.length - 1] ?? null};
  };
  const summary = {};
  for (const group of ["all", "expansion", "integrated"]) {
    const set = rows.filter(r => group === "all" || r.role === group);
    summary[group] = {
      players: set.length,
      allBranchesOwnedDay: stat(set.map(r => r.first.allArms)),
      everyBranchHasLineDay: stat(set.map(r => r.first.everyBranchLine)),
      allRecipesUnlockedDay: stat(set.map(r => r.first.allRecipes)),
      equity: Object.fromEntries([30, 60, 90, 180].map(d => {
        const e = set.map(r => r.equity[d]).sort((a, b) => a - b);
        return [d, {average: Math.round(e.reduce((s, x) => s + x, 0) / e.length), min: e[0], median: e[e.length >> 1], max: e[e.length - 1]}];
      })),
      averageFinalLines: Math.round(set.reduce((s, r) => s + r.final.lines, 0) / set.length * 10) / 10,
    };
  }
  const out = {seeds, firstSeed: progressFirstSeed, days, unit: "kuruş", mix: "even seeds expansion, odd seeds integrated; both continue into a full build-out (every plant, every machine type, tiers)",
    schedule: {sessionsPerDay: 2, sessionMinutes: SESSION_MS / 60000, decisionSeconds: [45, 75]}, summary, perSeed: rows,
    workers: count, elapsedSeconds: Math.round((performance.now() - t0) / 100) / 10};
  fs.writeFileSync(new URL("../qa/progression.json", import.meta.url), JSON.stringify(out, null, 2) + "\n");
  console.log(JSON.stringify({file: "qa/progression.json", elapsedSeconds: out.elapsedSeconds, summary}, null, 2));
}

if (process.argv.includes("--progress")) await progress();
else {
  const net = await network();
  console.log(JSON.stringify({seeds:10000, checkpointsMinutes:checkpoints, transitions, unit:"kuruş", strategies:result,
    elapsedSeconds: legacyElapsed, maxRssKiB:process.resourceUsage().maxRSS, network: net},null,2));
}

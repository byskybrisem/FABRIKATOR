// A deterministic "regular player" bot that plays only through the real command API
// (advance/due). It never edits the save: every money, stock and queue change comes from a command.
import assert from "node:assert/strict";
import { advance, assets, debt, due, equity, initial, validate, market, day, available, offerGain, lotsOf, MAX_ORDERS, CAPITAL } from "../../src/workshop.ts";
import { milestones, milestoneIds } from "../../src/milestones.ts";
import { industryMarket, capacity, researchCost, shiftCost, sectors } from "../../src/industry.ts";
import {
  haveOf, planJob, itemStatus, upgradeQuote, netMarket, supplyQuote, depotUsed, depotCapacity, projectedWear, serviceCost,
  lineStats, tierCost, moduleCost, branchOwned, branchOpen, branchLines, linePrice, tierBlock, MODULES, MAX_LINES, MAX_LINES_PER_BRANCH, QUEUE_MAX,
  DEPOT_PRICE, DEPOT_CAPACITY, SUPPLIERS, MAX_DELIVERIES,
} from "../../src/production/engine.ts";
import { items, machines, recipes, recipeOf, byMachine, branchIds, makeCostModel, lcg, REAL_DAY, maxTierOf, machineIds } from "./model.mjs";
import { LEGACY_PLANT_ITEMS } from "../../src/production/data.ts";

export const SESSION_MS = 20 * 60000;
const HOUR = 3600 * 1000;

/** Two sessions a day: one in the morning window, one in the evening window (both gaps exceed the 8 h offline cap). */
export function makeSessions(born, days, rand) {
  const out = [];
  for (let d = 0; d < days; d++) {
    const a = born + d * REAL_DAY + (d === 0 ? 0 : Math.floor(rand() * 3 * HOUR));
    const b = born + d * REAL_DAY + 11.5 * HOUR + Math.floor(rand() * 3 * HOUR);
    out.push([a, a + SESSION_MS + Math.floor(rand() * 3 * 60000)], [b, b + SESSION_MS + Math.floor(rand() * 3 * 60000)]);
  }
  return out;
}

const REVENUE = { sell: "chair", netSell: "net", plantSell: "plant", deliver: "order" };
const NEEDS_FLOOR = 1_000_000;
const costModels = new Map();
const modelFor = (cfg) => {
  const key = cfg.mode + "|" + cfg.rawSupplier + "|" + cfg.partSupplier + "|" + cfg.rawQty;
  if (!costModels.has(key)) costModels.set(key, makeCostModel(cfg));
  return costModels.get(key);
};
/** Static, ranked candidate lists per machine for a strategy (computed once per process). */
export const candCache = new Map();
export function candidates(cfg, machine) {
  const key = cfg.name + "|" + machine;
  let list = candCache.get(key);
  if (list) return list;
  const model = modelFor(cfg);
  list = byMachine[machine]
    .map((r) => ({ r, margin: model.margin(r), perMin: model.perMinute(r) }))
    .filter((c) => Number.isFinite(c.margin) && c.margin > 0 && cfg.filter(c.r, c))
    .sort((a, b) => cfg.rank(b.r, b) - cfg.rank(a.r, a));
  list = list.map((c) => c.r);
  candCache.set(key, list);
  return list;
}
const plantItem = Object.fromEntries(Object.entries(LEGACY_PLANT_ITEMS).map(([id, v]) => [v.sector, id]));
const consumers = {};
for (const r of recipes) for (const i of r.inputs) (consumers[i.item] ??= []).push(r);

export class Player {
  constructor(seed, cfg, opts = {}) {
    this.seed = seed;
    this.cfg = cfg;
    this.rand = lcg(seed ^ 0x5bd1e995);
    this.born = seed * 997;
    this.stepMin = opts.stepMin ?? 15_000;
    this.stepSpan = opts.stepSpan ?? 15_000;
    this.g = initial(this.born);
    this.t = this.born;
    this.cmds = 0;
    this.revenue = { chair: 0, net: 0, plant: 0, order: 0 };
    this.fail = {};
    this.lastFail = "";
    this.activeMs = 0;
    this.sessions = makeSessions(this.born, opts.days ?? 3, this.rand);
    this.si = 0;
    this.stepIndex = 0;
    this.drain = new Set();
    this.upgradeWait = null;
    this.owned = new Map();
    this.sig = "";
    this.feas = new Map();
    this.needDepot = false;
    this.pull = {};
    this.pullVersion = 0;
    this.prio = [];
    this.wants = {};
    this.queued = {};
    this.depth = 2;
    this.closing = false;
    this.inChairPhase = true;
    this.steps = cfg.steps.slice();
    this.run("assign");
    this.run("buy");
    this.run("start");
  }

  // ── command plumbing ──────────────────────────────────────────────────────
  run(cmd, arg) {
    const bucket = REVENUE[cmd];
    const before = bucket ? this.g.income : 0;
    this.g = advance(this.g, cmd, this.t, arg);
    this.cmds++;
    if (bucket) this.revenue[bucket] += this.g.income - before;
  }
  tryRun(cmd, arg) {
    try {
      this.run(cmd, arg);
      return true;
    } catch (e) {
      this.fail[cmd] = (this.fail[cmd] ?? 0) + 1;
      this.lastFail = cmd + ": " + e.message;
      return false;
    }
  }
  settle(at = this.t) {
    const save = this.t;
    this.t = at;
    for (let cmd = due(this.g, at), k = 0; cmd && k < 50; cmd = due(this.g, at), k++) this.run(cmd);
    this.t = save;
  }

  // ── session loop ──────────────────────────────────────────────────────────
  runTo(limit) {
    while (this.si < this.sessions.length) {
      const [a, b] = this.sessions[this.si];
      if (a >= limit) break;
      if (this.t < a) this.t = a;
      const end = Math.min(b, limit);
      while (this.t < end) {
        this.closing = this.t + 40_000 >= b;
        this.decide();
        this.t += this.stepMin + Math.floor(this.rand() * this.stepSpan);
      }
      if (b <= limit) {
        this.activeMs += b - a;
        this.si++;
        if (this.si === 1) this.inChairPhase = false;
      } else break;
    }
    this.t = Math.max(this.t, limit);
    this.settle(limit);
    this.audit();
  }
  audit() {
    const g = this.g;
    assert.equal(assets(g) - debt(g), equity(g), "equity identity");
    validate(g);
    assert.ok(g.cash >= 0, "cash");
    for (const s of Object.values(g.net.stock)) assert.ok(s.qty >= 0 && s.reserved >= 0 && s.cost >= 0 && s.qp >= 0, "net stock");
    for (const s of Object.values(g.materials)) assert.ok(s.qty >= 0 && s.cost >= 0, "materials");
    for (const s of Object.values(g.goods)) assert.ok(s.qty >= 0 && s.reserved >= 0 && s.cost >= 0, "goods");
    for (const p of Object.values(g.plants)) assert.ok(p.qty >= 0 && p.cost >= 0, "plant");
  }

  // ── one decision ──────────────────────────────────────────────────────────
  decide() {
    this.settle();
    this.claim();
    this.chairs();
    if (!this.inChairPhase) {
      this.index();
      this.depth = this.closing ? QUEUE_MAX : 2;
      this.pull = {};
      this.wants = {};
      if (this.cfg.plants) this.plantOps();
      if (this.cfg.orders) this.orders();
      this.sell();
      this.invest();
      this.produce();
      this.restock();
    }
    this.audit();
  }

  claim() {
    const g = this.g;
    for (const id of milestoneIds) if (!g.claimed.includes(id) && milestones[id].progress(g) >= milestones[id].goal) this.tryRun("reward", { id });
  }
  chairs() {
    const g = this.g;
    const m = market(g, this.t);
    const q = Math.min(g.goods.chair.qty - g.goods.chair.reserved, m.demand);
    if (q > 0) this.run("sell", q);
    if (!this.g.job && this.g.workers && this.g.goods.chair.qty < 20) {
      if (lotsOf(this.g) < 1) {
        if (this.g.cash < 450000 + (this.inChairPhase ? 0 : this.reserve())) return;
        this.run("buy");
      }
      if (this.g.cash >= 20000 + NEEDS_FLOOR) this.run("start");
    }
  }

  // ── bookkeeping per decision ──────────────────────────────────────────────
  index() {
    const g = this.g;
    const owned = new Map();
    let sig = "";
    for (const l of g.net.lines) {
      if ((owned.get(l.machine) ?? 0) < l.tier) owned.set(l.machine, l.tier);
      sig += l.machine + l.tier + ",";
    }
    sig += Object.keys(g.plants).join("");
    this.owned = owned;
    if (sig !== this.sig) {
      this.sig = sig;
      this.feas = new Map();
    }
    const queued = {};
    for (const l of g.net.lines) for (const j of l.jobs) queued[j.item] = (queued[j.item] ?? 0) + items[j.item].recipe.out * j.lots;
    this.queued = queued;
  }
  reserve() {
    return 2_000_000 + 300_000 * this.g.net.lines.length;
  }
  /** Can the strategy get every input of r (supplier or own lines) given the lines it owns now? */
  feasible(r) {
    const hit = this.feas.get(r.id);
    if (hit !== undefined) return hit;
    this.feas.set(r.id, false); // recursion guard (the catalog is acyclic)
    let ok = true;
    for (const i of r.inputs) {
      if (!this.inputOk(i.item)) {
        ok = false;
        break;
      }
    }
    this.feas.set(r.id, ok);
    return ok;
  }
  inputOk(id) {
    const it = items[id];
    if (it.kind === "raw") return true;
    if (!it.recipe) return it.store === "plant" && !!this.cfg.plants && !!this.g.plants[it.branch];
    return this.canBuy(id) || this.canMake(id);
  }
  canBuy(id) {
    const it = items[id];
    if (!it.buyable) return false;
    if (it.kind === "raw") return true;
    if (this.cfg.mode === "make" && it.store !== "material") return false;
    return true;
  }
  canMake(id) {
    if (this.cfg.mode === "buy") return false;
    const r = recipeOf[id];
    if (!r || (this.owned.get(r.machine) ?? 0) < r.tier) return false;
    return this.feasible(r);
  }
  target(r) {
    return Math.ceil(this.cfg.cover * r.it.demand);
  }

  // ── selling ───────────────────────────────────────────────────────────────
  keepOf(id) {
    let keep = 0;
    for (const r of consumers[id] ?? []) {
      if ((this.owned.get(r.machine) ?? 0) < r.tier) continue;
      const need = r.inputs.find((i) => i.item === id).qty * 4;
      if (need > keep && this.cfg.consumes(r)) keep = need;
    }
    for (const o of this.g.orders) if (o.product === id) keep += o.qty - o.reserved;
    return keep;
  }
  sell() {
    const g = this.g;
    const d = day(g, this.t);
    const ids = Object.keys(g.net.stock);
    for (const id of ["board", "kit"]) if (g.materials[id].qty > 0) ids.push(id);
    for (const id of ids) {
      const it = items[id];
      if (!it.sellable) continue;
      const have = haveOf(g, id);
      if (have <= 0) continue;
      const m = netMarket(g, id, d);
      let sellable = have - this.keepOf(id);
      if (this.cfg.hold && m.trend < 4 && sellable < 3 * it.demand) continue;
      const q = Math.min(sellable, m.demand);
      if (q < 1) continue;
      if (q < Math.min(sellable, it.demand) && q < 4) continue;
      this.tryRun("netSell", { item: id, qty: q });
    }
  }

  // ── plants (legacy sector factories) ──────────────────────────────────────
  plantOps() {
    const g = this.g;
    const d = day(g, this.t);
    for (const sector of Object.keys(g.plants)) {
      let p = this.g.plants[sector];
      const spec = sectors[sector];
      if (p.qty > 0) {
        const m = industryMarket(sector, p, d);
        const q = Math.min(p.qty - this.keepOf(plantItem[sector]), m.demand);
        if (q >= 1 && (q >= spec.batch || q === p.qty)) this.tryRun("plantSell", { sector, qty: q });
        p = this.g.plants[sector];
      }
      if (p.queue) continue;
      if (p.wear >= 6 && this.g.cash >= p.wear * spec.energy + NEEDS_FLOOR) {
        this.tryRun("plantService", { sector });
        p = this.g.plants[sector];
      }
      if (p.technology < 3 && this.g.cash >= researchCost(sector, p) + this.reserve()) {
        this.tryRun("plantResearch", { sector });
        p = this.g.plants[sector];
      }
      const lots = p.technology;
      if (p.wear + lots > 10 || p.qty + lots * spec.batch > capacity(sector, p)) continue;
      if (this.g.cash >= lots * shiftCost(sector) + NEEDS_FLOOR) this.tryRun("plantStart", { sector, qty: lots });
    }
  }

  // ── customer orders ───────────────────────────────────────────────────────
  orders() {
    const g = this.g;
    const d = day(g, this.t);
    this.prio = [];
    for (const o of g.orders) {
      const r = recipeOf[o.product];
      if (!r) continue;
      const miss = o.qty - o.reserved - available(g, o.product);
      if (miss > 0 && (this.owned.get(r.machine) ?? 0) >= r.tier) {
        this.pull[o.product] = Math.max(this.pull[o.product] ?? 0, miss);
        this.prio.push(r);
      }
    }
    for (const o of g.orders.slice()) {
      const avail = available(this.g, o.product);
      const left = o.qty - o.reserved;
      if (left > 0 && avail > 0 && avail < left) this.tryRun("reserve", { id: o.id });
      else if (left > 0 && avail >= left) this.tryRun("deliver", { id: o.id });
      else if (left === 0) this.tryRun("deliver", { id: o.id });
    }
    for (const o of this.g.offers.slice()) {
      if (this.g.orders.length >= MAX_ORDERS) break;
      if (o.dueDay - d < 1 && !(available(this.g, o.product) >= o.qty)) continue;
      if (offerGain(this.g, o) <= 0) continue;
      const have = available(this.g, o.product);
      let ok = have >= o.qty;
      if (!ok) {
        const r = recipeOf[o.product];
        if (r && (this.owned.get(r.machine) ?? 0) >= r.tier && this.feasible(r) && Math.ceil((o.qty - have) / r.out) <= 6) ok = true;
      }
      if (ok) this.tryRun("accept", { id: o.id });
    }
  }

  // ── investment ────────────────────────────────────────────────────────────
  invest() {
    const g = this.g;
    const n = g.net;
    if (this.needDepot && n.depot + 1 < DEPOT_CAPACITY.length && g.cash >= DEPOT_PRICE[n.depot + 1] + this.reserve()) {
      this.needDepot = false;
      this.tryRun("depotUpgrade");
    }
    // A step that needs an idle line keeps the line drained until it can be upgraded.
    if (this.upgradeWait) {
      const w = this.upgradeWait;
      const l = n.lines.find((x) => x.id === w.line);
      if (!l) this.upgradeWait = null;
      else if (!l.jobs.length) {
        this.drain.delete(l.id);
        this.upgradeWait = null;
        // A failed upgrade (cash moved meanwhile) keeps the step so it is retried.
        if (this.tryRun("lineUpgrade", { line: l.id, module: w.module }) && w.fromStep) this.stepIndex++;
      }
      return;
    }
    const s = this.steps[this.stepIndex];
    if (s) return this.doStep(s);
    if (this.cfg.complete && !this.completionBuilt) {
      this.completionBuilt = true;
      this.steps.push(...completionSteps());
      return;
    }
    this.grow();
  }
  doStep(s) {
    const g = this.g;
    const n = g.net;
    const res = this.reserve();
    if (s.k === "line") {
      const m = machines[s.m];
      if (s.once && n.lines.some((l) => l.machine === s.m)) {
        this.stepIndex++;
        return;
      }
      if (!branchOpen(g, m.branch)) {
        // Fabrika var ama deneyim yetmiyor: adım sona ertelenir, bot donmaz (deneyim üretimle gelir).
        if (branchOwned(g, m.branch)) {
          this.steps.push(s);
          this.stepIndex++;
        }
        return;
      }
      if (branchLines(n, m.branch).length >= MAX_LINES_PER_BRANCH || n.lines.length >= MAX_LINES) {
        this.stepIndex++;
        return;
      }
      if (g.cash >= linePrice(n, s.m) + res && this.tryRun("lineBuy", { machine: s.m })) this.stepIndex++;
    } else if (s.k === "plant") {
      if (g.plants[s.s]) {
        this.stepIndex++;
        return;
      }
      const spec = sectors[s.s];
      if (g.sold >= spec.unlockSales && g.cash >= spec.purchase + res && this.tryRun("plantBuy", { sector: s.s })) this.stepIndex++;
    } else if (s.k === "depot") {
      if (n.depot + 1 >= DEPOT_CAPACITY.length) this.stepIndex++;
      else if (g.cash >= DEPOT_PRICE[n.depot + 1] + res && this.tryRun("depotUpgrade")) this.stepIndex++;
    } else if (s.k === "tier" || s.k === "mod") {
      const pool = n.lines.filter((l) => l.machine === s.m);
      if (!pool.length) {
        // Hat henüz kurulmadı (kol deneyimi bekliyor): adım sona ertelenir.
        this.steps.push(s);
        this.stepIndex++;
        return;
      }
      const mod = s.k === "tier" ? "tier" : s.mod;
      const pick = pool.slice().sort((a, b) => (s.k === "tier" ? a.tier - b.tier : a.mods[mod] - b.mods[mod]))[0];
      const level = s.k === "tier" ? pick.tier : pick.mods[mod];
      if (level >= (s.k === "tier" ? 3 : 3) || (s.to && level >= s.to)) {
        this.stepIndex++;
        return;
      }
      // Hat deneyimi yetmiyorsa adım sona ertelenir; sıradaki adımlar beklemez.
      if (s.k === "tier" && tierBlock(pick)) {
        this.steps.push(s);
        this.stepIndex++;
        return;
      }
      const cost = s.k === "tier" ? tierCost(pick) : moduleCost(pick, mod);
      if (g.cash >= cost + res) {
        this.drain.add(pick.id);
        this.upgradeWait = { line: pick.id, module: mod, fromStep: true };
      }
    }
  }
  /** Spare capital: extra lines, upgrades (machine strategy) and depot space. */
  grow() {
    const g = this.g;
    const n = g.net;
    const res = this.reserve();
    if (this.cfg.upgrades && this.growUpgrade()) return;
    if (this.cfg.noGrow) return;
    if (g.cash < res + 2_500_000) return;
    // Cheapest next line in an owned branch that has a profitable recipe, fewest copies first.
    const counts = {};
    for (const l of n.lines) counts[l.machine] = (counts[l.machine] ?? 0) + 1;
    let best = null;
    for (const m of machineIds) {
      if (!branchOpen(g, machines[m].branch) || !this.cfg.machineOK(m)) continue;
      if ((counts[m] ?? 0) >= (this.cfg.maxCopies ?? 2) || branchLines(n, machines[m].branch).length >= MAX_LINES_PER_BRANCH) continue;
      const list = candidates(this.cfg, m);
      let pm = 0;
      for (const r of list) if (r.tier <= (this.owned.get(m) ?? 1) && this.feasible(r)) pm = Math.max(pm, modelFor(this.cfg).perMinute(r));
      if (!pm) continue;
      const score = pm / linePrice(n, m) / (1 + (counts[m] ?? 0));
      if (!best || score > best.score) best = { m, score };
    }
    if (best && n.lines.length < MAX_LINES && g.cash >= linePrice(n, best.m) * 1.2 + res) this.tryRun("lineBuy", { machine: best.m });
  }
  growUpgrade() {
    const g = this.g;
    const n = g.net;
    const d = day(g, this.t);
    const res = this.reserve();
    if (!n.lines.length || g.cash < res + 300_000) return false;
    if ((this.decisions = (this.decisions ?? 0) + 1) % 3 !== 0) return false;
    let best = null;
    for (const l of n.lines) {
      for (const mod of [...MODULES, "tier"]) {
        if (mod === "tier" && tierBlock(l)) continue;
        const cost = mod === "tier" ? tierCost(l) : moduleCost(l, mod);
        if (cost <= 0 || g.cash < cost + res) continue;
        const q = upgradeQuote(g, l.id, mod, d);
        if (!q || q.payback <= 0) continue;
        if (!best || q.payback < best.payback) best = { line: l.id, mod, payback: q.payback };
      }
    }
    // Machines pay back within a few real days: only accept upgrades under 3 days of continuous use.
    if (!best || best.payback > 3 * 24 * 60) return false;
    this.drain.add(best.line);
    this.upgradeWait = { line: best.line, module: best.mod, fromStep: false };
    return true;
  }

  // ── production ────────────────────────────────────────────────────────────
  produce() {
    for (let pass = 0; pass < 3; pass++) {
      const before = this.pullVersion;
      for (const l of this.g.net.lines) this.fill(l);
      if (this.pullVersion === before) break;
    }
  }
  fill(l) {
    const g = this.g;
    if (this.drain.has(l.id)) return;
    if (l.jobs.length >= this.depth) return;
    if (!l.jobs.length && l.wear >= 500) {
      if (g.cash >= serviceCost(l) + NEEDS_FLOOR) this.tryRun("lineService", { line: l.id });
    }
    if (projectedWear(l) >= 800) return;
    const maxLots = lineStats(l).maxLots;
    for (let guard = 0; guard < 3 && l.jobs.length < this.depth; guard++) {
      const line = this.g.net.lines.find((x) => x.id === l.id);
      if (!line) return;
      const pick = this.pick(line, maxLots);
      if (!pick) return;
      const { r, lots } = pick;
      const plan = planJob(this.g, line.id, r.id, lots, this.t);
      if (!plan.ok) {
        if (plan.reason.includes("Depo")) this.needDepot = true;
        return;
      }
      if (!this.tryRun("lineQueue", { line: line.id, item: r.id, qty: lots })) return;
      this.queued[r.id] = (this.queued[r.id] ?? 0) + r.out * lots;
      l = this.g.net.lines.find((x) => x.id === l.id);
      if (!l) return;
    }
  }
  pick(l, maxLots) {
    const g = this.g;
    let list = candidates(this.cfg, l.machine);
    const first = [];
    for (const r of this.prio) if (r.machine === l.machine) first.push(r);
    for (const id in this.pull) {
      const r = recipeOf[id];
      if (r && r.machine === l.machine && !first.includes(r)) first.push(r);
    }
    if (first.length) list = first.concat(list);
    for (const r of list) {
      if (r.tier > l.tier || !this.feasible(r)) continue;
      const id = r.id;
      const queued = this.queued[id] ?? 0;
      const want = Math.max(this.target(r) - haveOf(g, id) - queued, (this.pull[id] ?? 0) - queued);
      if (want <= 0) continue;
      let lots = Math.min(maxLots, Math.ceil(want / r.out));
      let can = lots;
      for (const i of r.inputs) can = Math.min(can, Math.floor(haveOf(g, i.item) / i.qty));
      if (can < lots) this.need(r, lots);
      if (can < 1) continue;
      return { r, lots: can };
    }
    return null;
  }
  /** Register missing inputs: parts made in-house become pulls on upstream lines, the rest are bought. */
  need(r, lots) {
    for (const i of r.inputs) {
      const miss = i.qty * lots - haveOf(this.g, i.item);
      if (miss <= 0) continue;
      const it = items[i.item];
      if (it.recipe && this.canMake(i.item)) {
        if ((this.pull[i.item] ?? 0) < miss) {
          this.pull[i.item] = miss;
          this.pullVersion++;
        }
      } else if (this.canBuy(i.item)) {
        this.wants[i.item] = Math.max(this.wants[i.item] ?? 0, miss);
      }
    }
  }
  restock() {
    const g = this.g;
    const n = g.net;
    let used = depotUsed(n);
    const cap = depotCapacity(n);
    let inflight = n.deliveries.length;
    for (const id of Object.keys(this.wants)) {
      if (inflight >= MAX_DELIVERIES) break;
      const it = items[id];
      const miss = this.wants[id];
      let pending = 0;
      for (const d of this.g.net.deliveries) if (d.item === id) pending += d.qty;
      if (pending >= miss) continue;
      const sup = this.cfg.supplierFor(it, miss);
      let qty = Math.ceil(miss * (it.kind === "raw" ? this.cfg.coverBuy * (this.closing ? 2 : 1) : 1)) - pending;
      qty = Math.max(qty, SUPPLIERS[sup].min, it.kind === "raw" ? (this.cfg.minBuy ?? 0) : 0);
      qty = Math.min(qty, 5000);
      let q = supplyQuote(id, sup, qty);
      if (q.reason) continue;
      const budget = Math.min(this.g.cash - NEEDS_FLOOR, Math.floor(this.g.cash * this.cfg.spendFrac));
      if (q.total > budget) {
        qty = Math.floor(budget / Math.max(1, q.unit));
        if (qty < SUPPLIERS[sup].min) continue;
        q = supplyQuote(id, sup, qty);
        if (q.reason || q.total > budget) continue;
      }
      const vol = it.store === "net" ? it.vol : 0;
      if (vol && used + vol * qty > cap) {
        qty = Math.floor((cap - used) / vol);
        this.needDepot = true;
        if (qty < SUPPLIERS[sup].min) continue;
      }
      if (this.tryRun("supply", { item: id, supplier: sup, qty })) {
        inflight++;
        used += vol * qty;
      }
    }
  }

  // ── measurement ───────────────────────────────────────────────────────────
  /** Recipes whose machine branch is owned and which have a line at the needed tier (itemStatus not locked/noLine/tier). */
  unlockedCount() {
    const g = this.g;
    const owned = new Map();
    for (const l of g.net.lines) owned.set(l.machine, Math.max(owned.get(l.machine) ?? 0, l.tier));
    let c = 0;
    for (const r of recipes) if (branchOwned(g, machines[r.machine].branch) && (owned.get(r.machine) ?? 0) >= r.tier) c++;
    return c;
  }
  snapshot() {
    const g = this.g;
    return {
      equity: equity(g),
      cash: g.cash,
      arms: 1 + Object.keys(g.plants).length,
      lines: g.net.lines.length,
      unlocked: this.unlockedCount(),
      made: g.net.made,
      scrap: g.net.scrap,
      sold: g.sold,
      activeMs: this.activeMs,
      cmds: this.cmds,
      delivered: g.delivered,
      revenue: { ...this.revenue },
    };
  }
}

/** Remaining purchases for a full build-out: every branch plant, every machine type once, then tiers. */
export function completionSteps() {
  const out = [];
  const order = ["furniture", "textile", "plastics", "food", "metal", "building", "electronics", "automotive"];
  for (const b of order) {
    if (b !== "furniture") out.push({ k: "plant", s: b });
    for (const m of machineIds.filter((x) => machines[x].branch === b).sort((a, c) => machines[a].price - machines[c].price)) out.push({ k: "line", m, once: true });
  }
  for (const m of machineIds.slice().sort((a, c) => machines[a].price - machines[c].price))
    for (let t = 2; t <= maxTierOf[m]; t++) out.push({ k: "tier", m, to: t });
  return out;
}

export { itemStatus, branchIds, CAPITAL };

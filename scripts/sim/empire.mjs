// Corporate-layer balance bot. A `Player` (production network, real commands) plays the base economy; after its
// decisions in every session a corporate decision layer runs. The bot only uses the public command API
// (advance/due through Player.run) and the engine's own *Block / commandBlock / investmentOptions / quote helpers.
// It never edits the save. Everything is deterministic from (seed, strategy, horizon).
import assert from "node:assert/strict";
import { Player } from "./player.mjs";
import { progressStrategies } from "./strategies.mjs";
import { REAL_DAY, lcg } from "./model.mjs";
import { advance, assets, debt, due, equity, validate, upgradeGame, creditLimit, loanQuote } from "../../src/workshop.ts";
import * as E from "../../src/empire/index.ts";
import { branchIds } from "../../src/production/data.ts";

const HOUR = 3_600_000;
/** Player decision spacing (ms) inside a session; sparser than the progression sim to keep 10 000 runs affordable. */
const STEP_MIN = 90_000;
const STEP_SPAN = 60_000;
const mean = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);
const sum = (xs) => xs.reduce((s, x) => s + x, 0);

// ── strategy definitions ──────────────────────────────────────────────────────
// Every field is a bot setting (what the player wants), never a game constant.
const S = (o) => ({
  branchMode: "free", // free: best payback anywhere | single: deepen one branch | balanced: spread levels
  maxPayback: 700, // periods; capped by the remaining horizon
  expand: 1,
  fleet: 0, // 0 never, 1 when it pays back, 2 early and aggressive
  hub: 0, // distribution centres
  energy: 0, // 0 only efficiency, 1 when it pays back, 2 early solar/wind/storage/plant
  borrow: 0, // 0 none, 1 modest, 2 max
  stake: 0,
  takeover: 0, // 0 never, 1 when it pays back, 2 asap
  holding: 0,
  merge: 0,
  sweep: 0,
  restruct: 0,
  mega: 0, // 0 never (unless a tier gap needs it), 1 sink for idle cash
  prestige: 0,
  intl: 0,
  markets: 1, // 0 never, 1 when it pays back, 2 aggressively
  certs: 1,
  research: 1,
  contracts: 0.5, // fraction of the contract limit it fills
  counter: 0,
  tender: 0,
  coverPeriods: 48, // fixed-cost periods kept as a cash buffer
  grant: null, // { id, everyDays }
  premium: false,
  sink: 0, // 1: with idle cash buys any remaining applicable investment (cheapest first)
  free: false, // claims the free daily rewards
  ...o,
});
export const EMPIRE_STRATEGIES = {
  ucretsiz: S({ free: true }),
  duzenli: S({ branchMode: "free", certs: 0, research: 0, markets: 0, contracts: 0, coverPeriods: 24, fleet: 0 }),
  "tek-sektor": S({ branchMode: "single", contracts: 0.7, research: 1 }),
  "cok-sektor": S({ branchMode: "balanced", contracts: 0.7 }),
  lojistik: S({ fleet: 2, hub: 1, contracts: 0.8 }),
  enerji: S({ energy: 2, research: 2 }),
  borclu: S({ borrow: 2, maxPayback: 1000, coverPeriods: 12 }),
  "satin-alan": S({ stake: 1, takeover: 2, sweep: 1, holding: 1, maxPayback: 500 }),
  holding: S({ sink: 1, takeover: 2, holding: 1, merge: 1, sweep: 1, restruct: 1, stake: 1, mega: 1, markets: 2, prestige: 1 }),
  "yuksek-sermaye": S({
    sink: 1, mega: 1, prestige: 1, intl: 1, markets: 2, takeover: 2, holding: 1, merge: 1, sweep: 1, energy: 2, fleet: 1, hub: 1, research: 2, certs: 2,
    maxPayback: 4000, contracts: 0.8, premium: true, grant: { id: "iap:cash_10000k", everyDays: 1 }, coverPeriods: 96,
  }),
};
export const EMPIRE_NAMES = Object.keys(EMPIRE_STRATEGIES);

// ── invariants ────────────────────────────────────────────────────────────────
/** Walks the corporate tree: every number must be a safe integer (qty, money alike) within MONEY_MAX. */
function badNumber(v, path = "corp") {
  if (typeof v === "number") return Number.isSafeInteger(v) && Math.abs(v) <= E.MONEY_MAX ? "" : path + "=" + v;
  if (Array.isArray(v)) {
    for (let i = 0; i < v.length; i++) {
      const r = badNumber(v[i], path + "[" + i + "]");
      if (r) return r;
    }
  } else if (v && typeof v === "object") {
    for (const k of Object.keys(v)) {
      const r = badNumber(v[k], path + "." + k);
      if (r) return r;
    }
  }
  return "";
}
/** Throws on any broken invariant (advance already ran validate()). */
export function checkGame(g) {
  assert.equal(assets(g) - debt(g), equity(g), "assets-debt!=equity");
  assert.ok(g.cash >= 0 && g.bank >= 0, "negative cash");
  const bad = badNumber(g.corp);
  assert.ok(!bad, "unsafe number " + bad);
  for (const b of branchIds) {
    const f = g.corp.fac[b];
    if (!f) continue;
    assert.ok(f.stock >= 0 && f.cost >= 0 && f.book >= 0, "negative facility stock " + b);
    assert.ok((f.stock === 0) === (f.cost === 0), "stock/cost mismatch " + b);
  }
  for (const r of g.corp.rivals) assert.ok(r.cash >= 0 && r.debt >= 0 && r.cap >= 0, "rival negative " + r.id);
  for (const k of ["cash", "bank", "income", "interest"]) if (typeof g[k] === "number") assert.ok(Number.isSafeInteger(g[k]) && g[k] <= E.MONEY_MAX, "money " + k);
}

const CORP_CMDS = new Set(E.CORP_COMMANDS);
const liquid = (g) => g.cash + g.bank;

// ── the bot ───────────────────────────────────────────────────────────────────
export class EmpireBot extends Player {
  constructor(seed, stratName, days) {
    const strat = EMPIRE_STRATEGIES[stratName];
    // Base production plan alternates in blocks of 10 seeds so it is independent of the strategy (strategy = seed offset mod 10).
    const base = progressStrategies[Math.floor(seed / 10) % 2 === 0 ? "expansion" : "integrated"];
    super(seed, base, { days, stepMin: STEP_MIN, stepSpan: STEP_SPAN });
    this.strat = strat;
    this.stratName = stratName;
    this.days = days;
    this.endT = this.born + days * REAL_DAY;
    this.brand = lcg(seed * 7919 + 13);
    this.stat = {
      spend: { yatirim: 0, operasyon: 0, stratejik: 0, prestij: 0 },
      acts: {},
      reject: {},
      blockedSkips: 0,
      quoted: [],
      contracts: { accepted: 0, counterOk: 0, counterLost: 0, tenderWon: 0, tenderLost: 0 },
      loans: 0,
      rescues: 0,
      restructures: 0,
      foundDay: null,
      grants: 0,
      drops: [],
    };
    this.corpSession = -1;
    this.closeSession = -1;
    this.grantSession = -1;
    this.lastGrantDay = -1;
    this.eqPrev = null;
    this.focus = null;
    this.timeline = [];
    this.crisis = { episodes: 0, open: null, recovered: 0, lost: 0 };
    this.tierDay = {};
    this.exhaustDay = null;
    this.tight = 0;
    this.samples = 0;
    this.corpDays = 0;
  }

  // Commands: invariants are re-checked after every corporate command.
  run(cmd, arg) {
    super.run(cmd, arg);
    if (this.stat && (CORP_CMDS.has(cmd) || cmd === "grant" || cmd === "borrow" || cmd === "repay")) checkGame(this.g);
  }
  /** Runs a corporate command only if the engine's own block function allows it; counts rejections. */
  act(cmd, arg, key = cmd) {
    const why = E.commandBlock(this.g, cmd, arg);
    if (why) {
      this.stat.blockedSkips++;
      return false;
    }
    try {
      this.run(cmd, arg);
      this.stat.acts[key] = (this.stat.acts[key] ?? 0) + 1;
      return true;
    } catch (e) {
      const k = cmd + ": " + String(e.message).slice(0, 60);
      this.stat.reject[k] = (this.stat.reject[k] ?? 0) + 1;
      return false;
    }
  }

  // ── session hooks ───────────────────────────────────────────────────────────
  decide() {
    const cur = this.sessions[this.si];
    if (cur && this.grantSession !== this.si) {
      this.grantSession = this.si;
      this.sessionStart(cur);
    }
    super.decide();
    if (!cur) return;
    if (this.corpSession !== this.si && this.t >= cur[0] + 240_000) {
      this.corpSession = this.si;
      this.round();
    }
    // The last decision of a session lies within STEP_MIN + STEP_SPAN of its end, so this window always catches one.
    if (this.t + STEP_MIN + STEP_SPAN >= cur[1]) {
      if (this.closeSession !== this.si) {
        this.closeSession = this.si;
        this.round();
      }
      this.eqPrev = equity(this.g);
      this.plPrev = { ...this.g.corp.pl };
    }
  }
  sessionStart() {
    const s = this.strat;
    this.settle();
    if (this.eqPrev !== null && this.g.corp.on) {
      const eq = equity(this.g);
      const drop = (this.eqPrev - eq) / Math.max(1, this.eqPrev);
      this.stat.drops.push(drop);
      if (drop > 0.08 && this.dbg) {
        const pl = this.g.corp.pl;
        const diff = Object.fromEntries(Object.keys(pl).map((k) => [k, pl[k] - (this.plPrev?.[k] ?? 0)]).filter(([, v]) => v !== 0));
        this.dbg.push({ day: Math.floor((this.t - this.born) / REAL_DAY), drop, eqPrev: this.eqPrev, eq, diff });
      }
    }
    const day = Math.floor((this.t - this.born) / REAL_DAY);
    if (day !== this.lastGrantDay) {
      this.lastGrantDay = day;
      if (day === 0 && s.premium) this.tryRun("grant", { id: "iap:premium_empire" });
      if (s.grant && day % s.grant.everyDays === 0 && this.tryRun("grant", { id: s.grant.id })) this.stat.grants++;
      if (s.free) {
        this.tryRun("grant", { id: "login" });
        this.tryRun("grant", { id: "free" });
      }
    }
  }

  // ── context for scoring ─────────────────────────────────────────────────────
  context() {
    const g = this.g;
    const c = g.corp;
    const m = E.macro(E.corpSeed(g), Math.max(1, c.pd));
    let rev = 0;
    let profit24 = 0;
    const revOf = {};
    for (const b of branchIds) {
      const f = c.fac[b];
      if (!f) continue;
      revOf[b] = f.last.rev;
      rev += f.last.rev;
      profit24 += sum(f.hist);
    }
    const cs = E.crisisStatus(g);
    const remaining = Math.max(0, (this.endT - this.t) / HOUR);
    const gaps = E.tierGaps(g, Math.min(7, c.tier + 1)).map((x) => x.key);
    const x = { g, c, m, rev, revOf, profit24, cs, remaining, gaps, el: E.energyReport(g), lr: E.logisticsReport(g), idle: 1, reserve: 0 };
    x.reserve = this.reserveCash(x);
    x.idle = liquid(g) > 12 * Math.max(1, x.reserve) ? 4 : 1;
    return x;
  }
  reserveCash(x) {
    const { c, m, cs } = x;
    let working = 0;
    for (const b of branchIds) {
      const f = c.fac[b];
      if (f && !f.closed) working += Math.round(3 * E.capOf(x.g, b) * E.unitPrice(x.g, b, m) * 0.65);
    }
    return Math.round(cs.fixedPerPeriod * this.strat.coverPeriods + working + this.reserve());
  }

  // ── scoring: lower = better (expected payback in periods); null = do not buy ─────
  score(o, x) {
    const sc = this.scoreBase(o, x);
    if (sc !== null || !this.strat.sink) return sc;
    // Idle-cash sink: lowest priority, only with plenty of cash left after the purchase.
    const [kind] = o.id.split(":");
    if (kind === "lease" || kind === "stake") return null;
    if (liquid(x.g) < 3 * o.cost + x.reserve) return null;
    if (kind === "parcel" && x.c.parcels.filter((p) => p.use === "" && p.own === "buy").length >= 2) return null;
    if (kind === "build" && o.cost > liquid(x.g) / 6) return null;
    return 6000 + o.cost / 1e13;
  }
  scoreBase(o, x) {
    const s = this.strat;
    const { c, rev, gaps } = x;
    const id = o.id;
    const [kind, a1, a2] = id.split(":");
    // Idle cash has no other use: when it piles up the bot accepts slower paybacks.
    const idle = x.idle;
    const cap = Math.min(x.remaining * 0.9, s.maxPayback * idle);
    const gap = (k) => gaps.includes(k);
    if (kind === "exp") {
      if (!s.expand) return null;
      const f = c.fac[a1];
      let pb = o.payback;
      if (pb === null) pb = this.expHeuristic(a1, a2, o, x);
      if (pb === null) return null;
      if (gap("tech")) pb *= 0.6;
      if (gap("employees") && (a2 === "hat" || a2 === "robot")) pb *= 0.8;
      if (s.branchMode === "single") {
        if (this.focus === null) this.focus = this.pickFocus(x);
        if (a1 !== this.focus) pb *= 6;
      } else if (s.branchMode === "balanced") {
        pb *= 1 + 0.12 * sum(Object.values(f.lv));
      }
      return pb <= cap * (gap("tech") ? 1.7 : 1) ? pb : null;
    }
    if (kind === "parcel") return this.parcelScore(o, x, cap);
    if (kind === "build") return this.buildScore(o, x, cap);
    if (kind === "lease") return null;
    if (kind === "fleet") return this.fleetScore(a1, x, cap);
    if (kind === "energy") return this.energyScore(a1, o, x, cap);
    if (kind === "research") {
      if (!s.research && !gap("tech")) return null;
      const pb = this.researchPayback(a1, o, x);
      const mult = s.research === 2 ? 2.5 : gap("tech") ? 2 : 1;
      return pb !== null && pb <= cap * mult ? pb / (gap("tech") ? 1.6 : 1) : null;
    }
    if (kind === "cert") {
      if (!s.certs && !gap("rep")) return null;
      const need = { iso9001: 1, iso14001: s.markets === 2 || s.tender || s.certs === 2, ce: s.markets === 2 || s.certs === 2, iso50001: s.energy === 2 || s.certs === 2, iatf: s.certs === 2 || (c.fac.automotive?.lv.hat ?? 0) >= 2 };
      if (!need[a1]) return gap("rep") && a1 === "iso9001" ? 90 : null;
      return a1 === "iso9001" ? 40 : 200;
    }
    if (kind === "market") {
      if (!s.markets && !gap("markets")) return null;
      const pb = this.marketPayback(a1, o, x);
      const mult = s.markets === 2 ? 3 : 1;
      if (gap("markets") && x.profit24 > 0 && o.cost < 30 * x.profit24) return 150;
      return pb !== null && pb <= cap * mult ? pb : null;
    }
    if (kind === "takeover") return this.takeoverScore(a1, o, x, cap);
    if (kind === "stake") {
      if (!s.stake || c.tier < 3) return null;
      const r = E.rivalOf(c, a1);
      const p = mean(r.hist);
      if (p <= 0) return null;
      const pb = o.cost / Math.max(1, 0.3 * p * 0.01);
      return pb <= cap ? pb : null;
    }
    if (id === "holding") {
      if (!s.holding && !gap("subs")) return null;
      return 350;
    }
    if (kind === "mega") {
      if (!s.mega && !(gap("megas") && x.profit24 > 0 && o.cost < 400 * Math.max(1, x.profit24))) return null;
      return 2000 + o.cost / 1e10;
    }
    if (kind === "prestige") {
      if (!s.prestige && !(gap("rep") && o.cost < 40 * Math.max(1, x.profit24))) return null;
      return 3000 + o.cost / 1e9;
    }
    return null;
  }
  pickFocus(x) {
    let best = null;
    let bp = Infinity;
    for (const o of E.investmentOptions(x.g)) {
      if (!o.id.startsWith("exp:") || !o.id.endsWith(":hat") || o.payback === null) continue;
      if (o.payback < bp) {
        bp = o.payback;
        best = o.id.split(":")[1];
      }
    }
    return best ?? "furniture";
  }
  expHeuristic(b, e, o, x) {
    const f = x.c.fac[b];
    const R = Math.max(f.last.rev, 1);
    // Fractions of unit revenue (data.ts cost shares): material 46 %, labour 16 %, energy 8 %, freight ~6 %.
    const gain = {
      makine: 0, // capacity effects are priced by expansionQuote (null = not worth it)
      ekipman: 0.05 * 0.46 + 0.0005 * 3 * 100,
      kalite: 0.03 * 0.8,
      paket: 0.1 * 0.16,
      iklim: 0.1 * 0.08,
      depo: 0.004,
      lojistik: 0.08 * 0.06,
      robot: 0.22 * 0.16,
    }[e] ?? 0;
    if (!gain || f.last.rev <= 0) return null;
    const pb = o.cost / (R * gain);
    return pb;
  }
  parcelScore(o, x, cap) {
    const [, region] = o.id.split(":");
    const s = this.strat;
    const { c, g } = x;
    const empty = c.parcels.filter((p) => p.use === "" && p.own === "buy").length;
    if (region === "osb") {
      // Needed when a branch has no free slot and its next line pays back.
      const starved = branchIds.some((b) => c.fac[b] && E.slotsFree(g, b) <= 0);
      return starved && empty === 0 && !c.builds.some((b) => b.kind === "parcel") ? 60 : null;
    }
    if (s.intl && region === "uluslararasi" && c.tier >= 6 && empty === 0 && c.parcels.filter((p) => p.region === region).length < 2) return 2500;
    if (s.hub && region === "koridor" && empty === 0 && c.tier >= 3 && (E.logisticsReport(g).third > 0)) return 120;
    if (s.energy === 2 && region === "osb" ) return null;
    if (s.energy === 2 && (region === "serbest" || region === "koridor") && empty === 0 && c.tier >= 3 && c.parcels.filter((p) => p.use === "gunes" || p.use === "ruzgar").length < 6 && this.countEnergyParcels(c) < 6) return 220;
    if ((s.markets === 2 || s.intl) && region === "liman" && empty === 0 && c.tier >= 4 && c.parcels.every((p) => p.region !== "liman")) return 900;
    if (s.research === 2 && region === "teknopark" && empty === 0 && c.tier >= 4 && c.parcels.every((p) => p.region !== "teknopark")) return 800;
    return null;
  }
  countEnergyParcels(c) {
    return c.parcels.filter((p) => p.region === "serbest" || p.region === "koridor").length;
  }
  buildScore(o, x, cap) {
    const [, pid, use] = o.id.split(":");
    const { c, g } = x;
    const s = this.strat;
    const p = c.parcels.find((q) => q.id === pid);
    if (!p || c.builds.some((b) => b.kind === "parcel" && b.key === pid)) return null;
    if (use === "fabrika") {
      if (p.use !== "" && p.use !== "fabrika") return null;
      // The branch that most needs room (lowest free slots, best hat payback).
      const branch = o.arg.branch;
      if (p.use === "" && this.bestStarvedBranch(x) !== branch) return null;
      if (p.use === "" ) return 50;
      const free = E.slotsFree(g, p.branch);
      return free <= 1 ? 70 : null;
    }
    if (p.use === "") {
      if (use === "dagitim" && s.hub && p.region === "koridor") return 100;
      if ((use === "gunes" || use === "ruzgar") && s.energy === 2 && (p.region === "serbest" || p.region === "koridor")) {
        const sol = c.parcels.filter((q) => q.use === "gunes").length;
        const wind = c.parcels.filter((q) => q.use === "ruzgar").length;
        if (use === "gunes" && sol <= wind) return 230;
        if (use === "ruzgar" && wind < sol) return 240;
        return null;
      }
      if (use === "kompleks" && s.mega && p.region === "uluslararasi") return 2600;
      return null;
    }
    if (p.use === use && p.lv < 3) {
      if (use === "dagitim" && s.hub) return 130 + 40 * p.lv;
      if ((use === "gunes" || use === "ruzgar") && s.energy === 2 && p.lv < 2) return 260 + 60 * p.lv;
      if (use === "kompleks" && s.mega) return 2700;
    }
    return null;
  }
  bestStarvedBranch(x) {
    const { c, g } = x;
    let best = null;
    let bp = Infinity;
    for (const o of E.investmentOptions(g)) {
      if (!o.id.endsWith(":hat") || !o.id.startsWith("exp:")) continue;
      const b = o.id.split(":")[1];
      if (!c.fac[b] || E.slotsFree(g, b) > 0) continue;
      const q = E.expansionQuote(g, b, "hat", x.m);
      const pb = q.payback ?? 1e6;
      if (pb < bp) {
        bp = pb;
        best = b;
      }
    }
    return best;
  }
  fleetScore(v, x, cap) {
    const s = this.strat;
    if (!s.fleet) return null;
    const { g, c, lr, m } = x;
    const spec = E.VEHICLES[v];
    if (lr.third < spec.cap * (s.fleet === 2 ? 0.5 : 0.9)) return null;
    const en = 0.5 + (0.5 * m.energy) / 10_000;
    const ff = E.freightFactor(g);
    const fill = Math.min(spec.cap, lr.third);
    const avoided = fill * E.FREIGHT_3PL * en * ff;
    const own = spec.fixed + fill * spec.fuel * en;
    const net = avoided - own;
    if (net <= 0) return s.fleet === 2 ? 400 : null;
    const pb = spec.price / net;
    return pb <= cap * (s.fleet === 2 ? 2 : 1) ? pb : null;
  }
  energyScore(e, o, x, cap) {
    const s = this.strat;
    const { c, el, m } = x;
    const spec = E.ENERGY[e];
    if (e === "verim") {
      const pb = el.gridOnlyCost > 0 ? o.cost / (0.05 * el.cost) : null;
      return pb !== null && pb <= cap * (s.energy ? 2 : 1) ? pb : null;
    }
    if (!s.energy) return null;
    if (e === "depolama") {
      const gen = c.parcels.filter((p) => p.use === "gunes" || p.use === "ruzgar").length;
      return gen >= 2 && c.energy.depolama < Math.min(4, gen) ? 300 : null;
    }
    if (e === "santral") {
      if (s.energy !== 2 || c.tier < 4) return null;
      return el.demand > 150_000 && c.energy.santral < 1 ? 500 : null;
    }
    return null;
  }
  researchPayback(r, o, x) {
    const R = x.rev;
    if (R <= 0) return null;
    const gain = { malzeme: 0.02 * 0.46, enerji: 0.03 * 0.08, otomasyon: 0.03 * 0.16, kalite: 0.01, lojistik: 0.03 * 0.06, urun: 0.015 }[r];
    return o.cost / (R * gain);
  }
  marketPayback(mk, o, x) {
    const { g, c, m } = x;
    let profit = 0;
    for (const b of branchIds) {
      const f = c.fac[b];
      if (!f || f.closed) continue;
      const cap = E.capOf(g, b);
      const X = E.exportDemand(g, b, mk, m);
      const spare = Math.max(0, cap - f.last.sold - f.last.con);
      const u = E.unitCosts(g, b, m);
      const unitVar = u.material + u.labor + Math.round((u.kwh * E.ENERGY_PRICE * m.energy) / 10_000);
      const net = E.exportNet(g, b, mk, m).net - unitVar;
      if (net > 0) profit += Math.min(X, Math.max(spare, Math.round(cap * 0.3))) * net;
    }
    return profit > 0 ? o.cost / profit : null;
  }
  takeoverScore(rid, o, x, cap) {
    const s = this.strat;
    if (!s.takeover) return null;
    const r = E.rivalOf(x.c, rid);
    const p = mean(r.hist);
    const pb = p > 0 ? o.cost / (0.5 * p) : null;
    if (s.takeover === 2) return pb === null ? 1500 + o.cost / 1e10 : Math.min(pb, 1500);
    return pb !== null && pb <= cap ? pb : null;
  }

  // ── the corporate round ─────────────────────────────────────────────────────
  round() {
    this.settle();
    let g = this.g;
    const s = this.strat;
    if (!g.corp.on) {
      if (E.commandBlock(g, "corpFound") === "" && this.act("corpFound", {})) this.stat.foundDay = Math.floor((this.t - this.born) / REAL_DAY);
      return;
    }
    this.crisisRound();
    this.contractRound();
    this.subRound();
    this.investRound();
    this.repayRound();
  }

  crisisRound() {
    const x = this.context();
    const { cs, g } = x;
    if (cs.level < 2) return;
    this.stat.crisisRounds = (this.stat.crisisRounds ?? 0) + 1;
    if (g.loans.length && !cs.restructure.block && this.act("loanRestructure", {})) this.stat.restructures++;
    const g2 = this.g;
    if (liquid(g2) < x.cs.fixedPerPeriod * 12) {
      const max = E.rescueMax(g2);
      if (max >= 1_000_000) {
        const amt = Math.floor(max / 100_000) * 100_000;
        if (this.act("rescueLoan", { qty: amt })) this.stat.rescues++;
      }
    }
    // Losing facilities close; last resort: sell the cheapest-to-lose assets until a buffer exists.
    for (const l of this.context().cs.losing) this.act("facClose", { branch: l.branch });
    let y = this.context();
    for (const a of y.cs.sellable.filter((q) => !q.block && q.cmd !== "subSell" && q.cmd !== "stakeSell").sort((p, q) => q.proceeds - p.proceeds)) {
      if (liquid(this.g) >= y.cs.fixedPerPeriod * 12) break;
      this.act(a.cmd, a.arg, "crisisSell");
    }
  }

  contractRound() {
    const s = this.strat;
    if (!s.contracts) return;
    const g0 = this.g;
    const lim = E.MAX_CONTRACTS[Math.min(7, g0.corp.tier)];
    const want = Math.floor(lim * s.contracts);
    for (const o of g0.corp.offers.slice()) {
      const g = this.g;
      const c = g.corp;
      if (c.contracts.length >= want) break;
      if (!c.offers.some((q) => q.id === o.id)) continue;
      if (E.commandBlock(g, "offerAccept", { id: o.id })) continue;
      const risk = E.contractRisk(g, o);
      if (risk.verdict !== "guvenli") continue;
      const m = E.macro(E.corpSeed(g), Math.max(1, c.pd));
      if (o.price < E.unitPrice(g, o.branch, m) * 0.93) continue;
      if (liquid(g) < risk.workingCapital) continue;
      if (o.kind === "ihale") {
        if (!s.tender) continue;
        const price = Math.max(E.tenderFloor(g, o), Math.round(o.price * 0.94));
        const before = c.contracts.length;
        if (this.act("tenderBid", { id: o.id, price }, "tender")) {
          if (this.g.corp.contracts.length > before) this.stat.contracts.tenderWon++;
          else this.stat.contracts.tenderLost++;
        }
        continue;
      }
      if (s.counter > 0 && o.kind !== "ihracat" && this.brand() < s.counter && !o.countered) {
        const before = c.contracts.length;
        if (this.act("offerCounter", { id: o.id }, "counter")) {
          if (this.g.corp.contracts.length > before) this.stat.contracts.counterOk++;
          else this.stat.contracts.counterLost++;
        }
        continue;
      }
      if (this.act("offerAccept", { id: o.id }, "accept")) this.stat.contracts.accepted++;
    }
  }

  subRound() {
    const s = this.strat;
    const c = this.g.corp;
    for (const r0 of c.rivals.slice()) {
      const g = this.g;
      const r = E.rivalOf(g.corp, r0.id);
      if (r.status !== "bagli") continue;
      const p = mean(r.hist);
      if (s.sweep && g.corp.hq >= 1 && E.sweepMax(r) > 1_000_000) this.act("subSweep", { rival: r.id });
      if (s.restruct && r.restr < 3 && r.hist.length >= 12 && liquid(g) > 20 * E.mulDiv(E.rivalValue(r), E.RESTRUCTURE_COST_PERCENT, 100) && p > 0) this.act("subRestructure", { rival: r.id });
      if (s.holding && r.payout !== 8000 && r.policy === "koru") this.act("subPolicy", { rival: r.id, policy: "koru", payout: 8000 });
      if (s.merge && g.corp.hq >= 1 && g.corp.fac[r.branch] && r.debt === 0 && p > 0) this.act("subMerge", { rival: r.id });
      else if (r.hist.length >= 24 && sum(r.hist) < 0 && E.distressed(r)) this.act("subSell", { rival: r.id });
    }
  }

  repayRound() {
    const g = this.g;
    if (!g.loans.length || this.strat.borrow === 2) return;
    const x = this.context();
    const spare = liquid(g) - 2 * this.reserveCash(x);
    for (const l of g.loans) {
      if (spare >= l.balance && l.missed === 0) {
        this.tryRun("repay", { id: l.id, qty: l.balance });
        break;
      }
    }
  }

  investRound() {
    const s = this.strat;
    for (let k = 0; k < (s.sink ? 40 : 16); k++) {
      const x = this.context();
      const { g, c } = x;
      const reserve = x.reserve;
      let budget = liquid(g) - reserve;
      const opts = E.investmentOptions(g).filter((o) => o.block === "" || o.block === "Nakit yetersiz.");
      const ranked = [];
      for (const o of opts) {
        const sc = this.score(o, x);
        if (sc !== null) ranked.push({ o, sc });
      }
      ranked.sort((a, b) => a.sc - b.sc || a.o.cost - b.o.cost);
      let pick = null;
      let wantBorrow = 0;
      for (const r of ranked) {
        if (r.o.block === "" && r.o.cost <= budget) {
          pick = r;
          break;
        }
        // Save up for a clearly better, reachable item instead of nibbling on worse ones.
        const horizon = Math.max(1, x.profit24);
        if (r.o.cost <= 60 * horizon && r.sc < 1000) {
          if (s.borrow && r.sc < 400 && r.o.block !== "Nakit yetersiz.") {
            // block "" but over budget: borrow the difference.
            wantBorrow = r.o.cost - budget;
            pick = r;
          }
          if (!pick && r.o.block === "" && r.sc < 400) break;
        }
        if (pick) break;
      }
      if (pick && wantBorrow > 0) {
        if (!this.borrow(wantBorrow, reserve)) break;
        continue;
      }
      if (!pick && s.borrow && ranked.length) {
        // Cash gap: the best item is short of money only.
        const r = ranked.find((q) => q.sc < 400 && q.o.block === "Nakit yetersiz.");
        if (r && this.borrow(r.o.cost - budget, reserve)) continue;
      }
      if (!pick) break;
      if (!this.buy(pick.o)) break;
    }
  }
  borrow(gap, reserve) {
    const s = this.strat;
    const g = this.g;
    if (g.loans.length >= 3) return false;
    const limit = creditLimit(g);
    const frac = s.borrow === 2 ? 0.95 : 0.5;
    let amt = Math.min(Math.floor(limit * frac), Math.max(gap + 1_000_000, 5_000_000));
    amt = Math.floor(amt / 100_000) * 100_000;
    if (amt < 5_000_000 || amt < gap) return false;
    const q = loanQuote(g, "buyume", amt);
    if (q.reason) return false;
    // The loan must be serviceable: instalments over the term vs liquid cash.
    if (q.total > 0.6 * (liquid(g) + amt)) return false;
    if (this.tryRun("borrow", { loan: "buyume", qty: amt, quote: q.total })) {
      this.stat.loans++;
      return true;
    }
    return false;
  }
  buy(o) {
    const g = this.g;
    const quoted = o.payback;
    const ok = this.act(o.cmd, o.arg, o.id.split(":")[0]);
    if (ok) {
      this.stat.spend[o.category] += o.cost;
      if (quoted !== null && o.cmd === "expBuild") this.stat.quoted.push(quoted);
    }
    return ok;
  }

  // ── daily sampling ──────────────────────────────────────────────────────────
  daily(d) {
    const g = this.g;
    const eq = equity(g);
    const tier = E.currentTier(g);
    for (let t = 2; t <= tier; t++) if (this.tierDay[t] === undefined) this.tierDay[t] = d;
    if (!g.corp.on) return;
    const cs = E.crisisStatus(g);
    this.corpDays++;
    const tight = cs.fixedPerPeriod > 0 && cs.liquid < cs.fixedPerPeriod;
    if (tight) this.tight++;
    const crisis = cs.lateInstallments > 0 || tight;
    if (crisis && !this.crisis.open) {
      this.crisis.open = { eq, day: d };
      this.crisis.episodes++;
    } else if (!crisis && this.crisis.open) {
      if (eq >= this.crisis.open.eq * 0.98) this.crisis.recovered++;
      else this.crisis.lost++;
      this.crisis.open = null;
    }
    this.timeline.push({ d, eq, liq: cs.liquid, fixed: cs.fixedPerPeriod, tight });
    if (this.exhaustDay === null && d >= 5) {
      const open = E.investmentOptions(g).filter((o) => !o.id.startsWith("lease:") && (o.block === "" || o.block === "Nakit yetersiz."));
      if (!open.length) this.exhaustDay = d;
    }
  }
}

// ── one run ───────────────────────────────────────────────────────────────────
/** Plays one run to `days` real days; returns a compact record (never throws: errors become `error`). */
export function playEmpire(seed, stratName, days, opts = {}) {
  const t0 = performance.now();
  let bot;
  const rec = { seed, strat: stratName, days, error: "" };
  try {
    bot = new EmpireBot(seed, stratName, days);
    for (let d = 1; d <= days; d++) {
      bot.runTo(bot.born + d * REAL_DAY);
      bot.daily(d);
    }
    finish(bot, rec);
    if (opts.tail) rec.tail = hourlyTail(bot, opts.tail);
    if (opts.offline) rec.offline = offlineCheck(bot);
  } catch (e) {
    rec.error = String(e.stack ?? e).split("\n").slice(0, 3).join(" | ");
    if (bot) rec.errorAt = Math.floor((bot.t - bot.born) / REAL_DAY);
  }
  rec.ms = Math.round(performance.now() - t0);
  return rec;
}

function finish(bot, rec) {
  const g = bot.g;
  const c = g.corp;
  const st = bot.stat;
  const eq = equity(g);
  rec.equity = eq;
  rec.earned = eq - g.grants;
  rec.grants = g.grants;
  rec.tier = E.currentTier(g);
  rec.on = c.on ? 1 : 0;
  rec.foundDay = st.foundDay;
  rec.tierDay = bot.tierDay;
  const met = E.tierMetrics(g);
  rec.value = met.value;
  rec.share = met.share;
  rec.subs = met.subs;
  rec.markets = met.markets;
  rec.megas = met.megas;
  rec.megaPhases = sum(Object.values(c.mega).map((m) => m?.ph ?? 0));
  rec.rep = c.rep;
  rec.tech = met.tech;
  rec.liquid = liquid(g);
  rec.idleShare = eq > 0 ? liquid(g) / eq : 0;
  rec.spend = st.spend;
  rec.invested = sum(Object.values(st.spend));
  rec.quotedPayback = st.quoted.length ? mean(st.quoted) : null;
  const profit24 = sum(branchIds.map((b) => sum(c.fac[b]?.hist ?? [])));
  rec.profitPerPeriod = profit24 / 24;
  rec.simplePayback = c.on && profit24 > 0 ? rec.invested / (profit24 / 24) : null;
  rec.pl = c.pl;
  rec.acts = st.acts;
  rec.reject = st.reject;
  rec.blockedSkips = st.blockedSkips;
  rec.contracts = st.contracts;
  rec.loans = st.loans;
  rec.rescues = st.rescues;
  rec.restructures = st.restructures;
  rec.cmds = bot.cmds;
  rec.playerFail = bot.fail;
  const indep = c.rivals.filter((r) => r.status === "bagimsiz");
  rec.rivals = indep.length;
  const init = E.initRivals();
  rec.rivalCapRatio = sum(init.filter((r) => indep.some((q) => q.id === r.id)).map((r) => r.cap)) > 0
    ? sum(indep.map((r) => r.cap)) / sum(init.filter((r) => indep.some((q) => q.id === r.id)).map((r) => r.cap))
    : null;
  rec.maxRivalValue = indep.length ? Math.max(...indep.map((r) => E.rivalValue(r))) : 0;
  rec.merged = c.rivals.filter((r) => r.status === "birlesti").length;
  // Option exhaustion.
  const opts = E.investmentOptions(g);
  const ok = opts.filter((o) => o.block === "" && !o.id.startsWith("lease:"));
  const cashGated = opts.filter((o) => o.block === "Nakit yetersiz.");
  const locked = opts.filter((o) => o.block && o.block !== "Nakit yetersiz.");
  const lockedByTier = locked.filter((o) => /kademe/.test(o.block));
  rec.opts = {
    applicable: ok.length, applicableCost: sum(ok.map((o) => o.cost)),
    cashGated: cashGated.length, cashGatedCost: sum(cashGated.map((o) => o.cost)),
    locked: locked.length, lockedCost: sum(locked.map((o) => o.cost)),
    lockedByTier: lockedByTier.length,
    finiteLeftCost: sum(opts.filter((o) => /^(mega|prestige|market|cert|holding|research|energy)/.test(o.id) && (o.block === "" || o.block === "Nakit yetersiz." || /kademe/.test(o.block))).map((o) => o.cost)),
  };
  rec.exhaustDay = bot.exhaustDay;
  const ex = bot.exhaustDay === null ? null : bot.timeline.find((q) => q.d === bot.exhaustDay);
  rec.afterExhaust = ex ? { day: ex.d, liqAt: ex.liq, liqEnd: liquid(g), eqAt: ex.eq, eqEnd: eq, daysAfter: bot.days - ex.d } : null;
  rec.gaps = Object.fromEntries(E.tierGaps(g, Math.min(7, rec.tier + 1)).map((q) => [q.key, [q.have, q.need]]));
  // Cash bottlenecks and crises.
  rec.tightRatio = bot.corpDays ? bot.tight / bot.corpDays : 0;
  rec.crisis = { episodes: bot.crisis.episodes, recovered: bot.crisis.recovered, lost: bot.crisis.lost, open: bot.crisis.open ? 1 : 0 };
  const tail = bot.timeline.slice(-14);
  rec.locked = tail.length === 14 && tail.every((s) => s.tight) && tail[13].eq <= tail[0].eq ? 1 : 0;
  // Macro: biggest equity drop between a session close and the next session open (<= 8 periods of ticking).
  rec.maxDrop = bot.stat.drops.length ? Math.max(0, ...bot.stat.drops) : 0;
  // Day-over-day equity drop from the timeline.
  let dd = 0;
  for (let i = 1; i < bot.timeline.length; i++) dd = Math.max(dd, (bot.timeline[i - 1].eq - bot.timeline[i].eq) / Math.max(1, bot.timeline[i - 1].eq));
  rec.maxDayDrop = dd;
  rec.timelineEquity = [30, 60, 90, 180, 270, 365].filter((d) => d <= bot.timeline.length + 0).map((d) => [d, bot.timeline.find((s) => s.d === d)?.eq ?? null]);
  // Save compatibility.
  const json = JSON.stringify(g);
  const up = upgradeGame(JSON.parse(json));
  validate(up);
  assert.deepStrictEqual(up, JSON.parse(json), "save round trip");
  rec.saveOk = 1;
}

// ── tail experiments (continuous hourly play, no bot actions) ────────────────────
/** Steps the finished game period by period; returns macro/phase statistics and the worst single-period equity drop. */
export function hourlyTail(bot, hours) {
  let g = bot.g;
  let t = Math.max(bot.t, g.last);
  const seed = E.corpSeed(g);
  const by = {};
  let maxDrop = 0;
  let prevEq = equity(g);
  const rev = (gg) => gg.corp.pl.rev + gg.corp.pl.con + gg.corp.pl.exp;
  let prevR = rev(g);
  for (let h = 0; h < hours; h++) {
    t += HOUR;
    for (let cmd = due(g, t), k = 0; cmd && k < 60; cmd = due(g, t), k++) g = advance(g, cmd, t);
    const p = E.period(g, t);
    const m = E.macro(seed, p);
    const eq = equity(g);
    maxDrop = Math.max(maxDrop, (prevEq - eq) / Math.max(1, prevEq));
    const r = rev(g) - prevR;
    const key = m.events.length ? "olay:" + m.events.map((e) => e.kind).sort().join("+") : m.phase;
    (by[key] ??= { n: 0, rev: 0, dEq: 0 });
    by[key].n++;
    by[key].rev += r;
    by[key].dEq += eq - prevEq;
    prevEq = eq;
    prevR = rev(g);
  }
  return { maxDrop, by };
}

/** Offline checks on a finished game: an 8 h and a 30 d absence process the same number of periods; the due chain is finite. */
export function offlineCheck(bot) {
  const g0 = bot.g;
  const t0 = Math.max(bot.t, g0.last);
  const out = {};
  for (const [name, gap] of [["h8", 8 * HOUR], ["d30", 30 * 24 * HOUR]]) {
    let g = g0;
    const startPd = g.corp.pd;
    const t = t0 + gap;
    let n = 0;
    for (let cmd = due(g, t); cmd; cmd = due(g, t)) {
      g = advance(g, cmd, t);
      if (++n > 200) throw new Error("due chain not finite after " + name);
    }
    validate(g);
    const entries = g.corp.flow.filter((f) => f.pd > startPd).length;
    out[name] = { chain: n, periods: entries, pdJump: g.corp.pd - startPd, cash: g.cash + g.bank, equity: equity(g) };
  }
  return out;
}

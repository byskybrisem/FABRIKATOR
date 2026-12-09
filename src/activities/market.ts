// İkinci el makine pazarı: günlük ilanlar (saf, deterministik), muayene, doğrudan alım ve sıra tabanlı ihale.
import { engineProduction as P } from "../i18n/engineProduction.ts";
import { day, type Game, type Command, type Arg } from "../workshop.ts";
import { machines, machineIds } from "../production/catalog.ts";
import {
  linePrice, lineBuyBlock, makeLine, serviceCost, tierCost, moduleCost, branchLines, MAX_LINES, MAX_LINES_PER_BRANCH,
  MODULES, type Line, type ModuleId,
} from "../production/engine.ts";
import { hash32, unit } from "../empire/macro.ts";
import type { Auction, AuctionRival, Defect, Grade, UsedInfo } from "./types.ts";
import {
  GRADES, GRADE_IDS, INSPECT_PCT, INSPECT_MIN, START_BID_PCT, BID_STEP_PCT, VOUCHER_PCT, LOSS_REP, RIVAL_NAMES,
} from "./data.ts";

export type ListingKind = "direct" | "prestige" | "auction";
export type Listing = {
  id: string;
  kind: ListingKind;
  machine: string;
  grade: Grade;
  /** Satış (veya ihalede açılış) fiyatı, kuruş. */
  price: number;
  /** Aynı makinenin sıfır fiyatı (hat sırasına göre; prestijde geliştirmeler dahil). */
  newPrice: number;
  /** Durum (1000 − aşınma). */
  condition: number;
  /** Kalan ömür (parti). */
  life: number;
  tier: number;
  mods: Partial<Record<ModuleId, number>>;
  /** Sınıfın risk aralığı (baz puan). */
  riskRange: [number, number];
  /** Ömür boyu tahmini bakım gideri. */
  maintenance: number;
  /** Yalnız muayene edilmişse: gerçek risk ve gizli kusur (null = kusur yok). */
  risk?: number;
  defect?: Defect | null;
};
type Raw = Listing & { wear: number; trueRisk: number; trueDefect: Defect | null };

const cashBlock = () => P.block.cashMachine;
/** Kasa dışındaki hat kurma engeli (ilan fiyatı kendi ödenir). */
const blockOf = (g: Game, m: string) => {
  const b = lineBuyBlock(g, m);
  return b === cashBlock() ? "" : b;
};
const lerp = (r: [number, number], u: number) => r[0] + Math.floor(u * (r[1] - r[0] + 1));
const stepOf = (newPrice: number) => Math.max(1, Math.round((newPrice * BID_STEP_PCT) / 100));
const MID = (r: [number, number]) => Math.round((r[0] + r[1]) / 2);

function eligible(g: Game): string[] {
  return machineIds.filter((m) => blockOf(g, m) === "");
}
function pickGrade(s: number): Grade {
  let r = unit(s, 1) * 100;
  for (const k of GRADE_IDS) {
    if (r < GRADES[k].w) return k;
    r -= GRADES[k].w;
  }
  return "D";
}
const fake = (machine: string, tier: number, mods: Partial<Record<ModuleId, number>>, wear = 0, used?: UsedInfo) =>
  ({ id: "", machine, tier, mods: { speed: 0, size: 0, power: 0, yield: 0, quality: 0, care: 0, ...mods }, wear, frac: 0, runs: 0, item: "", jobs: [], used }) as Line;

function build(g: Game, d: number, id: string, kind: ListingKind, salt: number, machine: string): Raw {
  const s = hash32(g.born, d, salt);
  const grade = kind === "prestige" ? (unit(s, 1) < 0.5 ? "A" : "B") : pickGrade(s);
  const sp = GRADES[grade];
  const wear = lerp(sp.wear, unit(s, 2));
  const life = lerp(sp.life, unit(s, 3));
  const trueRisk = lerp(sp.risk, unit(s, 4));
  const kinds: Defect[] = ["bearing", "hydraulic", "electric"];
  const trueDefect = unit(s, 5) * 100 < sp.defect ? kinds[Math.floor(unit(s, 6) * 3)] : null;
  const n = g.net;
  const base = linePrice(n, machine);
  let tier = (grade === "A" || grade === "B") && unit(s, 7) < 0.25 ? 2 : 1;
  const mods: Partial<Record<ModuleId, number>> = {};
  let price: number, newPrice = base;
  if (kind === "prestige") {
    tier = 3;
    const cnt = 2 + Math.floor(unit(s, 8) * 2);
    const pool = [...MODULES];
    for (let i = 0; i < cnt; i++) mods[pool.splice(Math.floor(unit(s, 9, i) * pool.length), 1)[0]] = 1;
    const up = tierCost(fake(machine, 1, {})) + tierCost(fake(machine, 2, {})) + MODULES.reduce((a, m) => a + (mods[m] ? moduleCost(fake(machine, 1, {}), m) : 0), 0);
    newPrice = base + up;
    price = Math.round((base * (80 + Math.floor(unit(s, 10) * 16))) / 100) + up;
  } else {
    const dev = 1 + (unit(s, 11) * 0.4 - 0.2);
    price = Math.round(((base * sp.factor) / 100) * (1 + 0.1 * (tier - 1)) * dev);
  }
  const riskRange: [number, number] = [sp.risk[0], sp.risk[1]];
  const total = life * 20;
  const maintenance = serviceCost(fake(machine, tier, mods, total, { grade, risk: MID(riskRange), life }));
  return {
    id, kind, machine, grade, price: Math.max(1, price), newPrice, condition: 1000 - wear, life, tier, mods, riskRange, maintenance,
    wear, trueRisk, trueDefect,
  };
}

function gen(g: Game, d: number): Raw[] {
  const pool = eligible(g);
  if (!pool.length) return [];
  const out: Raw[] = [];
  const pick = (salt: number) => pool[hash32(g.born, d, salt, 1) % pool.length];
  for (let i = 0; i < 3; i++) out.push(build(g, d, `M${d}-${i}`, "direct", 10 + i, pick(10 + i)));
  out.push(build(g, d, `A${d}`, "auction", 99, pick(99)));
  if (g.net.lines.length >= 5 && hash32(g.born, d, 77) % 3 === 0) out.push(build(g, d, `M${d}-P`, "prestige", 77, pick(77)));
  return out;
}
/** Bugünün ilanları (3 doğrudan, 1 ihale, ara sıra prestij); açılmayan kolda boş. Gizli alanlar yalnız muayeneyle görünür. */
export function marketListings(g: Game, d: number): Listing[] {
  const seen = d === day(g, g.last) ? g.act.market.inspected : [];
  return gen(g, d).map(({ wear: _w, trueRisk, trueDefect, ...l }) => (seen.includes(l.id) ? { ...l, risk: trueRisk, defect: trueDefect } : l));
}
const rawOf = (g: Game, d: number, id: string) => gen(g, d).find((l) => l.id === id);

const usedOf = (r: Raw): UsedInfo => ({ grade: r.grade, risk: r.trueRisk, life: r.life, ...(r.trueDefect ? { defect: r.trueDefect } : {}) });
const keep = (a: string[], id: string) => {
  a.push(id);
  while (a.length > 40) a.shift();
};
function addLine(g: Game, r: Raw, machine: string, price: number) {
  g.cash -= price;
  g.investment += price;
  makeLine(g.net, machine, { wear: r.wear, tier: r.tier, mods: r.mods, used: usedOf(r) });
}

/** Satın alınabilir hat: şube dolu mu? (kasa ayrıca denetlenir). */
const slotFree = (g: Game, machine: string) =>
  g.net.lines.length < MAX_LINES && branchLines(g.net, machines[machine].branch).length < MAX_LINES_PER_BRANCH;

// ── İhale ───────────────────────────────────────────────────────────────────────

const STYLES: AuctionRival["style"][] = ["agresif", "temkinli", "blofcu"];
function newAuction(g: Game, d: number, r: Raw): Auction {
  const count = 2 + Math.floor(unit(g.born, d, 40) * 2);
  const rivals: AuctionRival[] = [];
  for (let i = 0; i < count; i++) {
    rivals.push({
      name: RIVAL_NAMES[hash32(g.born, d, 41, i) % RIVAL_NAMES.length],
      style: STYLES[hash32(g.born, d, 42, i) % 3],
      cap: Math.round((r.newPrice * (50 + Math.floor(unit(g.born, d, 43, i) * 46))) / 100),
      out: false,
    });
  }
  return { id: r.id, day: d, machine: r.machine, bid: Math.round((r.newPrice * START_BID_PCT) / 100), leader: -1, rivals, round: 0, done: false };
}
/** Bir rakip turu: kimse artırmazsa ihale biter. */
function rivalRound(g: Game, a: Auction): void {
  const step = stepOf(linePrice(g.net, a.machine));
  let raised = false;
  a.rivals.forEach((rv, i) => {
    if (rv.out || a.leader === i) return;
    const fits = a.bid + step <= rv.cap;
    const u = unit(g.born, a.day, a.round, i, 5);
    const willing =
      rv.style === "agresif" ? true : rv.style === "temkinli" ? (rv.cap - a.bid > 2 * step ? true : u < 0.5) : u < 0.6;
    if (fits && willing) {
      a.bid += step;
      a.leader = i;
      raised = true;
    } else rv.out = true;
  });
  a.round++;
  if (!raised) finish(g, a);
}
function finish(g: Game, a: Auction): void {
  a.done = true;
  a.won = false;
  if (a.leader !== "me") return;
  const r = rawOf(g, a.day, a.id);
  if (!r || g.cash < a.bid || !slotFree(g, a.machine)) {
    g.rep = Math.max(0, g.rep - LOSS_REP);
    return;
  }
  a.won = true;
  addLine(g, r, a.machine, a.bid);
  keep(g.act.market.bought, a.id);
}

export function marketDue(g: Game, now: number): boolean {
  const a = g.act.market.auction;
  return !!a && !a.done && a.day < day(g, now);
}
export function marketTick(g: Game, now: number): void {
  const a = g.act.market.auction;
  if (a && !a.done && a.day < day(g, now)) finish(g, a);
}

// ── Komutlar ────────────────────────────────────────────────────────────────────

export function marketCommand(g: Game, cmd: Command, now: number, arg: Arg): string {
  marketTick(g, now);
  const d = day(g, now);
  const m = g.act.market;
  const id = String(arg.act?.id ?? "");
  switch (cmd) {
    case "actMarketInspect": {
      const r = rawOf(g, d, id);
      if (!r) return P.activities.market.listingInvalid;
      if (m.inspected.includes(id)) return P.activities.market.alreadyInspected;
      const fee = Math.max(INSPECT_MIN, Math.round((r.newPrice * INSPECT_PCT) / 100));
      if (g.cash < fee) return P.activities.market.cashInspect;
      g.cash -= fee;
      g.act.costs += fee;
      keep(m.inspected, id);
      return "";
    }
    case "actMarketBuy": {
      const r = rawOf(g, d, id);
      if (!r || r.kind === "auction") return P.activities.market.notBuyable;
      if (m.bought.includes(id)) return P.activities.market.alreadyBought;
      const block = blockOf(g, r.machine);
      if (block) return block;
      let price = r.price;
      if (arg.act?.voucher) {
        if (m.vouchers <= 0) return P.activities.market.noVoucher;
        if (r.grade !== "A" && r.grade !== "B") return P.activities.market.voucherGrade;
        price = Math.round((price * VOUCHER_PCT) / 100);
      }
      if (g.cash < price) return P.block.cashMachine;
      if (arg.act?.voucher) m.vouchers--;
      addLine(g, r, r.machine, price);
      keep(m.bought, id);
      return "";
    }
    case "actBid": {
      let a = m.auction;
      if (a && a.day === d && a.done) return P.activities.market.auctionOver;
      if (a && !a.done && a.day === d && a.leader === "me") return P.activities.market.alreadyLeader;
      if (!a || a.day !== d) {
        const r = rawOf(g, d, `A${d}`);
        if (!r) return P.activities.market.noAuction;
        if (!slotFree(g, r.machine)) return blockOf(g, r.machine);
        a = m.auction = newAuction(g, d, r);
      }
      const bid = a.bid + stepOf(linePrice(g.net, a.machine));
      if (bid > g.cash) return P.activities.market.cashBid;
      a.bid = bid;
      a.leader = "me";
      rivalRound(g, a);
      return "";
    }
    case "actWait": {
      const a = m.auction;
      if (!a || a.done || a.day !== d) return P.activities.market.noPendingAuction;
      rivalRound(g, a);
      return "";
    }
    case "actWithdraw": {
      const a = m.auction;
      if (!a || a.done || a.day !== d) return P.activities.market.noPendingAuction;
      a.done = true;
      a.won = false;
      return "";
    }
    default:
      return "";
  }
}

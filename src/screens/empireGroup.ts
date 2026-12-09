// Kurumsal ikinci grup ekranlarının (yatırım, ticaret, rakipler, holding, mega projeler, raporlar, gelişim)
// saf görünüm modeli (React yok). Engel metinleri ve kurallar çekirdek motordan gelir (empire/commands.ts,
// finance.ts, contracts.ts, rivals.ts); burada yalnız satır biçimi, sıralama ve açıklama metinleri vardır.
// Gizli bilgi kuralı: rakibin devralma rezervasyon fiyatı ve ihalede rakibin teklifi hiçbir satıra girmez.
import type { Game } from "../workshop.ts";
import { loanProducts } from "../catalog.ts";
import { branchIds, branchNames, type Branch } from "../production/data.ts";
import {
  CERTS,
  CLIENTS,
  CORP_COUNTER_PERCENT,
  FAC,
  HQ_COST,
  HQ_SYNERGY_BPS,
  MARKETS,
  MEGAS,
  MEGA_PHASES,
  MERGE_CAP_PERCENT,
  MERGE_COST_PERCENT,
  PRESTIGE,
  RESEARCH,
  RESEARCH_MAX,
  RESTRUCTURE_COST_PERCENT,
  RIVALS,
  SHARES,
  SUB_SALE_PERCENT,
  TIERS,
  certIds,
  marketIds,
  megaIds,
  prestigeIds,
  researchIds,
  type CertId,
  type MarketId,
  type MegaId,
  type PrestigeId,
  type ResearchId,
  type RivalId,
} from "../empire/data.ts";
import {
  certBlock,
  commandBlock,
  megaBlock,
  megaPhase,
  prestigeBlock,
  researchBlock,
  researchCost,
  researchTime,
  rescueBlock,
  rescueQuote,
  sweepMax,
  tenderFloor,
  tierGaps,
  type CmdArg,
} from "../empire/commands.ts";
import { exportDemand, exportNet, contractRisk, quotaOf, type ContractRisk } from "../empire/contracts.ts";
import { megaDone } from "../empire/facility.ts";
import { intlLocale } from "../i18n/core.ts";
import {
  balanceSheet,
  cashFlow,
  consolidated,
  crisisStatus,
  incomeStatement,
  investmentOptions,
  roi,
  segments,
  valuation,
  workingCapital,
  type CrisisStatus,
  type InvestCategory,
  type InvestOption,
} from "../empire/finance.ts";
import { mulDiv } from "../empire/money.ts";
import { distressed, quoteStake, rivalValue, subsCount, subsLimit, takeoverBlock } from "../empire/rivals.ts";
import { rescueMax } from "../empire/commands.ts";
import type { G } from "../empire/state.ts";
import { companyValue, currentTier } from "../empire/tier.ts";
import type { ContractKind, Rival, SubPolicy } from "../empire/types.ts";
import { buildRows, bpsPct, idxDelta, macroNow, nowPeriod, type BuildRow } from "./empireOps.ts";
import { count, moneyShort } from "../design/format.ts";
import type { Tone } from "../design/tokens.ts";
import { corpGroup as cg } from "../i18n/corpGroup.ts";

const asG = (g: Game) => g as G;
const liquidOf = (g: Game) => g.cash + g.bank;
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const tr = (v: number, d = 1) => v.toLocaleString(intlLocale(), { minimumFractionDigits: 0, maximumFractionDigits: d });

// ── Ortak üst bilgi ──────────────────────────────────────────────────────────

export type Header = { on: boolean; cash: number; bank: number; liquid: number; value: number; tier: number; tierName: string; gaps: string };
/** Kasa, banka, şirket değeri, kademe ve sonraki kademenin eksik şartları. */
export function header(g: Game): Header {
  const x = asG(g);
  const tier = currentTier(x);
  const gaps = tier < 7 ? tierGaps(x, tier + 1).map((q) => q.label).join(", ") : "";
  return { on: x.corp.on, cash: g.cash, bank: g.bank, liquid: liquidOf(g), value: companyValue(x), tier, tierName: TIERS[Math.max(0, tier - 1)].name, gaps };
}

// ── Yatırım merkezi ──────────────────────────────────────────────────────────

export const INVEST_CATS: InvestCategory[] = ["yatirim", "operasyon", "stratejik", "prestij"];
export type InvestSort = "default" | "cost" | "payback";
export const INVEST_SORTS: InvestSort[] = ["default", "cost", "payback"];
export type InvestFilter = { cat: InvestCategory | "all"; ready: boolean; sort: InvestSort };
export type InvestRow = {
  id: string;
  category: InvestCategory;
  name: string;
  /** Bedel (kuruş). Devralmada bedel pazarlıkla belirlendiği için gizlidir (`costKnown=false`). */
  cost: number;
  costKnown: boolean;
  payback: number | null;
  block: string;
  /** Doğrudan uygulanabilir türde mi (devralma ve pay alımı Rakipler ekranında fiyatla yapılır). Engel `block`'ta. */
  direct: boolean;
  cmd: InvestOption["cmd"];
  arg: CmdArg;
  route: string;
};
const ROUTE_OF: Record<string, string> = {
  exp: "/tesisler", parcel: "/arazi", lease: "/arazi", build: "/arazi", fleet: "/lojistik", energy: "/enerji", research: "/gelisim", cert: "/gelisim",
  market: "/ticaret", takeover: "/rakipler", stake: "/rakipler", holding: "/holding", mega: "/megaprojeler", prestige: "/gelisim",
};
export const investRoute = (id: string) => ROUTE_OF[id.split(":")[0]] ?? "/kurumsal";
export type InvestView = { rows: InvestRow[]; counts: Record<InvestCategory, { total: number; ready: number }> };
export function investView(g: Game, f: InvestFilter): InvestView {
  const x = asG(g);
  const all: InvestRow[] = investmentOptions(g).map((o) => {
    const kind = o.id.split(":")[0];
    const secret = kind === "takeover";
    // Devralma ve pay alımı bedeli rakip seçimine bağlıdır: Rakipler ekranında teklifle yapılır.
    const block = secret ? takeoverBlock(x, o.id.slice(9) as RivalId) : o.block;
    return {
      id: o.id, category: o.category, name: o.name, cost: secret ? 0 : o.cost, costKnown: !secret, payback: o.payback, block,
      direct: kind !== "takeover" && kind !== "stake", cmd: o.cmd, arg: o.arg, route: investRoute(o.id),
    };
  });
  const counts = Object.fromEntries(INVEST_CATS.map((c) => [c, { total: 0, ready: 0 }])) as InvestView["counts"];
  for (const r of all) {
    counts[r.category].total++;
    if (!r.block) counts[r.category].ready++;
  }
  let rows = all.filter((r) => (f.cat === "all" || r.category === f.cat) && (!f.ready || !r.block));
  if (f.sort === "cost") rows = [...rows].sort((a, b) => Number(!a.costKnown) - Number(!b.costKnown) || a.cost - b.cost);
  else if (f.sort === "payback") rows = [...rows].sort((a, b) => (a.payback ?? Infinity) - (b.payback ?? Infinity) || a.cost - b.cost);
  return { rows, counts };
}

// ── Kurumsal ticaret ─────────────────────────────────────────────────────────

export const KINDS: ContractKind[] = ["tedarik", "toplu", "ozel", "ihale", "ihracat"];
export const kindTone: Record<ContractKind, Tone> = { tedarik: "neutral", toplu: "tech", ozel: "gold", ihale: "accent", ihracat: "good" };
export const kindLabel = (k: ContractKind) => cg.trade.kind[k];

export type RiskLine = { key: string; label: string; value: string; tone: Tone };
export type RiskView = {
  verdict: ContractRisk["verdict"];
  tone: Tone;
  title: string;
  text: string;
  lines: RiskLine[];
  /** Kabul edilirse işletme sermayesi kasadan karşılanamıyorsa true. */
  cashShort: boolean;
  raw: ContractRisk;
};
export function riskView(g: Game, offerId: string): RiskView | null {
  const x = asG(g);
  const o = x.corp.offers.find((q) => q.id === offerId);
  if (!o) return null;
  const r = contractRisk(x, o);
  const cashShort = liquidOf(g) < r.workingCapital;
  const tone: Tone = r.verdict === "guvenli" ? "good" : r.verdict === "riskli" ? "accent" : "bad";
  const lines: RiskLine[] = [
    { key: "util", label: cg.trade.riskUtil, value: r.cap > 0 ? bpsPct(r.util, 0) : cg.trade.riskNoCap, tone: r.util > 10_000 ? "bad" : r.util > 8_500 ? "accent" : "good" },
    { key: "short", label: cg.trade.riskShort, value: r.shortPerPeriod > 0 ? cg.trade.perPeriodPieces(count(r.shortPerPeriod)) : cg.common.none, tone: r.shortPerPeriod > 0 ? "bad" : "good" },
    { key: "penalty", label: cg.trade.riskPenalty, value: r.expectedPenalty > 0 ? moneyShort(r.expectedPenalty) : cg.common.none, tone: r.expectedPenalty > 0 ? "bad" : "good" },
    { key: "wc", label: cg.trade.riskWc, value: moneyShort(r.workingCapital), tone: cashShort ? "bad" : "neutral" },
    { key: "logi", label: cg.trade.riskLogi, value: cg.trade.riskLogiVal(count(r.extraVolume), count(r.fleet)), tone: r.fleet > 0 && r.extraVolume > r.fleet ? "accent" : "neutral" },
    { key: "rel", label: cg.trade.riskRel, value: bpsPct(r.rel, 1), tone: "neutral" },
  ];
  return { verdict: r.verdict, tone, title: cg.trade.verdict[r.verdict], text: cg.trade.verdictText[r.verdict] + (cashShort ? " " + cg.trade.riskCashShort : ""), lines, cashShort, raw: r };
}

export type OfferRow = {
  id: string;
  kind: ContractKind;
  kindLabel: string;
  tone: Tone;
  client: string;
  branch: Branch;
  branchName: string;
  qty: number;
  qtyText: string;
  periods: number;
  price: number;
  penaltyPct: string;
  minRep: number;
  certName: string;
  marketName: string;
  left: number;
  block: string;
  counterBlock: string;
  counterPrice: number;
  countered: boolean;
  tender: boolean;
  risk: RiskView | null;
};
export function offerRows(g: Game): OfferRow[] {
  const x = asG(g);
  const c = x.corp;
  return c.offers.map((o) => ({
    id: o.id,
    kind: o.kind,
    kindLabel: kindLabel(o.kind),
    tone: kindTone[o.kind],
    client: CLIENTS[o.client]?.name ?? "",
    branch: o.branch,
    branchName: branchNames[o.branch],
    qty: o.qty,
    qtyText: o.kind === "toplu" ? cg.trade.totalPieces(count(o.qty)) : cg.trade.perPeriodPieces(count(o.qty)),
    periods: o.periods,
    price: o.price,
    penaltyPct: bpsPct(o.penalty, 1),
    minRep: o.minRep,
    certName: o.cert ? CERTS[o.cert].name : "",
    marketName: o.market ? MARKETS[o.market].name : "",
    left: Math.max(0, o.expires - c.pd),
    block: commandBlock(g, o.kind === "ihale" ? "tenderBid" : "offerAccept", { id: o.id, price: o.kind === "ihale" ? tenderFloor(x, o) : undefined }),
    counterBlock: commandBlock(g, "offerCounter", { id: o.id }),
    counterPrice: mulDiv(o.price, 100 + CORP_COUNTER_PERCENT, 100),
    countered: o.countered,
    tender: o.kind === "ihale",
    risk: riskView(g, o.id),
  }));
}
/** İhale fiyat basamakları: taban (birim maliyetin %70'i) → müşteri referans fiyatının %110'u, %0,5'lik adımlarla. */
export function tenderLevels(g: Game, offerId: string): { floor: number; prices: number[]; start: number; ref: number } | null {
  const x = asG(g);
  const o = x.corp.offers.find((q) => q.id === offerId);
  if (!o) return null;
  const floor = Math.max(1, tenderFloor(x, o));
  const top = Math.max(floor + 1, Math.round(o.price * 1.1));
  const step = Math.max(1, Math.round(o.price * 0.005));
  const prices: number[] = [];
  for (let p = floor; p < top && prices.length < 200; p += step) prices.push(p);
  prices.push(top);
  const target = Math.round(o.price * 0.97);
  let start = prices.findIndex((p) => p >= target);
  if (start < 0) start = prices.length - 1;
  return { floor, prices, start, ref: o.price };
}
export const tenderBlock = (g: Game, id: string, price: number) => commandBlock(g, "tenderBid", { id, price });
/** Karşı teklif/ihale sonucu: komut sonucu sonraki kayıttan okunur (teklif kalktı ve sözleşme eklendi mi). */
export type OfferPending = { id: string; kind: "counter" | "tender"; contracts: number };
export function offerOutcome(g: Game, p: OfferPending): "pending" | "accepted" | "refused" {
  const c = asG(g).corp;
  if (c.offers.some((o) => o.id === p.id)) return "pending";
  return c.contracts.length > p.contracts ? "accepted" : "refused";
}

export type ContractRow = {
  id: string;
  kind: ContractKind;
  kindLabel: string;
  tone: Tone;
  client: string;
  branchName: string;
  quota: number;
  price: number;
  left: number;
  periods: number;
  progress: number;
  delivered: number;
  short: number;
  penaltyPct: string;
};
export function contractRows(g: Game): ContractRow[] {
  return asG(g).corp.contracts.map((x) => ({
    id: x.id,
    kind: x.kind,
    kindLabel: kindLabel(x.kind),
    tone: kindTone[x.kind],
    client: CLIENTS[x.client]?.name ?? "",
    branchName: branchNames[x.branch],
    quota: quotaOf(x),
    price: x.price,
    left: x.left,
    periods: x.periods,
    progress: x.periods > 0 ? clamp01((x.periods - x.left) / x.periods) : 1,
    delivered: x.delivered,
    short: x.short,
    penaltyPct: bpsPct(x.penalty, 1),
  }));
}

export type MarketBranchRow = { branch: Branch; name: string; demand: number; price: number; freight: number; tariff: number; net: number };
export type MarketRow = {
  id: MarketId;
  name: string;
  tier: number;
  entry: number;
  certName: string;
  entered: boolean;
  block: string;
  priceP: number;
  freightP: number;
  tariffP: number;
  demandP: number;
  branches: MarketBranchRow[];
};
export function marketRows(g: Game, now: number): MarketRow[] {
  const x = asG(g);
  const c = x.corp;
  const m = macroNow(g, now);
  return marketIds.map((id) => {
    const s = MARKETS[id];
    const entered = c.markets.includes(id);
    const branches: MarketBranchRow[] = [];
    if (entered)
      for (const b of branchIds) {
        if (!c.fac[b]) continue;
        const n = exportNet(x, b, id, m);
        branches.push({ branch: b, name: branchNames[b], demand: exportDemand(x, b, id, m), price: n.price, freight: n.freight, tariff: n.tariff, net: n.net });
      }
    return {
      id, name: s.name, tier: s.tier, entry: s.entry, certName: s.cert ? CERTS[s.cert].name : "", entered, block: commandBlock(g, "marketEnter", { market: id }),
      priceP: s.priceP, freightP: s.freightP, tariffP: s.tariffP, demandP: s.demandP, branches,
    };
  });
}
/** Kur etkisi: 1,0 üstü TL zayıf (ihracat TL geliri artar, ithal malzeme pahalanır). */
export function fxEffect(g: Game, now: number): { text: string; note: string; tone: Tone } {
  const fx = macroNow(g, now).fx;
  return { text: idxDelta(fx), note: fx > 10_000 ? cg.trade.fxWeak : fx < 10_000 ? cg.trade.fxStrong : cg.trade.fxFlat, tone: fx > 10_000 ? "good" : fx < 10_000 ? "accent" : "neutral" };
}
export type CertRow = { id: CertId; name: string; price: number; tier: number; upkeep: number; effect: string; owned: boolean; block: string };
export function certRows(g: Game): CertRow[] {
  const x = asG(g);
  return certIds.map((id) => ({ id, name: CERTS[id].name, price: CERTS[id].price, tier: CERTS[id].tier, upkeep: CERTS[id].upkeep, effect: CERTS[id].effect, owned: x.corp.certs.includes(id), block: certBlock(x, id) }));
}

// ── Rakipler ─────────────────────────────────────────────────────────────────

export type ShareSeg = { id: string; label: string; value: number; kind: "own" | "subs" | "rival" | "gap" };
export function sectorShare(g: Game, branch: Branch): { segments: ShareSeg[]; demand: number; mine: number; label: string } {
  const c = asG(g).corp;
  const k = c.mkt[branch];
  const segs: ShareSeg[] = [];
  const own = k?.p ?? 0;
  const subs = Math.max(0, (k?.h ?? 0) - own);
  if (own > 0) segs.push({ id: "own", label: cg.rivals.shareOwn, value: own, kind: "own" });
  if (subs > 0) segs.push({ id: "subs", label: cg.rivals.shareSubs, value: subs, kind: "subs" });
  let sum = own + subs;
  for (const r of c.rivals)
    if (r.branch === branch && r.status === "bagimsiz" && r.sold > 0) {
      segs.push({ id: r.id, label: RIVALS[r.id].name, value: r.sold, kind: "rival" });
      sum += r.sold;
    }
  const d = k?.d ?? 0;
  if (d > sum) segs.push({ id: "gap", label: cg.rivals.shareGap, value: d - sum, kind: "gap" });
  const total = segs.reduce((s, q) => s + q.value, 0);
  const mine = d > 0 ? Math.floor(((own + subs) * 10_000) / d) : 0;
  return { segments: segs, demand: d, mine, label: cg.rivals.shareLabel(branchNames[branch], count(d), segs.map((q) => q.label + " %" + Math.round(total > 0 ? (q.value * 100) / total : 0)).join(", ")) };
}
export type Trend = "up" | "down" | "flat";
export type RivalRow = {
  id: RivalId;
  name: string;
  branch: Branch;
  branchName: string;
  strategy: string;
  cap: number;
  q: number;
  value: number;
  pps: number;
  ask: number;
  bid: number;
  status: Rival["status"];
  distressed: boolean;
  trend: Trend;
  trendText: string;
  share: number;
  own: number;
  ownPct: string;
  sold: number;
  profit12: number;
  stakeBuyBlock: string;
  takeBlock: string;
  /** Rakibin yaşayan karşı fiyatı (pay başına) ve kalan dönem; yoksa null. Rezervasyon fiyatı değildir. */
  counter: { price: number; left: number } | null;
  tries: number;
};
export const STAKE_QTY = [10_000, 50_000, 100_000];
export function rivalRows(g: Game, now: number, branch: Branch | "all"): RivalRow[] {
  const c = asG(g).corp;
  const m = macroNow(g, now);
  const pd = Math.max(c.pd, nowPeriod(g, now));
  const out: RivalRow[] = [];
  for (const r of c.rivals) {
    if (branch !== "all" && r.branch !== branch) continue;
    const spec = RIVALS[r.id];
    const base = spec.lines * FAC[spec.branch].q;
    const ratio = base > 0 ? r.cap / base : 1;
    const trend: Trend = ratio >= 1.03 ? "up" : ratio <= 0.97 ? "down" : "flat";
    const q = quoteStake(r, m);
    const k = c.mkt[r.branch];
    out.push({
      id: r.id, name: spec.name, branch: r.branch, branchName: branchNames[r.branch], strategy: cg.rivals.strategy[spec.strategy], cap: r.cap, q: r.q,
      value: rivalValue(r, m), pps: q.pps, ask: q.ask, bid: q.bid, status: r.status, distressed: r.status === "bagimsiz" && distressed(r), trend,
      trendText: trend === "up" ? cg.rivals.trendUp : trend === "down" ? cg.rivals.trendDown : cg.rivals.trendFlat,
      share: k && k.d > 0 ? Math.floor((r.sold * 10_000) / k.d) : 0, own: r.own, ownPct: bpsPct(Math.round((r.own * 10_000) / SHARES), 1), sold: r.sold,
      profit12: r.hist.slice(-12).reduce((s, v) => s + v, 0),
      stakeBuyBlock: commandBlock(g, "stakeBuy", { rival: r.id, qty: STAKE_QTY[0], quote: q.ask }),
      takeBlock: takeoverBlock(asG(g), r.id),
      counter: r.ask > 0 && pd <= r.askUntil ? { price: r.ask, left: Math.max(0, r.askUntil - pd) } : null,
      tries: r.tries,
    });
  }
  return out.sort((a, b) => (a.branch === b.branch ? b.value - a.value : branchIds.indexOf(a.branch) - branchIds.indexOf(b.branch)));
}
/** Pay alım/satım teklifi: `qty` pay için toplam tutar ve engel (çekirdek komut kuralı). */
export function stakeQuoteFor(g: Game, id: RivalId, qty: number, side: "buy" | "sell", now: number) {
  const r = asG(g).corp.rivals.find((q) => q.id === id);
  if (!r) return { price: 0, total: 0, block: cg.common.none };
  const q = quoteStake(r, macroNow(g, now));
  const price = side === "buy" ? q.ask : q.bid;
  const qty2 = side === "sell" ? Math.min(qty, r.own) : qty;
  return {
    price,
    total: price * qty2,
    qty: qty2,
    block: commandBlock(g, side === "buy" ? "stakeBuy" : "stakeSell", { rival: id, qty: qty2 || qty, quote: price }),
  };
}
/** Devralma teklifi fiyat basamakları: hisse fiyatının %110..%180'i (rezervasyon fiyatı gösterilmez). */
export function takeoverLevels(g: Game, id: RivalId, now: number): { prices: number[]; pcts: number[]; start: number } {
  const r = asG(g).corp.rivals.find((q) => q.id === id);
  const pps = r ? quoteStake(r, macroNow(g, now)).pps : 1;
  const pcts: number[] = [];
  for (let p = 100; p <= 200; p += 5) pcts.push(p);
  return { pcts, prices: pcts.map((p) => Math.max(1, Math.ceil((pps * p) / 100))), start: pcts.indexOf(130) };
}
export type TakeoverInfo = {
  block: string;
  total: number;
  triesLeft: number;
  counter: { price: number; total: number; left: number } | null;
  cashShort: boolean;
};
export function takeoverInfo(g: Game, now: number, id: RivalId, price: number): TakeoverInfo {
  const x = asG(g);
  const r = x.corp.rivals.find((q) => q.id === id);
  if (!r) return { block: cg.common.none, total: 0, triesLeft: 0, counter: null, cashShort: false };
  const pd = Math.max(x.corp.pd, nowPeriod(g, now));
  const fresh = r.triesPd === 0 || pd - r.triesPd >= 24;
  const triesLeft = Math.max(0, 3 - (fresh ? 0 : r.tries));
  const total = (SHARES - r.own) * price;
  const counter = r.ask > 0 && pd <= r.askUntil ? { price: r.ask, total: (SHARES - r.own) * r.ask, left: Math.max(0, r.askUntil - pd) } : null;
  const cashShort = liquidOf(g) < total;
  return { block: commandBlock(g, "takeover", { rival: id, price }) || (cashShort ? cg.common.cashShort(moneyShort(total)) : ""), total, triesLeft, counter, cashShort };
}
/** Devralma sonucu (komut sonucu sonraki kayıttan): devralındı, karşı fiyat veya ret. */
export type TakeoverPending = { rival: RivalId; tries: number };
export function takeoverOutcome(g: Game, now: number, p: TakeoverPending): "pending" | "won" | "counter" | "refused" {
  const x = asG(g);
  const r = x.corp.rivals.find((q) => q.id === p.rival);
  if (!r) return "pending";
  if (r.status === "bagli") return "won";
  const pd = Math.max(x.corp.pd, nowPeriod(g, now));
  if (r.ask > 0 && pd <= r.askUntil) return "counter";
  return r.tries > p.tries || r.triesPd > 0 ? "refused" : "pending";
}

// ── Holding ──────────────────────────────────────────────────────────────────

export type HoldingView = {
  hq: number;
  nextHq: number;
  cost: number;
  tierNeed: number;
  block: string;
  subs: number;
  limit: number;
  synergyBps: number;
  maxed: boolean;
};
export function holdingView(g: Game): HoldingView {
  const x = asG(g);
  const c = x.corp;
  const next = Math.min(3, c.hq + 1);
  return {
    hq: c.hq,
    nextHq: next,
    cost: HQ_COST[next],
    tierNeed: [0, 5, 6, 7][next],
    block: commandBlock(g, "holdingFound"),
    subs: subsCount(c),
    limit: subsLimit(c),
    synergyBps: c.hq * HQ_SYNERGY_BPS + (megaDone(c, "genelmerkez") ? 300 : 0),
    maxed: c.hq >= 3,
  };
}
export const POLICIES: SubPolicy[] = ["buyu", "koru", "kucult"];
export type SubRow = {
  id: RivalId;
  name: string;
  branch: Branch;
  branchName: string;
  value: number;
  cap: number;
  cash: number;
  debt: number;
  policy: SubPolicy;
  payout: number;
  inj: number;
  paid: number;
  restr: number;
  sweepMax: number;
  trend: Trend;
  profit12: number;
};
export function subRows(g: Game, now: number): SubRow[] {
  const c = asG(g).corp;
  const m = macroNow(g, now);
  return c.rivals
    .filter((r) => r.status === "bagli")
    .map((r) => {
      const spec = RIVALS[r.id];
      const base = spec.lines * FAC[spec.branch].q;
      const ratio = base > 0 ? r.cap / base : 1;
      return {
        id: r.id, name: spec.name, branch: r.branch, branchName: branchNames[r.branch], value: rivalValue(r, m), cap: r.cap, cash: r.cash, debt: r.debt,
        policy: r.policy, payout: r.payout, inj: r.inj, paid: r.paid, restr: r.restr, sweepMax: sweepMax(r),
        trend: (ratio >= 1.03 ? "up" : ratio <= 0.97 ? "down" : "flat") as Trend, profit12: r.hist.slice(-12).reduce((s, v) => s + v, 0),
      };
    });
}
export type SubAction = "policy" | "inject" | "sweep" | "restructure" | "sell" | "merge";
export const SUB_ACTIONS: SubAction[] = ["policy", "inject", "sweep", "restructure", "sell", "merge"];
export type SubOpts = { amount?: number; policy?: SubPolicy; payout?: number };
export type SubInfo = { action: SubAction; title: string; text: string; confirm: string; block: string; cmd: "subPolicy" | "subInject" | "subSweep" | "subRestructure" | "subSell" | "subMerge"; arg: CmdArg; danger: boolean };
const CMD_OF: Record<SubAction, SubInfo["cmd"]> = { policy: "subPolicy", inject: "subInject", sweep: "subSweep", restructure: "subRestructure", sell: "subSell", merge: "subMerge" };
/** Bir bağlı şirket işleminin onay metni: ne olacağını, bedeli ve geri dönüşü açıklar; engel çekirdek komut kuralıdır. */
export function subInfo(g: Game, now: number, id: RivalId, action: SubAction, o: SubOpts = {}): SubInfo | null {
  const x = asG(g);
  const r = x.corp.rivals.find((q) => q.id === id);
  if (!r) return null;
  const name = RIVALS[id].name;
  const value = rivalValue(r, macroNow(g, now));
  const arg: CmdArg = { rival: id };
  let text = "";
  if (action === "policy") {
    arg.policy = o.policy ?? r.policy;
    arg.payout = o.payout ?? r.payout;
    text = cg.holding.policyText(name, cg.holding.policy[arg.policy].name, bpsPct(arg.payout, 0));
  } else if (action === "inject") {
    arg.amount = o.amount ?? 0;
    text = cg.holding.injectText(name, moneyShort(arg.amount));
  } else if (action === "sweep") {
    arg.amount = o.amount ?? sweepMax(r);
    const back = Math.min(arg.amount, r.inj);
    text = cg.holding.sweepText(name, moneyShort(arg.amount), moneyShort(back), moneyShort(arg.amount - back));
  } else if (action === "restructure") {
    text = cg.holding.restructureText(name, moneyShort(mulDiv(value, RESTRUCTURE_COST_PERCENT, 100)), Math.max(0, 3 - r.restr));
  } else if (action === "sell") {
    const proceeds = mulDiv(value, SUB_SALE_PERCENT, 100);
    text = cg.holding.sellText(name, moneyShort(proceeds), moneyShort(r.paid + r.inj), proceeds >= r.paid + r.inj);
  } else {
    text = cg.holding.mergeText(name, moneyShort(mulDiv(value, MERGE_COST_PERCENT, 100)), count(Math.round((r.cap * MERGE_CAP_PERCENT) / 100)), moneyShort(r.cash));
  }
  return {
    action, title: cg.holding.actionTitle[action], text, confirm: cg.holding.actionConfirm[action], block: commandBlock(g, CMD_OF[action], arg), cmd: CMD_OF[action], arg,
    danger: action === "sell" || action === "merge",
  };
}
export function subAmounts(g: Game, id: RivalId, action: "inject" | "sweep"): number[] {
  const r = asG(g).corp.rivals.find((q) => q.id === id);
  if (!r) return [];
  const top = action === "inject" ? liquidOf(g) : sweepMax(r);
  const set = new Set<number>();
  for (const p of action === "inject" ? [10, 25, 50] : [25, 50, 100]) {
    const v = Math.floor((top * p) / 100);
    if (v >= 1) set.add(v);
  }
  return [...set].sort((a, b) => a - b);
}
export const consolidatedView = (g: Game) => consolidated(g);

// ── Mega projeler ────────────────────────────────────────────────────────────

export type PhaseRow = { index: number; name: string; cost: number; time: number; state: "done" | "building" | "next" | "future" };
export type MegaRow = {
  id: MegaId;
  name: string;
  effect: string;
  cost: number;
  time: number;
  tier: number;
  prestige: number;
  needsBranch: boolean;
  ph: number;
  done: boolean;
  book: number;
  branch: Branch | "";
  phases: PhaseRow[];
  next: { name: string; cost: number; time: number } | null;
  building: BuildRow | null;
  tierLocked: boolean;
};
export function megaRows(g: Game, now: number): MegaRow[] {
  const c = asG(g).corp;
  const builds = buildRows(g, now, ["mega"]);
  return megaIds.map((id) => {
    const s = MEGAS[id];
    const st = c.mega[id];
    const ph = st?.ph ?? 0;
    const building = builds.find((b) => b.title === s.name) ?? null;
    const phases: PhaseRow[] = MEGA_PHASES.map((p, i) => ({
      index: i,
      name: p.name,
      cost: Math.max(1, mulDiv(s.cost, p.costP, 100)),
      time: Math.max(1, Math.ceil((s.time * p.timeP) / 100)),
      state: i < ph ? "done" : i === ph ? (building ? "building" : "next") : "future",
    }));
    const np = ph < 5 ? megaPhase(c, id) : null;
    return {
      id, name: s.name, effect: s.effect, cost: s.cost, time: s.time, tier: s.tier, prestige: s.prestige, needsBranch: s.branch, ph, done: ph >= 5, book: st?.book ?? 0,
      branch: st?.branch ?? "", phases, next: np ? { name: np.name, cost: np.cost, time: np.time } : null, building, tierLocked: c.tier < s.tier,
    };
  });
}
/** Kol seçen projede ilk aşama için kol gerekir; sonraki aşamalarda kayıtlı kol kullanılır. */
export const megaBlockFor = (g: Game, id: MegaId, branch: Branch | "") => megaBlock(asG(g), id, branch);
export const megaBranches = (g: Game): Branch[] => branchIds.filter((b) => asG(g).corp.fac[b]);

// ── Raporlar ─────────────────────────────────────────────────────────────────

export const reports = {
  balance: (g: Game) => balanceSheet(g),
  income: (g: Game) => incomeStatement(g),
  valuation: (g: Game) => valuation(g),
  roi: (g: Game) => roi(g),
  workingCapital: (g: Game) => workingCapital(g),
  segments: (g: Game) => segments(g),
};
/** Nakit akışı grafiği: son 24 dönem net ve faaliyet akışı (kuruş). En az 2 dönem yoksa `ok=false`. */
export function cashFlowChart(g: Game): { ok: boolean; net: number[]; op: number[]; total: ReturnType<typeof cashFlow>; label: string } {
  const cf = cashFlow(g);
  const net = cf.rows.map((r) => r.net);
  const op = cf.rows.map((r) => r.op);
  return {
    ok: net.length >= 2,
    net,
    op,
    total: cf,
    label: cg.reports.cashLabel(net.length, moneyShort(cf.op), moneyShort(cf.capex), moneyShort(cf.disp), moneyShort(cf.net)),
  };
}
export type CostRow = { branch: Branch; name: string; material: number; labor: number; energy: number; unit: number; price: number; margin: number };
export function costRows(g: Game): CostRow[] {
  return segments(g).map((s) => {
    const unit = s.unit.material + s.unit.labor + s.unit.energy;
    return { branch: s.branch, name: branchNames[s.branch], material: s.unit.material, labor: s.unit.labor, energy: s.unit.energy, unit, price: s.price, margin: s.price > 0 ? (s.price - unit) / s.price : 0 };
  });
}

export const SELL_ROUTE: Record<string, string> = {
  parcelSell: "/arazi", fleetSell: "/lojistik", energySell: "/enerji", subSell: "/holding", stakeSell: "/rakipler", expSell: "/tesisler",
};
export type CrisisView = {
  s: CrisisStatus;
  tone: Tone;
  title: string;
  amounts: number[];
  sellable: (CrisisStatus["sellable"][number] & { route: string })[];
};
export function crisisView(g: Game): CrisisView {
  const s = crisisStatus(g);
  const max = rescueMax(asG(g));
  const min = loanProducts.kurtarma.min;
  const set = new Set<number>();
  for (const p of [25, 50, 100]) {
    const v = Math.floor((max * p) / 100);
    if (v >= min) set.add(v);
  }
  return {
    s,
    tone: s.level === 2 ? "bad" : s.level === 1 ? "accent" : "good",
    title: s.level === 2 ? cg.reports.crisisHigh : s.level === 1 ? cg.reports.crisisMid : cg.reports.crisisLow,
    amounts: [...set].sort((a, b) => a - b),
    sellable: [...s.sellable].sort((a, b) => b.proceeds - a.proceeds).map((x) => ({ ...x, route: SELL_ROUTE[x.cmd] ?? "/kurumsal" })),
  };
}
export function rescueOffer(g: Game, amount: number) {
  const q = rescueQuote(asG(g), amount);
  return { ...q, block: rescueBlock(asG(g), amount) };
}

// ── Gelişim ──────────────────────────────────────────────────────────────────

export type ResearchRow = { id: ResearchId; name: string; effect: string; lv: number; max: number; cost: number; time: number; tier: number; block: string; pending: BuildRow | null };
export function researchRows(g: Game, now: number): ResearchRow[] {
  const x = asG(g);
  const c = x.corp;
  const builds = buildRows(g, now, ["research"]);
  return researchIds.map((id) => {
    const lv = c.res[id] ?? 0;
    return {
      id, name: RESEARCH[id].name, effect: RESEARCH[id].effect, lv, max: RESEARCH_MAX, cost: researchCost(c, id), time: researchTime(c, id), tier: RESEARCH[id].tier,
      block: lv >= RESEARCH_MAX ? cg.growth.maxed : researchBlock(x, id), pending: builds.find((b) => b.title === RESEARCH[id].name) ?? null,
    };
  });
}
export type PrestigeRow = { id: PrestigeId; name: string; price: number; tier: number; points: number; effect: string; owned: boolean; pending: BuildRow | null; block: string };
export function prestigeRows(g: Game, now: number): PrestigeRow[] {
  const x = asG(g);
  const builds = buildRows(g, now, ["prestige"]);
  return prestigeIds.map((id) => {
    const owned = x.corp.prestige.includes(id);
    return {
      id, name: PRESTIGE[id].name, price: PRESTIGE[id].price, tier: PRESTIGE[id].tier, points: PRESTIGE[id].points, effect: PRESTIGE[id].effect, owned,
      pending: builds.find((b) => b.title === PRESTIGE[id].name) ?? null, block: owned ? cg.growth.owned : prestigeBlock(x, id),
    };
  });
}
/** Bütün süren yapımlar (genişletme, arsa, enerji, Ar-Ge, mega, prestij), kalan süreye göre. */
export const allBuilds = (g: Game, now: number): BuildRow[] => buildRows(g, now);
export const pct = (v: number) => "%" + tr(v * 100, 0);

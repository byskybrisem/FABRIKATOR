// Kurumsal imparatorluk ekranlarının saf görünüm modeli (React yok): kademe merdiveni, şirket değeri kalemleri,
// tesis ve genişletme satırları, arazi, lojistik, enerji, makro göstergeler ve grafik geometrisi.
// Ekranlar yalnız bunu çizer; engel metinleri çekirdek motorun engel işlevlerinden gelir (komut, arayüz, bot ortak).
import type { Game } from "../workshop.ts";
import { branchIds, branchNames, type Branch } from "../production/data.ts";
import { branchOwned } from "../production/engine.ts";
import {
  DISMANTLE_PERCENT,
  ENERGY,
  ENERGY_PRICE,
  ENERGY_RESALE,
  EARN_MULT,
  EXPANSIONS,
  FREIGHT_3PL,
  MEGAS,
  PRESTIGE,
  REGIONS,
  RESEARCH,
  TIERS,
  USES,
  VEHICLES,
  energyIds,
  expansionIds,
  regionIds,
  useIds,
  vehicleIds,
  type EnergyId,
  type ExpansionId,
  type ParcelUse,
  type RegionId,
  type TierReq,
  type VehicleId,
} from "../empire/data.ts";
import { buildSlotsFree, buildTime, capOf, expCost, expansionQuote, qualityOf, stockCap, type ExpansionQuote } from "../empire/facility.ts";
import { ENERGY_BUILD, energyBlock, energyReport, type EnergyReport } from "../empire/energy.ts";
import { dockLimit, fleetBlock, fleetCount, freightFactor, logisticsReport, type LogisticsReport } from "../empire/logistics.ts";
import { parcelBlock, parcelPrice, parcelProceeds, parcelSellBlock, parcelValue, regionCount, regionMax, parcelUseBlock as blockOfUse, parcelUseCost as costOfUse, parcelUseTime as timeOfUse } from "../empire/land.ts";
import { forecast, macro, phaseName, type Macro, type MacroEvent, type MacroPhase } from "../empire/macro.ts";
import { corpSeed, ledger, period, slotsCap, slotsUsed, type G } from "../empire/state.ts";
import { companyValue, currentTier, earningsAvg, meets, tierMetrics } from "../empire/tier.ts";
import { quoteStake, rivalValue } from "../empire/rivals.ts";
import { energySellBlock as coreEnergySellBlock, expSellBlock as coreExpSellBlock, fleetSellBlock } from "../empire/commands.ts";
import type { Build, FacMode } from "../empire/types.ts";
import { count, moneyShort } from "../design/format.ts";
import type { Tone } from "../design/tokens.ts";
import { corpOps as o } from "../i18n/corpOps.ts";
import { intlLocale, translate } from "../i18n/core.ts";
import { engineEmpire as ee } from "../i18n/engineEmpire.ts";

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const tr = (v: number, d = 1) => v.toLocaleString(intlLocale(), { minimumFractionDigits: 0, maximumFractionDigits: d });

/** Baz puan → "%12,5". */
export const bpsPct = (bps: number, digits = 1) => "%" + tr(bps / 100, digits);
/** Endeks (10000 = 1,0) → "1,05". */
export const idx = (bps: number) => (bps / 10_000).toLocaleString(intlLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** Endeksin 1,0'dan farkı → "+%5,0" / "−%3,2". */
export const idxDelta = (bps: number) => {
  const d = (bps - 10_000) / 100;
  return (d > 0 ? "+" : d < 0 ? "−" : "") + "%" + tr(Math.abs(d), 1);
};
/** Dönem: 1 dönem = 1 saat. Oturum saatinden geçerli dönem. */
export const nowPeriod = (g: Game, now: number) => Math.max(1, period(g, now));
const macroAt = (g: Game, pd: number) => macro(corpSeed(g), Math.max(1, pd));
export const macroNow = (g: Game, now: number): Macro => macroAt(g, nowPeriod(g, now));
const asG = (g: Game) => g as G;
const owned = (g: Game): Branch[] => branchIds.filter((b) => branchOwned(g, b));

// ── Kademe merdiveni ─────────────────────────────────────────────────────────

const REQ_KEYS: (keyof TierReq)[] = ["value", "produced", "profit", "employees", "factories", "tech", "rep", "share", "subs", "markets", "megas"];
export type ReqRow = { key: keyof TierReq; label: string; have: number; need: number; ratio: number; ok: boolean; haveText: string; needText: string };
export type TierState = "done" | "current" | "next" | "future";
export type TierRow = { id: number; name: string; state: TierState; perks: string[]; reqs: ReqRow[]; metCount: number; ratio: number; missing: ReqRow[] };
export type TierLadder = { tier: number; metrics: TierReq; rows: TierRow[]; next: TierRow | null; unlockedPerks: string[]; value: number };

const fmtReq = (k: keyof TierReq, v: number) => (k === "value" || k === "profit" ? moneyShort(v) : k === "share" ? bpsPct(v) : count(v));
export function reqRows(spec: TierReq, metrics: TierReq): ReqRow[] {
  const out: ReqRow[] = [];
  for (const key of REQ_KEYS) {
    const need = spec[key];
    if (need <= 0) continue;
    const have = metrics[key];
    out.push({ key, label: o.req[key], have, need, ratio: clamp01(have / need), ok: have >= need, haveText: fmtReq(key, have), needText: fmtReq(key, need) });
  }
  return out;
}
export function tierLadder(g: Game): TierLadder {
  const metrics = tierMetrics(asG(g));
  const tier = currentTier(asG(g));
  const rows: TierRow[] = TIERS.map((t) => {
    const reqs = reqRows(t.req, metrics);
    const met = reqs.filter((r) => r.ok).length;
    const state: TierState = t.id < tier ? "done" : t.id === tier ? "current" : t.id === tier + 1 ? "next" : "future";
    const ratio = state === "done" || state === "current" ? 1 : reqs.length ? reqs.reduce((s, r) => s + r.ratio, 0) / reqs.length : 1;
    return { id: t.id, name: t.name, state, perks: t.perks, reqs, metCount: met, ratio, missing: reqs.filter((r) => !r.ok) };
  });
  const unlockedPerks: string[] = [];
  for (const r of rows) if (r.id <= tier) unlockedPerks.push(...r.perks);
  return { tier, metrics, rows, next: rows.find((r) => r.state === "next") ?? null, unlockedPerks, value: metrics.value };
}
/** Kurumsal yapıya geçiş: açık/kapalı, geçilebilir mi ve kilit metni. */
export function foundState(g: Game): { on: boolean; ok: boolean; block: string } {
  const c = asG(g).corp;
  if (c.on) return { on: true, ok: false, block: o.corp.foundDone };
  if (meets(asG(g), 2)) return { on: false, ok: true, block: "" };
  const rows = reqRows(TIERS[1].req, tierMetrics(asG(g))).filter((r) => !r.ok);
  return { on: false, ok: false, block: o.corp.foundNeed(rows.map((r) => r.label + " (" + r.haveText + " / " + r.needText + ")").join(", ")) };
}

export type ValueItem = { key: "equity" | "land" | "subs" | "stakes" | "earnings"; label: string; amount: number; tone: Tone };
/** Şirket değeri kalemleri (tier.ts `companyValue` ile aynı formül; toplam her zaman motorun değeridir). */
export function valueItems(g: Game): { items: ValueItem[]; total: number } {
  const x = asG(g);
  const c = x.corp;
  const m = macroAt(g, c.pd);
  let land = 0;
  for (const p of c.parcels) if (p.own === "buy") land += parcelValue(p, c.pd, m) - p.paid;
  let subs = 0;
  let stakes = 0;
  for (const r of c.rivals) {
    if (r.status === "bagli") subs += rivalValue(r, m) - (r.paid + r.inj);
    else if (r.status === "bagimsiz" && r.own > 0) stakes += r.own * quoteStake(r, m).pps - r.paid;
  }
  const earnings = c.on ? EARN_MULT * Math.max(0, earningsAvg(x)) : 0;
  const t = (v: number): Tone => (v > 0 ? "good" : v < 0 ? "bad" : "neutral");
  const items: ValueItem[] = [
    { key: "equity", label: o.corp.valueEquity, amount: ledger.equity(g), tone: "neutral" },
    { key: "land", label: o.corp.valueLand, amount: land, tone: t(land) },
    { key: "subs", label: o.corp.valueSubs, amount: subs, tone: t(subs) },
    { key: "stakes", label: o.corp.valueStakes, amount: stakes, tone: t(stakes) },
    { key: "earnings", label: o.corp.valueEarnings, amount: Math.round(earnings), tone: t(earnings) },
  ];
  return { items, total: companyValue(x) };
}

// ── Süren yapımlar ───────────────────────────────────────────────────────────

export type BuildRow = { id: string; kind: Build["kind"]; title: string; sub: string; left: number; leftText: string };
const leftText = (n: number) => (n <= 1 ? o.fac.buildLeftOne : o.fac.buildLeft(n));
function buildTitle(g: Game, b: Build): { title: string; sub: string } {
  const c = asG(g).corp;
  switch (b.kind) {
    case "exp": {
      const i = b.key.indexOf(":");
      const br = b.key.slice(0, i) as Branch;
      const e = b.key.slice(i + 1) as ExpansionId;
      return { title: EXPANSIONS[e]?.name ?? e, sub: branchNames[br] ?? br };
    }
    case "parcel": {
      const p = c.parcels.find((x) => x.id === b.key);
      return { title: p && p.use ? USES[p.use].name : o.land.building, sub: p ? REGIONS[p.region].name : "" };
    }
    case "energy": return { title: ENERGY[b.key as EnergyId]?.name ?? b.key, sub: "" };
    case "research": return { title: RESEARCH[b.key as keyof typeof RESEARCH]?.name ?? b.key, sub: "" };
    case "mega": return { title: MEGAS[b.key as keyof typeof MEGAS]?.name ?? b.key, sub: "" };
    default: return { title: PRESTIGE[b.key as keyof typeof PRESTIGE]?.name ?? b.key, sub: "" };
  }
}
export function buildRows(g: Game, now: number, kinds?: Build["kind"][], branch?: Branch): BuildRow[] {
  const p = nowPeriod(g, now);
  const out: BuildRow[] = [];
  for (const b of asG(g).corp.builds) {
    if (kinds && !kinds.includes(b.kind)) continue;
    if (branch && b.kind === "exp" && !b.key.startsWith(branch + ":")) continue;
    const left = Math.max(0, b.done - p);
    const { title, sub } = buildTitle(g, b);
    out.push({ id: b.id, kind: b.kind, title, sub, left, leftText: leftText(left) });
  }
  return out.sort((a, b) => a.left - b.left);
}

// ── Tesisler ─────────────────────────────────────────────────────────────────

export type FacRow = {
  branch: Branch;
  name: string;
  exists: boolean;
  cap: number;
  util: number;
  quality: number;
  slotsUsed: number;
  slotsCap: number;
  stock: number;
  stockCap: number;
  staff: number;
  mode: FacMode;
  closed: boolean;
  book: number;
  lastProfit: number;
  unit: string;
};
/** Sahip olunan kolların listesi (kol seçici). */
export const facilityBranches = (g: Game): Branch[] => owned(g);
export function facilityRow(g: Game, b: Branch): FacRow {
  const x = asG(g);
  const f = x.corp.fac[b];
  const cap = f ? capOf(x, b) : 0;
  return {
    branch: b,
    name: branchNames[b],
    exists: !!f,
    cap,
    util: f && cap > 0 ? clamp01(f.last.made / cap) : 0,
    quality: f ? qualityOf(x, b) : 0,
    slotsUsed: slotsUsed(x.corp, b),
    slotsCap: slotsCap(x.corp, b),
    stock: f?.stock ?? 0,
    stockCap: f ? stockCap(x, b) : 0,
    staff: f?.staff ?? 100,
    mode: f?.mode ?? "standart",
    closed: f?.closed ?? false,
    book: f?.book ?? 0,
    lastProfit: f && f.hist.length ? f.hist[f.hist.length - 1] : 0,
    unit: "",
  };
}

export type ExpRow = {
  id: ExpansionId;
  name: string;
  group: "yatirim" | "operasyon";
  effect: string;
  lv: number;
  max: number;
  maxed: boolean;
  cost: number;
  time: number;
  slots: number;
  tier: number;
  capBefore: number;
  capAfter: number;
  capDelta: number;
  opex: number;
  profit: number;
  payback: number | null;
  /** Genişletme komutunun engeli (boş = serbest). */
  block: string;
  sellBlock: string;
  refund: number;
  pending: BuildRow | null;
};
const EXP_GROUPS: Record<"yatirim" | "operasyon", number> = { yatirim: 0, operasyon: 1 };
/** Genişletme komutu argümanı ve satır sırası: yatırım grubu önce, sonra operasyon. */
export const expOrder: ExpansionId[] = [...expansionIds].sort((a, b) => EXP_GROUPS[EXPANSIONS[a].group] - EXP_GROUPS[EXPANSIONS[b].group]);
/** Genişletme sökme engeli: tek kural kaynağı komut katmanıdır (empire/commands.ts). */
export const expSellBlock = (g: Game, b: Branch, e: ExpansionId): string => coreExpSellBlock(asG(g), b, e);
/** Sökülen son seviyenin geri alınan ve zarar yazılan tutarı. */
export function expRefund(g: Game, b: Branch, e: ExpansionId): { back: number; loss: number } {
  const f = asG(g).corp.fac[b];
  if (!f || f.lv[e] <= 0) return { back: 0, loss: 0 };
  const paid = expCost(b, e, f.lv[e] - 1);
  const back = Math.floor((paid * DISMANTLE_PERCENT) / 100);
  return { back, loss: paid - back };
}
export function expansionRows(g: Game, b: Branch, now: number): ExpRow[] {
  const x = asG(g);
  const m = macroNow(g, now);
  const f = x.corp.fac[b];
  const pend = buildRows(g, now, ["exp"], b);
  return expOrder.map((e) => {
    const spec = EXPANSIONS[e];
    const lv = f?.lv[e] ?? 0;
    const maxed = lv >= spec.max;
    const q: ExpansionQuote = expansionQuote(x, b, e, m);
    const key = EXPANSIONS[e].name;
    return {
      id: e,
      name: key,
      group: spec.group,
      effect: spec.effect,
      lv,
      max: spec.max,
      maxed,
      cost: q.cost,
      time: q.time,
      slots: spec.slots,
      tier: spec.tier,
      capBefore: q.capBefore,
      capAfter: q.capAfter,
      capDelta: q.capAfter - q.capBefore,
      opex: q.opex,
      profit: q.profit,
      payback: q.payback,
      block: q.block,
      sellBlock: expSellBlock(g, b, e),
      refund: expRefund(g, b, e).back,
      pending: pend.find((p) => p.title === key) ?? null,
    };
  });
}
export const expTime = (e: ExpansionId, lv: number) => buildTime(e, lv);

export const FAC_MODES: FacMode[] = ["standart", "ekonomik", "premium"];
export const STAFF_LEVELS = [60, 80, 100] as const;
/** Mod değiştirme engeli. */
export function modeBlock(g: Game, b: Branch, mode: FacMode): string {
  const f = asG(g).corp.fac[b];
  if (!f) return o.fac.noFacility;
  if (f.mode === mode) return o.fac.modeSame;
  if (mode === "premium" && f.lv.kalite < 1) return o.fac.modePremiumLock;
  return "";
}
export const staffBlock = (g: Game, b: Branch, staff: number) => (asG(g).corp.fac[b]?.staff === staff ? o.fac.staffSame : "");
export const modeLabel = (m: FacMode) => (m === "ekonomik" ? o.fac.modeEkonomik : m === "premium" ? o.fac.modePremium : o.fac.modeStandart);
export const modeHint = (m: FacMode) => (m === "ekonomik" ? o.fac.modeEkonomikHint : m === "premium" ? o.fac.modePremiumHint : o.fac.modeStandartHint);
export const buildSlotsLeft = (g: Game) => Math.max(0, buildSlotsFree(asG(g)));

// ── Arazi ────────────────────────────────────────────────────────────────────

export type RegionRow = {
  id: RegionId;
  name: string;
  note: string;
  tier: number;
  price: number;
  rent: number;
  apprBps: number;
  count: number;
  max: number;
  perks: string[];
  buyBlock: string;
  leaseBlock: string;
};
export function regionPerks(id: RegionId): string[] {
  const r = REGIONS[id];
  const out: string[] = [];
  if (r.freightBps) out.push(o.land.perkFreight(bpsPct(r.freightBps, 0)));
  if (r.exportBps) out.push(o.land.perkExport(bpsPct(r.exportBps, 0)));
  if (r.researchBps) out.push(o.land.perkResearch(bpsPct(r.researchBps, 0)));
  if (r.energyBps) out.push(o.land.perkEnergy(bpsPct(r.energyBps, 0)));
  return out;
}
export function regionRows(g: Game): RegionRow[] {
  const x = asG(g);
  return regionIds.map((id) => {
    const r = REGIONS[id];
    const n = regionCount(x.corp, id);
    return {
      id,
      name: r.name,
      note: r.note,
      tier: r.tier,
      price: parcelPrice(id, n),
      rent: r.rent,
      apprBps: r.apprBps,
      count: n,
      max: regionMax(x.corp, id),
      perks: regionPerks(id),
      buyBlock: parcelBlock(x, id, "buy"),
      leaseBlock: parcelBlock(x, id, "lease"),
    };
  });
}

export type UseRow = { use: ParcelUse; name: string; effect: string; cost: number; time: number; tier: number; leaseOk: boolean; block: string };
export type ParcelRow = {
  id: string;
  region: RegionId;
  regionName: string;
  own: "buy" | "lease";
  use: ParcelUse | "";
  useName: string;
  lv: number;
  branch: Branch | "";
  /** Arsa piyasa değeri (kiralıkta 0), arsa ve yapı defter değeri, toplam piyasa/defter ve fark. */
  land: number;
  paid: number;
  bbook: number;
  market: number;
  book: number;
  diff: number;
  rent: number;
  proceeds: number;
  sellBlock: string;
  constructing: boolean;
  missed: number;
  maxed: boolean;
  nextCost: number;
  nextTime: number;
};
export function parcelRows(g: Game, now: number): ParcelRow[] {
  const x = asG(g);
  const m = macroNow(g, now);
  const pd = nowPeriod(g, now);
  return x.corp.parcels.map((p) => {
    const land = parcelValue(p, pd, m);
    const next = p.use ? Math.min(2, p.lv) : 0;
    return {
      id: p.id,
      region: p.region,
      regionName: REGIONS[p.region].name,
      own: p.own,
      use: p.use,
      useName: p.use ? USES[p.use].name : o.land.empty,
      lv: p.lv,
      branch: p.branch,
      land,
      paid: p.paid,
      bbook: p.bbook,
      market: land + p.bbook,
      book: p.paid + p.bbook,
      diff: land + p.bbook - (p.paid + p.bbook),
      rent: p.own === "lease" ? REGIONS[p.region].rent : 0,
      proceeds: parcelProceeds(p, pd, m),
      sellBlock: parcelSellBlock(x, p.id),
      constructing: x.corp.builds.some((b) => b.kind === "parcel" && b.key === p.id),
      missed: p.missed,
      maxed: p.use !== "" && p.lv >= 3,
      nextCost: p.use ? costOfUse(p.use, next) : 0,
      nextTime: p.use ? timeOfUse(p.use, next) : 0,
    };
  });
}
/** Boş parsele veya mevcut yapıya uygulanabilir yapı seçenekleri (fabrika için kol `branch` ile). */
export function usesOf(g: Game, parcelId: string, branch: Branch | ""): UseRow[] {
  const p = asG(g).corp.parcels.find((q) => q.id === parcelId);
  if (!p) return [];
  const list = p.use ? [p.use] : useIds;
  return list.map((u) => {
    const lv = p.use === u ? p.lv : 0;
    return { use: u, name: USES[u].name, effect: USES[u].effect, cost: costOfUse(u, lv), time: timeOfUse(u, lv), tier: USES[u].tier, leaseOk: USES[u].leaseOk, block: blockOfUse(asG(g), parcelId, u, branch) };
  });
}
export const ownedBranches = (g: Game): Branch[] => owned(g);
export function landTotals(g: Game, now: number) {
  const rows = parcelRows(g, now);
  return {
    count: rows.length,
    market: rows.reduce((s, r) => s + r.market, 0),
    book: rows.reduce((s, r) => s + r.book, 0),
    rent: rows.reduce((s, r) => s + r.rent, 0),
  };
}

// ── Lojistik ─────────────────────────────────────────────────────────────────

export type VehicleRow = {
  id: VehicleId;
  name: string;
  price: number;
  cap: number;
  fixed: number;
  fuel: number;
  resale: number;
  tier: number;
  owned: number;
  perM3Own: number;
  buyBlock: string;
  sellBlock: string;
  refund: number;
};
/** `qty` adetlik alım/satım için engeller hesaplanır. */
export function vehicleRows(g: Game, now: number, qty = 1): VehicleRow[] {
  const x = asG(g);
  const m = macroNow(g, now);
  const en = 0.5 + (0.5 * m.energy) / 10_000;
  const ff = freightFactor(x);
  return vehicleIds.map((id) => {
    const v = VEHICLES[id];
    const have = x.corp.fleet[id] ?? 0;
    return {
      id,
      name: v.name,
      price: v.price,
      cap: v.cap,
      fixed: v.fixed,
      fuel: v.fuel,
      resale: v.resale,
      tier: v.tier,
      owned: have,
      perM3Own: Math.round((v.fixed * ff) / v.cap + v.fuel * en * ff),
      buyBlock: fleetBlock(x, id, qty),
      sellBlock: fleetSellBlock(x, id, qty),
      refund: Math.floor((v.price * v.resale) / 100),
    };
  });
}
export type LogisticsView = {
  report: LogisticsReport;
  perM3Third: number;
  /** Tasarruf yüzdesi (tam sayı); negatifse filo pahalı. */
  savingPct: number;
  fleetCount: number;
  docks: number;
  hubs: { id: string; region: string; lv: number }[];
  hubLevels: number;
  logiLevels: number;
};
export function logisticsView(g: Game, now: number): LogisticsView {
  const x = asG(g);
  const m = macroNow(g, now);
  const r = logisticsReport(x);
  const en = 0.5 + (0.5 * m.energy) / 10_000;
  const hubs = x.corp.parcels.filter((p) => p.use === "dagitim").map((p) => ({ id: p.id, region: REGIONS[p.region].name, lv: p.lv }));
  let logi = 0;
  for (const b of branchIds) logi += x.corp.fac[b]?.lv.lojistik ?? 0;
  return {
    report: r,
    perM3Third: Math.round(FREIGHT_3PL * en * freightFactor(x)),
    savingPct: r.allThird > 0 ? Math.round((r.saving * 100) / r.allThird) : 0,
    fleetCount: fleetCount(x.corp),
    docks: dockLimit(x),
    hubs,
    hubLevels: hubs.reduce((s, h) => s + h.lv, 0),
    logiLevels: logi,
  };
}

// ── Enerji ───────────────────────────────────────────────────────────────────

export type EnergySource = { key: "solar" | "wind" | "plant" | "grid"; label: string; kwh: number; share: number };
export type EnergyView = {
  report: EnergyReport;
  sources: EnergySource[];
  gridPrice: number;
  solarParcels: number;
  solarLv: number;
  windParcels: number;
  windLv: number;
  renewNow: number;
};
export function energyView(g: Game, now: number): EnergyView {
  const x = asG(g);
  const m = macroNow(g, now);
  const e = energyReport(x);
  const renew = Math.max(0, e.demand - e.plant - e.grid);
  const sw = e.solar + e.wind;
  const solarK = sw > 0 ? Math.round((renew * e.solar) / sw) : 0;
  const parts: [EnergySource["key"], string, number][] = [
    ["solar", o.energy.solar, solarK],
    ["wind", o.energy.wind, renew - solarK],
    ["plant", o.energy.plant, e.plant],
    ["grid", o.energy.grid, e.grid],
  ];
  const sources = parts.map(([key, label, kwh]) => ({ key, label, kwh, share: e.demand > 0 ? kwh / e.demand : 0 }));
  const sol = x.corp.parcels.filter((p) => p.use === "gunes" && p.lv > 0);
  const win = x.corp.parcels.filter((p) => p.use === "ruzgar" && p.lv > 0);
  return {
    report: e,
    sources,
    gridPrice: Math.round((ENERGY_PRICE * m.energy) / 10_000),
    solarParcels: sol.length,
    solarLv: sol.reduce((s, p) => s + p.lv, 0),
    windParcels: win.length,
    windLv: win.reduce((s, p) => s + p.lv, 0),
    renewNow: e.solar + e.wind,
  };
}
export type EnergyRow = {
  id: EnergyId;
  name: string;
  effect: string;
  price: number;
  tier: number;
  max: number;
  have: number;
  pending: number;
  time: number;
  maint: number;
  kwh: number;
  block: string;
  sellBlock: string;
  refund: number;
};
/** Enerji yatırımı satış engeli: tek kural kaynağı komut katmanıdır. */
export const energySellBlock = (g: Game, id: EnergyId): string => coreEnergySellBlock(asG(g), id);
export function energyRows(g: Game): EnergyRow[] {
  const x = asG(g);
  return energyIds.map((id) => {
    const s = ENERGY[id];
    return {
      id,
      name: s.name,
      effect: s.effect,
      price: s.price,
      tier: s.tier,
      max: s.max,
      have: x.corp.energy[id] ?? 0,
      pending: x.corp.builds.filter((b) => b.kind === "energy" && b.key === id).length,
      time: ENERGY_BUILD[id],
      maint: s.maint,
      kwh: s.kwh,
      block: energyBlock(x, id),
      sellBlock: energySellBlock(g, id),
      refund: Math.floor((s.price * ENERGY_RESALE) / 100),
    };
  });
}

// ── Ekonomi ──────────────────────────────────────────────────────────────────

export type Trend = "up" | "down" | "flat";
export type Indicator = { key: string; label: string; value: string; delta: string; trend: Trend; tone: Tone; hint: string };
const avg = (m: Macro, rec: Record<Branch, number>) => Math.round(branchIds.reduce((s, b) => s + rec[b], 0) / branchIds.length);
const trendOf = (a: number, b: number): Trend => (a > b ? "up" : a < b ? "down" : "flat");
const trendWord = (t: Trend) => (t === "up" ? o.eco.trendUp : t === "down" ? o.eco.trendDown : o.eco.trendFlat);
export const trendText = trendWord;
export function indicators(g: Game, now: number): Indicator[] {
  const pd = nowPeriod(g, now);
  const m = macroAt(g, pd);
  const p = macroAt(g, pd - 1);
  const mk = (key: string, label: string, hint: string, cur: number, prev: number, value: string, goodUp: boolean | null): Indicator => {
    const trend = trendOf(cur, prev);
    const tone: Tone = trend === "flat" || goodUp === null ? "neutral" : (trend === "up") === goodUp ? "good" : "bad";
    return { key, label, value, delta: trendWord(trend), trend, tone, hint };
  };
  const d = avg(m, m.demand);
  const i = avg(m, m.infl);
  return [
    mk("demand", o.eco.demand, o.eco.demandHint, d, avg(p, p.demand), pctText(Math.round(d / 100)), true),
    mk("infl", o.eco.inflation, o.eco.inflationHint, i, avg(p, p.infl), idxDelta(i), false),
    mk("energy", o.eco.energy, o.eco.energyHint, m.energy, p.energy, "×" + idx(m.energy), false),
    mk("wage", o.eco.wage, o.eco.wageHint, m.wage, p.wage, "×" + idx(m.wage), false),
    mk("rate", o.eco.rate, o.eco.rateHint, m.rate, p.rate, "×" + idx(m.rate), false),
    mk("fx", o.eco.fx, o.eco.fxHint, m.fx, p.fx, idx(m.fx), null),
    mk("export", o.eco.exportDemand, o.eco.exportHint, m.exportDemand, p.exportDemand, "×" + idx(m.exportDemand), true),
  ];
}
export function phaseView(g: Game, now: number): { phase: MacroPhase; name: string; hint: string; cycle: number; tone: Tone; pd: number } {
  const m = macroNow(g, now);
  return { phase: m.phase, name: phaseName(m.phase), hint: o.eco.phaseHint[m.phase], cycle: m.cycle, tone: m.phase === "buyume" ? "good" : m.phase === "durgunluk" ? "bad" : "accent", pd: m.pd };
}
export type BranchMacroRow = { branch: Branch; name: string; mine: boolean; demand: string; infl: string; price: string; demandTone: Tone };
export function branchMacroRows(g: Game, now: number): BranchMacroRow[] {
  const m = macroNow(g, now);
  return branchIds
    .map((b) => ({ branch: b, name: branchNames[b], mine: branchOwned(g, b), demand: "%" + Math.round(m.demand[b] / 100), infl: idxDelta(m.infl[b]), price: idxDelta(m.price[b]), demandTone: (m.demand[b] >= 10_500 ? "good" : m.demand[b] <= 9_500 ? "bad" : "neutral") as Tone }))
    .sort((a, b) => Number(b.mine) - Number(a.mine));
}

export const FORECAST_N = 48;
export type ForecastMetric = "demand" | "energy" | "fx" | "rate";
export const FORECAST_METRICS: ForecastMetric[] = ["demand", "energy", "fx", "rate"];
export const metricName = (k: ForecastMetric) => (k === "demand" ? o.eco.metricDemand : k === "energy" ? o.eco.metricEnergy : k === "fx" ? o.eco.metricFx : o.eco.metricRate);
export type ForecastChart = {
  metric: ForecastMetric;
  /** Şimdiki dönem + 48 dönem; değerler endeks (1,0 = baz). */
  values: number[];
  phases: MacroPhase[];
  bands: { from: number; to: number; phase: MacroPhase }[];
  min: number;
  max: number;
  first: number;
  last: number;
  label: string;
};
export function forecastChart(g: Game, now: number, metric: ForecastMetric, n = FORECAST_N): ForecastChart {
  const pd = nowPeriod(g, now);
  const seed = corpSeed(g);
  const cur = macroAt(g, pd);
  const rows = forecast(seed, pd, n);
  const curRow = { demand: avg(cur, cur.demand), energy: cur.energy, fx: cur.fx, rate: cur.rate };
  const pick = (r: { demand: number; energy: number; fx: number; rate: number }) => r[metric];
  const values = [pick(curRow) / 10_000, ...rows.map((r) => pick(r) / 10_000)];
  const phases: MacroPhase[] = [cur.phase, ...rows.map((r) => r.phase)];
  const bands: ForecastChart["bands"] = [];
  let start = 0;
  for (let i = 1; i <= phases.length; i++) {
    if (i === phases.length || phases[i] !== phases[start]) {
      if (phases[start] !== "dengeli") bands.push({ from: start, to: i - 1, phase: phases[start] });
      start = i;
    }
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const f = (v: number) => (metric === "demand" ? pctText(Math.round(v * 100)) : "×" + v.toLocaleString(intlLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  return {
    metric,
    values,
    phases,
    bands,
    min,
    max,
    first: values[0],
    last: values[values.length - 1],
    label: o.eco.metricLabel(metricName(metric), f(values[0]), f(values[values.length - 1]), f(min), f(max)),
  };
}
export const forecastFormat = (metric: ForecastMetric) => (v: number) =>
  metric === "demand" ? pctText(Math.round(v * 100)) : "×" + v.toLocaleString(intlLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Yüzde metni (dile göre "%25" / "25%"). */
const pctText = (n: number) => translate("fmt.percent", { value: String(n) });

export type EventRow = {
  key: string;
  kind: MacroEvent["kind"];
  label: string;
  branch: Branch | "";
  state: "active" | "upcoming";
  start: number;
  end: number;
  /** Başlamasına ve bitmesine kalan dönem. */
  startsIn: number;
  endsIn: number;
  timeText: string;
  impact: string;
  advice: string;
  scope: "mine" | "all" | "other";
  scopeText: string;
  tone: Tone;
};
export function eventRows(g: Game, now: number): EventRow[] {
  const pd = nowPeriod(g, now);
  const m = macroAt(g, pd);
  const rows: EventRow[] = [];
  const add = (e: MacroEvent, state: EventRow["state"]) => {
    const down = e.kind === "kurSoku" && e.label === ee.macro.event.kurYukselis;
    const ik = e.kind === "kurSoku" ? (down ? "kurSokuDown" : "kurSokuUp") : e.kind;
    const scope: EventRow["scope"] = e.branch ? (branchOwned(g, e.branch) ? "mine" : "other") : "all";
    const good = e.kind === "ihracatPatlamasi";
    rows.push({
      key: e.kind + ":" + e.start,
      kind: e.kind,
      label: e.label,
      branch: e.branch,
      state,
      start: e.start,
      end: e.end,
      startsIn: Math.max(0, e.start - pd),
      endsIn: Math.max(0, e.end - pd),
      timeText: state === "active" ? o.eco.eventEnds(Math.max(0, e.end - pd)) : o.eco.eventStarts(Math.max(0, e.start - pd)),
      impact: o.eco.impact[ik as keyof typeof o.eco.impact],
      advice: o.eco.advice[ik as keyof typeof o.eco.advice],
      scope,
      scopeText: scope === "mine" ? o.eco.eventMine : scope === "all" ? o.eco.eventAll : o.eco.eventOther,
      tone: good ? "good" : scope === "other" ? "neutral" : "bad",
    });
  };
  for (const e of m.events) add(e, "active");
  for (const e of m.upcoming) add(e, "upcoming");
  return rows;
}

// ── Grafik geometrisi (saf; charts.tsx çizer) ────────────────────────────────

/** Okunabilir eksen: [lo, hi] aralığını güzel adımlarla genişletir. */
export function niceTicks(lo: number, hi: number, want = 4): { ticks: number[]; min: number; max: number } {
  let a = Number.isFinite(lo) ? lo : 0;
  let b = Number.isFinite(hi) ? hi : a + 1;
  if (b < a) [a, b] = [b, a];
  if (b - a < 1e-9) {
    const pad = Math.abs(a) > 0 ? Math.abs(a) * 0.1 : 1;
    a -= pad;
    b += pad;
  }
  const raw = (b - a) / Math.max(1, want);
  const mag = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / mag;
  const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * mag;
  const min = Math.floor(a / step + 1e-9) * step;
  const max = Math.ceil(b / step - 1e-9) * step;
  const ticks: number[] = [];
  for (let v = min, i = 0; v <= max + step / 2 && i < 12; v += step, i++) ticks.push(Math.round(v / step) * step);
  return { ticks, min: ticks[0], max: ticks[ticks.length - 1] };
}
export type Pt = { x: number; y: number };
/** Değerleri [0,w]×[0,h] alanına yerleştirir (y yukarı doğru artar, ekranda ters). */
export function plotPoints(values: number[], w: number, h: number, min: number, max: number): Pt[] {
  const n = values.length;
  const span = max - min || 1;
  return values.map((v, i) => ({ x: n <= 1 ? w / 2 : (i / (n - 1)) * w, y: h - ((v - min) / span) * h }));
}
const r2 = (v: number) => Math.round(v * 100) / 100;
export const linePath = (pts: Pt[]) => pts.map((p, i) => (i ? "L" : "M") + r2(p.x) + " " + r2(p.y)).join(" ");
export const areaPath = (pts: Pt[], baseY: number) =>
  pts.length ? linePath(pts) + " L" + r2(pts[pts.length - 1].x) + " " + r2(baseY) + " L" + r2(pts[0].x) + " " + r2(baseY) + " Z" : "";
/** Yığılmış çubuk: değerleri 0..1 paylara çevirir (toplam 0 ise hepsi 0). */
export function stackShares(values: number[]): number[] {
  const t = values.reduce((s, v) => s + Math.max(0, v), 0);
  return values.map((v) => (t > 0 ? Math.max(0, v) / t : 0));
}


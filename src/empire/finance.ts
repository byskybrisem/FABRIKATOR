// Finans raporları ve yatırım merkezi verisi (docs/EMPIRE.md bölüm 16). Hepsi saf ve yalnız okur.
// Değişmezler: bilanço toplamı = assets(g); gelir tablosu net kârı = profit(g).
import {
  CAPITAL,
  DAY,
  assets,
  debt,
  equity,
  nextInstallment,
  profit,
  stockValue,
  type Game,
} from "../workshop.ts";
import { rewardTotal } from "../milestones.ts";
import { bookValue } from "../exchange.ts";
import { industrialValue } from "../industry.ts";
import { netOf, netValue, branchOwned } from "../production/engine.ts";
import { branchIds, type Branch } from "../production/data.ts";
import {
  CERTS,
  EARN_MULT,
  ENERGY,
  EXPANSIONS,
  FAC,
  HIST,
  HQ_COST,
  MARKETS,
  MEGAS,
  PERIOD_MS,
  PRESTIGE,
  REGIONS,
  RESEARCH,
  RIVALS,
  SHARES,
  SUB_SALE_PERCENT,
  USES,
  VEHICLES,
  certIds,
  energyIds,
  expansionIds,
  marketIds,
  megaIds,
  prestigeIds,
  regionIds,
  researchIds,
  useIds,
  vehicleIds,
  type CertId,
  type EnergyId,
  type ExpansionId,
  type MarketId,
  type MegaId,
  type ParcelUse,
  type PrestigeId,
  type RegionId,
  type ResearchId,
  type RivalId,
  type VehicleId,
} from "./data.ts";
import {
  certBlock,
  expSellBlock,
  holdingBlock,
  loanRestructureBlock,
  marketBlock,
  megaBlock,
  megaPhase,
  prestigeBlock,
  rescueBlock,
  rescueMax,
  researchBlock,
  researchCost,
  tl,
  type CmdArg,
} from "./commands.ts";
import { energyReport, energyBlock, energyMaint } from "./energy.ts";
import { aggOf, capOf, expBlock, expCost, expansionQuote, facOpex, unitCosts, unitPrice } from "./facility.ts";
import { parcelBlock, parcelPrice, parcelProceeds, parcelSellBlock, parcelValue, regionCount, parcelUseBlock, parcelUseCost } from "./land.ts";
import { fleetBlock, fleetFixed, logisticsReport } from "./logistics.ts";
import { macro } from "./macro.ts";
import { mulDiv } from "./money.ts";
import { quoteStake, rivalAsset, rivalValue, reservation, stakeBlock, takeoverBlock } from "./rivals.ts";
import { earningsAvg } from "./tier.ts";
import { corpSeed, type G } from "./state.ts";
import type { CorpCommand, PeriodFlow } from "./types.ts";
import { engineEmpire as E } from "../i18n/engineEmpire.ts";

export type Line = { id: string; label: string; amount: number };
const L = (id: string, label: string, amount: number): Line => ({ id, label, amount });
const sum = (xs: Line[]) => xs.reduce((s, x) => s + x.amount, 0);
const mac = (g: G) => macro(corpSeed(g), Math.max(1, g.corp.pd));
const total = (xs: number[]) => xs.reduce((s, x) => s + x, 0);

// ── Bilanço ─────────────────────────────────────────────────────────────────────

export type BalanceSheet = {
  assets: Line[];
  totalAssets: number;
  liabilities: Line[];
  totalLiabilities: number;
  equity: Line[];
  totalEquity: number;
  /** Borç + özkaynak (= totalAssets). */
  total: number;
};
export function balanceSheet(game: Game): BalanceSheet {
  const g = game as G;
  const c = g.corp;
  let facBook = 0;
  let facStock = 0;
  for (const b of branchIds) {
    const f = c.fac[b];
    if (f) {
      facBook += f.book;
      facStock += f.cost;
    }
  }
  let land = 0;
  let buildings = 0;
  for (const p of c.parcels) {
    land += p.paid;
    buildings += p.bbook;
  }
  let megaBook = 0;
  for (const k of Object.keys(c.mega) as MegaId[]) megaBook += c.mega[k]?.book ?? 0;
  let subs = 0;
  let stakes = 0;
  for (const r of c.rivals) {
    if (r.status === "bagli") subs += r.paid + r.inj;
    else stakes += r.paid + r.inj;
  }
  const a: Line[] = [
    L("cash", E.fin.cash, g.cash),
    L("bank", E.fin.bank, g.bank),
    L("stock", E.fin.stock, stockValue(g)),
    L("wip", E.fin.wip, g.wip),
    L("plants", E.fin.plants, industrialValue(g.plants)),
    L("portfolio", E.fin.portfolio, bookValue(g.portfolio)),
    L("invest", E.fin.invest, g.investment),
    L("net", E.fin.net, netValue(netOf(g))),
    L("facBook", E.fin.facBook, facBook),
    L("facStock", E.fin.facStock, facStock),
    L("land", E.fin.land, land),
    L("buildings", E.fin.buildings, buildings),
    L("fleet", E.fin.fleet, c.fbook),
    L("energy", E.fin.energy, c.ebook),
    L("hq", E.fin.hq, c.hqbook),
    L("mega", E.fin.mega, megaBook),
    L("prestige", E.fin.prestige, c.pbook),
    L("subs", E.fin.subs, subs),
    L("stakes", E.fin.stakes, stakes),
  ];
  const liab: Line[] = [L("loans", E.fin.loans, debt(g))];
  const eq: Line[] = [
    L("capital", E.fin.capital, CAPITAL),
    L("profit", E.fin.profit, profit(g)),
    L("grants", E.fin.grants, g.grants),
  ];
  const tl_ = sum(liab);
  const te = sum(eq);
  return { assets: a, totalAssets: sum(a), liabilities: liab, totalLiabilities: tl_, equity: eq, totalEquity: te, total: tl_ + te };
}

// ── Gelir tablosu ───────────────────────────────────────────────────────────────

export type IncomeSection = { id: string; title: string; lines: Line[]; total: number };
export type IncomeStatement = { sections: IncomeSection[]; net: number };
/** Gelirler artı, giderler eksi işaretlidir. */
export function incomeStatement(game: Game): IncomeStatement {
  const g = game as G;
  const l = g.corp.pl;
  const sec = (id: string, title: string, lines: Line[]): IncomeSection => ({ id, title, lines, total: sum(lines) });
  const sections = [
    sec("atolye", E.fin.secWorkshop, [
      L("income", E.fin.income, g.income),
      L("cogs", E.fin.cogs, -g.cogs),
      L("tax", E.fin.tax, -g.tax),
      L("freight", E.fin.freight, -g.freight),
      L("wages", E.fin.wages, -g.wages),
      L("penalties", E.fin.penalties, -g.penalties),
      L("writeoffs", E.fin.writeoffs, -g.writeoffs),
      L("maintenance", E.fin.maintenance, -g.maintenance),
    ]),
    sec("kurumsal", E.fin.secCorp, [
      L("rev", E.fin.rev, l.rev),
      L("con", E.fin.con, l.con),
      L("exp", E.fin.exp, l.exp),
      L("cogs", E.fin.cogs, -l.cogs),
      L("tax", E.fin.taxCustoms, -l.tax),
      L("opex", E.fin.opex, -l.opex),
      L("logi", E.fin.logi, -l.logi),
      L("rent", E.fin.rent, -l.rent),
      L("emaint", E.fin.emaint, -l.emaint),
      L("esale", E.fin.esale, l.esale),
      L("res", E.fin.res, -l.res),
      L("cert", E.fin.cert, -l.cert),
      L("restr", E.fin.restr, -l.restr),
      L("pen", E.fin.pen, -l.pen),
    ]),
    sec("yatirim", E.fin.secInvest, [
      L("div", E.fin.div, l.div),
      L("gain", E.fin.gain, l.gain),
      L("loss", E.fin.loss, -l.loss),
      L("dividends", E.fin.dividends, g.dividends),
      L("tradingIncome", E.fin.tradingIncome, g.tradingIncome),
      L("tradingCost", E.fin.tradingCost, -g.tradingCost),
    ]),
    sec("finans", E.fin.secFinance, [
      L("interest", E.fin.interest, -g.interest),
      L("lateFees", E.fin.lateFees, -g.lateFees),
      L("interestIncome", E.fin.interestIncome, g.interestIncome),
    ]),
    sec("odul", E.fin.rewards, [L("rewards", E.fin.rewards, rewardTotal(g.claimed))]),
  ];
  return { sections, net: sections.reduce((s, x) => s + x.total, 0) };
}

// ── Nakit akışı ─────────────────────────────────────────────────────────────────

export type CashFlow = {
  rows: (PeriodFlow & { net: number })[];
  op: number;
  capex: number;
  disp: number;
  net: number;
};
/** Son 24 dönem: faaliyet (işaretli), yatırım harcaması, varlık satışı tahsilatı; net = faaliyet − yatırım + satış. */
export function cashFlow(game: Game): CashFlow {
  const rows = (game as G).corp.flow.map((f) => ({ ...f, net: f.op - f.capex + f.disp }));
  const op = total(rows.map((x) => x.op));
  const capex = total(rows.map((x) => x.capex));
  const disp = total(rows.map((x) => x.disp));
  return { rows, op, capex, disp, net: op - capex + disp };
}

// ── Sektör bölümleri ────────────────────────────────────────────────────────────

export type Segment = {
  branch: Branch;
  cap: number;
  /** Son dönem kapasite kullanımı ve pazar payı (baz puan). */
  util: number;
  share: number;
  last: number;
  profit24: number;
  price: number;
  /** Birim maliyet dağılımı (kuruş): malzeme, işçilik, enerji. */
  unit: { material: number; labor: number; energy: number };
  closed: boolean;
};
export function segments(game: Game): Segment[] {
  const g = game as G;
  const c = g.corp;
  const m = mac(g);
  const a = aggOf(c);
  const out: Segment[] = [];
  for (const b of branchIds) {
    const f = c.fac[b];
    if (!f) continue;
    const cap = capOf(g, b, a);
    const k = c.mkt[b];
    const u = unitCosts(g, b, m, a);
    out.push({
      branch: b,
      cap,
      util: cap > 0 ? Math.min(10_000, Math.floor((f.last.made * 10_000) / cap)) : 0,
      share: k && k.d > 0 ? Math.floor((k.p * 10_000) / k.d) : 0,
      last: f.hist.length ? f.hist[f.hist.length - 1] : 0,
      profit24: total(f.hist),
      price: unitPrice(g, b, m),
      unit: { material: u.material, labor: u.labor, energy: Math.round((u.kwh * 300 * m.energy) / 10_000) },
      closed: f.closed,
    });
  }
  return out;
}

// ── İşletme sermayesi ───────────────────────────────────────────────────────────

export type WorkingCapital = {
  current: Line[];
  currentTotal: number;
  /** Önümüzdeki 24 dönemde vadesi gelen kredi ödemeleri (anapara + planlı faiz). */
  shortDebt: number;
  net: number;
  /** Cari oran (baz puan; borç yoksa null). */
  ratio: number | null;
};
export function workingCapital(game: Game): WorkingCapital {
  const g = game as G;
  const c = g.corp;
  let facStock = 0;
  for (const b of branchIds) facStock += c.fac[b]?.cost ?? 0;
  const cur: Line[] = [
    L("cash", E.fin.cash, g.cash),
    L("bank", E.fin.bank, g.bank),
    L("stock", E.fin.stock, stockValue(g)),
    L("wip", E.fin.wip, g.wip),
    L("plants", E.fin.plantsShort, industrialValue(g.plants)),
    L("net", E.fin.netShort, netValue(netOf(g))),
    L("facStock", E.fin.facStock, facStock),
  ];
  const days = Math.floor((HIST * PERIOD_MS) / DAY);
  let shortDebt = 0;
  for (const ln of g.loans) {
    const n = Math.min(ln.left, days);
    const all = ln.balance + ln.interestLeft;
    shortDebt += n >= ln.left ? all : Math.floor((all * n) / ln.left);
  }
  const ct = sum(cur);
  return { current: cur, currentTotal: ct, shortDebt, net: ct - shortDebt, ratio: shortDebt > 0 ? Math.floor((ct * 10_000) / shortDebt) : null };
}

// ── Yatırım getirisi ────────────────────────────────────────────────────────────

export type RoiRow = {
  id: string;
  name: string;
  /** Defter değeri ve piyasa değeri (kuruş). */
  book: number;
  market: number;
  /** Son 24 dönemde bu yatırımın getirisi (tahmini; kuruş) ve geri dönüş süresi (dönem; getiri ≤ 0 ise null). */
  profit24: number;
  payback: number | null;
};
const payback = (book: number, profit24: number) => (profit24 > 0 ? Math.ceil((book * HIST) / profit24) : null);
export function roi(game: Game): RoiRow[] {
  const g = game as G;
  const c = g.corp;
  const m = mac(g);
  const row = (id: string, name: string, book: number, market: number, profit24: number): RoiRow => ({ id, name, book, market, profit24, payback: payback(book, profit24) });
  let facBook = 0;
  let facProfit = 0;
  for (const b of branchIds) {
    const f = c.fac[b];
    if (f) {
      facBook += f.book;
      facProfit += total(f.hist);
    }
  }
  let land = 0;
  let landMarket = 0;
  for (const p of c.parcels) {
    land += p.paid + p.bbook;
    landMarket += parcelValue(p, c.pd, m) + p.bbook;
  }
  let subBook = 0;
  let subValue = 0;
  let subProfit = 0;
  let stakeBook = 0;
  let stakeValue = 0;
  for (const r of c.rivals) {
    if (r.status === "bagli") {
      subBook += r.paid + r.inj;
      subValue += rivalValue(r, m);
      subProfit += total(r.hist);
    } else if (r.own > 0) {
      stakeBook += r.paid;
      stakeValue += r.own * quoteStake(r, m).bid;
    }
  }
  let megaBook = 0;
  for (const k of Object.keys(c.mega) as MegaId[]) megaBook += c.mega[k]?.book ?? 0;
  const lr = logisticsReport(g);
  const er = energyReport(g);
  return [
    row("fac", E.fin.facExp, facBook, facBook, facProfit),
    row("land", E.fin.landBuildings, land, landMarket, 0),
    row("fleet", E.fin.fleet, c.fbook, c.fbook, Math.max(0, lr.saving) * HIST),
    row("energy", E.fin.energy, c.ebook, c.ebook, Math.max(0, er.saving) * HIST),
    row("subs", E.fin.subs, subBook, subValue, subProfit),
    row("stakes", E.fin.stakes, stakeBook, stakeValue, 0),
    row("hq", E.fin.hqMega, c.hqbook + megaBook, c.hqbook + megaBook, 0),
    row("prestige", E.fin.prestigeShort, c.pbook, c.pbook, 0),
  ];
}

// ── Konsolide ───────────────────────────────────────────────────────────────────

export type ConsolidatedRow = { id: string; name: string; revenue: number; profit24: number; assets: number; debt: number };
export type Consolidated = { parent: ConsolidatedRow; subs: ConsolidatedRow[]; total: ConsolidatedRow };
export function consolidated(game: Game): Consolidated {
  const g = game as G;
  const c = g.corp;
  const m = mac(g);
  const l = c.pl;
  const parent: ConsolidatedRow = {
    id: "ana", name: E.fin.parent, revenue: g.income + l.rev + l.con + l.exp, profit24: total(branchIds.map((b) => total(c.fac[b]?.hist ?? []))),
    assets: assets(g), debt: debt(g),
  };
  const subs: ConsolidatedRow[] = [];
  let heldBook = 0;
  for (const r of c.rivals) {
    if (r.status !== "bagli") continue;
    heldBook += r.paid + r.inj;
    subs.push({
      id: r.id, name: RIVALS[r.id].name, revenue: mulDiv(r.sold * FAC[r.branch].price, m.price[r.branch], 10_000),
      profit24: total(r.hist), assets: rivalAsset(r) + r.cash, debt: r.debt,
    });
  }
  // Konsolidasyon: ana şirketteki defter yatırımı yerine bağlı şirketlerin varlık ve borçları.
  const tot: ConsolidatedRow = {
    id: "toplam", name: E.fin.consolidated, revenue: parent.revenue + total(subs.map((x) => x.revenue)),
    profit24: parent.profit24 + total(subs.map((x) => x.profit24)),
    assets: parent.assets - heldBook + total(subs.map((x) => x.assets)), debt: parent.debt + total(subs.map((x) => x.debt)),
  };
  return { parent, subs, total: tot };
}

// ── Değerleme ───────────────────────────────────────────────────────────────────

export type Valuation = { lines: Line[]; total: number };
/** Şirket değeri kalemleri (tier.ts companyValue ile aynı formül). */
export function valuation(game: Game): Valuation {
  const g = game as G;
  const c = g.corp;
  const m = mac(g);
  let land = 0;
  for (const p of c.parcels) if (p.own === "buy") land += parcelValue(p, c.pd, m) - p.paid;
  let subs = 0;
  let stakes = 0;
  for (const r of c.rivals) {
    if (r.status === "bagli") subs += rivalValue(r, m) - (r.paid + r.inj);
    else if (r.status === "bagimsiz" && r.own > 0) stakes += r.own * quoteStake(r, m).pps - r.paid;
  }
  const earn = c.on ? EARN_MULT * Math.max(0, earningsAvg(g)) : 0;
  const lines = [
    L("equity", E.fin.equity, equity(g)),
    L("land", E.fin.landGain, land),
    L("subs", E.fin.subsGap, subs),
    L("stakes", E.fin.stakesGap, stakes),
    L("earn", E.fin.earn, earn),
  ];
  return { lines, total: Math.max(0, Math.round(sum(lines))) };
}

// ── Yatırım merkezi ─────────────────────────────────────────────────────────────

export type InvestCategory = "yatirim" | "operasyon" | "stratejik" | "prestij";
export type InvestOption = {
  id: string;
  category: InvestCategory;
  name: string;
  /** Bedel (kuruş); gider olan kalemlerde de aynı alan. */
  cost: number;
  /** Boş = yapılabilir; aksi Türkçe engel metni. */
  block: string;
  /** Tahmini geri dönüş (dönem), bilinmiyorsa null. */
  payback: number | null;
  /** Uygulayan komut ve bağımsız değişkeni (arayüz/bot doğrudan `advance` ile çalıştırır). */
  cmd: CorpCommand;
  arg: CmdArg;
};
const branchNames = (): Record<Branch, string> => ({
  furniture: E.branch.furniture, textile: E.branch.textile, plastics: E.branch.plastics, food: E.branch.food, fashion: E.branch.fashion,
  metal: E.branch.metal, building: E.branch.building, electronics: E.branch.electronics, automotive: E.branch.automotive,
});
/** Oyuncunun yapabileceği ve kilitli bütün yatırımlar; her biri `block` ile yapılabilirliğini söyler. */
export function investmentOptions(game: Game): InvestOption[] {
  const g = game as G;
  const c = g.corp;
  const m = mac(g);
  const out: InvestOption[] = [];
  const add = (o: InvestOption) => out.push(o);

  for (const b of branchIds) {
    if (!branchOwned(g, b)) continue;
    for (const e of expansionIds as ExpansionId[]) {
      const spec = EXPANSIONS[e];
      const lv = c.fac[b]?.lv[e] ?? 0;
      if (c.on && lv >= spec.max) continue;
      const q = c.on && c.fac[b] ? expansionQuote(g, b, e, m) : null;
      add({
        id: `exp:${b}:${e}`, category: spec.group, name: E.fin.opt.exp(branchNames()[b], spec.name, lv + 1), cost: expCost(b, e, lv),
        block: expBlock(g, b, e), payback: q?.payback ?? null, cmd: "expBuild", arg: { branch: b, exp: e },
      });
    }
  }
  for (const r of regionIds as RegionId[]) {
    add({
      id: `parcel:${r}`, category: "yatirim", name: E.fin.opt.parcelBuy(REGIONS[r].name), cost: parcelPrice(r, regionCount(c, r)),
      block: parcelBlock(g, r, "buy"), payback: null, cmd: "parcelBuy", arg: { region: r },
    });
    add({
      id: `lease:${r}`, category: "operasyon", name: E.fin.opt.parcelLease(REGIONS[r].name), cost: REGIONS[r].rent,
      block: parcelBlock(g, r, "lease"), payback: null, cmd: "parcelLease", arg: { region: r },
    });
  }
  for (const p of c.parcels) {
    const uses: ParcelUse[] = p.use === "" ? (useIds as ParcelUse[]) : [p.use];
    for (const u of uses) {
      if (p.lv >= 3) continue;
      const branch = u === "fabrika" ? (p.branch || branchIds.find((b) => branchOwned(g, b)) || "") : "";
      add({
        id: `build:${p.id}:${u}`, category: "yatirim", name: E.fin.opt.parcelUse(REGIONS[p.region].name, USES[u].name), cost: parcelUseCost(u, p.lv),
        block: parcelUseBlock(g, p.id, u, branch), payback: null, cmd: "parcelBuild", arg: { parcel: p.id, use: u, branch: branch || undefined },
      });
    }
  }
  for (const v of vehicleIds as VehicleId[]) {
    add({ id: `fleet:${v}`, category: "yatirim", name: E.fin.opt.fleet(VEHICLES[v].name), cost: VEHICLES[v].price, block: fleetBlock(g, v, 1), payback: null, cmd: "fleetBuy", arg: { vehicle: v, qty: 1 } });
  }
  for (const e of energyIds as EnergyId[]) {
    add({ id: `energy:${e}`, category: "yatirim", name: ENERGY[e].name, cost: ENERGY[e].price, block: energyBlock(g, e), payback: null, cmd: "energyBuild", arg: { energy: e } });
  }
  for (const r of researchIds as ResearchId[]) {
    add({
      id: `research:${r}`, category: "operasyon", name: E.fin.opt.research(RESEARCH[r].name), cost: researchCost(c, r),
      block: researchBlock(g, r), payback: null, cmd: "research", arg: { research: r },
    });
  }
  for (const id of certIds as CertId[]) {
    add({ id: `cert:${id}`, category: "operasyon", name: CERTS[id].name, cost: CERTS[id].price, block: certBlock(g, id), payback: null, cmd: "certBuy", arg: { cert: id } });
  }
  for (const id of marketIds as MarketId[]) {
    add({ id: `market:${id}`, category: "stratejik", name: E.fin.opt.market(MARKETS[id].name), cost: MARKETS[id].entry, block: marketBlock(g, id), payback: null, cmd: "marketEnter", arg: { market: id } });
  }
  for (const r of c.rivals) {
    if (r.status !== "bagimsiz") continue;
    const cost = (SHARES - r.own) * reservation(r, m);
    add({
      id: `takeover:${r.id}`, category: "stratejik", name: E.fin.opt.takeover(RIVALS[r.id as RivalId].name), cost,
      block: takeoverBlock(g, r.id) || (g.cash + g.bank < cost ? E.common.noCash : ""), payback: null, cmd: "takeover", arg: { rival: r.id, price: reservation(r, m) },
    });
    add({
      id: `stake:${r.id}`, category: "stratejik", name: E.fin.opt.stake(RIVALS[r.id as RivalId].name), cost: quoteStake(r, m).ask * (SHARES / 100),
      block: stakeBlock(g, r.id, SHARES / 100) || (g.cash + g.bank < quoteStake(r, m).ask * (SHARES / 100) ? E.common.noCash : ""),
      payback: null, cmd: "stakeBuy", arg: { rival: r.id, qty: SHARES / 100, quote: quoteStake(r, m).ask },
    });
  }
  add({ id: "holding", category: "stratejik", name: E.fin.opt.holding(Math.min(3, c.hq + 1)), cost: HQ_COST[Math.min(3, c.hq + 1)], block: holdingBlock(g), payback: null, cmd: "holdingFound", arg: {} });
  for (const id of megaIds as MegaId[]) {
    const st = c.mega[id];
    if ((st?.ph ?? 0) >= 5) continue;
    const ph = megaPhase(c, id);
    const branch = MEGAS[id].branch ? (st?.branch || branchIds.find((b) => c.fac[b]) || "") : "";
    add({
      id: `mega:${id}`, category: "stratejik", name: E.fin.opt.mega(MEGAS[id].name, ph.name), cost: ph.cost,
      block: megaBlockOf(g, id, branch), payback: null, cmd: "megaStart", arg: { mega: id, branch: branch || undefined },
    });
  }
  for (const id of prestigeIds as PrestigeId[]) {
    if (c.prestige.includes(id)) continue;
    add({ id: `prestige:${id}`, category: "prestij", name: PRESTIGE[id].name, cost: PRESTIGE[id].price, block: prestigeBlock(g, id), payback: null, cmd: "prestigeBuy", arg: { prestige: id } });
  }
  return out;
}
const megaBlockOf = (g: G, id: MegaId, branch: Branch | "") => megaBlock(g, id, branch);

// ── Kriz göstergeleri ───────────────────────────────────────────────────────────

export type SellableAsset = { id: string; name: string; cmd: CorpCommand; arg: CmdArg; proceeds: number; book: number; block: string };
export type CrisisStatus = {
  /** Kurumsal dönemlik sabit gider (kira, sertifika, enerji bakımı, tesis, filo, genel merkez). */
  fixedPerPeriod: number;
  liquid: number;
  /** Kasa + banka kaç dönem sabit gideri karşılar (sabit gider yoksa null). */
  coverPeriods: number | null;
  /** Geciken (takipteki) kredi sayısı ve toplam gecikmiş taksit. */
  lateLoans: number;
  lateInstallments: number;
  /** Bir sonraki kredi taksitlerinin toplamı (oyun günü başına). */
  installments: number;
  restructure: { available: boolean; block: string };
  rescue: { max: number; block: string };
  sellable: SellableAsset[];
  sellableTotal: number;
  /** Zarar eden ve kapatılabilecek tesisler: dönemlik sabit gider tasarrufu ve son 24 dönem sonucu. */
  losing: { branch: Branch; profit24: number; saving: number }[];
  advice: string[];
  /** 0 = rahat, 1 = dikkat, 2 = kriz. */
  level: 0 | 1 | 2;
};
export function crisisStatus(game: Game): CrisisStatus {
  const g = game as G;
  const c = g.corp;
  const m = mac(g);
  let fixed = 0;
  if (c.on) {
    for (const p of c.parcels) if (p.own === "lease") fixed += REGIONS[p.region].rent;
    for (const id of c.certs) fixed += CERTS[id].upkeep;
    fixed += energyMaint(g);
    for (const b of branchIds) if (c.fac[b]) fixed += facOpex(c.fac[b]!);
    fixed += fleetFixed(g);
    fixed += mulDiv(c.hqbook, 1, 10_000);
  }
  const liquid = g.cash + g.bank;
  const coverPeriods = fixed > 0 ? Math.floor(liquid / fixed) : null;
  const late = g.loans.filter((l) => l.missed > 0);
  const lateInstallments = late.reduce((s, l) => s + l.missed, 0);
  const installments = g.loans.reduce((s, l) => s + nextInstallment(l).total, 0);
  const rb = loanRestructureBlock(g);
  const max = c.on ? rescueMax(g) : 0;
  const rescueBlk = !c.on ? E.common.needCorp : max < 1 ? E.block.rescueNoCollateral : rescueBlock(g, max);

  const sellable: SellableAsset[] = [];
  if (c.on) {
    for (const p of c.parcels) {
      sellable.push({
        id: `parcel:${p.id}`, name: p.use ? E.fin.sell.parcelUse(REGIONS[p.region].name, USES[p.use].name) : E.fin.sell.parcel(REGIONS[p.region].name), cmd: "parcelSell", arg: { parcel: p.id },
        proceeds: parcelProceeds(p, c.pd, m), book: p.paid + p.bbook, block: parcelSellBlock(g, p.id),
      });
    }
    for (const v of vehicleIds as VehicleId[]) {
      if (c.fleet[v] < 1) continue;
      sellable.push({
        id: `fleet:${v}`, name: E.fin.sell.fleet(VEHICLES[v].name, c.fleet[v]), cmd: "fleetSell", arg: { vehicle: v, qty: c.fleet[v] },
        proceeds: mulDiv(VEHICLES[v].price * c.fleet[v], VEHICLES[v].resale, 100), book: VEHICLES[v].price * c.fleet[v], block: "",
      });
    }
    for (const e of energyIds as EnergyId[]) {
      if (c.energy[e] < 1) continue;
      sellable.push({
        id: `energy:${e}`, name: ENERGY[e].name, cmd: "energySell", arg: { energy: e },
        proceeds: mulDiv(ENERGY[e].price, 60, 100), book: ENERGY[e].price, block: "",
      });
    }
    for (const r of c.rivals) {
      if (r.status === "bagli") {
        sellable.push({
          id: `sub:${r.id}`, name: E.fin.sell.sub(RIVALS[r.id as RivalId].name), cmd: "subSell", arg: { rival: r.id },
          proceeds: mulDiv(rivalValue(r, m), SUB_SALE_PERCENT, 100), book: r.paid + r.inj, block: "",
        });
      } else if (r.own > 0) {
        sellable.push({
          id: `stake:${r.id}`, name: E.fin.sell.stake(RIVALS[r.id as RivalId].name), cmd: "stakeSell", arg: { rival: r.id, qty: r.own, quote: quoteStake(r, m).bid },
          proceeds: r.own * quoteStake(r, m).bid, book: r.paid, block: "",
        });
      }
    }
    for (const b of branchIds) {
      const f = c.fac[b];
      if (!f) continue;
      for (const e of expansionIds as ExpansionId[]) {
        if (f.lv[e] < 1) continue;
        const cost = expCost(b, e, f.lv[e] - 1);
        sellable.push({
          id: `exp:${b}:${e}`, name: E.fin.sell.exp(branchNames()[b], EXPANSIONS[e].name), cmd: "expSell", arg: { branch: b, exp: e },
          proceeds: mulDiv(cost, 40, 100), book: cost, block: expSellBlock(g, b, e),
        });
      }
    }
  }
  const sellableTotal = sellable.filter((s) => !s.block).reduce((s, x) => s + x.proceeds, 0);
  const losing: CrisisStatus["losing"] = [];
  if (c.on) {
    for (const b of branchIds) {
      const f = c.fac[b];
      if (!f || f.closed || f.hist.length < 1) continue;
      const p24 = total(f.hist);
      if (p24 < 0) losing.push({ branch: b, profit24: p24, saving: facOpex(f) - mulDiv(facOpex(f), 20, 100) });
    }
  }
  const advice: string[] = [];
  let level: 0 | 1 | 2 = 0;
  if (lateInstallments > 0) {
    level = 2;
    advice.push(E.fin.advice.late);
  }
  if (coverPeriods !== null && coverPeriods < 24) {
    level = Math.max(level, coverPeriods < 6 ? 2 : 1) as 0 | 1 | 2;
    advice.push(E.fin.advice.cover(coverPeriods));
  }
  if (!rb && g.loans.length > 0 && level > 0) advice.push(E.fin.advice.restructure);
  if (c.on && !rescueBlk && level > 0) advice.push(E.fin.advice.rescue(tl(max)));
  if (sellableTotal > 0 && level > 0) advice.push(E.fin.advice.sell(tl(sellableTotal)));
  for (const x of losing) advice.push(E.fin.advice.losing(branchNames()[x.branch], tl(x.saving)));
  if (!advice.length) advice.push(E.fin.advice.healthy);
  return {
    fixedPerPeriod: fixed, liquid, coverPeriods, lateLoans: late.length, lateInstallments, installments,
    restructure: { available: !rb, block: rb }, rescue: { max, block: rescueBlk }, sellable, sellableTotal, losing, advice, level,
  };
}

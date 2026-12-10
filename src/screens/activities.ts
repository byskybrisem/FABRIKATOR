// Etkinlik ekranlarının saf seçicileri (pazar, fuar, denetim, merkez). Hepsi (g, now) alır; durum değiştirmez.
import { day, itemInfo, type Game } from "../workshop.ts";
import { machines, machineIds } from "../production/catalog.ts";
import { lineBuyBlock, linePrice, type ModuleId } from "../production/engine.ts";
import { sectors } from "../industry.ts";
import { marketListings, type Listing } from "../activities/market.ts";
import { fairInfo, fairCategories, scoreDesign, designCheck, capOf, themeOf, type Design, type FairInfoItem } from "../activities/fair.ts";
import { auditAreas } from "../activities/audit.ts";
import type { Auction, AuditDecision, AuditFinding, FairEntry } from "../activities/types.ts";
import {
  BID_STEP_PCT, FAIR_CRITERIA, FAIR_WEIGHTS, INSPECT_MIN, INSPECT_PCT, START_BID_PCT, VOUCHER_PCT, type FairCriterion,
} from "../activities/data.ts";
import { activities as o } from "../i18n/activities.ts";
import { screensB as sb } from "../i18n/screensB.ts";
import { engineProduction as ep } from "../i18n/engineProduction.ts";
import { duration, moneyShort } from "../design/format.ts";
import type { Tone } from "../design/tokens.ts";

// Motorun hat kurma engeli (kasa yetersiz); dil değişince eskimesin diye okunurken alınır.
const cashBlock = () => ep.block.cashMachine;
const pctText = (bp: number) => "%" + (bp / 100).toFixed(1).replace(".", ",");

// ── Pazar ───────────────────────────────────────────────────────────────────────

export type ListingView = {
  id: string;
  kind: Listing["kind"];
  kindLabel: string;
  machine: string;
  gradeLabel: string;
  gradeTone: Tone;
  price: number;
  newPrice: number;
  /** Yeniye göre ucuzluk yüzdesi (negatif olamaz). */
  discountPct: number;
  condition: number;
  life: number;
  tier: number;
  mods: string;
  inspected: boolean;
  bought: boolean;
  riskText: string;
  defectText: string;
  defectTone: Tone;
  maintenance: number;
  fee: number;
  /** Doğrudan alımı engelleyen neden ("" = alınabilir). */
  buyBlock: string;
  voucherOk: boolean;
  voucherPrice: number;
};
const GRADE_TONE: Record<string, Tone> = { A: "good", B: "tech", C: "accent", D: "bad" };

export function listingView(g: Game, l: Listing): ListingView {
  const inspected = l.risk !== undefined;
  const bought = g.act.market.bought.includes(l.id);
  const mods = (Object.keys(l.mods) as ModuleId[]).filter((m) => (l.mods[m] ?? 0) > 0).map((m) => o.mods[m] + " " + l.mods[m]).join(", ");
  let block = lineBuyBlock(g, l.machine);
  if (block === cashBlock()) block = "";
  if (!block && g.cash < l.price) block = o.market.cashBlock;
  const vOk = g.act.market.vouchers > 0 && (l.grade === "A" || l.grade === "B") && l.kind !== "auction";
  return {
    id: l.id,
    kind: l.kind,
    kindLabel: l.kind === "direct" ? o.market.kindDirect : l.kind === "prestige" ? o.market.kindPrestige : o.market.kindAuction,
    machine: machines[l.machine]?.name ?? l.machine,
    gradeLabel: o.grade[l.grade],
    gradeTone: GRADE_TONE[l.grade] ?? "neutral",
    price: l.price,
    newPrice: l.newPrice,
    discountPct: Math.max(0, Math.round(100 - (l.price * 100) / Math.max(1, l.newPrice))),
    condition: l.condition / 1000,
    life: l.life,
    tier: l.tier,
    mods: mods || o.market.modsNone,
    inspected,
    bought,
    riskText: inspected ? o.market.riskExact(pctText(l.risk!)) : o.market.riskRange(pctText(l.riskRange[0]), pctText(l.riskRange[1])),
    defectText: inspected ? (l.defect ? o.defect[l.defect] : o.market.defectNone) : o.market.defectUnknown,
    defectTone: inspected ? (l.defect ? "bad" : "good") : "neutral",
    maintenance: l.maintenance,
    fee: Math.max(INSPECT_MIN, Math.round((l.newPrice * INSPECT_PCT) / 100)),
    buyBlock: block,
    voucherOk: vOk,
    voucherPrice: Math.round((l.price * VOUCHER_PCT) / 100),
  };
}

export type RivalView = { name: string; styleLabel: string; out: boolean; leading: boolean };
export type AuctionView = {
  id: string;
  machine: string;
  started: boolean;
  done: boolean;
  won: boolean;
  bid: number;
  nextBid: number;
  leader: string;
  mine: boolean;
  round: number;
  rivals: RivalView[];
  /** Teklif vermeyi engelleyen neden. */
  bidBlock: string;
};

const stepOf = (price: number) => Math.max(1, Math.round((price * BID_STEP_PCT) / 100));
export function auctionView(g: Game, now: number, l: Listing): AuctionView {
  const a: Auction | null = g.act.market.auction && g.act.market.auction.day === day(g, now) ? g.act.market.auction : null;
  const bid = a ? a.bid : Math.round((l.newPrice * START_BID_PCT) / 100);
  const next = bid + stepOf(linePrice(g.net, l.machine));
  const mine = !!a && a.leader === "me";
  let block = "";
  if (a?.done) block = o.market.lost;
  else if (mine) block = sb.activities.ownsHighest;
  else if (g.cash < next) block = o.market.cashBlock;
  return {
    id: l.id,
    machine: machines[l.machine]?.name ?? l.machine,
    started: !!a,
    done: !!a?.done,
    won: !!a?.won,
    bid,
    nextBid: next,
    leader: !a || a.leader === -1 ? o.market.leaderNone : a.leader === "me" ? o.market.leaderMe : (a.rivals[a.leader as number]?.name ?? o.market.leaderNone),
    mine,
    round: a?.round ?? 0,
    rivals: (a?.rivals ?? []).map((r, i) => ({ name: r.name, styleLabel: o.market.style[r.style] ?? r.style, out: r.out, leading: a!.leader === i })),
    bidBlock: block,
  };
}

export type MarketView = { gate: string; listings: ListingView[]; auction: { listing: ListingView; view: AuctionView } | null; vouchers: number };
export function marketGate(g: Game): string {
  const blocks = machineIds.map((m) => lineBuyBlock(g, m)).filter((b) => b && b !== cashBlock());
  return blocks[0] ?? o.market.gateFallback;
}
export function marketView(g: Game, now: number): MarketView {
  const raw = marketListings(g, day(g, now));
  if (!raw.length) return { gate: marketGate(g), listings: [], auction: null, vouchers: g.act.market.vouchers };
  const au = raw.find((l) => l.kind === "auction");
  return {
    gate: "",
    listings: raw.filter((l) => l.kind !== "auction").map((l) => listingView(g, l)),
    auction: au ? { listing: listingView(g, au), view: auctionView(g, now, au) } : null,
    vouchers: g.act.market.vouchers,
  };
}

/** Yeni makine ile en fazla iki ilanın yan yana karşılaştırması. */
export type CompareRow = { label: string; cells: string[] };
export function compareRows(picks: ListingView[]): { heads: string[]; rows: CompareRow[] } {
  const p = picks.slice(0, 2);
  const base = p[0];
  const newCell = (f: (b: ListingView) => string) => (base ? f(base) : "—");
  return {
    heads: [o.market.compareNew, ...p.map((x) => x.id)],
    rows: [
      { label: o.market.price, cells: [newCell((b) => moneyShort(b.newPrice)), ...p.map((x) => moneyShort(x.price))] },
      { label: o.market.condition, cells: ["%100", ...p.map((x) => "%" + Math.round(x.condition * 100))] },
      { label: o.market.life, cells: [o.market.compareNewLife, ...p.map((x) => o.market.lifeVal(x.life))] },
      { label: o.market.tier, cells: ["1", ...p.map((x) => String(x.tier))] },
      { label: o.market.risk, cells: [o.market.compareNewRisk, ...p.map((x) => x.riskText)] },
      { label: o.market.maintenance, cells: ["—", ...p.map((x) => moneyShort(x.maintenance))] },
    ],
  };
}

/** Hat rozeti: "2. el · B · ömür N" (yalnız ikinci el hatlarda). */
export const usedBadge = (used?: { grade: string; life: number }) => (used ? sb.activities.usedBadge(used.grade, used.life) : "");

// ── Fuar ────────────────────────────────────────────────────────────────────────

export const catName = (id: string) => itemInfo(id).name;
export type WeightBar = { key: FairCriterion; label: string; weight: number };
export type FairCard = {
  id: string;
  themeLabel: string;
  prestige: boolean;
  level: number;
  closes: number;
  weights: WeightBar[];
  prizes: { place: number; amount: number }[];
  budgets: number[];
};
export function fairCard(info: FairInfoItem): FairCard {
  return {
    id: info.id,
    themeLabel: o.fair.themeName[info.theme],
    prestige: info.prestige,
    level: info.level,
    closes: info.closes,
    weights: FAIR_CRITERIA.map((k) => ({ key: k, label: o.fair.crit[k], weight: info.weights[k] })),
    prizes: info.prizes.map((amount, i) => ({ place: i + 1, amount })),
    budgets: info.budgets,
  };
}
export function fairOverview(g: Game, now: number) {
  const { current, next } = fairInfo(g, now);
  const entry = g.act.fair.entries.find((e) => e.id === current.id) ?? null;
  return { current: fairCard(current), next: fairCard(next), info: current, entered: !!entry, left: Math.max(0, current.closes - now), categories: fairCategories(g) };
}

export type PreviewRow = { key: FairCriterion; label: string; value: number; weight: number };
export type FairPreview = { check: string; rows: PreviewRow[]; total: number; cost: number; cap: number; left: number };
export function fairPreview(g: Game, x: Design, info: FairInfoItem): FairPreview {
  const s = scoreDesign(g, x, info.theme);
  const cap = capOf(Math.min(4, Math.max(1, x.tier)));
  return {
    check: designCheck(g, x),
    rows: FAIR_CRITERIA.map((k) => ({ key: k, label: o.fair.crit[k], value: s.scores[k], weight: info.weights[k] })),
    total: s.total,
    cost: info.budgets[Math.min(3, Math.max(0, x.tier - 1))],
    cap,
    left: cap - (x.q + x.d + x.i),
  };
}

export type CriterionGap = { key: FairCriterion; label: string; mine: number; best: number; weight: number; gap: number };
/** Sonuç açıklaması: en büyük ağırlıklı fark (kazanan puanı − sizin puanınız) × ağırlık. */
export function whyText(rank: number, gaps: CriterionGap[]): string {
  if (rank === 1) return o.fair.whyWon;
  const top = [...gaps].sort((a, b) => b.gap - a.gap)[0];
  return top && top.gap > 0 ? o.fair.why(top.label, top.mine, top.best) : o.fair.whyNone;
}
export type EntryRow = {
  id: string;
  themeLabel: string;
  design: string;
  pending: boolean;
  closes: number;
  spent: number;
  rank: number;
  field: number;
  prize: number;
  reward: string;
  gaps: CriterionGap[];
  why: string;
  playerTotal: number;
  winnerTotal: number;
};
export function entryRow(g: Game, e: FairEntry): EntryRow {
  const theme = themeOf(g, Number(e.id.slice(1)) || 0);
  const w = FAIR_WEIGHTS[theme];
  const r = e.result;
  const gaps: CriterionGap[] = FAIR_CRITERIA.map((k) => {
    const mine = Math.round(r?.scores["p_" + k] ?? 0);
    const best = Math.round(r?.scores["w_" + k] ?? 0);
    return { key: k, label: o.fair.crit[k], mine, best, weight: w[k], gap: (best - mine) * w[k] };
  });
  const d = e.design;
  return {
    id: e.id,
    themeLabel: o.fair.themeName[theme],
    design: catName(d.cat) + " · K" + d.quality + " D" + d.durability + " Y" + d.innovation + " · " + (e.tier ?? 1) + ". kademe",
    pending: !r,
    closes: e.closes,
    spent: e.spent,
    rank: r?.rank ?? 0,
    field: r?.field ?? 0,
    prize: r?.prize ?? 0,
    reward: r ? (r.reward ? (o.fair.rewards[r.reward] ?? o.fair.noReward) : o.fair.noReward) : "",
    gaps,
    why: r ? whyText(r.rank, gaps) : "",
    playerTotal: r?.scores.p_total ?? 0,
    winnerTotal: r?.scores.w_total ?? 0,
  };
}
export const entryRows = (g: Game): EntryRow[] => [...g.act.fair.entries].reverse().map((e) => entryRow(g, e));

// ── Denetim ─────────────────────────────────────────────────────────────────────

export function areaLabel(g: Game, area: string): string {
  if (area === "depot") return o.audit.areaDepot;
  if (area === "energy") return o.audit.areaEnergy;
  if (area.startsWith("plant:")) return o.audit.areaPlant(sectors[area.slice(6) as keyof typeof sectors]?.name ?? area.slice(6));
  const line = g.net.lines.find((l) => "line:" + l.id === area);
  return line ? o.audit.areaLine(machines[line.machine]?.name ?? line.machine) : area;
}
export type AreaView = { id: string; label: string; looked: boolean; found: number };
export type FindingView = {
  id: string;
  kind: string;
  area: string;
  detailed: boolean;
  sevText: string;
  costText: string;
  fixCost: number;
  decision: AuditDecision | "";
};
export type AuditOverlay = {
  available: boolean;
  /** Başlatılamıyorsa neden. */
  reason: string;
  ongoing: boolean;
  points: number;
  actions: number;
  budget: number;
  areas: AreaView[];
  findings: FindingView[];
  undecided: number;
  last: { day: number; score: number; fixed: number; deferred: number; missed: number } | null;
};
export function auditOverlay(g: Game, now: number): AuditOverlay {
  const au = g.act.audit;
  const run = au.run && !au.run.closed ? au.run : null;
  const areas = auditAreas(g);
  const last = au.history[au.history.length - 1] ?? null;
  const doneToday = au.day === day(g, now);
  const found: AuditFinding[] = run?.found ?? [];
  const looked = run?.looked ?? [];
  const findings: FindingView[] = found
    .filter((f) => run!.revealed.includes(f.id))
    .map((f) => {
      const detailed = run!.detailed.includes(f.id);
      return {
        id: f.id,
        kind: o.audit.kind[f.kind] ?? f.kind,
        area: areaLabel(g, f.area),
        detailed,
        sevText: detailed ? o.audit.sev(f.sev) : "",
        costText: detailed ? o.audit.cost(moneyShort(f.fixCost)) : o.audit.unknown,
        fixCost: f.fixCost,
        decision: run!.decisions[f.id] ?? "",
      };
    });
  return {
    available: !run && !doneToday && areas.length > 0,
    reason: run ? "" : doneToday ? o.audit.unavailable : areas.length ? "" : o.audit.noAreas,
    ongoing: !!run,
    points: run?.points ?? 0,
    actions: run?.actions ?? 0,
    budget: run?.budget ?? 0,
    areas: run ? areas.map((id) => ({ id, label: areaLabel(g, id), looked: looked.includes(id), found: found.filter((f) => f.area === id && run.revealed.includes(f.id)).length })) : [],
    findings,
    undecided: findings.filter((f) => !f.decision).length,
    last,
  };
}

/** 3B seçiminden denetim alanı (en iyi çaba): fabrika → plant:<sektör>, ham madde → depo, makine/bant/tezgâh → henüz bakılmamış ilk hat. */
export function areaForPick(g: Game, hit: { kind: string; id: string }, looked: string[]): string | null {
  const areas = auditAreas(g);
  if (hit.kind === "plant" || hit.kind === "plot") return areas.includes("plant:" + hit.id) ? "plant:" + hit.id : null;
  if (hit.kind === "raw") return areas.includes("depot") ? "depot" : null;
  if (hit.kind === "machine" || hit.kind === "conveyor" || hit.kind === "bench") {
    const lines = areas.filter((a) => a.startsWith("line:"));
    return lines.find((a) => !looked.includes(a)) ?? lines[0] ?? null;
  }
  return null;
}

// ── Merkez ──────────────────────────────────────────────────────────────────────

export type HubRow = { key: "market" | "fair" | "audit"; title: string; hint: string; status: string; tone: Tone; badge: string };
export function hubRows(g: Game, now: number): HubRow[] {
  const d = day(g, now);
  const m = marketView(g, now);
  const all = marketListings(g, d);
  const open = all.filter((l) => l.kind !== "auction" && !g.act.market.bought.includes(l.id)).length;
  const a = g.act.market.auction && g.act.market.auction.day === d ? g.act.market.auction : null;
  let mStatus: string;
  let mTone: Tone = "neutral";
  if (!all.length) mStatus = o.status.marketNone;
  else {
    const as = !a ? o.status.auctionNone : !a.done ? o.status.auctionOpen(moneyShort(a.bid), a.round) : a.won ? o.status.auctionWon : o.status.auctionLost;
    mStatus = o.status.marketListings(open) + " · " + as;
    mTone = a && !a.done ? "accent" : open ? "good" : "neutral";
  }
  const fo = fairOverview(g, now);
  const entry = g.act.fair.entries.find((e) => e.id === fo.info.id);
  const lastRes = [...g.act.fair.entries].reverse().find((e) => e.result)?.result ?? null;
  const left = duration(fo.left);
  const fStatus = entry ? o.status.fairEntered(fo.current.themeLabel, left) : o.status.fairOpen(fo.current.themeLabel, left);
  const au = auditOverlay(g, now);
  const aStatus = au.ongoing
    ? o.status.auditOngoing(au.points, au.actions)
    : au.available
      ? o.status.auditReady + (au.last ? o.status.auditLast(au.last.score) : "")
      : au.reason === o.audit.noAreas
        ? o.status.auditNone
        : o.status.auditToday + (au.last ? o.status.auditLast(au.last.score) : "");
  return [
    { key: "market", title: o.hub.market.title, hint: o.hub.market.hint, status: mStatus + (m.vouchers ? " · " + o.status.vouchers(m.vouchers) : ""), tone: mTone, badge: open ? String(open) : "" },
    { key: "fair", title: o.hub.fair.title, hint: o.hub.fair.hint, status: fStatus + (lastRes && !entry ? " · " + o.status.fairResult(lastRes.rank, lastRes.field) : ""), tone: entry ? "good" : "accent", badge: entry ? "" : "!" },
    { key: "audit", title: o.hub.audit.title, hint: o.hub.audit.hint, status: aStatus, tone: au.available || au.ongoing ? "accent" : "neutral", badge: au.available ? "!" : "" },
  ];
}

// Üretim danışmanı: hangi ürünün neden üretilebileceğini/üretilemeyeceğini ve bir partinin
// tahmini maliyet, gelir ve kârını oyunun gerçek kurallarından türetir. Salt-okunur;
// ekonomi motoruna yazmaz. Kurallar `advance("start")` ile aynı koşulları kullanır.
import {
  available,
  catalog,
  day,
  lockReason,
  lotsOf,
  unlocked,
  market,
  materialBuyCost,
  materialListCost,
  materials,
  maxLots,
  premiumCost,
  products,
  startSpan, quickStartEligible,
  WAGE,
  type Game,
  type ProductId,
} from "../workshop.ts";
import { duration as fmtDuration, money } from "../design/format.ts";
import { batchStars, qualityPrice } from "../brand.ts";
import { activities as ac } from "../i18n/activities.ts";
import { items } from "../production/catalog.ts";
import { netOf, ROUTE, WEAR_STOP } from "../production/engine.ts";
import { t } from "../i18n/index.ts";
import { corpGroup as cg } from "../i18n/corpGroup.ts";
import { crisisStatus, investmentOptions } from "../empire/finance.ts";
import { offerBlock } from "../empire/contracts.ts";
import { meets } from "../empire/tier.ts";
import type { G } from "../empire/state.ts";

/** Uygulama içi rotalar (Expo Router). Yönlendirmeler tek yerden. */
export const ROUTES = {
  factory: "/",
  production: "/uretim",
  product: (id: ProductId) => "/urun?id=" + id,
  supply: "/depo",
  market: "/piyasa",
  orders: "/siparisler",
  staff: "/fabrikam",
  bank: "/banka",
  finance: "/finans",
  tasks: "/gorevler",
  store: "/magaza",
  settings: "/ayarlar",
  company: "/sirket",
  corp: "/kurumsal",
  facilities: "/tesisler",
  land: "/arazi",
  logistics: "/lojistik",
  energy: "/enerji",
  economy: "/ekonomi",
  // Kurumsal ikinci grup ekranları (ayrı ajan yazar; rota sabitleri ortaktır).
  invest: "/yatirim",
  trade: "/ticaret",
  rivals: "/rakipler",
  holding: "/holding",
  megas: "/megaprojeler",
  reports: "/raporlar",
  growth: "/gelisim",
  events: "/etkinlikler",
  luxury: "/luks",
  usedMarket: "/pazar",
  fair: "/fuar",
} as const;

export type ProductStatus = "ready" | "busy" | "noCrew" | "noMaterial" | "noCash" | "locked";
export type Fix = { label: string; route: string };
export type Blocker = { status: ProductStatus; text: string; fix?: Fix };

/** Satış vergisi (motor: brüt bedelin %5'i). */
const TAX_PERCENT = 5;

/** Depodaki ortalama maliyetle (yoksa liste fiyatıyla) bir partinin malzeme tutarı. */
function materialCost(g: Game, id: ProductId, lots: number) {
  const r = catalog[id];
  let sum = 0;
  for (const [m, n] of [
    ["board", r.boards],
    ["kit", r.kits],
  ] as const) {
    const s = g.materials[m];
    sum += s.qty > 0 ? (s.cost / s.qty) * n * lots : materialListCost(m, n * lots);
  }
  return Math.round(sum);
}

/** `lots` partinin tahmini sonucu (bugünkü toptan fiyatıyla). */
export function quote(g: Game, id: ProductId, lots: number, now: number, premium = false) {
  const r = catalog[id];
  const units = lots * r.batch;
  // Partinin kalitesi: makine, tam kadro ve (seçildiyse) kaliteli malzeme; toptan fiyatı yıldız belirler.
  const stars = batchStars(g.level, Math.max(1, g.workers), premium);
  const price = qualityPrice(market(g, now, id).price, stars);
  const gross = units * price;
  const tax = Math.round((gross * TAX_PERCENT) / 100);
  const freight = units * r.shippingPerUnit;
  const material = materialCost(g, id, lots);
  const extra = premium ? premiumCost(g, r, lots, now) : 0;
  const running = lots * (r.energy + r.packaging) + extra;
  const cost = material + running;
  const revenue = gross - tax - freight;
  const time = startSpan(g.level, lots, Math.max(1, g.workers), id, now, quickStartEligible(g, lots));
  return {
    lots,
    units,
    stars,
    /** Kaliteli malzemenin ek nakdi (running içinde). */
    extra,
    price,
    gross,
    tax,
    freight,
    material,
    /** Başlatırken kasadan çıkan nakit (enerji + paketleme). */
    running,
    cost,
    revenue,
    profit: revenue - cost,
    time,
    /** Dakika başına tahmini kâr (öneri sıralaması). */
    perMinute: ((revenue - cost) * 60000) / Math.max(1, time),
  };
}

/** Siparişlerin bu ürün için hâlâ ihtiyaç duyduğu adet (ayrılmış ve hazır stok düşülür). */
export function orderNeed(g: Game, id: ProductId) {
  const open = g.orders
    .filter((o) => o.product === id)
    .reduce((s, o) => s + o.qty - o.reserved, 0);
  return Math.max(0, open - available(g, id));
}

/** Bir parti için eksik malzeme listesi ("20 tahta, 10 bağlantı seti"). */
export function missingFor(g: Game, id: ProductId, lots = 1) {
  const r = catalog[id];
  const parts: string[] = [];
  const b = r.boards * lots - g.materials.board.qty;
  const k = r.kits * lots - g.materials.kit.qty;
  if (b > 0) parts.push(b + " " + materials.board.name.toLowerCase());
  if (k > 0) parts.push(k + " " + materials.kit.name.toLowerCase());
  return parts;
}

/** Ürünün üretim durumu ve oyuncuya çözüm yolu. İlk engel birincil durumdur. */
export function blockers(g: Game, id: ProductId): Blocker[] {
  const r = catalog[id];
  const out: Blocker[] = [];
  const lock = lockReason(g, id);
  if (lock) return [{ status: "locked", text: lock, fix: { label: t.advisor.fixLocked, route: ROUTES.tasks } }];
  if (g.job)
    out.push({
      status: "busy",
      text: t.advisor.busy(catalog[g.jobProduct || "chair"].short),
      fix: { label: t.advisor.waitJob, route: ROUTES.factory },
    });
  if (!g.workers) out.push({ status: "noCrew", text: t.advisor.noCrew, fix: { label: t.advisor.fixCrew, route: ROUTES.staff } });
  if (lotsOf(g, id) < 1)
    out.push({
      status: "noMaterial",
      text: t.advisor.noMaterial(missingFor(g, id).join(", ")),
      fix: { label: t.advisor.fixMaterial + " · " + money(materialBuyCost(r)), route: ROUTES.supply + "?product=" + id },
    });
  if (g.cash < r.energy + r.packaging)
    out.push({
      status: "noCash",
      text: t.advisor.noCash(money(r.energy + r.packaging)),
      fix: { label: t.advisor.fixCash, route: ROUTES.market },
    });
  return out;
}

export type ProductPlan = {
  id: ProductId;
  status: ProductStatus;
  blockers: Blocker[];
  /** Şu an başlatılabilecek en fazla parti (makine, ekip ve stok sınırı). */
  maxLots: number;
  /** Makine seviyesinin izin verdiği çevrim kapasitesi (adet). */
  capacity: number;
  stockLots: number;
  need: number;
  one: ReturnType<typeof quote>;
};

export function plan(g: Game, id: ProductId, now: number): ProductPlan {
  const b = blockers(g, id);
  const r = catalog[id];
  return {
    id,
    status: b[0]?.status ?? "ready",
    blockers: b,
    maxLots: b.length ? 0 : Math.min(maxLots(g), lotsOf(g, id), Math.floor(g.cash / (r.energy + r.packaging))),
    capacity: g.level * r.batch,
    stockLots: lotsOf(g, id),
    need: orderNeed(g, id),
    one: quote(g, id, 1, now),
  };
}

/** Önerilen ürün: açık sipariş ihtiyacı önce, sonra dakika başına kâr. Kilitliler hariç. */
export function recommend(g: Game, now: number): { id: ProductId; reason: string } | null {
  const plans = products.map((p) => plan(g, p, now)).filter((p) => p.status !== "locked");
  if (!plans.length) return null;
  const withNeed = plans.filter((p) => p.need > 0).sort((a, b) => b.need - a.need);
  if (withNeed.length) return { id: withNeed[0].id, reason: t.advisor.recommendedOrder(withNeed[0].need) };
  const best = [...plans].sort((a, b) => b.one.perMinute - a.one.perMinute)[0];
  return best.one.profit > 0 ? { id: best.id, reason: t.advisor.recommendedProfit } : null;
}

export type NextStep = {
  key: keyof typeof t.next | keyof typeof cg.next | keyof typeof ac.next;
  title: string;
  text: string;
  action: string;
  route: string;
};

/** Atıl nakit eşiği (50 mn TL, kuruş): altında yatırım merkezi önerilmez. */
export const IDLE_CASH = 5_000_000_000;

/**
 * Kurumsal adımlar (kurumsal yapı kapalıysa yalnız geçiş önerisi). Kriz her şeyden önce gelir;
 * diğerleri üretimin acil adımlarından sonra, kısa süreli işlerin önüne geçmeden sorulur.
 */
export function corpStep(g: Game, urgent: boolean): NextStep | null {
  const step = (key: keyof typeof cg.next, route: string): NextStep => ({ key, ...cg.next[key], route });
  const c = g.corp;
  if (!c) return null;
  if (!c.on) return !urgent && meets(g as G, 2) ? step("corpFound", ROUTES.corp) : null;
  if (urgent) return crisisStatus(g).level === 2 ? step("corpCrisis", ROUTES.reports) : null;
  if (c.contracts.length === 0 && c.offers.some((o) => !offerBlock(g as G, o))) return step("corpTrade", ROUTES.trade);
  const liquid = g.cash + g.bank;
  if (liquid >= IDLE_CASH && investmentOptions(g).some((o) => !o.block && o.cost > 0 && o.cost <= liquid / 2)) return step("corpInvest", ROUTES.invest);
  return null;
}

/** Oyuncunun bir sonraki mantıklı adımı (gerçek duruma göre, ödül eklemez). */
export function nextStep(g: Game, now: number): NextStep {
  const step = (key: keyof typeof t.next, route: string): NextStep => ({ key, ...t.next[key], route });
  const crisis = corpStep(g, true);
  if (crisis) return crisis;
  if (g.orders.some((o) => o.reserved + available(g, o.product) >= o.qty)) return step("deliver", ROUTES.orders);
  // Üretim ağı: boştaki hat (kuyruğu boş, arızalı değil) ve satılmayı bekleyen ağ ürünü.
  const net = netOf(g);
  // Yalnız nihai ürünler önerilir; ara mamul zincirde kullanılmak üzere bekletilebilir.
  const sell = Object.entries(net.stock).find(([id, s]) => items[id]?.kind === "product" && items[id].sellable && s.qty - s.reserved > 0);
  if (sell) return step("netSell", ROUTE.item(sell[0]));
  if (net.lines.some((l) => l.jobs.length === 0 && l.wear < WEAR_STOP)) return step("netIdle", ROUTE.lines);
  const corp = corpStep(g, false);
  if (corp) return corp;
  const run = g.act?.audit.run;
  if (run && !run.closed) return { key: "auditOngoing", ...ac.next.auditOngoing, route: ROUTES.factory };
  if (g.act && g.net.lines.length && g.act.audit.day !== day(g, now) && g.job) return { key: "auditReady", ...ac.next.auditReady, route: ROUTES.events };
  if (g.job) return step("running", ROUTES.factory);
  // Satış yalnız toptancının bugün alabileceği ürün varken önerilir; talep dolduysa kilitli "Sat"a götürülmez.
  // Açık siparişe gereken stok toptancıya önerilmez (sipariş ekranı teslimi gösterir).
  const surplus = (p: ProductId) => available(g, p) - g.orders.reduce((n, o) => (o.product === p ? n + o.qty - o.reserved : n), 0);
  if (products.some((p) => surplus(p) > 0 && market(g, now, p).demand > 0)) return step("sell", ROUTES.market);
  // Toptancı doldu ve depoda en az bir partilik satılmamış ürün var: yeni parti önermek kasayı eritir.
  if (products.some((p) => surplus(p) >= catalog[p].batch && market(g, now, p).demand === 0)) return step("marketFull", ROUTES.orders);
  if (!g.staff) return step("hire", ROUTES.staff);
  if (!g.workers) return step(g.staff > g.workers ? "assign" : "hire", ROUTES.staff);
  const rec = recommend(g, now)?.id ?? "chair";
  // Malzemesi eldeki ürün önce: oyuncu aldığı malzemeyle üretebileceği ürüne gider ("Ürün seç"te kalmaz).
  const pick = lotsOf(g, rec) > 0 ? rec : (products.find((p) => lotsOf(g, p) > 0 && unlocked(g, p)) ?? rec);
  if (!products.some((p) => lotsOf(g, p) > 0)) {
    const cheapest = Math.min(...products.map((p) => materialBuyCost(catalog[p])));
    if (g.cash < cheapest) return step("broke", ROUTES.bank);
    return { ...step("buy", ROUTES.supply + "?product=" + pick) };
  }
  return step("start", ROUTES.product(pick));
}

/** Gün sonuna ve maaşa dair kısa durum (üst bilgi ve uyarılar). */
export function payrollRisk(g: Game, now: number) {
  const wages = g.staff * WAGE;
  return { wages, short: g.cash < wages, day: day(g, now) };
}

export const describeTime = (ms: number) => fmtDuration(ms);

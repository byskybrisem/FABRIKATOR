// LiveOps güvenli sınırlarının uç değerlerini ekonomi simülasyonuyla ölçer: `npm run sim:limits [-- --seeds=N --quick]`.
// Motor dosyalarına dokunmaz: üretim ağı botu (scripts/sim/player.mjs) komut API'siyle oynar; bu betik ona iki isteğe
// bağlı oyuncu davranışı ekler: (a) günde izin verilen kadar "coin" reklamı izlemek, (b) etkin özel siparişleri kabul
// edip gerekirse parçayı tedarikçiden alarak teslim etmek (al-teslim et arbitrajı). Sınırları DEĞİŞTİRMEZ; yalnız
// ölçer, eşik ihlallerini işaretler ve ikili aramayla güvenli üst değer önerir. Rapor: qa/liveops-limits.json.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { available, CAPITAL, MAX_ORDERS, salesProfit } from "../src/workshop.ts";
import { DEFAULT_CONFIG, LIMITS, TL, validateConfig } from "../src/liveops/schema.ts";
import { gameCatalog } from "../src/liveops/catalog.ts";
import { setActiveConfig, resetActiveConfig } from "../src/liveops/effective.ts";
import { depotCapacity, depotUsed, supplyQuote, MAX_DELIVERIES } from "../src/production/engine.ts";
import { Player } from "./sim/player.mjs";
import { progressStrategies } from "./sim/strategies.mjs";
import { items, REAL_DAY } from "./sim/model.mjs";

export const FIRST_SEED = 10001;
export const CHECK_DAYS = [1, 3, 7, 14, 30];
/** Oyuncu botu: ilerleme koşularındaki genişleme stratejisi (fabrika/kol açar). */
const STRATEGY = progressStrategies.expansion;
const PLAYER_OPTS = { stepMin: 45_000, stepSpan: 30_000 };
const NEEDS_FLOOR = 1_000_000;
const MIN = 60_000;

/** Kabul eşikleri (Opus önerisi). */
export const THRESHOLDS = { earlyAccelMax: 2, orderProfitDailyMax: 1, orderTotalEquityMax: 0.25 };

/** Oyun içi komutlarla oynayan, davranışları isteğe bağlı bot. */
export class LiveBot extends Player {
  constructor(seed, cfg, opts, behave = {}) {
    super(seed, cfg, opts);
    this.behave = behave;
    this.adCount = 0;
    this.adDay = -1;
    this.adGrant = 0;
    this.specials = [];
    this.accepted = 0;
  }
  decide() {
    this.settle();
    if (this.behave.ads) this.watchAds();
    if (this.behave.orders && !this.inChairPhase) this.specialOrders();
    super.decide();
  }
  /** Her gün (UTC gün sınırı) coin reklamını izin verilen kadar izler (günde 2). */
  watchAds() {
    const d = Math.floor(this.t / REAL_DAY);
    if (d !== this.adDay) {
      this.adDay = d;
      this.adCount = 0;
    }
    if (this.adCount >= 2) return;
    const before = this.g.grants;
    try {
      this.run("grant", { id: "ad:coin" });
      this.adCount++;
      this.adGrant += this.g.grants - before;
    } catch {
      // Hak dolu veya aralık dolmadı: bugünkü hak bitti sayılır ya da sonraki adımda yeniden denenir.
      if (this.t - (this.g.rewards.lastAdAt || 0) > 21_000) this.adCount = 2;
    }
  }
  /** Özel siparişleri en kârlı biçimde işler: kabul et, eksik parçayı tedarikten al, teslim et. */
  specialOrders() {
    const born = this.born;
    const day = () => Math.floor((this.t - born) / REAL_DAY) + 1;
    // Teslim / stok ayırma.
    for (const o of this.g.orders.filter((x) => x.special)) {
      const left = o.qty - o.reserved;
      const av = available(this.g, o.product);
      if (left > 0 && av >= left) {
        const before = salesProfit(this.g);
        if (this.tryRun("deliver", { id: o.id })) this.specials.push({ id: o.special, day: day(), qty: o.qty, price: o.price, profit: salesProfit(this.g) - before });
      } else if (left > 0 && av > 0) this.tryRun("reserve", { id: o.id });
    }
    // Eksik stok: kabul edilmiş siparişler için tedarik.
    const pending = {};
    for (const dv of this.g.net.deliveries) pending[dv.item] = (pending[dv.item] ?? 0) + dv.qty;
    for (const o of this.g.orders.filter((x) => x.special)) {
      const it = items[o.product];
      if (!it?.buyable || it.kind === "raw") continue;
      let miss = o.qty - o.reserved - Math.max(0, available(this.g, o.product));
      const inflight = Math.min(pending[o.product] ?? 0, Math.max(0, miss));
      pending[o.product] = (pending[o.product] ?? 0) - inflight;
      miss -= inflight;
      if (miss > 0) this.buy(o.product, miss);
    }
    // Yeni teklifler: oturum bitmeden teslim edilebilecek ve kârlı olanlar.
    const end = this.sessions[this.si]?.[1] ?? this.t;
    if (end - this.t < 8 * MIN) return;
    for (const o of this.g.offers.filter((x) => x.special)) {
      if (this.g.orders.length >= MAX_ORDERS) break;
      const it = items[o.product];
      if (!it?.buyable || it.kind === "raw") continue;
      const miss = Math.max(0, o.qty - Math.max(0, available(this.g, o.product)));
      const q = this.quote(o.product, miss);
      if (!q || (miss > 0 && this.g.cash - NEEDS_FLOOR < q.total)) continue;
      const tax = Math.round((o.price * 5) / 100);
      if (o.price - tax - o.shipping - (q?.total ?? 0) <= 0) continue;
      if (this.tryRun("accept", { id: o.id })) {
        this.accepted++;
        if (miss > 0) this.buy(o.product, miss);
      }
    }
  }
  quote(item, qty) {
    if (qty <= 0) return { total: 0, unit: 0, supplier: "bolge" };
    for (const supplier of ["bolge", "yerel"]) {
      const q = supplyQuote(item, supplier, qty);
      if (!q.reason) return { ...q, supplier };
    }
    return null;
  }
  /** Depo ve kasa elverdiği kadar tedarik eder. */
  buy(item, qty) {
    const n = this.g.net;
    if (n.deliveries.length >= MAX_DELIVERIES) return;
    const vol = items[item].store === "net" ? items[item].vol : 0;
    let take = qty;
    if (vol) take = Math.min(take, Math.floor((depotCapacity(n) - depotUsed(n)) / vol));
    if (take < 1) return;
    let q = this.quote(item, take);
    if (!q) return;
    const budget = this.g.cash - NEEDS_FLOOR;
    if (q.total > budget) {
      take = Math.floor(budget / Math.max(1, q.unit));
      if (take < 1) return;
      q = this.quote(item, take);
      if (!q) return;
    }
    this.tryRun("supply", { item, supplier: q.supplier, qty: take });
  }
}

// ── senaryolar ────────────────────────────────────────────────────────────────

/** Yapılandırmayı oluşturur (şemaya göre doğrulanır); pencere [from, to] tohuma göre sonradan kaydırılır. */
export function buildConfig({ adCoinTL = 3000, orders = [] } = {}) {
  const raw = structuredClone(DEFAULT_CONFIG);
  raw.version = 1;
  raw.econ.adCoin = adCoinTL * TL;
  raw.orders = orders.map((o, i) => ({ id: "sim" + i, title: "Sim " + i, item: o.item, qty: o.qty, bonusBps: o.bonusBps, from: 0, to: LIMITS.windowMs }));
  const res = validateConfig(raw, gameCatalog());
  if (!res.ok) throw new Error("Senaryo geçersiz: " + res.errors.join("; "));
  return res.config;
}
const ORDER_ITEMS = ["ahsap-palet", "ahsap-kaplama"];
const orderList = (count, qty, bonusBps) => Array.from({ length: count }, (_, i) => ({ item: ORDER_ITEMS[i % ORDER_ITEMS.length], qty, bonusBps }));

export const SCENARIOS = [
  { name: "varsayilan", ads: false, orders: [], adCoinTL: 3000 },
  { name: "reklam-3000", ads: true, orders: [], adCoinTL: 3000 },
  { name: "reklam-10000", ads: true, orders: [], adCoinTL: 10000 },
  { name: "reklam-30000", ads: true, orders: [], adCoinTL: 30000 },
  { name: "reklam-uc", ads: true, orders: [], adCoinTL: LIMITS.adCoin.max / TL },
  { name: "siparis-tipik", ads: false, orders: orderList(2, Math.min(50, LIMITS.orderQty.max), Math.min(13000, LIMITS.orderBonusBps.max)), adCoinTL: 3000 },
  { name: "siparis-uc", ads: false, orders: orderList(LIMITS.orders, LIMITS.orderQty.max, LIMITS.orderBonusBps.max), adCoinTL: 3000 },
  { name: "birlesik-uc", ads: true, orders: orderList(LIMITS.orders, LIMITS.orderQty.max, LIMITS.orderBonusBps.max), adCoinTL: LIMITS.adCoin.max / TL },
];

/** Tek tohum, tek senaryo: günlük kayıtlar. `days` süre; `opts` Player seçenekleri. */
export function playOne(sc, seed, days, strategy = STRATEGY) {
  const config = buildConfig(sc);
  const born = seed * 997;
  for (const o of config.orders) {
    o.from = born;
    o.to = born + LIMITS.windowMs;
  }
  setActiveConfig(config);
  try {
    const p = new LiveBot(seed, strategy, { ...PLAYER_OPTS, days }, { ads: sc.ads, orders: config.orders.length > 0 });
    const log = [{ day: 0, equity: CAPITAL, cash: CAPITAL, income: 0, grants: 0, adGrant: 0, arms: 1, lines: 0, special: 0 }];
    for (let d = 1; d <= days; d++) {
      p.runTo(born + d * REAL_DAY);
      const g = p.g;
      log.push({
        day: d,
        equity: p.snapshot().equity,
        cash: g.cash,
        income: g.income,
        grants: g.grants,
        adGrant: p.adGrant,
        arms: 1 + Object.keys(g.plants).length,
        lines: g.net.lines.length,
        special: p.specials.reduce((s, x) => s + x.profit, 0),
      });
    }
    return { seed, log, specials: p.specials, accepted: p.accepted };
  } finally {
    resetActiveConfig();
  }
}

export function playScenario(sc, seeds, days) {
  return seeds.map((seed) => playOne(sc, seed, days));
}

// ── ölçütler ──────────────────────────────────────────────────────────────────

const mean = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);
const round = (x, k = 0) => Math.round(x * 10 ** k) / 10 ** k;
const tl = (k) => Math.round(k / TL);
const at = (runs, day, key) => mean(runs.map((r) => r.log[day][key]));
const gainAt = (runs, day) => at(runs, day, "equity") - CAPITAL;

/** Bir senaryonun özet ölçütleri; `base` varsayılan senaryo koşuları (hızlanma ve günlük kâr için). */
export function measure(sc, runs, base, days) {
  const horizon = Math.min(days, 30);
  const checks = CHECK_DAYS.filter((d) => d <= horizon);
  const byDay = Object.fromEntries(checks.map((d) => [d, { cash: tl(at(runs, d, "cash")), equity: tl(at(runs, d, "equity")) }]));
  const firstArm = mean(runs.map((r) => (r.log.find((l) => l.arms > 1)?.day ?? horizon + 1)));
  const firstLine = mean(runs.map((r) => (r.log.find((l) => l.lines > 0)?.day ?? horizon + 1)));
  const phases = [[0, 7], [7, 14], [14, 30]].filter(([a]) => a < horizon).map(([a, b]) => {
    const e = Math.min(b, horizon);
    const d = (key) => at(runs, e, key) - at(runs, a, key);
    const adRev = d("adGrant");
    const gross = d("income") + d("grants");
    const gainP = at(runs, e, "equity") - at(runs, a, "equity");
    return { days: a + 1 + "-" + e, adIncomeTL: tl(adRev), grossIncomeTL: tl(gross), adShareOfRevenue: round(gross ? adRev / gross : 0, 4), adShareOfEquityGain: round(gainP > 0 ? adRev / gainP : 0, 4) };
  });
  const early = [1, 3, 7].filter((d) => d <= horizon);
  const accel = Object.fromEntries(early.map((d) => [d, round(gainAt(runs, d) / Math.max(1, gainAt(base, d)), 3)]));
  const accelAll = Object.fromEntries(checks.map((d) => [d, round(gainAt(runs, d) / Math.max(1, gainAt(base, d)), 3)]));
  // Özel sipariş.
  const specials = runs.flatMap((r) => r.specials);
  const baseDaily = (d) => Math.max(1, at(base, d, "equity") - at(base, d - 1, "equity"));
  const ratios = specials.map((s) => s.profit / baseDaily(Math.min(horizon, s.day)));
  const total14 = mean(runs.map((r) => r.specials.filter((s) => s.day <= 14).reduce((s, x) => s + x.profit, 0)));
  const eq14 = at(runs, Math.min(14, horizon), "equity");
  const perUnit = specials.length ? mean(specials.map((s) => s.profit / s.qty)) : 0;
  const m = {
    name: sc.name,
    adCoinTL: sc.adCoinTL,
    watchesAds: sc.ads,
    orders: sc.orders.length ? { count: sc.orders.length, qty: sc.orders[0].qty, bonusBps: sc.orders[0].bonusBps } : null,
    byDay,
    firstArmDay: round(firstArm, 2),
    firstLineDay: round(firstLine, 2),
    adRevenuePhases: phases,
    accelEarly: accel,
    accelVsDefault: accelAll,
    accelEarlyMax: Math.max(...Object.values(accel)),
    accelEarlyMaxFrom3: Math.max(...Object.entries(accel).filter(([d]) => Number(d) >= 3).map(([, v]) => v)),
    special: {
      delivered: round(specials.length / runs.length, 2),
      accepted: round(mean(runs.map((r) => r.accepted)), 2),
      netProfitPerOrderTL: specials.length ? tl(mean(specials.map((s) => s.profit))) : 0,
      arbitrageProfitPerUnitTL: round(perUnit / TL, 2),
      totalNetProfit14dTL: tl(total14),
      totalShareOfEquity14d: round(eq14 ? total14 / eq14 : 0, 4),
      orderProfitVsDailyMean: round(mean(ratios), 3),
      orderProfitVsDailyMax: round(ratios.length ? Math.max(...ratios) : 0, 3),
    },
  };
  m.flags = {
    earlyAccelOk: m.accelEarlyMax <= THRESHOLDS.earlyAccelMax,
    earlyAccelFrom3Ok: m.accelEarlyMaxFrom3 <= THRESHOLDS.earlyAccelMax,
    orderProfitDailyOk: m.special.orderProfitVsDailyMean <= THRESHOLDS.orderProfitDailyMax,
    orderTotalEquityOk: m.special.totalShareOfEquity14d <= THRESHOLDS.orderTotalEquityMax,
  };
  m.flags.allOk = m.flags.earlyAccelOk && m.flags.orderProfitDailyOk && m.flags.orderTotalEquityOk;
  return m;
}

// ── ikili arama ───────────────────────────────────────────────────────────────

/**
 * [lo, hi] tamsayı aralığında `ok(x)` doğru olan en büyük değeri bulur (ok monoton azalan varsayılır).
 * lo bile başarısızsa null; hi başarılıysa hi.
 */
export function searchMax(lo, hi, ok) {
  if (!ok(lo)) return null;
  if (ok(hi)) return hi;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (ok(mid)) lo = mid;
    else hi = mid;
  }
  return lo;
}

function main() {
  const args = process.argv.slice(2);
  const quick = args.includes("--quick");
  const seedsArg = args.find((a) => a.startsWith("--seeds="));
  const nSeeds = seedsArg ? Math.max(1, Number(seedsArg.slice(8))) : quick ? 3 : 6;
  const days = quick ? 14 : 30;
  const seeds = Array.from({ length: nSeeds }, (_, i) => FIRST_SEED + i * 7);
  const t0 = Date.now();
  const log = (s) => console.error(s);

  const runs = {};
  for (const sc of SCENARIOS) {
    runs[sc.name] = playScenario(sc, seeds, days);
    log("senaryo " + sc.name + " tamam (" + ((Date.now() - t0) / 1000).toFixed(0) + " sn)");
  }
  const base = runs.varsayilan;
  const scenarios = SCENARIOS.map((sc) => measure(sc, runs[sc.name], base, days));

  // Güvenli üst değer aramaları: 14 günlük koşular, diğer sınırlar (güncel LIMITS) uçta.
  const H = 14;
  const baseH = playScenario(SCENARIOS[0], seeds, H);
  const orderOk = (sc) => measure(sc, playScenario(sc, seeds, H), baseH, H).flags;
  // strict: 1., 3., 7. günlerin üçü de ≤ 2×; relaxed: 1. gün (taban kâr çok küçük, oran şişer) hariç.
  const strict = (f) => f.earlyAccelOk && f.orderProfitDailyOk && f.orderTotalEquityOk;
  const relaxed = (f) => f.earlyAccelFrom3Ok && f.orderProfitDailyOk && f.orderTotalEquityOk;
  const find = (lo, hi, make, pass) => searchMax(lo, hi, (x) => pass(orderOk(make(x))));
  const adMake = (k) => ({ name: "ara-reklam", ads: true, orders: [], adCoinTL: k * 500 });
  const qtyMake = (q) => ({ name: "ara-qty", ads: false, orders: orderList(LIMITS.orders, q, LIMITS.orderBonusBps.max), adCoinTL: 3000 });
  const bonusMake = (b) => ({ name: "ara-bonus", ads: false, orders: orderList(LIMITS.orders, LIMITS.orderQty.max, b * 100), adCoinTL: 3000 });
  const bonusTypMake = (b) => ({ name: "ara-bonus-tipik", ads: false, orders: orderList(2, 50, b * 100), adCoinTL: 3000 });
  const adLo = LIMITS.adCoin.min / TL / 500, adHi = LIMITS.adCoin.max / TL / 500;
  const bLo = LIMITS.orderBonusBps.min / 100, bHi = LIMITS.orderBonusBps.max / 100;
  const k500 = (v) => (v === null ? null : v * 500);
  const k100 = (v) => (v === null ? null : v * 100);
  const recommended = {
    strict_days_1_3_7: {
      adCoin_max_TL: k500(find(adLo, adHi, adMake, strict)),
      orderQty_max_at_max_orders_max_bonus: find(LIMITS.orderQty.min, LIMITS.orderQty.max, qtyMake, strict),
      orderBonusBps_max_at_max_orders_max_qty: k100(find(bLo, bHi, bonusMake, strict)),
      orderBonusBps_max_at_2orders_50qty: k100(find(bLo, bHi, bonusTypMake, strict)),
    },
    relaxed_days_3_7: {
      adCoin_max_TL: k500(find(adLo, adHi, adMake, relaxed)),
      orderQty_max_at_max_orders_max_bonus: find(LIMITS.orderQty.min, LIMITS.orderQty.max, qtyMake, relaxed),
      orderBonusBps_max_at_max_orders_max_qty: k100(find(bLo, bHi, bonusMake, relaxed)),
      orderBonusBps_max_at_2orders_50qty: k100(find(bLo, bHi, bonusTypMake, relaxed)),
    },
    note: "Arama: 14 günlük koşular, aynı tohumlar, ikili arama (ok monoton varsayılır); diğer sınırlar uçta. null = alt sınırda bile eşik aşılıyor. strict 1.-7. günlerin hepsini, relaxed 1. günü hariç tutar. Karar Opus'ta; schema.ts değiştirilmedi.",
  };

  const report = {
    generatedBy: "scripts/liveops-limits.mjs",
    seeds: nSeeds,
    horizonDays: days,
    thresholds: THRESHOLDS,
    limits: { adCoinTL: [LIMITS.adCoin.min / TL, LIMITS.adCoin.max / TL], orderBonusBps: [LIMITS.orderBonusBps.min, LIMITS.orderBonusBps.max], orderQty: [LIMITS.orderQty.min, LIMITS.orderQty.max] },
    scenarios,
    recommended,
    elapsedSec: Math.round((Date.now() - t0) / 1000),
  };
  const out = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "qa", "liveops-limits.json");
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(report, null, 2) + "\n");
  for (const s of scenarios) {
    console.log(
      s.name.padEnd(14) + " gün7 öz " + String(s.byDay[7]?.equity ?? "-").padStart(9) + " TL  gün14 " + String(s.byDay[14]?.equity ?? "-").padStart(9) +
        "  hızlanma(1-7) " + s.accelEarlyMax + "  ilkKol " + s.firstArmDay + "  sipariş/adet " + s.special.netProfitPerOrderTL + " TL  14g toplam %" + round(s.special.totalShareOfEquity14d * 100, 1) +
        "  bayrak " + (s.flags.allOk ? "OK" : JSON.stringify(s.flags)),
    );
  }
  console.log("Öneri: " + JSON.stringify(recommended));
  console.log("Süre: " + report.elapsedSec + " sn · rapor: qa/liveops-limits.json");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();

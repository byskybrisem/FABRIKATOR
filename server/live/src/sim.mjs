// Yapılandırma simülasyonu: oyun kataloğunun dışa aktarılmış referansına (econ-ref.json) karşı O(ürün) hesap.
import ref from "./econ-ref.mjs";
import { BPS, combineBps, DEFAULT_CONFIG } from "../../../src/liveops/schema.ts";

export const CATALOG = {
  items: new Set(ref.items.map((p) => p.id)),
  raws: new Set(ref.raws.map((r) => r.id)),
  machines: new Set(ref.machines.map((m) => m.id)),
};
const TAX = 0.05; // oyun satış vergisi (TAX_PERCENT = 5)
const RAW_BRANCH = Object.fromEntries(ref.raws.map((r) => [r.id, r.branch]));
const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : 0;
};
const pct = (x) => Math.round(x * 1000) / 10;

/** Etkin etki çarpanları (yalnız `kind`): hedef 'all', kol veya kimlik eşleşirse. */
const effectBps = (effects, kind, targets) => effects.filter((e) => e.kind === kind && (e.target === "all" || targets.includes(e.target))).map((e) => e.bps);

/** Bir yapılandırmayı bütün ürünlerde değerlendirir. `withEvents`: bütün etkinlik etkileri aynı anda etkin varsayılır. */
export function evaluate(config, withEvents = false) {
  const e = config.econ;
  const fx = withEvents ? config.events.flatMap((ev) => ev.effects) : [];
  const timeBps = (branch) => combineBps([e.time.all, e.time.branch[branch] ?? BPS, ...effectBps(fx, "time", [branch])]);
  const rawUnit = (id, price) => (price * combineBps([e.rawCost.all, e.rawCost.byKey[id] ?? BPS, ...effectBps(fx, "cost", [id, RAW_BRANCH[id]])])) / BPS;
  const rows = ref.items.map((p) => {
    const sell = Math.floor((p.price * combineBps([e.price.all, e.price.branch[p.branch] ?? BPS, e.price.item[p.id] ?? BPS, ...effectBps(fx, "price", [p.id, p.branch])])) / BPS);
    let cost = p.costOther;
    for (const [k, v] of Object.entries(p.costRaws)) cost += rawUnit(k, v);
    let supply = null;
    if (p.buyable && p.sellable) {
      // Tedarikçi: eski atölye malzemesi liste fiyatı (ithal %85), ara mamul max(%115 maliyet, %105 satış) (bölge %100).
      supply = p.store === "material" ? Math.ceil(rawUnit(p.id, p.supplyBase) * 0.85) : Math.max(Math.ceil(cost * 1.15), Math.ceil(sell * 1.05));
    }
    const net = sell * (1 - TAX) - p.freight;
    const tb = timeBps(p.branch);
    const hourly = p.tier === 1 && p.sellable && p.timeMs > 0 ? ((sell - cost) * p.out * 3_600_000) / ((p.timeMs * tb) / BPS) : null;
    return { id: p.id, branch: p.branch, sell, cost, margin: sell > 0 ? (sell - cost) / sell : -1, loss: sell < cost, supply, arbitrage: supply !== null && net > supply, net, hourly };
  });
  const byBranch = {};
  for (const r of rows) (byBranch[r.branch] ??= []).push(r.margin);
  return { rows, byBranch, early: median(rows.filter((r) => r.hourly !== null).map((r) => r.hourly)) };
}

const dailyFree = (c) => c.econ.freePack + c.quests.filter((q) => q.enabled).reduce((a, q) => a + q.reward, 0) + Math.max(...c.econ.loginRewards);

/** `base`: karşılaştırma tabanı (etkin yapılandırma ya da gömülü varsayılan). */
export function simulate(config, base = DEFAULT_CONFIG) {
  const before = evaluate(base);
  const after = evaluate(config);
  const withEvents = config.events.length ? evaluate(config, true) : null;
  const lossBefore = new Set(before.rows.filter((r) => r.loss).map((r) => r.id));
  const arbBefore = new Set(before.rows.filter((r) => r.arbitrage).map((r) => r.id));
  const newLoss = (ev) => ev.rows.filter((r) => r.loss && !lossBefore.has(r.id)).map((r) => r.id);
  const newArb = (ev) => ev.rows.filter((r) => r.arbitrage && !arbBefore.has(r.id));
  const blockers = [];
  const warnings = [];
  const lossIds = newLoss(after);
  if (lossIds.length) blockers.push(lossIds.length + " ürün zararına satılıyor: " + lossIds.slice(0, 8).join(", ") + (lossIds.length > 8 ? "…" : ""));
  const arbs = newArb(after);
  if (arbs.length) blockers.push("Tedarik/arbitraj değişmezi bozuluyor (tedarikten al-sat kâr bırakıyor): " + arbs.slice(0, 8).map((r) => r.id).join(", "));
  if (withEvents) {
    const l2 = newLoss(withEvents).filter((id) => !lossIds.includes(id));
    if (l2.length) blockers.push("Etkinlik etkileri birlikte etkinken " + l2.length + " ürün zararına satılır: " + l2.slice(0, 8).join(", "));
    const a2 = newArb(withEvents).filter((r) => !arbs.some((x) => x.id === r.id));
    if (a2.length) blockers.push("Etkinlik etkileri birlikte etkinken tedarik/arbitraj değişmezi bozulur: " + a2.slice(0, 8).map((r) => r.id).join(", "));
  }
  const branches = Object.keys(after.byBranch).map((branch) => ({
    branch,
    items: after.byBranch[branch].length,
    before: pct(median(before.byBranch[branch] ?? [])),
    after: pct(median(after.byBranch[branch])),
  }));
  const ratio = after.early > 0 ? config.econ.adCoin / after.early : null;
  const ratioBefore = before.early > 0 ? base.econ.adCoin / before.early : null;
  if (ratio !== null && ratioBefore !== null && ratio > ratioBefore * 2) warnings.push("Reklam ödülü erken oyun saatlik kârının %" + pct(ratio) + "'ine çıkıyor (şimdi %" + pct(ratioBefore) + ").");
  const freeBefore = dailyFree(base);
  const freeAfter = dailyFree(config);
  if (freeAfter > freeBefore * 2) warnings.push("Günlük ücretsiz ödül toplamı iki katından fazla artıyor.");
  const worse = branches.filter((b) => b.after < b.before - 10).map((b) => b.branch);
  if (worse.length) warnings.push("Medyan marj 10 puandan fazla düşen kollar: " + worse.join(", "));
  return {
    blockers,
    warnings,
    branches,
    lossMakers: { before: lossBefore.size, after: after.rows.filter((r) => r.loss).length, new: lossIds, withEvents: withEvents ? withEvents.rows.filter((r) => r.loss).length : null },
    supplyInvariant: { ok: arbs.length === 0 && (!withEvents || newArb(withEvents).length === 0), violations: arbs.map((r) => ({ item: r.id, netSale: Math.round(r.net), supply: r.supply })) },
    adReward: { adCoin: config.econ.adCoin, earlyHourlyProfit: Math.round(after.early), ratio: ratio === null ? null : Math.round(ratio * 10000) / 10000, ratioBefore: ratioBefore === null ? null : Math.round(ratioBefore * 10000) / 10000 },
    dailyFree: { before: freeBefore, after: freeAfter },
  };
}

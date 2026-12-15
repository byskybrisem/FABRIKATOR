// Dışarıdan gelen ödüller ("grant" komutu): satın alma, günlük ödüller, ödüllü reklam.
// advance() içinde çalışır; tek bir yerde `grants` sayacı artar, böylece kasa değişimi her zaman
// kayıt doğrulamasındaki bakiye değişmeziyle (kasa + varlıklar = sermaye + kâr + borç + grants)
// eşleşir. Satın alma kimliği (idempotency) store.ts'deki deftere bağlıdır.
import type { Game } from "../workshop.ts";
import { monetization as s } from "../i18n/monetization.ts";
import {
  adCount,
  adLeft,
  adRules,
  AD_DAILY_TOTAL,
  AD_MIN_GAP,
  BOOST_MAX_MS,
  dailyTasks,
  localDay,
  nextLogin,
  taskIds,
  type AdKind,
  type Counters,
  type Rewards,
  type TaskId,
  AD_CASH_MULT,
  SHARE_GRANT_ID,
  SHARE_REWARD,
} from "./rewards.ts";
import { adCoin, freePack, loginRewards, quest } from "../liveops/effective.ts";
import { entitlementIds, iapProducts, isIapId, MANAGER_MAX_MS, permanentSpeedBps, type Entitlement } from "./catalog.ts";

const MIN = 60_000;
const fail = (message: string): never => {
  throw new Error(message);
};

export const counters = (g: Pick<Game, "sold" | "delivered" | "plants">): Counters => ({
  sold: g.sold,
  delivered: g.delivered,
  cycles: Object.values(g.plants).reduce((s, p) => s + (p?.cycles ?? 0), 0),
});

/** Üretim hızı (baz puan, 10000 = normal): premium kalıcı avantaj + süreli reklam bonusu. */
export function speedBps(g: Pick<Game, "owned" | "rewards">, at: number) {
  let bps = 10_000;
  bps += permanentSpeedBps(g.owned);
  if (at < g.rewards.boostUntil) bps += adRules.boost.bps ?? 0;
  return bps;
}
/** `span` ms'lik işin hızlandırılmış süresi. */
export const scaleSpan = (span: number, bps: number) => Math.ceil((span * 10_000) / bps);

/** Yerel gün değiştiyse günlük sayaçları sıfırlar (kopya üzerinde). Her komutta çağrılır. */
export function rollRewards(g: Game) {
  const r = g.rewards;
  const today = localDay(g.last, r.tz);
  if (r.day >= today) return;
  g.rewards = { ...r, day: today, free: 0, doubled: 0, ads: {}, tasks: [], base: counters(g) };
}

/** Bugünün görev ilerlemesi (hedefle sınırlanmaz). */
export const taskProgress = (g: Game, id: TaskId) => {
  const key = dailyTasks[id].key;
  return Math.max(0, counters(g)[key] - g.rewards.base[key]);
};

function adGate(g: Game, kind: AdKind) {
  const r = g.rewards;
  if (adLeft(r, kind) < 1) fail(s.grant.adCap);
  if (adCount(r) >= AD_DAILY_TOTAL) fail(s.grant.adTotal);
  if (r.lastAdAt && g.last - r.lastAdAt < AD_MIN_GAP) fail(s.grant.tooFast);
  r.ads = { ...r.ads, [kind]: (r.ads[kind] ?? 0) + 1 };
  r.lastAdAt = g.last;
}

const runningAt = (g: Game) =>
  (g.job > 0 && g.ready - g.last >= MIN) || Object.values(g.plants).some((p) => p && p.queue > 0 && p.ready - g.last >= MIN);

/**
 * `g` zaten bir kopyadır ve `rollRewards` uygulanmıştır. Başarısızlık Error fırlatır (kayıt değişmez).
 * Dönen değer: eklenen sanal para (kuruş), arayüz ve analitik için.
 */
export function applyGrant(g: Game, id: string | undefined, tz?: number): number {
  if (typeof id !== "string") return fail(s.grant.rewardNotFound);
  if (tz !== undefined) {
    if (!Number.isInteger(tz) || tz < -840 || tz > 840) fail(s.grant.badTimezone);
    if (tz !== g.rewards.tz) {
      g.rewards = { ...g.rewards, tz };
      rollRewards(g);
    }
  }
  g.rewards = { ...g.rewards, ads: { ...g.rewards.ads }, tasks: [...g.rewards.tasks], base: { ...g.rewards.base } };
  const r = g.rewards;
  const today = localDay(g.last, r.tz);
  let amount = 0;
  const [kind, sub = ""] = id.split(":");
  if (kind === "iap") {
    if (!isIapId(sub)) return fail(s.grant.productNotFound);
    const product = iapProducts[sub];
    const owned = new Set(g.owned);
    amount = product.cash;
    if (product.managerMs) r.managerMs = Math.min(MANAGER_MAX_MS, (r.managerMs ?? 0) + product.managerMs);
    // Kalıcı avantajlar kalıcıdır ve para vermez (yalnız tüketilebilir paketler para verir).
    if (product.kind === "nonConsumable") {
      g.owned = entitlementIds.filter((e) => owned.has(e) || product.entitlements.includes(e));
    }
  } else if (kind === "restore") {
    // Mağazadaki GEÇERLİ kalıcı satın almanın avantajlarını geri yazar. Para HİÇ vermez:
    // yeni cihaz/yeniden kurulum ve iade sonrası eşitleme için.
    if (!isIapId(sub)) return fail(s.grant.productNotFound);
    const product = iapProducts[sub];
    if (product.kind !== "nonConsumable") return fail(s.grant.restoreOnlyPermanent);
    const owned = new Set(g.owned);
    g.owned = entitlementIds.filter((e) => owned.has(e) || product.entitlements.includes(e));
  } else if (kind === "revoke") {
    // İade/iptal: yalnız `owned` değişir. Kasa, `grants` ve bakiye değişmezi DOKUNULMAZ (oyuncu kaydı
    // bozulmaz). İmparatorluk iptalinde üretim ve lüks de gider; üretim/lüks iptalinde de
    // imparatorluk düşer (kaydın değişmezi: imparatorluk ikisini de içerir). "cash": tüketilebilir paket
    // iadesi yalnız deftere not düşer, kasadan para geri çekilmez.
    if (sub === "cash") return 0;
    if (!entitlementIds.includes(sub as Entitlement)) return fail(s.grant.advantageNotFound);
    const drop = new Set<Entitlement>([sub as Entitlement]);
    if (sub === "empire") drop.add("production").add("luxury");
    else if (sub === "production" || sub === "luxury") drop.add("empire");
    g.owned = g.owned.filter((e) => !drop.has(e));
  } else if (id === "login") {
    const login = nextLogin(r, today, loginRewards(g.last));
    if (login.claimedToday) fail(s.grant.loginClaimed);
    r.loginDay = today;
    r.streak = login.streak;
    amount = login.amount;
  } else if (id === "free") {
    if (r.free) fail(s.grant.freeClaimed);
    r.free = 1;
    amount = freePack(g.last);
  } else if (kind === "task") {
    if (!taskIds.includes(sub as TaskId)) return fail(s.grant.taskNotFound);
    const task = quest(sub as TaskId, g.last);
    if (!task.enabled) fail(s.grant.taskDisabled);
    if (r.tasks.includes(sub as TaskId)) fail(s.grant.taskClaimed);
    if (taskProgress(g, sub as TaskId) < task.goal) fail(s.grant.taskNotDone);
    r.tasks.push(sub as TaskId);
    amount = task.reward;
  } else if (kind === "ad") {
    if (!Object.hasOwn(adRules, sub)) return fail(s.grant.rewardNotFound);
    const ad = sub as AdKind;
    const rule = adRules[ad];
    // Önkoşullar adGate'ten ÖNCE denetlenir: reddedilen istek hak tüketmez.
    if (ad === "double") {
      if (r.loginDay !== today) fail(s.grant.loginFirst);
      if (r.doubled) fail(s.grant.doubled);
    }
    if (ad === "taskBonus" && !r.tasks.length) fail(s.grant.taskFirst);
    if (ad === "boost" && r.boostUntil - g.last > BOOST_MAX_MS - (rule.minutes ?? 0) * MIN) fail(s.grant.boostLong);
    if (ad === "speedup" && !runningAt(g)) fail(s.grant.noJob);
    adGate(g, ad);
    if (ad === "coin") amount = adCoin(g.last);
    else if (ad === "double") {
      r.doubled = 1;
      amount = loginRewards(g.last)[r.streak - 1];
    } else if (ad === "taskBonus") {
      amount = Math.floor(r.tasks.reduce((s, t) => s + quest(t, g.last).reward, 0) / 2);
    } else if (ad === "boost") {
      r.boostUntil = Math.max(r.boostUntil, g.last) + (rule.minutes ?? 0) * MIN;
    } else if (ad === "efficiency") {
      r.effUntil = Math.max(r.effUntil, g.last) + (rule.minutes ?? 0) * MIN;
    } else if (ad === "speedup") {
      const half = (ready: number) => g.last + Math.ceil((ready - g.last) / 2);
      if (g.job > 0 && g.ready - g.last >= MIN) g.ready = half(g.ready);
      g.plants = Object.fromEntries(
        Object.entries(g.plants).map(([k, p]) => [k, p && p.queue > 0 && p.ready - g.last >= MIN ? { ...p, ready: half(p.ready) } : p]),
      ) as Game["plants"];
    }
    amount *= AD_CASH_MULT;
  } else if (id === SHARE_GRANT_ID) {
    // Tek seferlik paylaşım hediyesi: paylaşım doğrulanmaz (Apple kuralı), yalnız bir kez verilir.
    if (r.shared) fail(s.grant.shareClaimed);
    if (g.sold === 0 && g.delivered === 0) fail(s.grant.shareTooEarly);
    r.shared = 1;
    amount = SHARE_REWARD;
  } else fail(s.grant.rewardNotFound);
  g.cash += amount;
  g.grants += amount;
  return amount;
}

/** Kayıt doğrulaması: ödül ve sahiplik alanları. Hata fırlatır. */
export function validateRewards(g: Game) {
  const bad = (): never => fail("Atölye kaydı tutarsız.");
  const ok = (v: unknown, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(v) && (v as number) >= 0 && (v as number) <= max;
  const r = g.rewards as Rewards | undefined;
  if (!r || !ok(g.grants) || !Array.isArray(g.owned)) return bad();
  if (new Set(g.owned).size !== g.owned.length || g.owned.some((e) => !entitlementIds.includes(e))) bad();
  if (g.owned.includes("empire") && !(g.owned.includes("production") && g.owned.includes("luxury"))) bad();
  if (!Number.isInteger(r.tz) || r.tz < -840 || r.tz > 840) bad();
  for (const k of ["day", "loginDay", "lastAdAt", "boostUntil", "effUntil"] as const) if (!ok(r[k])) bad();
  if (!ok(r.managerMs ?? 0, MANAGER_MAX_MS)) bad();
  if (!ok(r.shared ?? 0, 1)) bad();
  if (!ok(r.streak, 7) || !ok(r.free, 1) || !ok(r.doubled, 1)) bad();
  if (!r.ads || typeof r.ads !== "object" || Object.entries(r.ads).some(([k, v]) => !Object.hasOwn(adRules, k) || !ok(v, adRules[k as AdKind].cap))) bad();
  if (!Array.isArray(r.tasks) || new Set(r.tasks).size !== r.tasks.length || r.tasks.some((t) => !taskIds.includes(t))) bad();
  if (!r.base || !(["sold", "delivered", "cycles"] as const).every((k) => ok(r.base[k]))) bad();
  if (r.boostUntil > g.last + BOOST_MAX_MS + MIN || r.effUntil > g.last + BOOST_MAX_MS + MIN) bad();
  if (!g.pace || typeof g.pace !== "object" || Object.values(g.pace).some((v) => !Number.isSafeInteger(v) || v < 10_000 || v > 30_000)) bad();
}

// Etkin LiveOps yapılandırması: oyun motoru ve arayüz ekonomi değerlerini YALNIZ buradaki getter'lardan
// okur. Varsayılan (DEFAULT_CONFIG) bugünkü oyunla birebir aynıdır; getter'lar o durumda kimlik değer döndürür.
// Uzaktan gelen belge yalnız doğrulanıp (sync.ts) `setActiveConfig` ile atomik olarak değiştirilir. Değişiklik
// yalnız kullanım anını etkiler: satın alınmış varlıklar, kuyruktaki işler ve kayıtlı maliyetler değişmez.
// Tutarlar kuruş (tam sayı), çarpanlar baz puandır (10000 = 1×).
import {
  applyBps,
  BPS,
  combineBps,
  DEFAULT_CONFIG,
  LIMITS,
  type Announcement,
  type EffectKind,
  type LiveConfig,
  type LiveEvent,
  type QuestId,
  type SpecialOrder,
} from "./schema.ts";

let active: LiveConfig = DEFAULT_CONFIG;
let revision = 0;
const listeners = new Set<() => void>();

/** Etkin yapılandırmayı atomik değiştirir (çağıran belgeyi önceden doğrulamış olmalı). */
export function setActiveConfig(config: LiveConfig) {
  active = config;
  revision++;
  for (const l of [...listeners])
    try {
      l();
    } catch {
      // Dinleyici hatası oyunu etkilemez.
    }
}
export const resetActiveConfig = () => setActiveConfig(DEFAULT_CONFIG);
export const activeConfig = (): LiveConfig => active;
/** Her değişimde artar (arayüz yeniden çizimi için). */
export const configRevision = () => revision;
export function subscribeConfig(cb: () => void) {
  listeners.add(cb);
  return () => void listeners.delete(cb);
}

const neutral = () => active === DEFAULT_CONFIG;
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const inWindow = (x: { from: number; to: number }, now: number) => now >= x.from && now < x.to;

export const activeEvents = (now: number = Date.now()): LiveEvent[] => active.events.filter((e) => inWindow(e, now));
export const activeAnnouncements = (now: number = Date.now()): Announcement[] => active.announcements.filter((a) => inWindow(a, now));
export const activeOrders = (now: number = Date.now()): SpecialOrder[] => active.orders.filter((o) => inWindow(o, now));

/** Etkin etkinliklerden `kind` türündeki, hedefi "all" veya `targets` içinde olan çarpanlar. */
function eventBps(kind: EffectKind, targets: readonly string[], now: number): number[] {
  const out: number[] = [];
  for (const e of active.events)
    if (inWindow(e, now)) for (const f of e.effects) if (f.kind === kind && (f.target === "all" || targets.includes(f.target))) out.push(f.bps);
  return out;
}

/** Ödüllü reklam "Ücretsiz sermaye" tutarı (kuruş). */
export function adCoin(now: number = Date.now()): number {
  const base = active.econ.adCoin;
  const ev = eventBps("adCoin", [], now);
  return clamp(ev.length ? applyBps(base, combineBps(ev)) : base, LIMITS.adCoin.min, LIMITS.adCoin.max);
}
/** 7 günlük giriş serisi tutarları (kuruş). */
export function loginRewards(now: number = Date.now()): number[] {
  const ev = eventBps("login", [], now);
  const bps = ev.length ? combineBps(ev) : BPS;
  return active.econ.loginRewards.map((v) => clamp(bps === BPS ? v : applyBps(v, bps), LIMITS.reward.min, LIMITS.reward.max));
}
export const freePack = (_now: number = Date.now()): number => clamp(active.econ.freePack, LIMITS.reward.min, LIMITS.reward.max);

export type QuestRule = { enabled: boolean; goal: number; reward: number };
/** Günlük görev: aktiflik, hedef ve ödül (yapılandırmada yoksa varsayılan). */
export function quest(id: QuestId, _now: number = Date.now()): QuestRule {
  const q = active.quests.find((x) => x.id === id) ?? DEFAULT_CONFIG.quests.find((x) => x.id === id)!;
  return { enabled: q.enabled, goal: clamp(q.goal, LIMITS.questGoal.min, LIMITS.questGoal.max), reward: clamp(q.reward, LIMITS.reward.min, LIMITS.reward.max) };
}

/** Ürün satış fiyatı çarpanı (tümü × kol × ürün × etkin etkinlikler). */
export function priceBps(item: string, branch: string, now: number = Date.now()): number {
  if (neutral()) return BPS;
  const p = active.econ.price;
  const b = (p.branch as Record<string, number>)[branch] ?? BPS;
  const i = Object.hasOwn(p.item, item) ? p.item[item] : BPS;
  return combineBps([p.all, b, i, ...eventBps("price", [item, branch], now)]);
}
/** Hammadde alış maliyeti çarpanı. `branch` verilirse kol hedefli etkinlikler de uygulanır. */
export function rawCostBps(raw: string, now: number = Date.now(), branch = ""): number {
  if (neutral()) return BPS;
  const c = active.econ.rawCost;
  const i = Object.hasOwn(c.byKey, raw) ? c.byKey[raw] : BPS;
  return combineBps([c.all, i, ...eventBps("cost", branch ? [raw, branch] : [raw], now)]);
}
/** Hammadde çarpanı hiçbir kalemde etkin değil mi (maliyet türetmede hızlı yol). */
export function rawCostNeutral(now: number = Date.now()): boolean {
  if (neutral()) return true;
  const c = active.econ.rawCost;
  return c.all === BPS && Object.keys(c.byKey).length === 0 && !active.events.some((e) => inWindow(e, now) && e.effects.some((f) => f.kind === "cost"));
}
/** Üretim süresi çarpanı (yalnız yeni başlayan işlere uygulanır). */
export function timeBps(branch: string, now: number = Date.now()): number {
  if (neutral()) return BPS;
  const t = active.econ.time;
  const b = (t.branch as Record<string, number>)[branch] ?? BPS;
  return combineBps([t.all, b, ...eventBps("time", [branch], now)]);
}
/** Yeni makine/hat/tesis alış fiyatı çarpanı. */
export function machineBps(machine: string): number {
  if (neutral()) return BPS;
  const m = active.econ.machine;
  return combineBps([m.all, Object.hasOwn(m.byKey, machine) ? m.byKey[machine] : BPS]);
}
/** Bakım ve onarım gideri çarpanı. */
export const upkeepBps = (): number => (neutral() ? BPS : combineBps([active.econ.upkeep]));

/** Kuruş tutarı × çarpan (tam sayı, aşağı yuvarlanır); kimlik çarpanda tutar aynen döner. */
export const scaleMoney = (amount: number, bps: number): number => (bps === BPS ? amount : applyBps(amount, bps));
/** Süre (ms) × çarpan (tam sayı, yukarı yuvarlanır, en az 1). */
export const scaleTime = (ms: number, bps: number): number => (bps === BPS ? ms : Math.max(1, Math.ceil((ms * bps) / BPS)));

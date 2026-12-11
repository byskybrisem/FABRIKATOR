// Kalite (1–5 yıldız), marka puanı ve karaborsa (risk, polis baskını).
// Saf motor kodu: React ve workshop.ts bağımlılığı yok (döngüsel içe aktarma olmasın).
// Tüm alanlar kayıtta isteğe bağlıdır; eski kayıtlar göç olmadan yüklenir.

/** Bir oyun günü (ms). workshop.ts DAY ile aynı olmalı (test denetler). */
export const GAME_DAY = 300_000;

// ── Kalite ────────────────────────────────────────────────────────────────────
export const STAR_MIN = 1;
export const STAR_MAX = 5;
/** Eski kayıttaki (yıldızı bilinmeyen) stok bu yıldızda sayılır; fiyat etkisi yoktur. */
export const BASE_STARS = 1;
/** Kaliteli malzeme: kullanılan malzemenin kayıtlı maliyetinin bu yüzdesi kadar ek nakit. */
export const PREMIUM_PERCENT = 25;
/** Her yıldızın toptan fiyata katkısı (baz puan): 1★ = liste, 5★ = +%24. */
export const STAR_PRICE_BPS = 600;

/** Kalite girdileri: makine (hat seviyesi), ekip (tam kadro) ve malzeme. */
export function batchStars(level: number, workers: number, premium: boolean) {
  const machine = Math.max(0, Math.min(2, level - 1));
  const crew = workers >= level + 1 ? 1 : 0;
  return clampStars(STAR_MIN + machine + crew + (premium ? 1 : 0));
}
/** Ortalama yıldızı ★ dizisine çevirir (kesir aşağı yuvarlanır). */
export function starText(n: number) {
  const k = Math.max(STAR_MIN, Math.min(STAR_MAX, Math.floor(n + 1e-9)));
  return "★".repeat(k) + "☆".repeat(STAR_MAX - k);
}
export const clampStars = (n: number) => Math.max(STAR_MIN, Math.min(STAR_MAX, n));

/** Stok kaydındaki yıldız puanı (adet × yıldız). `qs` yoksa eski stok: BASE_STARS. */
export type Starred = { qty: number; qs?: number };
export const starPoints = (s: Starred) => (s.qs === undefined ? s.qty * BASE_STARS : s.qs);
/** Ortalama yıldız (ondalıklı, 1–5). Boş stokta BASE_STARS. */
export const avgStars = (s: Starred) => (s.qty > 0 ? clampStars(starPoints(s) / s.qty) : BASE_STARS);
/** Stoktan `qty` adet çıkarken düşülecek yıldız puanı (orantılı, tam sayı). */
export const starsOut = (s: Starred, qty: number) =>
  s.qty > 0 ? (qty >= s.qty ? starPoints(s) : Math.round((starPoints(s) * qty) / s.qty)) : 0;
/** Kaliteye göre toptan birim fiyat (kuruş, tam sayı). */
export const qualityPrice = (price: number, stars: number) =>
  Math.round((price * (10_000 + Math.round((clampStars(stars) - 1) * STAR_PRICE_BPS))) / 10_000);

// ── Marka ─────────────────────────────────────────────────────────────────────
/** Marka puanı kayıtta onda bir hassasiyetle tutulur (0–1000 = 0–100 puan). */
export const BRAND_MAX = 1000;
/** Kademe eşikleri (onda bir puan): 20 / 45 / 75 puan. */
export const BRAND_TIERS = [200, 450, 750] as const;
export const brandOf = (g: { brand?: number }) => g.brand ?? 0;
export const brandPoints = (g: { brand?: number }) => Math.floor(brandOf(g) / 10);
export function brandTier(g: { brand?: number }) {
  const b = brandOf(g);
  return BRAND_TIERS.filter((t) => b >= t).length;
}
/** Bir sonraki kademenin eşiği (onda bir); son kademede null. */
export function nextTier(g: { brand?: number }) {
  const b = brandOf(g);
  return BRAND_TIERS.find((t) => b < t) ?? null;
}
/** Yasal satıştan kazanılan marka (onda bir puan): parti başına yıldız × 5. */
export const brandGain = (qty: number, batch: number, stars: number) =>
  Math.max(0, Math.round((qty / Math.max(1, batch)) * clampStars(stars) * 5));
export const addBrand = (g: { brand?: number }, gain: number) => {
  if (gain > 0) g.brand = Math.min(BRAND_MAX, brandOf(g) + gain);
};
/** Marka kademesinin müşteri tekliflerine etkisi: ek teklif, ek parti, fiyat çarpanı payı. */
export function brandOfferBoost(tier: number) {
  return { extra: tier >= 2 ? 1 : 0, lots: tier, factor: tier * 0.05 };
}

// ── Karaborsa ─────────────────────────────────────────────────────────────────
/** Karaborsa birim fiyatı: günün toptan fiyatının 2 katı, vergisiz (nakliye yine ödenir). */
export const BM_PRICE_MULT = 2;
/** Tek satışta en çok kaç parti. */
export const BM_MAX_LOTS = 3;
/** Risk 0–100. Her satış: taban + parti başına. */
export const BM_HEAT_BASE = 6;
export const BM_HEAT_PER_LOT = 6;
/** Risk her oyun gününde bu kadar düşer (bir gün = 5 dakika). */
export const BM_DECAY_PER_DAY = 20;
/** Bu riskin altında baskın ihtimali tabandır. */
export const BM_SAFE_HEAT = 30;
/** Baskında el konulan kasa payı ve marka kaybı. */
export const RAID_CASH_PERCENT = 40;
export const RAID_BRAND_PERCENT = 30;
export const RAID_BRAND_MIN = 100;
/** Baskından sonra risk bu değerden başlar. */
export const RAID_HEAT_AFTER = 20;

export type BlackMarket = {
  /** Son satıştaki risk (0–100). */
  heat: number;
  /** `heat` değerinin yazıldığı oyun zamanı (ms). */
  at: number;
  /** Karaborsa satışı sayısı (baskın zarının tohumu). */
  seq: number;
  /** Karaborsadan giren brüt tutar (kuruş). */
  earned: number;
  /** Baskınlarda el konulan toplam (kuruş, gider). */
  lost: number;
  raids: number;
  /** Son baskın: zaman ve el konulan tutar. */
  raid?: { at: number; amount: number };
};
export const emptyBm = (): BlackMarket => ({ heat: 0, at: 0, seq: 0, earned: 0, lost: 0, raids: 0 });

/** Şu anki risk: son değerden geçen gün kadar düşülmüş. */
export function heatNow(bm: BlackMarket | undefined, now: number) {
  if (!bm || bm.heat <= 0) return 0;
  const days = Math.max(0, now - bm.at) / GAME_DAY;
  return Math.max(0, Math.round(bm.heat - days * BM_DECAY_PER_DAY));
}
export const heatAdd = (lots: number) => BM_HEAT_BASE + BM_HEAT_PER_LOT * Math.max(1, lots);
/** Satış sonrası riske göre baskın ihtimali (0–0,75). */
export function raidChance(heat: number) {
  const over = Math.max(0, heat - BM_SAFE_HEAT);
  return Math.min(0.75, 0.03 + over * 0.008);
}
/** Riskin tekrar güvenli eşiğe inmesine kalan süre (ms). */
export function coolDownMs(heat: number) {
  return heat <= BM_SAFE_HEAT ? 0 : Math.ceil(((heat - BM_SAFE_HEAT) / BM_DECAY_PER_DAY) * GAME_DAY);
}
/** Tohumlu, tekrar üretilebilir zar (mulberry32 tek adım). */
export function raidRoll(born: number, seq: number) {
  let a = ((born % 2147483647) ^ Math.imul(seq + 1, 2246822519)) >>> 0;
  a = (a + 0x6d2b79f5) >>> 0;
  let t = a;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const raidLoss = (cash: number) => Math.max(0, Math.floor((cash * RAID_CASH_PERCENT) / 100));
export const raidBrandLoss = (brand: number) =>
  Math.min(brand, Math.max(RAID_BRAND_MIN, Math.round((brand * RAID_BRAND_PERCENT) / 100)));

const int = (x: unknown) => Number.isSafeInteger(x) && (x as number) >= 0;
/** Kayıt doğrulaması (isteğe bağlı alanlar). */
export function validBrand(brand: unknown, bm: unknown) {
  if (brand !== undefined && (!int(brand) || (brand as number) > BRAND_MAX)) return false;
  if (bm === undefined) return true;
  if (typeof bm !== "object" || bm === null) return false;
  const b = bm as BlackMarket;
  if (!(["heat", "at", "seq", "earned", "lost", "raids"] as const).every((k) => int(b[k])) || b.heat > 100) return false;
  if (b.raid !== undefined && (typeof b.raid !== "object" || b.raid === null || !int(b.raid.at) || !int(b.raid.amount))) return false;
  return true;
}
export const validStars = (qty: number, qs: unknown) =>
  qs === undefined || (int(qs) && (qs as number) >= qty * STAR_MIN && (qs as number) <= qty * STAR_MAX);

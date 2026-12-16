// Lüks Yaşam: oyuncunun kazancıyla araba, saat ve ev alabildiği koleksiyon.
// Saf modül (React, yerel modül ve workshop bağımlılığı yok); para kuruş cinsinden tam sayıdır.
//
// Ekonomi kuralları (kalıcı):
// - Her ürün tektir; satın alma kasadan, yetmezse bankadan ödenir. Kayıtlı değer = ödenen bedel.
// - Satış her zaman zararla olur (araba %70, saat %80, ev %92 geri alım): al-sat ile para basılamaz.
//   Satış zararı net kârdan düşer; varlık = sermaye + kâr + hibe − borç değişmezi korunur.
// - Evler günde bedelinin binde 0,8'i kadar kira getirir (banka mevduat faizinden düşük); kapalı
//   kalınan süre için en fazla LUX_CATCHUP gün yazılır.
// - Prestij puanı yalnız elde tutulan ürünlerden gelir; her seviye müşteri tekliflerinin fiyatına
//   +%2 (en çok +%10) ekler. Ürün satılınca avantaj da gider.
import type { LuxArtId } from "./design/luxuryArt.ts";

export type LuxKind = "car" | "watch" | "house";
export type LuxId = LuxArtId;
export type LuxItem = { id: LuxId; kind: LuxKind; tier: 1 | 2 | 3 | 4 | 5; price: number };

const TL = 100;
/** Katalog: kategori başına beş kademe (ucuzdan efsaneye). */
export const LUX_ITEMS: readonly LuxItem[] = [
  { id: "watch1", kind: "watch", tier: 1, price: 25_000 * TL },
  { id: "watch2", kind: "watch", tier: 2, price: 180_000 * TL },
  { id: "watch3", kind: "watch", tier: 3, price: 1_200_000 * TL },
  { id: "watch4", kind: "watch", tier: 4, price: 8_500_000 * TL },
  { id: "watch5", kind: "watch", tier: 5, price: 45_000_000 * TL },
  { id: "car1", kind: "car", tier: 1, price: 450_000 * TL },
  { id: "car2", kind: "car", tier: 2, price: 3_200_000 * TL },
  { id: "car3", kind: "car", tier: 3, price: 12_000_000 * TL },
  { id: "car4", kind: "car", tier: 4, price: 48_000_000 * TL },
  { id: "car5", kind: "car", tier: 5, price: 260_000_000 * TL },
  { id: "house1", kind: "house", tier: 1, price: 2_800_000 * TL },
  { id: "house2", kind: "house", tier: 2, price: 11_000_000 * TL },
  { id: "house3", kind: "house", tier: 3, price: 55_000_000 * TL },
  { id: "house4", kind: "house", tier: 4, price: 180_000_000 * TL },
  { id: "house5", kind: "house", tier: 5, price: 950_000_000 * TL },
];
export const LUX_KINDS: readonly LuxKind[] = ["car", "watch", "house"];
const byId: Record<string, LuxItem> = Object.fromEntries(LUX_ITEMS.map((i) => [i.id, i]));
export const luxItem = (id: string): LuxItem | undefined => (Object.hasOwn(byId, id) ? byId[id] : undefined);

/** Geri alım oranı (baz puan): satışta ödenen bedelin bu kadarı geri gelir. */
export const RESALE_BPS: Record<LuxKind, number> = { car: 7000, watch: 8000, house: 9200 };
/** Evin günlük kira geliri (bedelin baz puanı). Mevduat faizinin (DEPOSIT_BPS = 20) altında. */
export const RENT_BPS = 8;
/** Uzun süre kapalı kalınca en fazla bu kadar günün kirası yazılır. */
export const LUX_CATCHUP = 3;
/** Kademe başına prestij puanı. */
export const TIER_POINTS = [0, 1, 3, 8, 20, 50] as const;
/** Seviye eşikleri (puan): 1 → Girişimci … 5 → Efsane. */
export const LEVEL_POINTS = [1, 8, 30, 80, 180] as const;
/** Prestij seviyesi başına teklif fiyatı artışı (çarpan payı). */
export const PERK_PER_LEVEL = 0.02;

export type Lux = {
  v: 1;
  /** Sahip olunan ürünler ve ödenen bedel (kuruş). */
  own: Partial<Record<LuxId, number>>;
  /** Toplam alış bedeli. */
  spent: number;
  /** Satışlarda gerçekleşen toplam zarar (gider). */
  loss: number;
  /** Evlerden toplam kira geliri. */
  rent: number;
  /** Kiranın işlendiği son oyun günü. */
  rentDay: number;
  /** Satılan ürün sayısı. */
  sold: number;
};

export const emptyLux = (today: number): Lux => ({ v: 1, own: {}, spent: 0, loss: 0, rent: 0, rentDay: today, sold: 0 });
export const cloneLux = (l: Lux): Lux => ({ ...l, own: { ...l.own } });

const ownedIds = (l: Lux | undefined) => (l ? (Object.keys(l.own) as LuxId[]) : []);
/** Koleksiyonun kayıtlı değeri (varlıklara eklenir). */
export const luxValue = (l: Lux | undefined) => ownedIds(l).reduce((s, id) => s + (l!.own[id] ?? 0), 0);
/** Net kâra etkisi: kira geliri − satış zararı. */
export const luxProfit = (l: Lux | undefined) => (l ? l.rent - l.loss : 0);
/** Satışta geri gelecek tutar. */
export const resaleOf = (id: LuxId, paid: number) => Math.floor((paid * RESALE_BPS[byId[id].kind]) / 10000);
const rentOf = (paid: number) => Math.floor((paid * RENT_BPS) / 10000);
/** Sahip olunan evlerin günlük toplam kirası. */
export const dailyRent = (l: Lux | undefined) =>
  ownedIds(l).reduce((s, id) => s + (byId[id].kind === "house" ? rentOf(l!.own[id] ?? 0) : 0), 0);

export type Prestige = { points: number; level: number; next: number | null; prev: number; perk: number };
/** Prestij: elde tutulan ürünlerin kademe puanları toplamı ve seviyesi (0–5). */
export function prestige(l: Lux | undefined): Prestige {
  const points = ownedIds(l).reduce((s, id) => s + TIER_POINTS[byId[id].tier], 0);
  let level = 0;
  while (level < LEVEL_POINTS.length && points >= LEVEL_POINTS[level]) level++;
  return {
    points,
    level,
    prev: level === 0 ? 0 : LEVEL_POINTS[level - 1],
    next: level < LEVEL_POINTS.length ? LEVEL_POINTS[level] : null,
    perk: level * PERK_PER_LEVEL,
  };
}
/** Teklif fiyatı çarpanına eklenen pay. Koleksiyon yoksa 0 (eski kayıtlarda teklifler aynı kalır). */
export const offerPerk = (l: Lux | undefined) => (l ? prestige(l).perk : 0);

export type Wallet = { cash: number; bank: number };
type Errors = { unknown: string; owned: string; notOwned: string; funds: string };
function need(ok: unknown, msg: string): asserts ok {
  if (!ok) throw new Error(msg);
}

/** Kasadan, yetmezse bankadan öder. */
function pay(w: Wallet, amount: number) {
  const fromCash = Math.min(w.cash, amount);
  w.cash -= fromCash;
  w.bank -= amount - fromCash;
}

/** Satın alma. `w` ve `l` yerinde değişir; `l` önceden kopyalanmış olmalıdır. */
export function luxBuy(w: Wallet, l: Lux, id: string, today: number, e: Errors) {
  const item = luxItem(id);
  need(item, e.unknown);
  need(l.own[item.id] === undefined, e.owned);
  need(w.cash + w.bank >= item.price, e.funds);
  // İlk ev alınırken kira günü bugünden başlar (geçmiş günler için kira yazılmaz).
  if (item.kind === "house" && dailyRent(l) === 0) l.rentDay = today;
  pay(w, item.price);
  l.own[item.id] = item.price;
  l.spent += item.price;
}

/** Satış: geri alım bedeli kasaya girer, aradaki fark zarar yazılır. Dönen: kasaya giren tutar. */
export function luxSell(w: Wallet, l: Lux, id: string, e: Errors) {
  const item = luxItem(id);
  need(item, e.unknown);
  const paid = l.own[item.id];
  need(paid !== undefined, e.notOwned);
  const back = resaleOf(item.id, paid);
  w.cash += back;
  l.loss += paid - back;
  l.sold += 1;
  delete l.own[item.id];
  return back;
}

/** Yeni oyun günlerinin ev kirasını kasaya yazar (en fazla LUX_CATCHUP gün). Dönen: yazılan kira. */
export function luxRentDays(w: Wallet, l: Lux, today: number) {
  if (l.rentDay >= today) return 0;
  const days = Math.min(today - l.rentDay, LUX_CATCHUP);
  const amount = dailyRent(l) * days;
  w.cash += amount;
  l.rent += amount;
  l.rentDay = today;
  return amount;
}

const nat = (n: unknown) => Number.isSafeInteger(n) && (n as number) >= 0;
/** Kayıt doğrulaması: yoksa geçerlidir; varsa her alan tutarlı olmalıdır. */
export function validLux(l: unknown): boolean {
  if (l === undefined) return true;
  if (typeof l !== "object" || l === null) return false;
  const x = l as Record<string, unknown>;
  if (x.v !== 1 || !["spent", "loss", "rent", "rentDay", "sold"].every((k) => nat(x[k]))) return false;
  const own = x.own;
  if (typeof own !== "object" || own === null || Array.isArray(own)) return false;
  let value = 0;
  for (const [id, paid] of Object.entries(own)) {
    if (!luxItem(id) || !Number.isSafeInteger(paid) || (paid as number) <= 0) return false;
    value += paid as number;
  }
  // Elde tutulanların bedeli toplam harcamayı aşamaz.
  return value <= (x.spent as number);
}

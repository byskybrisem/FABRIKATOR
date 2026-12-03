// KPI hesapları: saf fonksiyonlar. Girdi, cihazdaki `analytics_event` satırlarıdır.
//
// ÖNEMLİ: Cihaz GERÇEK parayı bilmez (mağaza fiyatı, kur, vergi, Apple/Google komisyonu
// ve reklam eCPM'i cihazda yoktur). Bu yüzden burada gelir, ARPU, ARPPU ya da reklam
// geliri HESAPLANMAZ ve sahte bir gösterge üretilmez. Gelir: App Store Connect
// (satış/ödeme) ve AdMob raporlarından okunur; bkz. docs/monetization/ANALYTICS.md.
import type { Row } from "./model.ts";

export const REVENUE_NOTE =
  "Gelir bu cihazda ölçülmez. Satın alma geliri App Store Connect, reklam geliri AdMob raporlarından okunur.";

const sum = (rows: Row[], event: string, from = -Infinity, to = Infinity) =>
  rows.reduce((n, r) => (r.event === event && r.day >= from && r.day <= to ? n + r.count : n), 0);

/** İlk açılış günü (UTC gün no); kayıt yoksa null. */
export function firstOpenDay(rows: Row[]): number | null {
  let first: number | null = null;
  for (const r of rows) if (r.event === "first_open" && (first === null || r.day < first)) first = r.day;
  return first;
}

/** Aktif günler (daily_login satırları); sıralı, tekil. */
export function activeDays(rows: Row[]): number[] {
  return [...new Set(rows.filter((r) => r.event === "daily_login" && r.count > 0).map((r) => r.day))].sort((a, b) => a - b);
}

/** DAU (cihaz içi): bugün aktif mi → 0/1. */
export const dau = (rows: Row[], today: number): 0 | 1 => (activeDays(rows).includes(today) ? 1 : 0);

/** Son `n` günde (bugün dahil) aktif gün sayısı. */
export const activeDaysIn = (rows: Row[], today: number, n: number) =>
  activeDays(rows).filter((d) => d > today - n && d <= today).length;

export type Retention = {
  /** N. gün (1, 7, 30). */
  n: number;
  /** N gün geçti mi (bugün >= ilk açılış + N)? Geçmediyse ölçülemez. */
  eligible: boolean;
  /** İlk açılıştan tam N gün sonra aktif oldu mu? (klasik "N. gün tutma"). */
  retained: boolean;
  /** Hedef gün (UTC gün no) ya da ilk açılış yoksa null. */
  day: number | null;
};

/** D-N tutma: ilk açılış günü + N günü aktif mi. İlk açılış yoksa ölçülemez. */
export function retention(rows: Row[], today: number, n: number): Retention {
  const first = firstOpenDay(rows);
  if (first === null) return { n, eligible: false, retained: false, day: null };
  const day = first + n;
  return { n, eligible: today >= day, retained: activeDays(rows).includes(day), day };
}

/** Penceredeki (bugün dahil son `n` gün) olay toplamları. */
export function windowCounts(rows: Row[], today: number, n: number): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of rows) if (r.day > today - n && r.day <= today) out[r.event] = (out[r.event] ?? 0) + r.count;
  return out;
}

/** Tüm tutulan günlerin toplamı (tek-seferlik olaylar dahil). */
export function totals(rows: Row[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of rows) out[r.event] = (out[r.event] ?? 0) + r.count;
  return out;
}

/** Ödeme yapan oyuncu (bu cihaz): en az bir purchase_complete → 1, yoksa 0. Toplam ASC'den. */
export const payer = (rows: Row[]): 0 | 1 => (sum(rows, "purchase_complete") > 0 ? 1 : 0);

/** Varyant kırılımı (ör. purchase_complete ürün başına). Boş varyant "(belirtilmemiş)". */
export function breakdown(rows: Row[], event: string): { variant: string; count: number }[] {
  const m = new Map<string, number>();
  for (const r of rows) if (r.event === event) m.set(r.variant, (m.get(r.variant) ?? 0) + r.count);
  return [...m]
    .map(([variant, count]) => ({ variant: variant || "(belirtilmemiş)", count }))
    .sort((a, b) => b.count - a.count || a.variant.localeCompare(b.variant));
}

const ratio = (a: number, b: number) => (b > 0 ? Math.min(1, a / b) : null);

export type KpiSummary = {
  today: number;
  firstOpen: number | null;
  /** Kurulumdan bu yana geçen tam gün (ilk açılış yoksa null). */
  ageDays: number | null;
  dau: 0 | 1;
  active7: number;
  active30: number;
  d1: Retention;
  d7: Retention;
  d30: Retention;
  payer: 0 | 1;
  purchases: { starts: number; completes: number; fails: number; byProduct: { variant: string; count: number }[] };
  ads: { views: number; starts: number; completes: number; fails: number; completionRate: number | null };
  /** Olay sayısı oranları (para değil). */
  purchaseCompletionRate: number | null;
  revenueNote: string;
};

export function summarize(rows: Row[], today: number): KpiSummary {
  const first = firstOpenDay(rows);
  const starts = sum(rows, "purchase_start");
  const completes = sum(rows, "purchase_complete");
  const adStarts = sum(rows, "ad_offer_start");
  const adDone = sum(rows, "ad_offer_complete");
  return {
    today,
    firstOpen: first,
    ageDays: first === null ? null : Math.max(0, today - first),
    dau: dau(rows, today),
    active7: activeDaysIn(rows, today, 7),
    active30: activeDaysIn(rows, today, 30),
    d1: retention(rows, today, 1),
    d7: retention(rows, today, 7),
    d30: retention(rows, today, 30),
    payer: payer(rows),
    purchases: { starts, completes, fails: sum(rows, "purchase_fail"), byProduct: breakdown(rows, "purchase_complete") },
    ads: {
      views: sum(rows, "ad_offer_view"),
      starts: adStarts,
      completes: adDone,
      fails: sum(rows, "ad_offer_fail"),
      completionRate: ratio(adDone, adStarts),
    },
    purchaseCompletionRate: ratio(completes, starts),
    revenueNote: REVENUE_NOTE,
  };
}

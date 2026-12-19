// Cihaz içi analitik: olay kataloğu, UTC gün yardımcıları ve SQLite şeması.
// Saf mantık: React Native / expo içe aktarmaz; Node testlerinde çalışır.
//
// Gizlilik: yalnız (olay adı, UTC gün, varyant, sayaç) tutulur. Kullanıcı kimliği,
// IDFA/IDFV, cihaz bilgisi, IP ya da serbest metin YOKTUR. Hiçbir ağ çağrısı yapılmaz.

/** `track` sözleşmesi: diğer modüller bu adlarla çağırır. */
export const EVENTS = [
  "first_open",
  "tutorial_complete",
  "tutorial_skip",
  "first_loop_complete",
  "first_production",
  "first_sale",
  "store_visit",
  "purchase_start",
  "purchase_complete",
  "purchase_fail",
  "restore_start",
  "restore_complete",
  "ad_offer_view",
  "ad_offer_start",
  "ad_offer_complete",
  "ad_offer_fail",
  "daily_login",
  "offer_view",
  "production_started",
  "sale_completed",
  "session_start",
] as const;
export type AnalyticsEvent = (typeof EVENTS)[number];

/**
 * once    : cihazda yalnız bir kez (ilk görüldüğü gün); budamaya girmez (tek satır).
 * daily   : günde en fazla bir kez (aktif gün işareti); sayaç hep 1.
 * counter : günlük sayaç.
 */
export type EventKind = "once" | "daily" | "counter";
export const EVENT_KIND: Record<AnalyticsEvent, EventKind> = {
  first_open: "once",
  tutorial_complete: "once",
  tutorial_skip: "once",
  first_loop_complete: "once",
  first_production: "once",
  first_sale: "once",
  daily_login: "daily",
  store_visit: "counter",
  purchase_start: "counter",
  purchase_complete: "counter",
  purchase_fail: "counter",
  restore_start: "counter",
  restore_complete: "counter",
  ad_offer_view: "counter",
  ad_offer_start: "counter",
  ad_offer_complete: "counter",
  ad_offer_fail: "counter",
  offer_view: "counter",
  production_started: "counter",
  sale_completed: "counter",
  session_start: "counter",
};
export const ONCE_EVENTS = EVENTS.filter((e) => EVENT_KIND[e] === "once");

export const isEvent = (v: unknown): v is AnalyticsEvent =>
  typeof v === "string" && (EVENTS as readonly string[]).includes(v);

/** Bir olay-gün için en fazla kaç ayrı varyant tutulur; fazlası "other" olur. */
export const MAX_VARIANTS_PER_DAY = 24;
/** Sayaç üst sınırı (taşma ve bozuk veri koruması). */
export const MAX_COUNT = 1_000_000;
/** Sayaçlar en fazla bu kadar gün tutulur. */
export const RETENTION_DAYS = 400;
/** Bu günden önceki (sıfırlanmış/bozuk) saatlerde olay yazılmaz: 2024-01-01. */
export const MIN_DAY = 19723;

const DAY_MS = 86_400_000;
/** UTC gün numarası (1970-01-01 = 0). Geçersiz zaman: NaN. */
export function utcDay(ms: number): number {
  return Number.isFinite(ms) ? Math.floor(ms / DAY_MS) : NaN;
}
export const dayToIso = (day: number) => new Date(day * DAY_MS).toISOString().slice(0, 10);

/** Yalnız bu parametre anahtarları varyant olur; değerler kısa teknik kimliktir. */
const PARAM_KEYS = ["product", "placement", "offer"] as const;
const VALUE = /^[a-z0-9][a-z0-9_.-]{0,47}$/i;
export type AnalyticsParams = Record<string, string | number | boolean | null | undefined>;

/** Parametreden güvenli varyant üretir: izinli anahtar + kısa kimlik; aksi halde boş. */
export function variantOf(params?: AnalyticsParams): string {
  if (!params || typeof params !== "object") return "";
  for (const key of PARAM_KEYS) {
    const v = params[key];
    if (typeof v === "string" && VALUE.test(v)) return key + ":" + v.toLowerCase();
  }
  return "";
}

export const SCHEMA = `CREATE TABLE IF NOT EXISTS analytics_event(
  event TEXT NOT NULL,
  day INTEGER NOT NULL,
  variant TEXT NOT NULL DEFAULT '',
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(event, day, variant)
) WITHOUT ROWID`;

export type Row = { event: string; day: number; variant: string; count: number };

/** store.ts'deki DB arayüzünün analitik için gereken alt kümesi (enjekte edilir). */
export type AnalyticsDB = {
  execSync(sql: string): void;
  getFirstSync<T>(sql: string, ...params: (number | string)[]): T | null;
  getAllSync<T>(sql: string, ...params: (number | string)[]): T[];
  runSync(sql: string, ...params: (number | string)[]): unknown;
};

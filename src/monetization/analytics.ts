// Yerel sayaç ve izinli iOS ölçümünün ortak olay giriş noktası.
//
// - Yerel kayıt yalnız toplu sayaçtır: (olay, UTC gün, varyant, sayaç).
// - `track` senkron-güvenlidir: kuyruğa yazar, asla fırlatmaz; yazma toplu ve sessizdir.
// - SQLite bağlanmadan (AnalyticsProvider) yapılan çağrılar kuyrukta bekler (en fazla 200).
// Tasarım ve KPI kaynak eşlemesi: docs/monetization/ANALYTICS.md
import { Recorder } from "./analytics/recorder.ts";
import type { AnalyticsDB, AnalyticsEvent, AnalyticsParams, Row } from "./analytics/model.ts";

export { EVENTS, type AnalyticsEvent, type AnalyticsParams } from "./analytics/model.ts";

const recorder = new Recorder();
let observer: ((event: AnalyticsEvent, params?: AnalyticsParams) => void) | undefined;

export function observeAnalytics(listener: NonNullable<typeof observer>) {
  observer = listener;
  return () => { if (observer === listener) observer = undefined; };
}

/**
 * Olay kaydeder. `params` yalnız `product` | `placement` | `offer` anahtarlarını (kısa teknik
 * kimlik) varyant olarak kullanır; başka hiçbir değer saklanmaz.
 */
export function track(event: AnalyticsEvent, params?: AnalyticsParams): void {
  recorder.track(event, params);
  try {
    observer?.(event, params);
  } catch {
    // Optional transport cannot interrupt the feature.
  }
}

/** AnalyticsProvider tarafından çağrılır. Başarısızsa analitik sessizce kapalı kalır. */
export function attachAnalytics(db: AnalyticsDB): boolean {
  return recorder.attach(db);
}
export function detachAnalytics(): void {
  recorder.detach();
}
/** Bekleyen olayları yazar (uygulama arka plana giderken çağrılır). */
export function flushAnalytics(): void {
  recorder.flush();
}
/** Yönetici ekranı için tüm sayaç satırları (önce kuyruğu yazar). */
export function analyticsRows(): Row[] {
  return recorder.rows();
}

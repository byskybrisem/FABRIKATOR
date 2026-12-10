// Cihaz içi, gizlilik uyumlu analitik: ortak giriş noktası (`track` sözleşmesi).
//
// - Bu kayıt katmanı ağ çağrısı yapmaz. Ayrı, açık onaylı canlı analiz yalnız günlük toplu sayıları iletir.
// - `track` senkron-güvenlidir: kuyruğa yazar, asla fırlatmaz; yazma toplu ve sessizdir.
// - SQLite bağlanmadan (AnalyticsProvider) yapılan çağrılar kuyrukta bekler (en fazla 200).
// Tasarım ve KPI kaynak eşlemesi: docs/monetization/ANALYTICS.md
import { Recorder } from "./analytics/recorder.ts";
import type { AnalyticsDB, AnalyticsEvent, AnalyticsParams, Row } from "./analytics/model.ts";

export { EVENTS, type AnalyticsEvent, type AnalyticsParams } from "./analytics/model.ts";

const recorder = new Recorder();

/**
 * Olay kaydeder. `params` yalnız `product` | `placement` | `offer` anahtarlarını (kısa teknik
 * kimlik) varyant olarak kullanır; başka hiçbir değer saklanmaz.
 */
export function track(event: AnalyticsEvent, params?: AnalyticsParams): void {
  recorder.track(event, params);
  for (const fn of [...taps]) {
    try {
      fn(event, params);
    } catch {
      // Dinleyici hatası oyunu etkilemez.
    }
  }
}

type Tap = (event: AnalyticsEvent, params?: AnalyticsParams) => void;
const taps = new Set<Tap>();
/** `track` çağrılarını dinler (canlı analitik bağlayıcısı). Dönüş: dinlemeyi bırak. */
export function onTrack(fn: Tap): () => void {
  taps.add(fn);
  return () => void taps.delete(fn);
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

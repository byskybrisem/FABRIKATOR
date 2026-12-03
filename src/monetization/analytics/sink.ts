// Ağ gönderimi için YALNIZCA arayüz. Uygulaması yoktur ve bu pakette hiçbir ağ çağrısı yoktur.
// Varsayılan: kapalı. Bir sink ancak (1) bir uygulama kaydedilmişse VE (2) oyuncu ayarlarda
// açıkça izin vermişse etkin sayılır. Ücretli/üçüncü taraf servis açmak için ayrıca onay gerekir.
import type { Row } from "./model.ts";

/** Gönderilebilecek veri: yalnız toplu sayaç satırları; kimlik/cihaz alanı yok. */
export type AnalyticsBatch = { rows: Row[]; schema: 1 };

export interface AnalyticsSink {
  readonly id: string;
  send(batch: AnalyticsBatch): Promise<void>;
}

export type AnalyticsConsent = {
  /** Oyuncunun ayarlardaki açık seçimi. Varsayılan false. */
  shareEnabled: boolean;
};
export const DEFAULT_CONSENT: AnalyticsConsent = { shareEnabled: false };

let registered: AnalyticsSink | null = null;
let consent: AnalyticsConsent = DEFAULT_CONSENT;

export function registerSink(sink: AnalyticsSink | null) {
  registered = sink;
}
export function setConsent(next: AnalyticsConsent) {
  consent = { shareEnabled: next?.shareEnabled === true };
}
/** Etkin sink ya da null. İzin yoksa veya sink yoksa HER ZAMAN null. */
export function activeSink(): AnalyticsSink | null {
  return registered && consent.shareEnabled ? registered : null;
}

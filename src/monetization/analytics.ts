// Analitik sözleşmesi. Uygulama kodu yalnız `track` çağırır; gerçek uygulama analitik ajanındadır.
// Kişisel veri YOK: olay adı + yalnız sayısal/kategorik parametreler.
export type AnalyticsEvent =
  | "first_open"
  | "tutorial_complete"
  | "first_production"
  | "first_sale"
  | "store_visit"
  | "purchase_start"
  | "purchase_complete"
  | "purchase_fail"
  | "restore_start"
  | "restore_complete"
  | "ad_offer_view"
  | "ad_start"
  | "ad_complete"
  | "ad_fail"
  | "daily_login"
  | "offer_view";
export type AnalyticsParams = Record<string, string | number | boolean>;
export function track(_event: AnalyticsEvent, _params?: AnalyticsParams): void {}

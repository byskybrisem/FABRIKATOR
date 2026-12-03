// Reklam çekirdeğinin yerel modülden bağımsız arayüzleri. Yerel çağrılar adapter.ts'dedir;
// denetleyici (controller.ts) ve testler yalnız bu tiplere bağlıdır.
export type AdPlatform = "ios" | "android";
export type ContentRating = "G" | "PG" | "T" | "MA";
export type ConsentSnapshot = { canRequestAds: boolean; privacyOptionsRequired: boolean };
/** ATT durumu (iOS). Android'de ve modül yoksa "unavailable". */
export type TrackingState = "granted" | "denied" | "undetermined" | "unavailable";

export type RewardedHandlers = {
  onLoaded: () => void;
  onLoadError: (message: string) => void;
  /** EARNED_REWARD: oyuncu ödülü hak etti. */
  onEarned: () => void;
  onClosed: () => void;
  /** Gösterim başladıktan sonra ya da başlarken oluşan hata. */
  onShowError: (message: string) => void;
};
export type RewardedHandle = {
  load: () => void;
  show: () => Promise<void>;
  /** Dinleyicileri kaldırır ve yerel nesneyi bırakır. */
  destroy: () => void;
};

export type ConsentOptions = { testDeviceIds: string[]; debugEea: boolean };
export type RequestConfig = { maxContentRating: ContentRating; testDeviceIds: string[] };

export type AdsAdapter = {
  platform: AdPlatform;
  /** Kütüphanenin resmi TEST ödüllü birim kimliği (TestIds.REWARDED). */
  testRewardedId: string;
  /** UMP: onay bilgisini yeniler, gerekiyorsa formu gösterir. */
  gatherConsent: (opts: ConsentOptions) => Promise<ConsentSnapshot>;
  /** Önceki oturumdan kalan onay durumu (ağ yokken de çalışır). */
  getConsent: () => Promise<ConsentSnapshot>;
  trackingState: () => Promise<TrackingState>;
  requestTracking: () => Promise<TrackingState>;
  configure: (cfg: RequestConfig) => Promise<void>;
  initialize: () => Promise<void>;
  showPrivacyOptions: () => Promise<ConsentSnapshot>;
  createRewarded: (unitId: string, opts: { customData?: string }, handlers: RewardedHandlers) => RewardedHandle;
};

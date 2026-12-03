// AdMob / UMP / ATT yerel çağrıları için ince adaptör. Yerel modüller yoksa (Expo Go, Node, web)
// `createNativeAdapter()` null döner ve reklamlar kapalı kalır. Mantık controller.ts'dedir.
// API v17.4.0 (react-native-google-mobile-ads) ve expo-tracking-transparency 58 ile doğrulandı.
import { Platform } from "react-native";
import type { AdsAdapter, ConsentSnapshot, TrackingState } from "./types.ts";

type Ads = typeof import("react-native-google-mobile-ads");
type Att = typeof import("expo-tracking-transparency");

function load<T>(get: () => T): T | null {
  try {
    return get();
  } catch {
    return null;
  }
}

export function createNativeAdapter(): AdsAdapter | null {
  const platform = Platform.OS === "ios" ? "ios" : Platform.OS === "android" ? "android" : null;
  if (!platform) return null;
  // Yerel modül yoksa içe aktarma sırasında hata verir (TurboModuleRegistry.getEnforcing).
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const ads = load<Ads>(() => require("react-native-google-mobile-ads"));
  if (!ads || !ads.RewardedAd || !ads.AdsConsent) return null;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const att = platform === "ios" ? load<Att>(() => require("expo-tracking-transparency")) : null;
  const { AdsConsent, AdsConsentPrivacyOptionsRequirementStatus, AdsConsentDebugGeography, RewardedAd, RewardedAdEventType, AdEventType, MaxAdContentRating, TestIds } = ads;
  const mobileAds = ads.default;

  const snapshot = async (): Promise<ConsentSnapshot> => {
    const info = await AdsConsent.getConsentInfo();
    return {
      canRequestAds: !!info.canRequestAds,
      privacyOptionsRequired: info.privacyOptionsRequirementStatus === AdsConsentPrivacyOptionsRequirementStatus.REQUIRED,
    };
  };
  const trackingOf = (status: string | undefined): TrackingState =>
    status === "granted" ? "granted" : status === "denied" ? "denied" : status === "undetermined" ? "undetermined" : "unavailable";

  return {
    platform,
    testRewardedId: TestIds.REWARDED,
    async gatherConsent({ testDeviceIds, debugEea }) {
      // Her açılışta bilgi güncellenir; form yalnız gerekliyse gösterilir (UMP).
      await AdsConsent.requestInfoUpdate({
        testDeviceIdentifiers: testDeviceIds.length ? testDeviceIds : undefined,
        debugGeography: __DEV__ && debugEea ? AdsConsentDebugGeography.EEA : undefined,
      });
      await AdsConsent.loadAndShowConsentFormIfRequired();
      return snapshot();
    },
    getConsent: snapshot,
    async trackingState() {
      if (!att || !att.isAvailable()) return "unavailable";
      return trackingOf((await att.getTrackingPermissionsAsync()).status);
    },
    async requestTracking() {
      if (!att || !att.isAvailable()) return "unavailable";
      return trackingOf((await att.requestTrackingPermissionsAsync()).status);
    },
    async configure({ maxContentRating, testDeviceIds }) {
      await mobileAds().setRequestConfiguration({
        maxAdContentRating: MaxAdContentRating[maxContentRating],
        ...(testDeviceIds.length ? { testDeviceIdentifiers: testDeviceIds } : {}),
      });
    },
    async initialize() {
      await mobileAds().initialize();
    },
    async showPrivacyOptions() {
      await AdsConsent.showPrivacyOptionsForm();
      return snapshot();
    },
    createRewarded(unitId, opts, h) {
      const ad = RewardedAd.createForAdRequest(
        unitId,
        opts.customData ? { serverSideVerificationOptions: { customData: opts.customData } } : undefined,
      );
      let shown = false;
      const unsub = [
        ad.addAdEventListener(RewardedAdEventType.LOADED, () => h.onLoaded()),
        ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => h.onEarned()),
        ad.addAdEventListener(AdEventType.CLOSED, () => h.onClosed()),
        ad.addAdEventListener(AdEventType.ERROR, (e: { message?: string }) => (shown ? h.onShowError(e?.message ?? "") : h.onLoadError(e?.message ?? ""))),
      ];
      return {
        load: () => ad.load(),
        show: () => {
          shown = true;
          return ad.show();
        },
        destroy: () => {
          unsub.forEach((u) => {
            try {
              u();
            } catch {
              // dinleyici zaten kaldırılmış
            }
          });
          ad.destroy();
        },
      };
    },
  };
}

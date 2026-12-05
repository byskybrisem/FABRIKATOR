// Optional iOS transport. Keep Firebase loads and rejected native calls outside gameplay.
import Constants, { ExecutionEnvironment } from "expo-constants";
import { Platform } from "react-native";
import { variantOf, type AnalyticsEvent, type AnalyticsParams } from "./model.ts";

type Analytics = typeof import("@react-native-firebase/analytics");
type Crashlytics = typeof import("@react-native-firebase/crashlytics");

export const telemetryAvailable = Platform.OS === "ios" &&
  Constants.executionEnvironment !== ExecutionEnvironment.StoreClient &&
  Constants.expoConfig?.extra?.gameTelemetry === true;

type SDK = {
  analytics: Analytics;
  ga: ReturnType<Analytics["getAnalytics"]>;
  crashlytics: Crashlytics;
  crashes: ReturnType<Crashlytics["getCrashlytics"]>;
};
let sdk: SDK | undefined;
let ready = false;
let consent: boolean | undefined;
let generation = 0;
let changes = Promise.resolve();

function load() {
  if (sdk) return sdk;
  // Expo Go, the unconfigured native app, and OTA/native mismatches stay playable.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const analytics: Analytics = require("@react-native-firebase/analytics");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const crashlytics: Crashlytics = require("@react-native-firebase/crashlytics");
  return (sdk = { analytics, ga: analytics.getAnalytics(), crashlytics, crashes: crashlytics.getCrashlytics() });
}

export function setTelemetryConsent(enabled: boolean) {
  if (!telemetryAvailable || consent === enabled) return;
  const first = consent === undefined;
  consent = enabled;
  ready = false;
  const current = ++generation;
  changes = changes.then(async () => {
    if (current !== generation) return;
    const { analytics, ga, crashlytics, crashes } = load();
    const permissions = analytics.setConsent(ga, {
      analytics_storage: enabled,
      ad_storage: false,
      ad_user_data: false,
      ad_personalization: false,
    });
    const analyticsCollection = enabled
      ? permissions.then(() => analytics.setAnalyticsCollectionEnabled(ga, current === generation))
      : Promise.all([permissions, analytics.setAnalyticsCollectionEnabled(ga, false)])
          .then(() => first ? undefined : analytics.resetAnalyticsData(ga));
    const crashCollection = enabled
      ? (first ? Promise.resolve() : crashlytics.deleteUnsentReports(crashes))
          .then(() => crashlytics.setCrashlyticsCollectionEnabled(crashes, current === generation))
      : crashlytics.setCrashlyticsCollectionEnabled(crashes, false)
          .then(() => crashlytics.deleteUnsentReports(crashes));
    const [result] = await Promise.allSettled([analyticsCollection, crashCollection]);
    ready = current === generation && enabled && result.status === "fulfilled";
  }).catch(() => {});
}

type Facts = { category?: string; cash_minor?: number; balance_minor?: number };
export function firebaseEvent(name: string, params?: Facts) {
  if (!ready || !sdk) return;
  try {
    void sdk.ga.logEvent("fab_" + name, params).catch(() => {});
  } catch {
    // Native module availability must not affect the calling feature.
  }
}

const SHARED_EVENTS: Partial<Record<AnalyticsEvent, string>> = {
  store_visit: "store_visit",
  purchase_start: "purchase_start",
  purchase_complete: "purchase_complete",
  purchase_fail: "purchase_fail",
  ad_offer_view: "ad_offer_view",
  ad_offer_start: "ad_offer_start",
  ad_offer_complete: "ad_offer_complete",
  ad_offer_fail: "ad_offer_fail",
};

export function forwardMonetization(event: AnalyticsEvent, params?: AnalyticsParams) {
  const name = SHARED_EVENTS[event];
  if (!ready || !name || (event === "purchase_complete" && params?.duplicate === true)) return;
  const category = variantOf(params);
  firebaseEvent(name, category ? { category } : undefined);
}

export function reportCriticalIssue(code: "save_open" | "save_database" | "save_resume" | "save_after_command") {
  if (!consent || !sdk) return;
  try {
    // Use fixed codes. Raw exceptions can contain save data, device paths or identifiers.
    sdk.crashlytics.recordError(sdk.crashes, new Error(code));
  } catch {
    // Diagnostic failures do not enter the save or recovery flow.
  }
}

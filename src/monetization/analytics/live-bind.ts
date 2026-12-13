// Canlı analitiğin React Native bağlamaları: sürüm/OTA/yapılandırma bağlamı, kanal, LiveOps/OTA/hata gözlemi.
// AnalyticsProvider soğuk açılışta bir kez bağlar; temizlik tüm bağlamaları geri alır.
import { Platform } from "react-native";
import * as Application from "expo-application";
import { isDevice } from "expo-device";
import { detectStoreEnv } from "../store-environment";
import { sourceFor, type Source } from "./insights";
import { buildInfo } from "../../buildInfo";
import { activeConfig } from "../../liveops/effective";
import { onLiveOpsResult, setLiveOpsChannel } from "../../liveops/sync";
import { onOtaStatus, otaInfo } from "../../ota/updates";
import { installErrorHook, liveAnalytics, liveCtx, observeLiveOps, observeOta, setLiveChannel, wireLiveTrack } from "./live-singleton";

declare const __DEV__: boolean | undefined;
/** Geliştirmede staging; üretimde OTA kanalı (bilinmiyorsa production). production/testflight → production Worker. */
const channel = () => (typeof __DEV__ !== "undefined" && __DEV__ ? "staging" : (otaInfo().channel ?? "production"));

/** Üretim kanalı hem App Store hem TestFlight olabilir. Android için doğrulanmış mağaza sinyali yok. */
export async function detectSource(): Promise<Source> {
  if ((typeof __DEV__ !== "undefined" && __DEV__) || !isDevice) return "developer";
  if (Platform.OS !== "ios") return "unknown";
  try {
    const [store, release] = await Promise.all([detectStoreEnv(), Application.getIosApplicationReleaseTypeAsync().catch(() => null)]);
    const { DEVELOPMENT, AD_HOC, ENTERPRISE, SIMULATOR } = Application.ApplicationReleaseType;
    return sourceFor(release !== null && [DEVELOPMENT, AD_HOC, ENTERPRISE, SIMULATOR].includes(release), store);
  } catch {
    return "unknown";
  }
}

export function bindLive(): () => void {
  setLiveChannel(channel);
  setLiveOpsChannel(channel);
  liveAnalytics.setContext(() => {
    const b = buildInfo(),
      o = otaInfo();
    return liveCtx({ app: b.version, build: b.build, platform: Platform.OS, channel: channel(), runtime: o.runtimeVersion, update: o.isEmbeddedLaunch ? null : o.updateId, embedded: o.isEmbeddedLaunch, config: activeConfig().version });
  });
  const off = [wireLiveTrack(), onLiveOpsResult((r) => observeLiveOps(r)), onOtaStatus((s) => observeOta(s)), installErrorHook()];
  return () => {
    off.forEach((f) => f());
    liveAnalytics.setContext(null);
    setLiveChannel(null);
    setLiveOpsChannel(null);
  };
}

// Canlı analitiğin React Native bağlamaları: sürüm/OTA/yapılandırma bağlamı, kanal, LiveOps/OTA/hata gözlemi.
// AnalyticsProvider soğuk açılışta bir kez bağlar; temizlik tüm bağlamaları geri alır.
import { Platform } from "react-native";
import { buildInfo } from "../../buildInfo";
import { activeConfig } from "../../liveops/effective";
import { onLiveOpsResult, setLiveOpsChannel } from "../../liveops/sync";
import { onOtaStatus, otaInfo } from "../../ota/updates";
import * as Application from "expo-application";
import type { StoreEnv } from "../ads/config";
import { audienceChannel } from "./channel";
import { installErrorHook, liveAnalytics, liveCtx, observeLiveOps, observeOta, setLiveChannel, wireLiveTrack } from "./live-singleton";

declare const __DEV__: boolean | undefined;
/** Geliştirmede staging; üretimde OTA kanalı (bilinmiyorsa production). production/testflight → production Worker. */
const channel = () => (typeof __DEV__ !== "undefined" && __DEV__ ? "staging" : (otaInfo().channel ?? "production"));

/** StoreKit ortamı bir kez okunur (TestFlight "sandbox", App Store "production"); okunana dek undefined. */
let storeEnv: StoreEnv = undefined;
const readStoreEnv = () => {
  if (Platform.OS !== "ios" || storeEnv !== undefined) return;
  Application.getAppleStoreEnvironmentAsync()
    .then((e) => void (storeEnv = e))
    .catch(() => void (storeEnv = null));
};
/** Bağlamdaki kitle kanalı: sunucu yönlendirmesi `channel()` ile aynı kalır, panel mağaza oyuncusunu testten ayırır. */
const audience = () =>
  audienceChannel({ dev: typeof __DEV__ !== "undefined" && !!__DEV__, platform: Platform.OS, ota: otaInfo().channel, storeEnv });

export function bindLive(): () => void {
  readStoreEnv();
  setLiveChannel(channel);
  setLiveOpsChannel(channel);
  liveAnalytics.setContext(() => {
    const b = buildInfo(),
      o = otaInfo();
    return liveCtx({ app: b.version, build: b.build, platform: Platform.OS, channel: audience(), runtime: o.runtimeVersion, update: o.isEmbeddedLaunch ? null : o.updateId, embedded: o.isEmbeddedLaunch, config: activeConfig().version });
  });
  const off = [wireLiveTrack(), onLiveOpsResult((r) => observeLiveOps(r)), onOtaStatus((s) => observeOta(s)), installErrorHook()];
  return () => {
    off.forEach((f) => f());
    liveAnalytics.setContext(null);
    setLiveChannel(null);
    setLiveOpsChannel(null);
  };
}

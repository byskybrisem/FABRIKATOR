// AdMob ödüllü reklam sağlayıcısı. Mantık ads/controller.ts'dedir; burası yalnız React bağlamasıdır.
// Reklam hatası hiçbir koşulda oyunu bloklamaz ya da çökertmez: her çağrı korumalıdır.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { AppState, Platform } from "react-native";
import * as Application from "expo-application";
import { useAtolye } from "../session";
import { AdsContext, noAds, type AdResult, type AdsState } from "./contracts";
import { track } from "./analytics";
import { observeAd } from "./analytics/live-singleton";
import type { AdKind } from "./rewards";
import { createNativeAdapter } from "./ads/adapter";
import { adsTestMode, makeNonce, parseTestDevices, type StoreEnv } from "./ads/config";
import { AdsController, type AdsSnapshot } from "./ads/controller";
import { adGate } from "./ads/gate";
import { AdsStatusContext } from "./ads/status";
import { adText } from "./ads/strings";

/** Metro `EXPO_PUBLIC_*` değerlerini yalnız bu biçimde (statik erişim) paket içine gömer. */
const ENV = {
  iosUnit: process.env.EXPO_PUBLIC_ADMOB_IOS_REWARDED,
  androidUnit: process.env.EXPO_PUBLIC_ADMOB_ANDROID_REWARDED,
  forceTest: process.env.EXPO_PUBLIC_ADMOB_FORCE_TEST === "1",
  testDevices: process.env.EXPO_PUBLIC_ADMOB_TEST_DEVICES,
  debugEea: process.env.EXPO_PUBLIC_ADMOB_DEBUG_EEA === "1",
  ssv: process.env.EXPO_PUBLIC_ADMOB_SSV === "1",
};

const PLATFORM = Platform.OS === "ios" ? "ios" : "android";
/** Mağaza ortamı en çok bu kadar beklenir; gelmezse test reklamı (güvenli taraf). */
const STORE_ENV_TIMEOUT_MS = 5_000;
const NO_SNAP: AdsSnapshot = { phase: "off", offReason: "", privacyOptionsRequired: false, failed: false };
const NO_SUBSCRIBE = () => () => {};

function detectStoreEnv(): Promise<StoreEnv> {
  const read = Application.getAppleStoreEnvironmentAsync().catch(() => null as StoreEnv);
  const timeout = new Promise<StoreEnv>((resolve) => setTimeout(() => resolve(null), STORE_ENV_TIMEOUT_MS));
  return Promise.race([read, timeout]);
}

function makeController(forceTest: boolean) {
  let adapter = null;
  try {
    adapter = createNativeAdapter();
  } catch {
    adapter = null;
  }
  return new AdsController({
    adapter,
    env: { dev: __DEV__, forceTest, iosUnit: ENV.iosUnit, androidUnit: ENV.androidUnit },
    track,
    observe: observeAd,
    now: Date.now,
    timers: { set: (fn, ms) => setTimeout(fn, ms), clear: (id) => clearTimeout(id as ReturnType<typeof setTimeout>) },
    nonce: () => makeNonce(Date.now()),
    ssv: ENV.ssv,
    testDeviceIds: parseTestDevices(ENV.testDevices),
    debugEea: ENV.debugEea,
  });
}

export function AdsProvider({ children }: { children: ReactNode }) {
  const { g, grant } = useAtolye();
  // iOS'ta mağaza ortamı (TestFlight/App Store) belli olana kadar denetleyici kurulmaz: karar gelmeden gerçek reklam istenmez.
  const [forceTest, setForceTest] = useState<boolean | null>(ENV.forceTest ? true : PLATFORM === "ios" ? null : false);
  useEffect(() => {
    if (forceTest !== null) return;
    let alive = true;
    void detectStoreEnv().then((storeEnv) => {
      if (alive) setForceTest(adsTestMode({ platform: PLATFORM, forceFlag: false, storeEnv }));
    });
    return () => {
      alive = false;
    };
  }, [forceTest]);
  const controller = useMemo(() => (forceTest === null ? null : makeController(forceTest)), [forceTest]);
  const snap = useSyncExternalStore(
    controller?.subscribe ?? NO_SUBSCRIBE,
    controller?.getSnapshot ?? (() => NO_SNAP),
    controller?.getSnapshot ?? (() => NO_SNAP),
  );
  // Oyun durumunun ve `grant`ın en güncel hali (gösterim sırasında kapanan closure'lar için).
  const live = useRef({ g, grant });
  useEffect(() => {
    live.current = { g, grant };
  });

  useEffect(() => {
    // Menüyü bloklamamak için gecikmeli; ATT iletişim kutusu uygulama etkinken gösterilebilir.
    if (!controller) return;
    let cancelled = false;
    const run = () => {
      if (!cancelled) void controller.start().catch(() => {});
    };
    if (AppState.currentState === "active") run();
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active") return;
      run(); // start() tek seferliktir; arka plandan dönüşte durmuş yüklemeyi de canlandırır
      controller.nudge();
    });
    return () => {
      // Denetleyici uygulama ömrü boyunca yaşar (StrictMode yeniden bağlamasında kapanmasın).
      cancelled = true;
      sub.remove();
    };
  }, [controller]);

  const state = useMemo<AdsState>(() => {
    if (snap.phase === "off" && !snap.privacyOptionsRequired) return noAds;
    return {
      enabled: snap.phase !== "off" && snap.phase !== "starting",
      ready: snap.phase === "ready",
      privacyOptionsRequired: snap.privacyOptionsRequired,
      openPrivacyOptions: () => (controller ? controller.openPrivacyOptions() : Promise.resolve()),
      show: async (kind: AdKind): Promise<AdResult> => {
        try {
          if (!controller) return { ok: false, reason: "error", message: adText.showError };
          return await controller.show(kind, {
            gate: (k) => {
              const now = Date.now();
              return adGate(live.current.g, k, now, -new Date(now).getTimezoneOffset());
            },
            grant: (nonce, id) => live.current.grant("ad", nonce, id),
          });
        } catch {
          return { ok: false, reason: "error", message: adText.showError };
        }
      },
    };
  }, [snap, controller]);

  return (
    <AdsStatusContext.Provider value={snap}>
      <AdsContext.Provider value={state}>{children}</AdsContext.Provider>
    </AdsStatusContext.Provider>
  );
}

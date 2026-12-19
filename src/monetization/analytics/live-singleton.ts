// Canlı analitik tekili ve oyun gözlem noktaları (Node'da test edilebilir; React Native'e bağlı değildir).
// RN bağlamaları (sürüm/OTA/kanal/AppState) için live-bind.ts.
import { LiveAnalytics, cashBucket, makeCtx, type Ctx, type CtxInput } from "./live.ts";
import { analyticsRows, track, onTrack } from "../analytics.ts";
import { baseUrl } from "../../liveops/sync.ts";
import type { LiveOpsResult } from "../../liveops/sync.ts";
import type { OtaStatus } from "../../ota/updates.ts";
import type { AdObservation } from "../ads/controller.ts";

let channel: () => string = () => "production";
/** Kanal kaynağı: production/testflight → production Worker, diğerleri → staging. */
export const setLiveChannel = (fn: (() => string) | null) => void (channel = fn ?? (() => "production"));
export const liveChannel = () => {
  try {
    return channel();
  } catch {
    return "production";
  }
};
export const liveAnalytics = new LiveAnalytics({ rows: analyticsRows, url: () => baseUrl(liveChannel()) });

export function setLiveConsent(enabled: boolean) {
  const was = liveAnalytics.getConsent();
  if (liveAnalytics.setConsent(enabled) && enabled && was !== true) {
    track("session_start");
    void liveAnalytics.sync();
  }
}

// ---- bağlam: oyun durumundan seviye/nakit ----
let game = { level: 0, cash: 0 };
/** AnalyticsProvider günceller: `level` = şirket seviyesi (0–100), `cashKurus` = nakit (kuruş). */
export const setGameCtx = (level: number, cashKurus: number) => void (game = { level, cash: cashBucket(cashKurus) });
export const liveCtx = (env: Omit<CtxInput, "level" | "cash">): Ctx | null => makeCtx({ ...env, ...game });

/** `track` olaylarından canlı v2 sayaç/olaylarını türetir (onay yoksa LiveAnalytics yok sayar). */
export function wireLiveTrack(live: LiveAnalytics = liveAnalytics) {
  return onTrack((event, params) => {
    const product = typeof params?.product === "string" ? params.product : "";
    const placement = typeof params?.placement === "string" ? params.placement : "";
    switch (event) {
      case "session_start":
        live.event("session_start");
        break;
      // Rehber bitişi ve atlaması canlı panele ayrı kilometre taşı olarak gider (sunucu "milestone" türünü zaten kabul eder).
      case "tutorial_complete":
        live.event("milestone", "tutorial_complete");
        break;
      case "tutorial_skip":
        live.event("milestone", "tutorial_skip " + placement);
        break;
      case "purchase_complete":
        live.event("purchase_complete", product);
        break;
      case "purchase_fail": {
        const why = typeof params?.reason === "string" ? params.reason : "unknown";
        live.event("purchase_fail", product + " " + why);
        live.dim("err", "iap_" + why);
        break;
      }
      case "ad_offer_start":
        live.count("ad_show");
        break;
      case "ad_offer_complete":
        live.count("ad_reward");
        live.event("ad_reward", placement);
        break;
      case "restore_complete":
        live.event("milestone", "restore " + (typeof params?.restored === "number" ? params.restored : 0));
        break;
    }
  });
}

export function observeAd(e: AdObservation, live: LiveAnalytics = liveAnalytics) {
  if (e.kind === "load") live.count("ad_load");
  else if (e.kind === "load_fail") {
    live.count("ad_load_fail");
    live.dim("err", "ad_load");
  } else {
    live.event("ad_fail", e.code ?? "unknown");
    live.dim("err", "ad_" + (e.code ?? "unknown"));
  }
}

export function observeLiveOps(r: LiveOpsResult, live: LiveAnalytics = liveAnalytics) {
  if (r.status === "applied") {
    live.count("config_applied");
    live.event("config_applied", "v" + r.version);
  } else if (r.status === "rejected") {
    live.count("config_rejected");
    live.event("config_rejected", "v" + r.version + (r.errors?.[0] ? " " + r.errors[0] : ""));
  }
}

const seenOta = new WeakSet<object>();
/** `onOtaStatus` yeniden abonelikte son durumu tekrar iletir; aynı durum bir kez sayılır. */
export function observeOta(s: OtaStatus, live: LiveAnalytics = liveAnalytics) {
  if (seenOta.has(s)) return;
  seenOta.add(s);
  if (s.kind === "downloaded") {
    live.count("ota_downloaded");
    live.event("ota_downloaded");
  } else if (s.kind === "error" || s.kind === "emergency") {
    live.count("ota_error");
    live.event("ota_error", s.kind === "emergency" ? "emergency" : (s.code ?? "unknown"));
    live.dim("err", "ota_" + (s.kind === "emergency" ? "emergency" : (s.code ?? "unknown")));
  }
}

const word = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[^A-Za-z0-9_.-]/g, "").slice(0, max) : "");
/** Yalnız hata adı + kısa kod: ileti, yığın izi ve dosya yolu ASLA okunmaz. */
export function observeError(error: unknown, fatal: boolean, live: LiveAnalytics = liveAnalytics) {
  const e = error as { name?: unknown; code?: unknown } | null;
  const name = word(e?.name, 24) || "Error";
  const code = word(e?.code, 20);
  live.count("error_count");
  live.dim("err", (fatal ? "fatal_" : "js_") + name);
  live.event("error", (fatal ? "fatal " : "") + name + (code ? " " + code : ""));
}

type ErrorUtilsLike = { getGlobalHandler(): ((e: unknown, fatal?: boolean) => void) | undefined; setGlobalHandler(h: (e: unknown, fatal?: boolean) => void): void };
/** Önceki küresel işleyiciyi çağırarak zincirler. Dönüş: eski işleyiciyi geri koy. */
export function installErrorHook(live: LiveAnalytics = liveAnalytics, eu: ErrorUtilsLike | undefined = (globalThis as { ErrorUtils?: ErrorUtilsLike }).ErrorUtils): () => void {
  if (!eu) return () => {};
  const prev = eu.getGlobalHandler();
  const mine = (e: unknown, fatal?: boolean) => {
    try {
      observeError(e, fatal === true, live);
    } catch {
      // gözlem hatası asıl işleyiciyi engellemez
    }
    prev?.(e, fatal);
  };
  eu.setGlobalHandler(mine);
  return () => {
    if (eu.getGlobalHandler() === mine) eu.setGlobalHandler(prev ?? (() => {}));
  };
}

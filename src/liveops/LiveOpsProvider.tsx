// LiveOps uzaktan yapılandırma sağlayıcısı: açılışı bloklamaz (ilk çizimden sonra zamanlayıcıyla) bir kez, sonra
// yalnız ön plandayken 30 dakikada bir eşitler; arka planda durur. İnternetsiz oyun varsayılan/önbellekle çalışır.
// Ayrı SQLite dosyası kullanır: oyun kaydının BEGIN IMMEDIATE kilidiyle çakışmaz ve "Yeni oyuna başla" önbelleği silmez.
import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { AppState, Platform } from "react-native";
import { openDatabaseAsync } from "expo-sqlite";
import { buildInfo } from "../buildInfo";
import { configRevision, subscribeConfig } from "./effective";
import { createLiveOps } from "./sync";

export const LIVEOPS_DB = "fabrikator-liveops.db";
const INTERVAL_MS = 30 * 60_000;
/** İlk eşitleme açılıştan en erken bu kadar sonra (ilk çizim ve sahne kurulumu rahat etsin). */
const FIRST_DELAY_MS = 2500;

/** Etkin yapılandırma değişince yeniden çizim için (duyuru/etkinlik kartları). */
export const useLiveOpsRevision = () => useSyncExternalStore(subscribeConfig, configRevision, configRevision);

export function LiveOpsProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (Platform.OS !== "ios" && Platform.OS !== "android") return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let interval: ReturnType<typeof setInterval> | undefined;
    let handle: Awaited<ReturnType<typeof openDatabaseAsync>> | undefined;
    let lastAt = 0;
    let sub: { remove(): void } | undefined;
    {
      timer = setTimeout(async () => {
        if (!alive) return;
        try {
          handle = await openDatabaseAsync(LIVEOPS_DB);
        } catch {
          handle = undefined; // veritabanı yoksa yalnız bellekte çalışır
        }
        if (!alive) return handle?.closeSync();
        const client = createLiveOps({ appVersion: buildInfo().version, platform: Platform.OS, db: handle ?? null });
        try {
          client.load();
        } catch {
          // bozuk önbellek varsayılanda bırakır
        }
        const tick = () => {
          if (AppState.currentState !== "active") return;
          lastAt = Date.now();
          void client.sync();
        };
        tick();
        interval = setInterval(tick, INTERVAL_MS);
        sub = AppState.addEventListener("change", (s) => {
          if (s === "active" && Date.now() - lastAt >= INTERVAL_MS) tick();
        });
      }, FIRST_DELAY_MS);
    }
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
      if (interval) clearInterval(interval);
      sub?.remove();
      try {
        handle?.closeSync();
      } catch {
        // kapanışta önemsiz
      }
    };
  }, []);
  return <>{children}</>;
}

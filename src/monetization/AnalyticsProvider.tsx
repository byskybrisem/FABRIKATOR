// Analitik kaynakları: açılış (first_open), günlük aktiflik (daily_login) ve oyun olayları.
// SessionProvider İÇİNDE kurulmalıdır (useAtolye). Çocukları her zaman çizer; analitik
// hatası oyunu etkilemez. Ayrı SQLite dosyası kullanır: oyun kaydı kilidiyle çakışmaz,
// "Yeni oyuna başla" analitik sayaçlarını silmez.
import { useEffect, type ReactNode } from "react";
import { AppState, Platform } from "react-native";
import { openDatabaseAsync } from "expo-sqlite";
import { useAtolye } from "../session";
import { attachAnalytics, detachAnalytics, flushAnalytics, track } from "./analytics";

import { liveAnalytics } from "./analytics/live-singleton";

export const ANALYTICS_DB = "fabrikator-analytics.db";

export function AnalyticsProvider({ children }: { children: ReactNode }) {
  const { g, events } = useAtolye();

  // Veritabanı + açılış olayları (soğuk açılışta bir kez).
  useEffect(() => {
    let alive = true;
    const mobile=Platform.OS==="ios"||Platform.OS==="android";
    let foreground=AppState.currentState==="active";
    let handle: Awaited<ReturnType<typeof openDatabaseAsync>> | undefined;
    // Kuyruğa yazılır; DB bağlanınca toplu işlenir (first_open tek seferliktir).
    track("first_open");
    track("daily_login");
    openDatabaseAsync(ANALYTICS_DB)
      .then((h) => {
        if (!alive) return h.closeSync();
        handle = h;
        attachAnalytics(h);
        if(mobile&&liveAnalytics.attach(h)){
          liveAnalytics.setActive(foreground);
          if(liveAnalytics.getConsent()===true){track("session_start");void liveAnalytics.sync();}
        }
      })
      .catch(() => {});
    const sub = AppState.addEventListener("change", (s) => {
      const next=s==="active";
      if(next){track("daily_login");if(!foreground&&liveAnalytics.getConsent()===true)track("session_start");}
      else flushAnalytics();
      foreground=next;
      if(mobile){liveAnalytics.setActive(next);if(next)void liveAnalytics.sync();}
    });
    const heartbeat=setInterval(()=>{if(mobile&&foreground)void liveAnalytics.sync();},120000);
    return () => {
      alive = false;
      clearInterval(heartbeat);
      liveAnalytics.detach();
      sub.remove();
      try {
        detachAnalytics();
        handle?.closeSync();
      } catch {
        // Kapanışta hata önemsizdir.
      }
    };
  }, []);

  // Oyun olayları: ilk üretim ve ilk satış/teslim (tutorial_complete bunlardan türetilir).
  useEffect(() => {
    const off = [
      events.on("PRODUCTION_STARTED", () => {
        track("first_production");
        track("production_started");
        track("daily_login");
      }),
      events.on("PRODUCT_DELIVERED", () => {
        track("first_sale");
        track("sale_completed");
        track("daily_login");
      }),
    ];
    return () => off.forEach((f) => f());
  }, [events]);

  // Kayıtlı durumdan geri doldurma: analitik eklenmeden önce oynayan kayıtlar için bir kez.
  const started = g.job > 0 || g.sold > 0 || g.delivered > 0;
  const sold = g.sold > 0 || g.delivered > 0;
  useEffect(() => {
    if (started) track("first_production");
    if (sold) track("first_sale");
  }, [started, sold]);

  return <>{children}</>;
}

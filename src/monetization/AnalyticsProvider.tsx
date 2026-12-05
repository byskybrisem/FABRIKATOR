// Analitik kaynakları: açılış (first_open), günlük aktiflik (daily_login) ve oyun olayları.
// SessionProvider İÇİNDE kurulmalıdır (useAtolye). Çocukları her zaman çizer; analitik
// hatası oyunu etkilemez. Ayrı SQLite dosyası kullanır: oyun kaydı kilidiyle çakışmaz,
// "Yeni oyuna başla" analitik sayaçlarını silmez.
import { useEffect, useRef, type ReactNode } from "react";
import { AppState } from "react-native";
import { openDatabaseAsync } from "expo-sqlite";
import { useAtolye } from "../session";
import { attachAnalytics, detachAnalytics, flushAnalytics, observeAnalytics, track } from "./analytics";

import { firebaseEvent, forwardMonetization, telemetryAvailable } from "./analytics/firebase";
import { committedFacts, reachedMilestones } from "./analytics/gameplay";
import { usePrefs } from "../prefs";

export const ANALYTICS_DB = "fabrikator-analytics.db";

export function AnalyticsProvider({ children }: { children: ReactNode }) {
  const { g, events, log } = useAtolye();
  const { prefs } = usePrefs();
  const previous = useRef({ g, founded: prefs.founded, sharing: prefs.shareTelemetry });

  useEffect(() => observeAnalytics(forwardMonetization), []);
  useEffect(() => {
    const before = previous.current;
    previous.current = { g, founded: prefs.founded, sharing: prefs.shareTelemetry };
    if (!telemetryAvailable || !before.sharing || !prefs.shareTelemetry) return;
    if (prefs.founded && !before.founded) firebaseEvent("company_founded");
    if (g.rev <= before.g.rev) return;
    const committed = log.filter((row) => row.revision > before.g.rev && row.revision <= g.rev).reverse();
    if (committed.some((row) => row.kind === "opening")) return;
    for (const row of committed) {
      const { action, cash } = committedFacts(row);
      if (action) firebaseEvent(action);
      if (cash) firebaseEvent(cash.direction, cash.params);
    }
    for (const milestone of reachedMilestones(before.g, g)) firebaseEvent(milestone);
  }, [g, log, prefs.founded, prefs.shareTelemetry]);

  // Veritabanı + açılış olayları (soğuk açılışta bir kez).
  useEffect(() => {
    let alive = true;
    let handle: Awaited<ReturnType<typeof openDatabaseAsync>> | undefined;
    // Kuyruğa yazılır; DB bağlanınca toplu işlenir (first_open tek seferliktir).
    track("first_open");
    track("daily_login");
    openDatabaseAsync(ANALYTICS_DB)
      .then((h) => {
        if (!alive) return h.closeSync();
        handle = h;
        attachAnalytics(h);
      })
      .catch(() => {});
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") track("daily_login");
      else flushAnalytics();
    });
    return () => {
      alive = false;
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
        track("daily_login");
      }),
      events.on("PRODUCT_DELIVERED", () => {
        track("first_sale");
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

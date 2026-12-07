// Analitik kaynakları: açılış (first_open), günlük aktiflik (daily_login) ve oyun olayları.
// SessionProvider İÇİNDE kurulmalıdır (useAtolye). Çocukları her zaman çizer; analitik
// hatası oyunu etkilemez. Ayrı SQLite dosyası kullanır: oyun kaydı kilidiyle çakışmaz,
// "Yeni oyuna başla" analitik sayaçlarını silmez.
import { useEffect, type ReactNode } from "react";
import { Alert, AppState, Platform } from "react-native";
import { openDatabaseAsync } from "expo-sqlite";
import { useAtolye } from "../session";
import { attachAnalytics, detachAnalytics, flushAnalytics, track } from "./analytics";

import { liveAnalytics, setLiveConsent } from "./analytics/live-singleton";

export const ANALYTICS_DB = "fabrikator-analytics.db";

export function AnalyticsProvider({ children }: { children: ReactNode }) {
  const { g, events } = useAtolye();

  // Veritabanı + açılış olayları (soğuk açılışta bir kez).
  useEffect(() => {
    let alive = true;
    let prompt: ReturnType<typeof setTimeout> | undefined;
    const mobile=Platform.OS==="ios"||Platform.OS==="android";
    let foreground=AppState.currentState==="active";
    const maybePrompt=()=>{
      if(!mobile||!alive||!foreground||prompt||liveAnalytics.getConsent()!==null)return;
      prompt=setTimeout(()=>{
        prompt=undefined;
        if(!alive||!foreground||liveAnalytics.getConsent()!==null)return;
        Alert.alert("Oyun analizi / Game analytics",
          "İstersen yalnız günlük oyun sayaçlarını ve oynama süreni paylaş. Hesap, reklam kimliği veya kayıt dosyası gönderilmez. İstediğin zaman Ayarlar'dan kapatabilirsin. / Optional daily gameplay counts and play time. No account, ad ID or saved game is sent. You can opt out in Settings.",
          [{text:"Hayır / No",style:"cancel",onPress:()=>setLiveConsent(false)},{text:"Paylaş / Share",onPress:()=>setLiveConsent(true)}],
          {cancelable:false});
      },1500);
    };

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
          else maybePrompt();
        }
      })
      .catch(() => {});
    const sub = AppState.addEventListener("change", (s) => {
      const next=s==="active";
      if(next){track("daily_login");if(!foreground&&liveAnalytics.getConsent()===true)track("session_start");}
      else flushAnalytics();
      foreground=next;
      if(mobile){liveAnalytics.setActive(next);if(next){void liveAnalytics.sync();if(handle)maybePrompt();}}
    });
    const heartbeat=setInterval(()=>{if(mobile&&foreground)void liveAnalytics.sync();},120000);
    return () => {
      alive = false;
      clearInterval(heartbeat);
      if(prompt)clearTimeout(prompt);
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

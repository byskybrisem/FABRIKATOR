// Tercih sağlayıcısı: kv-store'da (ekonomi kaydından ayrı) saklanır. Sistem
// "hareketi azalt" ayarı oyuncunun animasyon tercihiyle birlikte uygulanır.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { AccessibilityInfo } from "react-native";
import Storage from "expo-sqlite/kv-store";
import { setTelemetryConsent } from "./monetization/analytics/firebase";
import { parsePrefs, type Prefs } from "./prefsModel";

const KEY = "ui.prefs.v1";

function load(): Prefs {
  try {
    return parsePrefs(Storage.getItemSync(KEY));
  } catch {
    return parsePrefs(null);
  }
}

type Ctx = {
  prefs: Prefs;
  update: (patch: Partial<Prefs>) => void;
  /** Animasyonlar azaltılmalı mı (oyuncu tercihi veya sistem ayarı). */
  reduceMotion: boolean;
};
const PrefsContext = createContext<Ctx | null>(null);

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Prefs>(load);
  const [systemReduce, setSystemReduce] = useState(false);
  useEffect(() => setTelemetryConsent(prefs.shareTelemetry), [prefs.shareTelemetry]);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => alive && setSystemReduce(v))
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setSystemReduce);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  const update = useCallback((patch: Partial<Prefs>) => {
    setPrefs((p) => {
      const next = { ...p, ...patch };
      try {
        Storage.setItemSync(KEY, JSON.stringify(next));
      } catch {
        // Kaydedilemezse oturum boyunca bellekte kalır.
      }
      return next;
    });
  }, []);
  const value = useMemo(
    () => ({ prefs, update, reduceMotion: systemReduce || !prefs.motion }),
    [prefs, update, systemReduce],
  );
  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export function usePrefs() {
  const v = useContext(PrefsContext);
  if (!v) throw new Error("Tercihler açılmadı.");
  return v;
}

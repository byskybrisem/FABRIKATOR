// Tercih sağlayıcısı: kv-store'da (ekonomi kaydından ayrı) saklanır. Sistem
// "hareketi azalt" ayarı oyuncunun animasyon tercihiyle birlikte uygulanır.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { AccessibilityInfo } from "react-native";
import Storage from "expo-sqlite/kv-store";
import { parsePrefs, type Prefs } from "./prefsModel";
import { applyLanguagePref } from "./i18n/device";
import { engineWorkshop as w } from "./i18n/engineWorkshop";

const KEY = "ui.prefs.v1";

function load(): Prefs {
  let p: Prefs;
  try {
    p = parsePrefs(Storage.getItemSync(KEY));
  } catch {
    p = parsePrefs(null);
  }
  // Dil, ilk çizimden önce ayarlanır (ekranlar yanlış dilde bir kare göstermez).
  applyLanguagePref(p.language);
  return p;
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
  useEffect(() => {
    applyLanguagePref(prefs.language);
  }, [prefs.language]);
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
  if (!v) throw new Error(w.prefs.notReady);
  return v;
}

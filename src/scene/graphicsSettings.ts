// Grafik tercihi: ekonomi kaydından ayrı anahtar-değer deposunda tutulur
// (oyun kaydı ve hareket defteri etkilenmez).
import { PixelRatio, Platform, Dimensions } from "react-native";
import * as Device from "expo-device";
import Storage from "expo-sqlite/kv-store";
import { pickTier, TIERS, type QualityTier } from "../engine/quality";
import { shell as s } from "../i18n/shell.ts";

export type GraphicsMode = QualityTier | "AUTO" | "OFF";
export const MODES: GraphicsMode[] = ["AUTO", "LOW", "MEDIUM", "HIGH", "OFF"];
const KEY = "graphics.mode";

export function loadMode(): GraphicsMode {
  try {
    const v = Storage.getItemSync(KEY);
    return v && (MODES as string[]).includes(v) ? (v as GraphicsMode) : "AUTO";
  } catch {
    return "AUTO";
  }
}

let current: GraphicsMode | null = null;
const listeners = new Set<() => void>();

export function saveMode(m: GraphicsMode) {
  current = m;
  try {
    Storage.setItemSync(KEY, m);
  } catch {
    // Tercih kaydedilemezse oturum boyunca bellekte kalır.
  }
  listeners.forEach((fn) => fn());
}

/** Ayarlar ve sahne aynı tercihi paylaşır (useSyncExternalStore). */
export const graphicsStore = {
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  get(): GraphicsMode {
    if (current === null) current = loadMode();
    return current;
  },
};

export function deviceTier(): QualityTier {
  const { width, height } = Dimensions.get("window");
  const v = parseInt(String(Platform.Version), 10);
  return pickTier({
    platform: Platform.OS,
    osVersion: Number.isFinite(v) ? v : 0,
    pixelRatio: PixelRatio.get(),
    shortSide: Math.min(width, height),
    // Simülatörde (CI dahil) donanım GPU'su garanti değil: otomatik profil LOW.
    simulator: Device.isDevice === false,
  });
}

export const resolveTier = (m: GraphicsMode): QualityTier | null =>
  m === "OFF" ? null : m === "AUTO" ? deviceTier() : TIERS.includes(m) ? m : "MEDIUM";

export const modeLabel: Record<GraphicsMode, string> = {
  get AUTO() {
    return s.graphics.auto;
  },
  get LOW() {
    return s.graphics.low;
  },
  get MEDIUM() {
    return s.graphics.medium;
  },
  get HIGH() {
    return s.graphics.high;
  },
  get OFF() {
    return s.graphics.off;
  },
};

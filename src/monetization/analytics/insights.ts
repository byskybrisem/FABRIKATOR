import type { StoreEnv } from "../ads/config.ts";
import { utcDay, type Row } from "./model.ts";

export type Source = "production" | "testflight" | "developer" | "unknown";
export const validSource = (s: unknown): s is Source =>
  s === "production" || s === "testflight" || s === "developer" || s === "unknown";

// OTA kanalı ve build numarası dağıtım kanıtı değildir. Sandbox, App Review'u da kapsar.
export function sourceFor(developer: boolean, store: StoreEnv): Source {
  if (developer || store === "xcode") return "developer";
  if (store === "production") return "production";
  if (store === "sandbox") return "testflight";
  return "unknown";
}

const TECHNICAL = new Set([
  "network-error", "service-disconnected", "service-timeout", "remote-error", "connection-closed",
  "service-error", "billing-unavailable", "init-connection", "interrupted", "json-parse-error",
  "android-verify-unconfigured", "remote-unavailable", "grant-failed", "restore-grant-failed",
  "revoke-failed", "no-token", "no-transaction-id", "missing",
]);

export function purchaseOutcome(code: string) {
  const key = code.toLowerCase().replace(/_/g, "-").replace(/^e-/, "");
  if (key === "user-cancelled" || key === "user-canceled") return "purchase_cancel";
  if (TECHNICAL.has(key)) return "purchase_technical";
  // Bekleyen, reddedilen, iade edilmiş veya nedeni belirsiz işlemleri teknik hata sayma.
  return "purchase_fail";
}

export type DailyInsights = {
  source: Source;
  purchase_cancel: number;
  purchase_technical: number;
  first_production_seconds?: number;
  first_sale_seconds?: number;
  tutorial_first_step?: number;
  tutorial_step?: number;
  background_level?: number;
  tutorial_skip?: number;
};

// Yalnız cihazda saklanır. Günlük kimlikler arasında bağ kuran bir anahtar gönderilmez.
export type Enrollment = { at: number; confirmed: boolean; production: boolean; sale: boolean };
export function enroll(at: number, rows: Row[]): Enrollment {
  return {
    at, confirmed: false,
    production: rows.some((r) => r.event === "first_production"),
    sale: rows.some((r) => r.event === "first_sale"),
  };
}

export const newInsights = (source: Source): DailyInsights => ({ source, purchase_cancel: 0, purchase_technical: 0 });
export function readInsights(raw?: DailyInsights): DailyInsights {
  const out = newInsights(validSource(raw?.source) ? raw.source : "unknown");
  if (raw) {
    const level = raw.background_level;
    if (level !== undefined && Number.isInteger(level) && level >= 1 && level <= 100) out.background_level = level;
    for (const key of ["purchase_cancel", "purchase_technical", "first_production_seconds", "first_sale_seconds", "tutorial_first_step", "tutorial_step", "tutorial_skip"] as const) {
      const value = raw[key];
      const step = key.startsWith("tutorial");
      const max = step ? (key === "tutorial_skip" ? 12 : 13) : key.startsWith("first") ? 31536000 : 1000000;
      if (value !== undefined && Number.isSafeInteger(value) && value >= (step ? 1 : 0) && value <= max) out[key] = value;
    }
  }
  if ((out.tutorial_first_step ?? 0) > (out.tutorial_step ?? 0)) delete out.tutorial_first_step;
  if ((out.tutorial_skip ?? 0) > (out.tutorial_step ?? 0)) delete out.tutorial_skip;
  return out;
}

export function insightsPayload(daily: DailyInsights, enrollment: Enrollment | null, day: number, failed: number) {
  const age = enrollment ? day - utcDay(enrollment.at) : -1;
  const known = daily.purchase_cancel + daily.purchase_technical <= failed;
  // İki yerel kayıt arasında kesinti varsa sınıfı tahmin etme.
  return {
    ...daily,
    ...(known ? {} : { purchase_cancel: 0, purchase_technical: 0 }),
    ...(age === 0 || (enrollment?.confirmed && [1, 3, 7, 30].includes(age)) ? { cohort_age: age } : {}),
  };
}

// Canlı analitikte oturumun hangi kitleden geldiği (React'siz, test edilebilir).
// TestFlight ve App Store aynı "production" ikilisini kullanır; ayrım StoreKit AppTransaction ortamıyla yapılır.
import type { StoreEnv } from "../ads/config.ts";

/** Panelde görünen kanal: production = App Store oyuncusu; testflight = TestFlight/inceleme/sandbox; staging = geliştirme. */
export function audienceChannel(o: { dev: boolean; platform: string; ota: string | null; storeEnv: StoreEnv }): string {
  if (o.dev) return "staging";
  const base = o.ota ?? "production";
  if (o.platform !== "ios" || base === "staging") return base;
  if (o.storeEnv === "production") return "production";
  if (o.storeEnv === "sandbox" || o.storeEnv === "xcode") return "testflight";
  // Ortam henüz okunmadı veya StoreKit doğrulayamadı: mağaza oyuncusu sayılmaz (temiz veri).
  return "unverified";
}

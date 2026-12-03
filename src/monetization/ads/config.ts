// Saf yapılandırma kuralları (Node testinde çalışır). Gerçek kimlikler repoda tutulmaz:
// EAS ortam değişkeniyle gelir (docs/monetization/ADMOB_SETUP.md).
import type { ContentRating } from "./types.ts";

/** Reklam içerik derecesi. Oyun kurgusal bir atölye/finans simülasyonu (4+ beklenir); PG: aile için uygun
 * ve çizgi film şiddetine kadar. Daha da muhafazakâr olmak için "G" yapılabilir (doluluk oranı düşer). */
export const CONTENT_RATING: ContentRating = "PG";
/** Yüklenmiş ödüllü reklam bu süreden sonra bayat sayılır (Google: bir saat sonra süresi dolar). */
export const AD_TTL_MS = 55 * 60_000;
/** Oyun açıldıktan bu kadar sonra reklam servisi başlar (menü ve ilk çizim bloklanmasın). */
export const START_DELAY_MS = 4_000;
/** Art arda yükleme hatasında en fazla bu kadar yeniden dene; sonra oyuncu isteğine kadar durur. */
export const MAX_LOAD_ATTEMPTS = 6;
/** Oyuncu "hazır değil" dokunuşuyla yeniden yüklemeyi en sık bu aralıkla tetikler. */
export const NUDGE_MIN_MS = 30_000;
/** EARNED_REWARD, CLOSED'dan sonra gelirse beklenecek süre. */
export const CLOSE_GRACE_MS = 1_500;
/** CLOSED/ERROR hiç gelmezse gösterim durumunu serbest bırakan güvenlik süresi. */
export const SHOW_WATCHDOG_MS = 10 * 60_000;
/** Reklam izlenirken geçecek süre payı: kapı, ödül anında da geçerli kalsın diye. */
export const AD_MARGIN_MS = 3 * 60_000;

/** Üstel geri çekilme: 5 sn, 10 sn, 20 sn, ... en çok 5 dk. `attempt` 0'dan başlar. */
export const backoffMs = (attempt: number) => Math.min(5_000 * 2 ** Math.max(0, attempt), 300_000);

/** Google'ın herkese açık örnek (test) yayıncı kimliği. */
export const GOOGLE_TEST_PUBLISHER = "ca-app-pub-3940256099942544";
const UNIT_RE = /^ca-app-pub-\d{16}\/\d{10}$/;
const APP_RE = /^ca-app-pub-\d{16}~\d{10}$/;
export const isUnitId = (v: unknown): v is string => typeof v === "string" && UNIT_RE.test(v);
export const isAppId = (v: unknown): v is string => typeof v === "string" && APP_RE.test(v);

export type UnitEnv = {
  /** `__DEV__`. */
  dev: boolean;
  platform: "ios" | "android";
  /** EXPO_PUBLIC_ADMOB_IOS_REWARDED / EXPO_PUBLIC_ADMOB_ANDROID_REWARDED (boş olabilir). */
  iosUnit?: string;
  androidUnit?: string;
  /** EXPO_PUBLIC_ADMOB_FORCE_TEST=1: TestFlight yapısı. Gerçek kimlik tanımlı olsa bile test birimi kullanılır. */
  forceTest?: boolean;
  /** TestIds.REWARDED (yerel kütüphaneden). */
  testId: string;
};
export type UnitChoice =
  | { enabled: true; unitId: string; test: boolean }
  | { enabled: false; reason: "no_unit" | "bad_unit" | "test_unit_in_prod" };

/**
 * Kural: geliştirmede ve TestFlight yapısında (`forceTest`) HER ZAMAN test kimliği. Üretimde gerçek (biçimi doğru, Google örnek yayıncısı olmayan)
 * birim kimliği YOKSA reklamlar KAPALI: canlı ya da test reklam gerçek kimlik olmadan açılmaz.
 */
export function resolveRewardedUnit(env: UnitEnv): UnitChoice {
  if (env.dev || env.forceTest) return env.testId ? { enabled: true, unitId: env.testId, test: true } : { enabled: false, reason: "no_unit" };
  const raw = (env.platform === "ios" ? env.iosUnit : env.androidUnit)?.trim();
  if (!raw) return { enabled: false, reason: "no_unit" };
  if (!isUnitId(raw)) return { enabled: false, reason: "bad_unit" };
  if (raw.startsWith(GOOGLE_TEST_PUBLISHER + "/")) return { enabled: false, reason: "test_unit_in_prod" };
  return { enabled: true, unitId: raw, test: false };
}

/** StoreKit 2 AppTransaction ortamı (expo-application): TestFlight "sandbox", App Store "production". */
export type StoreEnv = "production" | "sandbox" | "xcode" | null | undefined;
/**
 * Test reklamı kararı (gerçek reklam kimlikleri pakette olsa bile). iOS'ta yalnız DOĞRULANMIŞ App Store
 * ("production") kurulumu gerçek reklam gösterir; TestFlight/sandbox/Xcode ve doğrulanamayan her durum
 * (null, zaman aşımı) test reklamıdır: geliştirici ve test cihazlarında geçersiz trafik riski olmaz.
 * Android'de bu kural uygulanmaz (yalnız forceFlag).
 */
export function adsTestMode(o: { platform: "ios" | "android"; forceFlag: boolean; storeEnv: StoreEnv }): boolean {
  if (o.forceFlag) return true;
  if (o.platform !== "ios") return false;
  return o.storeEnv !== "production";
}

/** "ID1, ID2" biçimindeki test cihazı listesini temizler (EXPO_PUBLIC_ADMOB_TEST_DEVICES). */
export const parseTestDevices = (raw?: string) =>
  (raw ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => /^[A-Za-z0-9-]{8,64}$/.test(s));

const part = (rand: () => number) =>
  Math.floor(rand() * 36 ** 8)
    .toString(36)
    .padStart(8, "0");
/** Her reklam örneği için tek kullanımlık, benzersiz kimlik (defterde idempotency anahtarı). */
export const makeNonce = (now: number, rand: () => number = Math.random) => "ad-" + now.toString(36) + "-" + part(rand) + part(rand);

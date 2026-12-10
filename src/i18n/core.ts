// Çeviri çekirdeği: React'e ve yerel modüllere bağlı değildir (motor ve Node testleri kullanır).
// Etkin dil tek yerde tutulur; `translate` çağrı anında etkin dilde çevirir, bu yüzden motor
// imzaları değişmez. Varsayılan dil Türkçe'dir (testler ve uygulama açılışı).
import { createInstance } from "i18next";
import { AUTO_FALLBACK, LANGUAGES, LANG_CODES, SOURCE_LANGUAGE, isLangCode, type LangCode } from "./languages.ts";

/** Tercih değeri: "auto" cihaz diline bakar. */
export type LanguagePref = "auto" | LangCode;
export const isLanguagePref = (x: unknown): x is LanguagePref => x === "auto" || isLangCode(x);

const instance = createInstance();
instance.init({
  lng: SOURCE_LANGUAGE,
  fallbackLng: SOURCE_LANGUAGE,
  supportedLngs: LANG_CODES,
  ns: Object.keys(LANGUAGES[SOURCE_LANGUAGE].resources),
  defaultNS: "common",
  resources: Object.fromEntries(LANG_CODES.map((c) => [c, LANGUAGES[c].resources])),
  initAsync: false,
  // Metinler React Native `Text` içinde düz yazı olarak çizilir; HTML kaçışı gerekmez.
  interpolation: { escapeValue: false },
  returnNull: false,
});

let active: LangCode = SOURCE_LANGUAGE;
const listeners = new Set<() => void>();

export const getLanguage = (): LangCode => active;
export const intlLocale = (): string => LANGUAGES[active].intl;
export const isRTL = (): boolean => LANGUAGES[active].rtl;

/** Etkin dili değiştirir ve dinleyicileri (arayüz) haberdar eder. */
export function setLanguage(code: LangCode): void {
  if (code === active) return;
  active = code;
  void instance.changeLanguage(code);
  for (const l of [...listeners]) l();
}

export function subscribeLanguage(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/**
 * Tercihten etkin dili bulur. Açık seçim önceliklidir; "auto" ise cihaz dillerinden
 * (öncelik sırasıyla) desteklenen ilkini alır, yoksa İngilizce.
 */
export function resolveLanguage(pref: unknown, deviceCodes: readonly string[]): LangCode {
  if (isLangCode(pref)) return pref;
  for (const raw of deviceCodes) {
    const code = String(raw).toLowerCase().split(/[-_]/)[0];
    if (isLangCode(code)) return code;
  }
  return AUTO_FALLBACK;
}

/** Anahtarı etkin dilde çevirir. Anahtar hiçbir dilde yoksa anahtarın kendisini döndürür. */
export function translate(key: string, options?: Record<string, unknown>): string {
  return instance.t(key, { ...options, lng: active }) as string;
}

/** Eksik anahtar denetimi için: belirli dilde anahtar var mı (kaynak dile düşmeden). */
export function hasKey(code: LangCode, key: string): boolean {
  return instance.exists(key, { lng: code, fallbackLng: false });
}

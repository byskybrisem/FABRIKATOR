// Dil kaydı. Yeni dil eklemek: `locales/<kod>/` klasörü (tr ile aynı JSON dosyaları + index.ts)
// ve aşağıya tek satır. Başka hiçbir yere dokunmak gerekmez; ayar ekranı listeyi buradan okur.
import { resources as tr, params } from "./locales/tr/index.ts";
import { resources as en } from "./locales/en/index.ts";

export type LanguageInfo = {
  /** Dilin kendi adıyla görünen etiketi (seçicide çevrilmez). */
  label: string;
  /** Intl yerel ayarı (sayı, tarih, büyük harf, sıralama). */
  intl: string;
  /** Sağdan sola yazılan dil mi. */
  rtl: boolean;
  resources: Record<string, Record<string, unknown>>;
};

export const LANGUAGES = {
  tr: { label: "Türkçe", intl: "tr-TR", rtl: false, resources: tr },
  en: { label: "English", intl: "en-US", rtl: false, resources: en },
} satisfies Record<string, LanguageInfo>;

export type LangCode = keyof typeof LANGUAGES;
export const LANG_CODES = Object.keys(LANGUAGES) as LangCode[];
/** Kaynak dil: eksik çeviri buna düşer. */
export const SOURCE_LANGUAGE: LangCode = "tr";
/** Cihaz dili desteklenmiyorsa seçilen dil. */
export const AUTO_FALLBACK: LangCode = "en";
export const isLangCode = (x: unknown): x is LangCode => typeof x === "string" && Object.hasOwn(LANGUAGES, x);

/** Kaynak dildeki parametreli iletilerin argüman sırası ("ad.yol" → ["n:number", ...]). */
export const PARAMS: Record<string, string[]> = params;

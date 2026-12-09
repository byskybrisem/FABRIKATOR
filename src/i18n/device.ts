// Cihaz dili köprüsü: expo-localization'ı yalnız burada kullanır (core Node'da da çalışsın diye).
import { getLocales } from "expo-localization";
import { resolveLanguage, setLanguage, type LanguagePref } from "./core.ts";

/** Cihazın dil kodları, kullanıcı sırasıyla ("tr", "en"…). Okunamazsa boş. */
export function deviceLanguageCodes(): string[] {
  try {
    return getLocales().map((l) => l.languageCode ?? l.languageTag);
  } catch {
    return [];
  }
}

/** Tercihe göre etkin dili ayarlar ve seçilen dili döndürür. */
export function applyLanguagePref(pref: LanguagePref) {
  const code = resolveLanguage(pref, pref === "auto" ? deviceLanguageCodes() : []);
  setLanguage(code);
  return code;
}

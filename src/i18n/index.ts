// Yerelleştirme girişi. `t`: arayüz metinleri (ad alanı "ui"); etkin dile göre her erişimde çevrilir.
// Dil kaydı ve yeni dil ekleme: languages.ts. Çekirdek ve biçimler: core.ts, ../design/format.ts.
import { strings } from "./strings.ts";
import type { UiStrings } from "./strings.generated.ts";

export type Strings = UiStrings;
export const t = strings<UiStrings>("ui");
export { getLanguage, setLanguage, translate, intlLocale, isRTL, type LanguagePref } from "./core.ts";
export { LANGUAGES, LANG_CODES, type LangCode } from "./languages.ts";

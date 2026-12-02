// Yerelleştirme girişi. Şimdilik tek dil (tr); diğer diller aynı `Strings` biçimiyle eklenir.
// Yön (RTL) bileşenlerde `start/end` ve `I18nManager` ile çözülür; sola/sağa sabit hizalama yok.
import { tr, type Strings } from "./tr.ts";

export const locales = { tr } satisfies Record<string, Strings>;
export type Locale = keyof typeof locales;
export const locale: Locale = "tr";
export const t: Strings = locales[locale];
/** Sağdan sola diller (ileride: ar). */
export const RTL_LOCALES: readonly string[] = ["ar"];
export const isRTL = (l: string) => RTL_LOCALES.includes(l);

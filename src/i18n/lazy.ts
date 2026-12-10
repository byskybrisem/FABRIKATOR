// Veri tablolarındaki görünen adlar: kayıtta kimlik tutulur, ad her okunduğunda etkin dilde çevrilir.
// Tablo kodu ve tüketiciler `row.name` okumaya devam eder; Türkçe kaynak metin JSON'dadır.
import { translate } from "./core.ts";

/** `obj[field]` alanını, okunduğunda `key`'i çeviren (enumerable) bir erişimciye çevirir. */
export function localized<T extends object>(obj: T, field: keyof T & string, key: string): T {
  Object.defineProperty(obj, field, { get: () => translate(key), enumerable: true, configurable: true });
  return obj;
}

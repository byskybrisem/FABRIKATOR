// Mağaza fiyatları: yalnız StoreKit/Play'in kullanıcının mağaza bölgesine göre yerelleştirilmiş
// `displayPrice` metni, HİÇ değiştirilmeden gösterilir. Sabit para birimi, dönüştürme veya biçimleme yoktur;
// katalogdaki `targetTRY` yalnız App Store Connect'e girilecek başlangıç hedefidir ve arayüze girmez.
import type { IapId } from "../catalog.ts";

export type StoreProductLike = { id?: unknown; displayPrice?: unknown };

/** `fetchProducts` sonucundan { ürün -> mağazanın verdiği fiyat metni }. Boş/geçersiz fiyat atlanır. */
export function pricesFromProducts(
  items: readonly StoreProductLike[],
  bySku: (sku: string) => { id: IapId } | undefined,
): Partial<Record<IapId, string>> {
  const out: Partial<Record<IapId, string>> = {};
  for (const item of items) {
    const product = typeof item?.id === "string" ? bySku(item.id) : undefined;
    const shown = typeof item?.displayPrice === "string" ? item.displayPrice.trim() : "";
    if (product && shown) out[product.id] = shown;
  }
  return out;
}

const CODE = /^[A-Z]{2,3}$/;
/**
 * Ürünlerin ortak para birimi (ISO 4217, ör. "USD"); karışıksa veya yoksa "". Yalnız bilgi amaçlıdır:
 * fiyat metnini değiştirmez.
 */
export function currencyOf(items: readonly { currency?: unknown }[]): string {
  const set = new Set(items.map((i) => (typeof i?.currency === "string" ? i.currency.trim().toUpperCase() : "")).filter((c) => CODE.test(c)));
  return set.size === 1 ? [...set][0] : "";
}
/** "TUR · TRY": mağaza bölgesi ve para birimi. Biçimi bozuk parça atılır; hiçbiri yoksa "". */
export function regionLabel(storefront: unknown, currency: unknown): string {
  const s = typeof storefront === "string" ? storefront.trim().toUpperCase() : "";
  const c = typeof currency === "string" ? currency.trim().toUpperCase() : "";
  return [CODE.test(s) ? s : "", CODE.test(c) ? c : ""].filter(Boolean).join(" · ");
}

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

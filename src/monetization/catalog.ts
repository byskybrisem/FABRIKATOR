// Gerçek uygulama içi ürünlerin tek kaynağı. Tutarlar kuruştur (1 TL = 100).
// Fiyat burada YOKTUR: gerçek yerelleştirilmiş fiyat her zaman App Store'dan (StoreKit) çekilir.
// `targetTRY` yalnız App Store Connect'te girilecek başlangıç fiyat hedefidir (docs/monetization).
export type IapKind = "consumable" | "nonConsumable";
export type Entitlement = "production" | "luxury" | "empire";
export const entitlementIds: readonly Entitlement[] = ["production", "luxury", "empire"];

export type IapId =
  | "cash_250k"
  | "cash_750k"
  | "cash_2500k"
  | "cash_10000k"
  | "premium_production"
  | "luxury_factory"
  | "premium_empire";

export interface IapProduct {
  id: IapId;
  /** App Store Connect / Play Console ürün kimliği. Yayımlandıktan sonra DEĞİŞTİRİLEMEZ. */
  sku: string;
  kind: IapKind;
  name: string;
  description: string;
  /** Sanal para (kuruş). */
  cash: number;
  entitlements: Entitlement[];
  /** Yalnız ilk satın almada bir kez verilen ek para (kuruş). */
  bonus: number;
  /** Başlangıç fiyat hedefi (TL); gösterilen fiyat mağazadan gelir. */
  targetTRY: number;
}

const TL = 100;
export const SKU_PREFIX = "com.fabrikator.oyun.";

const cash = (id: IapId, tl: number, name: string, target: number): IapProduct => ({
  id,
  sku: SKU_PREFIX + id.replace("_", "."),
  kind: "consumable",
  name,
  description: tl.toLocaleString("tr-TR") + " sanal TL kasaya eklenir. Süresi dolmaz.",
  cash: tl * TL,
  entitlements: [],
  bonus: 0,
  targetTRY: target,
});

/** Premium üretim: kalıcı hız avantajı (baz puan; 2500 = %25). */
export const PREMIUM_SPEED_BPS = 2500;
/** Premium imparatorluk paketinin tek seferlik sanal parası. */
export const EMPIRE_BONUS = 5_000_000 * TL;

export const iapProducts: Record<IapId, IapProduct> = {
  cash_250k: cash("cash_250k", 250_000, "Atölye Sermayesi", 49.99),
  cash_750k: cash("cash_750k", 750_000, "Sanayi Sermayesi", 99.99),
  cash_2500k: cash("cash_2500k", 2_500_000, "Holding Sermayesi", 249.99),
  cash_10000k: cash("cash_10000k", 10_000_000, "İmparatorluk Sermayesi", 599.99),
  premium_production: {
    id: "premium_production",
    sku: SKU_PREFIX + "premium.production",
    kind: "nonConsumable",
    name: "Premium Üretim",
    description: "Bütün hatlarda kalıcı %25 üretim hızı avantajı.",
    cash: 0,
    entitlements: ["production"],
    bonus: 0,
    targetTRY: 199.99,
  },
  luxury_factory: {
    id: "luxury_factory",
    sku: SKU_PREFIX + "luxury.factory",
    kind: "nonConsumable",
    name: "Lüks Fabrika",
    description: "Fabrikanız için özel altın detaylı görünüm. Oynanışı değiştirmez.",
    cash: 0,
    entitlements: ["luxury"],
    bonus: 0,
    targetTRY: 149.99,
  },
  premium_empire: {
    id: "premium_empire",
    sku: SKU_PREFIX + "premium.empire",
    kind: "nonConsumable",
    name: "Premium İmparatorluk",
    description: "Lüks Fabrika görünümü, Premium Üretim ve tek seferlik 5.000.000 sanal TL.",
    cash: 0,
    entitlements: ["production", "luxury", "empire"],
    bonus: EMPIRE_BONUS,
    targetTRY: 499.99,
  },
};
export const iapIds = Object.keys(iapProducts) as IapId[];
export const iapSkus = iapIds.map((id) => iapProducts[id].sku);
export const iapBySku = (sku: string): IapProduct | undefined =>
  iapIds.map((id) => iapProducts[id]).find((p) => p.sku === sku);
export const isIapId = (v: unknown): v is IapId => typeof v === "string" && Object.hasOwn(iapProducts, v);

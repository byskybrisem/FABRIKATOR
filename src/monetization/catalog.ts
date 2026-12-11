import { intlLocale } from "../i18n/core.ts";
import { monetization as s } from "../i18n/monetization.ts";
// Gerçek uygulama içi ürünlerin tek kaynağı. Tutarlar kuruştur (1 TL = 100).
// Fiyat burada YOKTUR: gerçek yerelleştirilmiş fiyat her zaman App Store'dan (StoreKit) çekilir.
// `targetTRY` yalnız App Store Connect'te girilecek başlangıç fiyat hedefidir (docs/monetization).
export type IapKind = "consumable" | "nonConsumable";
export type Entitlement = "production" | "luxury" | "empire" | "speed50" | "speed75" | "speed100" | "manager12" | "manager24";
export const entitlementIds: readonly Entitlement[] = ["production", "luxury", "empire", "speed50", "speed75", "speed100", "manager12", "manager24"];

export type IapId =
  | "cash_250k"
  | "cash_750k"
  | "cash_2500k"
  | "cash_5000k"
  | "cash_10000k"
  | "premium_production"
  | "luxury_factory"
  | "premium_empire"
  | "speed_50"
  | "speed_75"
  | "speed_100"
  | "manager_12h"
  | "manager_24h";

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
  /** Başlangıç fiyat hedefi (TL); gösterilen fiyat mağazadan gelir. */
  targetTRY: number;
  /** Eski tüketilebilir yönetici paketi süresi (ms). Yeni yönetici paketleri kalıcıdır (MANAGER_TIER_MS). */
  managerMs?: number;
}

const TL = 100;
export const SKU_PREFIX = "com.fabrikator.oyun.";

type CashId = "cash_250k" | "cash_750k" | "cash_2500k" | "cash_5000k" | "cash_10000k";
const cash = (id: IapId, tl: number, target: number): IapProduct => ({
  id,
  sku: SKU_PREFIX + id.replace("_", "."),
  kind: "consumable",
  get name() {
    return s.catalog.name[id as CashId];
  },
  get description() {
    return s.catalog.cashDescription(tl.toLocaleString(intlLocale()));
  },
  cash: tl * TL,
  entitlements: [],
  targetTRY: target,
});

/** Premium üretim: kalıcı hız avantajı (baz puan; 2500 = %25). */
export const PREMIUM_SPEED_BPS = 2500;
/** Kalıcı hız kademeleri (baz puan). Toplanmaz: sahip olunan en yüksek kademe geçerlidir. */
export const SPEED_TIER_BPS: Partial<Record<Entitlement, number>> = { production: PREMIUM_SPEED_BPS, speed50: 5000, speed75: 7500, speed100: 10_000 };
export const permanentSpeedBps = (owned: readonly Entitlement[]) => owned.reduce((m, e) => Math.max(m, SPEED_TIER_BPS[e] ?? 0), 0);
const HOUR = 3_600_000;
/** Eski (tüketilebilir) yönetici havuzunun üst sınırı; eski kayıtlar için korunur. */
export const MANAGER_MAX_MS = 7 * 24 * HOUR;
/** Kalıcı yönetici: oyuncu yokken tam hızda çalışma sınırı. Toplanmaz, en yükseği geçerlidir. */
export const MANAGER_TIER_MS: Partial<Record<Entitlement, number>> = { manager12: 12 * HOUR, manager24: 24 * HOUR };
export const permanentManagerMs = (owned: readonly Entitlement[]) => owned.reduce((m, e) => Math.max(m, MANAGER_TIER_MS[e] ?? 0), 0);

type SpeedId = "speed_50" | "speed_75" | "speed_100";
type ManagerId = "manager_12h" | "manager_24h";
const speed = (id: SpeedId, ent: Entitlement, target: number): IapProduct => ({
  id,
  sku: SKU_PREFIX + id.replace("_", "."),
  kind: "nonConsumable",
  get name() {
    return s.catalog.name[id];
  },
  get description() {
    return s.catalog.description[id];
  },
  cash: 0,
  entitlements: [ent],
  targetTRY: target,
});
// Kalıcı (non-consumable). Eski tüketilebilir kimlikler (manager.12h/.24h) Apple'da türü
// değiştirilemediği için kullanılmaz; yeni kimlikler: manager.permanent.12h / .24h.
const manager = (id: ManagerId, ent: Entitlement, target: number): IapProduct => ({
  id,
  sku: SKU_PREFIX + "manager.permanent." + id.slice(id.indexOf("_") + 1),
  kind: "nonConsumable",
  get name() {
    return s.catalog.name[id];
  },
  get description() {
    return s.catalog.description[id];
  },
  cash: 0,
  entitlements: [ent],
  targetTRY: target,
});

export const iapProducts: Record<IapId, IapProduct> = {
  cash_250k: cash("cash_250k", 250_000, 49.99),
  cash_750k: cash("cash_750k", 750_000, 99.99),
  cash_2500k: cash("cash_2500k", 2_500_000, 249.99),
  cash_5000k: cash("cash_5000k", 5_000_000, 399.99),
  cash_10000k: cash("cash_10000k", 10_000_000, 599.99),
  premium_production: {
    id: "premium_production",
    sku: SKU_PREFIX + "premium.production",
    kind: "nonConsumable",
    get name() {
      return s.catalog.name.premium_production;
    },
    get description() {
      return s.catalog.description.premium_production;
    },
    cash: 0,
    entitlements: ["production"],
    targetTRY: 199.99,
  },
  luxury_factory: {
    id: "luxury_factory",
    sku: SKU_PREFIX + "luxury.factory",
    kind: "nonConsumable",
    get name() {
      return s.catalog.name.luxury_factory;
    },
    get description() {
      return s.catalog.description.luxury_factory;
    },
    cash: 0,
    entitlements: ["luxury"],
    targetTRY: 149.99,
  },
  premium_empire: {
    id: "premium_empire",
    sku: SKU_PREFIX + "premium.empire",
    kind: "nonConsumable",
    get name() {
      return s.catalog.name.premium_empire;
    },
    get description() {
      return s.catalog.description.premium_empire;
    },
    cash: 0,
    entitlements: ["production", "luxury", "empire"],
    targetTRY: 299.99,
  },
  speed_50: speed("speed_50", "speed50", 299.99),
  speed_75: speed("speed_75", "speed75", 399.99),
  speed_100: speed("speed_100", "speed100", 499.99),
  manager_12h: manager("manager_12h", "manager12", 149.99),
  manager_24h: manager("manager_24h", "manager24", 249.99),
};
export const iapIds = Object.keys(iapProducts) as IapId[];
export const iapSkus = iapIds.map((id) => iapProducts[id].sku);
export const iapBySku = (sku: string): IapProduct | undefined =>
  iapIds.map((id) => iapProducts[id]).find((p) => p.sku === sku);
export const isIapId = (v: unknown): v is IapId => typeof v === "string" && Object.hasOwn(iapProducts, v);

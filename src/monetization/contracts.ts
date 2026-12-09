// Mağaza ve reklam servislerinin arayüz sözleşmesi. Ekranlar yalnız bunları kullanır; yerel
// modüller (StoreKit, AdMob) uygulama dışında (Node testi, Expo Go) yoksa sağlayıcılar `available:false` döner.
import { createContext, useContext } from "react";
import type { IapId } from "./catalog.ts";
import type { AdKind } from "./rewards.ts";
import { adText } from "./ads/strings.ts";

export type StoreStatus = "loading" | "ready" | "purchasing" | "pending" | "restoring" | "unavailable";
export type StoreState = {
  /** Mağaza bağlantısı kuruldu ve ürünler alındı. */
  available: boolean;
  status: StoreStatus;
  /** App Store'dan gelen yerelleştirilmiş fiyat metni (ör. "₺49,99"). Gelmediyse ürün satılmaz. */
  prices: Partial<Record<IapId, string>>;
  /** Mağaza bölgesi ve para birimi (ör. "TUR · TRY"); fiyatların hangi mağaza bölgesinden geldiğini gösterir. Yoksa "". */
  region: string;
  /** Oyuncuya gösterilecek son durum/hata iletisi (boş = yok). */
  message: string;
  buy: (id: IapId) => Promise<void>;
  restore: () => Promise<void>;
};
export const noStore: StoreState = {
  available: false,
  status: "unavailable",
  prices: {},
  region: "",
  message: "",
  buy: async () => {},
  restore: async () => {},
};
export const StoreContext = createContext<StoreState>(noStore);
export const useStore = () => useContext(StoreContext);

export type AdResult = { ok: true; amount: number } | { ok: false; reason: "unavailable" | "not_ready" | "dismissed" | "limit" | "error"; message: string };
export type AdsState = {
  /** Canlı veya test reklam gösterilebilir (kimlikler + onay + SDK hazır). */
  enabled: boolean;
  /** Reklam şu an yüklü ve gösterilmeye hazır. */
  ready: boolean;
  /** Reklam gösterir; yalnız tamamlanınca (EARNED_REWARD) ödül verir. */
  show: (kind: AdKind) => Promise<AdResult>;
  /** AB/EEA gizlilik seçenekleri formu gerekli mi ve açma işlevi. */
  privacyOptionsRequired: boolean;
  openPrivacyOptions: () => Promise<void>;
};
export const noAds: AdsState = {
  enabled: false,
  ready: false,
  show: async () => ({ ok: false, reason: "unavailable", message: adText.unavailableNow }),
  privacyOptionsRequired: false,
  openPrivacyOptions: async () => {},
};
export const AdsContext = createContext<AdsState>(noAds);
export const useAds = () => useContext(AdsContext);

// Reklam durumunun ayrıntısı (sözleşme `useAds` yalnız enabled/ready verir). Düğme "hazırlanıyor",
// "yükleniyor" ve "kapalı" durumlarını ayırt etmek için kullanır.
import { createContext, useContext } from "react";
import type { AdsSnapshot } from "./controller.ts";

export const offStatus: AdsSnapshot = { phase: "off", offReason: "no_native", privacyOptionsRequired: false, failed: false };
export const AdsStatusContext = createContext<AdsSnapshot>(offStatus);
export const useAdsStatus = () => useContext(AdsStatusContext);

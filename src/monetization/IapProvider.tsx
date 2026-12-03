// StoreKit / Play Billing sağlayıcısı (IAP ajanı dolduracak). Şimdilik mağaza "kullanılamıyor" döner.
import type { ReactNode } from "react";
export function IapProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

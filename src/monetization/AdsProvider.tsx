// AdMob ödüllü reklam sağlayıcısı (reklam ajanı dolduracak). Şimdilik reklam "kullanılamıyor" döner.
import type { ReactNode } from "react";
export function AdsProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

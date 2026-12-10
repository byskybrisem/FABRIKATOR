// Açılışta OTA denetleyicisini başlatır; uygulama ön plana dönünce 6 saat kuralıyla yeniden dener.
// Hiçbir koşulda oyun ortasında yeniden yükleme yapmaz (bkz. updates.ts). Çocukları aynen çizer.
import { useEffect, type ReactNode } from "react";
import { AppState } from "react-native";
import { getOtaController } from "./updates";

export function OtaProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    const ota = getOtaController();
    ota.start();
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") void ota.trigger();
    });
    return () => {
      sub.remove();
      ota.stop();
    };
  }, []);
  return <>{children}</>;
}

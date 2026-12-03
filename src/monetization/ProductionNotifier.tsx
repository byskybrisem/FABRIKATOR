// Üretim bildirimi arayüzü: (1) `ProductionNotifier`: görünmez eşitleyici, Fabrika ekranında bir kez bağlanır;
// (2) `ProductionNotifyRow`: Ayarlar'daki açık onaylı anahtar. İzin yalnız anahtar açılırken istenir.
import { useEffect, useRef, useState } from "react";
import { Alert, AppState } from "react-native";
import { useAtolye } from "../session";
import { usePrefs } from "../prefs";
import { Note, ToggleRow } from "../design/components";
import { cancelProductionNotifications, clearDeliveredNotifications, notifyPermission, requestNotifyPermission, syncProductionNotifications } from "./notify";
import { productionJobs } from "./notifyModel";
import { deviceTz } from "./retention/model";
import { R } from "./retention/strings";

export function ProductionNotifier() {
  const { g } = useAtolye();
  const { prefs } = usePrefs();
  const enabled = prefs.notifyProduction;
  const latest = useRef({ g, enabled });
  const last = useRef("");
  useEffect(() => {
    latest.current = { g, enabled };
    // İş başlayınca/bitince/iptal olunca bitiş imzası değişir; eşitleme yalnız o zaman çalışır.
    const signature = enabled
      ? productionJobs(g, Date.now())
          .map((j) => j.id + "@" + j.readyAt)
          .join(",")
      : "off";
    if (signature === last.current) return;
    last.current = signature;
    void syncProductionNotifications(g, enabled, deviceTz());
  }, [g, enabled]);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      const cur = latest.current;
      // Oyuncu açınca teslim edilmiş bildirimler kaldırılır; bitmiş işlerin zamanlanmışları temizlenir.
      if (state === "active" && cur.enabled) void clearDeliveredNotifications();
      void syncProductionNotifications(cur.g, cur.enabled, deviceTz());
    });
    return () => sub.remove();
  }, []);
  return null;
}

export function ProductionNotifyRow() {
  const { prefs, update } = usePrefs();
  const [message, setMessage] = useState("");
  const [systemOff, setSystemOff] = useState(false);
  useEffect(() => {
    let alive = true;
    if (prefs.notifyProduction) void notifyPermission().then((p) => alive && setSystemOff(p === "denied"));
    return () => {
      alive = false;
    };
  }, [prefs.notifyProduction]);
  function change(on: boolean) {
    setMessage("");
    if (!on) {
      update({ notifyProduction: false });
      void cancelProductionNotifications();
      return;
    }
    Alert.alert(R.notify.confirmTitle, R.notify.confirmBody, [
      { text: R.notify.cancel, style: "cancel" },
      {
        text: R.notify.ask,
        onPress: () => {
          void requestNotifyPermission().then((p) => {
            if (p === "granted") update({ notifyProduction: true });
            else setMessage(p === "denied" ? R.notify.denied : R.notify.unavailable);
          });
        },
      },
    ]);
  }
  return (
    <>
      <ToggleRow icon="bell" label={R.notify.label} hint={R.notify.hint} value={prefs.notifyProduction} onChange={change} />
      {message ? <Note icon="alert" tone="accent">{message}</Note> : null}
      {prefs.notifyProduction && systemOff && !message ? <Note icon="alert" tone="accent">{R.notify.systemOff}</Note> : null}
    </>
  );
}

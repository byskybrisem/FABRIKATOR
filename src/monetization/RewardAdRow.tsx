// Ödüllü reklam satırı: etiket, ayrıntı, kalan hak ve (varsa) kilit nedeni. Reklam tamamen isteğe bağlıdır;
// ödül yalnız reklam tamamlanınca verilir (`useAds().show`). Hak/uygunluk kuralları motordan (`retention/model`).
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { useAtolye } from "../session";
import { GameButton, Note, Pill, Txt } from "../design/components";
import { money } from "../design/format";
import { color, space } from "../design/tokens";
import { track } from "./analytics";
import { useAds } from "./contracts";
import { adUnlimited, type AdKind } from "./rewards";
import { adOption, deviceTz } from "./retention/model";
import { R } from "./retention/strings";
import { adText } from "./ads/strings";

/** Bu nedenlerle sıkıştırılmış (compact) satır hiç gösterilmez; geçici nedenlerde (hazırlanıyor) kilitli görünür. */
const HIDE_WHEN = new Set(["cap", "total", "nojob", "boost", "login", "task"]);

export function RewardAdRow({ kind, compact = false }: { kind: AdKind; compact?: boolean }) {
  const { g, now } = useAtolye();
  const ads = useAds();
  const opt = adOption(g, kind, now, deviceTz(), { enabled: ads.enabled, ready: ads.ready });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const alive = useRef(true);
  const busyRef = useRef(false);
  const viewed = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  // Reklam teklifi görüldü: bir bileşen ömründe bir kez ve yalnız oynatılabilirken.
  useEffect(() => {
    if (opt.ok && !viewed.current) {
      viewed.current = true;
      track("ad_offer_view", { placement: kind });
    }
  }, [opt.ok, kind]);

  function watch() {
    if (busyRef.current) return "dialog" as const;
    busyRef.current = true;
    setBusy(true);
    setMsg(null);
    ads
      .show(kind)
      .then((r) => {
        if (!alive.current) return;
        if (r.ok) setMsg({ ok: true, text: r.amount > 0 ? R.ads.given(money(r.amount)) : R.ads.givenPlain });
        else if (r.reason !== "dismissed") setMsg({ ok: false, text: r.message });
      })
      .catch(() => alive.current && setMsg({ ok: false, text: adText.showFailedNow }))
      .finally(() => {
        busyRef.current = false;
        if (alive.current) setBusy(false);
      });
    // Sonuç reklam bitince metinle gösterilir; düğmede anlık başarı animasyonu gösterilmez.
    return "dialog" as const;
  }

  if (compact && HIDE_WHEN.has(opt.code)) return null;
  const sub = opt.amount ? "+" + money(opt.amount) : !adUnlimited(opt.cap) && (opt.cap > 1 || opt.left < opt.cap) ? R.ads.left(opt.left, opt.cap) : undefined;

  if (compact)
    return (
      <View style={{ gap: space.xs }} testID={"ad-" + kind}>
        <GameButton
          label={kind === "speedup" ? R.ads.speedupCompact : opt.label}
          sub={kind === "speedup" ? R.ads.speedupSub : sub}
          icon="ad"
          variant="secondary"
          size="sm"
          disabled={busy}
          locked={opt.ok ? undefined : opt.reason}
          lockIcon="time"
          onPress={watch}
        />
        {msg ? <Note tone={msg.ok ? "good" : "bad"} icon={msg.ok ? "check" : "alert"}>{msg.text}</Note> : null}
      </View>
    );

  return (
    <View style={{ gap: 6, paddingVertical: space.sm, borderBottomWidth: 1, borderColor: color.line }} testID={"ad-" + kind}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
        <View style={{ flex: 1 }}>
          <Txt variant="bodyStrong">{opt.label}</Txt>
          <Txt variant="small" color={color.muted}>{opt.detail}</Txt>
        </View>
        {adUnlimited(opt.cap) ? null : <Pill text={R.ads.left(opt.left, opt.cap)} tone={opt.left > 0 ? "neutral" : "bad"} />}
      </View>
      <GameButton
        label={busy ? R.ads.watching : R.ads.watch}
        sub={sub}
        icon="ad"
        variant="secondary"
        size="sm"
        disabled={busy}
        locked={opt.ok ? undefined : opt.reason}
        lockIcon="time"
        onPress={watch}
      />
      {msg ? <Note tone={msg.ok ? "good" : "bad"} icon={msg.ok ? "check" : "alert"}>{msg.text}</Note> : null}
    </View>
  );
}

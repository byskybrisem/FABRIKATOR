// Ödüllü reklam düğmesi: ne verdiğini, günlük hakkı ve kilit nedenini açıkça yazar. Reklam yalnız
// oyuncu dokununca açılır; ödül yalnız reklam sonuna kadar izlenirse verilir. Banner, zorunlu tam ekran
// ya da reklamsız/sahte ödül yoktur. Ekranlara yerleştirme başka ajandadır; bileşen `kind` alır.
import { useEffect, useRef, useState } from "react";
import { Alert, View, type StyleProp, type ViewStyle } from "react-native";
import { useAtolye } from "../session";
import { GameButton, Txt } from "../design/components";
import { color, space } from "../design/tokens";
import { cash } from "../ui";
import { useAds } from "./contracts";
import { track } from "./analytics";
import { adRules, type AdKind } from "./rewards";
import { adGate, adRemaining } from "./ads/gate";
import { useAdsStatus } from "./ads/status";
import { adText } from "./ads/strings";

const tzNow = (at: number) => -new Date(at).getTimezoneOffset();

export function AdRewardButton({ kind, testID, style }: { kind: AdKind; testID?: string; style?: StyleProp<ViewStyle> }) {
  const { g, now: at } = useAtolye();
  const ads = useAds();
  const status = useAdsStatus();
  const rule = adRules[kind];
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const alive = useRef(true);
  const noteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (noteTimer.current) clearTimeout(noteTimer.current);
    };
  }, []);

  const left = adRemaining(g, kind, at, tzNow(at));
  const gate = adGate(g, kind, at, tzNow(at));
  // Hız sınırı geçicidir: kilit değil, dokununca açıklanır. Diğer ret nedenleri kalıcıdır (kilit).
  const hardLock = !gate.ok && gate.reason !== "gap" ? gate.message : "";
  const off = status.phase === "off";
  const locked = off ? adText.unavailable : hardLock;
  const waiting = !off && !locked && !ads.ready;

  // Teklif görüldü: kullanılabilir ve hakkı varken düğme başına bir kez.
  const seen = useRef(false);
  useEffect(() => {
    if (!seen.current && !locked && left > 0) {
      seen.current = true;
      track("ad_offer_view", { placement: kind });
    }
  }, [kind, left, locked]);

  const say = (text: string) => {
    if (!alive.current) return;
    setNote(text);
    if (noteTimer.current) clearTimeout(noteTimer.current);
    noteTimer.current = setTimeout(() => alive.current && setNote(""), 6000);
  };

  async function run() {
    setBusy(true);
    setNote("");
    try {
      const r = await ads.show(kind);
      if (r.ok) {
        Alert.alert(adText.rewardTitle, r.amount > 0 ? "+" + cash(r.amount) + " sermaye eklendi." : rule.detail);
      } else say(r.message);
    } catch {
      say(adText.showError);
    } finally {
      if (alive.current) setBusy(false);
    }
  }

  function press() {
    if (busy) return false;
    // Hazır değilse show() net bir Türkçe ileti döner ve durmuş yüklemeyi yeniden başlatır.
    void run();
    return "dialog" as const;
  }

  return (
    <View style={[{ gap: space.sm }, style]}>
      <View style={{ gap: space.xxs }}>
        <Txt variant="bodyStrong">{rule.label}</Txt>
        <Txt variant="small" color={color.textDim}>
          {rule.detail} Günlük en fazla {rule.cap} kez.
        </Txt>
      </View>
      <GameButton
        testID={testID}
        label={busy ? adText.preparing : waiting ? adText.preparing : adText.watch}
        sub={adText.left(left, rule.cap)}
        icon="ad"
        variant="secondary"
        size="md"
        disabled={busy}
        locked={locked || undefined}
        lockIcon={off ? "info" : "lock"}
        hint={adText.disclosure}
        onPress={press}
      />
      <Txt variant="micro" color={color.faint}>
        {adText.disclosure}
      </Txt>
      {note ? (
        <Txt variant="small" color={color.accentHi} accessibilityLiveRegion="polite">
          {note}
        </Txt>
      ) : null}
    </View>
  );
}

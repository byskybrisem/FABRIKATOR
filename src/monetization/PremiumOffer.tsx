// Rahatsız etmeyen premium teklif kartı: yalnız gerçek oyun durumuna bağlı (`retention/offers`), modal değil,
// kapatılınca kalıcı olarak kapanır, gün başına en fazla bir teklif. Fiyat, indirim ve geri sayım YOKTUR;
// fiyat mağaza ekranında App Store'dan gösterilir.
import { useEffect, useRef } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useAtolye } from "../session";
import { usePrefs } from "../prefs";
import { GameButton, Note, Panel, Txt } from "../design/components";
import { color } from "../design/tokens";
import { track } from "./analytics";
import { iapProducts } from "./catalog";
import { localDay } from "./rewards";
import { deviceTz } from "./retention/model";
import { pickOffer } from "./retention/offers";
import { R } from "./retention/strings";

export function PremiumOffer() {
  const { g, now } = useAtolye();
  const { prefs, update } = usePrefs();
  const today = localDay(now, deviceTz(now));
  const id = pickOffer(g, { dismissed: prefs.offerDismissed, shownDay: prefs.offerDay, shownId: prefs.offerShown }, today);
  const tracked = useRef("");
  useEffect(() => {
    if (!id) return;
    // Bugün gösterilen teklif kaydedilir: aynı gün başka teklif çıkmaz.
    if (prefs.offerDay !== today || prefs.offerShown !== id) update({ offerDay: today, offerShown: id });
    if (tracked.current !== id) {
      tracked.current = id;
      track("offer_view", { offer: id });
    }
  }, [id, today, prefs.offerDay, prefs.offerShown, update]);
  if (!id) return null;
  const product = iapProducts[id];
  return (
    <Panel overline={R.offer.overline} title={product.name} icon="crown" kind="gold" testID={"offer-" + id}>
      <Txt variant="body" color={color.textDim}>{product.description}</Txt>
      <View style={{ gap: 8 }}>
        <GameButton testID="offer-open" label={R.offer.open} icon="store" variant="secondary" size="md" onPress={() => router.navigate("/magaza" as never)} />
        <GameButton
          testID="offer-dismiss"
          label={R.offer.dismiss}
          variant="ghost"
          size="sm"
          onPress={() => {
            update({ offerDismissed: [...new Set([...prefs.offerDismissed, id])] });
          }}
        />
      </View>
      <Note>{R.offer.note}</Note>
    </Panel>
  );
}

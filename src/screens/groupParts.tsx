// Kurumsal ikinci grup ekranlarının ortak parçaları: kapalı yapı boş durumu (kurumsal yapıya geçiş çağrısıyla),
// kasa/şirket değeri/kademe üst paneli ve rota bağlantı satırı. Mantık src/screens/empireGroup.ts'de.
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { useAtolye } from "../session";
import { Screen } from "../design/Screen";
import { Empty, GameButton, Note, Panel, Pill, Row, Txt } from "../design/components";
import { Icon, type IconName } from "../design/icons";
import { moneyShort } from "../design/format";
import { color, radius, space } from "../design/tokens";
import { ROUTES } from "../game/advisor";
import { foundState } from "./empireOps";
import { header } from "./empireGroup";
import { corpGroup as o } from "../i18n/corpGroup";

/** Kurumsal yapı kapalıyken ekranın tamamı: açıklama ve geçiş düğmesi (şart sağlanmadıysa kilit nedeniyle). */
export function Gate({ title, overline, testID }: { title: string; overline: string; testID: string }) {
  const { g, execute } = useAtolye();
  const found = foundState(g);
  return (
    <Screen title={title} overline={overline} back={ROUTES.corp} testID={testID}>
      <Empty icon="lock" title={o.gate.title} text={o.gate.text} />
      {found.block ? <Note icon="lock" tone="accent">{found.block}</Note> : null}
      <GameButton testID="btn-gate-found" size="md" icon="unlock" label={o.gate.found} sub={o.gate.foundSub} successLabel={o.gate.foundDone} locked={found.ok ? undefined : found.block || o.gate.foundDone} onPress={() => execute("corpFound")} />
      <GameButton testID="btn-gate-corp" size="md" variant="secondary" icon="office" label={o.gate.go} onPress={() => { router.navigate(ROUTES.corp as never); return "dialog"; }} />
    </Screen>
  );
}

/** Üst panel: kasa + banka, şirket değeri, kademe ve sonraki kademenin eksik şartları. */
export function HeaderPanel({ overline }: { overline: string }) {
  const { g } = useAtolye();
  const h = header(g);
  return (
    <Panel kind="hero" overline={overline} title={moneyShort(h.liquid)} icon="money" testID="grp-header" right={<Pill text={o.common.tierLabel(h.tier, h.tierName)} tone="gold" icon="level" />}>
      <Row label={o.common.cash} value={moneyShort(h.cash)} />
      <Row label={o.common.bank} value={moneyShort(h.bank)} />
      <Row label={o.common.value} value={moneyShort(h.value)} last={!h.gaps} />
      {h.gaps ? <Note icon="arrowUp" tone="accent">{o.common.nextGaps(h.gaps)}</Note> : null}
    </Panel>
  );
}

/** İlgili ekrana gitme satırı (erişilebilir düğme, en az 44 pt). */
export function LinkRow({ testID, icon, title, hint, path }: { testID: string; icon: IconName; title: string; hint?: string; path: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={title + (hint ? ", " + hint : "")} onPress={() => router.navigate(path as never)} style={({ pressed }) => [styles.link, pressed && { backgroundColor: color.surfaceHi }]}>
      <Icon name={icon} size={22} color={color.accent} accent={color.text} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt variant="bodyStrong" numberOfLines={1}>{title}</Txt>
        {hint ? <Txt variant="small" color={color.muted} numberOfLines={1}>{hint}</Txt> : null}
      </View>
      <Icon name="chevronRight" size={18} color={color.faint} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: { flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 56, padding: space.md, borderRadius: radius.md, backgroundColor: color.surface, borderWidth: 1, borderColor: color.line },
});

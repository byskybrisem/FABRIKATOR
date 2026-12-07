// Etkinlik merkezi: ikinci el pazar, fuar ve denetim turunun canlı durumu ve girişleri.
import { Pressable, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { useAtolye } from "../src/session";
import { Screen } from "../src/design/Screen";
import { GameButton, Panel, Pill, Section, Txt } from "../src/design/components";
import { Icon, type IconName } from "../src/design/icons";
import { color, radius, space } from "../src/design/tokens";
import { ROUTES } from "../src/game/advisor";
import { hubRows, type HubRow } from "../src/screens/activities";
import { activities as o } from "../src/i18n/activities";

const PATH: Record<HubRow["key"], string> = { market: ROUTES.usedMarket, fair: ROUTES.fair, audit: ROUTES.factory };
const ICON: Record<HubRow["key"], IconName> = { market: "market", fair: "trophy", audit: "maintenance" };

export default function Events() {
  const { g, now } = useAtolye();
  const rows = hubRows(g, now);
  return (
    <Screen title={o.hub.title} overline={o.hub.overline} back={ROUTES.company} testID="screen-etkinlikler">
      <Panel kind="hero" overline={o.hub.heroOverline} title={o.hub.title} icon="trophy">
        <Txt variant="small" color={color.muted}>{o.hub.advisor}</Txt>
      </Panel>
      <Section title={o.hub.title} />
      {rows.map((r) => (
        <Pressable
          key={r.key}
          testID={"hub-" + r.key}
          accessibilityRole="button"
          accessibilityLabel={r.title + ", " + r.status}
          onPress={() => router.navigate((r.key === "audit" ? ROUTES.factory + "?audit=1" : PATH[r.key]) as never)}
          style={({ pressed }) => [styles.card, pressed && { backgroundColor: color.surfaceHi }]}
        >
          <View style={styles.icon}>
            <Icon name={ICON[r.key]} size={26} color={color.accent} accent={color.text} />
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
            <View style={styles.head}>
              <Txt variant="h3" numberOfLines={1} style={{ flexShrink: 1 }}>{r.title}</Txt>
              {r.badge ? <Pill text={r.badge} tone={r.tone} /> : null}
            </View>
            <Txt variant="small" color={color.muted} numberOfLines={2}>{r.hint}</Txt>
            <Txt variant="small" color={r.tone === "good" ? color.good : r.tone === "accent" ? color.accentHi : color.textDim} testID={"hub-status-" + r.key}>{r.status}</Txt>
          </View>
          <Icon name="chevronRight" size={18} color={color.faint} />
        </Pressable>
      ))}
      <GameButton
        testID="btn-audit-hub"
        size="md"
        variant="secondary"
        icon="maintenance"
        label={o.hub.startAudit}
        locked={rows[2].tone === "accent" ? undefined : rows[2].status}
        lockIcon="info"
        onPress={() => {
          router.navigate((ROUTES.factory + "?audit=1") as never);
          return "dialog";
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 88, padding: space.md, borderRadius: radius.md, backgroundColor: color.surface, borderWidth: 1, borderColor: color.line },
  icon: { width: 48, height: 48, borderRadius: radius.md, alignItems: "center", justifyContent: "center", backgroundColor: color.surfaceHi },
  head: { flexDirection: "row", alignItems: "center", gap: space.sm },
});

// Ana menüde sade duyuru şeridi ve etkinlik/kampanya kartı. Etkin içerik yoksa hiçbir şey çizmez (sıfır maliyet).
import { StyleSheet, View } from "react-native";
import { Txt } from "../design/components";
import { Icon } from "../design/icons";
import { color, radius, space } from "../design/tokens";
import { liveops } from "../i18n/liveops";
import { intlLocale } from "../i18n/core.ts";
import { useLiveOpsRevision } from "./LiveOpsProvider";
import { bannerView, remainingText } from "./ui";

const LEVEL = { info: color.textDim, event: color.accentHi, warning: color.bad } as const;

export function LiveBanner({ now }: { now: number }) {
  useLiveOpsRevision();
  const v = bannerView(now);
  if (!v.announcements.length && !v.events.length) return null;
  return (
    <View style={styles.wrap} testID="live-banner">
      {v.announcements.map((a) => (
        <View key={a.id} style={[styles.card, { borderColor: LEVEL[a.level] }]} accessible accessibilityLabel={a.title + ". " + a.body} testID={"live-announcement-" + a.id}>
          <Icon name={a.level === "warning" ? "alert" : "info"} size={16} color={LEVEL[a.level]} />
          <View style={{ flex: 1 }}>
            <Txt variant="bodyStrong" numberOfLines={2}>{a.title}</Txt>
            <Txt variant="small" color={color.muted}>{a.body}</Txt>
          </View>
        </View>
      ))}
      {v.events.map((e) => (
        <View key={e.id} style={[styles.card, { borderColor: color.gold }]} accessible accessibilityLabel={liveops.kind[e.type] + ": " + e.title + ". " + e.body + ". " + remainingText(e.to, now)} testID={"live-event-" + e.id}>
          <Icon name="star" size={16} color={color.gold} />
          <View style={{ flex: 1 }}>
            <Txt variant="overline" color={color.gold}>{liveops.kind[e.type].toLocaleUpperCase(intlLocale())} · {remainingText(e.to, now)}</Txt>
            <Txt variant="bodyStrong" numberOfLines={2}>{e.title}</Txt>
            <Txt variant="small" color={color.muted}>{e.body}</Txt>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm, marginBottom: space.sm },
  card: {
    flexDirection: "row",
    gap: space.sm,
    alignItems: "flex-start",
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    backgroundColor: "rgba(14,22,36,0.92)",
  },
});

// Mağaza vitrini: planlanan ürün modeli premium görsel dille gösterilir. Ödeme sistemi
// açılmadığı için fiyat, satın alma, ödül ve ödeme taklidi YOKTUR; kartlar "Yakında" durumundadır.
import { StyleSheet, View } from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import { Screen } from "../src/design/Screen";
import { Note, Panel, Pill, Txt } from "../src/design/components";
import { Icon, type IconName } from "../src/design/icons";
import { color, radius, space } from "../src/design/tokens";
import { t } from "../src/i18n";

type Item = { key: string; icon: IconName; title: string; body: string; glow: string };
const S = t.store;
const ITEMS: Item[] = [
  { key: "gold", icon: "gold", title: S.premium, body: S.premiumBody, glow: color.gold },
  { key: "starter", icon: "gift", title: S.starter, body: S.starterBody, glow: color.accent },
  { key: "special", icon: "star", title: S.special, body: S.specialBody, glow: color.orange },
  { key: "boosts", icon: "boost", title: S.boosts, body: S.boostsBody, glow: color.tech },
  { key: "cosmetics", icon: "palette", title: S.cosmetics, body: S.cosmeticsBody, glow: color.good },
  { key: "rewarded", icon: "ad", title: S.rewarded, body: S.rewardedBody, glow: color.textDim },
];

function Art({ icon, glow, size = 64 }: { icon: IconName; glow: string; size?: number }) {
  const id = "glow-" + icon;
  return (
    <View style={[styles.art, { width: size, height: size }]}>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="45%" r="60%">
            <Stop offset="0" stopColor={glow} stopOpacity="0.45" />
            <Stop offset="1" stopColor={glow} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
      <Icon name={icon} size={size * 0.56} color={glow} accent={color.text} />
    </View>
  );
}

const COMPARE: [string, string, string][] = [
  ["Bütün oyun içeriği", "Açık", "Açık"],
  ["Zorunlu reklam", "Yok", "Yok"],
  ["Ödüllü reklam", "İsteğe bağlı", "İsteğe bağlı"],
  ["Günlük VIP avantajı", "—", "Planlanıyor"],
  ["Özel kozmetikler", "—", "Planlanıyor"],
];

export default function Store() {
  return (
    <Screen title={S.title} overline="Premium" testID="screen-store">
      <Panel kind="gold" overline="Durum" title={S.banner} icon="info" testID="store-banner">
        <Txt variant="small" color={color.textDim}>{S.bannerBody}</Txt>
      </Panel>

      <View style={styles.vip}>
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} preserveAspectRatio="none">
          <Defs>
            <RadialGradient id="vip-bg" cx="85%" cy="0%" r="95%">
              <Stop offset="0" stopColor={color.gold} stopOpacity="0.35" />
              <Stop offset="1" stopColor={color.bg} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#vip-bg)" />
        </Svg>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
          <Art icon="crown" glow={color.gold} size={76} />
          <View style={{ flex: 1, gap: 4 }}>
            <Pill text={t.common.soon} tone="gold" icon="time" />
            <Txt variant="h1" color={color.gold}>{S.vip}</Txt>
            <Txt variant="small" color={color.textDim}>{S.vipBody}</Txt>
          </View>
        </View>
        <View style={styles.table} accessible accessibilityLabel={S.compare}>
          <View style={[styles.tr, styles.th]}>
            <Txt variant="micro" color={color.muted} style={{ flex: 1.6 }}>{S.compare.toLocaleUpperCase("tr-TR")}</Txt>
            <Txt variant="micro" color={color.textDim} style={styles.td}>{S.free.toLocaleUpperCase("tr-TR")}</Txt>
            <Txt variant="micro" color={color.gold} style={styles.td}>{S.vipShort}</Txt>
          </View>
          {COMPARE.map(([k, a, b], i) => (
            <View key={k} style={[styles.tr, i === COMPARE.length - 1 && { borderBottomWidth: 0 }]}>
              <Txt variant="small" color={color.textDim} style={{ flex: 1.6 }}>{k}</Txt>
              <Txt variant="small" color={color.text} style={styles.td}>{a}</Txt>
              <Txt variant="small" color={b === "Planlanıyor" ? color.gold : color.text} style={styles.td}>{b}</Txt>
            </View>
          ))}
        </View>
        <View style={{ flexDirection: "row", gap: space.sm }}>
          <View style={styles.plan}>
            <Txt variant="label" color={color.text}>Aylık VIP</Txt>
            <Txt variant="small" color={color.muted}>{S.notAvailable}</Txt>
          </View>
          <View style={styles.plan}>
            <Txt variant="label" color={color.text}>Yıllık VIP</Txt>
            <Txt variant="small" color={color.muted}>{S.notAvailable}</Txt>
          </View>
          <View style={styles.plan}>
            <Txt variant="label" color={color.text}>{S.lifetime}</Txt>
            <Txt variant="small" color={color.muted}>{S.notAvailable}</Txt>
          </View>
        </View>
      </View>

      <View style={styles.grid}>
        {ITEMS.map((it) => (
          <View key={it.key} style={styles.card} accessible accessibilityLabel={it.title + ", " + t.common.soon + ". " + it.body}>
            <Art icon={it.icon} glow={it.glow} />
            <Txt variant="h3" numberOfLines={2}>{it.title}</Txt>
            <Txt variant="small" color={color.muted} numberOfLines={3}>{it.body}</Txt>
            <View style={styles.soon}>
              <Icon name="lock" size={14} color={color.muted} />
              <Txt variant="label" color={color.muted}>{t.common.soon}</Txt>
            </View>
          </View>
        ))}
      </View>
      <Note>{S.model}</Note>
    </Screen>
  );
}

const styles = StyleSheet.create({
  art: {
    borderRadius: radius.md,
    backgroundColor: color.inset,
    borderWidth: 1,
    borderColor: color.line,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  vip: {
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: "rgba(244,206,91,0.55)",
    backgroundColor: color.surface,
    overflow: "hidden",
  },
  table: { borderRadius: radius.sm, borderWidth: 1, borderColor: color.line, backgroundColor: "rgba(7,11,18,0.5)" },
  tr: { flexDirection: "row", alignItems: "center", paddingVertical: 8, paddingHorizontal: space.md, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: color.line },
  th: { backgroundColor: "rgba(255,255,255,0.03)" },
  td: { flex: 1, textAlign: "center" },
  plan: {
    flex: 1,
    alignItems: "center",
    gap: 2,
    paddingVertical: space.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: color.lineHi,
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  card: {
    flexBasis: "48%",
    flexGrow: 1,
    gap: 6,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
  },
  soon: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: "auto",
    paddingTop: space.sm,
  },
});

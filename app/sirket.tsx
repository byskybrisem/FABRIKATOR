// Şirket: yönetim merkezlerine tek dokunuşla erişim ve finansal özet.
import { Image, Pressable, StyleSheet, View, type ImageSourcePropType } from "react-native";
import { router } from "expo-router";
import { useAtolye } from "../src/session";
import { Screen } from "../src/design/Screen";
import { BANNERS, BUILDINGS, FINANCE } from "../src/design/art";
import { Panel, Pill, Section, Txt } from "../src/design/components";
import { Icon, type IconName } from "../src/design/icons";
import { moneyShort } from "../src/design/format";
import { color, radius, space } from "../src/design/tokens";
import { ROUTES } from "../src/game/advisor";
import { useFeedback } from "../src/feedback/FeedbackProvider";
import { assets, credit, debt, profit } from "../src/workshop";
import { t } from "../src/i18n";
import { corpOps as o } from "../src/i18n/corpOps";
import { tierLadder } from "../src/screens/empireOps";
import { sectorIds } from "../src/industry";
import { hubRows } from "../src/screens/activities";
import { activities as ac } from "../src/i18n/activities";
import { intlLocale } from "../src/i18n/core.ts";
import { screensB as sb } from "../src/i18n/screensB";
import { lifestyle as lx } from "../src/i18n/lifestyle";
import { prestige } from "../src/lifestyle";
import { LuxuryArt } from "../src/design/LuxuryArt";

type Hub = { key: string; icon: IconName; art?: ImageSourcePropType; title: string; hint: string; path: string; badge?: string; tone?: "bad" | "accent" };

export default function Company() {
  const { g, now } = useAtolye();
  const { critical } = useFeedback();
  const net = profit(g);
  const orderAlert = critical.some((n) => n.route === ROUTES.orders);
  const bankAlert = critical.some((n) => n.route === ROUTES.bank);
  const hubs: Hub[] = [
    { key: "siparisler", art: BANNERS.office, icon: "orders", title: sb.sirket.hub.orders, hint: (g.offers.length ? sb.sirket.hub.ordersHintNew(g.offers.length) : "") + sb.sirket.hub.ordersHint(g.orders.length), path: ROUTES.orders, badge: orderAlert ? "!" : g.offers.length ? String(g.offers.length) : undefined, tone: orderAlert ? "bad" : "accent" },
    { key: "piyasa", art: FINANCE.crate, icon: "market", title: sb.sirket.hub.sales, hint: sb.sirket.hub.salesHint, path: ROUTES.market },
    { key: "depo", art: BANNERS.supply, icon: "warehouse", title: sb.sirket.hub.supply, hint: sb.sirket.hub.supplyHint(g.materials.board.qty, g.materials.kit.qty), path: ROUTES.supply },
    { key: "fabrikam", art: BUILDINGS.furniture, icon: "worker", title: sb.sirket.hub.staff, hint: sb.sirket.hub.staffHint(g.staff, g.level), path: ROUTES.staff },
    { key: "sanayi", art: BUILDINGS.metal, icon: "factory", title: sb.sirket.hub.industry, hint: sb.sirket.hub.industryHint(Object.keys(g.plants).length, sectorIds.length), path: "/sanayi" },
    { key: "borsa", art: BANNERS.exchange, icon: "exchange", title: sb.sirket.hub.exchange, hint: sb.sirket.hub.exchangeHint, path: "/borsa" },
    { key: "finans", art: FINANCE.gold, icon: "finance", title: sb.sirket.hub.finance, hint: sb.sirket.hub.financeHint, path: ROUTES.finance },
    { key: "banka", art: FINANCE.vault, icon: "bank", title: sb.sirket.hub.bank, hint: sb.sirket.hub.bankHint(credit(g).score, moneyShort(debt(g))), path: ROUTES.bank, badge: bankAlert ? "!" : undefined, tone: "bad" },
    { key: "ayarlar", icon: "settings", title: t.settings.title, hint: sb.sirket.hub.settingsHint, path: ROUTES.settings },
  ];
  const ladder = tierLadder(g);
  const tierName = ladder.rows.find((r) => r.state === "current")?.name ?? "";
  const corpHubs: { key: string; icon: IconName; title: string; hint: string; path: string }[] = [
    { key: "facilities", icon: "factory", title: o.hub.facilities, hint: o.hub.facilitiesHint, path: ROUTES.facilities },
    { key: "land", icon: "sector", title: o.hub.land, hint: o.hub.landHint, path: ROUTES.land },
    { key: "logistics", icon: "truck", title: o.hub.logistics, hint: o.hub.logisticsHint, path: ROUTES.logistics },
    { key: "energy", icon: "energy", title: o.hub.energy, hint: o.hub.energyHint, path: ROUTES.energy },
    { key: "economy", icon: "finance", title: o.hub.economy, hint: o.hub.economyHint, path: ROUTES.economy },
  ];
  return (
    <Screen title={t.company.title} overline={t.company.hubHint} testID="screen-company">
      <Panel kind="hero" overline={sb.sirket.value.overline} title={moneyShort(assets(g) - debt(g))} icon="office">
        <View style={styles.kpis}>
          <Kpi label={sb.sirket.value.netProfit} value={moneyShort(net, { sign: true })} tone={net > 0 ? color.good : net < 0 ? color.bad : color.text} />
          <Kpi label={sb.sirket.value.cashBank} value={moneyShort(g.cash + g.bank)} />
          <Kpi label={sb.sirket.value.debt} value={moneyShort(debt(g))} tone={debt(g) ? color.bad : color.text} />
        </View>
      </Panel>
      <View style={styles.grid}>
        {hubs.map((h) => (
          <Pressable
            key={h.key}
            testID={"company-" + h.key}
            accessibilityRole="button"
            accessibilityLabel={h.title + ", " + h.hint}
            onPress={() => router.navigate(h.path as never)}
            style={({ pressed }) => [styles.hub, pressed && { backgroundColor: color.surfaceHi, transform: [{ scale: 0.97 }] }]}
          >
            <View style={styles.hubIcon}>
              {h.art ? (
                <Image source={h.art} style={styles.hubArt} resizeMode={String(h.key).match(/^(siparisler|depo|borsa)$/) ? "cover" : "contain"} accessibilityIgnoresInvertColors />
              ) : (
                <Icon name={h.icon} size={26} color={color.accent} accent={color.text} />
              )}
            </View>
            <Txt variant="h3" numberOfLines={1}>{h.title}</Txt>
            <Txt variant="small" color={color.muted} numberOfLines={2}>{h.hint}</Txt>
            {h.badge ? (
              <View style={[styles.badge, { backgroundColor: h.tone === "bad" ? color.bad : color.accent }]}>
                <Txt variant="micro" color={color.onAccent}>{h.badge}</Txt>
              </View>
            ) : null}
          </Pressable>
        ))}
      </View>
      <Section title={o.hub.title} hint={o.hub.hint} />
      <Pressable
        testID="company-kurumsal"
        accessibilityRole="button"
        accessibilityLabel={o.hub.corp + ", " + (g.corp.on ? o.hub.tierLine(ladder.tier, tierName) : o.hub.offLine)}
        onPress={() => router.navigate(ROUTES.corp as never)}
        style={({ pressed }) => [styles.corpCard, pressed && { backgroundColor: color.surfaceHi }]}
      >
        <View style={styles.hubIcon}>
          <Icon name="crown" size={26} color={color.accent} accent={color.text} />
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Txt variant="h3" numberOfLines={1}>{o.hub.corp}</Txt>
          <Txt variant="small" color={color.muted} numberOfLines={2}>
            {g.corp.on ? o.hub.tierLine(ladder.tier, tierName) + (ladder.next ? " · " + o.hub.nextLine(ladder.next.name, Math.round(ladder.next.ratio * 100)) : "") : o.hub.offLine}
          </Txt>
        </View>
        <Pill text={String(ladder.tier)} tone="gold" icon="level" />
      </Pressable>
      <Pressable
        testID="company-etkinlikler"
        accessibilityRole="button"
        accessibilityLabel={ac.hub.linkTitle + ", " + ac.hub.linkHint}
        onPress={() => router.navigate(ROUTES.events as never)}
        style={({ pressed }) => [styles.corpCard, pressed && { backgroundColor: color.surfaceHi }]}
      >
        <View style={styles.hubIcon}>
          <Icon name="trophy" size={26} color={color.accent} accent={color.text} />
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Txt variant="h3" numberOfLines={1}>{ac.hub.linkTitle}</Txt>
          <Txt variant="small" color={color.muted} numberOfLines={2}>{ac.hub.linkHint}</Txt>
        </View>
        {hubRows(g, now).some((r) => r.badge) ? <Pill text="!" tone="accent" /> : null}
      </Pressable>
      <Pressable
        testID="company-luks"
        accessibilityRole="button"
        accessibilityLabel={lx.title + ", " + lx.linkHint}
        onPress={() => router.navigate(ROUTES.luxury as never)}
        style={({ pressed }) => [styles.corpCard, pressed && { backgroundColor: color.surfaceHi }]}
      >
        <View style={styles.hubIcon}>
          <View style={{ width: 87, height: 58 }}>
            <LuxuryArt id="car4" prefix="hub_car4" />
          </View>
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Txt variant="h3" numberOfLines={1}>{lx.title}</Txt>
          <Txt variant="small" color={color.muted} numberOfLines={2}>
            {g.lux && prestige(g.lux).points ? lx.linkLevel(lx.levels[String(prestige(g.lux).level) as keyof typeof lx.levels], prestige(g.lux).points) : lx.linkHint}
          </Txt>
        </View>
        <Pill text={String(prestige(g.lux).level)} tone="gold" icon="crown" />
      </Pressable>
      {g.corp.on ? (
        <View style={styles.grid}>
          {corpHubs.map((h) => (
            <Pressable
              key={h.key}
              testID={"company-" + h.key}
              accessibilityRole="button"
              accessibilityLabel={h.title + ", " + h.hint}
              onPress={() => router.navigate(h.path as never)}
              style={({ pressed }) => [styles.hub, { minHeight: 120 }, pressed && { backgroundColor: color.surfaceHi, transform: [{ scale: 0.97 }] }]}
            >
              <View style={styles.hubIcon}>
                <Icon name={h.icon} size={26} color={color.accent} accent={color.text} />
              </View>
              <Txt variant="h3" numberOfLines={1}>{h.title}</Txt>
              <Txt variant="small" color={color.muted} numberOfLines={2}>{h.hint}</Txt>
            </Pressable>
          ))}
        </View>
      ) : null}
    </Screen>
  );
}

function Kpi({ label, value, tone = color.text }: { label: string; value: string; tone?: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }} accessible accessibilityLabel={label + ": " + value}>
      <Txt variant="micro" color={color.muted}>{label.toLocaleUpperCase(intlLocale())}</Txt>
      <Txt variant="h3" color={tone} numberOfLines={1} adjustsFontSizeToFit style={{ fontVariant: ["tabular-nums"] }}>{value}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  kpis: { flexDirection: "row", gap: space.md },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  hub: {
    flexBasis: "48%",
    flexGrow: 1,
    gap: 4,
    padding: space.md,
    minHeight: 148,
    borderRadius: radius.md,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
  },
  corpCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    padding: space.md,
    minHeight: 76,
    borderRadius: radius.md,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
  },
  hubArt: { width: 58, height: 58 },
  hubIcon: {
    width: 58,
    height: 58,
    overflow: "hidden",
    borderRadius: radius.sm,
    backgroundColor: color.inset,
    borderWidth: 1,
    borderColor: color.line,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  badge: {
    position: "absolute",
    top: space.sm,
    right: space.sm,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
});

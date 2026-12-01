// Şirket: yönetim merkezlerine tek dokunuşla erişim ve finansal özet.
import { Pressable, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { useAtolye } from "../src/session";
import { Screen } from "../src/design/Screen";
import { Panel, Txt } from "../src/design/components";
import { Icon, type IconName } from "../src/design/icons";
import { moneyShort } from "../src/design/format";
import { color, radius, space } from "../src/design/tokens";
import { ROUTES } from "../src/game/advisor";
import { useFeedback } from "../src/feedback/FeedbackProvider";
import { assets, credit, debt, profit } from "../src/workshop";
import { t } from "../src/i18n";
import { sectorIds } from "../src/industry";

type Hub = { key: string; icon: IconName; title: string; hint: string; path: string; badge?: string; tone?: "bad" | "accent" };

export default function Company() {
  const { g } = useAtolye();
  const { critical } = useFeedback();
  const net = profit(g);
  const orderAlert = critical.some((n) => n.route === ROUTES.orders);
  const bankAlert = critical.some((n) => n.route === ROUTES.bank);
  const hubs: Hub[] = [
    { key: "siparisler", icon: "orders", title: "Siparişler", hint: (g.offers.length ? g.offers.length + " yeni teklif · " : "") + g.orders.length + " açık sipariş", path: ROUTES.orders, badge: orderAlert ? "!" : g.offers.length ? String(g.offers.length) : undefined, tone: orderAlert ? "bad" : "accent" },
    { key: "piyasa", icon: "market", title: "Satış", hint: "Toptancı fiyatı ve talep", path: ROUTES.market },
    { key: "depo", icon: "warehouse", title: "Tedarik ve depo", hint: g.materials.board.qty + " tahta · " + g.materials.kit.qty + " set", path: ROUTES.supply },
    { key: "fabrikam", icon: "worker", title: "Personel ve makine", hint: g.staff + " çalışan · makine seviye " + g.level, path: ROUTES.staff },
    { key: "sanayi", icon: "factory", title: "Sanayi bölgesi", hint: Object.keys(g.plants).length + " / " + sectorIds.length + " fabrika", path: "/sanayi" },
    { key: "borsa", icon: "exchange", title: "Borsa", hint: "Sanal paylar ve portföy", path: "/borsa" },
    { key: "finans", icon: "finance", title: "Finans", hint: "Kâr, zarar, hareketler", path: ROUTES.finance },
    { key: "banka", icon: "bank", title: "Banka ve kredi", hint: "Not " + credit(g).score + " · borç " + moneyShort(debt(g)), path: ROUTES.bank, badge: bankAlert ? "!" : undefined, tone: "bad" },
    { key: "ayarlar", icon: "settings", title: t.settings.title, hint: "Ses, titreşim, grafik, profil", path: ROUTES.settings },
  ];
  return (
    <Screen title={t.company.title} overline={t.company.hubHint} testID="screen-company">
      <Panel kind="hero" overline="Şirket değeri" title={moneyShort(assets(g) - debt(g))} icon="office">
        <View style={styles.kpis}>
          <Kpi label="Net kâr" value={moneyShort(net, { sign: true })} tone={net > 0 ? color.good : net < 0 ? color.bad : color.text} />
          <Kpi label="Kasa + banka" value={moneyShort(g.cash + g.bank)} />
          <Kpi label="Borç" value={moneyShort(debt(g))} tone={debt(g) ? color.bad : color.text} />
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
              <Icon name={h.icon} size={26} color={color.accent} accent={color.text} />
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
    </Screen>
  );
}

function Kpi({ label, value, tone = color.text }: { label: string; value: string; tone?: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }} accessible accessibilityLabel={label + ": " + value}>
      <Txt variant="micro" color={color.muted}>{label.toLocaleUpperCase("tr-TR")}</Txt>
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
    minHeight: 132,
    borderRadius: radius.md,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
  },
  hubIcon: {
    width: 46,
    height: 46,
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

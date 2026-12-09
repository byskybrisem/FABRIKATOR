// Üretim: hangi ürün, nerede, neyle, ne kadar sürede ve ne kâr bırakır? Kilitli ürünlere
// dokununca neden kilitli olduğu ve nasıl açılacağı gösterilir.
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { useAtolye } from "../src/session";
import { Screen } from "../src/design/Screen";
import { GameButton, Meter, Note, Panel, Pill, ProductArt, Stat, StatGrid, Txt } from "../src/design/components";
import { Icon } from "../src/design/icons";
import { clock, duration, moneyShort } from "../src/design/format";
import { color, radius, space } from "../src/design/tokens";
import { plan, recommend, ROUTES } from "../src/game/advisor";
import { progress, snapshot } from "../src/game/factoryState";
import { catalog, products, type ProductId } from "../src/workshop";
import { producibleIds } from "../src/production/catalog";
import { activeJob, netOf } from "../src/production/engine";
import { t } from "../src/i18n";
import { LockSheet, Need, STATUS_TONE } from "../src/screens/production";
import { intlLocale } from "../src/i18n/core.ts";
import { screensB as sb } from "../src/i18n/screensB";

export default function Production() {
  const { g, now } = useAtolye();
  const [why, setWhy] = useState<ProductId | null>(null);
  const rec = recommend(g, now);
  const snap = snapshot(g);
  const lines = netOf(g).lines;
  const running = lines.filter((l) => activeJob(l, now)).length;
  const queued = lines.reduce((sum, l) => sum + l.jobs.length, 0);
  return (
    <Screen title={t.tabs.production} overline={t.advisor.facility} testID="screen-production">
      <Panel testID="network-panel" overline={t.net.hub.overline} title={t.net.hub.title} icon="factory">
        <StatGrid>
          <Stat label={t.net.hub.activeLines} value={running + "/" + lines.length} />
          <Stat label={t.net.hub.queue} value={String(queued)} />
        </StatGrid>
        <GameButton testID="open-catalog" size="md" label={t.net.hub.catalog(producibleIds.length)} icon="production" onPress={() => router.navigate("/katalog" as never)} />
        <View style={{ flexDirection: "row", gap: space.sm }}>
          <GameButton testID="open-lines" variant="secondary" size="sm" label={t.net.hub.lines} icon="machine" style={{ flex: 1 }} onPress={() => router.navigate("/hatlar" as never)} />
          <GameButton testID="open-network-supply" variant="secondary" size="sm" label={t.net.hub.supply} icon="truck" style={{ flex: 1 }} onPress={() => router.navigate("/tedarik" as never)} />
        </View>
      </Panel>
      {g.job ? (
        <Panel kind="accent" overline={sb.uretim.onLine} title={g.job + " " + catalog[g.jobProduct || "chair"].short} right={<Txt variant="h3" color={color.accent} style={{ fontVariant: ["tabular-nums"] }}>{clock(g.ready - now)}</Txt>}>
          <Meter value={progress(snap, now)} tone="good" active label={sb.uretim.progress} />
        </Panel>
      ) : null}
      {products.map((id) => {
        const r = catalog[id];
        const p = plan(g, id, now);
        const locked = p.status === "locked";
        const isRec = rec?.id === id;
        const blocker = p.blockers[0];
        return (
          <Pressable
            key={id}
            testID={"product-" + id}
            accessibilityRole="button"
            accessibilityLabel={r.name + ", " + t.status[p.status] + (locked ? ", " + blocker?.text : sb.uretim.a11yProfit(moneyShort(p.one.profit)))}
            onPress={() => (locked ? setWhy(id) : router.navigate(ROUTES.product(id) as never))}
            style={({ pressed }) => [styles.card, isRec && !locked && styles.cardRec, pressed && { transform: [{ scale: 0.985 }], backgroundColor: color.surfaceHi }]}
          >
            <View style={styles.head}>
              <ProductArt id={id} size={92} locked={locked} />
              <View style={{ flex: 1, gap: 4 }}>
                <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
                  {locked || p.status === "ready" || !isRec ? (
                    <Pill text={t.status[p.status]} tone={STATUS_TONE[p.status]} icon={locked ? "lock" : p.status === "ready" ? "check" : "alert"} />
                  ) : null}
                  {isRec && !locked ? <Pill text={sb.uretim.recommended} tone="gold" icon="star" /> : null}
                  {p.need > 0 ? <Pill text={sb.uretim.orderN(p.need)} tone="tech" icon="orders" /> : null}
                </View>
                <Txt variant="h2" numberOfLines={1}>{r.name}</Txt>
                <Txt variant="small" color={color.muted} numberOfLines={1}>{r.group} · {r.batch} adetlik parti</Txt>
              </View>
              <Icon name="chevronRight" size={18} color={color.muted} />
            </View>
            {locked ? (
              <View style={styles.lockRow}>
                <Icon name="lock" size={16} color={color.accent} />
                <Txt variant="small" color={color.accentHi} style={{ flex: 1 }}>{blocker?.text}</Txt>
                <Txt variant="label" color={color.accent}>{sb.uretim.why}</Txt>
              </View>
            ) : (
              <>
                <View style={styles.needs}>
                  <Need id="board" have={g.materials.board.qty} need={r.boards} />
                  <Need id="kit" have={g.materials.kit.qty} need={r.kits} />
                </View>
                <View style={styles.metrics}>
                  <Metric label={sb.uretim.cost} value={moneyShort(p.one.cost)} />
                  <Metric label={sb.uretim.netRevenue} value={moneyShort(p.one.revenue)} />
                  <Metric label={sb.uretim.profit} value={moneyShort(p.one.profit, { sign: true })} tone={p.one.profit >= 0 ? color.good : color.bad} />
                  <Metric label={sb.uretim.time} value={duration(p.one.time)} />
                </View>
                {blocker ? (
                  <Note icon="alert" tone={STATUS_TONE[blocker.status]}>{blocker.text}</Note>
                ) : (
                  <Note icon="info">{sb.uretim.capacity(p.capacity, p.maxLots)}</Note>
                )}
              </>
            )}
          </Pressable>
        );
      })}
      <Txt variant="small" color={color.faint}>
        {sb.uretim.footnote}
      </Txt>
      <LockSheet id={why} onClose={() => setWhy(null)} />
    </Screen>
  );
}

function Metric({ label, value, tone = color.text }: { label: string; value: string; tone?: string }) {
  return (
    <View style={styles.metric} accessible accessibilityLabel={label + ": " + value}>
      <Txt variant="micro" color={color.muted}>{label.toLocaleUpperCase(intlLocale())}</Txt>
      <Txt variant="bodyStrong" color={tone} numberOfLines={1} adjustsFontSizeToFit style={{ fontVariant: ["tabular-nums"] }}>{value}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space.md,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
  },
  cardRec: { borderColor: "rgba(244,206,91,0.55)" },
  head: { flexDirection: "row", gap: space.md, alignItems: "center" },
  lockRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    padding: space.sm,
    borderRadius: radius.sm,
    backgroundColor: "rgba(242,162,58,0.08)",
    borderWidth: 1,
    borderColor: "rgba(242,162,58,0.3)",
  },
  needs: { flexDirection: "row", gap: space.sm },
  need: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 6,
    borderRadius: radius.sm,
    backgroundColor: color.inset,
    borderWidth: 1,
    borderColor: color.line,
    flexWrap: "wrap",
  },
  metrics: {
    flexDirection: "row",
    borderRadius: radius.sm,
    backgroundColor: color.inset,
    borderWidth: 1,
    borderColor: color.line,
  },
  metric: { flex: 1, paddingVertical: 8, paddingHorizontal: 8, gap: 2, borderRightWidth: StyleSheet.hairlineWidth, borderColor: color.line },
  req: { gap: 6, padding: space.md, borderRadius: radius.sm, backgroundColor: color.surface, borderWidth: 1, borderColor: color.line },
});

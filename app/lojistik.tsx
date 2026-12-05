// Kurumsal lojistik: filo al/sat, kendi filo ve üçüncü taraf maliyet karşılaştırması, teslim güvenilirliği,
// yanaşma sınırı ve dağıtım merkezleri. Mantık src/screens/empireOps.ts'de.
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { useAtolye } from "../src/session";
import { Screen } from "../src/design/Screen";
import { Chip, Empty, GameButton, Meter, Note, Panel, Pill, Row, Section, Txt } from "../src/design/components";
import { ProgressRing, StackedBar, chartColor } from "../src/design/charts";
import { count, money, moneyShort } from "../src/design/format";
import { color, space } from "../src/design/tokens";
import { ROUTES } from "../src/game/advisor";
import { bpsPct, logisticsView, vehicleRows, type VehicleRow } from "../src/screens/empireOps";
import { corpOps as o } from "../src/i18n/corpOps";

const QTY = [1, 5, 10];

export default function Logistics() {
  const { g, now } = useAtolye();
  const [qty, setQty] = useState(1);
  if (!g.corp.on) {
    return (
      <Screen title={o.logi.title} overline={o.logi.overline} back={ROUTES.corp} testID="screen-logistics">
        <Empty icon="lock" title={o.gate.title} text={o.gate.text} />
        <GameButton testID="btn-gate-corp" size="md" label={o.gate.go} icon="office" onPress={() => { router.navigate(ROUTES.corp as never); return "dialog"; }} />
      </Screen>
    );
  }
  const v = logisticsView(g, now);
  const r = v.report;
  const rows = vehicleRows(g, now, qty);
  const winning = r.saving > 0;
  return (
    <Screen title={o.logi.title} overline={o.logi.overline} back={ROUTES.corp} testID="screen-logistics">
      <Panel kind="hero" overline={o.logi.reportTitle} title={moneyShort(r.current) + o.common.perPeriod} icon="truck" testID="logi-report">
        <Txt variant="small" color={color.muted}>{o.logi.reportHint}</Txt>
        <StackedBar
          testID="logi-split"
          label={o.logi.own + " " + count(r.own) + " m³, " + o.logi.third + " " + count(r.third) + " m³"}
          segments={[
            { id: "own", label: o.logi.own, value: r.own, color: chartColor.own, valueText: o.common.m3(count(r.own)) },
            { id: "third", label: o.logi.third, value: r.third, color: chartColor.third, valueText: o.common.m3(count(r.third)) },
          ]}
        />
        <Row label={o.logi.volume} value={o.common.m3(count(r.volume))} />
        <Row label={o.logi.fleetCap} value={o.common.m3(count(r.fleet))} />
        <Row label={o.logi.current} value={moneyShort(r.current)} />
        <Row label={o.logi.allThird} value={moneyShort(r.allThird)} />
        <Row label={o.logi.saving} value={moneyShort(r.saving, { sign: true })} tone={winning ? "good" : r.saving < 0 ? "bad" : "neutral"} last />
        {v.fleetCount > 0 && r.volume > 0 ? (
          <Note icon={winning ? "check" : "alert"} tone={winning ? "good" : "accent"}>{winning ? o.logi.savingPct(String(v.savingPct)) : o.logi.losing}</Note>
        ) : null}
      </Panel>

      <View style={styles.rings}>
        <ProgressRing testID="logi-rel" value={r.rel / 10_000} center={bpsPct(r.rel)} caption={o.logi.reliability} label={o.logi.reliability + " " + bpsPct(r.rel)} tint={chartColor.good} />
        <ProgressRing testID="logi-fill" value={r.fill / 10_000} center={bpsPct(r.fill, 0)} caption={o.logi.fill} label={o.logi.fill + " " + bpsPct(r.fill, 0)} tint={color.tech} />
        <ProgressRing testID="logi-docks" value={v.docks > 0 ? v.fleetCount / v.docks : 0} center={v.fleetCount + "/" + v.docks} caption={o.logi.docks} label={o.logi.docks + " " + o.logi.docksVal(v.fleetCount, v.docks)} tint={color.accent} />
      </View>
      <Note icon="info">{o.logi.docksHint}</Note>

      <Panel kind="inset" title={o.logi.perM3Title} testID="logi-perm3">
        <Row label={o.logi.perM3Own} value={rows.length ? money(Math.min(...rows.map((x) => x.perM3Own))) + " – " + money(Math.max(...rows.map((x) => x.perM3Own))) : "—"} tone="good" />
        <Row label={o.logi.perM3Third} value={money(v.perM3Third)} last />
        <Meter value={v.perM3Third > 0 && rows.length ? Math.min(...rows.map((x) => x.perM3Own)) / v.perM3Third : 0} tone="good" ticks={0} height={6} label={o.logi.perM3Own} />
      </Panel>

      <Section title={o.logi.vehiclesTitle} hint={o.logi.vehiclesHint} />
      <View style={styles.chips} testID="logi-qty">
        {QTY.map((q) => (
          <View key={q} testID={"qty-" + q}>
            <Chip label={"×" + q} active={qty === q} onPress={() => setQty(q)} />
          </View>
        ))}
      </View>
      {rows.map((x) => <VehicleCard key={x.id} x={x} qty={qty} />)}

      <Section title={o.logi.hubsTitle} />
      {v.hubs.length ? (
        <Panel kind="inset" testID="logi-hubs" right={<Pill text={o.logi.hubTotal(v.hubs.length, v.hubLevels)} tone="tech" />}>
          {v.hubs.map((h, i) => <Row key={h.id} label={o.logi.hubLine(h.region, h.lv)} value={h.lv > 0 ? "" : o.land.buildingNow} icon="warehouse" last={i === v.hubs.length - 1} />)}
          <Note icon="info">{o.logi.hubEffect}</Note>
        </Panel>
      ) : (
        <Empty icon="warehouse" title={o.logi.hubsEmpty} text={o.logi.hubsEmptyText} />
      )}
      <GameButton testID="btn-logi-land" size="md" variant="secondary" icon="sector" label={o.logi.toLand} onPress={() => { router.navigate(ROUTES.land as never); return "dialog"; }} />
      <Panel kind="inset" title={o.logi.logisticsLevels} right={<Pill text={String(v.logiLevels)} tone="neutral" />}>
        <Txt variant="small" color={color.muted}>{o.logi.logisticsLevelsHint}</Txt>
        <GameButton testID="btn-logi-facilities" size="sm" variant="ghost" label={o.logi.toFacilities} onPress={() => { router.navigate(ROUTES.facilities as never); return "dialog"; }} />
      </Panel>
    </Screen>
  );
}

function VehicleCard({ x, qty }: { x: VehicleRow; qty: number }) {
  const { execute } = useAtolye();
  return (
    <Panel testID={"vehicle-" + x.id} title={x.name} overline={o.fac.tierNeed(x.tier)} right={<Pill text={o.logi.owned + " " + x.owned} tone={x.owned ? "good" : "neutral"} />}>
      <Row label={o.logi.price} value={money(x.price)} />
      <Row label={o.logi.capacity} value={o.logi.capVal(count(x.cap))} />
      <Row label={o.logi.fixed} value={moneyShort(x.fixed) + o.common.perPeriod} />
      <Row label={o.logi.fuel} value={o.logi.fuelVal(money(x.fuel))} />
      <Row label={o.logi.perM3Own} value={money(x.perM3Own)} tone="good" />
      <Row label={o.logi.resale} value={o.logi.resaleVal(x.resale)} last />
      <View style={styles.btnRow}>
        <GameButton testID={"btn-fleet-buy-" + x.id} size="md" icon="plus" label={o.logi.buy + (qty > 1 ? " ×" + qty : "")} sub={moneyShort(x.price * qty)} successLabel={o.logi.bought} locked={x.buyBlock || undefined} style={styles.flex} onPress={() => execute("fleetBuy", { vehicle: x.id, qty })} />
        <GameButton testID={"btn-fleet-sell-" + x.id} size="md" variant="secondary" icon="minus" label={o.logi.sell + (qty > 1 ? " ×" + qty : "")} sub={o.logi.sellSub(moneyShort(x.refund * qty))} successLabel={o.logi.sold} locked={x.sellBlock || undefined} style={styles.flex} onPress={() => execute("fleetSell", { vehicle: x.id, qty })} />
      </View>
    </Panel>
  );
}

const styles = StyleSheet.create({
  rings: { flexDirection: "row", justifyContent: "space-around", gap: space.sm },
  chips: { flexDirection: "row", gap: space.sm },
  btnRow: { flexDirection: "row", gap: space.sm },
  flex: { flex: 1 },
});

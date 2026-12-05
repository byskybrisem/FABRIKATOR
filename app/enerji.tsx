// Kurumsal enerji: talep ve kaynak dağılımı, kWh maliyeti, öz üretim oranı, fazla satışı, güneş/rüzgâr (arazi ekranında
// kurulur) ve depolama/santral/verimlilik yatırımları. Mantık src/screens/empireOps.ts'de.
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { useAtolye } from "../src/session";
import { Screen } from "../src/design/Screen";
import { Empty, GameButton, Note, Panel, Pill, Row, Section, Sheet, Txt } from "../src/design/components";
import { ProgressRing, StackedBar, chartColor } from "../src/design/charts";
import { count, money, moneyShort } from "../src/design/format";
import { color, space } from "../src/design/tokens";
import { ROUTES } from "../src/game/advisor";
import type { EnergyId } from "../src/empire/data";
import { bpsPct, buildRows, energyRows, energyView, type EnergyRow } from "../src/screens/empireOps";
import { corpOps as o } from "../src/i18n/corpOps";

const SRC_COLOR = { solar: chartColor.solar, wind: chartColor.wind, plant: chartColor.plant, grid: chartColor.gridPower } as const;

export default function Energy() {
  const { g, now, execute } = useAtolye();
  const [sell, setSell] = useState<EnergyId | null>(null);
  if (!g.corp.on) {
    return (
      <Screen title={o.energy.title} overline={o.energy.overline} back={ROUTES.corp} testID="screen-energy">
        <Empty icon="lock" title={o.gate.title} text={o.gate.text} />
        <GameButton testID="btn-gate-corp" size="md" label={o.gate.go} icon="office" onPress={() => { router.navigate(ROUTES.corp as never); return "dialog"; }} />
      </Screen>
    );
  }
  const v = energyView(g, now);
  const e = v.report;
  const rows = energyRows(g);
  const builds = buildRows(g, now, ["energy"]);
  const sellRow = sell ? rows.find((r) => r.id === sell) : undefined;
  return (
    <Screen title={o.energy.title} overline={o.energy.overline} back={ROUTES.corp} testID="screen-energy">
      <Panel kind="hero" overline={o.energy.demand} title={o.common.kwh(count(e.demand)) + o.common.perPeriod} icon="energy" testID="energy-summary">
        <Txt variant="small" color={color.muted}>{o.energy.demandHint}</Txt>
        {e.demand > 0 ? (
          <StackedBar
            testID="energy-sources"
            label={o.energy.sourcesTitle + ": " + v.sources.map((s) => s.label + " %" + Math.round(s.share * 100)).join(", ")}
            segments={v.sources.map((s) => ({ id: s.key, label: s.label, value: s.kwh, color: SRC_COLOR[s.key], valueText: o.common.kwh(count(s.kwh)) }))}
          />
        ) : (
          <Note icon="info">{o.energy.emptyNote}</Note>
        )}
        <View style={styles.rings}>
          <ProgressRing testID="energy-self" value={e.selfShare / 10_000} center={bpsPct(e.selfShare, 0)} caption={o.energy.selfShare} label={o.energy.selfShare + " " + bpsPct(e.selfShare, 0)} tint={chartColor.good} />
          <View style={{ flex: 1 }}>
            <Row label={o.energy.perKwh} value={o.energy.perKwhVal(money(e.perKwh))} />
            <Row label={o.energy.gridPrice} value={o.energy.perKwhVal(money(v.gridPrice))} />
            <Row label={o.energy.cost} value={moneyShort(e.cost)} last />
          </View>
        </View>
        <Row label={o.energy.saving} value={moneyShort(e.saving, { sign: true })} tone={e.saving > 0 ? "good" : e.saving < 0 ? "bad" : "neutral"} />
        <Row label={o.energy.sold} value={o.energy.soldVal(o.common.kwh(count(e.sold)), moneyShort(e.esale))} last />
        <Txt variant="small" color={color.faint}>{o.energy.soldHint}</Txt>
      </Panel>

      <Section title={o.energy.renewTitle} hint={o.energy.renewHint} />
      <Panel kind="inset" testID="energy-renew">
        <Row label={o.energy.solar} value={v.solarParcels ? o.energy.solarLine(v.solarParcels, v.solarLv) : o.energy.renewNone} icon="energy" />
        <Row label={o.energy.wind} value={v.windParcels ? o.energy.windLine(v.windParcels, v.windLv) : o.energy.renewNone} icon="energy" />
        <Note icon="energy">{o.energy.renewNow(o.common.kwh(count(v.renewNow)))}</Note>
        <GameButton testID="btn-energy-land" size="md" variant="secondary" icon="sector" label={o.energy.toLand} onPress={() => { router.navigate(ROUTES.land as never); return "dialog"; }} />
      </Panel>

      <Section title={o.energy.investTitle} hint={o.energy.investHint} />
      {rows.map((r) => <InvestCard key={r.id} r={r} onSell={() => setSell(r.id)} />)}
      {builds.length ? (
        <Panel kind="inset" title={o.energy.buildsTitle} testID="energy-builds">
          {builds.map((b, i) => <Row key={b.id} label={b.title} value={b.leftText} icon="time" last={i === builds.length - 1} />)}
        </Panel>
      ) : null}

      <Sheet visible={!!sellRow} onClose={() => setSell(null)} title={o.energy.sellTitle} icon="alert" testID="sheet-energy-sell">
        {sellRow ? (
          <>
            <Txt variant="body" color={color.textDim}>{o.energy.sellText(sellRow.name, money(sellRow.refund))}</Txt>
            <GameButton
              testID="btn-energy-sell-confirm"
              variant="danger"
              size="md"
              icon="alert"
              label={o.energy.sellConfirm}
              locked={sellRow.sellBlock || undefined}
              onPress={() => {
                const r = execute("energySell", { energy: sellRow.id });
                setSell(null);
                return r;
              }}
            />
            <GameButton testID="btn-energy-sell-cancel" variant="ghost" size="md" label={o.common.cancel} onPress={() => { setSell(null); return "dialog"; }} />
          </>
        ) : null}
      </Sheet>
    </Screen>
  );
}

function InvestCard({ r, onSell }: { r: EnergyRow; onSell: () => void }) {
  const { execute } = useAtolye();
  return (
    <Panel kind="inset" testID={"energy-" + r.id} title={r.name} overline={o.energy.tierNeed(r.tier)} right={<Pill text={o.common.level(r.have, r.max)} tone={r.have ? "good" : "neutral"} />}>
      <Txt variant="small" color={color.muted}>{r.effect}</Txt>
      <Row label={o.energy.price} value={money(r.price)} />
      <Row label={o.energy.buildTime} value={o.common.periods(r.time)} />
      {r.kwh > 0 ? <Row label={o.energy.capacity} value={o.energy.capacityVal(count(r.kwh))} /> : null}
      {r.maint > 0 ? <Row label={o.energy.maint} value={o.energy.maintVal(moneyShort(r.maint))} /> : null}
      <Row label={o.energy.owned} value={String(r.have) + (r.pending ? " · " + o.energy.pending(r.pending) : "")} last />
      <View style={styles.btnRow}>
        <GameButton testID={"btn-energy-build-" + r.id} size="md" icon="plus" label={o.energy.build} sub={o.energy.buildSub(moneyShort(r.price))} successLabel={o.energy.started} locked={r.block || undefined} style={styles.flex} onPress={() => execute("energyBuild", { energy: r.id })} />
        <GameButton testID={"btn-energy-sell-" + r.id} size="md" variant="secondary" label={o.energy.sell} sub={o.energy.sellSub(moneyShort(r.refund))} locked={r.sellBlock || undefined} style={styles.flex} onPress={() => { onSell(); return "dialog"; }} />
      </View>
    </Panel>
  );
}

const styles = StyleSheet.create({
  rings: { flexDirection: "row", alignItems: "center", gap: space.lg },
  btnRow: { flexDirection: "row", gap: space.sm },
  flex: { flex: 1 },
});

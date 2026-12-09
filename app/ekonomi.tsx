// Ekonomi: makro göstergeler (faz, talep, enflasyon, enerji, işçilik, faiz, kur), 48 dönemlik tahmin grafiği,
// sektör tablosu ve süren/yaklaşan olaylar (etkisi ve önerisi). Mantık src/screens/empireOps.ts'de.
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useAtolye } from "../src/session";
import { Screen } from "../src/design/Screen";
import { Chip, Empty, Note, Panel, Pill, Row, Section, Stat, StatGrid, Txt } from "../src/design/components";
import { LineChart, chartColor } from "../src/design/charts";
import { color, space } from "../src/design/tokens";
import { ROUTES } from "../src/game/advisor";
import {
  branchMacroRows,
  eventRows,
  FORECAST_METRICS,
  FORECAST_N,
  forecastChart,
  forecastFormat,
  indicators,
  metricName,
  phaseView,
  type EventRow,
  type ForecastMetric,
} from "../src/screens/empireOps";
import { corpOps as o } from "../src/i18n/corpOps";
import { intlLocale } from "../src/i18n/core.ts";

const METRIC_COLOR: Record<ForecastMetric, string> = { demand: chartColor.demand, energy: chartColor.energy, fx: chartColor.fx, rate: chartColor.rate };

export default function Economy() {
  const { g, now } = useAtolye();
  const [metric, setMetric] = useState<ForecastMetric>("demand");
  const phase = phaseView(g, now);
  const ind = indicators(g, now);
  const sectors = branchMacroRows(g, now);
  const chart = forecastChart(g, now, metric);
  const events = eventRows(g, now);
  return (
    <Screen title={o.eco.title} overline={o.eco.overline} back={ROUTES.corp} testID="screen-economy">
      <Panel kind="hero" overline={o.eco.phaseTitle} title={phase.name} icon="finance" testID="eco-phase" right={<Pill text={o.common.hour} tone={phase.tone} icon="time" />}>
        <Txt variant="body" color={color.textDim}>{phase.hint}</Txt>
        <Row label={o.eco.baseNote} value={String(phase.pd)} last />
      </Panel>

      <Section title={o.eco.indicators} />
      <StatGrid>
        {ind.map((i) => (
          <Stat key={i.key} label={i.label} value={i.value} hint={i.hint + " · " + i.delta} tone={i.tone} style={styles.stat} />
        ))}
      </StatGrid>

      <Section title={o.eco.forecastTitle} hint={o.eco.forecastHint} />
      <Panel kind="inset" testID="eco-forecast">
        <View style={styles.chips} testID="eco-metric">
          {FORECAST_METRICS.map((m) => (
            <View key={m} testID={"metric-" + m}>
              <Chip label={metricName(m)} active={m === metric} onPress={() => setMetric(m)} />
            </View>
          ))}
        </View>
        <LineChart
          testID="eco-chart"
          series={[{ id: metric, label: metricName(metric), values: chart.values, color: METRIC_COLOR[metric], area: true }]}
          bands={chart.bands.map((b) => ({ from: b.from, to: b.to, color: b.phase === "buyume" ? color.good : color.bad, label: b.phase === "buyume" ? o.eco.bandBuyume : o.eco.bandDurgunluk }))}
          refLine={1}
          yFormat={forecastFormat(metric)}
          label={chart.label}
          xStart={o.eco.forecastNow}
          xEnd={"+" + FORECAST_N + " " + o.common.period}
        />
        <Row label={o.eco.forecastMin} value={forecastFormat(metric)(chart.min)} />
        <Row label={o.eco.forecastMax} value={forecastFormat(metric)(chart.max)} last />
      </Panel>

      <Section title={o.eco.branchTitle} hint={o.eco.branchHint} />
      <Panel kind="inset" testID="eco-sectors">
        <View style={styles.tRow}>
          <Txt variant="micro" color={color.muted} style={styles.tName}>{""}</Txt>
          {[o.eco.branchDemand, o.eco.branchInfl, o.eco.branchPrice].map((h) => (
            <Txt key={h} variant="micro" color={color.muted} style={styles.tCell} numberOfLines={1}>{h.toLocaleUpperCase(intlLocale())}</Txt>
          ))}
        </View>
        {sectors.map((s) => (
          <View key={s.branch} testID={"sector-" + s.branch} style={styles.tRow} accessible accessibilityLabel={s.name + (s.mine ? ", " + o.eco.mine : "") + ", " + o.eco.branchDemand + " " + s.demand + ", " + o.eco.branchInfl + " " + s.infl + ", " + o.eco.branchPrice + " " + s.price}>
            <View style={styles.tName}>
              <Txt variant="small" color={s.mine ? color.text : color.muted} numberOfLines={1}>{s.name}</Txt>
              {s.mine ? <Txt variant="micro" color={color.accent}>{o.eco.mine.toLocaleUpperCase(intlLocale())}</Txt> : null}
            </View>
            <Txt variant="small" color={s.demandTone === "good" ? color.good : s.demandTone === "bad" ? color.bad : color.text} style={styles.tCell}>{s.demand}</Txt>
            <Txt variant="small" style={styles.tCell}>{s.infl}</Txt>
            <Txt variant="small" style={styles.tCell}>{s.price}</Txt>
          </View>
        ))}
      </Panel>

      <Section title={o.eco.eventsTitle} hint={o.eco.eventsHint} />
      {events.length ? events.map((e) => <EventCard key={e.key} e={e} />) : <Empty icon="info" title={o.eco.eventsEmpty} text={o.eco.eventsEmptyText} />}
    </Screen>
  );
}

function EventCard({ e }: { e: EventRow }) {
  return (
    <Panel kind={e.state === "active" ? (e.tone === "good" ? "gold" : "danger") : "inset"} testID={"event-" + e.key} title={e.label} overline={e.scopeText} right={<Pill text={e.state === "active" ? o.eco.eventActive : o.eco.eventUpcoming} tone={e.state === "active" ? e.tone : "accent"} icon="time" />}>
      <Txt variant="small" color={color.muted}>{e.timeText}</Txt>
      <Txt variant="overline" color={color.muted}>{o.eco.eventImpact.toLocaleUpperCase(intlLocale())}</Txt>
      <Txt variant="small" color={color.textDim}>{e.impact}</Txt>
      <Note icon="info" tone="accent">{o.eco.eventAdvice + ": " + e.advice}</Note>
    </Panel>
  );
}

const styles = StyleSheet.create({
  stat: { flexBasis: "47%", flexGrow: 1 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  tRow: { flexDirection: "row", alignItems: "center", gap: space.xs, minHeight: 36, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: color.line },
  tName: { flex: 1.3 },
  tCell: { flex: 1, textAlign: "right", fontVariant: ["tabular-nums"] },
});

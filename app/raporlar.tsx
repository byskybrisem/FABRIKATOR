// Raporlar: bilanço, gelir tablosu, 24 dönemlik nakit akışı grafiği, segment kârlılığı ve fabrika performansı, işletme
// sermayesi, ROI, şirket değerlemesi, üretim maliyet analizi ve KRİZ bölümü (göstergeler, borç yapılandırma, kurtarma
// kredisi, satılabilir varlık kısayolları, zarar eden tesisi kapatma bağlantısı). Mantık src/screens/empireGroup.ts'de.
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useAtolye } from "../src/session";
import { Screen } from "../src/design/Screen";
import { Chip, Empty, GameButton, Meter, Note, Panel, Pill, Row, Section, Stat, StatGrid, Txt } from "../src/design/components";
import { LineChart, StackedBar, chartColor } from "../src/design/charts";
import { count, moneyShort, percent } from "../src/design/format";
import { color, space } from "../src/design/tokens";
import { ROUTES } from "../src/game/advisor";
import { branchNames } from "../src/production/data";
import type { Line } from "../src/empire/finance";
import { bpsPct } from "../src/screens/empireOps";
import { cashFlowChart, costRows, crisisView, rescueOffer, reports } from "../src/screens/empireGroup";
import { Gate, HeaderPanel, LinkRow } from "../src/screens/groupParts";
import { corpGroup as o } from "../src/i18n/corpGroup";
import { intlLocale } from "../src/i18n/core.ts";

type Tab = "crisis" | "balance" | "income" | "cash" | "segments" | "capital" | "roi" | "value" | "cost";
const TABS: Tab[] = ["crisis", "balance", "income", "cash", "segments", "cost", "capital", "roi", "value"];

export default function Reports() {
  const { g } = useAtolye();
  const crisis = g.corp.on ? crisisView(g) : null;
  const [tab, setTab] = useState<Tab | null>(null);
  if (!g.corp.on || !crisis) return <Gate title={o.reports.title} overline={o.reports.overline} testID="screen-reports" />;
  const cur: Tab = tab ?? (crisis.s.level > 0 ? "crisis" : "balance");
  return (
    <Screen title={o.reports.title} overline={o.reports.overline} back={ROUTES.corp} testID="screen-reports">
      <HeaderPanel overline={o.reports.heroOverline} />
      <View style={styles.chips} testID="report-tabs">
        {TABS.map((t) => (
          <View key={t} testID={"report-tab-" + t}>
            <Chip label={o.reports.tab[t]} active={cur === t} onPress={() => setTab(t)} icon={t === "crisis" && crisis.s.level > 0 ? "alert" : undefined} />
          </View>
        ))}
      </View>
      {cur === "crisis" ? <Crisis /> : null}
      {cur === "balance" ? <Balance /> : null}
      {cur === "income" ? <Income /> : null}
      {cur === "cash" ? <Cash /> : null}
      {cur === "segments" ? <Segments /> : null}
      {cur === "cost" ? <Cost /> : null}
      {cur === "capital" ? <Capital /> : null}
      {cur === "roi" ? <Roi /> : null}
      {cur === "value" ? <Value /> : null}
    </Screen>
  );
}

const lines = (ls: Line[], sign = false) => ls.map((l, i) => <Row key={l.id} label={l.label} value={moneyShort(l.amount, { sign })} tone={sign ? (l.amount > 0 ? "good" : l.amount < 0 ? "bad" : "neutral") : "neutral"} last={i === ls.length - 1} />);

function Balance() {
  const { g } = useAtolye();
  const b = reports.balance(g);
  return (
    <View style={{ gap: space.md }} testID="report-balance">
      <Panel kind="inset" title={o.reports.assets}>
        {lines(b.assets)}
        <Row label={o.reports.totalAssets} value={moneyShort(b.totalAssets)} strong last />
      </Panel>
      <Panel kind="inset" title={o.reports.liabilities}>
        {b.liabilities.length ? lines(b.liabilities) : <Note icon="check" tone="good">{o.reports.noDebt}</Note>}
        <Row label={o.reports.totalLiabilities} value={moneyShort(b.totalLiabilities)} strong last />
      </Panel>
      <Panel kind="inset" title={o.reports.equity}>
        {lines(b.equity)}
        <Row label={o.reports.totalEquity} value={moneyShort(b.totalEquity)} strong last />
      </Panel>
      <Note icon={b.totalAssets === b.total ? "check" : "alert"} tone={b.totalAssets === b.total ? "good" : "bad"}>{b.totalAssets === b.total ? o.reports.balanced : o.reports.unbalanced}</Note>
    </View>
  );
}

function Income() {
  const { g } = useAtolye();
  const s = reports.income(g);
  return (
    <View style={{ gap: space.md }} testID="report-income">
      {s.sections.map((sec) => (
        <Panel key={sec.id} kind="inset" title={sec.title}>
          {lines(sec.lines, true)}
          <Row label={o.reports.sectionTotal} value={moneyShort(sec.total, { sign: true })} tone={sec.total > 0 ? "good" : sec.total < 0 ? "bad" : "neutral"} strong last />
        </Panel>
      ))}
      <Panel kind={s.net >= 0 ? "gold" : "danger"}>
        <Row label={o.reports.net} value={moneyShort(s.net, { sign: true })} tone={s.net >= 0 ? "good" : "bad"} strong last />
      </Panel>
    </View>
  );
}

function Cash() {
  const { g } = useAtolye();
  const c = cashFlowChart(g);
  return (
    <View style={{ gap: space.md }} testID="report-cash">
      <Panel kind="inset" title={o.reports.cashTitle} testID="cash-chart-panel">
        {c.ok ? (
          <LineChart
            testID="cash-chart"
            series={[
              { id: "net", label: o.reports.cashNet, values: c.net, color: chartColor.good, area: true },
              { id: "op", label: o.reports.cashOp, values: c.op, color: chartColor.energy, dashed: true },
            ]}
            refLine={0}
            yFormat={(v) => moneyShort(v)}
            label={c.label}
            xStart={o.reports.cashStart(c.net.length)}
            xEnd={o.reports.cashNow}
          />
        ) : (
          <Empty icon="finance" title={o.reports.cashEmpty} text={o.reports.cashEmptyText} />
        )}
      </Panel>
      <Panel kind="inset">
        <Row label={o.reports.cashOp} value={moneyShort(c.total.op, { sign: true })} tone={c.total.op >= 0 ? "good" : "bad"} />
        <Row label={o.reports.cashCapex} value={moneyShort(-c.total.capex, { sign: true })} />
        <Row label={o.reports.cashDisp} value={moneyShort(c.total.disp, { sign: true })} />
        <Row label={o.reports.cashNet} value={moneyShort(c.total.net, { sign: true })} tone={c.total.net >= 0 ? "good" : "bad"} strong last />
      </Panel>
    </View>
  );
}

function Segments() {
  const { g } = useAtolye();
  const rows = reports.segments(g);
  if (!rows.length) return <Empty icon="factory" title={o.reports.segEmpty} text={o.reports.segEmptyText} />;
  return (
    <View style={{ gap: space.md }} testID="report-segments">
      {rows.map((s) => (
        <Panel key={s.branch} kind="inset" testID={"segment-" + s.branch} title={branchNames[s.branch]} right={<Pill text={s.closed ? o.reports.closed : bpsPct(s.share, 1)} tone={s.closed ? "bad" : "tech"} icon="sector" />}>
          <Meter value={s.util / 10_000} tone={s.util > 9_000 ? "accent" : "good"} ticks={0} height={6} label={o.reports.util + " " + percent(s.util / 10_000)} />
          <Row label={o.reports.cap} value={o.reports.capVal(count(s.cap))} />
          <Row label={o.reports.util} value={percent(s.util / 10_000)} />
          <Row label={o.reports.share} value={bpsPct(s.share, 1)} />
          <Row label={o.reports.lastProfit} value={moneyShort(s.last, { sign: true })} tone={s.last > 0 ? "good" : s.last < 0 ? "bad" : "neutral"} />
          <Row label={o.reports.profit24} value={moneyShort(s.profit24, { sign: true })} tone={s.profit24 > 0 ? "good" : s.profit24 < 0 ? "bad" : "neutral"} last />
        </Panel>
      ))}
    </View>
  );
}

function Cost() {
  const { g } = useAtolye();
  const rows = costRows(g);
  if (!rows.length) return <Empty icon="factory" title={o.reports.segEmpty} text={o.reports.segEmptyText} />;
  return (
    <View style={{ gap: space.md }} testID="report-cost">
      <Note icon="info">{o.reports.costHint}</Note>
      {rows.map((r) => (
        <Panel key={r.branch} kind="inset" testID={"cost-" + r.branch} title={r.name} right={<Pill text={o.reports.margin(percent(Math.max(0, r.margin)))} tone={r.margin > 0.2 ? "good" : r.margin > 0 ? "accent" : "bad"} />}>
          <StackedBar
            label={o.reports.costLabel(r.name, moneyShort(r.unit), moneyShort(r.price))}
            segments={[
              { id: "m", label: o.reports.costMaterial, value: r.material, color: chartColor.demand, valueText: moneyShort(r.material) },
              { id: "l", label: o.reports.costLabor, value: r.labor, color: chartColor.energy, valueText: moneyShort(r.labor) },
              { id: "e", label: o.reports.costEnergy, value: r.energy, color: chartColor.fx, valueText: moneyShort(r.energy) },
            ]}
          />
          <Row label={o.reports.unitCost} value={moneyShort(r.unit)} />
          <Row label={o.reports.unitPrice} value={moneyShort(r.price)} last />
        </Panel>
      ))}
    </View>
  );
}

function Capital() {
  const { g } = useAtolye();
  const w = reports.workingCapital(g);
  return (
    <Panel kind="inset" testID="report-capital" title={o.reports.capitalTitle}>
      {lines(w.current)}
      <Row label={o.reports.currentTotal} value={moneyShort(w.currentTotal)} strong />
      <Row label={o.reports.shortDebt} value={moneyShort(w.shortDebt)} tone={w.shortDebt > 0 ? "bad" : "neutral"} />
      <Row label={o.reports.netCapital} value={moneyShort(w.net, { sign: true })} tone={w.net >= 0 ? "good" : "bad"} strong />
      <Row label={o.reports.ratio} value={w.ratio === null ? o.reports.ratioNone : "×" + (w.ratio / 10_000).toLocaleString(intlLocale(), { maximumFractionDigits: 2 })} last />
    </Panel>
  );
}

function Roi() {
  const { g } = useAtolye();
  const rows = reports.roi(g);
  return (
    <View style={{ gap: space.md }} testID="report-roi">
      <Note icon="info">{o.reports.roiHint}</Note>
      {rows.map((r) => (
        <Panel key={r.id} kind="inset" testID={"roi-" + r.id} title={r.name}>
          <Row label={o.reports.book} value={moneyShort(r.book)} />
          <Row label={o.reports.market} value={moneyShort(r.market)} />
          <Row label={o.reports.profit24} value={moneyShort(r.profit24, { sign: true })} tone={r.profit24 > 0 ? "good" : r.profit24 < 0 ? "bad" : "neutral"} />
          <Row label={o.reports.payback} value={r.payback ? o.common.periods(r.payback) : o.reports.paybackNone} last />
        </Panel>
      ))}
    </View>
  );
}

function Value() {
  const { g } = useAtolye();
  const v = reports.valuation(g);
  return (
    <Panel kind="gold" testID="report-value" title={o.reports.valueTitle}>
      {lines(v.lines, false)}
      <Row label={o.reports.valueTotal} value={moneyShort(v.total)} strong last />
    </Panel>
  );
}

function Crisis() {
  const { g, execute } = useAtolye();
  const [pick, setPick] = useState(0);
  const c = crisisView(g);
  const s = c.s;
  const amount = c.amounts.length ? c.amounts[Math.min(pick, c.amounts.length - 1)] : 0;
  const offer = amount ? rescueOffer(g, amount) : null;
  return (
    <View style={{ gap: space.md }} testID="report-crisis">
      <Panel kind={s.level === 2 ? "danger" : s.level === 1 ? "accent" : "gold"} title={c.title} icon="alert" testID="crisis-status" right={<Pill text={o.reports.levelName[s.level]} tone={c.tone} />}>
        <StatGrid>
          <Stat label={o.reports.fixed} value={moneyShort(s.fixedPerPeriod)} hint={o.common.perPeriodLong} style={styles.stat} />
          <Stat label={o.reports.cover} value={s.coverPeriods === null ? o.reports.coverNone : o.common.periods(s.coverPeriods)} tone={s.coverPeriods !== null && s.coverPeriods < 6 ? "bad" : s.coverPeriods !== null && s.coverPeriods < 24 ? "accent" : "good"} style={styles.stat} />
          <Stat label={o.reports.late} value={String(s.lateInstallments)} hint={o.reports.lateHint(s.lateLoans)} tone={s.lateInstallments > 0 ? "bad" : "good"} style={styles.stat} />
          <Stat label={o.reports.installments} value={moneyShort(s.installments)} style={styles.stat} />
        </StatGrid>
        {s.advice.map((a) => <Note key={a} icon={s.level ? "alert" : "check"} tone={s.level === 2 ? "bad" : s.level === 1 ? "accent" : "good"}>{a}</Note>)}
      </Panel>

      <Panel kind="inset" title={o.reports.restructureTitle} testID="crisis-restructure">
        <Txt variant="small" color={color.muted}>{o.reports.restructureText}</Txt>
        <GameButton testID="btn-loan-restructure" size="md" icon="loan" label={o.reports.restructureBtn} successLabel={o.common.done} locked={s.restructure.available ? undefined : s.restructure.block} onPress={() => execute("loanRestructure")} />
      </Panel>

      <Panel kind="inset" title={o.reports.rescueTitle} testID="crisis-rescue">
        <Txt variant="small" color={color.muted}>{o.reports.rescueText}</Txt>
        <Row label={o.reports.rescueMax} value={moneyShort(s.rescue.max)} last={!offer} />
        {c.amounts.length ? (
          <View style={styles.chips} testID="rescue-amounts">
            {c.amounts.map((a, i) => <View key={a} testID={"rescue-amount-" + i}><Chip label={moneyShort(a)} active={i === Math.min(pick, c.amounts.length - 1)} onPress={() => setPick(i)} /></View>)}
          </View>
        ) : null}
        {offer ? (
          <>
            <Row label={o.reports.rescueRate} value={bpsPct(offer.rate, 1)} />
            <Row label={o.reports.rescueInterest} value={moneyShort(offer.interest)} />
            <Row label={o.reports.rescueTotal} value={moneyShort(offer.total)} strong />
            <Row label={o.reports.rescueDays} value={o.reports.daysVal(offer.days)} last />
          </>
        ) : null}
        <GameButton testID="btn-rescue" size="md" icon="loan" label={o.reports.rescueBtn} sub={amount ? moneyShort(amount) : undefined} successLabel={o.common.done} locked={amount ? offer?.block || undefined : s.rescue.block || o.reports.rescueNone} onPress={() => execute("rescueLoan", { qty: amount })} />
      </Panel>

      <Section title={o.reports.sellTitle} hint={o.reports.sellHint(moneyShort(s.sellableTotal))} />
      {c.sellable.length ? c.sellable.slice(0, 8).map((x) => (
        <LinkRow key={x.id} testID={"sell-" + x.id} icon="money" title={x.name} hint={x.block ? x.block : o.reports.sellLine(moneyShort(x.proceeds), moneyShort(x.book))} path={x.route} />
      )) : <Note icon="info">{o.reports.sellNone}</Note>}

      {s.losing.length ? (
        <>
          <Section title={o.reports.losingTitle} hint={o.reports.losingHint} />
          {s.losing.map((x) => (
            <LinkRow key={x.branch} testID={"losing-" + x.branch} icon="factory" title={o.reports.losingLine(branchNames[x.branch], moneyShort(x.profit24, { sign: true }))} hint={o.reports.losingSaving(moneyShort(x.saving))} path={ROUTES.facilities} />
          ))}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  stat: { flexBasis: "47%", flexGrow: 1 },
});

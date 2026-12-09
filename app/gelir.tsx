// Geliştirici/yönetici özeti: YALNIZ bu cihazdaki toplu sayaçlar. Oyuncu menüsüne bağlı değil.
// Gelir/ARPU burada yoktur: cihaz gerçek parayı bilmez (App Store Connect ve AdMob'dan okunur).
import { useCallback, useMemo, useState } from "react";
import { useFocusEffect } from "expo-router";
import { Screen } from "../src/design/Screen";
import { GameButton, Note, Panel, Pill, Row, Section, Stat, StatGrid } from "../src/design/components";
import { ROUTES } from "../src/game/advisor";
import { percent } from "../src/design/format";
import { screensB as sb } from "../src/i18n/screensB";
import { analyticsRows } from "../src/monetization/analytics";
import { dayToIso, EVENTS, utcDay, type Row as EventRow } from "../src/monetization/analytics/model";
import { summarize, totals, windowCounts, type Retention } from "../src/monetization/analytics/kpi";

const label = (e: string) => (sb.gelir.events as Record<string, string>)[e] ?? e;

const pct = (v: number | null) => (v === null ? "—" : percent(v));

function retentionText(r: Retention) {
  if (r.day === null) return "—";
  if (!r.eligible) return sb.gelir.ret.tooEarly;
  return r.retained ? sb.gelir.ret.returned : sb.gelir.ret.notReturned;
}

export default function Revenue() {
  const [rows, setRows] = useState<EventRow[]>([]);
  const [at, setAt] = useState(() => utcDay(Date.now()));
  const refresh = useCallback(() => {
    setRows(analyticsRows());
    setAt(utcDay(Date.now()));
  }, []);
  useFocusEffect(refresh);

  const k = useMemo(() => summarize(rows, at), [rows, at]);
  const w7 = useMemo(() => windowCounts(rows, at, 7), [rows, at]);
  const w30 = useMemo(() => windowCounts(rows, at, 30), [rows, at]);
  const w1 = useMemo(() => windowCounts(rows, at, 1), [rows, at]);
  const all = useMemo(() => totals(rows), [rows]);

  return (
    <Screen title={sb.gelir.title} overline={sb.gelir.overline} back={ROUTES.settings} testID="screen-revenue">
      <Panel overline={sb.gelir.device.overline} title={sb.gelir.device.title} icon="shield">
        <Note>{sb.gelir.device.note}</Note>
        <StatGrid>
          <Stat label={label("first_open")} value={k.firstOpen === null ? "—" : dayToIso(k.firstOpen)} hint={k.ageDays === null ? undefined : sb.gelir.device.daysAgo(k.ageDays)} />
          <Stat label={sb.gelir.device.activeToday} value={k.dau ? sb.gelir.device.yes : sb.gelir.device.no} tone={k.dau ? "good" : "neutral"} hint={sb.gelir.device.activeHint(k.active7, k.active30)} />
        </StatGrid>
      </Panel>

      <Panel overline={sb.gelir.retention.overline} title="D1 · D7 · D30" icon="time">
        {[k.d1, k.d7, k.d30].map((r) => (
          <Row key={r.n} label={"D" + r.n} value={retentionText(r)} tone={r.eligible ? (r.retained ? "good" : "bad") : "neutral"} />
        ))}
        <Note>{sb.gelir.retention.note}</Note>
      </Panel>

      <Panel overline={sb.gelir.pay.overline} title={sb.gelir.pay.title} icon="money">
        <Row label={sb.gelir.pay.payer} value={k.payer ? "1" : "0"} tone={k.payer ? "good" : "neutral"} />
        <Row label={sb.gelir.pay.purchaseRate} value={pct(k.purchaseCompletionRate)} />
        <Row label={sb.gelir.pay.adRate} value={pct(k.ads.completionRate)} last />
        {k.purchases.byProduct.map((p) => (
          <Row key={p.variant} label={sb.gelir.pay.purchaseVariant(p.variant)} value={String(p.count)} />
        ))}
        <Note tone="accent">{k.revenueNote}</Note>
      </Panel>

      <Section title={sb.gelir.table.title} hint={sb.gelir.table.hint} />
      <Panel padded>
        {rows.length === 0 ? <Pill text={sb.gelir.table.empty} /> : null}
        {EVENTS.map((e, i) => (
          <Row
            key={e}
            label={label(e)}
            value={[w1[e] ?? 0, w7[e] ?? 0, w30[e] ?? 0, all[e] ?? 0].join(" · ")}
            last={i === EVENTS.length - 1}
          />
        ))}
      </Panel>
      <GameButton label={sb.gelir.refresh} variant="secondary" size="md" onPress={refresh} testID="revenue-refresh" />
    </Screen>
  );
}

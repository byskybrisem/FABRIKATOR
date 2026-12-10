// Holding: genel merkez kur/yükselt, bağlı şirketler (politika, temettü oranı, sermaye koy, kaynak çek, yeniden yapılandır,
// sat, birleştir; her işlem onay penceresinde sonucu açıklanır), konsolide rapor ve sinerji. Mantık src/screens/empireGroup.ts'de.
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useAtolye } from "../src/session";
import { Screen } from "../src/design/Screen";
import { Chip, Empty, GameButton, Note, Panel, Pill, Row, Section, Sheet, Stepper, Txt } from "../src/design/components";
import { count, moneyShort } from "../src/design/format";
import { color, space } from "../src/design/tokens";
import { ROUTES } from "../src/game/advisor";
import type { RivalId } from "../src/empire/data";
import type { SubPolicy } from "../src/empire/types";
import {
  consolidatedView,
  holdingView,
  POLICIES,
  SUB_ACTIONS,
  subAmounts,
  subInfo,
  subRows,
  type SubAction,
  type SubRow,
} from "../src/screens/empireGroup";
import { bpsPct } from "../src/screens/empireOps";
import { Gate, HeaderPanel, LinkRow } from "../src/screens/groupParts";
import { corpGroup as o } from "../src/i18n/corpGroup";
import { intlLocale } from "../src/i18n/core.ts";

type SheetState = { id: RivalId; action: SubAction } | null;
const PAYOUTS = [0, 1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000, 10000];

export default function Holding() {
  const { g, now, execute } = useAtolye();
  const [sheet, setSheet] = useState<SheetState>(null);
  const [policy, setPolicy] = useState<SubPolicy>("koru");
  const [payoutIdx, setPayoutIdx] = useState(5);
  const [amountIdx, setAmountIdx] = useState(0);
  if (!g.corp.on) return <Gate title={o.holding.title} overline={o.holding.overline} testID="screen-holding" />;
  const hv = holdingView(g);
  const subs = subRows(g, now);
  const cons = consolidatedView(g);
  const amounts = sheet && (sheet.action === "inject" || sheet.action === "sweep") ? subAmounts(g, sheet.id, sheet.action) : [];
  const amount = amounts.length ? amounts[Math.min(amountIdx, amounts.length - 1)] : undefined;
  const info = sheet ? subInfo(g, now, sheet.id, sheet.action, { amount, policy, payout: PAYOUTS[payoutIdx] }) : null;
  const open = (r: SubRow, action: SubAction) => {
    setPolicy(r.policy);
    setPayoutIdx(Math.max(0, Math.min(10, Math.round(r.payout / 1000))));
    setAmountIdx(0);
    setSheet({ id: r.id, action });
  };
  const close = () => setSheet(null);
  return (
    <Screen title={o.holding.title} overline={o.holding.overline} back={ROUTES.corp} testID="screen-holding">
      <HeaderPanel overline={o.holding.heroOverline} />

      <Panel kind={hv.hq ? "gold" : "accent"} title={hv.hq ? o.holding.hqLevel(hv.hq) : o.holding.hqNone} icon="office" testID="holding-hq" right={<Pill text={o.holding.subsCount(hv.subs, hv.limit)} tone="neutral" icon="sector" />}>
        <Row label={o.holding.synergy} value={hv.synergyBps ? "%" + (hv.synergyBps / 100).toLocaleString(intlLocale()) : o.common.none} tone={hv.synergyBps ? "good" : "neutral"} />
        <Txt variant="small" color={color.muted}>{o.holding.synergyHint}</Txt>
        {hv.maxed ? (
          <Note icon="check" tone="good">{o.holding.hqMax}</Note>
        ) : (
          <>
            <Row label={o.holding.hqNext(hv.nextHq)} value={moneyShort(hv.cost)} />
            <Row label={o.holding.tierNeed} value={o.common.tierShort(hv.tierNeed)} last />
            <GameButton testID="btn-hq-up" size="md" icon="arrowUp" label={hv.hq ? o.holding.hqUpgrade : o.holding.hqFound} sub={moneyShort(hv.cost)} successLabel={o.common.done} locked={hv.block || undefined} onPress={() => execute("holdingFound")} />
          </>
        )}
      </Panel>

      <Section title={o.holding.subsTitle} hint={o.holding.subsHint} />
      {subs.length ? subs.map((r) => <SubCard key={r.id} r={r} onAction={(a) => open(r, a)} />) : (
        <>
          <Empty icon="sector" title={o.holding.subsEmpty} text={o.holding.subsEmptyText} />
          <LinkRow testID="holding-to-rivals" icon="sector" title={o.holding.toRivals} hint={o.holding.toRivalsHint} path={ROUTES.rivals} />
        </>
      )}

      <Section title={o.holding.consTitle} hint={o.holding.consHint} />
      <Panel kind="inset" testID="holding-cons">
        {[cons.parent, ...cons.subs, cons.total].map((x, i, a) => (
          <View key={x.id} testID={"cons-" + x.id} accessible accessibilityLabel={o.holding.consLabel(x.name, moneyShort(x.revenue), moneyShort(x.profit24), moneyShort(x.assets), moneyShort(x.debt))} style={[styles.cons, i === a.length - 1 && { borderBottomWidth: 0 }]}>
            <Txt variant={x.id === "toplam" ? "bodyStrong" : "body"} numberOfLines={1}>{x.name}</Txt>
            <View style={styles.consGrid}>
              <Cell label={o.holding.consRev} value={moneyShort(x.revenue)} />
              <Cell label={o.holding.consProfit} value={moneyShort(x.profit24, { sign: true })} tone={x.profit24 < 0 ? color.bad : color.text} />
              <Cell label={o.holding.consAssets} value={moneyShort(x.assets)} />
              <Cell label={o.holding.consDebt} value={moneyShort(x.debt)} />
            </View>
          </View>
        ))}
      </Panel>

      <Sheet visible={!!sheet && !!info} onClose={close} title={info?.title ?? ""} icon="office" testID="sheet-sub">
        {sheet && info ? (
          <>
            {sheet.action === "policy" ? (
              <>
                <View style={styles.chips} testID="sub-policy">
                  {POLICIES.map((p) => <View key={p} testID={"sub-policy-" + p}><Chip label={o.holding.policy[p].name} active={policy === p} onPress={() => setPolicy(p)} /></View>)}
                </View>
                <Txt variant="small" color={color.muted}>{o.holding.policy[policy].hint}</Txt>
                <Stepper label={o.holding.payoutLabel} value={payoutIdx} min={0} max={10} format={(i) => bpsPct(PAYOUTS[i], 0)} onChange={setPayoutIdx} />
              </>
            ) : null}
            {amounts.length ? (
              <View style={styles.chips} testID="sub-amount">
                {amounts.map((a, i) => <View key={a} testID={"sub-amount-" + i}><Chip label={moneyShort(a)} active={i === Math.min(amountIdx, amounts.length - 1)} onPress={() => setAmountIdx(i)} /></View>)}
              </View>
            ) : null}
            <Txt variant="body" color={color.textDim}>{info.text}</Txt>
            <GameButton
              testID="btn-sub-confirm"
              size="md"
              variant={info.danger ? "danger" : "primary"}
              icon={info.danger ? "alert" : "check"}
              label={info.confirm}
              locked={info.block || (sheet.action === "inject" || sheet.action === "sweep" ? (amount ? undefined : o.holding.noAmount) : undefined)}
              onPress={() => {
                const r = execute(info.cmd, info.arg);
                close();
                return r;
              }}
            />
            <GameButton testID="btn-sub-cancel" size="md" variant="ghost" label={o.common.cancel} onPress={() => { close(); return "dialog"; }} />
          </>
        ) : null}
      </Sheet>
    </Screen>
  );
}

function Cell({ label, value, tone = color.text }: { label: string; value: string; tone?: string }) {
  return (
    <View style={{ flexBasis: "47%", flexGrow: 1 }}>
      <Txt variant="micro" color={color.muted}>{label.toLocaleUpperCase(intlLocale())}</Txt>
      <Txt variant="small" color={tone} style={{ fontVariant: ["tabular-nums"] }}>{value}</Txt>
    </View>
  );
}

function SubCard({ r, onAction }: { r: SubRow; onAction: (a: SubAction) => void }) {
  const { g, now } = useAtolye();
  return (
    <Panel kind="gold" testID={"sub-" + r.id} overline={r.branchName} title={r.name} right={<Pill text={o.holding.policy[r.policy].name} tone="tech" />}>
      <Row label={o.holding.value} value={moneyShort(r.value)} />
      <Row label={o.holding.cap} value={o.holding.capVal(count(r.cap))} />
      <Row label={o.holding.cash} value={moneyShort(r.cash)} />
      <Row label={o.holding.debt} value={moneyShort(r.debt)} tone={r.debt > 0 ? "bad" : "neutral"} />
      <Row label={o.holding.payout} value={bpsPct(r.payout, 0)} />
      <Row label={o.holding.profit12} value={moneyShort(r.profit12, { sign: true })} tone={r.profit12 > 0 ? "good" : r.profit12 < 0 ? "bad" : "neutral"} />
      <Row label={o.holding.sweepable} value={moneyShort(r.sweepMax)} last />
      <View style={styles.actions}>
        {SUB_ACTIONS.map((a) => {
          const info = subInfo(g, now, r.id, a, a === "inject" ? { amount: 1 } : a === "sweep" ? { amount: undefined } : {});
          // Tutar penceredeki seçimle belirlenir: düğmeyi yalnız tutardan bağımsız engeller kilitler.
          const block = info?.block ?? "";
          return (
            <GameButton
              key={a}
              testID={"btn-sub-" + a + "-" + r.id}
              size="sm"
              variant={a === "sell" || a === "merge" ? "danger" : "secondary"}
              label={o.holding.actionTitle[a]}
              locked={block || undefined}
              style={styles.act}
              onPress={() => { onAction(a); return "dialog"; }}
            />
          );
        })}
      </View>
    </Panel>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  act: { flexBasis: "47%", flexGrow: 1 },
  cons: { gap: space.xs, paddingVertical: space.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: color.line },
  consGrid: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
});

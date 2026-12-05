// Kurumsal tesisler: kol seçici, kapasite/kullanım/kalite/alan, 9 genişletme (bedel, süre, etki, gider, geri dönüş),
// süren yapımlar, mod/kadro/kapatma kontrolleri ve onaylı genişletme sökme. Mantık src/screens/empireOps.ts'de.
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { useAtolye } from "../src/session";
import { Screen } from "../src/design/Screen";
import { Chip, Empty, GameButton, Meter, Note, Panel, Pill, Row, Section, Sheet, Stat, StatGrid, Txt } from "../src/design/components";
import { count, money, moneyShort, percent } from "../src/design/format";
import { color, space } from "../src/design/tokens";
import { ROUTES } from "../src/game/advisor";
import { branchNames, type Branch } from "../src/production/data";
import type { ExpansionId } from "../src/empire/data";
import {
  buildRows,
  buildSlotsLeft,
  expansionRows,
  expRefund,
  FAC_MODES,
  facilityBranches,
  facilityRow,
  modeBlock,
  modeHint,
  modeLabel,
  staffBlock,
  STAFF_LEVELS,
  type ExpRow,
} from "../src/screens/empireOps";
import { corpOps as o } from "../src/i18n/corpOps";

export default function Facilities() {
  const { g, now, execute } = useAtolye();
  const branches = facilityBranches(g);
  const [pick, setPick] = useState<Branch | null>(null);
  const [sell, setSell] = useState<{ branch: Branch; exp: ExpansionId } | null>(null);
  if (!g.corp.on) return <Gate />;
  const branch: Branch = pick && branches.includes(pick) ? pick : (branches[0] ?? "furniture");
  const row = facilityRow(g, branch);
  const exps = expansionRows(g, branch, now);
  const builds = buildRows(g, now, ["exp"]);
  const refund = sell ? expRefund(g, sell.branch, sell.exp) : null;
  const sellName = sell ? (exps.find((e) => e.id === sell.exp)?.name ?? "") : "";
  const groups: { id: "yatirim" | "operasyon"; title: string }[] = [
    { id: "yatirim", title: o.fac.groupInvest },
    { id: "operasyon", title: o.fac.groupOps },
  ];
  return (
    <Screen title={o.fac.title} overline={o.fac.overline} back={ROUTES.corp} testID="screen-facilities">
      {!branches.length ? (
        <Empty icon="factory" title={o.fac.noBranches} text={o.fac.noFacility} />
      ) : (
        <>
          <Section title={o.fac.branchPick} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} testID="branch-picker">
            {branches.map((b) => (
              <View key={b} testID={"branch-" + b}>
                <Chip label={branchNames[b]} active={b === branch} onPress={() => setPick(b)} icon="factory" />
              </View>
            ))}
          </ScrollView>

          <Panel kind="hero" overline={branchNames[branch]} title={row.closed ? o.fac.stateClosed : o.fac.stateOpen} icon="factory" testID="fac-summary" right={<Pill text={modeLabel(row.mode)} tone={row.mode === "premium" ? "gold" : row.mode === "ekonomik" ? "tech" : "neutral"} />}>
            <StatGrid>
              <Stat label={o.fac.capacity} value={count(row.cap)} hint={o.fac.capacityVal(count(row.cap))} icon="production" style={styles.stat} />
              <Stat label={o.fac.quality} value={String(row.quality)} icon="star" style={styles.stat} />
              <Stat label={o.fac.slots} value={o.fac.slotsVal(row.slotsUsed, row.slotsCap)} icon="warehouse" tone={row.slotsUsed >= row.slotsCap ? "accent" : "neutral"} style={styles.stat} />
              <Stat label={o.fac.stock} value={o.fac.stockVal(count(row.stock), count(row.stockCap))} icon="crate" style={styles.stat} />
            </StatGrid>
            <Meter value={row.util} tone={row.util > 0.9 ? "accent" : "good"} label={o.fac.util + " " + percent(row.util)} />
            <Row label={o.fac.util} value={percent(row.util)} />
            <Row label={o.fac.book} value={moneyShort(row.book)} />
            <Row label={o.fac.lastProfit} value={moneyShort(row.lastProfit, { sign: true })} tone={row.lastProfit > 0 ? "good" : row.lastProfit < 0 ? "bad" : "neutral"} last />
            {row.closed ? <Note icon="alert" tone="accent">{o.fac.closedNote}</Note> : null}
            {!row.exists ? <Note icon="info">{o.fac.noFacility}</Note> : null}
          </Panel>

          <Section title={o.fac.controlsTitle} />
          <Panel kind="inset" title={o.fac.modeTitle} testID="fac-modes">
            <View style={styles.btnRow}>
              {FAC_MODES.map((m) => {
                const block = modeBlock(g, branch, m);
                const same = row.mode === m;
                return (
                  <GameButton
                    key={m}
                    testID={"btn-mode-" + m}
                    size="sm"
                    variant={same ? "primary" : "secondary"}
                    label={modeLabel(m)}
                    lockIcon={same ? "check" : "lock"}
                    locked={block || undefined}
                    style={styles.flex}
                    onPress={() => execute("facMode", { branch, mode: m })}
                  />
                );
              })}
            </View>
            <Txt variant="small" color={color.muted}>{modeHint(row.mode)}</Txt>
          </Panel>
          <Panel kind="inset" title={o.fac.staffTitle} testID="fac-staff">
            <View style={styles.btnRow}>
              {STAFF_LEVELS.map((s) => {
                const block = staffBlock(g, branch, s);
                return (
                  <GameButton
                    key={s}
                    testID={"btn-staff-" + s}
                    size="sm"
                    variant={row.staff === s ? "primary" : "secondary"}
                    label={o.fac.staffLabel(s)}
                    lockIcon={row.staff === s ? "check" : "lock"}
                    locked={block || undefined}
                    style={styles.flex}
                    onPress={() => execute("facStaff", { branch, qty: s })}
                  />
                );
              })}
            </View>
            <Txt variant="small" color={color.muted}>{o.fac.staffHint}</Txt>
          </Panel>
          <GameButton
            testID="btn-fac-toggle"
            size="md"
            variant={row.closed ? "primary" : "secondary"}
            icon={row.closed ? "unlock" : "lock"}
            label={row.closed ? o.fac.open : o.fac.close}
            sub={row.closed ? o.fac.openSub : o.fac.closeSub}
            locked={row.exists ? undefined : o.fac.noFacility}
            onPress={() => execute(row.closed ? "facOpen" : "facClose", { branch })}
          />

          <Section title={o.fac.buildsTitle} hint={o.fac.buildSlots(buildSlotsLeft(g)) + " · " + o.common.hour} />
          {builds.length ? (
            <Panel kind="inset" testID="fac-builds">
              {builds.map((b, i) => (
                <Row key={b.id} label={b.title + (b.sub ? " · " + b.sub : "")} value={b.leftText} icon="time" last={i === builds.length - 1} />
              ))}
            </Panel>
          ) : (
            <Note icon="info">{o.fac.buildsEmpty}</Note>
          )}

          {groups.map((grp) => (
            <View key={grp.id} style={{ gap: space.md }}>
              <Section title={grp.title} hint={grp.id === "yatirim" ? o.fac.expHint : undefined} />
              {exps.filter((e) => e.group === grp.id).map((e) => (
                <ExpansionCard key={e.id} e={e} branch={branch} onSell={() => setSell({ branch, exp: e.id })} />
              ))}
            </View>
          ))}
        </>
      )}

      <Sheet visible={!!sell} onClose={() => setSell(null)} title={o.fac.sellTitle} icon="alert" testID="sheet-exp-sell">
        {sell && refund ? (
          <>
            <Txt variant="body" color={color.textDim}>{o.fac.sellText(sellName, money(refund.back), money(refund.loss))}</Txt>
            <GameButton
              testID="btn-expsell-confirm"
              variant="danger"
              size="md"
              icon="alert"
              label={o.fac.sellConfirm}
              onPress={() => {
                const r = execute("expSell", { branch: sell.branch, exp: sell.exp });
                setSell(null);
                return r;
              }}
            />
            <GameButton testID="btn-expsell-cancel" variant="ghost" size="md" label={o.common.cancel} onPress={() => { setSell(null); }} />
          </>
        ) : null}
      </Sheet>
    </Screen>
  );
}

function ExpansionCard({ e, branch, onSell }: { e: ExpRow; branch: Branch; onSell: () => void }) {
  const { execute } = useAtolye();
  const delta = e.capDelta === 0 ? "±0" : (e.capDelta > 0 ? "+" : "−") + count(Math.abs(e.capDelta));
  return (
    <Panel kind="inset" testID={"exp-" + e.id} title={e.name} right={<Pill text={o.common.level(e.lv, e.max)} tone={e.maxed ? "good" : "neutral"} icon={e.maxed ? "check" : undefined} />}>
      <Txt variant="small" color={color.muted}>{e.effect}</Txt>
      {e.maxed ? (
        <Note icon="check" tone="good">{o.common.maxed}</Note>
      ) : (
        <>
          <Row label={o.fac.cost} value={money(e.cost)} />
          <Row label={o.fac.buildTime} value={o.common.periods(e.time)} />
          <Row label={o.fac.capEffect} value={e.capDelta === 0 ? o.common.none : o.fac.capEffectVal(count(e.capBefore), count(e.capAfter), delta)} />
          <Row label={o.fac.slots} value={e.slots ? o.fac.slotsNeed(e.slots) : o.fac.slotsNone} />
          <Row label={o.fac.opex} value={moneyShort(e.opex) + o.common.perPeriod} />
          <Row label={o.fac.profitEst} value={moneyShort(e.profit, { sign: true }) + o.common.perPeriod} tone={e.profit > 0 ? "good" : e.profit < 0 ? "bad" : "neutral"} />
          <Row label={o.fac.payback} value={e.payback ? o.fac.paybackVal(e.payback) : o.fac.paybackNone} last />
        </>
      )}
      {e.pending ? <Note icon="time" tone="accent">{e.pending.leftText}</Note> : null}
      <GameButton
        testID={"btn-exp-" + e.id}
        size="md"
        icon="plus"
        lockIcon={e.maxed ? "check" : "lock"}
        label={o.fac.expBuild}
        sub={e.maxed ? undefined : money(e.cost)}
        successLabel={o.fac.done}
        locked={e.maxed ? o.common.maxed : e.block || undefined}
        onPress={() => execute("expBuild", { branch, exp: e.id })}
      />
      {e.lv > 0 ? (
        <GameButton testID={"btn-expsell-" + e.id} size="sm" variant="ghost" label={o.fac.sell} sub={o.fac.sellSub(moneyShort(e.refund))} locked={e.sellBlock || undefined} onPress={() => { onSell(); return "dialog"; }} />
      ) : null}
    </Panel>
  );
}

function Gate() {
  return (
    <Screen title={o.fac.title} overline={o.fac.overline} back={ROUTES.corp} testID="screen-facilities">
      <Empty icon="lock" title={o.gate.title} text={o.gate.text} />
      <GameButton testID="btn-gate-corp" size="md" label={o.gate.go} icon="office" onPress={() => { router.navigate(ROUTES.corp as never); return "dialog"; }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { gap: space.sm, paddingVertical: space.xs },
  stat: { flexBasis: "47%", flexGrow: 1 },
  btnRow: { flexDirection: "row", gap: space.sm },
  flex: { flex: 1 },
});

// Rakipler: sektör seçici, pazar payı yığılmış çubuğu ve 16 rakip kartı (kapasite, kalite, strateji, değer, pay fiyatı,
// sıkıntı rozeti, büyüme eğilimi). Pay al/sat (güncel fiyatla), devralma teklifi (fiyat seçimi, karşı fiyat, kalan deneme).
// Rakibin gizli rezervasyon fiyatı hiçbir yerde gösterilmez. Mantık src/screens/empireGroup.ts'de.
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useAtolye } from "../src/session";
import { Screen } from "../src/design/Screen";
import { Chip, Empty, GameButton, Note, Panel, Pill, Row, Section, Sheet, Stepper, Txt } from "../src/design/components";
import { StackedBar, chartColor } from "../src/design/charts";
import { count, moneyShort } from "../src/design/format";
import { color, space } from "../src/design/tokens";
import { ROUTES } from "../src/game/advisor";
import { branchIds, branchNames, type Branch } from "../src/production/data";
import type { RivalId } from "../src/empire/data";
import {
  rivalRows,
  sectorShare,
  STAKE_QTY,
  stakeQuoteFor,
  takeoverInfo,
  takeoverLevels,
  takeoverOutcome,
  type RivalRow,
  type ShareSeg,
  type TakeoverPending,
} from "../src/screens/empireGroup";
import { facilityBranches, bpsPct } from "../src/screens/empireOps";
import { Gate, HeaderPanel, LinkRow } from "../src/screens/groupParts";
import { corpGroup as o } from "../src/i18n/corpGroup";

const RIVAL_COLORS = [color.tech, color.orange, color.accentHi, color.muted, color.faint, color.goodDeep];
type SheetState = { kind: "buy" | "sell" | "takeover"; id: RivalId } | null;

export default function Rivals() {
  const { g, now, execute } = useAtolye();
  const mine = facilityBranches(g);
  const [pick, setPick] = useState<Branch | "all">(mine[0] ?? "furniture");
  const [sheet, setSheet] = useState<SheetState>(null);
  const [qtyIdx, setQtyIdx] = useState(0);
  const [bid, setBid] = useState<Record<string, number>>({});
  const [pend, setPend] = useState<TakeoverPending | null>(null);
  if (!g.corp.on) return <Gate title={o.rivals.title} overline={o.rivals.overline} testID="screen-rivals" />;
  const rows = rivalRows(g, now, pick);
  const share = pick === "all" ? null : sectorShare(g, pick);
  const outcome = pend ? takeoverOutcome(g, now, pend) : "pending";
  const cur = sheet ? rows.find((r) => r.id === sheet.id) ?? rivalRows(g, now, "all").find((r) => r.id === sheet.id) : undefined;
  const qty = STAKE_QTY[qtyIdx];
  const stake = sheet && sheet.kind !== "takeover" ? stakeQuoteFor(g, sheet.id, qty, sheet.kind, now) : null;
  const lv = sheet && sheet.kind === "takeover" ? takeoverLevels(g, sheet.id, now) : null;
  const bi = lv && sheet ? Math.min(lv.prices.length - 1, bid[sheet.id] ?? lv.start) : 0;
  const price = lv ? lv.prices[bi] : 0;
  const info = sheet && sheet.kind === "takeover" ? takeoverInfo(g, now, sheet.id, price) : null;
  const close = () => setSheet(null);
  const colorOf = (s: ShareSeg, i: number) => (s.kind === "own" ? chartColor.own : s.kind === "subs" ? color.gold : s.kind === "gap" ? color.line : RIVAL_COLORS[i % RIVAL_COLORS.length]);
  return (
    <Screen title={o.rivals.title} overline={o.rivals.overline} back={ROUTES.corp} testID="screen-rivals">
      <HeaderPanel overline={o.rivals.heroOverline} />

      <Section title={o.rivals.pickTitle} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rowScroll} testID="rival-sectors">
        <View testID="rival-sector-all"><Chip label={o.rivals.all} active={pick === "all"} onPress={() => setPick("all")} /></View>
        {branchIds.map((b) => (
          <View key={b} testID={"rival-sector-" + b}><Chip label={branchNames[b]} active={pick === b} onPress={() => setPick(b)} icon={mine.includes(b) ? "factory" : undefined} /></View>
        ))}
      </ScrollView>

      {share ? (
        <Panel kind="inset" title={o.rivals.shareTitle} overline={branchNames[pick as Branch]} testID="rival-share" right={<Pill text={bpsPct(share.mine, 1)} tone={share.mine > 0 ? "good" : "neutral"} icon="sector" />}>
          {share.segments.length ? (
            <StackedBar testID="rival-share-bar" label={share.label} segments={share.segments.map((s, i) => ({ id: s.id, label: s.label, value: s.value, color: colorOf(s, i), valueText: count(s.value) }))} />
          ) : (
            <Note icon="info">{o.rivals.shareEmpty}</Note>
          )}
          <Row label={o.rivals.demand} value={count(share.demand)} last />
        </Panel>
      ) : null}

      {pend && outcome !== "pending" ? (
        <Note icon={outcome === "won" ? "check" : outcome === "counter" ? "info" : "alert"} tone={outcome === "won" ? "good" : outcome === "counter" ? "accent" : "bad"}>
          {outcome === "won" ? o.rivals.outWon : outcome === "counter" ? o.rivals.outCounter : o.rivals.outRefused}
        </Note>
      ) : null}
      <Section title={o.rivals.listTitle(rows.length)} hint={o.rivals.listHint} />
      {rows.map((r) => (
        <RivalCard key={r.id} r={r} onSheet={(kind) => { setQtyIdx(0); setSheet({ kind, id: r.id }); }} />
      ))}

      <Sheet visible={!!sheet && !!cur} onClose={close} title={sheet ? o.rivals.sheetTitle[sheet.kind] : ""} icon="sector" testID="sheet-rival">
        {sheet && cur ? (
          <>
            <Txt variant="body" color={color.textDim}>{cur.name + " · " + cur.branchName}</Txt>
            {stake ? (
              <>
                <View style={styles.chips} testID="stake-qty">
                  {STAKE_QTY.map((q, i) => (
                    <View key={q} testID={"stake-qty-" + i}><Chip label={o.rivals.stakePct(q / 10_000)} active={qtyIdx === i} onPress={() => setQtyIdx(i)} /></View>
                  ))}
                </View>
                <Row label={sheet.kind === "buy" ? o.rivals.askPrice : o.rivals.bidPrice} value={moneyShort(stake.price)} />
                <Row label={o.rivals.stakeTotal} value={moneyShort(stake.total)} strong last />
                <Note icon="info">{sheet.kind === "buy" ? o.rivals.buyNote : o.rivals.sellNote}</Note>
                <GameButton
                  testID="btn-stake-confirm"
                  size="md"
                  icon="check"
                  label={sheet.kind === "buy" ? o.rivals.buyConfirm : o.rivals.sellConfirm}
                  locked={stake.block || undefined}
                  onPress={() => {
                    const r = execute(sheet.kind === "buy" ? "stakeBuy" : "stakeSell", { rival: sheet.id, qty: stake.qty ?? qty, quote: stake.price });
                    close();
                    return r;
                  }}
                />
              </>
            ) : null}
            {lv && info ? (
              <>
                <Row label={o.rivals.sharePrice} value={moneyShort(cur.pps)} />
                <Stepper label={o.rivals.bidLabel} value={bi} min={0} max={lv.prices.length - 1} format={(i) => moneyShort(lv.prices[i]) + " (%" + lv.pcts[i] + ")"} onChange={(v) => setBid({ ...bid, [sheet.id]: v })} />
                <Row label={o.rivals.takeTotal} value={moneyShort(info.total)} strong />
                <Row label={o.rivals.triesLeft} value={o.rivals.triesVal(info.triesLeft)} tone={info.triesLeft ? "neutral" : "bad"} last />
                {info.counter ? <Note icon="info" tone="accent">{o.rivals.counterNote(moneyShort(info.counter.price), moneyShort(info.counter.total), info.counter.left)}</Note> : null}
                <Note icon="info">{o.rivals.takeNote}</Note>
                <GameButton
                  testID="btn-take-confirm"
                  size="md"
                  icon="check"
                  label={o.rivals.takeConfirm}
                  sub={moneyShort(price) + o.rivals.perShare}
                  locked={info.block || undefined}
                  onPress={() => {
                    const r = execute("takeover", { rival: sheet.id, price });
                    setPend({ rival: sheet.id, tries: cur.tries });
                    close();
                    return r;
                  }}
                />
                {info.counter ? (
                  <GameButton
                    testID="btn-take-counter"
                    size="md"
                    variant="secondary"
                    icon="check"
                    label={o.rivals.acceptCounter}
                    sub={moneyShort(info.counter.price) + o.rivals.perShare}
                    locked={takeoverInfo(g, now, sheet.id, info.counter.price).block || undefined}
                    onPress={() => {
                      const r = execute("takeover", { rival: sheet.id, price: info.counter!.price });
                      setPend({ rival: sheet.id, tries: cur.tries });
                      close();
                      return r;
                    }}
                  />
                ) : null}
              </>
            ) : null}
            <GameButton testID="btn-rival-cancel" size="md" variant="ghost" label={o.common.cancel} onPress={() => { close(); return "dialog"; }} />
          </>
        ) : null}
      </Sheet>
    </Screen>
  );
}

function RivalCard({ r, onSheet }: { r: RivalRow; onSheet: (k: "buy" | "sell" | "takeover") => void }) {
  const indep = r.status === "bagimsiz";
  return (
    <Panel
      kind={r.status === "bagli" ? "gold" : r.distressed ? "danger" : "plate"}
      testID={"rival-" + r.id}
      overline={r.branchName + " · " + r.strategy}
      title={r.name}
      right={r.distressed ? <Pill text={o.rivals.distressed} tone="bad" icon="alert" /> : <Pill text={o.rivals.status[r.status]} tone={r.status === "bagli" ? "gold" : "neutral"} />}
    >
      <Row label={o.rivals.cap} value={o.rivals.capVal(count(r.cap))} />
      <Row label={o.rivals.quality} value={String(r.q)} />
      <Row label={o.rivals.value} value={moneyShort(r.value)} />
      <Row label={o.rivals.sharePrice} value={moneyShort(r.pps)} />
      <Row label={o.rivals.marketShare} value={bpsPct(r.share, 1)} />
      <Row label={o.rivals.trend} value={r.trendText} tone={r.trend === "up" ? "good" : r.trend === "down" ? "bad" : "neutral"} />
      <Row label={o.rivals.profit12} value={moneyShort(r.profit12, { sign: true })} tone={r.profit12 > 0 ? "good" : r.profit12 < 0 ? "bad" : "neutral"} last={!r.own && !r.counter} />
      {r.own > 0 ? <Row label={o.rivals.ownStake} value={r.ownPct} last={!r.counter} /> : null}
      {r.counter ? <Note icon="info" tone="accent">{o.rivals.counterShort(moneyShort(r.counter.price), r.counter.left)}</Note> : null}
      {indep ? (
        <>
          <View style={styles.btnRow}>
            <GameButton testID={"btn-stake-buy-" + r.id} size="sm" variant="secondary" icon="plus" label={o.rivals.buy} locked={r.stakeBuyBlock || undefined} style={styles.flex} onPress={() => { onSheet("buy"); return "dialog"; }} />
            <GameButton testID={"btn-stake-sell-" + r.id} size="sm" variant="secondary" icon="minus" label={o.rivals.sell} locked={r.own > 0 ? undefined : o.rivals.noStake} lockIcon="info" style={styles.flex} onPress={() => { onSheet("sell"); return "dialog"; }} />
          </View>
          <GameButton testID={"btn-take-" + r.id} size="md" icon="crown" label={o.rivals.take} sub={o.rivals.takeSub} locked={r.takeBlock || undefined} onPress={() => { onSheet("takeover"); return "dialog"; }} />
        </>
      ) : r.status === "bagli" ? (
        <LinkRow testID={"rival-holding-" + r.id} icon="office" title={o.rivals.toHolding} path={ROUTES.holding} />
      ) : (
        <Empty icon="info" title={o.rivals.merged} text={o.rivals.mergedText} />
      )}
    </Panel>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.sm, paddingVertical: space.xs },
  rowScroll: { gap: space.sm, paddingVertical: space.xs },
  btnRow: { flexDirection: "row", gap: space.sm },
  flex: { flex: 1 },
});

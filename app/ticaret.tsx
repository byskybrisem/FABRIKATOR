// Kurumsal ticaret: müşteri teklifleri (tür rozeti, miktar, süre, fiyat, ceza) ve KABUL ÖNCESİ RİSK ÖNİZLEMESİ
// (kullanım, beklenen eksik ve ceza, işletme sermayesi, lojistik, karar rengi); bir kez karşı teklif, ihale fiyat teklifi
// (Stepper), aktif sözleşmeler, ihracat pazarları (kur etkisi dahil) ve sertifikalar. Mantık src/screens/empireGroup.ts'de.
// İhalede rakibin teklifi ve müşterinin karşı teklif tavanı gösterilmez.
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useAtolye } from "../src/session";
import { Screen } from "../src/design/Screen";
import { Empty, GameButton, Meter, Note, Panel, Pill, Row, Section, Sheet, Stepper, Txt } from "../src/design/components";
import { count, moneyShort } from "../src/design/format";
import { color, space } from "../src/design/tokens";
import { ROUTES } from "../src/game/advisor";
import {
  certRows,
  contractRows,
  fxEffect,
  marketRows,
  offerOutcome,
  offerRows,
  tenderBlock,
  tenderLevels,
  type ContractRow,
  type MarketRow,
  type OfferPending,
  type OfferRow,
} from "../src/screens/empireGroup";
import { Gate, HeaderPanel } from "../src/screens/groupParts";
import { corpGroup as o } from "../src/i18n/corpGroup";

type SheetState = { kind: "accept" | "counter" | "tender"; id: string } | null;

export default function Trade() {
  const { g, now, execute } = useAtolye();
  const [sheet, setSheet] = useState<SheetState>(null);
  const [bids, setBids] = useState<Record<string, number>>({});
  const [pend, setPend] = useState<OfferPending | null>(null);
  if (!g.corp.on) return <Gate title={o.trade.title} overline={o.trade.overline} testID="screen-trade" />;
  const offers = offerRows(g);
  const contracts = contractRows(g);
  const markets = marketRows(g, now);
  const certs = certRows(g);
  const fx = fxEffect(g, now);
  const outcome = pend ? offerOutcome(g, pend) : "pending";
  const cur = sheet ? offers.find((x) => x.id === sheet.id) : undefined;
  const levels = sheet && sheet.kind === "tender" ? tenderLevels(g, sheet.id) : null;
  const bidIdx = levels && sheet ? Math.min(levels.prices.length - 1, bids[sheet.id] ?? levels.start) : 0;
  const bidPrice = levels ? levels.prices[bidIdx] : 0;
  const bidBlock = sheet && sheet.kind === "tender" ? tenderBlock(g, sheet.id, bidPrice) : "";
  const close = () => setSheet(null);
  return (
    <Screen title={o.trade.title} overline={o.trade.overline} back={ROUTES.corp} testID="screen-trade">
      <HeaderPanel overline={o.trade.heroOverline} />

      <Section title={o.trade.offersTitle} hint={o.trade.offersHint} />
      {pend && outcome !== "pending" ? (
        <Note icon={outcome === "accepted" ? "check" : "alert"} tone={outcome === "accepted" ? "good" : "bad"}>
          {outcome === "accepted" ? (pend.kind === "tender" ? o.trade.tenderWon : o.trade.counterAccepted) : pend.kind === "tender" ? o.trade.tenderLost : o.trade.counterRefused}
        </Note>
      ) : null}
      {offers.length ? offers.map((x) => <OfferCard key={x.id} x={x} onSheet={(kind) => setSheet({ kind, id: x.id })} onDecline={() => execute("offerDecline", { id: x.id })} />) : <Empty icon="orders" title={o.trade.offersEmpty} text={o.trade.offersEmptyText} />}

      <Section title={o.trade.contractsTitle} hint={o.trade.contractsHint} />
      {contracts.length ? contracts.map((c) => <ContractCard key={c.id} c={c} />) : <Empty icon="task" title={o.trade.contractsEmpty} text={o.trade.contractsEmptyText} />}

      <Section title={o.trade.marketsTitle} hint={o.trade.marketsHint} />
      <Panel kind="inset" title={o.trade.fxTitle} testID="trade-fx" right={<Pill text={fx.text} tone={fx.tone} icon="exchange" />}>
        <Txt variant="small" color={color.textDim}>{fx.note}</Txt>
      </Panel>
      {markets.map((m) => <MarketCard key={m.id} m={m} />)}

      <Section title={o.trade.certsTitle} hint={o.trade.certsHint} />
      {certs.map((c) => (
        <Panel key={c.id} kind="inset" testID={"cert-" + c.id} title={c.name} right={<Pill text={c.owned ? o.trade.certOwned : o.common.tierShort(c.tier)} tone={c.owned ? "good" : "neutral"} icon={c.owned ? "check" : "lock"} />}>
          <Txt variant="small" color={color.muted}>{c.effect}</Txt>
          <Row label={o.trade.certPrice} value={moneyShort(c.price)} />
          <Row label={o.trade.certUpkeep} value={moneyShort(c.upkeep) + o.common.perPeriod} last />
          <GameButton testID={"btn-cert-" + c.id} size="md" icon="shield" label={o.trade.certBuy} sub={moneyShort(c.price)} successLabel={o.common.done} lockIcon={c.owned ? "check" : "lock"} locked={c.owned ? o.trade.certOwned : c.block || undefined} onPress={() => execute("certBuy", { cert: c.id })} />
        </Panel>
      ))}

      <Sheet visible={!!sheet && !!cur} onClose={close} title={sheet ? o.trade.sheetTitle[sheet.kind] : ""} icon="orders" testID="sheet-offer">
        {sheet && cur ? (
          <>
            <Txt variant="body" color={color.textDim}>{cur.client + " · " + cur.branchName}</Txt>
            {cur.risk ? <Note icon={cur.risk.verdict === "guvenli" ? "check" : "alert"} tone={cur.risk.tone}>{cur.risk.title + ". " + cur.risk.text}</Note> : null}
            {sheet.kind === "accept" ? <Row label={o.trade.price} value={moneyShort(cur.price)} last /> : null}
            {sheet.kind === "counter" ? (
              <>
                <Row label={o.trade.counterPrice} value={moneyShort(cur.counterPrice)} last />
                <Note icon="info" tone="accent">{o.trade.counterRisk}</Note>
              </>
            ) : null}
            {sheet.kind === "tender" && levels ? (
              <>
                <Row label={o.trade.tenderRef} value={moneyShort(levels.ref)} />
                <Row label={o.trade.tenderFloor} value={moneyShort(levels.floor)} />
                <Stepper label={o.trade.tenderBid} value={bidIdx} min={0} max={levels.prices.length - 1} format={(i) => moneyShort(levels.prices[i])} onChange={(v) => setBids({ ...bids, [sheet.id]: v })} />
                <Note icon="info" tone="accent">{o.trade.tenderRisk}</Note>
              </>
            ) : null}
            <GameButton
              testID="btn-offer-confirm"
              size="md"
              icon="check"
              label={o.trade.confirm[sheet.kind]}
              locked={sheet.kind === "tender" ? bidBlock || undefined : sheet.kind === "counter" ? cur.counterBlock || undefined : cur.block || undefined}
              onPress={() => {
                const c0 = g.corp.contracts.length;
                const r = sheet.kind === "accept" ? execute("offerAccept", { id: sheet.id }) : sheet.kind === "counter" ? execute("offerCounter", { id: sheet.id }) : execute("tenderBid", { id: sheet.id, price: bidPrice });
                if (sheet.kind !== "accept") setPend({ id: sheet.id, kind: sheet.kind === "tender" ? "tender" : "counter", contracts: c0 });
                close();
                return r;
              }}
            />
            <GameButton testID="btn-offer-cancel" size="md" variant="ghost" label={o.common.cancel} onPress={() => { close(); return "dialog"; }} />
          </>
        ) : null}
      </Sheet>
    </Screen>
  );
}

function OfferCard({ x, onSheet, onDecline }: { x: OfferRow; onSheet: (k: "accept" | "counter" | "tender") => void; onDecline: () => ReturnType<ReturnType<typeof useAtolye>["execute"]> }) {
  return (
    <Panel kind={x.tender ? "tech" : "plate"} testID={"offer-" + x.id} overline={x.kindLabel} title={x.client} right={<Pill text={x.kindLabel} tone={x.tone} icon={x.tender ? "star" : "orders"} />}>
      <Row label={o.trade.branch} value={x.branchName} />
      <Row label={o.trade.qty} value={x.qtyText} />
      <Row label={o.trade.period} value={o.common.periods(x.periods)} />
      <Row label={o.trade.price} value={moneyShort(x.price) + o.trade.perPiece} />
      <Row label={o.trade.penalty} value={x.penaltyPct} />
      {x.minRep > 0 ? <Row label={o.trade.minRep} value={String(x.minRep)} /> : null}
      {x.certName ? <Row label={o.trade.cert} value={x.certName} /> : null}
      {x.marketName ? <Row label={o.trade.market} value={x.marketName} /> : null}
      <Row label={o.trade.expires} value={o.common.periods(x.left)} last />
      {x.risk ? (
        <Panel kind={x.risk.verdict === "guvenli" ? "gold" : x.risk.verdict === "riskli" ? "accent" : "danger"} testID={"risk-" + x.id} title={o.trade.riskTitle} right={<Pill text={x.risk.title} tone={x.risk.tone} icon={x.risk.verdict === "guvenli" ? "check" : "alert"} />}>
          {x.risk.lines.map((l, i) => <Row key={l.key} label={l.label} value={l.value} tone={l.tone} last={i === x.risk!.lines.length - 1} />)}
          <Note icon={x.risk.verdict === "guvenli" ? "check" : "alert"} tone={x.risk.tone}>{x.risk.text}</Note>
        </Panel>
      ) : null}
      {x.block ? <Note icon="lock" tone="accent">{x.block}</Note> : null}
      {x.tender ? (
        <GameButton testID={"btn-tender-" + x.id} size="md" icon="star" label={o.trade.tenderBtn} sub={o.trade.tenderBtnSub} locked={x.block || undefined} onPress={() => { onSheet("tender"); return "dialog"; }} />
      ) : (
        <>
          <GameButton testID={"btn-accept-" + x.id} size="md" icon="check" label={o.trade.acceptBtn} sub={moneyShort(x.price) + o.trade.perPiece} locked={x.block || undefined} onPress={() => { onSheet("accept"); return "dialog"; }} />
          <View style={styles.btnRow}>
            <GameButton testID={"btn-counter-" + x.id} size="sm" variant="secondary" icon="arrowUp" label={o.trade.counterBtn} sub={moneyShort(x.counterPrice)} lockIcon={x.countered ? "check" : "lock"} locked={x.countered ? o.trade.counterUsed : x.counterBlock || undefined} style={styles.flex} onPress={() => { onSheet("counter"); return "dialog"; }} />
            <GameButton testID={"btn-decline-" + x.id} size="sm" variant="ghost" icon="close" label={o.trade.declineBtn} style={styles.flex} onPress={onDecline} />
          </View>
        </>
      )}
    </Panel>
  );
}

function ContractCard({ c }: { c: ContractRow }) {
  const pct = Math.round(c.progress * 100);
  return (
    <Panel kind="inset" testID={"contract-" + c.id} overline={c.kindLabel} title={c.client} right={<Pill text={o.trade.leftPeriods(c.left)} tone={c.short > 0 ? "bad" : "neutral"} icon="time" />}>
      <Meter value={c.progress} tone={c.short > 0 ? "bad" : "good"} ticks={0} height={6} label={o.trade.progressLabel(c.client, pct)} />
      <Row label={o.trade.branch} value={c.branchName} />
      <Row label={o.trade.quota} value={o.trade.perPeriodPieces(count(c.quota))} />
      <Row label={o.trade.price} value={moneyShort(c.price) + o.trade.perPiece} />
      <Row label={o.trade.delivered} value={count(c.delivered)} />
      <Row label={o.trade.short} value={count(c.short)} tone={c.short > 0 ? "bad" : "good"} last />
    </Panel>
  );
}

function MarketCard({ m }: { m: MarketRow }) {
  const { execute } = useAtolye();
  return (
    <Panel kind={m.entered ? "gold" : "inset"} testID={"market-" + m.id} title={m.name} right={<Pill text={m.entered ? o.trade.marketIn : o.common.tierShort(m.tier)} tone={m.entered ? "good" : "neutral"} icon={m.entered ? "check" : "lock"} />}>
      <Row label={o.trade.marketPrice} value={"%" + m.priceP} />
      <Row label={o.trade.marketFreight} value={"%" + m.freightP} />
      <Row label={o.trade.marketTariff} value={"%" + m.tariffP} />
      <Row label={o.trade.marketDemand} value={"%" + m.demandP} last={!m.entered && !m.certName} />
      {m.certName ? <Row label={o.trade.marketCert} value={m.certName} last={!m.entered} /> : null}
      {m.entered ? (
        m.branches.length ? (
          m.branches.map((b) => (
            <View key={b.branch} testID={"market-" + m.id + "-" + b.branch} accessible accessibilityLabel={o.trade.marketBranchLabel(b.name, count(b.demand), moneyShort(b.price), moneyShort(b.freight), moneyShort(b.tariff), moneyShort(b.net))} style={styles.branch}>
              <Txt variant="bodyStrong">{b.name}</Txt>
              <Txt variant="small" color={color.muted}>{o.trade.marketBranchLine(count(b.demand), moneyShort(b.price), moneyShort(b.freight), moneyShort(b.tariff))}</Txt>
              <Txt variant="small" color={b.net > 0 ? color.good : color.bad}>{o.trade.marketNet(moneyShort(b.net))}</Txt>
            </View>
          ))
        ) : (
          <Note icon="info">{o.trade.marketNoBranch}</Note>
        )
      ) : (
        <GameButton testID={"btn-market-" + m.id} size="md" icon="unlock" label={o.trade.marketEnter} sub={moneyShort(m.entry)} successLabel={o.common.done} locked={m.block || undefined} onPress={() => execute("marketEnter", { market: m.id })} />
      )}
    </Panel>
  );
}

const styles = StyleSheet.create({
  btnRow: { flexDirection: "row", gap: space.sm },
  flex: { flex: 1 },
  branch: { gap: 2, paddingVertical: space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.line },
});

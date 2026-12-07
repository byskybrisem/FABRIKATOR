// İkinci el makine pazarı: günlük ilanlar, ekspertiz, doğrudan alım (kuponlu), karşılaştırma ve sıra tabanlı ihale.
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useAtolye } from "../src/session";
import { Screen } from "../src/design/Screen";
import { Chip, Empty, GameButton, Meter, Note, Panel, Pill, Row, Section, Sheet, Txt } from "../src/design/components";
import { moneyShort } from "../src/design/format";
import { color, space } from "../src/design/tokens";
import { ROUTES } from "../src/game/advisor";
import { compareRows, marketView, type ListingView } from "../src/screens/activities";
import { activities as o } from "../src/i18n/activities";

export default function UsedMarket() {
  const { g, now, execute } = useAtolye();
  const m = marketView(g, now);
  const [auctionOpen, setAuctionOpen] = useState(false);
  const [cmp, setCmp] = useState(false);
  const [pick, setPick] = useState<string[]>([]);
  const [voucher, setVoucher] = useState<string[]>([]);
  const all = m.auction ? [...m.listings, m.auction.listing] : m.listings;
  const toggle = (id: string) => setPick((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= 2 ? [p[1], id] : [...p, id]));
  const picked = pick.map((id) => all.find((l) => l.id === id)).filter((l): l is ListingView => !!l);
  const cr = compareRows(picked);
  const A = m.auction?.view;
  const act = (cmd: "actMarketInspect" | "actMarketBuy", id: string, voucherOn = false) =>
    execute(cmd, { act: voucherOn ? { id, voucher: 1 } : { id } });

  if (!all.length) {
    return (
      <Screen title={o.market.title} overline={o.market.overline} back={ROUTES.events} testID="screen-pazar">
        <Empty icon="lock" title={o.market.gateTitle} text={o.market.gateText} />
        <Note icon="lock" tone="accent">{o.market.gateReason(m.gate)}</Note>
      </Screen>
    );
  }
  return (
    <Screen title={o.market.title} overline={o.market.overline} back={ROUTES.events} testID="screen-pazar">
      <Panel kind="hero" overline={o.market.heroOverline} title={o.market.title} icon="market" right={<Pill text={o.market.voucher(m.vouchers)} tone={m.vouchers ? "gold" : "neutral"} icon="gift" />}>
        <Note icon="info">{o.market.voucherHint}</Note>
        <GameButton testID="btn-compare" size="md" variant="secondary" icon="level" label={o.market.compare} sub={o.market.comparePick} onPress={() => { setCmp(true); return "dialog"; }} />
      </Panel>

      <Section title={o.market.kindDirect} />
      {m.listings.map((l) => (
        <ListingCard
          key={l.id}
          l={l}
          picked={pick.includes(l.id)}
          onPick={() => toggle(l.id)}
          useVoucher={voucher.includes(l.id)}
          onVoucher={() => setVoucher((v) => (v.includes(l.id) ? v.filter((x) => x !== l.id) : [...v, l.id]))}
          onInspect={() => act("actMarketInspect", l.id)}
          onBuy={() => act("actMarketBuy", l.id, voucher.includes(l.id) && l.voucherOk)}
        />
      ))}

      {m.auction ? (
        <>
          <Section title={o.market.auctionTitle} hint={o.market.auctionHint} />
          <ListingCard l={m.auction.listing} picked={pick.includes(m.auction.listing.id)} onPick={() => toggle(m.auction!.listing.id)} auction />
          <GameButton
            testID="btn-auction-open"
            size="md"
            icon="trophy"
            label={A?.done ? (A.won ? o.market.won : o.market.lost) : o.market.auctionOpenBtn}
            sub={A ? moneyShort(A.bid) : undefined}
            onPress={() => { setAuctionOpen(true); return "dialog"; }}
          />
        </>
      ) : null}

      <Sheet visible={auctionOpen && !!A} onClose={() => setAuctionOpen(false)} title={o.market.auctionTitle} icon="trophy" testID="sheet-auction">
        {A ? (
          <>
            <Txt variant="body" color={color.textDim}>{o.market.sheetOverline + " · " + A.machine}</Txt>
            <Row label={o.market.currentBid} value={moneyShort(A.bid)} strong />
            <Row label={o.market.nextBid} value={moneyShort(A.nextBid)} />
            <Row label={o.market.leader} value={A.leader} tone={A.mine ? "good" : "neutral"} />
            <Row label={o.market.round} value={String(A.round)} last />
            {A.rivals.length ? <Section title={o.market.rivals} /> : null}
            {A.rivals.map((r) => (
              <View key={r.name} style={styles.rival} testID={"rival-" + r.name}>
                <Txt variant="bodyStrong" style={{ flex: 1 }} numberOfLines={1}>{r.name}</Txt>
                <Pill text={r.styleLabel} tone="tech" />
                <Pill text={r.out ? o.market.rivalOut : r.leading ? o.market.leader : o.market.rivalIn} tone={r.out ? "neutral" : r.leading ? "bad" : "accent"} />
              </View>
            ))}
            {A.done ? <Note icon={A.won ? "check" : "info"} tone={A.won ? "good" : "neutral"}>{A.won ? o.market.won : o.market.lost}</Note> : <Note icon="info">{o.market.waitHint}</Note>}
            <GameButton testID="btn-bid" size="md" icon="plus" label={o.market.bid} sub={moneyShort(A.nextBid)} locked={A.bidBlock || undefined} lockIcon={A.done ? "info" : "lock"} onPress={() => execute("actBid", { act: { id: A.id } })} />
            <View style={styles.btnRow}>
              <GameButton testID="btn-wait" size="md" variant="secondary" icon="time" label={o.market.wait} locked={!A.started ? o.market.bid : A.done ? o.market.lost : undefined} lockIcon="info" style={styles.flex} onPress={() => execute("actWait", { act: { id: A.id } })} />
              <GameButton testID="btn-withdraw" size="md" variant="danger" icon="close" label={o.market.withdraw} locked={!A.started ? o.market.bid : A.done ? o.market.lost : undefined} lockIcon="info" style={styles.flex} onPress={() => execute("actWithdraw", { act: { id: A.id } })} />
            </View>
            <GameButton testID="btn-auction-close" size="md" variant="ghost" label={o.market.close} onPress={() => { setAuctionOpen(false); return "dialog"; }} />
          </>
        ) : null}
      </Sheet>

      <Sheet visible={cmp} onClose={() => setCmp(false)} title={o.market.compareTitle} icon="level" testID="sheet-compare">
        <View style={styles.chips}>
          {all.map((l) => (
            <View key={l.id} testID={"cmp-" + l.id}><Chip label={l.machine + " · " + l.gradeLabel} active={pick.includes(l.id)} onPress={() => toggle(l.id)} /></View>
          ))}
        </View>
        <View style={styles.cmpRow}>
          <Txt variant="micro" color={color.muted} style={styles.cmpLabel}> </Txt>
          {cr.heads.map((h, i) => (
            <Txt key={h + i} variant="micro" color={color.accentHi} style={styles.cmpCell} numberOfLines={1}>{i === 0 ? h : (picked[i - 1]?.machine ?? h)}</Txt>
          ))}
        </View>
        {cr.rows.map((r) => (
          <View key={r.label} style={styles.cmpRow}>
            <Txt variant="small" color={color.muted} style={styles.cmpLabel}>{r.label}</Txt>
            {r.cells.map((c, i) => (
              <Txt key={i} variant="small" style={styles.cmpCell}>{c}</Txt>
            ))}
          </View>
        ))}
        <GameButton testID="btn-compare-close" size="md" variant="ghost" label={o.market.close} onPress={() => { setCmp(false); return "dialog"; }} />
      </Sheet>
    </Screen>
  );
}

type CardProps = {
  l: ListingView;
  picked: boolean;
  onPick: () => void;
  auction?: boolean;
  useVoucher?: boolean;
  onVoucher?: () => void;
  onInspect?: () => ReturnType<ReturnType<typeof useAtolye>["execute"]>;
  onBuy?: () => ReturnType<ReturnType<typeof useAtolye>["execute"]>;
};
function ListingCard({ l, picked, onPick, auction, useVoucher, onVoucher, onInspect, onBuy }: CardProps) {
  const price = useVoucher && l.voucherOk ? l.voucherPrice : l.price;
  return (
    <Panel
      kind={l.kind === "prestige" ? "gold" : auction ? "accent" : "plate"}
      testID={"listing-" + l.id}
      overline={l.kindLabel + " · " + o.market.tier + " " + l.tier}
      title={l.machine}
      right={<Pill text={l.gradeLabel} tone={l.gradeTone} icon="star" />}
    >
      <Row label={auction ? o.market.newPrice : o.market.price} value={auction ? moneyShort(l.newPrice) : moneyShort(price)} strong tone="accent" />
      {!auction ? <Row label={o.market.newPrice} value={moneyShort(l.newPrice) + " · " + o.market.priceVsNew(l.discountPct)} /> : null}
      <Meter value={l.condition} tone={l.condition > 0.7 ? "good" : l.condition > 0.5 ? "accent" : "bad"} label={o.market.condition} />
      <Row label={o.market.condition} value={"%" + Math.round(l.condition * 100)} />
      <Row label={o.market.life} value={o.market.lifeVal(l.life)} />
      <Row label={o.market.mods} value={l.mods} />
      <Row label={o.market.risk} value={l.riskText} />
      <Row label={o.market.defect} value={l.defectText} tone={l.defectTone} />
      <Row label={o.market.maintenance} value={moneyShort(l.maintenance)} last />
      <View style={styles.btnRow}>
        <Chip label={o.market.compare} active={picked} onPress={onPick} />
        {l.inspected ? <Pill text={o.market.inspected} tone="good" icon="check" /> : null}
        {l.bought ? <Pill text={o.market.bought} tone="gold" icon="check" /> : null}
      </View>
      {!auction && onInspect && onBuy ? (
        <>
          <GameButton
            testID={"btn-inspect-" + l.id}
            size="sm"
            variant="secondary"
            icon="research"
            label={l.inspected ? o.market.inspectDone : o.market.inspect}
            sub={l.inspected ? undefined : moneyShort(l.fee)}
            locked={l.inspected ? o.market.inspectDone : l.bought ? o.market.bought : undefined}
            lockIcon="info"
            onPress={onInspect}
          />
          {l.voucherOk && !l.bought ? <View testID={"voucher-" + l.id}><Chip label={o.market.useVoucher + " · " + moneyShort(l.voucherPrice)} active={!!useVoucher} onPress={onVoucher!} icon="gift" /></View> : null}
          <GameButton
            testID={"btn-buy-" + l.id}
            size="md"
            icon="money"
            label={useVoucher && l.voucherOk ? o.market.buyVoucher : o.market.buy}
            sub={moneyShort(price)}
            locked={l.bought ? o.market.bought : l.buyBlock || undefined}
            lockIcon={l.bought ? "info" : "lock"}
            onPress={onBuy}
          />
        </>
      ) : null}
    </Panel>
  );
}

const styles = StyleSheet.create({
  rival: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingVertical: 4 },
  btnRow: { flexDirection: "row", gap: space.sm, alignItems: "center", flexWrap: "wrap" },
  flex: { flex: 1 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  cmpRow: { flexDirection: "row", gap: space.sm, paddingVertical: 4 },
  cmpLabel: { width: 84 },
  cmpCell: { flex: 1 },
});

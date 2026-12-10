// Siparişler: açık sözleşmeler (teslim/ayırma) ve günün müşteri teklifleri.
import { View } from "react-native";
import { useAtolye } from "../src/session";
import { Screen } from "../src/design/Screen";
import { Empty, GameButton, Meter, Note, Panel, Pill, ProductArt, Section, Stat, StatGrid, Txt } from "../src/design/components";
import { money, moneyShort } from "../src/design/format";
import { color, space } from "../src/design/tokens";
import { ROUTES } from "../src/game/advisor";
import { liveops } from "../src/i18n/liveops";
import { available, counterPrice, customers, day, itemInfo, market, offerGain, MAX_ORDERS, PENALTY_PERCENT } from "../src/workshop";
import { screensA } from "../src/i18n/screensA.ts";

const a = screensA.siparisler;

export default function Orders() {
  const { g, now, execute } = useAtolye();
  /** Aynı adedin bugünkü toptan satışındaki tahmini net kazancı (sipariş tahminiyle aynı maliyet temeli). */
  const spot = (o: { product: string; qty: number }) => {
    const price = market(g, now, o.product).price * o.qty;
    const shipping = itemInfo(o.product).shippingPerUnit * o.qty;
    return offerGain(g, { product: o.product, qty: o.qty, price, shipping });
  };
  const today = day(g, now);
  const full = g.orders.length >= MAX_ORDERS;
  return (
    <Screen title={a.title} overline={a.overline} back={ROUTES.company} testID="screen-orders">
      <StatGrid>
        <Stat label={a.reputation} value={g.rep + " / 100"} tone="gold" icon="star" />
        <Stat label={a.delivered} value={String(g.delivered)} tone={g.delivered ? "good" : "neutral"} icon="truck" />
        <Stat label={a.openOrders} value={g.orders.length + " / " + MAX_ORDERS} icon="orders" />
      </StatGrid>

      <Section title={a.openSection} />
      {g.orders.length ? (
        g.orders.map((o) => {
          const r = itemInfo(o.product);
          const ready = o.reserved + available(g, o.product);
          const last = o.dueDay === today;
          return (
            <Panel key={o.id} kind={last ? "danger" : "plate"} overline={(o.special ? liveops.special + " · " : "") + customers[o.customer].name} title={a.orderTitle(o.qty, r.short)} right={<Pill text={last ? a.dueToday : a.dueDay(o.dueDay)} tone={last ? "bad" : "accent"} icon="time" />}>
              <View style={{ flexDirection: "row", gap: space.md, alignItems: "center" }}>
                <ProductArt id={o.product} size={56} />
                <View style={{ flex: 1, gap: 6 }}>
                  <Txt variant="h2" style={{ fontVariant: ["tabular-nums"] }}>{money(o.price)}</Txt>
                  <Meter value={Math.min(1, ready / o.qty)} tone="good" ticks={o.qty <= 20 ? o.qty : 10} label={a.readyStock} />
                  <Txt variant="small" color={color.muted}>
                    {a.readyLine(Math.min(ready, o.qty), o.qty, o.reserved)}
                  </Txt>
                </View>
              </View>
              {o.special ? <Pill text={liveops.special} tone="gold" icon="star" /> : null}
              <Note icon="alert" tone="accent">{a.penaltyNote(String(PENALTY_PERCENT))}</Note>
              <GameButton
                testID={"deliver-" + o.id}
                label={a.deliver}
                sub={a.deliverSub(moneyShort(o.price - Math.round(o.price * 0.05) - o.shipping), o.rep)}
                icon="truck"
                successLabel={a.deliveredDone}
                locked={ready < o.qty ? a.needMore(o.qty - ready, r.short) : undefined}
                onPress={() => execute("deliver", { id: o.id })}
              />
              {o.reserved < o.qty && available(g, o.product) > 0 ? (
                <GameButton label={a.reserve} variant="secondary" size="md" icon="crate" onPress={() => execute("reserve", { id: o.id })} />
              ) : null}
            </Panel>
          );
        })
      ) : (
        <Empty icon="orders" title={a.noOrdersTitle} text={a.noOrdersText} />
      )}

      <Section title={a.offersSection} hint={a.offersHint} />
      {g.offers.length ? (
        g.offers.map((o) => {
          const gain = offerGain(g, o);
          const r = itemInfo(o.product);
          return (
            <Panel key={o.id} overline={(o.special ? liveops.special + " · " : "") + customers[o.customer].name} title={a.orderTitle(o.qty, r.short)} right={<Pill text={o.special ? liveops.special : a.repPill(o.rep)} tone="gold" icon="star" />} testID={"offer-" + o.id}>
              <View style={{ flexDirection: "row", gap: space.md, alignItems: "center" }}>
                <ProductArt id={o.product} size={56} />
                <View style={{ flex: 1 }}>
                  <StatGrid>
                    <Stat label={a.offer} value={moneyShort(o.price)} tone="accent" />
                    <Stat label={a.estNet} value={moneyShort(gain, { sign: true })} tone={gain >= 0 ? "good" : "bad"} />
                  </StatGrid>
                </View>
              </View>
              {o.special ? <Note icon="star" tone="gold">{liveops.specialNote}</Note> : null}
              <Txt variant="small" color={color.muted}>{a.shippingDue(money(o.shipping), o.dueDay)}</Txt>
              <Note icon="info">
                {a.spotNote(moneyShort(spot(o), { sign: true }), o.rep)}
              </Note>
              <View style={{ flexDirection: "row", gap: space.sm }}>
                <GameButton
                  style={{ flex: 1 }}
                  label={a.accept}
                  icon="check"
                  size="md"
                  successLabel={a.accepted}
                  locked={full ? a.maxOrders(MAX_ORDERS) : undefined}
                  onPress={() => execute("accept", { id: o.id })}
                />
                {o.special ? null : <GameButton
                  style={{ flex: 1 }}
                  label={a.haggle}
                  sub={moneyShort(counterPrice(o))}
                  variant="secondary"
                  size="md"
                  locked={full ? a.maxOrders(MAX_ORDERS) : undefined}
                  hint={a.haggleHint}
                  onPress={() => execute("counter", { id: o.id })}
                />}
              </View>
              <GameButton label={a.decline} variant="ghost" size="sm" onPress={() => execute("decline", { id: o.id })} />
            </Panel>
          );
        })
      ) : (
        <Empty icon="time" title={a.noOffersTitle} text={a.noOffersText} />
      )}
    </Screen>
  );
}

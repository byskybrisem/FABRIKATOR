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
    <Screen title="Siparişler" overline="Müşteri sözleşmeleri" back={ROUTES.company} testID="screen-orders">
      <StatGrid>
        <Stat label="İtibar" value={g.rep + " / 100"} tone="gold" icon="star" />
        <Stat label="Teslim edilen" value={String(g.delivered)} tone={g.delivered ? "good" : "neutral"} icon="truck" />
        <Stat label="Açık sipariş" value={g.orders.length + " / " + MAX_ORDERS} icon="orders" />
      </StatGrid>

      <Section title="Açık siparişler" />
      {g.orders.length ? (
        g.orders.map((o) => {
          const r = itemInfo(o.product);
          const ready = o.reserved + available(g, o.product);
          const last = o.dueDay === today;
          return (
            <Panel key={o.id} kind={last ? "danger" : "plate"} overline={(o.special ? liveops.special + " · " : "") + customers[o.customer].name} title={o.qty + " " + r.short} right={<Pill text={last ? "Son gün bugün" : "Gün " + o.dueDay} tone={last ? "bad" : "accent"} icon="time" />}>
              <View style={{ flexDirection: "row", gap: space.md, alignItems: "center" }}>
                <ProductArt id={o.product} size={56} />
                <View style={{ flex: 1, gap: 6 }}>
                  <Txt variant="h2" style={{ fontVariant: ["tabular-nums"] }}>{money(o.price)}</Txt>
                  <Meter value={Math.min(1, ready / o.qty)} tone="good" ticks={o.qty <= 20 ? o.qty : 10} label="Hazır stok" />
                  <Txt variant="small" color={color.muted}>
                    Hazır {Math.min(ready, o.qty)} / {o.qty} · ayrılan {o.reserved}
                  </Txt>
                </View>
              </View>
              {o.special ? <Pill text={liveops.special} tone="gold" icon="star" /> : null}
              <Note icon="alert" tone="accent">Teslim edilmezse bedelin %{PENALTY_PERCENT}’u ceza olarak ödenir ve itibar düşer.</Note>
              <GameButton
                testID={"deliver-" + o.id}
                label="Teslim et"
                sub={"Tahsilat " + moneyShort(o.price - Math.round(o.price * 0.05) - o.shipping) + " · itibar +" + o.rep}
                icon="truck"
                successLabel="Teslim edildi"
                locked={ready < o.qty ? "Teslim için " + (o.qty - ready) + " " + r.short + " daha gerekli. Üretim ekranından üret." : undefined}
                onPress={() => execute("deliver", { id: o.id })}
              />
              {o.reserved < o.qty && available(g, o.product) > 0 ? (
                <GameButton label="Hazır stoğu ayır" variant="secondary" size="md" icon="crate" onPress={() => execute("reserve", { id: o.id })} />
              ) : null}
            </Panel>
          );
        })
      ) : (
        <Empty icon="orders" title="Açık sipariş yok" text="Aşağıdaki tekliflerden birini kabul ederek itibar kazanmaya başla." />
      )}

      <Section title="Günün teklifleri" hint="Yeni teklifler her oyun günü gelir" />
      {g.offers.length ? (
        g.offers.map((o) => {
          const gain = offerGain(g, o);
          const r = itemInfo(o.product);
          return (
            <Panel key={o.id} overline={(o.special ? liveops.special + " · " : "") + customers[o.customer].name} title={o.qty + " " + r.short} right={<Pill text={o.special ? liveops.special : "İtibar +" + o.rep} tone="gold" icon="star" />} testID={"offer-" + o.id}>
              <View style={{ flexDirection: "row", gap: space.md, alignItems: "center" }}>
                <ProductArt id={o.product} size={56} />
                <View style={{ flex: 1 }}>
                  <StatGrid>
                    <Stat label="Teklif" value={moneyShort(o.price)} tone="accent" />
                    <Stat label="Tahmini net" value={moneyShort(gain, { sign: true })} tone={gain >= 0 ? "good" : "bad"} />
                  </StatGrid>
                </View>
              </View>
              {o.special ? <Note icon="star" tone="gold">{liveops.specialNote}</Note> : null}
              <Txt variant="small" color={color.muted}>Nakliye {money(o.shipping)} · Gün {o.dueDay} sonuna kadar teslim</Txt>
              <Note icon="info">
                Bugün toptancıya aynı adet: {moneyShort(spot(o), { sign: true })} (günlük talep sınırına bağlı). Sipariş ayrıca itibar +{o.rep} kazandırır; itibar yeni ürün hatlarını açar.
              </Note>
              <View style={{ flexDirection: "row", gap: space.sm }}>
                <GameButton
                  style={{ flex: 1 }}
                  label="Kabul et"
                  icon="check"
                  size="md"
                  successLabel="Kabul edildi"
                  locked={full ? "Aynı anda en fazla " + MAX_ORDERS + " sipariş yürütülebilir." : undefined}
                  onPress={() => execute("accept", { id: o.id })}
                />
                {o.special ? null : <GameButton
                  style={{ flex: 1 }}
                  label="Pazarlık"
                  sub={moneyShort(counterPrice(o))}
                  variant="secondary"
                  size="md"
                  locked={full ? "Aynı anda en fazla " + MAX_ORDERS + " sipariş yürütülebilir." : undefined}
                  hint="Müşteri ya yükseltilmiş bedeli kabul eder ya da tekliften çekilir."
                  onPress={() => execute("counter", { id: o.id })}
                />}
              </View>
              <GameButton label="Reddet" variant="ghost" size="sm" onPress={() => execute("decline", { id: o.id })} />
            </Panel>
          );
        })
      ) : (
        <Empty icon="time" title="Teklif kalmadı" text="Bugünün teklifleri yanıtlandı. Yeni teklifler yarın gelir." />
      )}
    </Screen>
  );
}

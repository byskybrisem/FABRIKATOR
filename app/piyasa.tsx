// Satış: toptancının bugünkü fiyatı ve talebi; vergi ve nakliye düşülmüş net tahsilat.
import { router } from "expo-router";
import { View } from "react-native";
import { useAtolye } from "../src/session";
import { Screen } from "../src/design/Screen";
import { GameButton, Meter, Panel, Pill, ProductArt, Stat, StatGrid, Txt } from "../src/design/components";
import { clock, money, moneyShort } from "../src/design/format";
import { color, space } from "../src/design/tokens";
import { ROUTES } from "../src/game/advisor";
import { DAY, available, catalog, market, products, unlocked } from "../src/workshop";

export default function Market() {
  const { g, now, execute } = useAtolye();
  const today = market(g, now);
  const left = g.born + today.day * DAY - Math.max(now, g.last);
  return (
    <Screen title="Satış" overline="Toptancı piyasası" back={ROUTES.company} testID="screen-market">
      <Panel kind="hero" overline={"Gün " + today.day} title="Yeni fiyat ve talebe kalan" icon="time" right={<Txt variant="h2" color={color.accent} style={{ fontVariant: ["tabular-nums"] }}>{clock(left)}</Txt>}>
        <Meter value={1 - left / DAY} tone="accent" ticks={5} label="Gün ilerlemesi" />
        <Txt variant="small" color={color.muted}>Satış vergisi %5 · nakliye ürün başına · fiyat beş günlük döngüde değişir</Txt>
      </Panel>
      {products
        .filter((p) => unlocked(g, p) || g.goods[p].qty > 0)
        .map((p) => {
          const r = catalog[p],
            q = market(g, now, p),
            stock = available(g, p),
            n = Math.min(q.demand, stock),
            net = n * q.price - Math.round(n * q.price * 0.05) - n * r.shippingPerUnit;
          const change = q.price / r.basePrice - 1;
          return (
            <Panel key={p} testID={"market-" + p}>
              <View style={{ flexDirection: "row", gap: space.md, alignItems: "center" }}>
                <ProductArt id={p} size={64} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt variant="h3">{r.name}</Txt>
                  <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
                    <Txt variant="h2" color={color.accent} style={{ fontVariant: ["tabular-nums"] }}>{money(q.price)}</Txt>
                    {Math.round(change * 100) ? (
                      <Pill
                        text={(change > 0 ? "+%" : "−%") + Math.abs(Math.round(change * 100))}
                        tone={change > 0 ? "good" : "bad"}
                        icon={change > 0 ? "arrowUp" : "arrowDown"}
                      />
                    ) : (
                      <Pill text="Liste fiyatı" tone="neutral" />
                    )}
                  </View>
                  <Txt variant="small" color={color.muted}>adet başı toptan fiyat</Txt>
                </View>
              </View>
              <StatGrid>
                <Stat label="Kalan talep" value={String(q.demand)} hint="bugün" icon="market" />
                <Stat label="Satılabilir" value={String(stock)} hint={"nakliye " + money(r.shippingPerUnit) + " / adet"} icon="crate" />
              </StatGrid>
              <GameButton
                testID={"sell-" + p}
                label={n ? n + " " + r.acc + " sat" : "Satılacak ürün yok"}
                sub={n ? "Kasaya +" + moneyShort(net) + " (vergi, nakliye düşülmüş)" : undefined}
                icon="money"
                successLabel="Satış tamamlandı"
                lockIcon={stock ? "time" : "crate"}
                locked={n ? undefined : stock ? "Toptancının bugünkü talebi doldu. Yarın yeni talep gelir." : "Depoda satılabilir " + r.short + " yok. Önce üret."}
                onPress={() => execute("sell", { product: p, qty: n })}
              />
            </Panel>
          );
        })}
      <GameButton label="Müşteri siparişlerine bak" variant="secondary" size="md" icon="orders" onPress={() => router.navigate(ROUTES.orders as never)} />
    </Screen>
  );
}


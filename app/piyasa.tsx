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
import { screensA } from "../src/i18n/screensA.ts";

const a = screensA.piyasa;

export default function Market() {
  const { g, now, execute } = useAtolye();
  const today = market(g, now);
  const left = g.born + today.day * DAY - Math.max(now, g.last);
  return (
    <Screen title={a.title} overline={a.overline} back={ROUTES.company} testID="screen-market">
      <Panel kind="hero" overline={a.day(today.day)} title={a.heroTitle} icon="time" right={<Txt variant="h2" color={color.accent} style={{ fontVariant: ["tabular-nums"] }}>{clock(left)}</Txt>}>
        <Meter value={1 - left / DAY} tone="accent" ticks={5} label={a.dayProgress} />
        <Txt variant="small" color={color.muted}>{a.rules}</Txt>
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
                        text={(change > 0 ? a.up : a.down)(String(Math.abs(Math.round(change * 100))))}
                        tone={change > 0 ? "good" : "bad"}
                        icon={change > 0 ? "arrowUp" : "arrowDown"}
                      />
                    ) : (
                      <Pill text={a.listPrice} tone="neutral" />
                    )}
                  </View>
                  <Txt variant="small" color={color.muted}>{a.perUnit}</Txt>
                </View>
              </View>
              <StatGrid>
                <Stat label={a.demandLeft} value={String(q.demand)} hint={a.today} icon="market" />
                <Stat label={a.sellable} value={String(stock)} hint={a.freightHint(money(r.shippingPerUnit))} icon="crate" />
              </StatGrid>
              <GameButton
                testID={"sell-" + p}
                label={n ? a.sellLabel(n, r.acc) : a.nothingToSell}
                sub={n ? a.sellSub(moneyShort(net)) : undefined}
                icon="money"
                successLabel={a.sellDone}
                lockIcon={stock ? "time" : "crate"}
                locked={n ? undefined : stock ? a.demandFilled : a.noStock(r.short)}
                onPress={() => execute("sell", { product: p, qty: n })}
              />
            </Panel>
          );
        })}
      <GameButton label={a.viewOrders} variant="secondary" size="md" icon="orders" onPress={() => router.navigate(ROUTES.orders as never)} />
    </Screen>
  );
}


// Satış: toptancının bugünkü fiyatı ve talebi; vergi ve nakliye düşülmüş net tahsilat.
import { useEffect, useRef, useState } from "react";
import { router } from "expo-router";
import { View } from "react-native";
import { useAtolye } from "../src/session";
import { Screen } from "../src/design/Screen";
import { GameButton, Meter, Panel, Pill, Popup, ProductArt, Stat, StatGrid, Txt } from "../src/design/components";
import { clock, money, moneyShort } from "../src/design/format";
import { color, space } from "../src/design/tokens";
import { ROUTES } from "../src/game/advisor";
import { DAY, available, catalog, market, products, saleQuote, unlocked, type ProductId } from "../src/workshop";
import {
  BM_MAX_LOTS,
  BM_PRICE_MULT,
  BM_SAFE_HEAT,
  avgStars,
  brandPoints,
  brandTier,
  coolDownMs,
  heatAdd,
  heatNow,
  nextTier,
  qualityPrice,
  raidChance,
  starText,
} from "../src/brand";
import { screensA } from "../src/i18n/screensA.ts";

const a = screensA.piyasa;
const pct = (x: number) => String(Math.round(x * 100));

export default function Market() {
  const { g, now, execute } = useAtolye();
  const today = market(g, now);
  const left = g.born + today.day * DAY - Math.max(now, g.last);
  const t = Math.max(now, g.last);
  const heat = heatNow(g.bm, t);
  const tier = brandTier(g);
  const next = nextTier(g);
  const [confirm, setConfirm] = useState<{ p: ProductId; n: number } | null>(null);
  // Baskın yalnız bu ekrandaki karaborsa satışıyla olur: sayaç artınca pencere açılır.
  const raids = g.bm?.raids ?? 0;
  const seen = useRef(raids);
  const [raid, setRaid] = useState(false);
  useEffect(() => {
    if (raids > seen.current) setRaid(true);
    seen.current = raids;
  }, [raids]);
  const bmGross = (p: ProductId, n: number) => n * market(g, now, p).price * BM_PRICE_MULT - n * catalog[p].shippingPerUnit;
  const after = confirm ? Math.min(100, heat + heatAdd(Math.ceil(confirm.n / catalog[confirm.p].batch))) : 0;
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
            stars = avgStars(g.goods[p]),
            unit = qualityPrice(q.price, stars),
            // Sell komutuyla aynı hesap (vergi, nakliye, yıldız fiyatı tek yerde).
            net = n ? saleQuote(g, now, p, n).net : 0,
            bn = Math.min(stock, r.batch * BM_MAX_LOTS);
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
              {g.goods[p].qty > 0 ? (
                <View style={{ flexDirection: "row", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                  <Pill text={a.quality(starText(stars))} tone="gold" icon="star" />
                  {unit > q.price ? <Txt variant="small" color={color.good}>{a.qualityUp(pct(unit / q.price - 1))}</Txt> : null}
                </View>
              ) : null}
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
              {bn > 0 ? (
                <GameButton
                  testID={"black-sell-" + p}
                  label={a.bmSell(bn)}
                  sub={a.bmSellSub(moneyShort(bmGross(p, bn)))}
                  icon="alert"
                  variant="danger"
                  size="sm"
                  onPress={() => {
                    setConfirm({ p, n: bn });
                    return "dialog";
                  }}
                />
              ) : null}
            </Panel>
          );
        })}
      <Panel overline={a.brandOverline} title={a.brandValue(brandPoints(g))} icon="crown" kind="plate" right={<Pill text={a.brandTier(tier)} tone="gold" icon="star" />} testID="market-brand">
        <Meter value={brandPoints(g) / 100} tone="gold" ticks={4} label={a.brandOverline} />
        <Txt variant="small" color={color.textDim}>{next === null ? a.brandMax : a.brandNext(Math.ceil(next / 10))}</Txt>
        <Txt variant="small" color={color.muted}>{a.brandHint}</Txt>
      </Panel>
      <Panel overline={a.bmOverline} title={a.bmTitle} icon="alert" kind="danger" testID="market-black">
        <Txt variant="small" color={color.textDim}>{a.bmBody}</Txt>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Txt variant="bodyStrong">{a.bmRisk}</Txt>
          <Txt variant="h3" color={heat > BM_SAFE_HEAT ? color.bad : color.good} style={{ fontVariant: ["tabular-nums"] }}>{"%" + heat}</Txt>
        </View>
        <Meter value={heat / 100} tone={heat > BM_SAFE_HEAT ? "bad" : "good"} ticks={10} label={a.bmRisk} />
        <Txt variant="small" color={heat > BM_SAFE_HEAT ? color.bad : color.muted}>
          {heat > BM_SAFE_HEAT ? a.bmCool(clock(coolDownMs(heat))) : a.bmSafe}
        </Txt>
        <Txt variant="small" color={color.muted}>{a.bmChance(pct(raidChance(Math.min(100, heat + heatAdd(1)))))}</Txt>
        {g.bm && (g.bm.earned || g.bm.lost) ? (
          <Txt variant="micro" color={color.faint}>{a.bmStats(moneyShort(g.bm.earned), moneyShort(g.bm.lost))}</Txt>
        ) : null}
      </Panel>
      <GameButton label={a.viewOrders} variant="secondary" size="md" icon="orders" onPress={() => router.navigate(ROUTES.orders as never)} />
      <Popup
        visible={!!confirm}
        onClose={() => setConfirm(null)}
        title={a.bmConfirmTitle}
        icon="alert"
        tone="bad"
        testID="black-confirm"
        actions={
          <>
            <GameButton label={a.bmCancel} variant="secondary" size="sm" style={{ flex: 1 }} onPress={() => setConfirm(null)} />
            <GameButton
              testID="black-confirm-sell"
              label={a.bmConfirm}
              variant="danger"
              size="sm"
              style={{ flex: 1 }}
              onPress={() => {
                const c = confirm;
                setConfirm(null);
                return c ? execute("blackSell", { product: c.p, qty: c.n }) : undefined;
              }}
            />
          </>
        }
      >
        {confirm ? (
          <>
            <Txt variant="small" color={color.textDim} style={{ textAlign: "center" }}>
              {a.bmConfirmBody(confirm.n, catalog[confirm.p].short, moneyShort(bmGross(confirm.p, confirm.n)), pct(raidChance(after)))}
            </Txt>
            <Meter value={after / 100} tone={after > BM_SAFE_HEAT ? "bad" : "good"} ticks={10} label={a.bmRisk} />
          </>
        ) : null}
      </Popup>
      <Popup
        visible={raid}
        onClose={() => setRaid(false)}
        title={a.raidTitle}
        icon="shield"
        tone="bad"
        testID="raid-popup"
        actions={<GameButton testID="raid-ok" label={a.raidOk} size="sm" style={{ flex: 1 }} onPress={() => setRaid(false)} />}
      >
        <Txt variant="small" color={color.textDim} style={{ textAlign: "center" }}>
          {a.raidBody(money(g.bm?.raid?.amount ?? 0))}
        </Txt>
      </Popup>
    </Screen>
  );
}


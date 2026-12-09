// Borsa (PR #11 ekonomisi): kurgusal şirket payları, alış/satış farkı, haftalık temettü.
import { useState } from "react";
import { View } from "react-native";
import { useAtolye } from "../src/session";
import { Screen } from "../src/design/Screen";
import { ScreenBanner } from "../src/design/art";
import { Chip, GameButton, Note, Panel, Pill, Row, Stat, StatGrid } from "../src/design/components";
import { money, moneyShort } from "../src/design/format";
import { color, space } from "../src/design/tokens";
import { ROUTES } from "../src/game/advisor";
import { day, equity } from "../src/workshop";
import { bookValue, floatShares, issuers, saleValue, shareQuote, symbols } from "../src/exchange";
import { screensA } from "../src/i18n/screensA.ts";

const a = screensA.borsa;
const LOTS = [1, 10, 100];

export default function Exchange() {
  const { g, now, execute } = useAtolye();
  const [qty, setQty] = useState(1);
  const today = day(g, now),
    value = saleValue(g.portfolio, today),
    cost = bookValue(g.portfolio);
  return (
    <Screen title={a.title} overline={a.overline} back={ROUTES.company} testID="screen-exchange">
      <ScreenBanner art="exchange" overline={a.portfolioValue} value={moneyShort(value)} caption={value - cost === 0 ? a.captionVirtual : a.captionDiff(moneyShort(value - cost, { sign: true }))} tone={value - cost < 0 ? color.bad : color.tech} />
      <Panel kind="hero" overline={a.myInvestments} title={moneyShort(value)} icon="exchange">
        <StatGrid>
          <Stat label={a.buyCost} value={moneyShort(cost)} />
          <Stat label={a.diff} value={moneyShort(value - cost, { sign: true })} tone={value - cost > 0 ? "good" : value - cost < 0 ? "bad" : "neutral"} />
          <Stat label={a.dividendsReceived} value={moneyShort(g.dividends)} tone={g.dividends ? "good" : "neutral"} />
          <Stat label={a.adjustedEquity} value={moneyShort(equity(g) + value - cost)} />
        </StatGrid>
        <Note>{a.note}</Note>
      </Panel>
      <View style={{ flexDirection: "row", gap: space.sm }} accessibilityRole="radiogroup">
        {LOTS.map((n) => (
          <Chip key={n} label={a.lot(n)} active={qty === n} onPress={() => setQty(n)} />
        ))}
      </View>
      {symbols.map((symbol) => {
        const held = g.portfolio[symbol]?.shares ?? 0,
          q = shareQuote(symbol, today);
        return (
          <Panel key={symbol} overline={issuers[symbol].sector} title={issuers[symbol].name} icon="office" right={<Pill text={a.holding(held, floatShares)} tone={held ? "tech" : "neutral"} />}>
            <Row label={a.buySell} value={money(q.ask) + " / " + money(q.bid)} />
            <View style={{ flexDirection: "row", gap: space.sm }}>
              <GameButton
                style={{ flex: 1 }}
                label={a.buy(qty)}
                sub={money(qty * q.ask)}
                icon="arrowUp"
                size="md"
                successLabel={a.bought}
                locked={held + qty > floatShares ? a.maxShares(floatShares) : g.cash < qty * q.ask ? a.needCash(money(qty * q.ask)) : undefined}
                lockIcon="money"
                onPress={() => execute("shareBuy", { symbol, qty, quote: q.ask })}
              />
              <GameButton
                style={{ flex: 1 }}
                label={a.sell(qty)}
                sub={money(qty * q.bid)}
                icon="arrowDown"
                variant="secondary"
                size="md"
                successLabel={a.sold}
                locked={held < qty ? a.heldShares(held) : undefined}
                lockIcon="exchange"
                onPress={() => execute("shareSell", { symbol, qty, quote: q.bid })}
              />
            </View>
          </Panel>
        );
      })}
    </Screen>
  );
}

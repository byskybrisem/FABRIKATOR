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

const LOTS = [1, 10, 100];

export default function Exchange() {
  const { g, now, execute } = useAtolye();
  const [qty, setQty] = useState(1);
  const today = day(g, now),
    value = saleValue(g.portfolio, today),
    cost = bookValue(g.portfolio);
  return (
    <Screen title="Borsa" overline="Sanal paylar" back={ROUTES.company} testID="screen-exchange">
      <ScreenBanner art="exchange" overline="Portföy değeri" value={moneyShort(value)} caption={value - cost === 0 ? "Sanal paylar · gerçek para yok" : "Fark " + moneyShort(value - cost, { sign: true })} tone={value - cost < 0 ? color.bad : color.tech} />
      <Panel kind="hero" overline="Yatırımlarım" title={moneyShort(value)} icon="exchange">
        <StatGrid>
          <Stat label="Alış maliyeti" value={moneyShort(cost)} />
          <Stat label="Fark" value={moneyShort(value - cost, { sign: true })} tone={value - cost > 0 ? "good" : value - cost < 0 ? "bad" : "neutral"} />
          <Stat label="Alınan temettü" value={moneyShort(g.dividends)} tone={g.dividends ? "good" : "neutral"} />
          <Stat label="Düzeltilmiş özkaynak" value={moneyShort(equity(g) + value - cost)} />
        </StatGrid>
        <Note>Bütün şirketler, paylar ve işlemler oyun içindedir; paylar gerçek paraya çevrilemez. Her yedinci oyun gününde eldeki paylara temettü ödenir. Alış ve satış fiyatları arasındaki fark işlem maliyetidir.</Note>
      </Panel>
      <View style={{ flexDirection: "row", gap: space.sm }} accessibilityRole="radiogroup">
        {LOTS.map((n) => (
          <Chip key={n} label={n + " pay"} active={qty === n} onPress={() => setQty(n)} />
        ))}
      </View>
      {symbols.map((symbol) => {
        const held = g.portfolio[symbol]?.shares ?? 0,
          q = shareQuote(symbol, today);
        return (
          <Panel key={symbol} overline={issuers[symbol].sector} title={issuers[symbol].name} icon="office" right={<Pill text={held + " / " + floatShares + " pay"} tone={held ? "tech" : "neutral"} />}>
            <Row label="Alış / satış" value={money(q.ask) + " / " + money(q.bid)} />
            <View style={{ flexDirection: "row", gap: space.sm }}>
              <GameButton
                style={{ flex: 1 }}
                label={"Al · " + qty}
                sub={money(qty * q.ask)}
                icon="arrowUp"
                size="md"
                successLabel="Alındı"
                locked={held + qty > floatShares ? "Bu şirketin en fazla " + floatShares + " payı alınabilir." : g.cash < qty * q.ask ? "Kasada " + money(qty * q.ask) + " gerekli." : undefined}
                lockIcon="money"
                onPress={() => execute("shareBuy", { symbol, qty, quote: q.ask })}
              />
              <GameButton
                style={{ flex: 1 }}
                label={"Sat · " + qty}
                sub={money(qty * q.bid)}
                icon="arrowDown"
                variant="secondary"
                size="md"
                successLabel="Satıldı"
                locked={held < qty ? "Elde " + held + " pay var." : undefined}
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

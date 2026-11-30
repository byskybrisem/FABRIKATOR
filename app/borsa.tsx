import { useState } from "react";
import { Text, View, Pressable } from "react-native";
import { useAtolye } from "../src/session";
import { Action, Card, cash, Line, Page, s } from "../src/ui";
import { day, equity } from "../src/workshop";
import { bookValue, floatShares, issuers, saleValue, shareQuote, symbols } from "../src/exchange";

export default function Exchange() {
  const { g, now, execute } = useAtolye();
  const [qty, setQty] = useState(1);
  const today = day(g, now), value = saleValue(g.portfolio, today);
  return <Page title="Borsa">
    <Card title="Yatırımlarım">
      <Text style={s.label}>Bütün şirketler, paylar ve işlemler oyun içindedir. Paylar gerçek paraya çevrilemez.</Text>
      <Line label="Portföyün satış değeri" value={cash(value)}/>
      <Line label="Alış maliyeti" value={cash(bookValue(g.portfolio))}/>
      <Line label="Şirket değeri · düzeltilmiş özkaynak" value={cash(equity(g) + value - bookValue(g.portfolio))}/>
      <Line label="Alınan temettü" value={cash(g.dividends)}/>
      <Text style={s.label}>Her yedinci oyun gününde eldeki paylara temettü ödenir. Alış ve satış fiyatları arasındaki fark işlem maliyetidir.</Text>
      <View style={s.chips}>{[1,10,100].map(n => <Pressable key={n} style={[s.btn,{flex:1,opacity:n === qty ? 1 : 0.68}]}
        accessibilityRole="button" accessibilityState={{selected:n===qty}} onPress={()=>setQty(n)}>
        <Text style={s.btnLabel}>{n} pay</Text></Pressable>)}</View>
    </Card>
    {symbols.map(symbol => {
      const h = g.portfolio[symbol]?.shares ?? 0, quote = shareQuote(symbol,today);
      return <Card key={symbol} title={issuers[symbol].name}>
        <Line label={issuers[symbol].sector} value={h + " / " + floatShares + " pay"}/>
        <Line label="Alış / satış" value={cash(quote.ask) + " / " + cash(quote.bid)}/>
        <Action label={qty + " pay al · " + cash(qty*quote.ask)} disabled={g.cash < qty*quote.ask || h+qty > floatShares}
          onPress={()=>execute("shareBuy",{symbol,qty,quote:quote.ask})}/>
        <Action label={qty + " pay sat · " + cash(qty*quote.bid)} disabled={h < qty}
          onPress={()=>execute("shareSell",{symbol,qty,quote:quote.bid})}/>
      </Card>;
    })}
  </Page>;
}

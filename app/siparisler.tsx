import { Text, View } from "react-native";
import { useAtolye } from "../src/session";
import {
  Action,
  Badge,
  Card,
  Note,
  Page,
  Progress,
  Stat,
  Stats,
  c,
  cash,
  s,
} from "../src/ui";
import {
  available,
  catalog,
  counterPrice,
  customers,
  day,
  offerGain,
  MAX_ORDERS,
  PENALTY_PERCENT,
} from "../src/workshop";
export default function Orders() {
  const { g, now, execute } = useAtolye();
  const today = day(g, now);
  return (
    <Page title="Siparişler">
      <Stats>
        <Stat label="İTİBAR" value={g.rep + " / 100"} tone="accent" />
        <Stat label="TESLİM EDİLEN" value={g.delivered} tone="good" />
        <Stat
          label="AÇIK SİPARİŞ"
          value={g.orders.length + " / " + MAX_ORDERS}
        />
      </Stats>
      {g.orders.map((o) => (
        <Card key={o.id} title={customers[o.customer].name}>
          <View style={s.cardHead}>
            <Text style={s.value}>
              {o.qty} {catalog[o.product].name}
            </Text>
            <Badge
              text={o.dueDay === today ? "SON GÜN BUGÜN" : "GÜN " + o.dueDay}
              tone={o.dueDay === today ? "bad" : "accent"}
            />
          </View>
          <Text style={s.big}>{cash(o.price)}</Text>
          <Progress value={o.reserved / o.qty} color={c.good} />
          <Note>
            Ayrılan {o.reserved} / {o.qty} · stokta hazır{" "}
            {available(g, o.product)}
          </Note>
          <Note>
            Teslim edilmezse bedelin %{PENALTY_PERCENT} ceza olarak ödenir ve
            itibar düşer.
          </Note>
          <Action
            label="Teslim et"
            disabled={o.reserved + available(g, o.product) < o.qty}
            onPress={() => execute("deliver", { id: o.id })}
          />
          <Action
            kind="ghost"
            label="Stoktan ayır"
            disabled={o.reserved >= o.qty || available(g, o.product) < 1}
            onPress={() => execute("reserve", { id: o.id })}
          />
        </Card>
      ))}
      {g.offers.map((o) => {
        const gain = offerGain(g, o);
        return (
          <Card key={o.id} title={"Teklif · " + customers[o.customer].name}>
            <View style={s.cardHead}>
              <Text style={s.value}>
                {o.qty} {catalog[o.product].name}
              </Text>
              <Badge text={"İTİBAR +" + o.rep} tone="good" />
            </View>
            <Stats>
              <Stat label="TEKLİF" value={cash(o.price)} tone="accent" />
              <Stat
                label="TAHMİNİ NET"
                value={cash(gain)}
                tone={gain >= 0 ? "good" : "bad"}
                hint={gain >= 0 ? "kazanç" : "zarar"}
              />
            </Stats>
            <Note>
              Nakliye {cash(o.shipping)} · Gün {o.dueDay} sonuna kadar teslim
            </Note>
            <Action
              label="Kabul et"
              disabled={g.orders.length >= MAX_ORDERS}
              onPress={() => execute("accept", { id: o.id })}
            />
            <Action
              kind="ghost"
              label={"Karşı teklif · " + cash(counterPrice(o))}
              disabled={g.orders.length >= MAX_ORDERS}
              onPress={() => execute("counter", { id: o.id })}
            />
            <Action
              kind="danger"
              label="Reddet"
              onPress={() => execute("decline", { id: o.id })}
            />
          </Card>
        );
      })}
      {!g.offers.length && (
        <Card title="Teklifler">
          <Text style={s.note}>
            Bugünün teklifleri yanıtlandı. Yeni teklifler yarın gelir.
          </Text>
        </Card>
      )}
    </Page>
  );
}

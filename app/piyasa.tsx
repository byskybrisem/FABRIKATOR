import { Text, View } from "react-native";
import { useAtolye } from "../src/session";
import {
  Action,
  Card,
  Page,
  Progress,
  Stat,
  Stats,
  c,
  cash,
  s,
} from "../src/ui";
import {
  DAY,
  available,
  catalog,
  market,
  products,
  unlocked,
} from "../src/workshop";
export default function Market() {
  const { g, now, execute } = useAtolye();
  const seconds = Math.ceil(
    (g.born + market(g, now).day * DAY - Math.max(now, g.last)) / 1000,
  );
  return (
    <Page title="Piyasa">
      <View style={s.hero}>
        <Text style={{ color: c.muted, fontWeight: "700" }}>
          YENİ TEKLİFE KALAN
        </Text>
        <Text style={s.big}>
          {Math.floor(seconds / 60)} dk {seconds % 60} sn
        </Text>
        <Progress value={1 - seconds / (DAY / 1000)} color={c.accent} />
        <Text style={{ color: c.muted }}>Satış vergisi %5</Text>
      </View>
      {products
        .filter((p) => unlocked(g, p) || g.goods[p].qty > 0)
        .map((p) => {
          const r = catalog[p],
            q = market(g, now, p),
            n = Math.min(q.demand, available(g, p)),
            net =
              n * q.price -
              Math.round(n * q.price * 0.05) -
              n * r.shippingPerUnit;
          return (
            <Card key={p} title={r.name}>
              <Stats>
                <Stat
                  label="FİYAT / ADET"
                  value={cash(q.price)}
                  tone="accent"
                />
                <Stat label="KALAN TALEP" value={q.demand} hint="bugün" />
                <Stat
                  label="SATILABİLİR STOK"
                  value={available(g, p)}
                  hint={"nakliye " + cash(r.shippingPerUnit) + " / adet"}
                />
                <Stat
                  label="KASAYA GİRECEK"
                  value={cash(net)}
                  tone={n ? "good" : "text"}
                  hint="vergi ve nakliye düşülmüş"
                />
              </Stats>
              <Action
                disabled={n === 0}
                label={
                  n
                    ? n + " " + r.acc + " sat · " + cash(net)
                    : "Satılabilir ürün veya talep yok"
                }
                onPress={() => execute("sell", { product: p, qty: n })}
              />
            </Card>
          );
        })}
    </Page>
  );
}

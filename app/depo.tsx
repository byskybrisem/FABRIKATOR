import { Text } from "react-native";
import { useAtolye } from "../src/session";
import { Action, Card, Note, Stat, Stats, Page, cash, c, s } from "../src/ui";
import {
  available,
  catalog,
  lotsOf,
  products,
  unlocked,
  SALVAGE_PERCENT,
} from "../src/workshop";
export default function Stock() {
  const { g, execute } = useAtolye();
  const open = products.filter((p) => unlocked(g, p));
  return (
    <Page title="Depo">
      <Card title="Ham madde">
        <Stats>
          <Stat label="TAHTA" value={g.materials.board.qty} hint="adet" />
          <Stat label="BAĞLANTI SETİ" value={g.materials.kit.qty} hint="set" />
        </Stats>
        <Note>
          Stok maliyeti: {cash(g.materials.board.cost + g.materials.kit.cost)}
        </Note>
        {open.map((p) => (
          <Action
            key={p}
            label={
              catalog[p].name + " partisi al · " + cash(catalog[p].materials)
            }
            disabled={g.cash < catalog[p].materials}
            onPress={() => execute("buy", { product: p })}
          />
        ))}
        <Action
          kind="ghost"
          label={
            "Bir sandalye partisi malzemesini elden çıkar · %" + SALVAGE_PERCENT
          }
          disabled={lotsOf(g, "chair") < 1}
          onPress={() => execute("salvage", { product: "chair" })}
        />
      </Card>
      <Card title="Mamul deposu">
        {products.map((p) => (
          <Stats key={p}>
            <Stat
              label={catalog[p].name.toUpperCase()}
              value={g.goods[p].qty}
              hint={available(g, p) + " satılabilir"}
              tone={g.goods[p].qty ? "accent" : "text"}
            />
            <Stat label="STOK DEĞERİ" value={cash(g.goods[p].cost)} />
          </Stats>
        ))}
        {!products.some((p) => g.goods[p].qty) && (
          <Text style={s.note}>
            Henüz mamul yok. Üretim sekmesinden bir parti başlat.
          </Text>
        )}
      </Card>
    </Page>
  );
}

// Tedarik ve depo: ham madde alımı (ürün partisine göre), stoklar ve mamul deposu.
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useAtolye } from "../src/session";
import { Screen } from "../src/design/Screen";
import { ScreenBanner } from "../src/design/art";
import { Chip, Empty, GameButton, Meter, Note, Panel, Pill, ProductArt, Txt } from "../src/design/components";
import { count, money, moneyShort } from "../src/design/format";
import { color, radius, space } from "../src/design/tokens";
import { ROUTES } from "../src/game/advisor";
import { depotCapacity, depotUsed, netOf } from "../src/production/engine";
import { stockRows } from "../src/screens/network";
import { t } from "../src/i18n";
import { available, catalog, lotsOf, materials, products, unlocked, SALVAGE_PERCENT, type MaterialId, type ProductId } from "../src/workshop";
import { intlLocale } from "../src/i18n/core.ts";

const QTY = [1, 2, 5];

function MaterialTile({ id }: { id: MaterialId }) {
  const { g } = useAtolye();
  const s = g.materials[id];
  return (
    <View style={styles.tile} accessible accessibilityLabel={materials[id].name + ": " + s.qty + " " + materials[id].unit}>
      <ProductArt id={id} size={64} />
      <View style={{ flex: 1 }}>
        <Txt variant="micro" color={color.muted}>{materials[id].name.toLocaleUpperCase(intlLocale())}</Txt>
        <Txt variant="numberLg" style={{ fontVariant: ["tabular-nums"] }}>{count(s.qty)}</Txt>
        <Txt variant="small" color={color.muted}>
          {s.qty ? "ort. " + money(Math.round(s.cost / s.qty)) + " / " + materials[id].unit : "liste " + money(materials[id].price)}
        </Txt>
      </View>
    </View>
  );
}

function Supply({ id, highlight }: { id: ProductId; highlight: boolean }) {
  const { g, execute } = useAtolye();
  const [qty, setQty] = useState(1);
  const r = catalog[id];
  const cost = qty * r.materials;
  return (
    <Panel kind={highlight ? "accent" : "plate"} testID={"supply-" + id}>
      <View style={{ flexDirection: "row", gap: space.md, alignItems: "center" }}>
        <ProductArt id={id} size={64} />
        <View style={{ flex: 1, gap: 2 }}>
          {highlight ? <Pill text="Bu ürün için gerekli" tone="accent" icon="production" /> : null}
          <Txt variant="h3">{r.name} malzemesi</Txt>
          <Txt variant="small" color={color.muted}>
            Parti başına {r.boards} tahta + {r.kits} bağlantı seti · stokla {lotsOf(g, id)} parti
          </Txt>
        </View>
      </View>
      <View style={styles.chips}>
        {QTY.map((n) => (
          <Chip key={n} label={n + " parti"} active={qty === n} onPress={() => setQty(n)} />
        ))}
      </View>
      <GameButton
        testID={"buy-" + id}
        label={qty + " partilik malzeme al"}
        sub={money(cost)}
        icon="raw"
        successLabel="Ham madde alındı"
        lockIcon="money"
        locked={g.cash < cost ? "Kasada " + money(cost) + " gerekli; kasa " + money(g.cash) + "." : undefined}
        onPress={() => execute("buy", { product: id, qty })}
      />
    </Panel>
  );
}

export default function Stock() {
  const { g, execute } = useAtolye();
  const params = useLocalSearchParams<{ product?: string }>();
  const focus = products.includes(params.product as ProductId) ? (params.product as ProductId) : null;
  const open = products.filter((p) => unlocked(g, p));
  const ordered = focus ? [focus, ...open.filter((p) => p !== focus)] : open;
  const goods = products.filter((p) => g.goods[p].qty > 0);
  return (
    <Screen title="Tedarik ve depo" overline="Ham madde · stok" back={ROUTES.production} testID="screen-supply">
      <ScreenBanner art="supply" overline="Depodaki ürün" value={count(products.reduce((n, p) => n + g.goods[p].qty, 0)) + " adet"} caption={g.materials.board.qty + " tahta · " + g.materials.kit.qty + " bağlantı seti hammaddede"} />
      <Panel overline="Ham madde deposu" title={"Stok değeri " + moneyShort(g.materials.board.cost + g.materials.kit.cost)} icon="warehouse">
        <View style={{ flexDirection: "row", gap: space.sm }}>
          <MaterialTile id="board" />
          <MaterialTile id="kit" />
        </View>
      </Panel>
      {ordered.map((p) => (
        <Supply key={p} id={p} highlight={p === focus} />
      ))}
      <Panel overline="Mamul deposu" title={count(goods.reduce((s, p) => s + g.goods[p].qty, 0)) + " ürün"} icon="crate">
        {goods.length ? (
          goods.map((p) => (
            <View key={p} style={styles.good}>
              <ProductArt id={p} size={52} />
              <View style={{ flex: 1 }}>
                <Txt variant="bodyStrong">{catalog[p].name}</Txt>
                <Txt variant="small" color={color.muted}>
                  {available(g, p)} satılabilir{g.goods[p].reserved ? " · " + g.goods[p].reserved + " siparişe ayrıldı" : ""}
                </Txt>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Txt variant="h3" style={{ fontVariant: ["tabular-nums"] }}>{g.goods[p].qty}</Txt>
                <Txt variant="micro" color={color.muted}>{moneyShort(g.goods[p].cost)}</Txt>
              </View>
            </View>
          ))
        ) : (
          <Empty icon="crate" title="Depo boş" text="Üretim bitince ürünler burada görünür." />
        )}
      </Panel>
      <Panel overline="Nakit sıkışırsa" title="Malzemeyi elden çıkar" icon="money" kind="danger">
        <Note icon="alert" tone="bad">
          Bir sandalye partisi malzemesi kayıtlı maliyetinin %{SALVAGE_PERCENT}’ına satılır. Aradaki fark zarar yazılır.
        </Note>
        <GameButton
          label="Bir partiyi elden çıkar"
          variant="danger"
          size="md"
          icon="close"
          locked={lotsOf(g, "chair") < 1 ? "Elden çıkarılacak sandalye partisi malzemesi yok." : undefined}
          onPress={() => execute("salvage", { product: "chair" })}
        />
      </Panel>
      <NetDepot />
    </Screen>
  );
}

function NetDepot() {
  const { g } = useAtolye();
  const n = netOf(g);
  const used = depotUsed(n),
    cap = depotCapacity(n);
  const rows = stockRows(g);
  return (
    <Panel testID="net-depot" overline={t.net.depo.overline} title={t.net.depo.title} icon="warehouse">
      <Meter value={used / cap} tone={used / cap > 0.9 ? "bad" : "good"} label={t.net.supply.depotUse} />
      <Txt variant="small" color={color.muted}>{t.net.supply.depotText(count(used), count(cap))}</Txt>
      {rows.slice(0, 6).map((r) => (
        <View key={r.id} style={styles.good} accessible accessibilityLabel={t.net.supply.stockLabel(r.name, r.qty, r.reserved, r.quality, moneyShort(r.value))}>
          <ProductArt id={r.id} size={36} />
          <View style={{ flex: 1 }}>
            <Txt variant="bodyStrong" numberOfLines={1}>{r.name}</Txt>
            <Txt variant="small" color={color.muted}>{t.net.supply.stockSub(r.reserved, r.quality)}</Txt>
          </View>
          <Txt variant="h3" style={{ fontVariant: ["tabular-nums"] }}>{count(r.qty)}</Txt>
        </View>
      ))}
      {!rows.length ? <Empty icon="crate" title={t.net.supply.stockEmpty} text={t.net.supply.stockEmptyText} /> : null}
      <GameButton testID="open-net-supply" variant="secondary" size="md" label={t.net.depo.all} icon="truck" onPress={() => router.navigate("/tedarik" as never)} />
    </Panel>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    padding: space.sm,
    borderRadius: radius.sm,
    backgroundColor: color.inset,
    borderWidth: 1,
    borderColor: color.line,
  },
  chips: { flexDirection: "row", gap: space.sm },
  good: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: color.line,
  },
});

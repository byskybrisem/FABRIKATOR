// Üretim ağı tedariki: depo kapasitesi, tedarikçi teklifleri, yoldaki teslimatlar ve ağ deposu.
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useAtolye } from "../src/session";
import { Screen } from "../src/design/Screen";
import { Chip, Empty, GameButton, Meter, Note, Panel, Pill, ProductArt, Row, Section, Txt } from "../src/design/components";
import { clock, count, duration, money, moneyShort } from "../src/design/format";
import { color, radius, space } from "../src/design/tokens";
import { branchNames, items, type Branch } from "../src/production/catalog";
import {
  bestSupplier,
  BULK_QTY,
  DEPOT_CAPACITY,
  DEPOT_PRICE,
  depotCapacity,
  depotUsed,
  haveOf,
  netOf,
  supplierIds,
  SUPPLIERS,
  supplyQuote,
  type SupplierId,
} from "../src/production/engine";
import { branchList, rawList, shortfallFor, stockRows, supplyBlock } from "../src/screens/network";
import { Thumb, useClock } from "../src/screens/networkUi";
import { ROUTES } from "../src/game/advisor";
import { t } from "../src/i18n";
import { intlLocale } from "../src/i18n/core.ts";

const QTY = [10, 50, 200, 500];

export default function Supply() {
  const params = useLocalSearchParams<{ item?: string }>();
  const focus = typeof params.item === "string" && Object.hasOwn(items, params.item) && items[params.item].buyable ? params.item : "";
  return (
    <Screen title={t.net.supply.title} overline={t.net.supply.overline} back={ROUTES.production} testID="screen-network-supply">
      <Depot />
      {focus ? <Focus key={focus} id={focus} /> : <RawList />}
      <Transit />
      <Stock />
    </Screen>
  );
}

function Depot() {
  const { g, execute } = useAtolye();
  const n = netOf(g);
  const used = depotUsed(n),
    cap = depotCapacity(n);
  const next = n.depot + 1;
  const maxed = next >= DEPOT_CAPACITY.length;
  const price = DEPOT_PRICE[next] ?? 0;
  return (
    <Panel testID="depot-panel" overline={t.net.supply.depot} title={t.net.supply.depotLevel(n.depot + 1)} icon="warehouse">
      <Meter value={used / cap} tone={used / cap > 0.9 ? "bad" : used / cap > 0.7 ? "accent" : "good"} label={t.net.supply.depotUse} />
      <Txt variant="small" color={color.muted}>{t.net.supply.depotText(count(used), count(cap))}</Txt>
      <GameButton
        testID="depot-upgrade"
        variant="secondary"
        size="md"
        label={t.net.supply.upgradeDepot}
        sub={maxed ? undefined : t.net.supply.upgradeSub(count(DEPOT_CAPACITY[next]), moneyShort(price))}
        icon="warehouse"
        lockIcon={maxed ? "check" : "money"}
        successLabel={t.net.supply.depotDone}
        locked={maxed ? t.net.supply.depotMax : g.cash < price ? t.net.supply.cashShort(money(price)) : undefined}
        onPress={() => execute("depotUpgrade", {})}
      />
    </Panel>
  );
}

function Focus({ id }: { id: string }) {
  const { g, execute } = useAtolye();
  const it = items[id];
  const need = shortfallFor(g, id);
  const [qty, setQty] = useState(need > 0 ? need : 10);
  const best = bestSupplier(id, qty);
  const chips = [...new Set([...QTY, ...(need > 0 ? [need] : [])])].sort((a, b) => a - b);
  return (
    <>
      <Panel kind="accent" testID="supply-focus">
        <View style={styles.head}>
          <ProductArt id={id} size={64} />
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Txt variant="h3" numberOfLines={2}>{it.name}</Txt>
            <Txt variant="small" color={color.muted}>{branchNames[it.branch]} · {t.net.supply.have(count(haveOf(g, id)), it.unit)}</Txt>
            {need > 0 ? <Pill text={t.net.supply.shortfall(count(need), it.unit)} tone="bad" icon="alert" /> : null}
          </View>
        </View>
        {it.recipe ? (
          <GameButton testID="supply-make" variant="secondary" size="md" label={t.net.supply.makeOwn} icon="production" onPress={() => router.navigate(("/kalem?id=" + id) as never)} />
        ) : null}
        <Txt variant="overline" color={color.muted}>{t.net.supply.qty.toLocaleUpperCase(intlLocale())}</Txt>
        <View style={styles.wrap}>
          {chips.map((v) => (
            <Chip key={v} label={v === need && !QTY.includes(v) ? t.net.supply.needChip(count(v)) : count(v)} active={qty === v} onPress={() => setQty(v)} />
          ))}
        </View>
        <GameButton testID="supply-list-all" variant="ghost" size="sm" label={t.net.supply.allItems} onPress={() => router.setParams({ item: "" })} />
      </Panel>
      {supplierIds.map((s) => {
        const q = supplyQuote(id, s, qty);
        const sup = SUPPLIERS[s];
        const block = supplyBlock(g, id, q, qty);
        const lock =
          block === "reason" ? q.reason : block === "transit" ? t.net.supply.transitFull : block === "space" ? t.net.supply.noSpace : block === "cash" ? t.net.supply.cashShort(money(q.total)) : undefined;
        return (
          <Panel key={s} testID={"supplier-" + s} overline={s === best ? t.net.supply.cheapest : undefined} title={sup.name} kind={s === best ? "gold" : "plate"} right={<Pill text={duration(q.lead)} tone="tech" icon="time" />}>
            <Txt variant="small" color={color.muted}>{sup.note}</Txt>
            {q.reason ? (
              <Note icon="alert" tone="accent">{q.reason}</Note>
            ) : (
              <>
                <Row label={t.net.supply.unit} value={money(q.unit)} />
                <Row label={t.net.supply.total} value={money(q.total)} strong />
                <Row label={t.net.supply.lead} value={duration(q.lead)} last />
              </>
            )}
            {sup.risk ? <Note icon="alert" tone="accent">{t.net.supply.risk(sup.risk, duration(sup.delay))}</Note> : null}
            {it.kind === "raw" ? (
              <Note icon={q.bulk ? "check" : "info"} tone={q.bulk ? "good" : "neutral"}>{q.bulk ? t.net.supply.bulkOn : t.net.supply.bulkHint(BULK_QTY)}</Note>
            ) : null}
            <GameButton
              testID={"supply-" + s}
              label={t.net.supply.buy}
              sub={q.reason ? undefined : money(q.total)}
              icon="truck"
              lockIcon="money"
              successLabel={t.net.supply.ordered}
              locked={lock}
              onPress={() => execute("supply", { item: id, supplier: s as SupplierId, qty })}
            />
          </Panel>
        );
      })}
    </>
  );
}

function RawList() {
  const [branch, setBranch] = useState<Branch | "all">("all");
  const { g } = useAtolye();
  const list = rawList(branch);
  return (
    <>
      <Section title={t.net.supply.rawTitle} hint={t.net.supply.rawHint} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
        <Chip label={t.net.catalog.allBranches} active={branch === "all"} onPress={() => setBranch("all")} />
        {branchList.map((b) => (
          <Chip key={b} label={branchNames[b]} active={branch === b} onPress={() => setBranch(b)} />
        ))}
      </ScrollView>
      {list.length ? (
        list.map((id) => (
          <Thumb
            key={id}
            id={id}
            testID={"raw-" + id}
            title={items[id].name}
            sub={branchNames[items[id].branch] + " · " + moneyShort(items[id].ref) + " / " + items[id].unit}
            label={t.net.supply.rawLabel(items[id].name, count(haveOf(g, id)), items[id].unit)}
            right={<Txt variant="bodyStrong" style={{ fontVariant: ["tabular-nums"] }}>{count(haveOf(g, id))}</Txt>}
            onPress={() => router.setParams({ item: id })}
          />
        ))
      ) : (
        <Empty icon="raw" title={t.net.supply.rawEmpty} text="" />
      )}
    </>
  );
}

function Transit() {
  const { g } = useAtolye();
  const now = useClock();
  const list = [...netOf(g).deliveries].sort((a, b) => a.at - b.at);
  if (!list.length) return null;
  return (
    <Panel testID="transit-panel" overline={t.net.supply.transit} title={t.net.supply.transitCount(list.length)} icon="truck">
      {list.map((d) => (
        <View key={d.id} style={styles.line} accessible accessibilityLabel={t.net.supply.transitLabel(items[d.item].name, d.qty, duration(d.at - now))}>
          <ProductArt id={d.item} size={36} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Txt variant="bodyStrong" numberOfLines={1}>{count(d.qty)} {items[d.item].unit} {items[d.item].name}</Txt>
            <Txt variant="small" color={color.muted} numberOfLines={1}>{SUPPLIERS[d.supplier].name}</Txt>
          </View>
          <Txt variant="h3" color={d.at <= now ? color.good : color.accent} style={{ fontVariant: ["tabular-nums"] }}>{d.at <= now ? t.net.supply.arriving : clock(d.at - now)}</Txt>
        </View>
      ))}
    </Panel>
  );
}

function Stock() {
  const { g } = useAtolye();
  const rows = stockRows(g);
  return (
    <Panel testID="net-stock" overline={t.net.supply.stock} title={t.net.supply.stockCount(rows.length)} icon="crate">
      {rows.length ? (
        rows.map((r) => (
          <Thumb
            key={r.id}
            id={r.id}
            testID={"stock-" + r.id}
            size={40}
            title={r.name}
            sub={t.net.supply.stockSub(r.reserved, r.quality)}
            label={t.net.supply.stockLabel(r.name, r.qty, r.reserved, r.quality, moneyShort(r.value))}
            right={
              <View style={{ alignItems: "flex-end" }}>
                <Txt variant="h3" style={{ fontVariant: ["tabular-nums"] }}>{count(r.qty)}</Txt>
                <Txt variant="micro" color={color.muted}>{moneyShort(r.value)}</Txt>
              </View>
            }
          />
        ))
      ) : (
        <Empty icon="crate" title={t.net.supply.stockEmpty} text={t.net.supply.stockEmptyText} />
      )}
    </Panel>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", gap: space.md, alignItems: "center" },
  wrap: { flexDirection: "row", gap: space.sm, flexWrap: "wrap" },
  line: { flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: color.line, borderRadius: radius.xs },
});

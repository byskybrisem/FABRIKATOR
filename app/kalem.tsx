// Ürün ayrıntısı: durum, tarif, tahmini sonuç, üretim kuyruğu, satış ve zincir.
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useAtolye } from "../src/session";
import { Screen } from "../src/design/Screen";
import { Chip, Empty, GameButton, Note, Panel, Pill, ProductArt, Row, Section, Stat, StatGrid, Stepper, Txt } from "../src/design/components";
import { clock, count, duration, moneyShort } from "../src/design/format";
import { color, radius, space } from "../src/design/tokens";
import { day } from "../src/workshop";
import { branchNames, items, machines, usedBy } from "../src/production/catalog";
import { estimate, haveOf, itemStatus, lineStats, netMarket, netOf, planJob, ROUTE } from "../src/production/engine";
import { chainRows, sellChips, sellQuote, STATUS_TONE } from "../src/screens/network";
import { itemRoute, useClock } from "../src/screens/networkUi";
import { ROUTES } from "../src/game/advisor";
import { t } from "../src/i18n";
import { intlLocale } from "../src/i18n/core.ts";

const go = (route: string) => router.navigate(route as never);

export default function ItemScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === "string" && Object.hasOwn(items, params.id) ? params.id : "";
  return (
    <Screen title={id ? items[id].name : t.net.item.title} overline={t.net.item.overline} back={ROUTES.production} testID="screen-item">
      {id ? <ItemView id={id} /> : <Empty icon="crate" title={t.net.item.unknownTitle} text={t.net.item.unknownText} />}
    </Screen>
  );
}

function ItemView({ id }: { id: string }) {
  const { g } = useAtolye();
  const now = useClock();
  const today = day(g, now);
  const it = items[id];
  const n = netOf(g);
  const have = haveOf(g, id);
  const stored = it.store === "net" ? (n.stock[id]?.qty ?? 0) : have;
  const reserved = it.store === "net" ? (n.stock[id]?.reserved ?? 0) : 0;
  const m = netMarket(g, id, today);
  const hasPrice = it.price > 0;
  const kindLabel = t.net.item.kinds[it.kind];
  return (
    <>
      <Panel kind="hero" testID="item-hero">
        <View style={styles.hero}>
          <ProductArt id={id} size={88} />
          <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
            <View style={styles.pills}>
              <Pill text={branchNames[it.branch]} tone="tech" icon="sector" />
              <Pill text={kindLabel} tone="neutral" />
            </View>
            <Txt variant="h2" numberOfLines={2}>{it.name}</Txt>
            <Txt variant="small" color={color.muted}>
              {t.net.item.stock(count(stored), it.unit)}
              {reserved ? " · " + t.net.item.reserved(count(reserved)) : ""}
            </Txt>
          </View>
        </View>
        <StatGrid>
          {it.kind === "raw" ? (
            <Stat label={t.net.item.listPrice} value={moneyShort(it.ref)} hint={"/ " + it.unit} />
          ) : hasPrice ? (
            <>
              <Stat label={t.net.item.price} value={moneyShort(m.price)} hint={t.net.item.trend(m.trend)} tone={m.trend >= 0 ? "good" : "bad"} />
              <Stat label={t.net.item.demand} value={count(m.demand)} hint={t.net.item.perDay} />
              <Stat label={t.net.item.quality} value={String(m.quality)} hint={t.net.item.qualityHint} />
            </>
          ) : null}
        </StatGrid>
      </Panel>
      {it.kind === "raw" ? <RawBlock id={id} /> : null}
      {it.recipe ? <RecipeBlock id={id} now={now} today={today} /> : null}
      {!it.recipe && it.kind !== "raw" ? <LegacyBlock id={id} /> : null}
      {it.sellable ? <SellBlock id={id} today={today} /> : null}
      {it.recipe ? <ChainBlock id={id} /> : null}
      <UsedBy id={id} />
    </>
  );
}

function RawBlock({ id }: { id: string }) {
  return (
    <Panel overline={t.net.item.rawOverline} title={t.net.item.rawTitle} icon="raw">
      <Note icon="info">{t.net.item.rawNote}</Note>
      <GameButton testID="item-supply" label={t.net.item.supplyBtn} icon="truck" onPress={() => go(ROUTE.supply(id))} />
    </Panel>
  );
}

function LegacyBlock({ id }: { id: string }) {
  const it = items[id];
  const plant = it.store === "plant";
  return (
    <Panel overline={t.net.item.legacyOverline} title={plant ? t.net.item.legacyPlant : t.net.item.legacyGoods} icon="factory">
      <Note icon="info">{plant ? t.net.item.legacyPlantNote : t.net.item.legacyGoodsNote}</Note>
      <GameButton
        testID="item-legacy-go"
        variant="secondary"
        label={plant ? t.net.item.openIndustry : t.net.item.openWorkshop}
        icon={plant ? "factory" : "production"}
        onPress={() => go(plant ? ROUTE.industry : "/urun?id=" + id)}
      />
    </Panel>
  );
}

function RecipeBlock({ id, now, today }: { id: string; now: number; today: number }) {
  const { g, execute } = useAtolye();
  const it = items[id];
  const r = it.recipe!;
  const lines = netOf(g).lines.filter((l) => l.machine === r.machine);
  const st = itemStatus(g, id, now);
  const [pick, setPick] = useState("");
  const line = lines.find((l) => l.id === pick) ?? lines.find((l) => l.id === st.line) ?? lines[0] ?? null;
  const stats = line ? lineStats(line) : null;
  const [lotsRaw, setLots] = useState(1);
  const lots = Math.max(1, Math.min(lotsRaw, stats?.maxLots ?? 1));
  const second = Math.floor(now / 1000);
  const plan = useMemo(
    () => (line ? planJob(g, line.id, id, lots, now) : null),
    // Plan saniyelik saatle yenilenir (hat boşalması, aşınma).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [g.rev, line?.id, id, lots, second],
  );
  const e = estimate(g, id, today, line);
  const mach = machines[r.machine];
  const topTier = lines.reduce((a, l) => Math.max(a, l.tier), 0);
  return (
    <>
      <Panel kind={st.status === "ready" ? "accent" : "plate"} overline={t.net.item.statusOverline} title={t.net.status[st.status]} icon="info" testID="item-status">
        <Pill text={t.net.status[st.status]} tone={STATUS_TONE[st.status]} />
        <Txt variant="body" color={color.textDim}>{st.reason}</Txt>
        {st.fix ? <GameButton testID="item-fix" variant="secondary" size="md" label={st.fix.label} onPress={() => go(st.fix!.route)} /> : null}
      </Panel>

      <Section title={t.net.item.recipe} />
      <Panel testID="item-recipe">
        <Row label={t.net.item.machine} value={mach.name} icon="machine" />
        <Row label={t.net.item.lineLevel} value={topTier ? t.common.level(topTier) + " / " + t.net.item.needTier(r.tier) : t.net.item.noLine} tone={topTier >= r.tier ? "good" : "bad"} />
        <Row label={t.net.item.output} value={r.out + " " + it.unit} />
        <Row label={t.net.item.time} value={duration(r.time)} last />
        <Txt variant="overline" color={color.muted}>{t.net.item.inputs.toLocaleUpperCase(intlLocale())}</Txt>
        {r.inputs.map((i) => {
          const inp = items[i.item];
          const h = haveOf(g, i.item);
          const ok = h >= i.qty;
          return (
            <Pressable
              key={i.item}
              testID={"input-" + i.item}
              accessibilityRole="button"
              accessibilityLabel={t.net.item.inputLabel(inp.name, count(h), count(i.qty))}
              onPress={() => go(inp.recipe || !inp.buyable ? "/kalem?id=" + i.item : ROUTE.supply(i.item))}
              style={({ pressed }) => [styles.input, pressed && { backgroundColor: color.surfaceHi }]}
            >
              <ProductArt id={i.item} size={40} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Txt variant="bodyStrong" numberOfLines={1}>{inp.name}</Txt>
                <Txt variant="small" color={color.muted} numberOfLines={1}>{inp.recipe ? t.net.item.inputMade : inp.buyable ? t.net.item.inputBuy : t.net.item.inputLegacy}</Txt>
              </View>
              <Txt variant="h3" color={ok ? color.good : color.bad} style={{ fontVariant: ["tabular-nums"] }}>{count(h)}/{count(i.qty)}</Txt>
            </Pressable>
          );
        })}
      </Panel>

      <Section title={t.net.item.estimate} hint={t.net.item.estimateHint} />
      <Panel testID="item-estimate">
        <Row label={t.net.item.material} value={moneyShort(e.material)} />
        <Row label={t.net.item.energy} value={moneyShort(e.energy)} />
        <Row label={t.net.item.labor} value={moneyShort(e.labor)} />
        <Row label={t.net.item.totalCost} value={moneyShort(e.cost)} strong />
        <Row label={t.net.item.batchTime} value={duration(e.time)} />
        <Row label={t.net.item.units} value={e.units + " " + it.unit} />
        <Row label={t.net.item.revenue} value={moneyShort(e.net)} />
        <Row label={t.net.item.profit} value={moneyShort(e.profit, { sign: true })} tone={e.profit >= 0 ? "good" : "bad"} strong />
        <Row label={t.net.item.perMinute} value={moneyShort(e.perMinute, { sign: true }) + t.net.catalog.perMin} tone={e.perMinute >= 0 ? "good" : "bad"} />
        <Row label={t.net.item.scrap} value={t.net.item.scrapValue(r.out - e.units, r.out)} last />
      </Panel>

      <Section title={t.net.item.production} />
      <Panel kind="plate" testID="item-production">
        {line && plan && stats ? (
          <>
            <Txt variant="overline" color={color.muted}>{t.net.item.pickLine.toLocaleUpperCase(intlLocale())}</Txt>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
              {lines.map((l) => (
                <Chip key={l.id} label={t.net.item.lineChip(l.id, l.tier, l.jobs.length)} active={l.id === line.id} onPress={() => setPick(l.id)} />
              ))}
            </ScrollView>
            <Stepper label={t.net.item.lots} value={lots} min={1} max={stats.maxLots} onChange={setLots} format={(v) => t.net.item.lotsValue(v, v * r.out, it.unit)} />
            <Row label={t.net.item.planTime} value={duration(plan.time)} />
            <Row label={t.net.item.planCost} value={moneyShort(plan.material + plan.energy + plan.labor)} />
            <Row label={t.net.item.planReady} value={plan.start > now ? t.net.item.startsIn(clock(plan.start - now)) : t.net.item.startsNow} last />
            <GameButton
              testID="queue-production"
              label={t.net.item.queue}
              sub={t.net.item.queueSub(lots, moneyShort(plan.energy + plan.labor))}
              icon="production"
              successLabel={t.net.item.queued}
              locked={plan.ok ? undefined : plan.reason}
              onPress={() => execute("lineQueue", { line: line.id, item: id, qty: lots })}
            />
            {!plan.ok && plan.fix ? (
              <GameButton testID="queue-fix" variant="secondary" size="md" label={plan.fix.label} onPress={() => go(plan.fix!.route)} />
            ) : null}
          </>
        ) : (
          <>
            <Note icon="alert" tone="accent">{st.status === "locked" ? st.reason : t.net.item.noLineNote(mach.name)}</Note>
            <GameButton testID="item-build-line" variant="secondary" size="md" label={st.fix?.label ?? t.net.item.buildLine} onPress={() => go(st.fix?.route ?? ROUTE.lines)} />
          </>
        )}
      </Panel>
    </>
  );
}

function SellBlock({ id, today }: { id: string; today: number }) {
  const { g, execute } = useAtolye();
  const it = items[id];
  const have = haveOf(g, id);
  const m = netMarket(g, id, today);
  const chips = sellChips(have, m.demand, it.recipe?.out ?? 1);
  const [pick, setPick] = useState(0);
  const max = Math.min(have, m.demand);
  const qty = chips.length ? Math.min(Math.max(pick, 1), max) : 0;
  const q = sellQuote(g, id, Math.max(qty, 1), today);
  const lock = have < 1 ? t.net.item.sellNoStock : m.demand < 1 ? t.net.item.sellNoDemand : undefined;
  const chipLabel = (v: number) => (v === max && v !== 1 && v !== (it.recipe?.out ?? 1) ? t.net.item.sellMax(v) : String(v));
  return (
    <>
      <Section title={t.net.item.sell} hint={t.net.item.sellHint(count(m.demand), count(have), it.unit)} />
      <Panel testID="item-sell">
        {chips.length ? (
          <View style={styles.wrap}>
            {chips.map((v) => (
              <Chip key={v} label={chipLabel(v)} active={qty === v} onPress={() => setPick(v)} />
            ))}
          </View>
        ) : null}
        <Row label={t.net.item.sellUnit} value={moneyShort(q.unit)} />
        <Row label={t.net.item.sellDeduct} value={"−" + moneyShort(q.tax + q.freight) } />
        <Row label={t.net.item.sellNet} value={moneyShort(q.net * (qty ? 1 : 0), { sign: true })} tone="good" strong last />
        <GameButton
          testID="sell-net"
          label={t.net.item.sellBtn(qty)}
          sub={qty ? moneyShort(q.net) : undefined}
          icon="money"
          lockIcon="money"
          successLabel={t.net.item.sold}
          locked={lock}
          onPress={() => execute("netSell", { item: id, qty })}
        />
      </Panel>
    </>
  );
}

function ChainBlock({ id }: { id: string }) {
  const { g } = useAtolye();
  const rows = chainRows(id, 3);
  return (
    <>
      <Section title={t.net.item.chain} hint={t.net.item.chainHint} />
      <Panel testID="item-chain">
        {rows.map((r, i) => {
          const inp = items[r.item];
          const h = haveOf(g, r.item);
          return (
            <Pressable
              key={i + ":" + r.item}
              accessibilityRole="button"
              accessibilityLabel={inp.name + ", " + t.net.item.chainQty(+r.qty.toFixed(2), inp.unit)}
              onPress={() => router.navigate(itemRoute(r.item))}
              style={[styles.chain, { paddingLeft: (r.depth - 1) * 16 }]}
            >
              <Txt variant="small" color={color.faint}>{r.depth > 1 ? "└" : "•"}</Txt>
              <Txt variant="body" style={{ flex: 1 }} numberOfLines={1}>{inp.name}{r.cut ? " …" : ""}</Txt>
              <Txt variant="small" color={color.muted} style={{ fontVariant: ["tabular-nums"] }}>{t.net.item.chainQty(+r.qty.toFixed(2), inp.unit)}</Txt>
              <Txt variant="small" color={h > 0 ? color.good : color.faint} style={{ fontVariant: ["tabular-nums"], minWidth: 36, textAlign: "right" }}>{count(h)}</Txt>
            </Pressable>
          );
        })}
      </Panel>
    </>
  );
}

function UsedBy({ id }: { id: string }) {
  const list = usedBy(id);
  if (!list.length) return null;
  return (
    <>
      <Section title={t.net.item.usedBy} hint={t.net.item.usedByHint(list.length)} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }} testID="item-used-by">
        {list.map((u) => (
          <Pressable
            key={u}
            testID={"used-" + u}
            accessibilityRole="button"
            accessibilityLabel={items[u].name}
            onPress={() => router.navigate(itemRoute(u))}
            style={({ pressed }) => [styles.used, pressed && { backgroundColor: color.surfaceHi }]}
          >
            <ProductArt id={u} size={56} />
            <Txt variant="small" numberOfLines={2} style={{ textAlign: "center" }}>{items[u].name}</Txt>
          </Pressable>
        ))}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: "row", gap: space.md, alignItems: "center" },
  pills: { flexDirection: "row", gap: 6, flexWrap: "wrap" },
  wrap: { flexDirection: "row", gap: space.sm, flexWrap: "wrap" },
  input: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    padding: space.sm,
    borderRadius: radius.sm,
    backgroundColor: color.inset,
    borderWidth: 1,
    borderColor: color.line,
  },
  chain: { flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: 36, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: color.line },
  used: { width: 96, alignItems: "center", gap: 4, padding: space.sm, borderRadius: radius.sm, backgroundColor: color.surface, borderWidth: 1, borderColor: color.line },
});

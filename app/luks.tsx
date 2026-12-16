// Lüks Yaşam: kazançla araba, saat ve ev alma; koleksiyon, prestij seviyesi ve ev kirası.
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useAtolye } from "../src/session";
import { Screen } from "../src/design/Screen";
import { Chip, Empty, GameButton, Meter, Note, Panel, Pill, Popup, Section, Txt } from "../src/design/components";
import { LuxuryArt } from "../src/design/LuxuryArt";
import { money, moneyShort } from "../src/design/format";
import { color, radius, space } from "../src/design/tokens";
import { ROUTES } from "../src/game/advisor";
import { intlLocale } from "../src/i18n/core.ts";
import { lifestyle as o } from "../src/i18n/lifestyle";
import {
  LUX_ITEMS,
  LUX_KINDS,
  RENT_BPS,
  TIER_POINTS,
  dailyRent,
  luxValue,
  prestige,
  resaleOf,
  type LuxItem,
  type LuxKind,
} from "../src/lifestyle";

type Ask = { mode: "buy" | "sell"; item: LuxItem } | null;
const levelName = (n: number) => o.levels[String(n) as keyof typeof o.levels];
const itemName = (i: LuxItem) => o.items[i.id].name;

export default function Luxury() {
  const { g, execute } = useAtolye();
  const [kind, setKind] = useState<LuxKind>("watch");
  const [ask, setAsk] = useState<Ask>(null);
  const [done, setDone] = useState("");
  const lux = g.lux;
  const own = lux?.own ?? {};
  const p = prestige(lux);
  const funds = g.cash + g.bank;
  const owned = LUX_ITEMS.filter((i) => own[i.id] !== undefined);
  const progress = p.next === null ? 1 : (p.points - p.prev) / Math.max(1, p.next - p.prev);

  const confirm = () => {
    if (!ask) return;
    const r = execute(ask.mode === "buy" ? "luxBuy" : "luxSell", { id: ask.item.id });
    if (r.ok) {
      const paid = own[ask.item.id] ?? ask.item.price;
      setDone(ask.mode === "buy" ? o.done.bought(itemName(ask.item)) : o.done.sold(itemName(ask.item), money(resaleOf(ask.item.id, paid))));
      setAsk(null);
    }
    return r;
  };

  return (
    <Screen title={o.title} overline={o.overline} back={ROUTES.company} testID="screen-luks">
      <Panel kind="hero" overline={o.hero.overline} title={levelName(p.level)} icon="crown" right={<Pill text={String(p.level)} tone="gold" icon="level" />}>
        <View style={{ gap: space.xs }}>
          <Txt variant="small" color={color.textDim} testID="lux-points">{o.hero.points(p.points)}</Txt>
          <Meter value={progress} tone="gold" ticks={5} />
          <Txt variant="small" color={color.muted}>{p.next === null ? o.hero.max : o.hero.toNext(p.next - p.points, levelName(p.level + 1))}</Txt>
        </View>
        <View style={styles.kpis}>
          <Kpi label={o.hero.value} value={moneyShort(luxValue(lux))} />
          <Kpi label={o.hero.rent} value={moneyShort(dailyRent(lux))} tone={dailyRent(lux) ? color.good : color.text} />
          <Kpi label={o.hero.owned} value={owned.length + "/" + LUX_ITEMS.length} />
        </View>
        <Note icon="star" tone="gold">{p.level ? o.hero.perk(Math.round(p.perk * 100)) : o.hero.perkNone}</Note>
      </Panel>

      {done ? <Note icon="check" tone="good">{done}</Note> : null}

      <Section title={o.collection.title} hint={o.collection.hint} />
      {owned.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }} testID="lux-collection">
          {owned.map((i) => (
            <View key={i.id} style={styles.thumb} accessible accessibilityLabel={itemName(i)}>
              <View style={styles.thumbArt}>
                <LuxuryArt id={i.id} prefix={"c_" + i.id} />
              </View>
              <Txt variant="micro" color={color.textDim} numberOfLines={1}>{itemName(i)}</Txt>
            </View>
          ))}
        </ScrollView>
      ) : (
        <Empty icon="crown" title={o.collection.emptyTitle} text={o.collection.emptyText} />
      )}

      <View style={styles.chips}>
        {LUX_KINDS.map((k) => (
          <Chip key={k} testID={"lux-kind-" + k} label={o.kinds[k]} active={kind === k} onPress={() => setKind(k)} />
        ))}
      </View>

      {LUX_ITEMS.filter((i) => i.kind === kind).map((i) => {
        const paid = own[i.id];
        const has = paid !== undefined;
        const short = i.price - funds;
        return (
          <View key={i.id} style={[styles.card, has && styles.cardOwned]} testID={"lux-item-" + i.id}>
            <View style={styles.art}>
              <LuxuryArt id={i.id} />
              <View style={styles.badges}>
                <Pill text={o.card.tier(i.tier)} tone="neutral" />
                {has ? <Pill text={o.card.owned} tone="good" icon="check" /> : null}
              </View>
            </View>
            <View style={styles.body}>
              <View style={styles.head}>
                <Txt variant="h3" numberOfLines={1} style={{ flex: 1 }}>{itemName(i)}</Txt>
                <Pill text={o.card.points(TIER_POINTS[i.tier])} tone="gold" icon="star" />
              </View>
              <Txt variant="small" color={color.muted}>{o.items[i.id].line}</Txt>
              <View style={styles.head}>
                <Txt variant="h2" color={color.gold} style={{ flex: 1, fontVariant: ["tabular-nums"] }}>{money(i.price)}</Txt>
                {i.kind === "house" ? (
                  <Txt variant="small" color={color.good}>{o.card.rent(moneyShort(Math.floor((i.price * RENT_BPS) / 10000)))}</Txt>
                ) : null}
              </View>
              {has ? (
                <View style={styles.head}>
                  <Txt variant="small" color={color.textDim} style={{ flex: 1 }}>{o.card.resale(money(resaleOf(i.id, paid)))}</Txt>
                  <GameButton
                    testID={"lux-sell-" + i.id}
                    size="sm"
                    variant="secondary"
                    label={o.card.sell}
                    onPress={() => {
                      setDone("");
                      setAsk({ mode: "sell", item: i });
                      return "dialog";
                    }}
                  />
                </View>
              ) : (
                <GameButton
                  testID={"lux-buy-" + i.id}
                  size="md"
                  icon="store"
                  label={o.card.buy}
                  locked={short > 0 ? o.card.short(moneyShort(short)) : undefined}
                  lockIcon="lock"
                  onPress={() => {
                    setDone("");
                    setAsk({ mode: "buy", item: i });
                    return "dialog";
                  }}
                />
              )}
            </View>
          </View>
        );
      })}
      <Note>{o.how}</Note>

      <Popup
        visible={!!ask}
        onClose={() => setAsk(null)}
        title={ask ? (ask.mode === "buy" ? o.confirm.buyTitle(itemName(ask.item)) : o.confirm.sellTitle(itemName(ask.item))) : ""}
        tone={ask?.mode === "sell" ? "bad" : "gold"}
        testID="lux-confirm"
        actions={
          <>
            <GameButton size="md" variant="secondary" label={o.confirm.cancel} onPress={() => setAsk(null)} style={{ flex: 1 }} />
            <GameButton testID="lux-confirm-yes" size="md" label={o.confirm.yes} onPress={confirm} style={{ flex: 1 }} />
          </>
        }
      >
        {ask ? (
          <View style={{ gap: space.sm }}>
            <View style={styles.popupArt}>
              <LuxuryArt id={ask.item.id} prefix={"p_" + ask.item.id} />
            </View>
            {ask.mode === "buy" ? (
              <>
                <Txt variant="small" color={color.textDim} style={{ textAlign: "center" }}>
                  {o.confirm.buyBody(money(ask.item.price), TIER_POINTS[ask.item.tier])}
                </Txt>
                {ask.item.kind === "house" ? (
                  <Txt variant="small" color={color.good} style={{ textAlign: "center" }}>
                    {o.confirm.buyRent(money(Math.floor((ask.item.price * RENT_BPS) / 10000)))}
                  </Txt>
                ) : null}
              </>
            ) : (
              <Txt variant="small" color={color.textDim} style={{ textAlign: "center" }}>
                {o.confirm.sellBody(
                  money(resaleOf(ask.item.id, own[ask.item.id] ?? ask.item.price)),
                  money((own[ask.item.id] ?? ask.item.price) - resaleOf(ask.item.id, own[ask.item.id] ?? ask.item.price)),
                )}
              </Txt>
            )}
          </View>
        ) : null}
      </Popup>
    </Screen>
  );
}

function Kpi({ label, value, tone = color.text }: { label: string; value: string; tone?: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }} accessible accessibilityLabel={label + ": " + value}>
      <Txt variant="micro" color={color.muted}>{label.toLocaleUpperCase(intlLocale())}</Txt>
      <Txt variant="h3" color={tone} numberOfLines={1} adjustsFontSizeToFit style={{ fontVariant: ["tabular-nums"] }}>{value}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  kpis: { flexDirection: "row", gap: space.md },
  chips: { flexDirection: "row", gap: space.sm, flexWrap: "wrap" },
  card: { borderRadius: radius.md, backgroundColor: color.surface, borderWidth: 1, borderColor: color.line, overflow: "hidden" },
  cardOwned: { borderColor: color.good },
  art: { width: "100%", aspectRatio: 1.5, backgroundColor: color.inset },
  badges: { position: "absolute", top: space.sm, left: space.sm, right: space.sm, flexDirection: "row", justifyContent: "space-between" },
  body: { padding: space.md, gap: space.xs },
  head: { flexDirection: "row", alignItems: "center", gap: space.sm },
  thumb: { width: 132, gap: 4 },
  thumbArt: { width: 132, height: 88, borderRadius: radius.sm, overflow: "hidden", borderWidth: 1, borderColor: color.line },
  popupArt: { width: "100%", aspectRatio: 1.5, borderRadius: radius.sm, overflow: "hidden" },
});

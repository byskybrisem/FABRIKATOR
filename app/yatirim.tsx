// Yatırım merkezi: bütün yatırım seçeneklerini 4 kategoride (Yatırım, Operasyon, Stratejik gelişim, Prestij) toplar;
// filtre ve sıralama (bedel, geri dönüş); her satırda bedel, tahmini geri dönüş, kilit nedeni, ilgili ekrana git veya doğrudan uygula.
// Mantık src/screens/empireGroup.ts'de. Devralma/pay alımı bedeli rakip ekranında teklifle belirlenir (gizli rezervasyon fiyatı).
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { useAtolye } from "../src/session";
import { Screen } from "../src/design/Screen";
import { Chip, Empty, GameButton, Note, Panel, Pill, Row, Section } from "../src/design/components";
import { moneyShort } from "../src/design/format";
import { space } from "../src/design/tokens";
import { ROUTES } from "../src/game/advisor";
import { INVEST_CATS, INVEST_SORTS, investView, type InvestFilter, type InvestRow } from "../src/screens/empireGroup";
import { Gate, HeaderPanel } from "../src/screens/groupParts";
import { corpGroup as o } from "../src/i18n/corpGroup";

const PAGE = 8;

export default function Invest() {
  const { g } = useAtolye();
  const [cat, setCat] = useState<InvestFilter["cat"]>("all");
  const [ready, setReady] = useState(false);
  const [sort, setSort] = useState<InvestFilter["sort"]>("default");
  const [more, setMore] = useState<Record<string, number>>({});
  if (!g.corp.on) return <Gate title={o.invest.title} overline={o.invest.overline} testID="screen-invest" />;
  const view = investView(g, { cat, ready, sort });
  const groups = INVEST_CATS.filter((c) => cat === "all" || c === cat);
  return (
    <Screen title={o.invest.title} overline={o.invest.overline} back={ROUTES.corp} testID="screen-invest">
      <HeaderPanel overline={o.invest.heroOverline} />

      <Section title={o.invest.filterTitle} hint={o.invest.filterHint} />
      <View style={styles.chips} testID="invest-cats">
        <View testID="invest-cat-all"><Chip label={o.invest.catAll} active={cat === "all"} onPress={() => setCat("all")} /></View>
        {INVEST_CATS.map((c) => (
          <View key={c} testID={"invest-cat-" + c}>
            <Chip label={o.invest.cat[c] + " · " + view.counts[c].ready + "/" + view.counts[c].total} active={cat === c} onPress={() => setCat(c)} />
          </View>
        ))}
      </View>
      <View style={styles.chips} testID="invest-sort">
        {INVEST_SORTS.map((s) => (
          <View key={s} testID={"invest-sort-" + s}><Chip label={o.invest.sort[s]} active={sort === s} onPress={() => setSort(s)} icon="arrowDown" /></View>
        ))}
        <View testID="invest-ready"><Chip label={o.invest.readyOnly} active={ready} onPress={() => setReady(!ready)} icon="check" /></View>
      </View>

      {groups.map((c) => {
        const rows = view.rows.filter((r) => r.category === c);
        const shown = more[c] ?? PAGE;
        return (
          <View key={c} style={{ gap: space.md }} testID={"invest-group-" + c}>
            <Section title={o.invest.cat[c]} hint={o.invest.catHint[c]} right={<Pill text={view.counts[c].ready + "/" + view.counts[c].total} tone={view.counts[c].ready ? "good" : "neutral"} />} />
            {rows.length ? rows.slice(0, shown).map((r) => <OptionCard key={r.id} r={r} />) : <Empty icon="info" title={o.invest.emptyTitle} text={o.invest.emptyText} />}
            {rows.length > shown ? <GameButton testID={"invest-more-" + c} size="sm" variant="ghost" label={o.invest.more(rows.length - shown)} onPress={() => { setMore({ ...more, [c]: shown + PAGE }); return "dialog"; }} /> : null}
          </View>
        );
      })}
    </Screen>
  );
}

function OptionCard({ r }: { r: InvestRow }) {
  const { execute } = useAtolye();
  return (
    <Panel kind="inset" testID={"invest-" + r.id} title={r.name} right={<Pill text={r.block ? o.invest.locked : o.invest.ready} tone={r.block ? "neutral" : "good"} icon={r.block ? "lock" : "check"} />}>
      <Row label={o.invest.cost} value={r.costKnown ? moneyShort(r.cost) : o.invest.costNegotiated} />
      <Row label={o.invest.payback} value={r.payback ? o.invest.paybackVal(r.payback) : o.invest.paybackNone} last />
      {r.block ? <Note icon="lock" tone="accent">{r.block}</Note> : null}
      <View style={styles.btnRow}>
        {r.direct ? (
          <GameButton testID={"btn-invest-apply-" + r.id} size="md" icon="plus" label={o.invest.apply} sub={moneyShort(r.cost)} successLabel={o.invest.done} locked={r.block || undefined} style={styles.flex} onPress={() => execute(r.cmd, r.arg)} />
        ) : null}
        <GameButton testID={"btn-invest-go-" + r.id} size="md" variant="secondary" icon="chevronRight" label={o.invest.go} style={styles.flex} onPress={() => { router.navigate(r.route as never); return "dialog"; }} />
      </View>
    </Panel>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  btnRow: { flexDirection: "row", gap: space.sm },
  flex: { flex: 1 },
});

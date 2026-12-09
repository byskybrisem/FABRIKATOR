// Fuar: güncel/sonraki fuar kartı (tema, ağırlıklar, ödüller), prototip atölyesi (canlı puan önizlemesi) ve girişler.
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useAtolye } from "../src/session";
import { Screen } from "../src/design/Screen";
import { Chip, Empty, GameButton, Meter, Note, Panel, Pill, Row, Section, Stepper, Txt } from "../src/design/components";
import { duration, moneyShort } from "../src/design/format";
import { color, space } from "../src/design/tokens";
import { ROUTES } from "../src/game/advisor";
import { entryRows, fairOverview, fairPreview, catName, type FairCard } from "../src/screens/activities";
import { activities as o } from "../src/i18n/activities";
import { intlLocale } from "../src/i18n/core.ts";
import { screensB as sb } from "../src/i18n/screensB";

export default function Fair() {
  const { g, now, execute } = useAtolye();
  const ov = fairOverview(g, now);
  const [cat, setCat] = useState("");
  const [q, setQ] = useState(3);
  const [d, setD] = useState(3);
  const [i, setI] = useState(2);
  const [tier, setTier] = useState(2);
  const chosen = ov.categories.includes(cat) ? cat : (ov.categories[0] ?? "");
  const design = { cat: chosen, q, d, i, tier };
  const pv = fairPreview(g, design, ov.info);
  const rows = entryRows(g);
  return (
    <Screen title={o.fair.title} overline={o.fair.overline} back={ROUTES.events} testID="screen-fuar">
      <FairPanel c={ov.current} title={o.fair.currentTitle} left={ov.left} hero />
      <FairPanel c={ov.next} title={o.fair.nextTitle} />

      <Section title={o.fair.workshop} hint={o.fair.workshopHint} />
      {ov.entered ? (
        <Note icon="check" tone="good">{o.fair.entered}</Note>
      ) : ov.categories.length === 0 ? (
        <Empty icon="lock" title={o.fair.workshop} text={o.fair.noCategory} />
      ) : (
        <Panel kind="plate" testID="fair-workshop" overline={o.fair.category} title={catName(chosen)}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {ov.categories.map((c) => (
              <View key={c} testID={"fair-cat-" + c}><Chip label={catName(c)} active={c === chosen} onPress={() => setCat(c)} /></View>
            ))}
          </ScrollView>
          <Stepper label={o.fair.q} value={q} min={1} max={5} onChange={setQ} />
          <Stepper label={o.fair.d} value={d} min={1} max={5} onChange={setD} />
          <Stepper label={o.fair.i} value={i} min={1} max={5} onChange={setI} />
          <Stepper label={o.fair.tier} value={tier} min={1} max={4} format={(n) => o.fair.tierVal(n, moneyShort(ov.info.budgets[n - 1]))} onChange={setTier} />
          <Note icon={pv.left < 0 || pv.check ? "alert" : "info"} tone={pv.check ? "bad" : "neutral"}>{pv.check || o.fair.points(pv.left, pv.cap)}</Note>
          <Section title={o.fair.preview} />
          {pv.rows.map((r) => (
            <View key={r.key} testID={"fair-prev-" + r.key} style={{ gap: 2 }}>
              <View style={styles.between}>
                <Txt variant="small" color={color.muted}>{r.label + " (×" + r.weight + ")"}</Txt>
                <Txt variant="small" style={{ fontVariant: ["tabular-nums"] }}>{Math.round(r.value)}</Txt>
              </View>
              <Meter value={r.value / 100} tone={r.weight >= 25 ? "accent" : "tech"} />
            </View>
          ))}
          <Row label={o.fair.total} value={pv.total + " / 100"} strong tone="accent" />
          <Row label={o.fair.cost} value={moneyShort(pv.cost)} last />
          <GameButton
            testID="btn-fair-enter"
            size="md"
            icon="trophy"
            label={o.fair.enter}
            sub={moneyShort(pv.cost)}
            locked={pv.check || (g.cash < pv.cost ? sb.fuar.cashShort : undefined)}
            onPress={() => execute("actFairEnter", { act: { id: ov.info.id, cat: chosen, q, d, i, tier } })}
          />
        </Panel>
      )}

      <Section title={o.fair.entries} />
      {rows.length === 0 ? <Empty icon="trophy" title={o.fair.entries} text={o.fair.entriesNone} /> : null}
      {rows.map((e) => (
        <Panel
          key={e.id}
          kind={e.pending ? "inset" : e.rank === 1 ? "gold" : "plate"}
          testID={"fair-entry-" + e.id}
          overline={e.themeLabel + " · " + e.id}
          title={e.design}
          right={<Pill text={e.pending ? o.fair.pending : o.fair.rank(e.rank, e.field)} tone={e.pending ? "neutral" : e.rank <= 3 ? "gold" : "neutral"} icon="trophy" />}
        >
          {e.pending ? (
            <Note icon="time">{duration(Math.max(0, e.closes - now))}</Note>
          ) : (
            <>
              <Row label={o.fair.prize} value={moneyShort(e.prize)} tone={e.prize > e.spent ? "good" : "neutral"} />
              <Row label={o.fair.reward} value={e.reward} />
              <Txt variant="overline" color={color.muted}>{o.fair.compare.toLocaleUpperCase(intlLocale())}</Txt>
              {e.gaps.map((gp) => (
                <Row key={gp.key} label={gp.label + " (×" + gp.weight + ")"} value={o.fair.you + " " + gp.mine + " · " + o.fair.winner + " " + gp.best} tone={gp.gap > 0 ? "bad" : "neutral"} />
              ))}
              <Row label={o.fair.total} value={e.playerTotal + " · " + e.winnerTotal} last />
              <Note icon="info" tone={e.rank === 1 ? "good" : "accent"}>{e.why}</Note>
            </>
          )}
        </Panel>
      ))}
    </Screen>
  );
}

function FairPanel({ c, title, left, hero }: { c: FairCard; title: string; left?: number; hero?: boolean }) {
  return (
    <Panel
      kind={hero ? "hero" : "inset"}
      testID={hero ? "fair-current" : "fair-next"}
      overline={title}
      title={c.themeLabel + " " + o.fair.theme.toLocaleLowerCase(intlLocale())}
      icon="trophy"
      right={<Pill text={c.prestige ? o.fair.prestige : o.fair.level(c.level)} tone={c.prestige ? "gold" : "tech"} icon="level" />}
    >
      {left !== undefined ? <Row label={o.fair.closes} value={duration(left)} tone="accent" /> : null}
      <Txt variant="overline" color={color.muted}>{o.fair.weights.toLocaleUpperCase(intlLocale())}</Txt>
      {c.weights.map((w) => (
        <View key={w.key} style={{ gap: 2 }}>
          <View style={styles.between}>
            <Txt variant="small" color={color.muted}>{w.label}</Txt>
            <Txt variant="small" style={{ fontVariant: ["tabular-nums"] }}>{"%" + w.weight}</Txt>
          </View>
          <Meter value={w.weight / 50} tone={w.weight >= 40 ? "accent" : "tech"} />
        </View>
      ))}
      <Txt variant="overline" color={color.muted}>{o.fair.prizes.toLocaleUpperCase(intlLocale())}</Txt>
      {c.prizes.map((p, idx) => (
        <Row key={p.place} label={o.fair.place(p.place)} value={moneyShort(p.amount)} last={idx === c.prizes.length - 1} />
      ))}
    </Panel>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: "row", gap: space.sm },
  between: { flexDirection: "row", justifyContent: "space-between" },
});

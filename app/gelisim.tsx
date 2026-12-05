// Gelişim: Ar-Ge (6 alan × 10 seviye), sertifikalar, prestij yatırımları ve süren yapımlar. Mantık src/screens/empireGroup.ts'de.
import { StyleSheet, View } from "react-native";
import { useAtolye } from "../src/session";
import { Screen } from "../src/design/Screen";
import { Empty, GameButton, Note, Panel, Pill, Row, Section, Txt } from "../src/design/components";
import { moneyShort } from "../src/design/format";
import { color, radius } from "../src/design/tokens";
import { ROUTES } from "../src/game/advisor";
import { allBuilds, certRows, prestigeRows, researchRows, type ResearchRow } from "../src/screens/empireGroup";
import { Gate, HeaderPanel } from "../src/screens/groupParts";
import { corpGroup as o } from "../src/i18n/corpGroup";

export default function Growth() {
  const { g, now, execute } = useAtolye();
  if (!g.corp.on) return <Gate title={o.growth.title} overline={o.growth.overline} testID="screen-growth" />;
  const research = researchRows(g, now);
  const certs = certRows(g);
  const prestige = prestigeRows(g, now);
  const builds = allBuilds(g, now);
  return (
    <Screen title={o.growth.title} overline={o.growth.overline} back={ROUTES.corp} testID="screen-growth">
      <HeaderPanel overline={o.growth.heroOverline} />

      <Section title={o.growth.buildsTitle} hint={o.growth.buildsHint} />
      {builds.length ? (
        <Panel kind="inset" testID="growth-builds">
          {builds.map((b, i) => <Row key={b.id} label={b.title + (b.sub ? " · " + b.sub : "")} value={b.leftText} icon="time" last={i === builds.length - 1} />)}
        </Panel>
      ) : (
        <Note icon="info">{o.growth.buildsEmpty}</Note>
      )}

      <Section title={o.growth.researchTitle} hint={o.growth.researchHint} />
      {research.map((r) => (
        <ResearchCard key={r.id} r={r} />
      ))}

      <Section title={o.growth.certsTitle} hint={o.growth.certsHint} />
      {certs.map((c) => (
        <Panel key={c.id} kind="inset" testID={"cert-" + c.id} title={c.name} right={<Pill text={c.owned ? o.growth.owned : o.common.tierShort(c.tier)} tone={c.owned ? "good" : "neutral"} icon={c.owned ? "check" : "lock"} />}>
          <Txt variant="small" color={color.muted}>{c.effect}</Txt>
          <Row label={o.growth.price} value={moneyShort(c.price)} />
          <Row label={o.growth.upkeep} value={moneyShort(c.upkeep) + o.common.perPeriod} last />
          <GameButton testID={"btn-cert-" + c.id} size="md" icon="shield" label={o.growth.certBuy} sub={moneyShort(c.price)} successLabel={o.common.done} lockIcon={c.owned ? "check" : "lock"} locked={c.owned ? o.growth.owned : c.block || undefined} onPress={() => execute("certBuy", { cert: c.id })} />
        </Panel>
      ))}

      <Section title={o.growth.prestigeTitle} hint={o.growth.prestigeHint} />
      {prestige.length ? prestige.map((p) => (
        <Panel key={p.id} kind={p.owned ? "gold" : "inset"} testID={"prestige-" + p.id} title={p.name} right={<Pill text={p.owned ? o.growth.owned : o.common.tierShort(p.tier)} tone={p.owned ? "gold" : "neutral"} icon={p.owned ? "star" : "lock"} />}>
          <Txt variant="small" color={color.muted}>{p.effect}</Txt>
          <Row label={o.growth.price} value={moneyShort(p.price)} />
          <Row label={o.growth.points} value={"+" + p.points} last />
          {p.pending ? <Note icon="time" tone="accent">{p.pending.leftText}</Note> : null}
          {!p.owned ? <GameButton testID={"btn-prestige-" + p.id} size="md" icon="star" label={o.growth.prestigeBuy} sub={moneyShort(p.price)} successLabel={o.common.done} locked={p.block || undefined} onPress={() => execute("prestigeBuy", { prestige: p.id })} /> : null}
        </Panel>
      )) : <Empty icon="star" title={o.growth.prestigeTitle} text={o.growth.buildsEmpty} />}
    </Screen>
  );
}

function ResearchCard({ r }: { r: ResearchRow }) {
  const { execute } = useAtolye();
  const maxed = r.lv >= r.max;
  return (
    <Panel kind="inset" testID={"research-" + r.id} title={r.name} right={<Pill text={o.common.level(r.lv, r.max)} tone={maxed ? "good" : "neutral"} icon={maxed ? "check" : undefined} />}>
      <Txt variant="small" color={color.muted}>{r.effect}</Txt>
      <View style={styles.pips} accessible accessibilityRole="progressbar" accessibilityLabel={o.growth.pipsLabel(r.name, r.lv, r.max)} accessibilityValue={{ min: 0, max: r.max, now: r.lv }}>
        {Array.from({ length: r.max }, (_, i) => <View key={i} style={[styles.pip, i < r.lv && { backgroundColor: color.tech, borderColor: color.tech }]} />)}
      </View>
      {maxed ? (
        <Note icon="check" tone="good">{o.growth.maxed}</Note>
      ) : (
        <>
          <Row label={o.growth.price} value={moneyShort(r.cost)} />
          <Row label={o.growth.time} value={o.common.periods(r.time)} last />
        </>
      )}
      {r.pending ? <Note icon="time" tone="accent">{r.pending.leftText}</Note> : null}
      <GameButton testID={"btn-research-" + r.id} size="md" icon="research" label={o.growth.researchBuy} sub={maxed ? undefined : moneyShort(r.cost)} successLabel={o.common.done} lockIcon={maxed ? "check" : "lock"} locked={maxed ? o.growth.maxed : r.block || undefined} onPress={() => execute("research", { research: r.id })} />
    </Panel>
  );
}

const styles = StyleSheet.create({
  pips: { flexDirection: "row", gap: 3 },
  pip: { flex: 1, height: 10, borderRadius: radius.xs, borderWidth: 1, borderColor: color.lineHi, backgroundColor: color.inset },
});

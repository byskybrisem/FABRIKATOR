// Mega projeler: 11 proje kartı (toplam bedel ve süre, 5 aşamalı zaman çizelgesi, sıradaki aşamanın bedeli ve süresi,
// etkisi, kademe kilidi). Kol seçen projede ilk aşamadan önce kol seçilir. Mantık src/screens/empireGroup.ts'de.
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useAtolye } from "../src/session";
import { Screen } from "../src/design/Screen";
import { Chip, GameButton, Note, Panel, Pill, Row, Section, Txt } from "../src/design/components";
import { Icon } from "../src/design/icons";
import { moneyShort } from "../src/design/format";
import { color, radius, space } from "../src/design/tokens";
import { ROUTES } from "../src/game/advisor";
import { branchNames, type Branch } from "../src/production/data";
import { megaBlockFor, megaBranches, megaRows, type MegaRow, type PhaseRow } from "../src/screens/empireGroup";
import { Gate, HeaderPanel } from "../src/screens/groupParts";
import { corpGroup as o } from "../src/i18n/corpGroup";
import { intlLocale } from "../src/i18n/core.ts";

export default function Megas() {
  const { g, now } = useAtolye();
  const [branches, setBranches] = useState<Record<string, Branch>>({});
  if (!g.corp.on) return <Gate title={o.megas.title} overline={o.megas.overline} testID="screen-megas" />;
  const rows = megaRows(g, now);
  const owned = megaBranches(g);
  const done = rows.filter((r) => r.done).length;
  return (
    <Screen title={o.megas.title} overline={o.megas.overline} back={ROUTES.corp} testID="screen-megas">
      <HeaderPanel overline={o.megas.heroOverline} />
      <Note icon="info">{o.megas.intro(done, rows.length)}</Note>
      <Section title={o.megas.listTitle} hint={o.megas.listHint} />
      {rows.map((r) => (
        <MegaCard key={r.id} r={r} owned={owned} branch={branches[r.id] ?? owned[0] ?? ""} onBranch={(b) => setBranches({ ...branches, [r.id]: b })} block={megaBlockFor(g, r.id, r.branch || branches[r.id] || owned[0] || "")} />
      ))}
    </Screen>
  );
}

const PHASE_TONE = { done: color.good, building: color.accent, next: color.tech, future: color.line } as const;

function MegaCard({ r, owned, branch, onBranch, block }: { r: MegaRow; owned: Branch[]; branch: Branch | ""; onBranch: (b: Branch) => void; block: string }) {
  const { execute } = useAtolye();
  const pick = r.needsBranch && r.ph === 0;
  const kind = r.done ? "gold" : r.tierLocked ? "plate" : "tech";
  return (
    <Panel kind={kind} testID={"mega-" + r.id} overline={o.megas.tierLabel(r.tier)} title={r.name} right={<Pill text={r.done ? o.megas.done : o.megas.phaseOf(r.ph)} tone={r.done ? "good" : r.tierLocked ? "neutral" : "tech"} icon={r.done ? "check" : r.tierLocked ? "lock" : "level"} />}>
      <Txt variant="small" color={color.textDim}>{r.effect}</Txt>
      <Row label={o.megas.total} value={moneyShort(r.cost)} />
      <Row label={o.megas.totalTime} value={o.common.periods(r.time)} />
      <Row label={o.megas.prestige} value={"+" + r.prestige} last />
      <View style={styles.timeline} testID={"mega-timeline-" + r.id} accessible accessibilityLabel={o.megas.timelineLabel(r.name, r.phases.map((p) => p.name + " " + o.megas.phaseState[p.state]).join(", "))}>
        {r.phases.map((p) => <Phase key={p.index} p={p} />)}
      </View>
      {r.building ? <Note icon="time" tone="accent">{o.megas.building(r.phases[r.ph]?.name ?? "", r.building.leftText)}</Note> : null}
      {r.next && !r.done ? (
        <>
          <Row label={o.megas.nextPhase(r.next.name)} value={moneyShort(r.next.cost)} />
          <Row label={o.megas.nextTime} value={o.common.periods(r.next.time)} last />
        </>
      ) : null}
      {pick ? (
        <View testID={"mega-branch-" + r.id}>
          <Txt variant="overline" color={color.muted}>{o.megas.pickBranch.toLocaleUpperCase(intlLocale())}</Txt>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {owned.length ? owned.map((b) => <View key={b} testID={"mega-branch-" + r.id + "-" + b}><Chip label={branchNames[b]} active={branch === b} onPress={() => onBranch(b)} icon="factory" /></View>) : <Note icon="info">{o.megas.noFactory}</Note>}
          </ScrollView>
        </View>
      ) : r.needsBranch && r.branch ? <Note icon="factory">{o.megas.chosenBranch(branchNames[r.branch])}</Note> : null}
      {!r.done ? (
        <GameButton
          testID={"btn-mega-" + r.id}
          size="md"
          icon="plus"
          label={o.megas.start}
          sub={r.next ? r.next.name + " · " + moneyShort(r.next.cost) : undefined}
          successLabel={o.common.done}
          locked={block || undefined}
          onPress={() => execute("megaStart", { mega: r.id, branch: branch || undefined })}
        />
      ) : null}
    </Panel>
  );
}

function Phase({ p }: { p: PhaseRow }) {
  const c = PHASE_TONE[p.state];
  return (
    <View style={[styles.phase, { borderColor: c }]}>
      <Icon name={p.state === "done" ? "check" : p.state === "building" ? "time" : p.state === "next" ? "next" : "lock"} size={14} color={c} />
      <Txt variant="micro" color={p.state === "future" ? color.muted : color.text} numberOfLines={2} style={{ textAlign: "center" }}>{p.name}</Txt>
      <Txt variant="micro" color={color.muted} numberOfLines={1}>{moneyShort(p.cost)}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  timeline: { flexDirection: "row", gap: space.xs },
  phase: { flex: 1, minWidth: 0, alignItems: "center", gap: 2, paddingVertical: space.sm, paddingHorizontal: 2, borderRadius: radius.sm, borderWidth: 1, backgroundColor: color.inset },
  chips: { gap: space.sm, paddingVertical: space.xs },
});

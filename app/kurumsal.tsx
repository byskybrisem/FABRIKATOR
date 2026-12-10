// Kurumsal şirket profili: kademe merdiveni (7 kademe, her şartın ilerlemesi), açılan avantajlar, şirket değeri
// kalemleri ve kurumsal yapıya geçiş. Ekran mantığı src/screens/empireOps.ts'de (saf, testli).
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { useAtolye } from "../src/session";
import { Screen } from "../src/design/Screen";
import { GameButton, Meter, Note, Panel, Pill, Row, Section, Txt } from "../src/design/components";
import { ProgressRing } from "../src/design/charts";
import { Icon, type IconName } from "../src/design/icons";
import { moneyShort } from "../src/design/format";
import { color, radius, space, type Tone } from "../src/design/tokens";
import { ROUTES } from "../src/game/advisor";
import { foundState, tierLadder, valueItems, type ReqRow, type TierRow, type TierState } from "../src/screens/empireOps";
import { corpOps as o } from "../src/i18n/corpOps";
import { corpGroup as cgp } from "../src/i18n/corpGroup";
import { intlLocale } from "../src/i18n/core.ts";

const STATE_TEXT: Record<TierState, string> = {
  get done() { return o.corp.stateDone; },
  get current() { return o.corp.stateCurrent; },
  get next() { return o.corp.stateNext; },
  get future() { return o.corp.stateFuture; },
};
const STATE_TONE: Record<TierState, Tone> = { done: "good", current: "accent", next: "tech", future: "neutral" };
const STATE_ICON: Record<TierState, IconName> = { done: "check", current: "star", next: "arrowUp", future: "lock" };
const LINKS: { key: string; icon: IconName; title: string; hint: string; path: string }[] = [
  { key: "facilities", icon: "factory", get title() { return o.corp.linkFacilities; }, get hint() { return o.hub.facilitiesHint; }, path: ROUTES.facilities },
  { key: "land", icon: "sector", get title() { return o.corp.linkLand; }, get hint() { return o.hub.landHint; }, path: ROUTES.land },
  { key: "logistics", icon: "truck", get title() { return o.corp.linkLogistics; }, get hint() { return o.hub.logisticsHint; }, path: ROUTES.logistics },
  { key: "energy", icon: "energy", get title() { return o.corp.linkEnergy; }, get hint() { return o.hub.energyHint; }, path: ROUTES.energy },
  { key: "economy", icon: "finance", get title() { return o.corp.linkEconomy; }, get hint() { return o.hub.economyHint; }, path: ROUTES.economy },
];

/** Kurumsal ikinci grup: kurumsal yapı kapalıyken de açılır (ekranlar kapalı yapıda boş durum ve geçiş çağrısı gösterir). */
const GROUP_LINKS: { key: string; icon: IconName; title: string; hint: string; path: string }[] = [
  // Ekonomi kurumsal yapı açıkken yukarıdaki ilk grupta yer alır; kapalıyken buradan erişilir.
  { key: "economy", icon: "finance", get title() { return o.corp.linkEconomy; }, get hint() { return o.hub.economyHint; }, path: ROUTES.economy },
  { key: "invest", icon: "money", get title() { return cgp.links.invest.title; }, get hint() { return cgp.links.invest.hint; }, path: ROUTES.invest },
  { key: "trade", icon: "orders", get title() { return cgp.links.trade.title; }, get hint() { return cgp.links.trade.hint; }, path: ROUTES.trade },
  { key: "rivals", icon: "sector", get title() { return cgp.links.rivals.title; }, get hint() { return cgp.links.rivals.hint; }, path: ROUTES.rivals },
  { key: "holding", icon: "office", get title() { return cgp.links.holding.title; }, get hint() { return cgp.links.holding.hint; }, path: ROUTES.holding },
  { key: "megas", icon: "crown", get title() { return cgp.links.megas.title; }, get hint() { return cgp.links.megas.hint; }, path: ROUTES.megas },
  { key: "reports", icon: "finance", get title() { return cgp.links.reports.title; }, get hint() { return cgp.links.reports.hint; }, path: ROUTES.reports },
  { key: "growth", icon: "research", get title() { return cgp.links.growth.title; }, get hint() { return cgp.links.growth.hint; }, path: ROUTES.growth },
];

export default function Corporate() {
  const { g, execute } = useAtolye();
  const ladder = tierLadder(g);
  const found = foundState(g);
  const value = valueItems(g);
  const [open, setOpen] = useState<number[]>([]);
  const current = ladder.rows.find((r) => r.state === "current");
  const next = ladder.next;
  const toggle = (id: number) => setOpen((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  return (
    <Screen title={o.corp.title} overline={o.corp.overline} back={ROUTES.company} testID="screen-corp">
      <Panel kind="hero" overline={o.corp.heroOverline} title={moneyShort(value.total)} icon="office" testID="corp-hero" right={<Pill text={o.corp.tierLabel(ladder.tier, current?.name ?? "")} tone="gold" icon="level" />}>
        <View style={styles.heroRow}>
          {next ? (
            <ProgressRing
              testID="corp-next-ring"
              value={next.ratio}
              center={"%" + Math.round(next.ratio * 100)}
              caption={next.name}
              label={o.corp.nextTitle(next.name) + ", %" + Math.round(next.ratio * 100)}
              tint={color.tech}
            />
          ) : null}
          <View style={{ flex: 1, gap: space.xs }}>
            <Row label={o.corp.repLabel} value={String(Math.round(ladder.metrics.rep))} />
            <Row label={o.req.employees} value={ladder.metrics.employees.toLocaleString(intlLocale())} />
            <Row label={o.req.factories} value={String(ladder.metrics.factories)} last />
          </View>
        </View>
        {next ? <Note icon="arrowUp" tone="accent">{o.corp.reqMet(next.metCount, next.reqs.length)}</Note> : <Note icon="crown" tone="good">{o.corp.maxTier}</Note>}
      </Panel>

      {!found.on ? (
        <Panel kind="accent" title={o.corp.found} icon="unlock" testID="corp-found-panel">
          <Txt variant="small" color={color.textDim}>{o.corp.foundWhy}</Txt>
          {found.block ? <Note icon="lock" tone="accent">{found.block}</Note> : null}
          <GameButton
            testID="btn-corp-found"
            label={o.corp.found}
            sub={o.corp.foundSub}
            icon="unlock"
            successLabel={o.corp.foundDone}
            locked={found.ok ? undefined : found.block}
            onPress={() => execute("corpFound")}
          />
        </Panel>
      ) : (
        <>
          <Section title={o.corp.linksTitle} />
          <View style={styles.links}>
            {LINKS.map((l) => (
              <Pressable key={l.key} testID={"corp-link-" + l.key} accessibilityRole="button" accessibilityLabel={l.title + ", " + l.hint} onPress={() => router.navigate(l.path as never)} style={({ pressed }) => [styles.link, pressed && { backgroundColor: color.surfaceHi }]}>
                <Icon name={l.icon} size={22} color={color.accent} accent={color.text} />
                <View style={{ flex: 1 }}>
                  <Txt variant="bodyStrong">{l.title}</Txt>
                  <Txt variant="small" color={color.muted} numberOfLines={1}>{l.hint}</Txt>
                </View>
                <Icon name="chevronRight" size={18} color={color.faint} />
              </Pressable>
            ))}
          </View>
        </>
      )}

      <Section title={cgp.links.title} />
      <View style={styles.links}>
        {GROUP_LINKS.filter((l) => !(found.on && l.key === "economy")).map((l) => (
          <Pressable key={l.key} testID={"corp-link-" + l.key} accessibilityRole="button" accessibilityLabel={l.title + ", " + l.hint} onPress={() => router.navigate(l.path as never)} style={({ pressed }) => [styles.link, pressed && { backgroundColor: color.surfaceHi }]}>
            <Icon name={l.icon} size={22} color={color.accent} accent={color.text} />
            <View style={{ flex: 1 }}>
              <Txt variant="bodyStrong">{l.title}</Txt>
              <Txt variant="small" color={color.muted} numberOfLines={1}>{l.hint}</Txt>
            </View>
            <Icon name="chevronRight" size={18} color={color.faint} />
          </Pressable>
        ))}
      </View>

      <Section title={o.corp.ladderTitle} hint={o.corp.ladderHint} />
      {ladder.rows.map((r) => (
        <TierCard key={r.id} row={r} open={r.state === "next" || open.includes(r.id)} onToggle={() => toggle(r.id)} />
      ))}

      <Section title={o.corp.perksTitle} />
      <Panel kind="inset" testID="corp-perks">
        {ladder.unlockedPerks.length ? ladder.unlockedPerks.map((p) => <Note key={p} icon="check" tone="good">{p}</Note>) : <Note>{o.corp.perksNone}</Note>}
      </Panel>
      {next ? (
        <Panel kind="inset" title={o.corp.perksNext} overline={next.name} testID="corp-perks-next">
          {next.perks.map((p) => <Note key={p} icon="lock">{p}</Note>)}
        </Panel>
      ) : null}

      <Section title={o.corp.valueTitle} hint={o.corp.valueHint} />
      <Panel testID="corp-value">
        {value.items.map((i) => (
          <Row key={i.key} label={i.label} value={moneyShort(i.amount, { sign: i.key !== "equity" })} tone={i.tone} />
        ))}
        <Row label={o.corp.valueTotal} value={moneyShort(value.total)} strong last />
      </Panel>
    </Screen>
  );
}

function TierCard({ row, open, onToggle }: { row: TierRow; open: boolean; onToggle: () => void }) {
  const pct = Math.round(row.ratio * 100);
  return (
    <Panel kind={row.state === "current" ? "accent" : row.state === "next" ? "tech" : "plate"} testID={"tier-" + row.id}>
      <Pressable
        testID={"tier-toggle-" + row.id}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={o.corp.tierLabel(row.id, row.name) + ", " + STATE_TEXT[row.state] + ", %" + pct}
        onPress={onToggle}
        style={styles.tierHead}
      >
        <View style={[styles.tierIcon, { borderColor: row.state === "future" ? color.line : color.lineHi }]}>
          <Icon name={STATE_ICON[row.state]} size={18} color={row.state === "done" ? color.good : row.state === "current" ? color.accent : color.muted} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt variant="h3" numberOfLines={2}>{o.corp.tierLabel(row.id, row.name)}</Txt>
          {row.state !== "done" && row.state !== "current" ? <Txt variant="small" color={color.muted}>{o.corp.reqMet(row.metCount, row.reqs.length)}</Txt> : null}
        </View>
        <Pill text={STATE_TEXT[row.state]} tone={STATE_TONE[row.state]} />
      </Pressable>
      {row.state !== "done" && row.state !== "current" ? <Meter value={row.ratio} tone={STATE_TONE[row.state]} ticks={0} height={6} label={row.name} /> : null}
      {open && row.reqs.length ? (
        <View style={{ gap: space.sm }}>
          <Txt variant="overline" color={color.muted}>{o.corp.reqTitle.toLocaleUpperCase(intlLocale())}</Txt>
          {row.reqs.map((q) => <Req key={q.key} tier={row.id} q={q} />)}
          {row.perks.map((p) => <Note key={p} icon={row.state === "done" || row.state === "current" ? "check" : "lock"} tone={row.state === "done" || row.state === "current" ? "good" : "neutral"}>{p}</Note>)}
        </View>
      ) : null}
    </Panel>
  );
}

function Req({ tier, q }: { tier: number; q: ReqRow }) {
  return (
    <View testID={"req-" + tier + "-" + q.key} style={{ gap: 4 }}>
      <View style={styles.reqHead}>
        <Icon name={q.ok ? "check" : "todo"} size={14} color={q.ok ? color.good : color.muted} />
        <Txt variant="small" color={color.textDim} style={{ flex: 1 }} numberOfLines={2}>{q.label}</Txt>
        <Txt variant="small" color={q.ok ? color.good : color.text} style={{ fontVariant: ["tabular-nums"] }}>{q.haveText + " / " + q.needText}</Txt>
      </View>
      <Meter value={q.ratio} tone={q.ok ? "good" : "accent"} ticks={0} height={6} label={o.corp.reqLabelOf(q.label, q.haveText, q.needText)} />
    </View>
  );
}

const styles = StyleSheet.create({
  heroRow: { flexDirection: "row", alignItems: "center", gap: space.lg },
  links: { gap: space.sm },
  link: { flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 56, padding: space.md, borderRadius: radius.md, backgroundColor: color.surface, borderWidth: 1, borderColor: color.line },
  tierHead: { flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 44 },
  tierIcon: { width: 34, height: 34, borderRadius: radius.sm, borderWidth: 1, alignItems: "center", justifyContent: "center", backgroundColor: color.inset },
  reqHead: { flexDirection: "row", alignItems: "center", gap: space.sm },
});

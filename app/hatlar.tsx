// Üretim hatları: kollara göre makineler, aktif iş ve kuyruk, bakım, geliştirme ve yeni hat kurma.
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { useAtolye } from "../src/session";
import { Screen } from "../src/design/Screen";
import { usedBadge } from "../src/screens/activities";
import { Empty, GameButton, Meter, Note, Panel, Pill, Row, Section, Sheet, Txt } from "../src/design/components";
import { clock, duration, money, moneyShort } from "../src/design/format";
import { color, radius, space } from "../src/design/tokens";
import { day } from "../src/workshop";
import { items, machines, recipesFor } from "../src/production/catalog";
import {
  experience,
  lineBuyBlock,
  linePrice,
  tierBlock,
  activeJob,
  branchLines,
  branchSummary,
  MAX_LINES,
  MAX_LINES_PER_BRANCH,
  MAX_MODULE,
  MAX_TIER,
  MODULE_INFO,
  MODULES,
  netOf,
  projectedWear,
  QUEUE_MAX,
  serviceCost,
  upgradeQuote,
  WEAR_MAX,
  WEAR_STOP,
  ROUTE,
  type Line,
  type ModuleId,
} from "../src/production/engine";
import { useClock } from "../src/screens/networkUi";
import { ROUTES } from "../src/game/advisor";
import { t } from "../src/i18n";
import { intlLocale } from "../src/i18n/core.ts";

type SheetState = { kind: "upgrade" | "recipes"; line: string } | { kind: "buy"; branch: string } | null;

export default function Lines() {
  const { g } = useAtolye();
  const now = useClock();
  const [sheet, setSheet] = useState<SheetState>(null);
  const n = netOf(g);
  const summary = branchSummary(g);
  const sheetLine = sheet && sheet.kind !== "buy" ? n.lines.find((l) => l.id === sheet.line) : undefined;
  return (
    <Screen title={t.net.lines.title} overline={t.net.lines.overline} back={ROUTES.production} testID="screen-lines">
      {summary.map((b) => {
        const lines = branchLines(n, b.branch);
        return (
          <View key={b.branch} style={{ gap: space.md }} testID={"branch-" + b.branch}>
            <Section title={b.name} right={<Pill text={b.owned ? t.net.lines.lineCount(lines.length) : t.net.lines.locked} tone={b.owned ? "good" : "neutral"} icon={b.owned ? "check" : "lock"} />} />
            {!b.owned ? (
              <Panel kind="inset">
                <Note icon="lock" tone="accent">{t.net.lines.lockedNote(b.name)}</Note>
                <GameButton testID={"industry-" + b.branch} variant="secondary" size="md" label={t.net.lines.openIndustry} icon="factory" onPress={() => router.navigate(ROUTE.industry as never)} />
              </Panel>
            ) : (
              <>
                {lines.map((l) => (
                  <LineCard key={l.id} line={l} now={now} onUpgrade={() => setSheet({ kind: "upgrade", line: l.id })} onRecipes={() => setSheet({ kind: "recipes", line: l.id })} />
                ))}
                {!lines.length && b.open ? <Empty icon="machine" title={t.net.lines.emptyTitle} text={t.net.lines.emptyText} /> : null}
                {!b.open ? (
                  <Panel kind="inset" testID={"exp-" + b.branch}>
                    <Note icon="lock" tone="accent">{b.block}</Note>
                    <Meter value={Math.min(1, experience(n) / Math.max(1, b.exp))} tone="accent" label={t.net.lines.expLabel} />
                  </Panel>
                ) : null}
                <GameButton testID={"buy-line-" + b.branch} variant="secondary" size="md" icon="plus" label={t.net.lines.newLine} onPress={() => setSheet({ kind: "buy", branch: b.branch })} />
              </>
            )}
          </View>
        );
      })}
      <Sheet visible={sheet?.kind === "upgrade" && !!sheetLine} onClose={() => setSheet(null)} title={t.net.lines.upgradeTitle} icon="technology" testID="sheet-upgrade">
        {sheetLine ? <UpgradeList line={sheetLine} now={now} /> : null}
      </Sheet>
      <Sheet visible={sheet?.kind === "recipes" && !!sheetLine} onClose={() => setSheet(null)} title={t.net.lines.recipesTitle} icon="production" testID="sheet-recipes">
        {sheetLine
          ? recipesFor(sheetLine.machine).map((id) => (
              <GameButton
                key={id}
                testID={"recipe-" + id}
                variant="secondary"
                size="md"
                label={items[id].name}
                sub={t.net.lines.tierNeed(items[id].recipe!.tier)}
                onPress={() => {
                  setSheet(null);
                  router.navigate(("/kalem?id=" + id) as never);
                }}
              />
            ))
          : null}
      </Sheet>
      <Sheet visible={sheet?.kind === "buy"} onClose={() => setSheet(null)} title={t.net.lines.newLine} icon="machine" testID="sheet-buy">
        {sheet?.kind === "buy" ? <BuyList branch={sheet.branch} /> : null}
      </Sheet>
    </Screen>
  );
}

function LineCard({ line: l, now, onUpgrade, onRecipes }: { line: Line; now: number; onUpgrade: () => void; onRecipes: () => void }) {
  const { execute } = useAtolye();
  const m = machines[l.machine];
  const wear = projectedWear(l);
  const job = activeJob(l, now);
  const last = l.jobs[l.jobs.length - 1];
  const cancellable = !!last && last.start > now;
  const svc = serviceCost(l);
  const stop = wear >= WEAR_STOP;
  return (
    <Panel testID={"line-" + l.id} overline={t.common.level(l.tier)} title={m.name} right={<Pill text={t.net.lines.queue(l.jobs.length, QUEUE_MAX)} tone={l.jobs.length >= QUEUE_MAX ? "accent" : "neutral"} icon="time" />}>
      {l.used ? <View style={{ flexDirection: "row" }}><Pill text={usedBadge(l.used)} tone="tech" icon="market" /></View> : null}
      <Meter value={wear / WEAR_MAX} tone={stop ? "bad" : wear > 500 ? "accent" : "good"} label={t.net.lines.wear} />
      <Txt variant="small" color={color.muted}>{t.net.lines.wearText(Math.round(l.wear / 10), Math.round(wear / 10))}</Txt>
      {stop ? <Note icon="alert" tone="bad">{t.net.lines.wearStop(WEAR_STOP / 10)}</Note> : null}
      {job ? (
        <View style={styles.job} accessible accessibilityLabel={t.net.lines.activeLabel(items[job.item].name, clock(job.ready - now))}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
            <Txt variant="bodyStrong" style={{ flex: 1 }} numberOfLines={1}>{job.lots} × {items[job.item].name}</Txt>
            <Txt variant="h3" color={color.accent} style={{ fontVariant: ["tabular-nums"] }}>{clock(job.ready - now)}</Txt>
          </View>
          <Meter value={(now - job.start) / Math.max(1, job.ready - job.start)} tone="good" active label={t.net.lines.progress} />
        </View>
      ) : (
        <Txt variant="small" color={color.muted}>{l.jobs.length ? t.net.lines.waiting(clock(l.jobs[0].start - now)) : t.net.lines.idle}</Txt>
      )}
      {l.jobs.filter((j) => j !== job).map((j, i) => (
        <Txt key={i} variant="small" color={color.textDim} numberOfLines={1}>
          {t.net.lines.queued(j.lots, items[j.item].name, duration(Math.max(0, j.start - now)))}
        </Txt>
      ))}
      <View style={styles.actions}>
        <GameButton
          testID={"cancel-" + l.id}
          variant="secondary"
          size="sm"
          label={t.net.lines.cancel}
          locked={cancellable ? undefined : t.net.lines.cancelLock}
          style={{ flex: 1 }}
          onPress={() => execute("lineCancel", { line: l.id })}
        />
        <GameButton
          testID={"service-" + l.id}
          variant="secondary"
          size="sm"
          label={t.net.lines.service}
          sub={l.wear > 0 ? moneyShort(svc) : undefined}
          lockIcon="maintenance"
          locked={l.jobs.length ? t.net.lines.serviceBusy : l.wear <= 0 ? t.net.lines.serviceClean : undefined}
          style={{ flex: 1 }}
          onPress={() => execute("lineService", { line: l.id })}
        />
      </View>
      <View style={styles.actions}>
        <GameButton testID={"produce-" + l.id} size="sm" label={t.net.lines.produce} icon="production" style={{ flex: 1 }} onPress={onRecipes} />
        <GameButton testID={"upgrade-" + l.id} variant="secondary" size="sm" label={t.net.lines.upgrade} icon="technology" style={{ flex: 1 }} onPress={onUpgrade} />
      </View>
    </Panel>
  );
}

const pct = (v: number) => "×" + (Math.round(v * 100) / 100).toLocaleString(intlLocale());

function UpgradeList({ line, now }: { line: Line; now: number }) {
  const { g, execute } = useAtolye();
  const today = day(g, now);
  const keys: (ModuleId | "tier")[] = ["tier", ...MODULES];
  return (
    <>
      <Txt variant="small" color={color.muted}>{machines[line.machine].name} · {t.common.level(line.tier)}</Txt>
      {keys.map((k) => {
        const level = k === "tier" ? line.tier : line.mods[k];
        const max = k === "tier" ? MAX_TIER : MAX_MODULE;
        const q = upgradeQuote(g, line.id, k, today);
        const done = level >= max;
        const b = q?.before,
          a = q?.after;
        return (
          <Panel key={k} kind="inset" testID={"module-" + k} title={k === "tier" ? t.net.lines.tier : MODULE_INFO[k].name} right={<Pill text={level + "/" + max} tone={done ? "good" : "neutral"} />}>
            <Txt variant="small" color={color.muted}>{k === "tier" ? t.net.lines.tierEffect : MODULE_INFO[k].effect}</Txt>
            {!done && q && a && b ? (
              <>
                <Row label={t.net.lines.speed} value={pct(b.speed) + " → " + pct(a.speed)} />
                <Row label={t.net.lines.parallel} value={b.parallel + " → " + a.parallel} />
                <Row label={t.net.lines.energyUse} value={"%" + b.energyBps / 100 + " → %" + a.energyBps / 100} />
                <Row label={t.net.lines.quality} value={b.quality + " → " + a.quality} />
                <Row label={t.net.lines.gain} value={q.gainPerHour ? moneyShort(q.gainPerHour, { sign: true }) + t.net.lines.perHour : t.net.lines.noGain} tone={q.gainPerHour ? "good" : "neutral"} />
                <Row label={t.net.lines.payback} value={q.payback ? duration(q.payback * 60_000) : "—"} last />
                <GameButton
                  testID={"upgrade-" + line.id + "-" + k}
                  size="md"
                  label={t.net.lines.buyUpgrade}
                  sub={money(q.cost)}
                  icon="technology"
                  lockIcon="money"
                  successLabel={t.net.lines.upgraded}
                  locked={line.jobs.length ? t.net.lines.upgradeBusy : k === "tier" && tierBlock(line) ? tierBlock(line) : g.cash < q.cost ? t.net.lines.cashShort(money(q.cost)) : undefined}
                  onPress={() => execute("lineUpgrade", { line: line.id, module: k })}
                />
              </>
            ) : (
              <Note icon="check" tone="good">{t.net.lines.maxed}</Note>
            )}
          </Panel>
        );
      })}
    </>
  );
}

function BuyList({ branch }: { branch: string }) {
  const { g, execute } = useAtolye();
  const n = netOf(g);
  const list = Object.values(machines).filter((m) => m.branch === branch);
  const full = n.lines.filter((l) => machines[l.machine].branch === branch).length >= MAX_LINES_PER_BRANCH || n.lines.length >= MAX_LINES;
  return (
    <>
      {list.map((m) => (
        <Panel key={m.id} kind="inset" title={m.name} right={<Pill text={t.net.lines.recipeCount(recipesFor(m.id).length)} tone="tech" />}>
          <Row label={t.net.lines.price} value={money(linePrice(n, m.id))} />
          <Row label={t.net.lines.crew} value={t.net.lines.crewValue(m.crew)} last />
          <GameButton
            testID={"buy-machine-" + m.id}
            size="md"
            label={t.net.lines.buyMachine}
            sub={money(linePrice(n, m.id))}
            icon="machine"
            lockIcon="money"
            successLabel={t.net.lines.built}
            locked={full ? t.net.lines.full : g.cash < linePrice(n, m.id) ? t.net.lines.cashShort(money(linePrice(n, m.id))) : lineBuyBlock(g, m.id) || undefined}
            onPress={() => execute("lineBuy", { machine: m.id })}
          />
        </Panel>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  job: { gap: 6, padding: space.sm, borderRadius: radius.sm, backgroundColor: color.inset, borderWidth: 1, borderColor: color.line },
  actions: { flexDirection: "row", gap: space.sm },
});

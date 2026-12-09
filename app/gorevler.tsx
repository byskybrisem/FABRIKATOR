// Görevler: şirket seviyesi, sıradaki ürün hattı ve açılma koşulları, sektör haritası, hedefler.
// Yalnızca oyunda var olan kurallar gösterilir; ödül veya yeni sektör uydurulmaz.
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { useAtolye } from "../src/session";
import { Screen } from "../src/design/Screen";
import { GameButton, Meter, Note, Panel, Pill, ProductArt, Txt } from "../src/design/components";
import { Icon } from "../src/design/icons";
import { color, radius, space } from "../src/design/tokens";
import { goals, levelInfo, nextUnlock, unlockOf } from "../src/game/progression";
import { LockSheet } from "../src/screens/production";
import { MilestonePanel } from "../src/screens/Milestones";
import { sectorIds, sectors } from "../src/industry";
import { products, type ProductId } from "../src/workshop";
import { DailyPanel } from "../src/monetization/DailyPanel";
import { PremiumOffer } from "../src/monetization/PremiumOffer";
import { FirstSteps } from "../src/monetization/retention/FirstSteps";
import { t } from "../src/i18n";
import { intlLocale } from "../src/i18n/core.ts";
import { screensB as sb } from "../src/i18n/screensB";

export default function Tasks() {
  const { g } = useAtolye();
  const [why, setWhy] = useState<ProductId | null>(null);
  const lv = levelInfo(g);
  const next = nextUnlock(g);
  const list = goals(g);
  const done = list.filter((x) => x.done).length;
  return (
    <Screen title={t.tabs.tasks} overline={sb.gorevler.overline} testID="screen-tasks">
      <Panel kind="gold" testID="company-level">
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.lg }}>
          <View style={styles.level} accessible accessibilityLabel={t.progression.companyLevel + " " + lv.level}>
            <Icon name="level" size={30} color={color.gold} accent={color.text} />
            <Txt variant="h1" color={color.gold}>{lv.level}</Txt>
          </View>
          <View style={{ flex: 1, gap: 6 }}>
            <Txt variant="overline" color={color.gold}>{t.progression.companyLevel.toLocaleUpperCase(intlLocale())}</Txt>
            <Meter value={lv.progress} tone="gold" ticks={10} label={t.progression.companyLevel} />
            <Txt variant="small" color={color.muted}>
              {lv.maxed ? t.progression.maxed : sb.gorevler.reputation(g.rep, lv.nextAt, t.progression.repToNext(lv.toNext))}
            </Txt>
          </View>
        </View>
      </Panel>

      <FirstSteps />

      <DailyPanel />

      <PremiumOffer />

      {next ? (
        <Panel overline={t.progression.next} title={next.name} icon="lock" kind="accent" testID="next-unlock">
          <View style={{ flexDirection: "row", gap: space.md, alignItems: "center" }}>
            <ProductArt id={next.id} size={96} locked />
            <View style={{ flex: 1, gap: 6 }}>
              <Txt variant="numberLg" color={color.accent}>{sb.gorevler.unlockPct(Math.round(next.progress * 100))}</Txt>
              <Meter value={next.progress} tone="accent" label={sb.gorevler.unlockProgress} />
            </View>
          </View>
          {next.requirements.map((r) => (
            <View key={r.key} style={styles.req}>
              <Icon name={r.met ? "done" : "todo"} size={18} color={r.met ? color.good : color.accent} />
              <View style={{ flex: 1 }}>
                <Txt variant="bodyStrong">
                  {r.label}: {Math.min(r.current, r.target)} / {r.target}
                </Txt>
                <Txt variant="small" color={color.muted}>{r.hint}</Txt>
              </View>
              {!r.met ? <GameButton label={sb.gorevler.go} size="sm" variant="secondary" icon="chevronRight" onPress={() => router.navigate(r.route as never)} /> : null}
            </View>
          ))}
          {next.benefits.map((b) => (
            <View key={b} style={{ flexDirection: "row", gap: space.sm, alignItems: "center" }}>
              <Icon name="star" size={14} color={color.gold} />
              <Txt variant="small" color={color.textDim}>{b}</Txt>
            </View>
          ))}
        </Panel>
      ) : (
        <Panel kind="plate" overline={t.progression.next} title={t.progression.allOpen} icon="done" />
      )}

      <Panel overline={sb.gorevler.sector} title={t.progression.sector} icon="sector">
        <View style={styles.lines}>
          {products.map((id) => {
            const u = unlockOf(g, id);
            return (
              <Pressable
                key={id}
                accessibilityRole="button"
                accessibilityLabel={u.name + (u.open ? sb.gorevler.openA11y : sb.gorevler.lockedA11y)}
                onPress={() => (u.open ? router.navigate(("/urun?id=" + id) as never) : setWhy(id))}
                style={({ pressed }) => [styles.line, !u.open && { borderStyle: "dashed" }, pressed && { transform: [{ scale: 0.97 }] }]}
              >
                <ProductArt id={id} size={68} locked={!u.open} plate={false} />
                <Txt variant="label" numberOfLines={2} color={u.open ? color.text : color.muted} style={{ textAlign: "center" }}>{u.name}</Txt>
                <Pill text={u.open ? sb.gorevler.open : sb.gorevler.unlockPct(Math.round(u.progress * 100))} tone={u.open ? "good" : "accent"} icon={u.open ? "check" : "lock"} />
              </Pressable>
            );
          })}
        </View>
      </Panel>

      <Panel overline={sb.gorevler.industry.overline} title={sb.gorevler.industry.title(Object.keys(g.plants).length, sectorIds.length)} icon="factory">
        {sectorIds.map((id) => {
          const mine = !!g.plants[id];
          const need = sectors[id].unlockSales;
          return (
            <Pressable
              key={id}
              accessibilityRole="button"
              accessibilityLabel={sectors[id].name + (mine ? sb.gorevler.industry.hasPlant : sb.gorevler.industry.sales(Math.min(g.sold, need), need))}
              onPress={() => router.navigate("/sanayi" as never)}
              style={styles.sectorRow}
            >
              <Icon name={mine ? "factory" : g.sold >= need ? "sector" : "lock"} size={18} color={mine ? color.good : g.sold >= need ? color.accent : color.faint} />
              <View style={{ flex: 1, gap: 4 }}>
                <Txt variant="bodyStrong" color={mine ? color.text : color.textDim}>{sectors[id].name}</Txt>
                {!mine ? <Meter value={g.sold / need} tone={g.sold >= need ? "good" : "neutral"} height={5} ticks={0} /> : null}
              </View>
              <Txt variant="label" color={mine ? color.good : color.muted} style={{ fontVariant: ["tabular-nums"] }}>
                {mine ? sb.gorevler.industry.built : Math.min(g.sold, need) + "/" + need}
              </Txt>
            </Pressable>
          );
        })}
        <Note>{t.progression.sectorNote}</Note>
      </Panel>

      <MilestonePanel />

      <Panel overline={t.goals.title} title={sb.gorevler.goals.title(done, list.length)} icon="task">
        {list.map((x, i) => {
          const active = !x.done && list.findIndex((y) => !y.done) === i;
          return (
            <Pressable
              key={x.key}
              accessibilityRole="button"
              accessibilityLabel={x.label + ", " + x.current + " / " + x.target + (x.done ? sb.gorevler.goals.doneA11y : "")}
              onPress={() => router.navigate(x.route as never)}
              style={[styles.goal, active && styles.goalActive]}
            >
              <Icon name={x.done ? "done" : active ? "next" : "todo"} size={20} color={x.done ? color.good : active ? color.accent : color.faint} />
              <View style={{ flex: 1, gap: 4 }}>
                <Txt variant={active ? "bodyStrong" : "body"} color={x.done ? color.muted : color.text}>{x.label}</Txt>
                {!x.done ? <Meter value={x.current / x.target} tone={active ? "accent" : "neutral"} height={5} ticks={0} /> : null}
              </View>
              <Txt variant="label" color={x.done ? color.good : color.muted} style={{ fontVariant: ["tabular-nums"] }}>
                {x.current}/{x.target}
              </Txt>
            </Pressable>
          );
        })}
        <Note>{sb.gorevler.goals.note}</Note>
      </Panel>
      <LockSheet id={why} onClose={() => setWhy(null)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  level: {
    width: 76,
    height: 76,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: color.goldDeep,
    backgroundColor: "rgba(244,206,91,0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  req: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    padding: space.sm,
    borderRadius: radius.sm,
    backgroundColor: color.inset,
    borderWidth: 1,
    borderColor: color.line,
  },
  lines: { flexDirection: "row", gap: space.sm },
  line: {
    flex: 1,
    alignItems: "center",
    gap: 4,
    padding: space.sm,
    borderRadius: radius.sm,
    backgroundColor: color.inset,
    borderWidth: 1,
    borderColor: color.line,
  },
  goal: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingVertical: 8,
    paddingHorizontal: space.sm,
    borderRadius: radius.sm,
  },
  sectorRow: { flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: 6 },
  goalActive: { backgroundColor: "rgba(242,162,58,0.08)", borderWidth: 1, borderColor: "rgba(242,162,58,0.35)" },
});

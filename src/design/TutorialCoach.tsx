// İlk 5 dakika rehberi: oyun ekranlarının altında, sekme çubuğunun üstünde duran küçük adım kartı.
// Adım, kayıttaki ilerlemeyle kendiliğinden geçer; "Atla" rehberi kapatır (Ayarlar'dan yeniden açılır).
import { useEffect, useSyncExternalStore } from "react";
import { StyleSheet, View } from "react-native";
import { router, usePathname } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAtolye } from "../session";
import { usePrefs } from "../prefs";
import { liveAnalytics } from "../monetization/analytics/live-singleton";
import { TUTORIAL_DONE } from "../prefsModel";
import { TUTORIAL, tutorialActive, tutorialNext, tutorialSettle } from "../game/tutorial";
import { GameButton, Sheet, Txt } from "./components";
import { count, duration, moneyShort } from "./format";
import { catalog, type ProductId } from "../catalog";
import { market } from "../workshop";
import { Icon, type IconName } from "./icons";
import { color, radius, space, tone, type Tone } from "./tokens";
import { shell as s } from "../i18n/shell.ts";

/** Rehberin şu an vurguladığı ana ekran öğesi (yoksa null). */
export function useTutorialFocus() {
  const { prefs } = usePrefs();
  return tutorialActive(prefs.tutorial) ? TUTORIAL[prefs.tutorial].focus : null;
}

export function TutorialCoach() {
  const { g } = useAtolye();
  const { prefs, update } = usePrefs();
  const insets = useSafeAreaInsets();
  const path = usePathname();
  const step = prefs.tutorial;
  const consent = useSyncExternalStore(liveAnalytics.subscribe, liveAnalytics.getConsent, liveAnalytics.getConsent);
  const advance = (next: number, skip = false) => {
    if (next === TUTORIAL_DONE) liveAnalytics.tutorial(skip ? step + 1 : TUTORIAL.length + 1, skip);
    update({ tutorial: next });
  };
  const next = tutorialSettle(step, g);
  useEffect(() => {
    if (tutorialActive(step) && next !== step) {
      if (next === TUTORIAL_DONE) liveAnalytics.tutorial(TUTORIAL.length + 1);
      update({ tutorial: next });
    }
  }, [next, step, update]);
  const shown = tutorialActive(step) && step === next;
  useEffect(() => {
    if (consent && shown) liveAnalytics.tutorial(step + 1);
  }, [consent, shown, step]);
  if (!tutorialActive(step)) return null;
  const st = TUTORIAL[step];
  const text = (s.tutorial.steps as unknown as Record<string, { title: string; text: string }>)[st.id];
  const last = tutorialNext(step) === TUTORIAL_DONE;
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: insets.bottom + 78 }]}>
      <View style={styles.card} testID="tutorial-coach" accessibilityLiveRegion="polite">
        <View style={styles.head}>
          <Icon name="next" size={16} color={color.accent} />
          <Txt variant="overline" color={color.accent} style={{ flex: 1 }}>
            {s.tutorial.overline(step + 1, TUTORIAL.length)}
          </Txt>
          <GameButton testID="tutorial-skip" label={s.tutorial.skip} variant="ghost" size="sm" onPress={() => advance(TUTORIAL_DONE, true)} />
        </View>
        <Txt variant="bodyStrong">{text.title}</Txt>
        <Txt variant="small" color={color.textDim}>{text.text}</Txt>
        <View style={styles.row}>
          {path !== st.route ? (
            <GameButton testID="tutorial-go" label={s.tutorial.go} icon="chevronRight" variant={st.manual ? "secondary" : "primary"} size="sm" onPress={() => router.navigate(st.route as never)} style={{ flex: 1 }} />
          ) : null}
          {st.manual ? (
            <GameButton
              testID="tutorial-next"
              label={last ? s.tutorial.done : s.tutorial.next}
              icon={last ? "check" : "next"}
              size="sm"
              onPress={() => advance(tutorialNext(step))}
              style={{ flex: 1 }}
            />
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: space.md, right: space.md, alignItems: "center" },
  card: {
    width: "100%",
    maxWidth: 520,
    gap: 4,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: "rgba(14,22,36,0.97)",
    borderWidth: 1.5,
    borderColor: color.accent,
  },
  head: { flexDirection: "row", alignItems: "center", gap: 6 },
  row: { flexDirection: "row", gap: space.sm, marginTop: space.xs },
  banner: { flexDirection: "row", alignItems: "center", gap: space.sm, padding: space.sm, borderRadius: radius.md, borderWidth: 1, borderColor: tone.accent.line, backgroundColor: tone.accent.bg },
  bannerGold: { borderColor: tone.gold.line, backgroundColor: tone.gold.bg, shadowColor: color.gold, shadowOpacity: 0.45, shadowRadius: 10, shadowOffset: { width: 0, height: 0 } },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  stat: { flexBasis: "47%", flexGrow: 1, gap: 2, padding: space.sm, borderRadius: radius.md, borderWidth: 1 },
  netCard: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: space.sm, borderRadius: radius.md, borderWidth: 1.5, backgroundColor: "rgba(14,22,36,0.6)" },
});

/** Dönüş ekranı: yarı hızda kendi kendine üretim ya da yöneticinin tam hızda yaptıkları, kartlarla. */
function Stat({ icon, label, value, tn = "neutral" }: { icon: IconName; label: string; value: string; tn?: Tone }) {
  return (
    <View style={[styles.stat, { backgroundColor: tone[tn].bg, borderColor: tone[tn].line }]}>
      <View style={styles.head}>
        <Icon name={icon} size={16} color={tone[tn].fg} />
        <Txt variant="small" color={color.textDim} numberOfLines={1}>{label}</Txt>
      </View>
      <Txt variant="bodyStrong" color={tone[tn].fg} numberOfLines={1}>{value}</Txt>
    </View>
  );
}

export function AwaySheet() {
  const { g, now, away, dismissAway } = useAtolye();
  if (!away) return null;
  const name = catalog[away.product as ProductId]?.name || away.product;
  const managed = away.managed > 0;
  const left = g.rewards.managerMs ?? 0;
  const net = away.cashIn - away.cashOut;
  const stockValue = Math.max(0, away.units - away.soldUnits) * market(g, now, away.product).price;
  return (
    <Sheet visible onClose={dismissAway} title={s.away.title} icon={managed ? "manager" : "crate"} testID="away-sheet">
      <View style={{ gap: space.sm }}>
        <View style={[styles.banner, managed ? styles.bannerGold : null]}>
          <Icon name={managed ? "manager" : "production"} size={22} color={managed ? color.gold : color.accentHi} />
          <View style={{ flex: 1 }}>
            <Txt variant="bodyStrong">{managed ? s.away.managerTitle : s.away.halfTitle}</Txt>
            <Txt variant="small" color={color.textDim}>{managed ? s.away.managerRan(duration(away.managed)) : name}</Txt>
          </View>
        </View>
        <View style={styles.grid}>
          <Stat icon="production" label={s.away.produced} value={s.away.units(count(away.units))} tn="accent" />
          {managed ? <Stat icon="truck" label={s.away.sold} value={s.away.units(count(away.soldUnits))} tn="tech" /> : null}
          {managed ? <Stat icon="task" label={s.away.delivered} value={s.away.orders(count(away.delivered))} tn="tech" /> : null}
          {stockValue > 0 ? <Stat icon="warehouse" label={s.away.stock} value={moneyShort(stockValue)} /> : null}
          {managed ? <Stat icon="money" label={s.away.cashIn} value={moneyShort(away.cashIn, { sign: true })} tn="good" /> : null}
          {managed ? <Stat icon="exchange" label={s.away.cashOut} value={moneyShort(-away.cashOut, { sign: true })} tn="bad" /> : null}
        </View>
        {managed ? (
          <View style={[styles.netCard, { borderColor: tone[net >= 0 ? "good" : "bad"].line }]}>
            <Txt variant="bodyStrong">{s.away.net}</Txt>
            <Txt variant="numberLg" color={tone[net >= 0 ? "good" : "bad"].fg}>{moneyShort(net, { sign: true })}</Txt>
          </View>
        ) : null}
        {managed && left > 0 ? <Txt variant="small" color={color.gold}>{s.away.managerLeft(duration(left))}</Txt> : null}
        <Txt variant="small" color={color.textDim}>{managed ? s.away.managerRule : s.away.rule}</Txt>
        <View style={styles.row}>
          <GameButton testID="away-sell" label={s.away.sell} icon="chevronRight" variant="secondary" onPress={() => { dismissAway(); router.navigate("/piyasa" as never); }} style={{ flex: 1 }} />
          <GameButton testID="away-ok" label={s.away.ok} onPress={dismissAway} style={{ flex: 1 }} />
        </View>
      </View>
    </Sheet>
  );
}

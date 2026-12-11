// İlk 5 dakika rehberi: oyun ekranlarının altında, sekme çubuğunun üstünde duran küçük adım kartı.
// Adım, kayıttaki ilerlemeyle kendiliğinden geçer; "Atla" rehberi kapatır (Ayarlar'dan yeniden açılır).
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { router, usePathname } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAtolye } from "../session";
import { usePrefs } from "../prefs";
import { TUTORIAL_DONE } from "../prefsModel";
import { TUTORIAL, tutorialActive, tutorialNext, tutorialSettle } from "../game/tutorial";
import { GameButton, Sheet, Txt } from "./components";
import { moneyShort } from "./format";
import { catalog, type ProductId } from "../catalog";
import { market } from "../workshop";
import { Icon } from "./icons";
import { color, radius, space } from "./tokens";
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
  useEffect(() => {
    const next = tutorialSettle(step, g);
    if (next !== step) update({ tutorial: next });
  }, [g, step, update]);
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
          <GameButton testID="tutorial-skip" label={s.tutorial.skip} variant="ghost" size="sm" onPress={() => update({ tutorial: TUTORIAL_DONE })} />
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
              onPress={() => update({ tutorial: tutorialNext(step) })}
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
});

/** Dönüş ekranı: oyun kapalıyken (yarı hızda, en çok 4 saat) üretilenleri gösterir. */
export function AwaySheet() {
  const { g, now, away, dismissAway } = useAtolye();
  if (!away) return null;
  const name = catalog[away.product as ProductId]?.name || away.product;
  const value = away.units * market(g, now, away.product).price;
  return (
    <Sheet visible onClose={dismissAway} title={s.away.title} icon="crate" testID="away-sheet">
      <View style={{ gap: space.sm }}>
        <Txt variant="bodyStrong">{s.away.made(String(away.units), name)}</Txt>
        <Txt variant="body">{s.away.value(moneyShort(value))}</Txt>
        <Txt variant="small" color={color.textDim}>{s.away.rule}</Txt>
        <View style={styles.row}>
          <GameButton testID="away-sell" label={s.away.sell} icon="chevronRight" variant="secondary" onPress={() => { dismissAway(); router.navigate("/piyasa" as never); }} style={{ flex: 1 }} />
          <GameButton testID="away-ok" label={s.away.ok} onPress={dismissAway} style={{ flex: 1 }} />
        </View>
      </View>
    </Sheet>
  );
}

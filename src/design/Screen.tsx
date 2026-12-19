// Ekran iskeleti: güvenli alan, üst bilgi (HUD), hata şeridi, kaydırma alanı.
import { useTutorialFocus } from "./TutorialCoach";
import { clearRevealScroll, setRevealScroll, useCoachHeight } from "./focusReveal";
import React, { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, Easing, Pressable, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { useAtolye } from "../session";
import { shell as s } from "../i18n/shell.ts";
import { usePrefs } from "../prefs";
import { useFeedback } from "../feedback/FeedbackProvider";
import { NOTICE_ICON } from "../feedback/noticeIcons";
import { noticeBody, type Notice } from "../game/notifications";
import { levelInfo } from "../game/progression";
import { ROUTES } from "../game/advisor";
import { AnimatedNumber, Emblem, Empty, GameButton, IconButton, Meter, Pill, Sheet, Txt } from "./components";
import { Icon } from "./icons";
import { ArtIcon, FINANCE } from "./art";
import { moneyShort } from "./format";
import { color, radius, space, tone as tones } from "./tokens";
import { t } from "../i18n";
import { intlLocale } from "../i18n/core.ts";

/** Bildirim zili + bildirim merkezi penceresi. */
export function NoticeBell() {
  const { log, critical, unread, readAll, open } = useFeedback();
  const [visible, setVisible] = useState(false);
  const go = (n: Notice) => {
    setVisible(false);
    open(n);
  };
  return (
    <>
      <IconButton testID="hud-bell" icon="bell" label={t.notice.center} badge={unread} onPress={() => setVisible(true)} />
      <Sheet visible={visible} onClose={() => setVisible(false)} title={t.notice.center} icon="bell" testID="notice-center">
        {critical.length ? (
          <>
            <Txt variant="overline" color={color.bad}>
              {t.notice.critical.toLocaleUpperCase(intlLocale())}
            </Txt>
            {critical.map((n) => (
              <NoticeRow key={n.id} n={n} onPress={() => go(n)} />
            ))}
          </>
        ) : null}
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Txt variant="overline" color={color.muted} style={{ flex: 1 }}>
            {t.notice.recent.toLocaleUpperCase(intlLocale())}
          </Txt>
          {log.unread ? (
            <Pressable accessibilityRole="button" onPress={readAll} hitSlop={8}>
              <Txt variant="label" color={color.accent}>
                {t.notice.markAll}
              </Txt>
            </Pressable>
          ) : null}
        </View>
        {log.items.length ? (
          log.items.map((n) => <NoticeRow key={n.id} n={n} onPress={() => go(n)} />)
        ) : (
          <Empty icon="bell" title={t.notice.center} text={t.notice.empty} />
        )}
      </Sheet>
    </>
  );
}

function NoticeRow({ n, onPress }: { n: Notice; onPress: () => void }) {
  const c = tones[n.tone];
  const time = new Date(n.at);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={(n.read ? "" : s.notice.unread + " ") + n.title + ". " + noticeBody(n)}
      onPress={onPress}
      style={({ pressed }) => [styles.notice, n.critical && { borderColor: c.line }, pressed && { backgroundColor: color.surfaceHi }]}
    >
      <View style={[styles.noticeIcon, { backgroundColor: c.bg }]}>
        <Icon name={NOTICE_ICON[n.icon]} size={18} color={c.fg} accent={color.text} />
      </View>
      <View style={{ flex: 1 }}>
        <Txt variant="bodyStrong" color={n.read ? color.textDim : color.text} numberOfLines={1}>
          {n.title}
        </Txt>
        <Txt variant="small" color={color.muted} numberOfLines={2}>
          {noticeBody(n)}
        </Txt>
      </View>
      <View style={{ alignItems: "flex-end", gap: 4 }}>
        {!n.critical ? (
          <Txt variant="micro" color={color.faint}>
            {String(time.getHours()).padStart(2, "0") + ":" + String(time.getMinutes()).padStart(2, "0")}
          </Txt>
        ) : null}
        {!n.read ? <View style={[styles.dot, { backgroundColor: n.critical ? color.bad : color.accent }]} /> : null}
      </View>
    </Pressable>
  );
}

/** Kasa değişince küçük "+₺X / −₺X" yazısı yükselip söner (tycoon geri bildirimi). Hareketi azalt açıkken çizilmez. */
function CashPop({ cash }: { cash: number }) {
  const { reduceMotion } = usePrefs();
  const prev = useRef(cash);
  const born = useRef(0);
  useEffect(() => {
    born.current = Date.now();
  }, []);
  const seq = useRef(0);
  const [pops, setPops] = useState<{ id: number; d: number }[]>([]);
  useEffect(() => {
    const d = cash - prev.current;
    prev.current = cash;
    // Açılışta kayıt yüklenirken oluşan sıçrama gösterilmez.
    if (reduceMotion || Math.abs(d) < 100 || Date.now() - born.current < 2500) return;
    const id = ++seq.current;
    setPops((a) => [...a.slice(-2), { id, d }]);
  }, [cash, reduceMotion]);
  if (!pops.length) return null;
  return (
    <View pointerEvents="none" style={styles.popHost}>
      {pops.map((p) => (
        <CashPopItem key={p.id} d={p.d} onDone={() => setPops((a) => a.filter((x) => x.id !== p.id))} />
      ))}
    </View>
  );
}
function CashPopItem({ d, onDone }: { d: number; onDone: () => void }) {
  const [t0] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(t0, { toValue: 1, duration: 1200, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(({ finished }) => finished && onDone());
  }, [t0, onDone]);
  return (
    <Animated.View
      style={[
        styles.pop,
        {
          opacity: t0.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 1, 1, 0] }),
          transform: [{ translateY: t0.interpolate({ inputRange: [0, 1], outputRange: [0, -22] }) }, { scale: t0.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0.8, 1.1, 1] }) }],
        },
      ]}
    >
      <Txt variant="bodyStrong" color={d > 0 ? color.good : color.bad} style={{ fontVariant: ["tabular-nums"] }}>
        {moneyShort(d, { sign: true })}
      </Txt>
    </Animated.View>
  );
}

/** Ana oyun üst bilgisi: amblem, şirket, seviye, para, bildirim, ayarlar. */
export function GameHud() {
  const { g } = useAtolye();
  const { prefs } = usePrefs();
  const lv = levelInfo(g);
  const focus = useTutorialFocus();
  return (
    <View style={styles.hud}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={(prefs.companyName || t.menu.defaultName) + ", " + t.progression.companyLevel + " " + lv.level}
        onPress={() => router.navigate(ROUTES.tasks as never)}
        style={styles.company}
      >
        <Emblem name={prefs.emblem} colorIndex={prefs.emblemColor} size={40} />
        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <Txt variant="h3" numberOfLines={1}>
            {prefs.companyName || t.menu.defaultName}
          </Txt>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Pill text={s.hud.company(lv.level)} tone="gold" icon="level" />
            <View style={{ flex: 1, maxWidth: 70 }}>
              <Meter value={lv.progress} tone="gold" height={6} ticks={0} label={t.progression.companyLevel} />
            </View>
          </View>
        </View>
      </Pressable>
      <View testID="hud-cash" style={[styles.cash, focus === "hud-cash" && { borderWidth: 2, borderColor: color.accent }]} accessible accessibilityLabel={s.hud.cash(moneyShort(g.cash))}>
        <ArtIcon source={FINANCE.cash} size={30} style={{ marginLeft: -4 }} />
        <AnimatedNumber value={g.cash} format={moneyShort} variant="h3" color={color.text} />
        <CashPop cash={g.cash} />
      </View>
      <NoticeBell />
      <IconButton testID="hud-settings" icon="settings" label={t.settings.title} onPress={() => router.navigate(ROUTES.settings as never)} />
    </View>
  );
}

/** Sekme ve alt ekranlar için ortak iskelet. */
export function Screen({
  title,
  overline,
  back,
  hud,
  hero,
  children,
  right,
  testID,
}: {
  title?: string;
  overline?: string;
  /** Geri butonu: alt ekranlarda üst bölüme döner. */
  back?: string;
  /** true: tam oyun üst bilgisi (Fabrika). */
  hud?: boolean;
  /** Kaydırılmayan üst alan (ör. 3B sahne): dokunuşları kaydırma ile çakışmaz. */
  hero?: ReactNode;
  children: ReactNode;
  right?: ReactNode;
  testID?: string;
}) {
  const { g, error, clearError } = useAtolye();
  const { reduceMotion } = usePrefs();
  // Rehber kartı sekme çubuğunun üstünde durur; sayfa sonundaki butonları örtmesin.
  // Alt boşluk kartın ölçülen yüksekliğinden gelir (sabit pay kısa ekranda veya uzun metinde yetmiyordu).
  const coach = useTutorialFocus() !== null;
  const coachH = useCoachHeight();
  const scrollRef = useRef<unknown>(null);
  useFocusEffect(
    useCallback(() => {
      const own = scrollRef.current;
      setRevealScroll(own);
      return () => clearRevealScroll(own);
    }, []),
  );
  // Sekme/ekran odaklanınca içerik kısa süre yukarı süzülerek belirir (geçiş hissi).
  const [enter] = useState(() => new Animated.Value(1));
  useFocusEffect(
    useCallback(() => {
      if (reduceMotion) return;
      enter.setValue(0);
      Animated.timing(enter, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    }, [enter, reduceMotion]),
  );
  return (
    <SafeAreaView style={styles.page} edges={["top", "left", "right"]} testID={testID}>
      {hud ? (
        <GameHud />
      ) : (
        <View style={styles.top}>
          {back ? (
            <IconButton
              testID="screen-back"
              icon="chevronLeft"
              label={t.common.back}
              sound="back"
              onPress={() => (router.canGoBack() ? router.back() : router.navigate(back as never))}
            />
          ) : null}
          <View style={{ flex: 1, minWidth: 0 }}>
            {overline ? (
              <Txt variant="overline" color={color.accent} numberOfLines={1}>
                {overline.toLocaleUpperCase(intlLocale())}
              </Txt>
            ) : null}
            <Txt variant={back ? "h2" : "h1"} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit>
              {back ? title : title?.toLocaleUpperCase(intlLocale())}
            </Txt>
          </View>
          {right ?? (
            <>
              <View style={styles.cashSmall} accessible accessibilityLabel={s.hud.cash(moneyShort(g.cash))}>
                <ArtIcon source={FINANCE.cash} size={26} style={{ marginLeft: -3 }} />
                <AnimatedNumber value={g.cash} format={moneyShort} variant="bodyStrong" />
                <CashPop cash={g.cash} />
              </View>
              <NoticeBell />
            </>
          )}
        </View>
      )}
      {error ? (
        <Pressable accessibilityRole="alert" accessibilityLabel={error} onPress={clearError} style={styles.error}>
          <Icon name="alert" size={18} color={color.bad} />
          <Txt variant="small" color={color.text} style={{ flex: 1 }}>
            {error}
          </Txt>
          <Icon name="close" size={16} color={color.muted} />
        </Pressable>
      ) : null}
      {hero}
      <Animated.ScrollView
        ref={scrollRef as never}
        contentContainerStyle={[styles.content, coach && { paddingBottom: space.xxxl + Math.max(190, coachH + space.md) }]}
        keyboardShouldPersistTaps="handled"
        style={{ opacity: enter.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }), transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }}
      >
        {title && hud ? (
          <Txt variant="h1" accessibilityRole="header">
            {title}
          </Txt>
        ) : null}
        {children}
      </Animated.ScrollView>
    </SafeAreaView>
  );
}

export { GameButton };

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.bg },
  popHost: { position: "absolute", left: 0, right: 0, top: 36, alignItems: "center", zIndex: 20 },
  pop: { position: "absolute", paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.xs, backgroundColor: "rgba(7,11,18,0.85)" },
  hud: {
    zIndex: 5,
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    backgroundColor: color.bgDeep,
    borderBottomWidth: 1,
    borderColor: color.line,
  },
  company: { flex: 1, flexDirection: "row", alignItems: "center", gap: space.sm, minWidth: 0 },
  cash: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 40,
    paddingHorizontal: space.sm,
    borderRadius: radius.sm,
    backgroundColor: color.inset,
    borderWidth: 1,
    borderColor: color.line,
    maxWidth: 150,
  },
  cashSmall: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    height: 40,
    paddingHorizontal: space.sm,
    borderRadius: radius.sm,
    backgroundColor: color.inset,
    borderWidth: 1,
    borderColor: color.line,
    maxWidth: 140,
  },
  top: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    paddingBottom: space.md,
    backgroundColor: color.bgDeep,
    borderBottomWidth: 1,
    borderColor: color.line,
  },
  error: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    marginHorizontal: space.lg,
    marginTop: space.sm,
    padding: space.md,
    borderRadius: radius.sm,
    backgroundColor: "#2A1517",
    borderWidth: 1,
    borderColor: "#6B2A2A",
  },
  content: {
    width: "100%",
    maxWidth: 640,
    alignSelf: "center",
    padding: space.lg,
    gap: space.md,
    paddingBottom: space.xxxl,
  },
  notice: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    padding: space.md,
    borderRadius: radius.sm,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
  },
  noticeIcon: { width: 36, height: 36, borderRadius: radius.sm, alignItems: "center", justifyContent: "center" },
  dot: { width: 8, height: 8, borderRadius: 4 },
});

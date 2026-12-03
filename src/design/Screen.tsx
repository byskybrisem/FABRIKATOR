// Ekran iskeleti: güvenli alan, üst bilgi (HUD), hata şeridi, kaydırma alanı.
import React, { useState, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useAtolye } from "../session";
import { usePrefs } from "../prefs";
import { useFeedback } from "../feedback/FeedbackProvider";
import { NOTICE_ICON } from "../feedback/noticeIcons";
import { noticeBody, type Notice } from "../game/notifications";
import { levelInfo } from "../game/progression";
import { ROUTES } from "../game/advisor";
import { AnimatedNumber, Emblem, Empty, GameButton, IconButton, Meter, Pill, Sheet, Txt } from "./components";
import { Icon } from "./icons";
import { moneyShort } from "./format";
import { color, radius, space, tone as tones } from "./tokens";
import { t } from "../i18n";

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
              {t.notice.critical.toLocaleUpperCase("tr-TR")}
            </Txt>
            {critical.map((n) => (
              <NoticeRow key={n.id} n={n} onPress={() => go(n)} />
            ))}
          </>
        ) : null}
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Txt variant="overline" color={color.muted} style={{ flex: 1 }}>
            {t.notice.recent.toLocaleUpperCase("tr-TR")}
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
      accessibilityLabel={(n.read ? "" : "Okunmadı. ") + n.title + ". " + noticeBody(n)}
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

/** Ana oyun üst bilgisi: amblem, şirket, seviye, para, bildirim, ayarlar. */
export function GameHud() {
  const { g } = useAtolye();
  const { prefs } = usePrefs();
  const lv = levelInfo(g);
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
            <Pill text={"Şirket " + lv.level} tone="gold" icon="level" />
            <View style={{ flex: 1, maxWidth: 70 }}>
              <Meter value={lv.progress} tone="gold" height={6} ticks={0} label={t.progression.companyLevel} />
            </View>
          </View>
        </View>
      </Pressable>
      <View style={styles.cash} accessible accessibilityLabel={"Kasa " + moneyShort(g.cash)}>
        <Icon name="money" size={18} color={color.good} accent={color.text} />
        <AnimatedNumber value={g.cash} format={moneyShort} variant="h3" color={color.text} />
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
                {overline.toLocaleUpperCase("tr-TR")}
              </Txt>
            ) : null}
            <Txt variant={back ? "h2" : "h1"} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit>
              {back ? title : title?.toLocaleUpperCase("tr-TR")}
            </Txt>
          </View>
          {right ?? (
            <>
              <View style={styles.cashSmall} accessible accessibilityLabel={"Kasa " + moneyShort(g.cash)}>
                <Icon name="money" size={15} color={color.good} accent={color.text} />
                <AnimatedNumber value={g.cash} format={moneyShort} variant="bodyStrong" />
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
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {title && hud ? (
          <Txt variant="h1" accessibilityRole="header">
            {title}
          </Txt>
        ) : null}
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export { GameButton };

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.bg },
  hud: {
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

// Alt sekme çubuğu: beş ana bölüm, özgün SVG ikonlar, kayan aktif gösterge, basma
// geri bildirimi, güvenli alan uyumu. Gizli alt ekranlar üst bölümlerini aktif gösterir.
import React, { useEffect, useState } from "react";
import { Animated, Pressable, StyleSheet, View, type LayoutChangeEvent } from "react-native";
import type { BottomTabBarProps } from "expo-router/tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, type IconName } from "./icons";
import { Txt } from "./components";
import { color, motion, space } from "./tokens";
import { usePrefs } from "../prefs";
import { hapticFor, playSound } from "../feedback/cues";
import { useFeedback } from "../feedback/FeedbackProvider";
import { t } from "../i18n";
import { useTutorialFocus } from "./TutorialCoach";
import { intlLocale } from "../i18n/core.ts";

export const TABS: { name: string; label: string; icon: IconName }[] = [
  { name: "index", get label() { return t.tabs.factory; }, icon: "factory" },
  { name: "uretim", get label() { return t.tabs.production; }, icon: "production" },
  { name: "sirket", get label() { return t.tabs.company; }, icon: "office" },
  { name: "gorevler", get label() { return t.tabs.tasks; }, icon: "task" },
  { name: "magaza", get label() { return t.tabs.store; }, icon: "store" },
];
/** Alt ekran → ait olduğu sekme. */
export const PARENT: Record<string, string> = {
  urun: "uretim",
  depo: "uretim",
  katalog: "uretim",
  kalem: "uretim",
  hatlar: "uretim",
  tedarik: "uretim",
  piyasa: "sirket",
  siparisler: "sirket",
  finans: "sirket",
  banka: "sirket",
  fabrikam: "sirket",
  ayarlar: "sirket",
  sanayi: "sirket",
  borsa: "sirket",
  gizlilik: "sirket",
  kurumsal: "sirket",
  tesisler: "sirket",
  arazi: "sirket",
  lojistik: "sirket",
  enerji: "sirket",
  ekonomi: "sirket",
  // Kurumsal ikinci grup (ekran dosyaları ayrı ajan tarafından yazılır).
  yatirim: "sirket",
  ticaret: "sirket",
  rakipler: "sirket",
  holding: "sirket",
  megaprojeler: "sirket",
  raporlar: "sirket",
  gelisim: "sirket",
  etkinlikler: "sirket",
  luks: "sirket",
  pazar: "sirket",
  fuar: "sirket",
  hedefler: "gorevler",
};

export function GameTabBar({ state, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { prefs, reduceMotion } = usePrefs();
  const tutorialFocus = useTutorialFocus();
  const { critical } = useFeedback();
  const current = state.routes[state.index]?.name ?? "index";
  const activeName = PARENT[current] ?? current;
  const active = Math.max(0, TABS.findIndex((x) => x.name === activeName));
  const [width, setWidth] = useState(0);
  const [x] = useState(() => new Animated.Value(active));
  useEffect(() => {
    if (reduceMotion) x.setValue(active);
    else Animated.spring(x, { toValue: active, useNativeDriver: true, speed: 18, bounciness: 4 }).start();
  }, [active, x, reduceMotion]);
  const slot = width / TABS.length;
  return (
    <View
      style={[styles.bar, { paddingBottom: Math.max(insets.bottom - 6, space.sm) }]}
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      accessibilityRole="tablist"
    >
      {width ? (
        <Animated.View
          pointerEvents="none"
          style={[styles.indicator, { width: slot - 24, transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [12, 12 + slot] }) }] }]}
        />
      ) : null}
      {TABS.map((tab, i) => {
        const lit = tutorialFocus === "tab-" + tab.name;
        const focused = i === active;
        const route = state.routes.find((r) => r.name === tab.name);
        const alert = tab.name === "sirket" && critical.length > 0;
        return (
          <Pressable
            key={tab.name}
            testID={"tab-" + tab.name}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected: focused }}
            onPress={() => {
              if (prefs.haptics) hapticFor("select");
              if (prefs.sound) playSound("open");
              if (route) navigateToTab(route.key);
            }}
            style={({ pressed }) => [styles.tab, pressed && { transform: [{ scale: 0.92 }] }]}
          >
            <View style={[styles.iconWrap, focused && styles.iconWrapOn, lit && styles.iconWrapLit]}>
              <Icon name={tab.icon} size={24} color={focused ? color.accent : color.muted} accent={focused ? color.text : undefined} />
              {alert ? <View style={styles.alert} /> : null}
            </View>
            <Txt variant="micro" color={focused ? color.text : color.muted} numberOfLines={1}>
              {tab.label.toLocaleUpperCase(intlLocale())}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    backgroundColor: color.bgDeep,
    borderTopWidth: 1,
    borderColor: color.line,
    paddingTop: 6,
  },
  indicator: {
    position: "absolute",
    top: 0,
    left: 0,
    height: 3,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
    backgroundColor: color.accent,
  },
  iconWrap: { width: 52, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "transparent" },
  iconWrapLit: { borderWidth: 2, borderColor: color.accent, backgroundColor: "rgba(242,162,58,0.22)" },
  iconWrapOn: { backgroundColor: "rgba(242,162,58,0.16)", borderColor: "rgba(242,162,58,0.45)" },
  tab: { flex: 1, alignItems: "center", justifyContent: "center", gap: 3, minHeight: 50, paddingTop: 4 },
  alert: {
    position: "absolute",
    right: 6,
    top: 0,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: color.bad,
    borderWidth: 2,
    borderColor: color.bgDeep,
  },
});

export const TAB_MOTION = motion.base;

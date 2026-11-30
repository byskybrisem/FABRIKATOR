import React, { useEffect, useRef, type ReactNode } from "react";
import {
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { router, usePathname } from "expo-router";
import { useAtolye } from "./session";
import { day } from "./workshop";
export const cash = (n: number) =>
  new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(n / 100);
/** Renk paleti: koyu atölye zemini, amber vurgu (uygulama ikonuyla uyumlu). */
export const c = {
  bg: "#0f1517",
  bar: "#0b1011",
  card: "#172023",
  cardHi: "#1e2a2e",
  line: "#26353a",
  text: "#eef3ee",
  muted: "#9db0a8",
  accent: "#f5a524",
  accentText: "#1a1206",
  good: "#7bd88f",
  bad: "#ff8a7a",
  disabled: "#222d31",
  disabledText: "#667873",
};
/** Alt sekme çubuğunda görünen ekranlar. */
export const routes = [
  ["Fabrikam", "/fabrikam"],
  ["Üretim", "/uretim"],
  ["Depo", "/depo"],
  ["Piyasa", "/piyasa"],
  ["Siparişler", "/siparisler"],
  ["Finans", "/finans"],
  ["Banka", "/banka"],
] as const;
const sub: Record<string, string> = {
  "/siparisler": "Siparişler",
  "/finans": "Finans",
  "/banka": "Banka",
};
export function Page({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const { g, now, error } = useAtolye();
  const path = usePathname();
  const child = sub[path];
  return (
    <SafeAreaView style={s.page} edges={["top"]}>
      <View style={s.top}>
        {child ? (
          <Pressable
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => router.navigate("/sirket")}
          >
            <Text style={s.back}>‹ Şirketim</Text>
          </Pressable>
        ) : (
          <Text style={s.brand}>FABRİKATÖR</Text>
        )}
        <View style={s.chips}>
          <Text style={s.tag}>GÜN {day(g, now)}</Text>
          <Text style={[s.tag, s.money]}>{cash(g.cash)}</Text>
        </View>
      </View>
      <ScrollView contentContainerStyle={s.content}>
        <Text accessibilityRole="header" style={s.h1}>
          {title}
        </Text>
        {error ? (
          <Text accessibilityRole="alert" style={{ color: c.bad }}>
            {error}
          </Text>
        ) : null}
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}
export function Card({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <View style={s.card}>
      <Text accessibilityRole="header" style={s.h2}>
        {title}
      </Text>
      {children}
    </View>
  );
}
export function Line({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <View style={s.line}>
      <Text style={s.label}>{label}</Text>
      <Text style={s.value}>{value}</Text>
    </View>
  );
}
/** Dokunuşta hafifçe küçülen, titreşimle onaylayan buton. */
export function Action({
  label,
  onPress,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const to = (v: number) =>
    Animated.spring(scale, {
      toValue: v,
      useNativeDriver: true,
      speed: 40,
    }).start();
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPressIn={() => to(0.97)}
        onPressOut={() => to(1)}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
            () => {},
          );
          onPress();
        }}
        style={[s.btn, disabled && s.disabled]}
      >
        <Text style={[s.btnLabel, disabled && s.disabledLabel]}>{label}</Text>
      </Pressable>
    </Animated.View>
  );
}
/** 0–1 arası ilerleme çubuğu; değer yumuşakça değişir. */
export function Progress({
  value,
  color = c.accent,
}: {
  value: number;
  color?: string;
}) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, {
      toValue: Math.min(1, Math.max(0, value)),
      duration: 400,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [value, v]);
  return (
    <View style={s.track}>
      <Animated.View
        style={[
          s.fill,
          {
            backgroundColor: color,
            width: v.interpolate({
              inputRange: [0, 1],
              outputRange: ["0%", "100%"],
            }),
          },
        ]}
      />
    </View>
  );
}
export const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: c.bg },
  top: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: c.bar,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: c.line,
  },
  content: {
    width: "100%",
    maxWidth: 700,
    alignSelf: "center",
    padding: 20,
    gap: 14,
    paddingBottom: 40,
  },
  chips: { flexDirection: "row", gap: 8 },
  brand: { fontSize: 16, fontWeight: "900", letterSpacing: 2, color: c.accent },
  tag: {
    color: c.muted,
    backgroundColor: c.card,
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    fontWeight: "700",
    fontSize: 12,
    overflow: "hidden",
  },
  money: { color: c.accent, fontVariant: ["tabular-nums"] },
  back: {
    color: c.accent,
    fontSize: 16,
    fontWeight: "700",
    paddingVertical: 6,
  },
  h1: { fontSize: 32, fontWeight: "800", color: c.text, letterSpacing: -1 },
  h2: { color: c.text, fontSize: 18, fontWeight: "700" },
  card: {
    gap: 12,
    backgroundColor: c.card,
    borderRadius: 18,
    padding: 17,
    borderWidth: 1,
    borderColor: c.line,
  },
  line: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: c.line,
    paddingVertical: 6,
  },
  label: { fontSize: 15, color: c.muted, flexShrink: 1 },
  value: {
    fontSize: 15,
    color: c.text,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
    flexShrink: 1,
    textAlign: "right",
  },
  btn: {
    backgroundColor: c.accent,
    minHeight: 50,
    borderRadius: 14,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  disabled: { backgroundColor: c.disabled },
  btnLabel: {
    color: c.accentText,
    fontWeight: "800",
    fontSize: 15,
    textAlign: "center",
  },
  disabledLabel: { color: c.disabledText },
  hero: {
    backgroundColor: c.cardHi,
    borderRadius: 20,
    padding: 18,
    gap: 12,
    borderWidth: 1,
    borderColor: c.line,
  },
  big: {
    fontSize: 36,
    fontWeight: "800",
    color: c.text,
    fontVariant: ["tabular-nums"],
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  tile: {
    width: "48%",
    backgroundColor: c.card,
    borderColor: c.line,
    borderWidth: 1,
    padding: 16,
    borderRadius: 14,
    minHeight: 64,
    justifyContent: "center",
  },
  track: {
    height: 10,
    borderRadius: 6,
    backgroundColor: c.bar,
    overflow: "hidden",
  },
  fill: { height: "100%", borderRadius: 6 },
});

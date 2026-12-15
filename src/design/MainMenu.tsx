// Açılış ekranı: marka, fabrika atmosferi, kayıt özeti ve giriş. Tek şirket / tek kayıt:
// "Şirketini kur" yalnızca ad ve amblem yazar; ekonomi kaydı hiçbir koşulda silinmez.
import React, { useEffect, useState, useSyncExternalStore } from "react";
import { Animated, Easing, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import Constants from "expo-constants";
import { useAtolye } from "../session";
import { usePrefs } from "../prefs";
import { day } from "../workshop";
import { EMBLEM_COLORS, EMBLEMS, found, NAME_MAX, type Emblem as EmblemName } from "../prefsModel";
import { Emblem, GameButton, Popup, Txt } from "./components";
import { Icon } from "./icons";
import { moneyShort } from "./format";
import { color, font, radius, space } from "./tokens";
import { t } from "../i18n";
import { shell as s } from "../i18n/shell.ts";
import { intlLocale, translate } from "../i18n/core.ts";
import { LANGUAGES, LANG_CODES } from "../i18n/languages.ts";
import { useLanguage } from "../i18n/react";
import { LiveBanner } from "../liveops/LiveBanner";
import { liveAnalytics, setLiveConsent } from "../monetization/analytics/live-singleton";

const BG = require("../../assets/brand/hero-factory.jpg");

export function Wordmark({ size = 52 }: { size?: number }) {
  return (
    <View style={{ alignItems: "center", gap: 6 }} accessible accessibilityRole="header" accessibilityLabel={t.brand}>
      <View style={styles.mark}>
        <View style={{ transform: [{ rotate: "-45deg" }] }}>
          <Icon name="factory" size={size * 0.6} color={color.onAccent} accent={color.onAccent} strokeWidth={2.3} />
        </View>
      </View>
      <Txt variant="hero" color={color.text} style={{ fontSize: size, lineHeight: size * 1.05, letterSpacing: 3 }}>
        {t.brand}
      </Txt>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View style={styles.rule} />
        <Txt variant="overline" color={color.accent} style={{ letterSpacing: 4 }}>
          {t.tagline.toLocaleUpperCase(intlLocale())}
        </Txt>
        <View style={styles.rule} />
      </View>
    </View>
  );
}

export function MainMenu({ onEnter, onSettings }: { onEnter: () => void; onSettings: () => void }) {
  const insets = useSafeAreaInsets();
  const { g, now } = useAtolye();
  const { prefs, update, reduceMotion } = usePrefs();
  const [form, setForm] = useState(false);
  const lang = useLanguage();
  const needsChoice=useSyncExternalStore(liveAnalytics.subscribe,liveAnalytics.getNeedsChoice,liveAnalytics.getNeedsChoice);
  const [name, setName] = useState(prefs.companyName);
  const [emblem, setEmblem] = useState<EmblemName>(prefs.emblem);
  const [tint, setTint] = useState(prefs.emblemColor);
  const [zoom] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduceMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(zoom, { toValue: 1, duration: 9000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(zoom, { toValue: 0, duration: 9000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [zoom, reduceMotion]);

  const hasProgress = g.rev > 0;
  const version = Constants.expoConfig?.version ?? "";

  return (
    <View style={[StyleSheet.absoluteFill, styles.root]} testID="main-menu">
      <Animated.Image
        source={BG}
        resizeMode="cover"
        style={[styles.bg, { transform: [{ scale: zoom.interpolate({ inputRange: [0, 1], outputRange: [1.0, 1.06] }) }] }]}
        accessibilityIgnoresInvertColors
      />
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} preserveAspectRatio="none" pointerEvents="none">
        <Defs>
          <LinearGradient id="menu-fade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={color.bgDeep} stopOpacity="1" />
            <Stop offset="0.2" stopColor={color.bgDeep} stopOpacity="1" />
            <Stop offset="0.4" stopColor={color.bgDeep} stopOpacity="0" />
            <Stop offset="0.62" stopColor={color.bg} stopOpacity="0" />
            <Stop offset="0.76" stopColor={color.bg} stopOpacity="0.86" />
            <Stop offset="1" stopColor={color.bgDeep} stopOpacity="1" />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#menu-fade)" />
      </Svg>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.xl }]}
          keyboardShouldPersistTaps="handled"
        >
          <Wordmark />
          <View style={{ flex: 1, minHeight: form ? space.lg : 250 }} />
          {!form ? <LiveBanner now={now} /> : null}
          {!form ? (
            <View style={styles.panel}>
              {prefs.founded || hasProgress ? (
                <View style={styles.save} accessible accessibilityLabel={s.menu.saveSummary(prefs.companyName || t.menu.defaultName, day(g, now), moneyShort(g.cash))}>
                  <Emblem name={prefs.emblem} colorIndex={prefs.emblemColor} size={46} />
                  <View style={{ flex: 1 }}>
                    <Txt variant="h2" numberOfLines={1}>
                      {prefs.companyName || t.menu.defaultName}
                    </Txt>
                    <View style={{ flexDirection: "row", gap: space.md }}>
                      <Txt variant="small" color={color.muted}>
                        {t.common.day(day(g, now))}
                      </Txt>
                      <Txt variant="small" color={color.good} style={{ fontVariant: ["tabular-nums"] }}>
                        {moneyShort(g.cash)}
                      </Txt>
                    </View>
                  </View>
                </View>
              ) : null}
              {prefs.founded ? (
                <GameButton testID="menu-continue" label={t.menu.continue} icon="next" onPress={onEnter} />
              ) : (
                <>
                  {/* İlk dakika: yeni oyuncu varsayılan adla doğrudan oyuna girer; ad ve amblem Ayarlar'dan değişir. */}
                  <GameButton
                    testID="menu-quick-play"
                    label={t.menu.quickPlay}
                    icon="next"
                    onPress={() => {
                      update({ ...found(prefs, name, emblem, tint, t.menu.defaultName), named: false });
                      onEnter();
                    }}
                  />
                  <GameButton testID="menu-found" label={t.menu.customize} icon="factory" variant="secondary" size="md" onPress={() => setForm(true)} />
                </>
              )}
              <GameButton testID="menu-settings" label={t.menu.settings} icon="settings" variant="secondary" size="md" onPress={onSettings} />
            </View>
          ) : (
            <View style={styles.panel} testID="menu-form">
              <Txt variant="h2">{t.menu.newCompany}</Txt>
              <Txt variant="overline" color={color.muted}>
                {t.menu.nameLabel.toLocaleUpperCase(intlLocale())}
              </Txt>
              <TextInput
                testID="menu-name"
                value={name}
                onChangeText={setName}
                placeholder={t.menu.namePlaceholder}
                placeholderTextColor={color.faint}
                maxLength={NAME_MAX}
                autoCapitalize="words"
                autoCorrect={false}
                returnKeyType="done"
                accessibilityLabel={t.menu.nameLabel}
                style={styles.input}
              />
              <Txt variant="overline" color={color.muted}>
                {t.menu.emblemLabel.toLocaleUpperCase(intlLocale())}
              </Txt>
              <View style={styles.pickRow}>
                {EMBLEMS.map((e) => (
                  <Pressable
                    key={e}
                    accessibilityRole="radio"
                    accessibilityLabel={t.menu.emblems[e]}
                    accessibilityState={{ selected: e === emblem }}
                    onPress={() => setEmblem(e)}
                    style={[styles.pick, e === emblem && { borderColor: color.accent, backgroundColor: color.surfaceHi }]}
                  >
                    <Icon name={e} size={24} color={EMBLEM_COLORS[tint]} accent={color.text} />
                  </Pressable>
                ))}
              </View>
              <View style={styles.pickRow}>
                {EMBLEM_COLORS.map((c, i) => (
                  <Pressable
                    key={c}
                    accessibilityRole="radio"
                    accessibilityLabel={s.menu.colorN(i + 1)}
                    accessibilityState={{ selected: i === tint }}
                    onPress={() => setTint(i)}
                    style={[styles.swatch, { backgroundColor: c }, i === tint && styles.swatchOn]}
                  />
                ))}
              </View>
              <View style={styles.hint}>
                <Icon name="info" size={15} color={color.muted} />
                <Txt variant="small" color={color.muted} style={{ flex: 1 }}>
                  {t.menu.nameHint}
                </Txt>
              </View>
              <GameButton
                testID="menu-start"
                label={t.menu.start}
                icon="check"
                onPress={() => {
                  update(found(prefs, name, emblem, tint, t.menu.defaultName));
                  onEnter();
                }}
              />
              <GameButton label={t.common.cancel} variant="ghost" size="md" onPress={() => setForm(false)} />
            </View>
          )}
          <Txt variant="micro" color={color.faint} style={{ textAlign: "center", marginTop: space.lg }}>
            {t.settings.version(version)}
          </Txt>
        </ScrollView>
      </KeyboardAvoidingView>
      <Popup
        visible={needsChoice && !form}
        title={s.menu.analytics.title}
        icon="info"
        tone="tech"
        testID="analytics-consent"
        actions={
          <>
            <GameButton testID="analytics-decline" label={s.menu.analytics.decline} variant="secondary" size="sm" onPress={() => setLiveConsent(false)} style={{ flex: 1 }} />
            <GameButton testID="analytics-share" label={s.menu.analytics.share} size="sm" onPress={() => setLiveConsent(true)} style={{ flex: 1 }} />
          </>
        }
      >
        <Txt variant="small" color={color.textDim} style={{ textAlign: "center" }}>{s.menu.analytics.body}</Txt>
      </Popup>
      {!form ? (
        <View style={[styles.langSwitch, { top: insets.top + space.sm }]} accessibilityRole="radiogroup" accessibilityLabel={translate("lang.title")} testID="menu-language">
          {LANG_CODES.map((code) => {
            const on = lang === code;
            return (
              <Pressable
                key={code}
                testID={"menu-language-" + code}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                accessibilityLabel={LANGUAGES[code].label}
                hitSlop={6}
                onPress={() => update({ language: code })}
                style={[styles.langChip, on && styles.langChipOn]}
              >
                <Txt variant="label" color={on ? color.onAccent : color.textDim}>{code.toUpperCase()}</Txt>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: color.bgDeep, zIndex: 100, elevation: 100 },
  bg: { position: "absolute", left: 0, right: 0, top: "19%", height: "76%", width: "100%" },
  content: { flexGrow: 1, paddingHorizontal: space.xl, width: "100%", maxWidth: 520, alignSelf: "center" },
  mark: {
    width: 58,
    height: 58,
    borderRadius: radius.md,
    backgroundColor: color.accent,
    borderBottomWidth: 4,
    borderBottomColor: color.accentDeep,
    alignItems: "center",
    justifyContent: "center",
    transform: [{ rotate: "45deg" }],
    marginBottom: 10,
  },
  rule: { width: 28, height: 2, backgroundColor: color.accentDeep },
  panel: {
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.md,
    backgroundColor: "rgba(14,22,36,0.92)",
    borderWidth: 1,
    borderColor: color.lineHi,
  },
  save: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingBottom: space.md,
    borderBottomWidth: 1,
    borderColor: color.line,
  },
  input: {
    fontFamily: font.semibold,
    fontSize: 18,
    color: color.text,
    backgroundColor: color.inset,
    borderWidth: 1,
    borderColor: color.lineHi,
    borderRadius: radius.sm,
    paddingHorizontal: space.md,
    minHeight: 50,
  },
  pickRow: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  pick: {
    width: 44,
    height: 44,
    borderRadius: radius.sm,
    borderWidth: 1.5,
    borderColor: color.line,
    backgroundColor: color.inset,
    alignItems: "center",
    justifyContent: "center",
  },
  swatch: { width: 34, height: 34, borderRadius: radius.sm, borderWidth: 2, borderColor: "transparent" },
  swatchOn: { borderColor: color.text, transform: [{ scale: 1.1 }] },
  hint: { flexDirection: "row", gap: 8, alignItems: "flex-start" },
  langSwitch: {
    position: "absolute",
    right: space.lg,
    flexDirection: "row",
    padding: 3,
    gap: 2,
    borderRadius: radius.sm,
    backgroundColor: "rgba(14,22,36,0.72)",
    borderWidth: 1,
    borderColor: color.line,
  },
  langChip: { minWidth: 38, height: 30, paddingHorizontal: 8, borderRadius: radius.sm - 2, alignItems: "center", justifyContent: "center" },
  langChipOn: { backgroundColor: color.accent },
});

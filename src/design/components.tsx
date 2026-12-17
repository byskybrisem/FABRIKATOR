// FABRİKATÖR oyun bileşenleri. Bütün ekranlar bu parçalardan kurulur; renk, yazı ve
// boşluk değerleri yalnızca tokenlardan gelir. Animasyonlar "hareketi azalt"a uyar.
import React, { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
  type ImageSourcePropType,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, type IconName } from "./icons";
import { color, motion, radius, space, splitColor, tone as tones, touch, type, type Tone } from "./tokens";
import { usePrefs } from "../prefs";
import { hapticFor, playSound, type SoundName } from "../feedback/cues";
import { EMBLEM_COLORS, type Emblem as EmblemName } from "../prefsModel";
import { t } from "../i18n";
import { NET_ART } from "./productArt";
import { intlLocale } from "../i18n/core.ts";
import { shell as s } from "../i18n/shell.ts";

// ---------- Yazı ----------

export type TextVariant = keyof typeof type;
export function Txt({
  variant = "body",
  color: fg = color.text,
  style,
  children,
  ...rest
}: TextProps & { variant?: TextVariant; color?: string; style?: StyleProp<TextStyle> }) {
  return (
    <Text maxFontSizeMultiplier={1.35} {...rest} style={[type[variant], { color: fg }, style]}>
      {children}
    </Text>
  );
}

/** Rakamlar sabit genişlikte (tablo hizası, sayaç titremesi yok). */
const tabular: TextStyle = { fontVariant: ["tabular-nums"] };

/** Değer değişince kısa bir sayım animasyonu; artışta yeşil, azalışta kırmızı parlar. */
export function AnimatedNumber({
  value,
  format,
  variant = "number",
  color: fg = color.text,
  style,
}: {
  value: number;
  format: (n: number) => string;
  variant?: TextVariant;
  color?: string;
  style?: StyleProp<TextStyle>;
}) {
  const { reduceMotion } = usePrefs();
  const [shown, setShown] = useState({ v: value, dir: 0 });
  const from = useRef(value);
  useEffect(() => {
    if (reduceMotion || from.current === value) {
      from.current = value;
      return;
    }
    const start = from.current,
      dir = Math.sign(value - start),
      t0 = Date.now(),
      span = 520;
    let raf = 0;
    const step = () => {
      const k = Math.min(1, (Date.now() - t0) / span);
      const e = 1 - (1 - k) ** 3;
      setShown({ v: Math.round(start + (value - start) * e), dir: k < 1 ? dir : 0 });
      if (k < 1) raf = requestAnimationFrame(step);
      else from.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      from.current = value;
    };
  }, [value, reduceMotion]);
  const v = reduceMotion ? value : shown.v;
  const tint = !reduceMotion && shown.dir > 0 ? color.good : !reduceMotion && shown.dir < 0 ? color.bad : fg;
  return (
    <Txt variant={variant} color={tint} style={[tabular, style]} numberOfLines={1} adjustsFontSizeToFit>
      {format(v)}
    </Txt>
  );
}

// ---------- Yüzeyler ----------

/** Dikey ışık geçişi: panellere metal/derinlik hissi veren ince parlama. Boyut ölçülerek
 *  piksel olarak verilir (iOS'ta yüzde genişlik güvenilir değil). */
export function Sheen({ from = "rgba(255,255,255,0.06)", to = "rgba(255,255,255,0)", id }: { from?: string; to?: string; id: string }) {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const a = splitColor(from),
    b = splitColor(to);
  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        if (!size || size.w !== width || size.h !== height) setSize({ w: width, h: height });
      }}
    >
      {size && size.w > 0 && size.h > 0 ? (
        <Svg width={size.w} height={size.h}>
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={a.hex} stopOpacity={a.opacity} />
              <Stop offset="1" stopColor={b.hex} stopOpacity={b.opacity} />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width={size.w} height={size.h} fill={`url(#${id})`} />
        </Svg>
      ) : null}
    </View>
  );
}

export type PanelKind = "plate" | "inset" | "accent" | "hero" | "danger" | "gold" | "tech";

/** Oyun paneli: pahlı kenar, üst ışık çizgisi, isteğe bağlı başlık ve sağ köşe öğesi. */
export function Panel({
  kind = "plate",
  title,
  overline,
  icon,
  right,
  children,
  style,
  padded = true,
  testID,
}: {
  kind?: PanelKind;
  title?: string;
  overline?: string;
  icon?: IconName;
  right?: ReactNode;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
  testID?: string;
}) {
  const edge =
    kind === "accent" ? color.accent : kind === "danger" ? color.bad : kind === "gold" ? color.gold : kind === "tech" ? color.tech : null;
  return (
    <View
      testID={testID}
      style={[
        ui.panel,
        kind === "inset" && ui.inset,
        kind === "hero" && ui.hero,
        edge ? { borderColor: edge + "66" } : null,
        padded && ui.panelPad,
        style,
      ]}
    >
      {kind !== "inset" ? <Sheen id={"sh-" + kind} /> : null}
      {edge ? <View style={[ui.edge, { backgroundColor: edge }]} /> : null}
      {title || overline ? (
        <View style={ui.panelHead}>
          {icon ? (
            <View style={ui.headIcon}>
              <Icon name={icon} size={18} color={edge ?? color.accent} />
            </View>
          ) : null}
          <View style={{ flex: 1, minWidth: 0 }}>
            {overline ? (
              <Txt variant="overline" color={edge ?? color.accent} numberOfLines={1}>
                {overline.toLocaleUpperCase(intlLocale())}
              </Txt>
            ) : null}
            {title ? (
              <Txt variant="h3" accessibilityRole="header" numberOfLines={2}>
                {title}
              </Txt>
            ) : null}
          </View>
          {right}
        </View>
      ) : null}
      {children}
    </View>
  );
}

/** Bölüm başlığı (panel dışı). */
export function Section({ title, right, hint }: { title: string; right?: ReactNode; hint?: string }) {
  return (
    <View style={ui.section}>
      <View style={{ flex: 1 }}>
        <Txt variant="overline" color={color.muted} accessibilityRole="header">
          {title.toLocaleUpperCase(intlLocale())}
        </Txt>
        {hint ? <Txt variant="small" color={color.faint}>{hint}</Txt> : null}
      </View>
      {right}
    </View>
  );
}

// ---------- Rozet, değer, satır ----------

export function Pill({ text, tone = "neutral", icon }: { text: string; tone?: Tone; icon?: IconName }) {
  const c = tones[tone];
  return (
    <View style={[ui.pill, { backgroundColor: c.bg, borderColor: c.line }]}>
      {icon ? <Icon name={icon} size={12} color={c.fg} strokeWidth={2.2} /> : null}
      <Txt variant="micro" color={c.fg} numberOfLines={1}>
        {text.toLocaleUpperCase(intlLocale())}
      </Txt>
    </View>
  );
}

/** Kaynak göstergesi: ikon + değer (üst bilgi ve kartlarda). */
export function Resource({ icon, value, label, tone = "neutral", accent }: { icon: IconName; value: string; label?: string; tone?: Tone; accent?: string }) {
  const c = tones[tone];
  return (
    <View style={ui.resource} accessible accessibilityLabel={(label ? label + ": " : "") + value}>
      <Icon name={icon} size={16} color={c.fg} accent={accent} />
      <Txt variant="bodyStrong" color={tone === "neutral" ? color.text : c.fg} style={tabular} numberOfLines={1}>
        {value}
      </Txt>
    </View>
  );
}

export function Stat({
  label,
  value,
  hint,
  tone = "neutral",
  icon,
  style,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: Tone;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
}) {
  const fg = tone === "neutral" ? color.text : tones[tone].fg;
  return (
    <View style={[ui.stat, style]} accessible accessibilityLabel={label + ": " + value + (hint ? ", " + hint : "")}>
      <View style={ui.statHead}>
        {icon ? <Icon name={icon} size={14} color={color.muted} /> : null}
        <Txt variant="micro" color={color.muted} numberOfLines={1} style={{ flex: 1 }}>
          {label.toLocaleUpperCase(intlLocale())}
        </Txt>
      </View>
      <Txt variant="number" color={fg} style={tabular} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Txt>
      {hint ? (
        <Txt variant="small" color={color.muted} numberOfLines={2}>
          {hint}
        </Txt>
      ) : null}
    </View>
  );
}

export function StatGrid({ children }: { children: ReactNode }) {
  return <View style={ui.grid}>{children}</View>;
}

/** Etiket–değer satırı (finans tabloları, ayrıntılar). */
export function Row({
  label,
  value,
  tone = "neutral",
  strong,
  icon,
  last,
}: {
  label: string;
  value: string;
  tone?: Tone;
  strong?: boolean;
  icon?: IconName;
  last?: boolean;
}) {
  return (
    <View style={[ui.row, last && { borderBottomWidth: 0 }]} accessible accessibilityLabel={label + ": " + value}>
      {icon ? <Icon name={icon} size={16} color={color.muted} /> : null}
      <Txt variant={strong ? "bodyStrong" : "body"} color={strong ? color.text : color.textDim} style={{ flex: 1 }} numberOfLines={2}>
        {label}
      </Txt>
      <Txt
        variant={strong ? "h3" : "bodyStrong"}
        color={tone === "neutral" ? color.text : tones[tone].fg}
        style={[tabular, { textAlign: "right", flexShrink: 0 }]}
        numberOfLines={1}
      >
        {value}
      </Txt>
    </View>
  );
}

// ---------- İlerleme ----------

/** Endüstriyel ilerleme göstergesi: çentikli ray, yumuşak dolum, çalışırken akan ışık. */
export function Meter({
  value,
  tone = "accent",
  height = 10,
  active = false,
  ticks = 10,
  label,
}: {
  value: number;
  tone?: Tone;
  height?: number;
  active?: boolean;
  ticks?: number;
  label?: string;
}) {
  const { reduceMotion } = usePrefs();
  const v = Math.min(1, Math.max(0, value));
  const [fill] = useState(() => new Animated.Value(v));
  const [flow] = useState(() => new Animated.Value(0));
  const [w, setW] = useState(0);
  useEffect(() => {
    if (reduceMotion) fill.setValue(v);
    else
      Animated.timing(fill, { toValue: v, duration: motion.slow, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [v, fill, reduceMotion]);
  useEffect(() => {
    if (!active || reduceMotion) return;
    const loop = Animated.loop(Animated.timing(flow, { toValue: 1, duration: 1400, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [active, reduceMotion, flow]);
  const c = tones[tone].fg;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(v * 100) }}
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={[ui.track, { height }]}
    >
      <Animated.View
        style={[
          ui.fill,
          {
            backgroundColor: c,
            width: w,
            transform: [{ translateX: fill.interpolate({ inputRange: [0, 1], outputRange: [-w, 0] }) }],
          },
        ]}
      >
        <View style={[ui.fillHi, { height: Math.max(2, height / 3) }]} />
        {active && !reduceMotion && w > 0 ? (
          <Animated.View
            style={[
              ui.flow,
              { transform: [{ translateX: flow.interpolate({ inputRange: [0, 1], outputRange: [-60, w] }) }, { skewX: "-20deg" }] },
            ]}
          />
        ) : null}
      </Animated.View>
      {ticks > 1
        ? Array.from({ length: ticks - 1 }, (_, i) => (
            <View key={i} style={[ui.tick, { left: ((i + 1) / ticks) * 100 + "%" }]} />
          ))
        : null}
    </View>
  );
}

// ---------- Butonlar ----------

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "premium";
/** "dialog": işlem bir onay penceresine devredildi; başarı gösterilmez. */
export type ActionResult = void | boolean | "dialog" | { ok: boolean; error?: string };
type Phase = "idle" | "busy" | "ok" | "fail";

const BTN: Record<ButtonVariant, { bg: string; edge: string; fg: string; line: string; sheen: string }> = {
  primary: { bg: color.accent, edge: color.accentDeep, fg: color.onAccent, line: color.accentHi, sheen: "rgba(255,255,255,0.28)" },
  secondary: { bg: color.surfaceSteel, edge: "#0F1825", fg: color.text, line: color.lineHi, sheen: "rgba(255,255,255,0.08)" },
  ghost: { bg: "transparent", edge: "transparent", fg: color.textDim, line: color.line, sheen: "rgba(255,255,255,0)" },
  danger: { bg: "#3A1A1C", edge: "#200D0F", fg: color.bad, line: "#6B2A2A", sheen: "rgba(255,255,255,0.05)" },
  premium: { bg: color.gold, edge: color.goldDeep, fg: "#241A02", line: "#FFE9A3", sheen: "rgba(255,255,255,0.35)" },
};

/**
 * Oyun butonu. Durumlar: normal, basılı (çökme + ölçek), devre dışı, işleniyor,
 * başarılı, başarısız (sallanma + neden), kilitli (kilit + açıklama), tehlikeli.
 * İşlem sürerken ve sonucu gösterilirken ikinci dokunuş yok sayılır (çift işlem yok).
 */
export function GameButton({
  label,
  sub,
  icon,
  variant = "primary",
  size = "lg",
  disabled = false,
  locked,
  lockIcon = "lock",
  onPress,
  successLabel,
  testID,
  hint,
  style,
}: {
  label: string;
  /** İkincil satır (ör. maliyet). */
  sub?: string;
  icon?: IconName;
  variant?: ButtonVariant;
  size?: "lg" | "md" | "sm";
  disabled?: boolean;
  /** Kilit nedeni: buton kilitli görünür, dokununca neden gösterilir. */
  locked?: string;
  /** Kilit ikonu: ilerleme kilidi için "lock"; "yapılacak bir şey yok" için başka ikon. */
  lockIcon?: IconName;
  onPress: () => ActionResult;
  successLabel?: string;
  testID?: string;
  hint?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { prefs, reduceMotion } = usePrefs();
  const [phase, setPhase] = useState<Phase>("idle");
  const [why, setWhy] = useState("");
  const [press] = useState(() => new Animated.Value(0));
  const [shake] = useState(() => new Animated.Value(0));
  const busy = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => {
    const list = timers.current;
    return () => list.forEach(clearTimeout);
  }, []);
  const later = (ms: number, fn: () => void) => timers.current.push(setTimeout(fn, ms));
  const p = BTN[variant];
  const off = disabled || !!locked;
  const h = size === "lg" ? touch.primary : size === "md" ? 46 : 38;

  const to = (v: number) =>
    reduceMotion ? press.setValue(v) : Animated.timing(press, { toValue: v, duration: motion.fast, useNativeDriver: true }).start();

  function run() {
    if (locked) {
      if (prefs.haptics) hapticFor("warning");
      setWhy(locked);
      later(2600, () => setWhy(""));
      return;
    }
    if (busy.current || phase !== "idle" || disabled) return;
    busy.current = true;
    setPhase("busy");
    setWhy("");
    if (prefs.haptics) hapticFor("tap");
    if (prefs.sound) playSound("tap");
    // Bir kare bekle: "işleniyor" durumu ekranda görünsün, sonra işlem çalışsın.
    later(16, () => {
      let r: ActionResult;
      try {
        r = onPress();
      } catch (e) {
        r = { ok: false, error: e instanceof Error ? e.message : String(e) };
      }
      if (r === "dialog") {
        setPhase("idle");
        busy.current = false;
        return;
      }
      const ok = r === undefined || r === true || (typeof r === "object" && r.ok);
      const error = typeof r === "object" && r && !r.ok ? (r.error ?? "") : "";
      if (ok) {
        setPhase("ok");
        later(900, () => {
          setPhase("idle");
          busy.current = false;
        });
      } else {
        setPhase("fail");
        setWhy(error);
        if (prefs.haptics) hapticFor("error");
        if (!reduceMotion) {
          shake.setValue(0);
          Animated.sequence(
            [8, -8, 6, -4, 0].map((x) => Animated.timing(shake, { toValue: x, duration: 50, useNativeDriver: true })),
          ).start();
        }
        later(1200, () => {
          setPhase("idle");
          busy.current = false;
        });
        later(3200, () => setWhy(""));
      }
    });
  }

  const showOk = phase === "ok";
  const showFail = phase === "fail";
  const bg = off ? color.surfaceHi : showOk ? color.goodDeep : showFail ? color.badDeep : p.bg;
  const fg = off ? color.faint : showOk || showFail ? color.text : p.fg;
  const edge = off ? color.line : showOk ? "#11462C" : showFail ? "#5A1C18" : p.edge;
  const glyph: IconName | undefined = locked ? lockIcon : showOk ? "check" : showFail ? "close" : icon;
  const text = showOk ? (successLabel ?? label) : label;
  // Kilitli/pasif düğme düz çizilir: alt koyu bant çerçeveyi kesik gösteriyordu.
  const bevel = variant === "ghost" ? 0 : off ? 1 : 3;

  return (
    <View style={style}>
      <Animated.View
        style={{
          transform: [
            { translateX: shake },
            { translateY: press.interpolate({ inputRange: [0, 1], outputRange: [0, bevel - 1] }) },
            { scale: press.interpolate({ inputRange: [0, 1], outputRange: [1, motion.press + 0.02] }) },
          ],
        }}
      >
        <Pressable
          testID={testID}
          accessibilityRole="button"
          accessibilityLabel={label + (sub ? ", " + sub : "")}
          accessibilityHint={locked ?? hint}
          accessibilityState={{ disabled: off, busy: phase === "busy" }}
          disabled={disabled && !locked}
          onPressIn={() => to(1)}
          onPressOut={() => to(0)}
          onPress={run}
          hitSlop={4}
          style={[
            ui.btn,
            {
              minHeight: h,
              backgroundColor: bg,
              borderColor: variant === "ghost" && !off ? p.line : off ? color.line : "transparent",
              borderBottomColor: edge,
              borderBottomWidth: bevel,
              paddingHorizontal: size === "sm" ? space.md : space.lg,
            },
          ]}
        >
          {!off && variant !== "ghost" ? <Sheen id={"btn-" + variant} from={p.sheen} to="rgba(255,255,255,0)" /> : null}
          {phase === "busy" ? (
            <ActivityIndicator color={fg} size="small" />
          ) : glyph ? (
            <Icon name={glyph} size={size === "sm" ? 16 : 20} color={fg} strokeWidth={2.2} />
          ) : null}
          <View style={{ flexShrink: 1, alignItems: "center" }}>
            <Txt
              variant="button"
              color={fg}
              numberOfLines={2}
              style={[{ textAlign: "center" }, size === "sm" && { fontSize: 15 }]}
            >
              {(phase === "busy" ? t.common.processing : text).toLocaleUpperCase(intlLocale())}
            </Txt>
            {sub && phase === "idle" ? (
              <Txt variant="small" color={off ? color.faint : variant === "primary" || variant === "premium" ? "#3A2608" : color.muted} style={tabular} numberOfLines={1}>
                {sub}
              </Txt>
            ) : null}
          </View>
        </Pressable>
      </Animated.View>
      {why ? (
        <View style={ui.why} accessibilityLiveRegion="polite" accessibilityRole="alert">
          <Icon name={locked ? lockIcon : "alert"} size={14} color={locked ? color.accentHi : color.bad} />
          <Txt variant="small" color={locked ? color.accentHi : color.bad} style={{ flex: 1 }}>
            {why}
          </Txt>
        </View>
      ) : null}
    </View>
  );
}

/** Küçük, kare ikon butonu (üst bilgi, kapatma). */
export function IconButton({
  icon,
  label,
  onPress,
  badge,
  testID,
  size = 40,
  sound = "tap",
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  badge?: number;
  testID?: string;
  size?: number;
  /** Dokunma sesi (geri düğmesi "back"). */
  sound?: SoundName;
}) {
  const { prefs } = usePrefs();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label + (badge ? s.a11y.unreadBadge(badge) : "")}
      hitSlop={6}
      onPress={() => {
        if (prefs.haptics) hapticFor("select");
        if (prefs.sound) playSound(sound);
        onPress();
      }}
      style={({ pressed }) => [ui.iconBtn, { width: size, height: size }, pressed && { backgroundColor: color.surfaceSteel, transform: [{ scale: 0.94 }] }]}
    >
      <Icon name={icon} size={20} color={color.textDim} accent={color.accent} />
      {badge ? (
        <View style={ui.badge}>
          <Txt variant="micro" color={color.onAccent} style={{ fontSize: 10, lineHeight: 12 }}>
            {badge > 9 ? "9+" : String(badge)}
          </Txt>
        </View>
      ) : null}
    </Pressable>
  );
}

/** Seçim düğmesi (ürün, miktar, kalite). */
export function Chip({ label, active, onPress, disabled, icon, testID }: { label: string; active: boolean; onPress: () => void; disabled?: boolean; icon?: IconName; testID?: string }) {
  const { prefs } = usePrefs();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected: active, disabled }}
      disabled={disabled}
      onPress={() => {
        if (prefs.haptics) hapticFor("select");
        if (prefs.sound) playSound("toggle");
        onPress();
      }}
      style={({ pressed }) => [ui.chip, active && ui.chipOn, disabled && { opacity: 0.4 }, pressed && { transform: [{ scale: 0.96 }] }]}
    >
      {icon ? <Icon name={icon} size={14} color={active ? color.onAccent : color.muted} /> : null}
      <Txt variant="label" color={active ? color.onAccent : color.textDim} numberOfLines={1} >
        {label}
      </Txt>
    </Pressable>
  );
}

/** Miktar seçici: − değer + (parti sayısı). */
export function Stepper({
  value,
  min,
  max,
  onChange,
  format = String,
  label,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
  label: string;
}) {
  const { prefs } = usePrefs();
  const set = (v: number) => {
    if (v < min || v > max) return;
    if (prefs.haptics) hapticFor("select");
    if (prefs.sound) playSound("toggle");
    onChange(v);
  };
  const btn = (icon: IconName, v: number, name: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      accessibilityState={{ disabled: v < min || v > max }}
      onPress={() => set(v)}
      hitSlop={6}
      style={({ pressed }) => [ui.stepBtn, (v < min || v > max) && { opacity: 0.35 }, pressed && { backgroundColor: color.lineHi }]}
    >
      <Icon name={icon} size={20} color={color.text} strokeWidth={2.4} />
    </Pressable>
  );
  return (
    <View style={ui.stepper} accessible={false}>
      {btn("minus", value - 1, s.a11y.decrease(label))}
      <View style={{ flex: 1, alignItems: "center" }} accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: format(value) }}>
        <Txt variant="numberLg" style={tabular}>
          {format(value)}
        </Txt>
      </View>
      {btn("plus", value + 1, s.a11y.increase(label))}
    </View>
  );
}

export function ToggleRow({ icon, label, hint, value, onChange }: { icon: IconName; label: string; hint?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={ui.toggle}>
      <View style={ui.headIcon}>
        <Icon name={icon} size={18} color={color.accent} />
      </View>
      <View style={{ flex: 1 }}>
        <Txt variant="bodyStrong">{label}</Txt>
        {hint ? <Txt variant="small" color={color.muted}>{hint}</Txt> : null}
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={(v) => {
          playSound("toggle");
          onChange(v);
        }}
        trackColor={{ false: color.line, true: color.accentDeep }}
        thumbColor={value ? "#FFFFFF" : color.textDim}
        {...({ activeThumbColor: "#FFFFFF" } as object)}
        ios_backgroundColor={color.line}
      />
    </View>
  );
}

/**
 * Ses seviyesi: 0–100 arası, %10 adımlı, sürüklenebilir ve dokunulabilir seviye çubuğu.
 * Erişilebilirlik: "ayarlanabilir" rol; VoiceOver'da yukarı/aşağı kaydırma ile değişir.
 * `onCommit`, parmak kalkınca bir kez çağrılır (ör. yeni seviyede örnek ses).
 */
export function VolumeRow({
  label,
  value,
  onChange,
  onCommit,
  disabled,
  testID,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  onCommit?: (v: number) => void;
  disabled?: boolean;
  testID?: string;
}) {
  const { prefs } = usePrefs();
  const width = useRef(1);
  const last = useRef(value);
  useEffect(() => {
    last.current = value;
  }, [value]);
  const set = (v: number) => {
    const next = Math.round(Math.min(1, Math.max(0, v)) * 10) / 10;
    if (next === last.current) return;
    last.current = next;
    if (prefs.haptics) hapticFor("select");
    onChange(next);
  };
  const at = (x: number) => set(x / Math.max(1, width.current));
  const pct = Math.round(value * 100);
  const steps = 10;
  return (
    <View style={[ui.volume, disabled && { opacity: 0.45 }]}>
      <View style={ui.volumeHead}>
        <Txt variant="small" color={color.textDim}>{label}</Txt>
        <Txt variant="label" color={disabled ? color.faint : color.accentHi} style={{ fontVariant: ["tabular-nums"] }}>
          {"%" + pct}
        </Txt>
      </View>
      <View
        testID={testID}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ min: 0, max: 100, now: pct, text: "%" + pct }}
        accessibilityState={{ disabled: !!disabled }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={(e) => {
          if (disabled) return;
          set(value + (e.nativeEvent.actionName === "increment" ? 0.1 : -0.1));
          onCommit?.(last.current);
        }}
        onLayout={(e) => {
          width.current = e.nativeEvent.layout.width;
        }}
        onStartShouldSetResponder={() => !disabled}
        onMoveShouldSetResponder={() => !disabled}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => at(e.nativeEvent.locationX)}
        onResponderMove={(e) => at(e.nativeEvent.locationX)}
        onResponderRelease={() => onCommit?.(last.current)}
        hitSlop={{ top: 10, bottom: 10 }}
        style={ui.volumeTrack}
      >
        {Array.from({ length: steps }, (_, i) => {
          const on = !disabled && i < Math.round(value * steps);
          return (
            <View
              key={i}
              pointerEvents="none"
              style={[
                ui.volumeBar,
                { height: 8 + i * 1.6, backgroundColor: on ? (i >= 8 ? color.gold : color.accent) : color.line },
              ]}
            />
          );
        })}
      </View>
    </View>
  );
}

// ---------- Görseller ----------

export const PRODUCT_ART: Record<string, ImageSourcePropType> = {
  chair: require("../../assets/products/chair.webp"),
  table: require("../../assets/products/table.webp"),
  shelf: require("../../assets/products/shelf.webp"),
  board: require("../../assets/products/board.webp"),
  kit: require("../../assets/products/kit.webp"),
  // Sanayi sektörleri: aynı 3B prefablardan (src/engine/prefabs.ts) üretildi.
  "textile:product": require("../../assets/products/textile-product.webp"),
  "textile:material": require("../../assets/products/textile-material.webp"),
  "plastics:product": require("../../assets/products/plastics-product.webp"),
  "plastics:material": require("../../assets/products/plastics-material.webp"),
  "food:product": require("../../assets/products/food-product.webp"),
  "food:material": require("../../assets/products/food-material.webp"),
  "metal:product": require("../../assets/products/metal-product.webp"),
  "metal:material": require("../../assets/products/metal-material.webp"),
  "building:product": require("../../assets/products/building-product.webp"),
  "building:material": require("../../assets/products/building-material.webp"),
  "electronics:product": require("../../assets/products/electronics-product.webp"),
  "electronics:material": require("../../assets/products/electronics-material.webp"),
  "automotive:product": require("../../assets/products/automotive-product.webp"),
  "automotive:material": require("../../assets/products/automotive-material.webp"),
  "fashion:product": require("../../assets/products/fashion-product.webp"),
  "fashion:material": require("../../assets/products/fashion-material.webp"),
  // Üretim ağı ürünleri ve ham maddeleri (otomatik kayıt: scripts/gen-product-art.mjs).
  ...NET_ART,
};
// Eski sanayi ürün kimlikleri (LEGACY_PLANT_ITEMS) sektör ürün görselini kullanır.
for (const [alias, id] of Object.entries({
  "kumas-topu": "textile:product",
  kasa: "plastics:product",
  "un-cuvali": "food:product",
  "baglanti-plakasi": "metal:product",
  "yapi-blogu": "building:product",
  "kontrol-karti": "electronics:product",
  "mil-yatagi": "automotive:product",
  "koleksiyon-kolisi": "fashion:product",
}))
  PRODUCT_ART[alias] = PRODUCT_ART[id];

/** Higgsfield ile üretilmiş ürün/ham madde görseli; altlıklı, kilitliyse karartılmış, `pulse` iken nefes alır (üretim sürüyor). */
export function ProductArt({ id, size = 72, locked = false, plate = true, pulse = false }: { id: string; size?: number; locked?: boolean; plate?: boolean; pulse?: boolean }) {
  const src = PRODUCT_ART[id];
  const { reduceMotion } = usePrefs();
  const [beat] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!pulse || reduceMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(beat, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(beat, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, reduceMotion, beat]);
  const scale = beat.interpolate({ inputRange: [0, 1], outputRange: [1, 1.07] });
  return (
    <View style={[plate && ui.artPlate, { width: size, height: size }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {plate ? <Sheen id="art" from="rgba(242,162,58,0.16)" to="rgba(90,169,255,0.04)" /> : null}
      {src ? (
        <Animated.Image
          source={src}
          style={{ width: size * 0.92, height: size * 0.92, opacity: locked ? 0.35 : 1, transform: pulse ? [{ scale }] : [] }}
          resizeMode="contain"
          accessibilityIgnoresInvertColors
        />
      ) : (
        <Icon name="crate" size={size * 0.5} color={color.muted} />
      )}
      {locked ? (
        <View style={ui.artLock}>
          <Icon name="lock" size={Math.max(14, size * 0.24)} color={color.text} accent={color.accent} />
        </View>
      ) : null}
    </View>
  );
}

/** Şirket amblemi: pahlı rozet + ikon. */
export function Emblem({ name, colorIndex = 0, size = 40 }: { name: EmblemName; colorIndex?: number; size?: number }) {
  const c = EMBLEM_COLORS[colorIndex] ?? EMBLEM_COLORS[0];
  return (
    <View
      style={[ui.emblem, { width: size, height: size, borderColor: c + "AA", backgroundColor: c + "22" }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Icon name={name} size={size * 0.56} color={c} accent={color.text} />
    </View>
  );
}

// ---------- Rehber ve boş durum ----------

/**
 * Yönlendirme kutusu: oyuncuya sıradaki adımı ve nedenini anlatır. İleride eğitim
 * (tutorial) adımları aynı bileşenle gösterilir.
 */
export function GuideCard({
  step,
  title,
  text,
  action,
  onAction,
  icon = "next",
  tone = "accent",
  testID,
}: {
  step?: string;
  title: string;
  text: string;
  action?: string;
  onAction?: () => void;
  icon?: IconName;
  tone?: Tone;
  testID?: string;
}) {
  const c = tones[tone];
  return (
    <View testID={testID} style={[ui.guide, { borderColor: c.line }]}>
      <Sheen id={"guide-" + tone} from={c.bg} to="rgba(0,0,0,0)" />
      <View style={[ui.guideIcon, { backgroundColor: c.bg, borderColor: c.line }]}>
        <Icon name={icon} size={22} color={c.fg} accent={color.text} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        {step ? (
          <Txt variant="overline" color={c.fg}>
            {step.toLocaleUpperCase(intlLocale())}
          </Txt>
        ) : null}
        <Txt variant="h3">{title}</Txt>
        <Txt variant="small" color={color.textDim}>
          {text}
        </Txt>
        {action && onAction ? (
          <GameButton label={action} size="sm" variant={tone === "accent" ? "primary" : "secondary"} icon="chevronRight" onPress={onAction} style={{ marginTop: space.sm, alignSelf: "flex-start" }} />
        ) : null}
      </View>
    </View>
  );
}

export function Empty({ icon, title, text }: { icon: IconName; title: string; text: string }) {
  return (
    <View style={ui.empty}>
      <Icon name={icon} size={34} color={color.faint} accent={color.accent} />
      <Txt variant="h3" color={color.textDim} style={{ textAlign: "center" }}>
        {title}
      </Txt>
      <Txt variant="small" color={color.muted} style={{ textAlign: "center" }}>
        {text}
      </Txt>
    </View>
  );
}

export function Note({ children, icon = "info", tone = "neutral" }: { children: ReactNode; icon?: IconName; tone?: Tone }) {
  return (
    <View style={ui.note}>
      <Icon name={icon} size={15} color={tone === "neutral" ? color.muted : tones[tone].fg} />
      <Txt variant="small" color={tone === "neutral" ? color.muted : tones[tone].fg} style={{ flex: 1 }}>
        {children}
      </Txt>
    </View>
  );
}

// ---------- Alt pencere ----------

/** Alttan açılan pencere (bildirim merkezi, kilit açıklaması, onay). */
export function Sheet({
  visible,
  onClose,
  title,
  icon,
  children,
  testID,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  icon?: IconName;
  children: ReactNode;
  testID?: string;
}) {
  const insets = useSafeAreaInsets();
  const { reduceMotion } = usePrefs();
  return (
    <Modal visible={visible} transparent animationType={reduceMotion ? "fade" : "slide"} onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={ui.scrim} onPress={onClose} accessibilityLabel={t.common.close} accessibilityRole="button" />
      <View testID={testID} style={[ui.sheet, { paddingBottom: insets.bottom + space.lg }]} accessibilityViewIsModal>
        <View style={ui.grab} />
        <View style={ui.sheetHead}>
          {icon ? <Icon name={icon} size={20} color={color.accent} accent={color.text} /> : null}
          <Txt variant="h2" accessibilityRole="header" style={{ flex: 1 }}>
            {title}
          </Txt>
          <IconButton testID={testID ? testID + "-close" : undefined} icon="close" label={t.common.close} onPress={onClose} size={36} />
        </View>
        <ScrollView contentContainerStyle={{ gap: space.md, paddingBottom: space.sm }} style={{ maxHeight: 560 }}>
          {children}
        </ScrollView>
      </View>
    </Modal>
  );
}

/**
 * Ortada açılan küçük pencere (izin sorusu, uyarı, onay). Arka plan karartılır; içerik kısa tutulur.
 * `onClose` verilmezse kenara dokunmak kapatmaz (kararı düğmeler verir).
 */
export function Popup({
  visible,
  onClose,
  title,
  icon,
  tone = "accent",
  children,
  actions,
  testID,
}: {
  visible: boolean;
  onClose?: () => void;
  title: string;
  icon?: IconName;
  tone?: Tone;
  children?: ReactNode;
  actions?: ReactNode;
  testID?: string;
}) {
  const tint = tones[tone];
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose ?? (() => undefined)} statusBarTranslucent>
      <View style={ui.popupWrap}>
        <Pressable
          style={ui.scrim}
          onPress={onClose}
          disabled={!onClose}
          accessibilityLabel={onClose ? t.common.close : undefined}
          accessibilityRole={onClose ? "button" : undefined}
        />
        <View testID={testID} style={[ui.popup, { borderColor: tint.line }]} accessibilityViewIsModal>
          {icon ? (
            <View style={[ui.popupIcon, { borderColor: tint.line, backgroundColor: tint.bg }]}>
              <Icon name={icon} size={26} color={tint.fg} accent={color.text} />
            </View>
          ) : null}
          <Txt variant="h2" accessibilityRole="header" style={{ textAlign: "center" }}>
            {title}
          </Txt>
          {children}
          {actions ? <View style={ui.popupActions}>{actions}</View> : null}
        </View>
      </View>
    </Modal>
  );
}

export const ui = StyleSheet.create({
  panel: {
    backgroundColor: color.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.line,
    gap: space.md,
    overflow: "hidden",
  },
  panelPad: { padding: space.lg },
  inset: { backgroundColor: color.inset, borderColor: color.line },
  hero: { backgroundColor: color.surfaceHi, borderColor: color.lineHi },
  edge: { position: "absolute", left: 0, top: 0, bottom: 0, width: 3 },
  panelHead: { flexDirection: "row", alignItems: "center", gap: space.md },
  headIcon: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    backgroundColor: color.inset,
    borderWidth: 1,
    borderColor: color.line,
    alignItems: "center",
    justifyContent: "center",
  },
  section: { flexDirection: "row", alignItems: "flex-end", gap: space.sm, marginTop: space.sm },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-start",
    borderWidth: 1,
    borderRadius: radius.xs,
    paddingVertical: 3,
    paddingHorizontal: 7,
  },
  resource: { flexDirection: "row", alignItems: "center", gap: 6 },
  stat: {
    flexGrow: 1,
    flexBasis: "45%",
    backgroundColor: color.inset,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: color.line,
    padding: space.md,
    gap: 2,
  },
  statHead: { flexDirection: "row", alignItems: "center", gap: 5 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: color.line,
  },
  track: {
    backgroundColor: color.bgDeep,
    borderRadius: radius.xs,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: color.line,
  },
  fill: { position: "absolute", left: 0, top: 0, bottom: 0, overflow: "hidden" },
  fillHi: { backgroundColor: "rgba(255,255,255,0.28)" },
  flow: { position: "absolute", top: -4, bottom: -4, width: 34, backgroundColor: "rgba(255,255,255,0.35)" },
  tick: { position: "absolute", top: 0, bottom: 0, width: 1, backgroundColor: "rgba(7,11,18,0.55)" },
  btn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
    borderRadius: radius.sm,
    borderWidth: 1,
    paddingVertical: space.sm,
    overflow: "hidden",
  },
  why: { flexDirection: "row", gap: 6, alignItems: "flex-start", paddingTop: 6, paddingHorizontal: 2 },
  iconBtn: {
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
  },
  badge: {
    position: "absolute",
    top: -5,
    right: -5,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: color.accent,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: color.bg,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    maxWidth: "100%",
    minHeight: 38,
    paddingHorizontal: space.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: color.line,
    backgroundColor: color.surfaceHi,
  },
  chipOn: { backgroundColor: color.accent, borderColor: color.accentHi },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    backgroundColor: color.inset,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: color.line,
    padding: 6,
  },
  stepBtn: {
    width: touch.min + 4,
    height: touch.min + 4,
    borderRadius: radius.sm,
    backgroundColor: color.surfaceSteel,
    borderBottomWidth: 3,
    borderBottomColor: "#0F1825",
    alignItems: "center",
    justifyContent: "center",
  },
  toggle: { flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: 6, minHeight: touch.min },
  volume: { gap: space.xs, paddingLeft: 32 + space.md, paddingBottom: space.xs },
  volumeHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  volumeTrack: { flexDirection: "row", alignItems: "flex-end", gap: 4, height: touch.min - 12, paddingVertical: 2 },
  volumeBar: { flex: 1, borderRadius: radius.xs },
  artPlate: {
    borderRadius: radius.sm,
    backgroundColor: color.inset,
    borderWidth: 1,
    borderColor: color.line,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  artLock: {
    position: "absolute",
    right: 4,
    bottom: 4,
    padding: 4,
    borderRadius: radius.xs,
    backgroundColor: color.scrim,
  },
  emblem: { borderRadius: radius.sm, borderWidth: 1.5, alignItems: "center", justifyContent: "center", transform: [{ rotate: "0deg" }] },
  guide: {
    flexDirection: "row",
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    backgroundColor: color.surface,
    overflow: "hidden",
  },
  guideIcon: { width: 44, height: 44, borderRadius: radius.sm, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  empty: { alignItems: "center", gap: space.sm, paddingVertical: space.xl, paddingHorizontal: space.lg },
  note: { flexDirection: "row", gap: 8, alignItems: "flex-start" },
  scrim: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: color.scrim },
  popupWrap: { flex: 1, alignItems: "center", justifyContent: "center", padding: space.xl },
  popup: {
    width: "100%",
    maxWidth: 340,
    alignItems: "stretch",
    gap: space.sm,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    backgroundColor: color.bg,
  },
  popupIcon: { alignSelf: "center", width: 52, height: 52, borderRadius: 26, borderWidth: 1, alignItems: "center", justifyContent: "center", marginBottom: 2 },
  popupActions: { flexDirection: "row", gap: space.sm, marginTop: space.xs },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: color.bg,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.lineHi,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    gap: space.md,
  },
  grab: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: color.lineHi },
  sheetHead: { flexDirection: "row", alignItems: "center", gap: space.sm },
});

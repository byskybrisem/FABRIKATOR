// Uyumluluk katmanı: eski ekran API'si (Page, Card, Action, Stat…) yeni tasarım sistemine
// yönlendirilir. Yeni kod doğrudan `src/design/*` kullanır; ayrıntı: docs/DESIGN_SYSTEM.md.
import React, { type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { usePathname } from "expo-router";
import {
  Chip as DsChip,
  GameButton,
  Meter,
  Note as DsNote,
  Panel,
  Pill,
  Row,
  Stat as DsStat,
  StatGrid,
  ui,
  type ActionResult,
} from "./design/components";
import { Screen } from "./design/Screen";
import { money } from "./design/format";
import { color, type as typo, type Tone } from "./design/tokens";

export { money as cash };
/** Eski renk adları → tasarım tokenları. */
export const c = {
  bg: color.bg,
  bar: color.bgDeep,
  card: color.surface,
  cardHi: color.surfaceHi,
  line: color.line,
  text: color.text,
  muted: color.muted,
  accent: color.accent,
  accentText: color.onAccent,
  good: color.good,
  bad: color.bad,
  disabled: color.surfaceHi,
  disabledText: color.faint,
};
type OldTone = "text" | "good" | "bad" | "accent";
const toTone = (t: OldTone): Tone => (t === "text" ? "neutral" : t);

/** Ana sekmeler; diğer rotalar alt ekrandır ve geri butonu Şirket'e döner. */
const TAB_PATHS = ["/", "/uretim", "/sirket", "/gorevler", "/magaza"];
export function Page({ title, children, hero }: { title: string; children: ReactNode; hero?: ReactNode }) {
  const path = usePathname();
  return (
    <Screen title={title} hero={hero} back={TAB_PATHS.includes(path) ? undefined : "/sirket"}>
      {children}
    </Screen>
  );
}
export function Card({ title, children }: { title: string; children: ReactNode }) {
  return <Panel title={title}>{children}</Panel>;
}
export function Line({ label, value }: { label: string; value: string | number }) {
  return <Row label={label} value={String(value)} />;
}
export function Action({
  label,
  onPress,
  disabled = false,
  kind = "primary",
}: {
  label: string;
  onPress: () => ActionResult;
  disabled?: boolean;
  kind?: "primary" | "ghost" | "danger";
}) {
  return <GameButton label={label} onPress={onPress} disabled={disabled} variant={kind === "ghost" ? "secondary" : kind} size="md" />;
}
export function Progress({ value, color: fill }: { value: number; color?: string }) {
  return <Meter value={value} tone={fill === color.good ? "good" : "accent"} />;
}
export const Stats = StatGrid;
export function Stat({ label, value, hint, tone = "text" }: { label: string; value: string | number; hint?: string; tone?: OldTone }) {
  return <DsStat label={label} value={String(value)} hint={hint} tone={toTone(tone)} />;
}
export function Chip(props: { label: string; active: boolean; onPress: () => void; disabled?: boolean }) {
  return <DsChip {...props} />;
}
export function Badge({ text, tone = "accent" }: { text: string; tone?: OldTone }) {
  return <Pill text={text} tone={toTone(tone)} />;
}
export function Note({ children }: { children: ReactNode }) {
  return <DsNote>{children}</DsNote>;
}
/** Eski stil adları (geçiş dönemi). */
export const s = StyleSheet.create({
  note: { ...typo.small, color: color.muted },
  label: { ...typo.body, color: color.muted, flexShrink: 1 },
  value: { ...typo.bodyStrong, color: color.text, fontVariant: ["tabular-nums"] },
  h1: { ...typo.h1, color: color.text },
  h2: { ...typo.h3, color: color.text },
  big: { ...typo.numberLg, color: color.text, fontVariant: ["tabular-nums"] },
  card: ui.panel as object,
  hero: ui.panel as object,
  cardHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  chipRow: ui.chipRow as object,
});
export const Spacer = () => <View style={{ height: 4 }} />;

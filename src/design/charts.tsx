// Kurumsal ekranların grafikleri (react-native-svg): çizgi/alan grafiği, yığılmış çubuk ve ilerleme halkası.
// Dataviz ilkeleri: bir metrik = bir renk (ekranlar arasında tutarlı), renk tek başına anlam taşımaz (etiket, çizgi
// desenı ve değer metni her zaman var), az eksen çizgisi ve "güzel" adımlar, sıfır tabanlı olmayan çizgi grafiğinde
// referans çizgisi, tokens.ts renkleri (açık/koyu tema geçişinde yalnız token değişir), emoji yok, hareket yok
// (hareketi azalt ile çelişmez). Her grafik tek bir erişilebilirlik etiketiyle okunur; alt öğeler gizlidir.
import React, { useState } from "react";
import { View, type LayoutChangeEvent } from "react-native";
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from "react-native-svg";
import { Txt } from "./components";
import { color, font, radius, space } from "./tokens";
import { areaPath, linePath, niceTicks, plotPoints, stackShares } from "../screens/empireOps";

/** Seri renkleri: ekranlar arasında aynı metrik aynı rengi kullanır. */
export const chartColor = {
  demand: color.tech,
  energy: color.accent,
  fx: color.gold,
  rate: color.bad,
  good: color.good,
  grid: color.line,
  axis: color.muted,
  solar: color.gold,
  wind: color.tech,
  plant: color.orange,
  gridPower: color.faint,
  own: color.good,
  third: color.faint,
} as const;

export type ChartSeries = { id: string; label: string; values: number[]; color: string; dashed?: boolean; area?: boolean };
export type ChartBand = { from: number; to: number; color: string; label?: string };

const DEFAULT_W = 300;

/**
 * Çizgi ve alan grafiği. `bands` indeks aralıklarını arka planda boyar (ör. ekonomik faz); `refLine` (ör. 1,00 baz)
 * kesikli referans çizgisidir. `label` ekran okuyucunun okuyacağı özettir.
 */
export function LineChart({
  series,
  bands = [],
  height = 168,
  yFormat,
  refLine,
  label,
  xStart,
  xEnd,
  testID,
}: {
  series: ChartSeries[];
  bands?: ChartBand[];
  height?: number;
  yFormat: (v: number) => string;
  refLine?: number;
  label: string;
  xStart?: string;
  xEnd?: string;
  testID?: string;
}) {
  const [w, setW] = useState(DEFAULT_W);
  const all = series.flatMap((s) => s.values);
  const lo = Math.min(...all, refLine ?? Infinity);
  const hi = Math.max(...all, refLine ?? -Infinity);
  const nt = niceTicks(lo, hi, 4);
  const left = 46;
  const pad = { top: 8, right: 10, bottom: 6 };
  const pw = Math.max(40, w - left - pad.right);
  const ph = height - pad.top - pad.bottom;
  const n = Math.max(...series.map((s) => s.values.length), 1);
  const bandX = (i: number) => left + (n <= 1 ? pw / 2 : (i / (n - 1)) * pw);
  const yOf = (v: number) => pad.top + ph - ((v - nt.min) / ((nt.max - nt.min) || 1)) * ph;
  return (
    <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={label} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width || DEFAULT_W)} style={{ gap: space.xs }}>
      <Svg width={w} height={height} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {bands.map((b, i) => (
          <Rect key={i} x={bandX(b.from)} y={pad.top} width={Math.max(2, bandX(b.to) - bandX(b.from))} height={ph} fill={b.color} fillOpacity={0.12} />
        ))}
        {nt.ticks.map((tk) => (
          <React.Fragment key={tk}>
            <Line x1={left} x2={left + pw} y1={yOf(tk)} y2={yOf(tk)} stroke={chartColor.grid} strokeWidth={1} strokeOpacity={0.7} />
            <SvgText x={left - 6} y={yOf(tk) + 4} fontSize={11} fontFamily={font.medium} fill={chartColor.axis} textAnchor="end">
              {yFormat(tk)}
            </SvgText>
          </React.Fragment>
        ))}
        {refLine !== undefined ? (
          <Line x1={left} x2={left + pw} y1={yOf(refLine)} y2={yOf(refLine)} stroke={color.lineHi} strokeWidth={1.2} strokeDasharray={[4, 4]} />
        ) : null}
        {series.map((s) => {
          const pts = plotPoints(s.values, pw, ph, nt.min, nt.max).map((p) => ({ x: p.x + left, y: p.y + pad.top }));
          const last = pts[pts.length - 1];
          const first = pts[0];
          return (
            <React.Fragment key={s.id}>
              {s.area ? <Path d={areaPath(pts, pad.top + ph)} fill={s.color} fillOpacity={0.14} /> : null}
              <Path d={linePath(pts)} fill="none" stroke={s.color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.dashed ? [6, 4] : undefined} />
              {first ? <Circle cx={first.x} cy={first.y} r={4} fill={color.bg} stroke={s.color} strokeWidth={2} /> : null}
              {last && pts.length > 1 ? <Circle cx={last.x} cy={last.y} r={3} fill={s.color} /> : null}
            </React.Fragment>
          );
        })}
      </Svg>
      {xStart || xEnd ? (
        <View style={{ flexDirection: "row", justifyContent: "space-between", paddingLeft: left, paddingRight: pad.right }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Txt variant="micro" color={color.muted}>{xStart ?? ""}</Txt>
          <Txt variant="micro" color={color.muted}>{xEnd ?? ""}</Txt>
        </View>
      ) : null}
      <Legend items={[...series.map((s) => ({ id: s.id, label: s.label, color: s.color, dashed: s.dashed })), ...bands.filter((b) => b.label).map((b, i) => ({ id: "band" + i, label: b.label as string, color: b.color, box: true }))]} />
    </View>
  );
}

type LegendItem = { id: string; label: string; color: string; dashed?: boolean; box?: boolean };
function Legend({ items }: { items: LegendItem[] }) {
  const seen = new Set<string>();
  const list = items.filter((i) => (seen.has(i.label) ? false : (seen.add(i.label), true)));
  if (!list.length) return null;
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.md }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {list.map((i) => (
        <View key={i.id} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View style={i.box ? { width: 12, height: 12, borderRadius: 2, backgroundColor: i.color, opacity: 0.45 } : { width: 16, height: 0, borderTopWidth: 3, borderStyle: i.dashed ? "dashed" : "solid", borderColor: i.color }} />
          <Txt variant="small" color={color.muted}>{i.label}</Txt>
        </View>
      ))}
    </View>
  );
}

export type StackSegment = { id: string; label: string; value: number; color: string; valueText: string };
/**
 * Yığılmış yatay çubuk: parçalar toplamın payı kadar. Her parça aşağıda etiket, değer ve yüzdeyle yazılır
 * (renk tek başına anlam taşımaz). `label` toplu özet.
 */
export function StackedBar({ segments, height = 18, label, testID }: { segments: StackSegment[]; height?: number; label: string; testID?: string }) {
  const [w, setW] = useState(DEFAULT_W);
  const shares = stackShares(segments.map((s) => s.value));
  const gap = 2;
  const active = segments.filter((_, i) => shares[i] > 0).length;
  const offsets: number[] = [];
  shares.reduce((acc, sh) => {
    offsets.push(acc);
    return sh > 0 ? acc + (w - gap * Math.max(0, active - 1)) * sh + gap : acc;
  }, 0);
  return (
    <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={label} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width || DEFAULT_W)} style={{ gap: space.sm }}>
      <Svg width={w} height={height} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Rect x={0} y={0} width={w} height={height} rx={radius.xs} fill={color.inset} />
        {segments.map((s, i) => {
          if (shares[i] <= 0) return null;
          const full = (w - gap * Math.max(0, active - 1)) * shares[i];
          const x = offsets[i];
          return <Rect key={s.id} x={x} y={0} width={Math.max(1, full)} height={height} rx={radius.xs} fill={s.color} />;
        })}
      </Svg>
      <View style={{ gap: 4 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {segments.map((s, i) => (
          <View key={s.id} style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
            <View style={{ width: 12, height: 12, borderRadius: 2, backgroundColor: s.color }} />
            <Txt variant="small" color={color.textDim} style={{ flex: 1 }} numberOfLines={1}>{s.label}</Txt>
            <Txt variant="small" color={color.text} style={{ fontVariant: ["tabular-nums"] }}>{s.valueText}</Txt>
            <Txt variant="small" color={color.muted} style={{ width: 44, textAlign: "right", fontVariant: ["tabular-nums"] }}>
              {"%" + Math.round(shares[i] * 100)}
            </Txt>
          </View>
        ))}
      </View>
    </View>
  );
}

/** İlerleme halkası: `value` 0..1; ortada büyük değer, altında etiket. */
export function ProgressRing({
  value,
  size = 96,
  stroke = 9,
  tint = color.accent,
  center,
  caption,
  label,
  testID,
}: {
  value: number;
  size?: number;
  stroke?: number;
  tint?: string;
  center: string;
  caption?: string;
  label: string;
  testID?: string;
}) {
  const v = Math.min(1, Math.max(0, value));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(v * 100) }}
      style={{ width: size, alignItems: "center", gap: 2 }}
    >
      <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
        <Svg width={size} height={size} style={{ position: "absolute" }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={color.inset} strokeWidth={stroke} fill="none" />
          {v > 0 ? (
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              stroke={tint}
              strokeWidth={stroke}
              fill="none"
              strokeLinecap="round"
              strokeDasharray={[c * v, c]}
              rotation={-90}
              origin={`${size / 2}, ${size / 2}`}
            />
          ) : null}
        </Svg>
        <Txt variant="h3" style={{ fontVariant: ["tabular-nums"] }} numberOfLines={1} adjustsFontSizeToFit>
          {center}
        </Txt>
      </View>
      {caption ? (
        <Txt variant="micro" color={color.muted} numberOfLines={2} style={{ textAlign: "center" }}>
          {caption}
        </Txt>
      ) : null}
    </View>
  );
}

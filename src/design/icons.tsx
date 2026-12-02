// FABRIKATOR ikon sistemi: özgün, endüstriyel SVG ikonlar (sistem emojisi yerine).
// 24x24 ızgara, 1.9 çizgi, yuvarlak uç/birleşim, pahlı köşeler.
// İki ton: ana çizgi `color`; küçük dolgu detayları `accent` (yoksa `color` %35).
import React from "react";
import Svg, { Path } from "react-native-svg";

export const ICON_NAMES = [
  "panel", "factory", "production", "gear", "raw", "warehouse", "crate", "truck",
  "worker", "manager", "bank", "loan", "exchange", "gold", "money", "energy",
  "machine", "technology", "research", "task", "achievement", "store", "settings", "bell",
  "breakdown", "maintenance", "time", "boost", "market", "office", "orders", "finance",
  "lock", "unlock", "check", "close", "chevronRight", "chevronLeft", "plus", "minus",
  "info", "alert", "star", "sound", "soundOff", "vibration", "motion", "trophy",
  "shield", "crown", "ad", "gift", "palette", "sector", "level", "arrowUp",
  "arrowDown", "done", "next", "todo",
] as const;

export type IconName = (typeof ICON_NAMES)[number];

/** s: çizgi · a: vurgu dolgusu · sa: çizgi + vurgu dolgusu · f: düz ana renk dolgu */
type Mode = "s" | "a" | "sa" | "f";
type Glyph = readonly (readonly [Mode, string])[];

// ---- Geometri yardımcıları ----
const n = (v: number) => String(Math.round(v * 100) / 100);
const pt = (x: number, y: number) => `${n(x)} ${n(y)}`;

/** Pahlı (chamfer) dikdörtgen. */
const ch = (x: number, y: number, w: number, h: number, c = 1.5) =>
  `M${pt(x + c, y)}H${n(x + w - c)}L${pt(x + w, y + c)}V${n(y + h - c)}L${pt(x + w - c, y + h)}` +
  `H${n(x + c)}L${pt(x, y + h - c)}V${n(y + c)}Z`;

/** Daire (path olarak). */
const circ = (cx: number, cy: number, r: number) =>
  `M${pt(cx - r, cy)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0Z`;

const polar = (cx: number, cy: number, r: number, a: number) => pt(cx + r * Math.cos(a), cy + r * Math.sin(a));

/** Trapez dişli çark. */
function cog(cx: number, cy: number, ro: number, ri: number, teeth: number, top = 0.15, base = 0.29) {
  const p = (2 * Math.PI) / teeth;
  const parts: string[] = [];
  for (let i = 0; i < teeth; i++) {
    const a = i * p - Math.PI / 2;
    parts.push(polar(cx, cy, ri, a - p * base), polar(cx, cy, ro, a - p * top), polar(cx, cy, ro, a + p * top), polar(cx, cy, ri, a + p * base));
  }
  return `M${parts.join("L")}Z`;
}

/** Yıldız (ucu yukarı). */
function star(cx: number, cy: number, ro: number, ri: number, points = 5) {
  const parts: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    parts.push(polar(cx, cy, i % 2 ? ri : ro, (i * Math.PI) / points - Math.PI / 2));
  }
  return `M${parts.join("L")}Z`;
}

/** Yatay çizilip 45° döndürülen anahtar (İngiliz anahtarı). */
function wrench() {
  const a = -Math.PI / 4;
  const r = (x: number, y: number) => {
    const dx = x - 12, dy = y - 12;
    return pt(12 + dx * Math.cos(a) - dy * Math.sin(a), 12 + dx * Math.sin(a) + dy * Math.cos(a));
  };
  const outline =
    `M${r(8.2, 10.9)}L${r(15, 10.9)}L${r(16.8, 8)}L${r(20.4, 8)}L${r(22.4, 10.8)}L${r(19.2, 10.8)}` +
    `L${r(19.2, 13.2)}L${r(22.4, 13.2)}L${r(20.4, 16)}L${r(16.8, 16)}L${r(15, 13.1)}L${r(8.2, 13.1)}` +
    `A3.3 3.3 0 1 1 ${r(8.2, 10.9)}Z`;
  const hole = `M${r(3.8, 12)}a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0 -2.4 0Z`;
  return { outline, hole };
}

const W = wrench();
const RING = circ(12, 12, 9);
const KEYHOLE = "M12 13.5a1.6 1.6 0 0 1 .85 2.95l.45 2.2h-2.6l.45-2.2A1.6 1.6 0 0 1 12 13.5Z";
const SPEAKER = "M3.5 9.3h3.6L12 5.2v13.6l-4.9-4.1H3.5Z";
const DOC = "M5 2.5h9.5L19 7v14.5H5Z";
const FOLD = "M14.5 2.5V7H19";
const GEAR: Glyph = [["s", cog(12, 12, 9.5, 7.3, 8, 0.16, 0.3)], ["sa", circ(12, 12, 3)]];
const TROPHY: Glyph = [
  ["sa", "M7 3.5h10V9l-2.6 3.5H9.6L7 9Z"],
  ["s", "M7 5.5H4.2v2.4L7 10.4M17 5.5h2.8v2.4L17 10.4M12 12.5V17"],
  ["s", "M8.5 21l1-4h5l1 4Z"],
];

export const ICON_GLYPHS: Record<IconName, Glyph> = {
  panel: [["sa", ch(13, 3, 8, 6, 1)], ["s", ch(3, 3, 8, 10, 1)], ["s", ch(13, 11, 8, 10, 1)], ["s", ch(3, 15, 8, 6, 1)]],
  factory: [
    ["a", "M5.5 16h2.5v2.5H5.5ZM10.75 16h2.5v2.5h-2.5ZM15.5 16h2.5v2.5h-2.5Z"],
    ["s", "M3 21V11l5 3V11l5 3V11l5 3V4h3v17Z"],
  ],
  production: [
    ["s", "M5.6 15.5h12.8a2.75 2.75 0 0 1 0 5.5H5.6a2.75 2.75 0 0 1 0-5.5Z"],
    ["a", `${circ(5.6, 18.25, 1)}${circ(12, 18.25, 1)}${circ(18.4, 18.25, 1)}`],
    ["s", cog(12, 8.2, 5.7, 4.2, 8, 0.14, 0.3)],
    ["sa", circ(12, 8.2, 1.8)],
  ],
  gear: GEAR,
  settings: GEAR,
  raw: [
    ["a", `${circ(7.8, 16.4, 1.5)}${circ(16.2, 16.4, 1.5)}${circ(12, 9.1, 1.5)}`],
    ["s", `${circ(7.8, 16.4, 4.1)}${circ(16.2, 16.4, 4.1)}${circ(12, 9.1, 4.1)}`],
  ],
  warehouse: [
    ["sa", "M7.5 12.5h9V21h-9Z"],
    ["s", "M7.5 15.3h9M7.5 18.1h9"],
    ["s", "M2.5 21h19M4 21V9.2L12 4l8 5.2V21"],
  ],
  crate: [
    ["a", "M3 7.5 12 3l9 4.5L12 12Z"],
    ["s", "M3 7.5 12 3l9 4.5v9L12 21l-9-4.5Z"],
    ["s", "M3 7.5 12 12l9-4.5M12 12v9M7.5 5.2l9 4.5"],
  ],
  truck: [
    ["a", "M14.8 10.3h2.3l1.8 2.3h-4.1Z"],
    ["s", "M5 17H3V6.5L4.5 5H13v12M9 17h6M13 8.5h4.6l3.4 4V17h-2"],
    ["s", `${circ(7, 17.5, 2)}${circ(17, 17.5, 2)}`],
  ],
  worker: [
    ["sa", "M6 11a6 6 0 0 1 12 0Z"],
    ["s", "M4.5 11h15M12 5v2.8M8.5 12.5a3.5 3.5 0 0 0 7 0M5 21c.8-2.8 3.4-4 7-4s6.2 1.2 7 4"],
  ],
  manager: [
    ["s", circ(12, 7.5, 3.8)],
    ["s", "M4.5 21c.9-3.5 3.7-5.3 7.5-5.3s6.6 1.8 7.5 5.3"],
    ["a", "M10.9 15.9h2.2l-.5 1.4 1 2.8L12 21.4l-1.6-1.3 1-2.8Z"],
  ],
  bank: [
    ["a", circ(12, 6.9, 1.1)],
    ["s", "M3 9h18L12 3.5Z"],
    ["s", "M6 11.8V18M10 11.8V18M14 11.8V18M18 11.8V18M3 20.5h18"],
  ],
  loan: [
    ["a", `${FOLD}Z`],
    ["s", DOC],
    ["s", `${FOLD}M15 10.5l-6 8`],
    ["f", `${circ(9.3, 11.3, 1.5)}${circ(14.7, 17.7, 1.5)}`],
  ],
  exchange: [
    ["s", "M3.5 3.5v17h17"],
    ["s", "M7 15.5l3.8-3.8 3 3L19.5 9M15.5 9h4v4"],
    ["a", `${circ(10.8, 11.7, 1.4)}${circ(13.8, 14.7, 1.4)}`],
  ],
  gold: [
    ["a", "M8.4 10.3h7.2l2 6.4H6.4Z"],
    ["s", "M2.5 19.5 6.6 7.8h10.8l4.1 11.7Z"],
    ["a", star(19.4, 4.2, 2.8, 0.8, 4)],
  ],
  money: [
    ["s", ch(2.5, 6, 19, 12, 2)],
    ["sa", circ(12, 12, 2.9)],
    ["f", `${circ(6.2, 12, 1)}${circ(17.8, 12, 1)}`],
  ],
  energy: [["sa", "M13.5 2.5 5 13.5h6l-1.5 8 9-11h-6Z"]],
  machine: [
    ["s", ch(3, 3, 18, 4, 1)],
    ["s", "M5.5 7v14M18.5 7v14M2.5 21h19M12 7v2.6M8.5 21v-3.4h7V21"],
    ["sa", ch(8, 9.6, 8, 3.4, 0.8)],
  ],
  technology: [
    ["a", ch(9.3, 9.3, 5.4, 5.4, 0.9)],
    ["s", ch(6, 6, 12, 12, 1.8)],
    ["s", "M9 3v3M12 3v3M15 3v3M9 18v3M12 18v3M15 18v3M3 9h3M3 12h3M3 15h3M18 9h3M18 12h3M18 15h3"],
  ],
  research: [
    ["a", "M7.3 14.5h9.4l2.8 4.8-1.2 1.7H5.7l-1.2-1.7Z"],
    ["s", "M9 3h6M10.5 3v6L4.5 19.3 5.7 21h12.6l1.2-1.7L13.5 9V3"],
  ],
  task: [
    ["sa", ch(8.5, 2.5, 7, 3.6, 0.8)],
    ["s", "M8.5 4.3H6.3L4.5 6.1v13.6l1.8 1.8h11.4l1.8-1.8V6.1l-1.8-1.8h-2.2"],
    ["s", "M7.8 10.6l1.4 1.4 2.6-2.8M14 11h2.6M7.8 16.1l1.4 1.4 2.6-2.8M14 16.5h2.6"],
  ],
  achievement: [
    ["s", "M7.5 2.8l3.7 6.9M16.5 2.8l-3.7 6.9"],
    ["s", circ(12, 15.2, 5.8)],
    ["a", star(12, 15.4, 3.2, 1.4)],
  ],
  trophy: TROPHY,
  store: [
    ["a", "M4.5 4h3.75L7.5 9.5H3ZM12 4h3.75l.75 5.5H12Z"],
    ["s", "M4.5 4h15L21 9.5H3Z"],
    ["s", "M4.5 9.5v11M19.5 9.5v11M3 20.5h18M7.5 20.5v-6h3.6v6"],
    ["s", ch(13.5, 13, 3.6, 3.4, 0.6)],
  ],
  bell: [
    ["s", "M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15Z"],
    ["s", "M10 21h4M12 3.2V5"],
    ["a", circ(18.6, 4.8, 2.4)],
  ],
  breakdown: [
    ["s", "M12 3.2 21.8 20.3H2.2Z"],
    ["s", "M12 9.5v4.8"],
    ["f", circ(12, 17.1, 1.15)],
  ],
  maintenance: [
    ["s", W.outline],
    ["a", W.hole],
  ],
  time: [
    ["s", RING],
    ["s", "M12 7v5l3.5 2.2"],
    ["a", circ(12, 12, 1.5)],
  ],
  boost: [
    ["s", "M2 5h4l7 7-7 7H2l7-7Z"],
    ["sa", "M10 5h4l7 7-7 7h-4l7-7Z"],
  ],
  market: [
    ["a", "M6.1 7h14.4l-2.2 8H7.7Z"],
    ["s", "M3 4h2.5l2.2 11h10.6L20.5 7H6.1"],
    ["s", `${circ(9.5, 19, 1.6)}${circ(16.5, 19, 1.6)}`],
  ],
  office: [
    ["a", "M14.8 11h2.4v2.4h-2.4ZM14.8 15.2h2.4v2.4h-2.4Z"],
    ["s", "M4 21V5l8-2v18M12 8h8v13M2.5 21h19"],
    ["s", "M7 8h2M7 12h2M7 16h2"],
  ],
  orders: [
    ["a", `${FOLD}Z`],
    ["s", DOC],
    ["s", `${FOLD}M8.5 11.5h7M8.5 15h7M8.5 18.5h4`],
  ],
  finance: [
    ["s", "M11 5a8 8 0 1 0 8 8h-8Z"],
    ["sa", "M13 3.2a8 8 0 0 1 8 8h-8Z"],
  ],
  lock: [
    ["s", ch(5, 10.5, 14, 10.5, 1.8)],
    ["s", "M8 10.5V7.5a4 4 0 0 1 8 0v3"],
    ["a", KEYHOLE],
  ],
  unlock: [
    ["s", ch(5, 10.5, 14, 10.5, 1.8)],
    ["s", "M8 10.5V7.5a4 4 0 0 1 7.46-2"],
    ["a", KEYHOLE],
  ],
  check: [["s", "M5 12.5l4.5 4.5L19 7.5"]],
  close: [["s", "M6.5 6.5l11 11M17.5 6.5l-11 11"]],
  chevronRight: [["s", "M9.5 5.5 16 12l-6.5 6.5"]],
  chevronLeft: [["s", "M14.5 5.5 8 12l6.5 6.5"]],
  plus: [["s", "M12 5v14M5 12h14"]],
  minus: [["s", "M5 12h14"]],
  info: [["s", RING], ["s", "M12 11v5.5"], ["f", circ(12, 7.7, 1.2)]],
  alert: [["s", RING], ["s", "M12 7v6"], ["f", circ(12, 16.4, 1.2)]],
  star: [["sa", star(12, 12.6, 9.6, 4.3)]],
  sound: [["sa", SPEAKER], ["s", "M15.5 9a4.2 4.2 0 0 1 0 6M18.2 6.2a8 8 0 0 1 0 11.6"]],
  soundOff: [["sa", SPEAKER], ["s", "M15.8 9.3l5.4 5.4M21.2 9.3l-5.4 5.4"]],
  vibration: [
    ["s", ch(7.5, 3, 9, 18, 1.6)],
    ["a", circ(12, 17.6, 1.1)],
    ["s", "M4.4 8.5v7M2 10.5v3M19.6 8.5v7M22 10.5v3"],
  ],
  motion: [
    ["sa", circ(16.5, 12, 4.5)],
    ["s", "M3 8.3h6.5M2 12h6M3 15.7h6.5"],
  ],
  shield: [
    ["a", "M12 5.4 7.2 7.1v4.7c0 3.1 1.9 5.8 4.8 7.1Z"],
    ["s", "M12 2.8l7.5 2.7v6.3c0 4.4-3 7.9-7.5 9.4-4.5-1.5-7.5-5-7.5-9.4V5.5Z"],
  ],
  crown: [
    ["sa", "M3.5 8.2 8 12.2l4-6.7 4 6.7 4.5-4L18.8 18H5.2Z"],
    ["s", "M5.2 21h13.6"],
  ],
  ad: [["s", ch(2.5, 4.5, 19, 15, 2)], ["sa", "M10 8.8v6.4l5.2-3.2Z"]],
  gift: [
    ["sa", "M12 8 7.6 3.6 5.3 5.9 7.3 8ZM12 8l4.4-4.4 2.3 2.3L16.7 8Z"],
    ["s", ch(3, 8, 18, 4, 1)],
    ["s", "M4.5 12v9h15v-9M12 8v13"],
  ],
  palette: [
    ["s", "M12 3a9 9 0 0 0 0 18c1.4 0 2-1 1.6-2.2-.5-1.4.4-2.8 1.9-2.8H18a3 3 0 0 0 3-3C21 7 17 3 12 3Z"],
    ["a", `${circ(7.5, 11.5, 1.5)}${circ(9.8, 7.3, 1.5)}${circ(14.6, 7.3, 1.5)}`],
  ],
  sector: [
    ["s", "M12 21.5c-4-3.8-6.5-7.6-6.5-11a6.5 6.5 0 0 1 13 0c0 3.4-2.5 7.2-6.5 11Z"],
    ["sa", circ(12, 10.3, 2.5)],
  ],
  level: [
    ["a", "M7.8 9.8 12 6.3l4.2 3.5v2.8L12 9.1l-4.2 3.5Z"],
    ["s", "M5 3h14v12.5L12 21l-7-5.5Z"],
    ["s", "M8 15.5 12 12.2l4 3.3"],
  ],
  arrowUp: [["s", "M12 19.5V5M6 11l6-6 6 6"]],
  arrowDown: [["s", "M12 4.5V19M6 13l6 6 6-6"]],
  done: [["s", RING], ["s", "m7.8 12.3 2.8 2.8 5.6-6"]],
  next: [["s", RING], ["sa", "M10 8.3v7.4l5.6-3.7Z"]],
  todo: [["s", circ(12, 12, 8.5)]],
};

export type IconProps = {
  name: IconName;
  color: string;
  size?: number;
  accent?: string;
  opacity?: number;
  strokeWidth?: number;
};

export function Icon({ name, color, size = 22, accent, opacity = 1, strokeWidth = 1.9 }: IconProps): React.JSX.Element {
  const tint = accent ?? color;
  const tintOpacity = accent ? 0.9 : 0.35;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" opacity={opacity}>
      {ICON_GLYPHS[name].map(([m, d], i) => (
        <Path
          key={i}
          d={d}
          fill={m === "s" ? "none" : m === "f" ? color : tint}
          fillOpacity={m === "a" || m === "sa" ? tintOpacity : 1}
          stroke={m === "s" || m === "sa" ? color : "none"}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </Svg>
  );
}

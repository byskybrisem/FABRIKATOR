// FABRİKATÖR tasarım tokenları: bütün renk, yazı, boşluk, köşe ve hareket değerleri
// buradan okunur. Ekranlarda sabit renk kodu yazılmaz. Saf veri; Node testleri okur.

/** Ham palet. Ekranlar doğrudan değil, anlam katmanı (`color`) üzerinden kullanır. */
export const palette = {
  navy950: "#070B12",
  navy900: "#0B111C",
  navy850: "#0E1624",
  navy800: "#121C2D",
  navy700: "#18253A",
  graphite700: "#1E2A3C",
  graphite600: "#27364C",
  steel500: "#3A4B63",
  steel400: "#5B6D86",
  steel300: "#8A9AB0",
  steel200: "#B7C3D3",
  steel100: "#E8EDF4",
  amber500: "#F2A23A",
  amber400: "#F7B65C",
  amber700: "#B86E12",
  orange500: "#E8742A",
  gold400: "#F4CE5B",
  gold600: "#C99A22",
  green400: "#4FD08A",
  green700: "#1F7A4D",
  red400: "#FF7468",
  red700: "#A8352D",
  blue400: "#5AA9FF",
  blue700: "#245C9E",
  white: "#FFFFFF",
  black: "#000000",
} as const;

/** Anlam katmanı: ekranların kullandığı renkler. */
export const color = {
  bg: palette.navy900,
  bgDeep: palette.navy950,
  surface: palette.navy800,
  surfaceHi: palette.navy700,
  surfaceSteel: palette.graphite700,
  inset: palette.navy850,
  line: palette.graphite600,
  lineHi: palette.steel500,
  text: palette.steel100,
  textDim: palette.steel200,
  muted: palette.steel300,
  faint: palette.steel400,
  accent: palette.amber500,
  accentHi: palette.amber400,
  accentDeep: palette.amber700,
  onAccent: "#1B1206",
  orange: palette.orange500,
  gold: palette.gold400,
  goldDeep: palette.gold600,
  good: palette.green400,
  goodDeep: palette.green700,
  bad: palette.red400,
  badDeep: palette.red700,
  tech: palette.blue400,
  techDeep: palette.blue700,
  scrim: "rgba(4,7,12,0.72)",
} as const;
export type ColorToken = keyof typeof color;

/** Tonlar: rozet, ilerleme, bildirim ve buton vurguları aynı sözlüğü paylaşır. */
export type Tone = "neutral" | "accent" | "good" | "bad" | "tech" | "gold";
export const tone: Record<Tone, { fg: string; bg: string; line: string }> = {
  neutral: { fg: color.textDim, bg: "rgba(138,154,176,0.12)", line: "rgba(138,154,176,0.35)" },
  accent: { fg: color.accentHi, bg: "rgba(242,162,58,0.14)", line: "rgba(242,162,58,0.55)" },
  good: { fg: color.good, bg: "rgba(79,208,138,0.13)", line: "rgba(79,208,138,0.5)" },
  bad: { fg: color.bad, bg: "rgba(255,116,104,0.13)", line: "rgba(255,116,104,0.5)" },
  tech: { fg: color.tech, bg: "rgba(90,169,255,0.13)", line: "rgba(90,169,255,0.5)" },
  gold: { fg: color.gold, bg: "rgba(244,206,91,0.14)", line: "rgba(244,206,91,0.55)" },
};

/** Ticari kullanıma uygun SIL OFL 1.1 fontları (assets/fonts/OFL.txt). */
export const font = {
  display: "BarlowCondensed-ExtraBold",
  title: "BarlowCondensed-Bold",
  label: "BarlowCondensed-SemiBold",
  body: "Barlow-Regular",
  medium: "Barlow-Medium",
  semibold: "Barlow-SemiBold",
  bold: "Barlow-Bold",
} as const;

/** Yazı ölçeği (pt). Satır yüksekliği okunabilirlik için en az 1,3 kat. */
export const type = {
  hero: { fontFamily: font.display, fontSize: 40, lineHeight: 44, letterSpacing: 0.5 },
  h1: { fontFamily: font.display, fontSize: 30, lineHeight: 34, letterSpacing: 0.4 },
  h2: { fontFamily: font.title, fontSize: 22, lineHeight: 26, letterSpacing: 0.3 },
  h3: { fontFamily: font.title, fontSize: 18, lineHeight: 22, letterSpacing: 0.3 },
  overline: { fontFamily: font.label, fontSize: 12, lineHeight: 16, letterSpacing: 1.6 },
  body: { fontFamily: font.body, fontSize: 15, lineHeight: 21 },
  bodyStrong: { fontFamily: font.semibold, fontSize: 15, lineHeight: 21 },
  label: { fontFamily: font.label, fontSize: 15, lineHeight: 18, letterSpacing: 0.4 },
  small: { fontFamily: font.medium, fontSize: 13, lineHeight: 18 },
  micro: { fontFamily: font.semibold, fontSize: 11, lineHeight: 14, letterSpacing: 0.6 },
  number: { fontFamily: font.title, fontSize: 24, lineHeight: 28, letterSpacing: 0.2 },
  numberLg: { fontFamily: font.display, fontSize: 34, lineHeight: 38, letterSpacing: 0.2 },
  button: { fontFamily: font.title, fontSize: 17, lineHeight: 20, letterSpacing: 0.6 },
} as const;

export const space = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, xxxl: 40 } as const;

/** Köşeler bilerek küçük: endüstriyel, pahlı panel hissi (genel SaaS yuvarlaklığı yok). */
export const radius = { xs: 3, sm: 6, md: 10, lg: 14, pill: 999 } as const;

/** En küçük dokunma alanı (Apple HIG 44 pt). */
export const touch = { min: 44, primary: 54 } as const;

export const motion = {
  fast: 120,
  base: 220,
  slow: 380,
  toast: 2800,
  toastCritical: 5200,
  press: 0.96,
} as const;

/** Göreli parlaklık (WCAG 2.1). */
export function luminance(hex: string) {
  const n = parseInt(hex.replace("#", ""), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
/** WCAG kontrast oranı (1–21). */
export function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** "rgba(r,g,b,a)" veya "#rrggbb" → hex + opaklık. react-native-svg (iOS) `stopColor`
 *  içindeki rgba alfasını uygulamaz; opaklık ayrı `stopOpacity` olarak verilmelidir. */
export function splitColor(c: string): { hex: string; opacity: number } {
  const m = c.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/);
  if (!m) return { hex: c, opacity: 1 };
  const hex = "#" + [m[1], m[2], m[3]].map((v) => Number(v).toString(16).padStart(2, "0")).join("");
  return { hex, opacity: m[4] === undefined ? 1 : Number(m[4]) };
}

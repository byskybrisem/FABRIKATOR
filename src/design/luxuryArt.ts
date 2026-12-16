// Lüks mağaza görselleri: araba, saat ve evlerin özgün vektör çizimleri (SVG metni).
// Saf veri: React ve yerel modül bağımlılığı yok; uygulama `SvgXml` ile çizer, Node betikleri
// (scripts/luxury/preview.mjs) aynı metni tarayıcıda önizler. Gerçek marka, logo veya model yoktur.
// Tuval 240×160; zemin y≈128. Renkler sanat paletidir (ekran tokenları değil).

export type LuxArtId =
  | "car1" | "car2" | "car3" | "car4" | "car5"
  | "watch1" | "watch2" | "watch3" | "watch4" | "watch5"
  | "house1" | "house2" | "house3" | "house4" | "house5";

const W = 240, H = 160;

// ── Yardımcılar ───────────────────────────────────────────────────────────────
const lin = (id: string, stops: [number, string, number?][], x2 = 0, y2 = 1) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops
    .map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`)
    .join("")}</linearGradient>`;
const rad = (id: string, stops: [number, string, number?][], cx = 0.5, cy = 0.5, r = 0.5) =>
  `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops
    .map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`)
    .join("")}</radialGradient>`;
const f = (n: number) => Math.round(n * 100) / 100;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const polar = (cx: number, cy: number, r: number, deg: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [f(cx + r * Math.cos(a)), f(cy + r * Math.sin(a))] as const;
};
const shadow = (p: string, cx: number, w: number, y = 131) =>
  `<ellipse cx="${cx}" cy="${y}" rx="${w}" ry="5.5" fill="url(#${p}sh)"/>`;
const shadowDef = (p: string) => rad(p + "sh", [[0, "#000", 0.55], [1, "#000", 0]]);

// ── Arabalar ──────────────────────────────────────────────────────────────────
type Car = {
  body: string;
  glass: string;
  pillars?: string;
  paint: [string, string, string];
  wheels: [number, number];
  r: number;
  rim: "steel" | "alloy" | "chrome" | "sport" | "turbine";
  trim?: string;
  lamps: { head: [number, number, number, number]; tail: [number, number, number, number] };
  extra?: string;
  glassTint?: [string, string];
  caliper?: string;
};

function wheel(p: string, cx: number, cy: number, r: number, rim: Car["rim"], caliper?: string) {
  const ri = r * 0.64;
  let spokes = "";
  if (rim === "steel") {
    spokes = range(6)
      .map((i) => {
        const [x, y] = polar(cx, cy, ri * 0.62, i * 60);
        return `<circle cx="${x}" cy="${y}" r="${f(r * 0.07)}" fill="#3b4250"/>`;
      })
      .join("");
  } else if (rim === "turbine") {
    spokes =
      range(10)
        .map((i) => {
          const [x1, y1] = polar(cx, cy, ri * 0.25, i * 36);
          const [x2, y2] = polar(cx, cy, ri * 0.95, i * 36 + 24);
          return `<path d="M${x1},${y1} L${x2},${y2}" stroke="#cfd8e6" stroke-width="${f(r * 0.08)}" stroke-linecap="round"/>`;
        })
        .join("") + `<circle cx="${cx}" cy="${cy}" r="${f(ri * 1.02)}" fill="none" stroke="#5fd4ff" stroke-width="1.2" opacity="0.9"/>`;
  } else {
    const n = rim === "chrome" ? 10 : rim === "sport" ? 5 : 7;
    const wdt = rim === "sport" ? r * 0.16 : rim === "chrome" ? r * 0.07 : r * 0.11;
    const col = rim === "sport" ? "#1b1e24" : "#e2e8f0";
    spokes = range(n)
      .map((i) => {
        const [x1, y1] = polar(cx, cy, ri * 0.28, (i * 360) / n);
        const [x2, y2] = polar(cx, cy, ri * 0.96, (i * 360) / n);
        return `<path d="M${x1},${y1} L${x2},${y2}" stroke="${col}" stroke-width="${f(wdt)}" stroke-linecap="round"/>`;
      })
      .join("");
  }
  const rimFill = rim === "sport" ? `url(#${p}rimd)` : `url(#${p}rim)`;
  const cal = caliper
    ? `<path d="M${f(cx + ri * 0.35)},${f(cy - ri * 0.75)} A${f(ri * 0.85)},${f(ri * 0.85)} 0 0 1 ${f(cx + ri * 0.82)},${f(cy + ri * 0.1)}" stroke="${caliper}" stroke-width="${f(r * 0.17)}" fill="none" stroke-linecap="round"/>`
    : "";
  return (
    `<circle cx="${cx}" cy="${cy}" r="${f(r + 2.6)}" fill="#07090d"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${p}tire)"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${f(ri)}" fill="${rimFill}"/>` +
    cal +
    spokes +
    `<circle cx="${cx}" cy="${cy}" r="${f(r * 0.16)}" fill="#9aa6b8" stroke="#2a313c" stroke-width="0.8"/>`
  );
}

function car(p: string, c: Car) {
  const [hi, mid, lo] = c.paint;
  const [g1, g2] = c.glassTint ?? ["#9fc4e8", "#1c2a3e"];
  const defs =
    shadowDef(p) +
    lin(p + "paint", [[0, hi], [0.45, mid], [1, lo]]) +
    lin(p + "glass", [[0, g1, 0.95], [1, g2, 0.98]], 0.4, 1) +
    rad(p + "tire", [[0.7, "#22262d"], [1, "#0b0d11"]]) +
    lin(p + "rim", [[0, "#f4f7fb"], [0.5, "#a9b3c2"], [1, "#5a6474"]], 1, 1) +
    lin(p + "rimd", [[0, "#4a505b"], [1, "#16191e"]], 1, 1) +
    lin(p + "shine", [[0, "#fff", 0.55], [1, "#fff", 0]]);
  const [hx, hy, hw, hh] = c.lamps.head, [tx, ty, tw, th] = c.lamps.tail;
  return {
    defs,
    body:
      shadow(p, (c.wheels[0] + c.wheels[1]) / 2, (c.wheels[1] - c.wheels[0]) / 2 + c.r + 16) +
      `<path d="${c.body}" fill="url(#${p}paint)" stroke="#05070a" stroke-opacity="0.55" stroke-width="1"/>` +
      `<path d="${c.glass}" fill="url(#${p}glass)"/>` +
      (c.pillars ?? "") +
      `<path d="${c.glass}" fill="url(#${p}shine)" opacity="0.35"/>` +
      (c.trim ?? "") +
      `<rect x="${hx}" y="${hy}" width="${hw}" height="${hh}" rx="${f(hh / 2)}" fill="#fff7d6"/>` +
      `<rect x="${hx}" y="${hy}" width="${hw}" height="${hh}" rx="${f(hh / 2)}" fill="none" stroke="#ffe48a" stroke-opacity="0.6" stroke-width="2.4"/>` +
      `<rect x="${tx}" y="${ty}" width="${tw}" height="${th}" rx="${f(th / 2)}" fill="#ff3b30"/>` +
      (c.extra ?? "") +
      wheel(p, c.wheels[0], 120, c.r, c.rim, c.caliper) +
      wheel(p, c.wheels[1], 120, c.r, c.rim, c.caliper),
  };
}

const CARS: Record<"car1" | "car2" | "car3" | "car4" | "car5", (p: string) => { defs: string; body: string }> = {
  // Doruk 1.4: mütevazı ikinci el hatchback.
  car1: (p) =>
    car(p, {
      body: "M40,120 L38,104 Q38,94 48,91 L84,86 L102,64 Q105,60 112,60 L158,60 Q166,60 170,66 L184,86 L198,90 Q206,92 206,100 L206,114 Q206,121 199,121 L46,121 Q40,121 40,120 Z",
      glass: "M92,85 L107,67 Q109,65 113,65 L156,65 Q161,65 164,69 L176,85 Z",
      pillars: `<path d="M131,65 L131,85" stroke="#2b3a3a" stroke-width="5"/><path d="M98,85 L109,69" stroke="#2b3a3a" stroke-width="3"/>`,
      paint: ["#8fd3c4", "#3e9c8c", "#1f5a52"],
      wheels: [74, 176],
      r: 15,
      rim: "steel",
      trim: `<path d="M44,100 L204,100" stroke="#ffffff" stroke-opacity="0.18" stroke-width="2"/><path d="M131,88 L131,118" stroke="#123a35" stroke-width="1.2" opacity="0.6"/><rect x="140" y="94" width="10" height="2.6" rx="1.3" fill="#d8e2e2"/><rect x="104" y="94" width="10" height="2.6" rx="1.3" fill="#d8e2e2"/><path d="M40,114 L206,114" stroke="#0e1f1c" stroke-width="5" opacity="0.55"/>`,
      lamps: { head: [196, 93, 9, 5], tail: [40, 92, 5, 9] },
      extra: `<path d="M172,84 L180,80 L182,86 Z" fill="#1f5a52"/>`,
    }),
  // Varna GT: uzun kaputlu, fastback kupa.
  car2: (p) =>
    car(p, {
      body: "M28,113 Q28,100 40,97 L70,92 Q94,68 122,64 Q146,62 162,72 L178,87 Q206,89 216,97 Q221,101 221,109 L221,115 Q221,121 214,121 L34,121 Q28,121 28,113 Z",
      glass: "M80,90 Q100,72 122,69 Q142,68 153,77 L165,89 Z",
      pillars: `<path d="M126,69 L130,89" stroke="#3a0b0b" stroke-width="3.6"/>`,
      paint: ["#ff7a6b", "#d11f26", "#5e0a0e"],
      wheels: [66, 184],
      r: 17,
      rim: "alloy",
      trim: `<path d="M36,101 Q120,95 218,100" stroke="#fff" stroke-opacity="0.35" stroke-width="1.6" fill="none"/><path d="M118,92 L118,118" stroke="#3a0b0b" stroke-width="1.1" opacity="0.6"/><rect x="106" y="98" width="9" height="2.4" rx="1.2" fill="#f2d0d0"/><path d="M92,108 L104,104 L104,112 Z" fill="#3a0b0b" opacity="0.6"/>`,
      lamps: { head: [205, 97, 13, 4.5], tail: [29, 99, 8, 5] },
      extra: `<path d="M163,86 L172,82 L174,89 Z" fill="#5e0a0e"/>`,
      caliper: "#f2c230",
    }),
  // Saravin S9: uzun, krom çizgili lüks sedan.
  car3: (p) =>
    car(p, {
      body: "M20,114 Q20,99 32,96 L58,94 L78,72 Q82,67 92,67 L150,67 Q159,67 165,73 L185,92 L212,95 Q224,97 224,108 L224,115 Q224,121 217,121 L26,121 Q20,121 20,114 Z",
      glass: "M84,91 L94,74 Q96,72 100,72 L148,72 Q154,72 158,77 L171,91 Z",
      pillars: `<path d="M124,72 L124,91" stroke="#0a0c10" stroke-width="5"/><path d="M84,91 L94,74 Q96,72 100,72 L148,72 Q154,72 158,77 L171,91 Z" fill="none" stroke="#dfe6ee" stroke-width="1.6"/>`,
      paint: ["#5d6675", "#1b1f27", "#07080b"],
      wheels: [60, 188],
      r: 17,
      rim: "chrome",
      trim: `<path d="M24,104 L222,104" stroke="#e8eef6" stroke-width="1.6" opacity="0.85"/><path d="M124,93 L124,119" stroke="#000" stroke-width="1.2" opacity="0.7"/><rect x="134" y="97" width="11" height="2.4" rx="1.2" fill="#e8eef6"/><rect x="98" y="97" width="11" height="2.4" rx="1.2" fill="#e8eef6"/><rect x="214" y="100" width="9" height="10" rx="2" fill="#c9d2de"/>`,
      lamps: { head: [205, 97, 14, 4], tail: [20, 99, 9, 4] },
      extra: `<path d="M171,90 L179,86 L181,92 Z" fill="#07080b"/>`,
    }),
  // Falcetti Strada V12: alçak, kama burunlu süper spor.
  car4: (p) =>
    car(p, {
      body: "M18,112 Q18,100 28,96 L54,90 Q82,73 106,70 L140,68 Q163,70 179,84 L222,97 Q229,100 229,108 L229,114 Q229,121 222,121 L24,121 Q18,121 18,112 Z",
      glass: "M96,86 Q108,74 122,73 L141,73 Q157,75 168,87 Z",
      pillars: `<path d="M138,73 L144,87" stroke="#1a1405" stroke-width="3"/>`,
      paint: ["#ffe27a", "#f5b400", "#7a4a00"],
      wheels: [58, 192],
      r: 19,
      rim: "sport",
      trim: `<path d="M66,104 L104,96 L120,98 L96,111 Z" fill="#14110a" opacity="0.85"/><path d="M20,96 L44,93" stroke="#14110a" stroke-width="4" stroke-linecap="round"/><path d="M22,88 L44,88" stroke="#14110a" stroke-width="2.6"/><path d="M30,88 L30,96" stroke="#14110a" stroke-width="2"/><path d="M24,116 L226,116" stroke="#14110a" stroke-width="5" opacity="0.7"/><path d="M150,92 Q190,94 226,104" stroke="#fff" stroke-opacity="0.35" stroke-width="1.4" fill="none"/>`,
      lamps: { head: [212, 99, 14, 3.4], tail: [18, 100, 10, 3.4] },
      caliper: "#e0262b",
    }),
  // Veloce Zero: damla kanopili, ışık şeritli hiper otomobil.
  car5: (p) =>
    car(p, {
      body: "M14,114 Q14,103 26,99 L58,93 Q86,75 116,71 Q150,69 173,81 L227,99 Q233,102 233,110 L233,116 Q233,121 226,121 L20,121 Q14,121 14,114 Z",
      glass: "M82,90 Q98,75 120,74 Q148,73 167,88 Z",
      glassTint: ["#4b6a96", "#0a1020"],
      paint: ["#ffffff", "#d7dde6", "#7c8797"],
      wheels: [56, 194],
      r: 19,
      rim: "turbine",
      trim: `<path d="M20,117 L228,117" stroke="#11161f" stroke-width="7" opacity="0.92"/><path d="M28,105 Q120,101 222,106" stroke="#5fd4ff" stroke-width="2.2" fill="none"/><path d="M28,105 Q120,101 222,106" stroke="#5fd4ff" stroke-width="6" fill="none" opacity="0.22"/><path d="M40,92 L18,80 L24,94 Z" fill="#11161f"/><path d="M96,96 L128,94 L120,104 Z" fill="#11161f" opacity="0.85"/>`,
      lamps: { head: [216, 101, 15, 2.6], tail: [15, 101, 12, 2.6] },
    }),
};

// ── Saatler ───────────────────────────────────────────────────────────────────
type Watch = {
  metal: [string, string, string];
  dial: [string, string];
  strap: "leather" | "bracelet" | "croco" | "rubber";
  strapColor: [string, string];
  index: string;
  hands: string;
  second: string;
  bezel?: "diver" | "tachy" | "diamond";
  bezelColor?: string;
  subdials?: boolean;
  tourbillon?: boolean;
  moon?: boolean;
  guilloche?: boolean;
  lume?: boolean;
  diamondIndex?: boolean;
};

function watch(p: string, w: Watch) {
  const cx = 120, cy = 80, R = 40, dr = w.bezel ? 30 : 34;
  const [m1, m2, m3] = w.metal;
  const defs =
    shadowDef(p) +
    lin(p + "metal", [[0, m1], [0.5, m2], [1, m3]], 1, 1) +
    rad(p + "dial", [[0, w.dial[0]], [1, w.dial[1]]], 0.4, 0.35, 0.75) +
    lin(p + "strap", [[0, w.strapColor[0]], [1, w.strapColor[1]]], 1, 0) +
    lin(p + "glass", [[0, "#fff", 0.5], [0.45, "#fff", 0.05], [1, "#fff", 0]], 1, 1);
  // Kayış / bilezik (üst ve alt).
  const sw = 40, sx = cx - sw / 2;
  let strap = "";
  if (w.strap === "bracelet") {
    const links = (y0: number, y1: number) =>
      range(Math.ceil((y1 - y0) / 9))
        .map((i) => {
          const y = y0 + i * 9;
          return `<rect x="${sx}" y="${y}" width="${sw}" height="8" rx="2" fill="url(#${p}metal)"/><rect x="${cx - 7}" y="${y}" width="14" height="8" rx="1.5" fill="${m1}" opacity="0.55"/>`;
        })
        .join("");
    strap = links(-6, 44) + links(116, 166);
  } else {
    const tex =
      w.strap === "croco"
        ? range(8)
            .map((i) => `<path d="M${sx + 4},${6 + i * 5} L${sx + sw - 4},${6 + i * 5}" stroke="#000" stroke-opacity="0.25" stroke-width="0.8"/><path d="M${sx + 4},${120 + i * 5} L${sx + sw - 4},${120 + i * 5}" stroke="#000" stroke-opacity="0.25" stroke-width="0.8"/>`)
            .join("")
        : w.strap === "rubber"
          ? range(5).map((i) => `<rect x="${cx - 12}" y="${8 + i * 7}" width="24" height="3" rx="1.5" fill="#000" opacity="0.3"/><rect x="${cx - 12}" y="${122 + i * 7}" width="24" height="3" rx="1.5" fill="#000" opacity="0.3"/>`).join("")
          : `<path d="M${sx + 4},0 L${sx + 4},44 M${sx + sw - 4},0 L${sx + sw - 4},44 M${sx + 4},116 L${sx + 4},160 M${sx + sw - 4},116 L${sx + sw - 4},160" stroke="${w.strapColor[0]}" stroke-width="0.9" stroke-dasharray="2 2" opacity="0.8"/>`;
    strap =
      `<path d="M${sx},-4 L${sx + sw},-4 L${sx + sw - 2},46 L${sx + 2},46 Z" fill="url(#${p}strap)"/>` +
      `<path d="M${sx + 2},114 L${sx + sw - 2},114 L${sx + sw},164 L${sx},164 Z" fill="url(#${p}strap)"/>` +
      tex;
  }
  const lugs = [
    [cx - 24, cy - 44], [cx + 16, cy - 44], [cx - 24, cy + 32], [cx + 16, cy + 32],
  ]
    .map(([x, y]) => `<rect x="${x}" y="${y}" width="8" height="12" rx="3" fill="url(#${p}metal)"/>`)
    .join("");
  const crown = `<rect x="${cx + R - 1}" y="${cy - 6}" width="8" height="12" rx="2.5" fill="url(#${p}metal)"/>` +
    range(4).map((i) => `<path d="M${cx + R + 1 + i * 1.8},${cy - 5} L${cx + R + 1 + i * 1.8},${cy + 5}" stroke="${w.metal[2]}" stroke-width="0.6"/>`).join("");
  // Bezel.
  let bezel = "";
  if (w.bezel === "diver") {
    bezel =
      `<circle cx="${cx}" cy="${cy}" r="${R - 3}" fill="${w.bezelColor ?? "#0f2a1f"}"/>` +
      range(60)
        .map((i) => {
          const long = i % 5 === 0;
          const [x1, y1] = polar(cx, cy, R - 4, i * 6);
          const [x2, y2] = polar(cx, cy, R - (long ? 9 : 6.5), i * 6);
          return i === 0 ? "" : `<path d="M${x1},${y1} L${x2},${y2}" stroke="#e8f0e8" stroke-width="${long ? 1.4 : 0.6}"/>`;
        })
        .join("") +
      `<path d="M${cx - 3.5},${cy - R + 4} L${cx + 3.5},${cy - R + 4} L${cx},${cy - R + 10} Z" fill="#fff7c2"/>`;
  } else if (w.bezel === "tachy") {
    bezel =
      `<circle cx="${cx}" cy="${cy}" r="${R - 3}" fill="${w.bezelColor ?? "#101318"}"/>` +
      range(24)
        .map((i) => {
          const [x1, y1] = polar(cx, cy, R - 4.5, i * 15);
          const [x2, y2] = polar(cx, cy, R - 7.5, i * 15);
          return `<path d="M${x1},${y1} L${x2},${y2}" stroke="#d9dee6" stroke-width="0.9"/>`;
        })
        .join("");
  } else if (w.bezel === "diamond") {
    bezel =
      `<circle cx="${cx}" cy="${cy}" r="${R - 3}" fill="#c9ced8"/>` +
      range(36)
        .map((i) => {
          const [x, y] = polar(cx, cy, R - 6.5, i * 10);
          return `<circle cx="${x}" cy="${y}" r="3" fill="url(#${p}gem)"/><circle cx="${x - 0.8}" cy="${y - 0.8}" r="0.9" fill="#fff"/>`;
        })
        .join("");
  }
  // Kadran.
  let dial = `<circle cx="${cx}" cy="${cy}" r="${dr}" fill="url(#${p}dial)"/>`;
  if (w.guilloche)
    dial += range(9)
      .map((i) => `<circle cx="${cx}" cy="${cy}" r="${4 + i * 3.4}" fill="none" stroke="#b79b6a" stroke-opacity="0.35" stroke-width="0.6"/>`)
      .join("");
  const idx = range(12)
    .map((i) => {
      if (w.tourbillon && (i === 5 || i === 6 || i === 7)) return "";
      if (w.moon && (i === 11 || i === 0 || i === 1) && !(i === 0)) return "";
      const major = i % 3 === 0;
      if (w.diamondIndex) {
        const [x, y] = polar(cx, cy, dr - 5, i * 30);
        return `<circle cx="${x}" cy="${y}" r="${major ? 2.4 : 1.6}" fill="url(#${p}gem)"/>`;
      }
      if (w.lume) {
        const [x, y] = polar(cx, cy, dr - 5.5, i * 30);
        return major
          ? `<rect x="${f(x - 2.4)}" y="${f(y - 2.4)}" width="4.8" height="4.8" fill="#eaffd8" stroke="${w.index}" stroke-width="0.8" transform="rotate(${i * 30} ${x} ${y})"/>`
          : `<circle cx="${x}" cy="${y}" r="2.2" fill="#eaffd8" stroke="${w.index}" stroke-width="0.8"/>`;
      }
      const [x1, y1] = polar(cx, cy, dr - 2.5, i * 30);
      const [x2, y2] = polar(cx, cy, dr - (major ? 10 : 7), i * 30);
      return `<path d="M${x1},${y1} L${x2},${y2}" stroke="${w.index}" stroke-width="${major ? 2.6 : 1.4}" stroke-linecap="round"/>`;
    })
    .join("");
  dial += idx;
  if (w.subdials)
    dial += [[cx - 12, cy], [cx + 12, cy], [cx, cy + 13]]
      .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="#0b1530" stroke="#c8d2e4" stroke-width="0.8"/><path d="M${x},${y} L${x},${y - 5}" stroke="#fff" stroke-width="0.9"/>`)
      .join("");
  if (w.tourbillon) {
    const ty = cy + 15;
    dial +=
      `<circle cx="${cx}" cy="${ty}" r="11" fill="#0c0d10" stroke="url(#${p}metal)" stroke-width="2"/>` +
      `<circle cx="${cx}" cy="${ty}" r="7.5" fill="none" stroke="#d9b36c" stroke-width="1.2"/>` +
      range(3).map((i) => {
        const [x, y] = polar(cx, ty, 7.5, i * 120 + 20);
        return `<path d="M${cx},${ty} L${x},${y}" stroke="#d9b36c" stroke-width="1.2"/>`;
      }).join("") +
      `<circle cx="${cx}" cy="${ty}" r="3.4" fill="none" stroke="#6fb2ff" stroke-width="1"/>` +
      range(10).map((i) => { const [x, y] = polar(cx + 5, ty - 4, 3, i * 36); return `<circle cx="${x}" cy="${y}" r="0.6" fill="#d9b36c"/>`; }).join("");
  }
  if (w.moon) {
    const my = cy - 13;
    dial +=
      `<path d="M${cx - 11},${my + 5} A11,11 0 0 1 ${cx + 11},${my + 5} Z" fill="#14234f" stroke="#d7dce6" stroke-width="0.8"/>` +
      `<circle cx="${cx + 2}" cy="${my - 1}" r="4.2" fill="#f3e3a0"/>` +
      range(5).map((i) => `<circle cx="${cx - 8 + i * 4}" cy="${my + 2 - (i % 2) * 3}" r="0.5" fill="#fff"/>`).join("");
  }
  // Akrep, yelkovan, saniye (10:09:30 vitrin saati).
  const hand = (deg: number, len: number, wdt: number, col: string, tail = 0) => {
    const [x, y] = polar(cx, cy, len, deg);
    const [bx, by] = polar(cx, cy, tail, deg + 180);
    return `<path d="M${bx},${by} L${x},${y}" stroke="${col}" stroke-width="${wdt}" stroke-linecap="round"/>`;
  };
  const hands =
    hand(304, dr * 0.52, 3.6, w.hands) +
    hand(54, dr * 0.78, 2.6, w.hands) +
    (w.lume ? hand(304, dr * 0.42, 1.4, "#eaffd8") + hand(54, dr * 0.68, 1.1, "#eaffd8") : "") +
    hand(180, dr * 0.86, 0.9, w.second, 7) +
    `<circle cx="${cx}" cy="${cy}" r="2.6" fill="${w.second}"/><circle cx="${cx}" cy="${cy}" r="1" fill="#111"/>`;
  return {
    defs: defs + lin(p + "gem", [[0, "#ffffff"], [0.5, "#cfe8ff"], [1, "#8fa8c8"]], 1, 1),
    body:
      shadow(p, cx, 52, 138) +
      strap +
      lugs +
      crown +
      `<circle cx="${cx}" cy="${cy}" r="${R}" fill="url(#${p}metal)"/>` +
      `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#000" stroke-opacity="0.35" stroke-width="1"/>` +
      bezel +
      `<circle cx="${cx}" cy="${cy}" r="${dr + 1.6}" fill="none" stroke="${w.metal[2]}" stroke-width="1.4"/>` +
      dial +
      hands +
      `<path d="M${cx - dr * 0.8},${cy - dr * 0.35} A${dr},${dr} 0 0 1 ${cx + dr * 0.45},${cy - dr * 0.85} L${cx - dr * 0.1},${cy - dr * 0.2} Z" fill="url(#${p}glass)" opacity="0.5"/>`,
  };
}

const WATCHES: Record<"watch1" | "watch2" | "watch3" | "watch4" | "watch5", (p: string) => { defs: string; body: string }> = {
  watch1: (p) =>
    watch(p, { metal: ["#f3f6fa", "#a7b1bf", "#5d6878"], dial: ["#ffffff", "#d9dee6"], strap: "leather", strapColor: ["#8a5330", "#4f2c16"], index: "#1b2230", hands: "#1b2230", second: "#d8262b" }),
  watch2: (p) =>
    watch(p, { metal: ["#eef2f7", "#9aa5b4", "#4d5868"], dial: ["#2a4a8c", "#0d1a3b"], strap: "bracelet", strapColor: ["#ccc", "#888"], index: "#e9eef7", hands: "#f1f4fa", second: "#ff8a1f", bezel: "tachy", subdials: true }),
  watch3: (p) =>
    watch(p, { metal: ["#fff0b0", "#e0a92a", "#8a5a08"], dial: ["#1f7a4f", "#0a3322"], strap: "bracelet", strapColor: ["#ccc", "#888"], index: "#c99a22", hands: "#f6d77a", second: "#f6d77a", bezel: "diver", bezelColor: "#0d3a26", lume: true }),
  watch4: (p) =>
    watch(p, { metal: ["#ffe1cf", "#d8987a", "#8c5038"], dial: ["#fbf3e2", "#e2cfa8"], strap: "croco", strapColor: ["#2a1a14", "#0e0806"], index: "#8c5038", hands: "#5a2c18", second: "#5a2c18", tourbillon: true, guilloche: true }),
  watch5: (p) =>
    watch(p, { metal: ["#ffffff", "#c9d0dc", "#6e7888"], dial: ["#22305c", "#05081a"], strap: "bracelet", strapColor: ["#ccc", "#888"], index: "#ffffff", hands: "#f2f5fb", second: "#9fd0ff", bezel: "diamond", moon: true, diamondIndex: true }),
};

// ── Evler ─────────────────────────────────────────────────────────────────────
const win = (x: number, y: number, w: number, h: number, lit = true, frame = "#2b2f36") =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${lit ? "url(#WLIT)" : "#30435c"}" stroke="${frame}" stroke-width="1.2"/>`;
const tree = (x: number, y: number, s: number, c1 = "#3f9b4f", c2 = "#1f5e2c") =>
  `<rect x="${f(x - s * 0.08)}" y="${f(y - s * 0.4)}" width="${f(s * 0.16)}" height="${f(s * 0.45)}" fill="#5b3a22"/>` +
  `<circle cx="${x}" cy="${f(y - s * 0.7)}" r="${f(s * 0.42)}" fill="${c2}"/>` +
  `<circle cx="${f(x - s * 0.22)}" cy="${f(y - s * 0.55)}" r="${f(s * 0.3)}" fill="${c1}"/>` +
  `<circle cx="${f(x + s * 0.2)}" cy="${f(y - s * 0.82)}" r="${f(s * 0.28)}" fill="${c1}"/>`;
const cypress = (x: number, y: number, h: number) =>
  `<ellipse cx="${x}" cy="${f(y - h / 2)}" rx="${f(h * 0.14)}" ry="${f(h / 2)}" fill="#1d4a2a"/><ellipse cx="${f(x - h * 0.04)}" cy="${f(y - h * 0.55)}" rx="${f(h * 0.07)}" ry="${f(h * 0.38)}" fill="#2f6b3c"/>`;
const palm = (x: number, y: number, h: number, lean = 1) => {
  const top: [number, number] = [x + lean * h * 0.25, y - h];
  const fronds = range(6)
    .map((i) => {
      const a = -160 + i * 64 + (i > 2 ? 20 : 0);
      const [ex, ey] = [top[0] + Math.cos((a * Math.PI) / 180) * h * 0.55, top[1] + Math.sin((a * Math.PI) / 180) * h * 0.35 + h * 0.12];
      const [mx, my] = [(top[0] + ex) / 2, Math.min(top[1], ey) - h * 0.12];
      return `<path d="M${f(top[0])},${f(top[1])} Q${f(mx)},${f(my)} ${f(ex)},${f(ey)}" stroke="#2e8a46" stroke-width="${f(h * 0.08)}" fill="none" stroke-linecap="round"/>`;
    })
    .join("");
  return `<path d="M${x},${y} Q${f(x + lean * h * 0.05)},${f(y - h * 0.6)} ${f(top[0])},${f(top[1])}" stroke="#7a5532" stroke-width="${f(h * 0.07)}" fill="none" stroke-linecap="round"/>` + fronds;
};

const HOUSES: Record<"house1" | "house2" | "house3" | "house4" | "house5", (p: string) => { defs: string; body: string }> = {
  // Sanayi sitesinde loft: tuğla, çelik çerçeveli büyük camlar.
  house1: (p) => ({
    defs: shadowDef(p) + lin(p + "brick", [[0, "#b65a3c"], [1, "#7a3522"]]),
    body:
      shadow(p, 120, 70, 132) +
      `<rect x="62" y="30" width="116" height="100" fill="url(#${p}brick)"/>` +
      range(14).map((i) => `<path d="M62,${36 + i * 7} L178,${36 + i * 7}" stroke="#5a2414" stroke-opacity="0.35" stroke-width="0.8"/>`).join("") +
      `<rect x="58" y="24" width="124" height="8" fill="#3a2a26"/>` +
      `<rect x="150" y="10" width="12" height="16" fill="#5a2a1c"/><rect x="148" y="8" width="16" height="4" fill="#3a2a26"/>` +
      [40, 74].map((y) => range(3).map((i) => {
        const x = 72 + i * 34;
        return `<rect x="${x}" y="${y}" width="28" height="26" fill="url(#WLIT)" stroke="#1d2128" stroke-width="2"/><path d="M${x + 14},${y} L${x + 14},${y + 26} M${x},${y + 13} L${x + 28},${y + 13}" stroke="#1d2128" stroke-width="1.4"/>`;
      }).join("")).join("") +
      `<rect x="104" y="106" width="32" height="24" fill="#1d2128"/><rect x="107" y="109" width="12" height="21" fill="url(#WLIT)"/><rect x="121" y="109" width="12" height="21" fill="url(#WLIT)"/>` +
      `<rect x="100" y="102" width="40" height="5" fill="#2c3038"/>` +
      `<rect x="40" y="70" width="3" height="60" fill="#2c3038"/><path d="M41,70 Q50,64 56,70" stroke="#2c3038" stroke-width="3" fill="none"/><circle cx="56" cy="73" r="4" fill="#ffe08a"/><circle cx="56" cy="73" r="10" fill="#ffe08a" opacity="0.18"/>` +
      `<rect x="186" y="116" width="14" height="14" rx="2" fill="#6b4b2a"/>` + tree(193, 117, 22, "#4caf50", "#2e7d32") +
      `<rect x="30" y="129" width="180" height="3" fill="#3b4048"/>`,
  }),
  // Bahçeli müstakil ev: kiremit çatı, çit, çimen.
  house2: (p) => ({
    defs: shadowDef(p) + lin(p + "roof", [[0, "#d9603a"], [1, "#8c2f18"]]) + lin(p + "wall", [[0, "#fbf6ea"], [1, "#d9cfbb"]]) + lin(p + "lawn", [[0, "#6fc35a"], [1, "#2f7a2f"]]),
    body:
      `<ellipse cx="120" cy="132" rx="112" ry="12" fill="url(#${p}lawn)"/>` +
      `<rect x="70" y="62" width="104" height="66" fill="url(#${p}wall)"/>` +
      `<path d="M60,66 L122,26 L184,66 Z" fill="url(#${p}roof)"/>` +
      range(5).map((i) => `<path d="M${72 + i * 4},${58 - i * 6} L${172 - i * 4},${58 - i * 6}" stroke="#6e2412" stroke-opacity="0.35" stroke-width="1"/>`).join("") +
      `<rect x="150" y="32" width="12" height="22" fill="#a4442a"/><rect x="148" y="30" width="16" height="4" fill="#5a2414"/>` +
      `<circle cx="122" cy="48" r="7" fill="url(#WLIT)" stroke="#fff" stroke-width="2"/>` +
      win(80, 74, 24, 20, true, "#ffffff") + win(140, 74, 24, 20, true, "#ffffff") + win(80, 102, 24, 20, true, "#ffffff") +
      `<path d="M92,74 L92,94 M80,84 L104,84 M152,74 L152,94 M140,84 L164,84 M92,102 L92,122 M80,112 L104,112" stroke="#fff" stroke-width="1.6"/>` +
      `<rect x="138" y="98" width="20" height="30" rx="2" fill="#2f5a8a"/><circle cx="154" cy="114" r="1.6" fill="#f4ce5b"/><rect x="134" y="94" width="28" height="5" fill="#8c2f18"/>` +
      tree(40, 128, 46) +
      range(13).map((i) => `<rect x="${12 + i * 17}" y="${i < 4 || i > 9 ? 118 : 200}" width="5" height="14" rx="1.5" fill="#fffdf6"/>`).join("") +
      `<rect x="12" y="122" width="62" height="2.6" fill="#fffdf6"/><rect x="182" y="122" width="56" height="2.6" fill="#fffdf6"/>` +
      `<circle cx="196" cy="128" r="3" fill="#ff6fa8"/><circle cx="204" cy="127" r="3" fill="#ffd34d"/><circle cx="212" cy="129" r="3" fill="#ff6fa8"/>`,
  }),
  // Boğaz manzaralı rezidans: cam kuleler, su ve asma köprü silueti.
  house3: (p) => ({
    defs: shadowDef(p) + lin(p + "tower", [[0, "#7fb2e0"], [0.5, "#335f8f"], [1, "#162a45"]], 1, 0) + lin(p + "sea", [[0, "#2c7fb8"], [1, "#0b2f52"]]),
    body:
      `<path d="M2,98 L238,98" stroke="#7d8ea6" stroke-width="1.6" opacity="0.7"/>` +
      `<rect x="40" y="58" width="4" height="40" fill="#7d8ea6" opacity="0.8"/><rect x="196" y="58" width="4" height="40" fill="#7d8ea6" opacity="0.8"/>` +
      `<path d="M2,72 Q22,96 42,60 Q120,104 198,60 Q218,96 238,72" stroke="#7d8ea6" stroke-width="1.2" fill="none" opacity="0.8"/>` +
      range(14).map((i) => { const x = 50 + i * 10.5; return `<path d="M${f(x)},${f(Math.max(62, 100 - (1 - Math.pow((x - 120) / 78, 2)) * 36))} L${f(x)},98" stroke="#7d8ea6" stroke-width="0.6" opacity="0.6"/>`; }).join("") +
      `<rect x="0" y="108" width="240" height="30" fill="url(#${p}sea)"/>` +
      range(7).map((i) => `<path d="M${10 + i * 34},${116 + (i % 3) * 6} l14,0" stroke="#bfe3ff" stroke-width="1" opacity="0.6"/>`).join("") +
      `<rect x="88" y="14" width="34" height="98" fill="url(#${p}tower)"/>` +
      `<rect x="126" y="34" width="30" height="78" fill="url(#${p}tower)"/>` +
      range(16).map((i) => `<path d="M88,${20 + i * 6} L122,${20 + i * 6}" stroke="#d9ecff" stroke-opacity="0.35" stroke-width="0.8"/>`).join("") +
      range(13).map((i) => `<path d="M126,${40 + i * 6} L156,${40 + i * 6}" stroke="#d9ecff" stroke-opacity="0.35" stroke-width="0.8"/>`).join("") +
      [30, 48, 66, 84].map((y, i) => `<rect x="${92 + (i % 2) * 14}" y="${y}" width="10" height="4" fill="#ffd98a" opacity="0.9"/>`).join("") +
      [52, 76, 94].map((y, i) => `<rect x="${130 + (i % 2) * 12}" y="${y}" width="10" height="4" fill="#ffd98a" opacity="0.9"/>`).join("") +
      `<path d="M88,14 L105,4 L122,14 Z" fill="#c9dcf0"/><rect x="104" y="0" width="2" height="6" fill="#c9dcf0"/>` +
      `<rect x="80" y="108" width="84" height="6" fill="#2a3442"/>` +
      `<path d="M176,120 L204,120 L198,126 L182,126 Z" fill="#f4f6fa"/><rect x="186" y="114" width="10" height="6" fill="#f4f6fa"/><path d="M170,128 L210,128" stroke="#bfe3ff" stroke-width="1" opacity="0.7"/>`,
  }),
  // Ege'de taş villa: düz çatı, havuz, zeytin ve servi.
  house4: (p) => ({
    defs: shadowDef(p) + lin(p + "stone", [[0, "#efe2c8"], [1, "#bfa880"]]) + lin(p + "pool", [[0, "#7fe6ee"], [1, "#1c9fb4"]]) + lin(p + "ground", [[0, "#e8d8b4"], [1, "#b89e70"]]),
    body:
      `<ellipse cx="120" cy="130" rx="116" ry="13" fill="url(#${p}ground)"/>` +
      `<rect x="34" y="66" width="92" height="52" fill="url(#${p}stone)"/>` +
      `<rect x="112" y="44" width="92" height="74" fill="url(#${p}stone)"/>` +
      range(18).map((i) => `<rect x="${36 + (i % 6) * 15 + (Math.floor(i / 6) % 2) * 6}" y="${70 + Math.floor(i / 6) * 15}" width="12" height="9" rx="2" fill="#a89067" opacity="0.28"/>`).join("") +
      `<rect x="28" y="60" width="104" height="7" fill="#f7f1e4"/><rect x="106" y="38" width="104" height="7" fill="#f7f1e4"/>` +
      `<rect x="120" y="54" width="76" height="34" fill="url(#WLIT)" stroke="#3b3326" stroke-width="2"/>` +
      `<path d="M139,54 L139,88 M158,54 L158,88 M177,54 L177,88" stroke="#3b3326" stroke-width="1.4"/>` +
      `<rect x="44" y="78" width="70" height="32" fill="url(#WLIT)" stroke="#3b3326" stroke-width="2"/><path d="M67,78 L67,110 M90,78 L90,110" stroke="#3b3326" stroke-width="1.4"/>` +
      `<rect x="146" y="92" width="22" height="26" fill="#6b4a2b"/>` +
      `<path d="M30,120 L210,120 L196,134 L44,134 Z" fill="url(#${p}pool)" stroke="#f7f1e4" stroke-width="2.4"/>` +
      `<path d="M60,126 l18,0 M110,128 l22,0 M156,125 l16,0" stroke="#e8ffff" stroke-width="1.2" opacity="0.8"/>` +
      cypress(20, 122, 66) + cypress(222, 118, 58) +
      tree(214, 112, 30, "#9bb26a", "#6d8a45") +
      range(9).map((i) => `<circle cx="${112 + (i % 5) * 4}" cy="${42 + Math.floor(i / 5) * 4 + (i % 2) * 2}" r="2.4" fill="#e0408a"/>`).join("") +
      `<rect x="70" y="114" width="12" height="4" rx="1" fill="#f7f1e4"/><rect x="88" y="114" width="12" height="4" rx="1" fill="#f7f1e4"/>`,
  }),
  // Özel ada köşkü: kubbeli köşk, palmiyeler, iskele, deniz.
  house5: (p) => ({
    defs: shadowDef(p) + lin(p + "sea", [[0, "#3fb6d8"], [1, "#0b4f7a"]]) + lin(p + "sand", [[0, "#f6e3b0"], [1, "#d9b86c"]]) + lin(p + "wall", [[0, "#ffffff"], [1, "#e6e1d6"]]) + lin(p + "dome", [[0, "#7fd6c8"], [1, "#2a8c7d"]]),
    body:
      `<ellipse cx="120" cy="134" rx="120" ry="22" fill="url(#${p}sea)"/>` +
      range(8).map((i) => `<path d="M${8 + i * 30},${140 + (i % 3) * 5} q6,-3 12,0" stroke="#d6f6ff" stroke-width="1.2" fill="none" opacity="0.7"/>`).join("") +
      `<ellipse cx="118" cy="124" rx="86" ry="14" fill="url(#${p}sand)"/>` +
      `<ellipse cx="118" cy="120" rx="70" ry="9" fill="#5fae4a"/>` +
      `<rect x="76" y="72" width="84" height="46" fill="url(#${p}wall)"/>` +
      `<rect x="100" y="56" width="36" height="20" fill="url(#${p}wall)"/>` +
      `<path d="M98,58 Q118,22 138,58 Z" fill="url(#${p}dome)"/><rect x="117" y="28" width="2" height="8" fill="#f4ce5b"/><circle cx="118" cy="27" r="2" fill="#f4ce5b"/>` +
      `<rect x="72" y="68" width="92" height="5" fill="#f4ce5b"/>` +
      range(6).map((i) => `<rect x="${82 + i * 13}" y="80" width="5" height="38" fill="#f1ede4" stroke="#cfc8b8" stroke-width="0.6"/>`).join("") +
      range(5).map((i) => `<rect x="${88 + i * 13}" y="84" width="7" height="16" rx="3.5" fill="url(#WLIT)"/>`).join("") +
      `<rect x="108" y="104" width="20" height="14" rx="7" fill="#6b4a2b"/>` +
      palm(56, 120, 50, -1) + palm(186, 120, 56, 1) + palm(200, 122, 38, 1) +
      `<rect x="150" y="122" width="62" height="4" fill="#8a6a44"/>` + range(5).map((i) => `<rect x="${152 + i * 14}" y="125" width="2.4" height="9" fill="#6b4a2b"/>`).join("") +
      `<path d="M206,124 L230,124 L226,130 L210,130 Z" fill="#ffffff"/><rect x="214" y="118" width="9" height="6" rx="1" fill="#ffffff"/><path d="M218,104 L218,118 L228,116 Z" fill="#ffffff" opacity="0.9"/>`,
  }),
};

// ── Arka plan ve birleştirme ──────────────────────────────────────────────────
export type LuxArtKind = "car" | "watch" | "house";
const BACKDROP: Record<LuxArtKind, [string, string, string]> = {
  car: ["#2d4a6e", "#132035", "#0b111c"],
  watch: ["#5a2f3a", "#26131b", "#0b111c"],
  house: ["#2c6266", "#123034", "#0b111c"],
};
export const kindOfArt = (id: LuxArtId): LuxArtKind => (id.startsWith("car") ? "car" : id.startsWith("watch") ? "watch" : "house");

const ALL = { ...CARS, ...WATCHES, ...HOUSES };

/**
 * Bir ürünün SVG metni. `backdrop`: kart arka planı (kategori renginde ışık halesi ve zemin).
 * `prefix`: aynı ekranda birden fazla çizim olduğunda degrade kimlikleri çakışmasın.
 */
export function luxuryArtXml(id: LuxArtId, opts: { backdrop?: boolean; prefix?: string; locked?: boolean } = {}): string {
  const p = (opts.prefix ?? id) + "_";
  const art = ALL[id](p);
  const kind = kindOfArt(id);
  const [b1, b2, b3] = BACKDROP[kind];
  const bg = opts.backdrop
    ? rad(p + "bg", [[0, b1], [0.6, b2], [1, b3]], 0.5, 0.42, 0.75) +
      lin(p + "floor", [[0, "#ffffff", 0.08], [1, "#ffffff", 0]])
    : "";
  const backdrop = opts.backdrop
    ? `<rect x="0" y="0" width="${W}" height="${H}" fill="url(#${p}bg)"/><rect x="0" y="118" width="${W}" height="42" fill="url(#${p}floor)"/>` +
      range(5).map((i) => `<circle cx="${30 + i * 48}" cy="${18 + (i % 2) * 10}" r="${1 + (i % 3) * 0.5}" fill="#fff" opacity="0.35"/>`).join("")
    : "";
  const lit = lin("WLIT".replace("WLIT", p + "wl"), [[0, "#fff2c4"], [1, "#f4b04a"]]);
  const body = art.body.replace(/url\(#WLIT\)/g, `url(#${p}wl)`);
  const lock = opts.locked ? ` opacity="0.92"` : "";
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">` +
    `<defs>${bg}${art.defs}${lit}</defs>` +
    backdrop +
    `<g${lock}>${body}</g>` +
    `</svg>`
  );
}

export const LUX_ART_IDS: LuxArtId[] = Object.keys(ALL) as LuxArtId[];

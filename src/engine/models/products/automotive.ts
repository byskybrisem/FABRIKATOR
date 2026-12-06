// automotive kolu ürün modelleri (docs/PRODUCT_MODELS.md). Birim metre, taban y=0, ön yüz +z.
import { box, COL, cone, cyl, footprint, shade, tor, type ModelFn, type PartSpec } from "./kit.ts";

const PI = Math.PI;
const X90: [number, number, number] = [0, 0, PI / 2]; // silindir ekseni x
const Z90: [number, number, number] = [PI / 2, 0, 0]; // silindir ekseni z
const GOLD = "#e0b84f";

/** Kauçuk: streç filmli koyu kahverengi balyalar, istif; etiketli. */
const kaucuk: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const body = "#3a2c22",
    film = "#5e5148";
  const bale = (x: number, y: number, z: number, w: number, d: number, tilt = 0) => {
    parts.push(box([w, 0.2, d], [x, y, z], tilt ? shade(body, 1.08) : body, { rot: [0, tilt, 0], tile: "concrete" }));
    parts.push(box([w + 0.006, 0.016, d + 0.006], [x, y + 0.03, z], film, { rot: [0, tilt, 0], tile: "concrete" }));
    parts.push(box([w + 0.006, 0.016, d + 0.006], [x, y - 0.05, z], film, { rot: [0, tilt, 0], tile: "concrete" }));
  };
  for (const x of [-0.24, 0.24]) for (const z of [-0.2, 0.2]) bale(x, 0.1, z, 0.46, 0.38);
  for (const x of [-0.24, 0.24]) bale(x, 0.3, 0, 0.46, 0.38);
  bale(0, 0.5, 0.0, 0.46, 0.4);
  parts.push(box([0.14, 0.07, 0.006], [-0.24, 0.12, 0.393], COL.paper, { tile: "concrete" }));
  parts.push(box([0.1, 0.014, 0.008], [-0.24, 0.12, 0.395], COL.labelRed, { tile: "concrete" }));
  parts.push(box([0.14, 0.07, 0.006], [0.24, 0.12, 0.393], COL.paper, { tile: "concrete" }));
  parts.push(box([0.14, 0.07, 0.006], [0.0, 0.5, 0.206], COL.paper, { tile: "concrete" }));
  parts.push(box([0.06, 0.012, 0.008], [0.24, 0.125, 0.395], c.main, { tile: "concrete" }));
  return parts;
};

/** Jant: lastiksiz alaşım jant (+z yüzü): ince krom dudak, derin namlu, koyu tabla, 5 belirgin kol, göbek kapağı ve bijon delikleri. */
const jant: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const R = 0.4,
    cy = R;
  // Namlu (derinlik görünür) ve iki ince krom dudak.
  parts.push(tor([0.76, 0.76, 0.24], [0, cy, -0.02], shade(COL.steel, 0.75), { tube: 0.05, tile: "steel" }));
  parts.push(tor([0.8, 0.8, 0.03], [0, cy, 0.1], shade(COL.steel, 1.12), { tube: 0.04, tile: "steel" }));
  parts.push(tor([0.8, 0.8, 0.03], [0, cy, -0.14], shade(COL.steel, 1.05), { tube: 0.04, tile: "steel" }));
  // Kolların arkasında çukur koyu tabla.
  parts.push(cyl([0.7, 0.03, 0.7], [0, cy, -0.03], "#262b2f", { rot: Z90, tile: "steel" }));
  // Göbek diski + beş kol.
  parts.push(cyl([0.26, 0.08, 0.26], [0, cy, 0.04], COL.steel, { rot: Z90, tile: "steel" }));
  for (let k = 0; k < 5; k++) {
    const a = PI / 2 + (k * 2 * PI) / 5;
    const rot: [number, number, number] = [0, 0, a - PI / 2];
    parts.push(box([0.12, 0.3, 0.06], [Math.cos(a) * 0.22, cy + Math.sin(a) * 0.22, 0.045], COL.steel, { rot, tile: "steel" }));
    parts.push(box([0.17, 0.1, 0.06], [Math.cos(a) * 0.33, cy + Math.sin(a) * 0.33, 0.045], COL.steel, { rot, tile: "steel" }));
    parts.push(box([0.03, 0.34, 0.014], [Math.cos(a) * 0.23, cy + Math.sin(a) * 0.23, 0.08], COL.chrome, { rot, tile: "steel" }));
    const b = a + PI / 5;
    parts.push(cyl([0.03, 0.01, 0.03], [Math.cos(b) * 0.095, cy + Math.sin(b) * 0.095, 0.082], COL.rubber, { rot: Z90, tile: "steel" }));
  }
  parts.push(cyl([0.15, 0.03, 0.15], [0, cy, 0.09], COL.steelDark, { rot: Z90, tile: "steel" }));
  parts.push(cyl([0.1, 0.03, 0.1], [0, cy, 0.115], COL.chrome, { rot: Z90, tile: "steel" }));
  parts.push(cyl([0.045, 0.01, 0.045], [0, cy, 0.134], c.main, { rot: Z90, tile: "steel" }));
  parts.push(box([0.04, 0.03, 0.04], [0.0, 0.015, 0.0], COL.rubber, { tile: "concrete" }));
  return parts;
};

/** Fren diski: havalandırmalı rotor (iki disk + kanatçıklar), şapka + 5 delik, kırmızı kaliper. */
const frenDiski: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const R = 0.36,
    cy = R + 0.01;
  const pol = (r: number, t: number, a: number): [number, number] => [Math.cos(a) * r - Math.sin(a) * t, cy + Math.sin(a) * r + Math.cos(a) * t];
  parts.push(cyl([0.72, 0.03, 0.72], [0, cy, 0.04], c.main, { rot: Z90, tile: "steel" }));
  parts.push(cyl([0.72, 0.03, 0.72], [0, cy, -0.04], c.main, { rot: Z90, tile: "steel" }));
  parts.push(cyl([0.42, 0.004, 0.42], [0, cy, 0.056], shade(c.main, 0.8), { rot: Z90, tile: "steel" }));
  for (let k = 0; k < 14; k++) {
    const a = (k * 2 * PI) / 14;
    const [x, y] = pol(0.28, 0, a);
    parts.push(box([0.034, 0.14, 0.06], [x, y, 0], shade(c.main, 0.7), { rot: [0, 0, a - PI / 2], tile: "steel" }));
  }
  parts.push(cyl([0.3, 0.08, 0.3], [0, cy, 0.1], shade(c.main, 0.92), { rot: Z90, tile: "steel" }));
  parts.push(cyl([0.22, 0.02, 0.22], [0, cy, 0.145], shade(c.main, 1.1), { rot: Z90, tile: "steel" }));
  parts.push(cyl([0.1, 0.02, 0.1], [0, cy, 0.156], COL.steelDark, { rot: Z90, tile: "steel" }));
  for (let k = 0; k < 5; k++) {
    const a = PI / 2 + (k * 2 * PI) / 5;
    const [x, y] = pol(0.088, 0, a);
    parts.push(cyl([0.034, 0.012, 0.034], [x, y, 0.158], COL.rubber, { rot: Z90, tile: "steel" }));
  }
  // Kaliper: sağ üstte, rotorun kenarına oturur.
  const a = 0.95;
  const put = (r: number, t: number, z: number): [number, number, number] => {
    const [x, y] = pol(r, t, a);
    return [x, y, z];
  };
  parts.push(box([0.2, 0.15, 0.05], put(0.31, 0, 0.1), COL.labelRed, { rot: [0, 0, a - PI / 2], tile: "steel" }));
  parts.push(box([0.2, 0.15, 0.05], put(0.31, 0, -0.1), COL.labelRed, { rot: [0, 0, a - PI / 2], tile: "steel" }));
  parts.push(box([0.2, 0.05, 0.25], put(0.4, 0, 0), COL.labelRed, { rot: [0, 0, a - PI / 2], tile: "steel" }));
  parts.push(box([0.07, 0.03, 0.05], put(0.31, 0, 0.128), COL.paper, { rot: [0, 0, a - PI / 2], tile: "concrete" }));
  parts.push(cyl([0.03, 0.05, 0.03], put(0.2, 0.06, -0.1), COL.steelDark, { rot: Z90, tile: "steel" }));
  parts.push(cyl([0.022, 0.05, 0.022], put(0.38, 0.0, 0.14), COL.steelDark, { rot: Z90, tile: "steel" }));
  parts.push(box([0.12, 0.02, 0.08], [0, 0.01, 0.0], COL.rubber, { tile: "concrete" }));
  return parts;
};

/** Motor bloğu: dökme demir gövde, üst yüzeyde 4 silindir deliği, saplama vidaları, nervürler, karter ve ayak bosları. */
const motorBlogu: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  parts.push(box([0.76, 0.2, 0.46], [0, 0.1, 0], shade(c.main, 0.82), { tile: "steel" }));
  parts.push(box([0.7, 0.28, 0.36], [0, 0.34, 0], c.main, { tile: "steel" }));
  parts.push(box([0.72, 0.014, 0.38], [0, 0.487, 0], shade(c.main, 1.18), { tile: "steel" }));
  for (let i = 0; i < 4; i++) {
    const x = -0.255 + i * 0.17;
    parts.push(cyl([0.14, 0.014, 0.14], [x, 0.5, 0], COL.steel, { tile: "steel" }));
    parts.push(cyl([0.115, 0.016, 0.115], [x, 0.504, 0], COL.rubber, { tile: "concrete" }));
    parts.push(cyl([0.07, 0.018, 0.07], [x, 0.51, 0], "#303539", { tile: "steel" }));
    for (const sz of [-1, 1]) parts.push(box([0.024, 0.03, 0.024], [x, 0.51, sz * 0.15], COL.steelDark, { tile: "steel" }));
  }
  // Nervürler ve su kanalı delikleri (+z yüzü).
  for (let i = 0; i < 5; i++) parts.push(box([0.035, 0.26, 0.04], [-0.3 + i * 0.15, 0.34, 0.2], shade(c.main, 0.92), { tile: "steel" }));
  for (let i = 0; i < 4; i++) parts.push(box([0.05, 0.05, 0.012], [-0.225 + i * 0.15, 0.37, 0.222], "#2e3336", { tile: "steel" }));
  // Karter flanşı ve cıvata başları.
  parts.push(box([0.78, 0.03, 0.48], [0, 0.015, 0], shade(c.main, 0.65), { tile: "steel" }));
  for (let i = 0; i < 6; i++) parts.push(box([0.03, 0.012, 0.03], [-0.34 + i * 0.136, 0.036, 0.23], COL.steelDark, { tile: "steel" }));
  // Ayak bosları.
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    parts.push(cyl([0.1, 0.1, 0.1], [x * 0.34, 0.2, z * 0.2], shade(c.main, 0.9), { tile: "steel" }));
  }
  // Ön kapak (+x) ve krank mili çıkışı.
  parts.push(box([0.02, 0.2, 0.3], [0.39, 0.22, 0], shade(c.main, 0.7), { tile: "steel" }));
  parts.push(cyl([0.07, 0.06, 0.07], [0.42, 0.2, 0], COL.steel, { rot: X90, tile: "steel" }));
  return parts;
};

/** Aks mili: uzun mil, iki uçta lastik körüklü CV mafsal (koni yığınları), dişli (spline) uçlar. */
const aksMili: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const cy = 0.12;
  parts.push(cyl([0.05, 0.9, 0.05], [0, cy, 0], c.main, { rot: X90, tile: "steel" }));
  // Sol (dış) CV: bilye gövdesi + körük.
  parts.push(cyl([0.18, 0.1, 0.18], [-0.36, cy, 0], COL.steelDark, { rot: X90, tile: "steel" }));
  parts.push(cyl([0.2, 0.012, 0.2], [-0.4, cy, 0], COL.steel, { rot: X90, tile: "steel" }));
  for (let i = 0; i < 4; i++) {
    const x = -0.29 + i * 0.055;
    parts.push(cone([0.19 - i * 0.025, 0.06, 0.19 - i * 0.025], [x, cy, 0], COL.rubber, { taper: 0.62, rot: [0, 0, -PI / 2], tile: "concrete" }));
  }
  parts.push(cyl([0.06, 0.012, 0.06], [-0.07, cy, 0], COL.steel, { rot: X90, tile: "steel" }));
  // Sağ (iç) CV: daha büyük tripod gövdesi.
  parts.push(cyl([0.2, 0.14, 0.2], [0.33, cy, 0], COL.steelDark, { rot: X90, tile: "steel" }));
  for (let i = 0; i < 3; i++) {
    const x = 0.12 + i * 0.065;
    parts.push(cone([0.21 - i * 0.025, 0.055, 0.21 - i * 0.025], [x, cy, 0], COL.rubber, { taper: 0.6, rot: [0, 0, PI / 2], tile: "concrete" }));
  }
  parts.push(cyl([0.235, 0.02, 0.235], [0.4, cy, 0], COL.steel, { rot: X90, tile: "steel" }));
  // Dişli uç: sol uçta mil, sağda flanş.
  parts.push(cyl([0.045, 0.1, 0.045], [-0.46, cy, 0], COL.chrome, { rot: X90, tile: "steel" }));
  for (let i = 0; i < 2; i++) parts.push(cyl([0.056, 0.01, 0.056], [-0.49 + i * 0.03, cy, 0], COL.steel, { rot: X90, tile: "steel" }));
  parts.push(cyl([0.06, 0.05, 0.06], [0.465, cy, 0], COL.chrome, { rot: X90, tile: "steel" }));
  for (let i = 0; i < 2; i++) parts.push(cyl([0.07, 0.01, 0.07], [0.455 + i * 0.02, cy, 0], COL.steel, { rot: X90, tile: "steel" }));
  parts.push(box([0.016, 0.02, 0.2], [0.07, cy - 0.095, 0], COL.steelDark, { tile: "steel" }));
  return parts;
};

/** Piston: üç adet; segman oluklu alüminyum piston, gudgeon pimi, biyel kolu ve büyük başlık. */
const piston: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const rod = "#6c767b";
  for (const x of [-0.27, 0, 0.27]) {
    parts.push(cyl([0.19, 0.14, 0.19], [x, 0.46, 0], c.main, { tile: "steel" }));
    parts.push(cyl([0.2, 0.11, 0.2], [x, 0.585, 0], shade(c.main, 0.92), { tile: "steel" }));
    for (const y of [0.565, 0.6]) parts.push(cyl([0.208, 0.012, 0.208], [x, y, 0], COL.steelDark, { tile: "steel" }));
    parts.push(box([0.05, 0.05, 0.012], [x, 0.46, 0.096], COL.rubber, { tile: "steel" }));
    parts.push(box([0.05, 0.3, 0.03], [x, 0.23, 0], rod, { tile: "steel" }));
    parts.push(box([0.07, 0.26, 0.012], [x, 0.23, 0], shade(rod, 0.8), { tile: "steel" }));
    parts.push(cyl([0.13, 0.08, 0.13], [x, 0.065, 0], rod, { rot: Z90, tile: "steel" }));
    parts.push(box([0.07, 0.07, 0.084], [x, 0.065, 0], COL.rubber, { tile: "steel" }));
    for (const s of [-1, 1]) parts.push(box([0.02, 0.04, 0.02], [x + s * 0.09, 0.05, 0], COL.steelDark, { tile: "steel" }));
  }
  return parts;
};

/** Şanzıman dişlisi: tek mil üzerinde farklı çaplarda 5 dişli, senkron koni, yatak blokları. */
const sanzimanDisli: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const cy = 0.2;
  parts.push(cyl([0.06, 0.96, 0.06], [0, cy, 0], COL.chrome, { rot: X90, tile: "steel" }));
  const gears: [number, number, number, string][] = [
    [-0.33, 0.3, 0.1, c.main],
    [-0.21, 0.22, 0.08, shade(c.main, 0.82)],
    [-0.09, 0.38, 0.09, c.main],
    [0.04, 0.18, 0.08, shade(c.main, 0.82)],
    [0.16, 0.28, 0.09, c.main],
  ];
  for (const [x, d, w, col] of gears) {
    parts.push(cyl([d, w, d], [x, cy, 0], col, { rot: X90, tile: "steel" }));
    parts.push(cyl([d, w, d], [x, cy, 0], shade(col, 1.12), { rot: [PI / 10, 0, PI / 2], tile: "steel" }));
    parts.push(cyl([d * 0.4, w + 0.03, d * 0.4], [x, cy, 0], COL.steelDark, { rot: X90, tile: "steel" }));
  }
  // Senkron göbek ve koni, yatak blokları.
  parts.push(cone([0.2, 0.09, 0.2], [0.29, cy, 0], COL.gold, { taper: 0.6, rot: [0, 0, -PI / 2], tile: "steel" }));
  parts.push(cyl([0.15, 0.08, 0.15], [0.37, cy, 0], COL.steelDark, { rot: X90, tile: "steel" }));
  parts.push(box([0.07, 0.17, 0.2], [-0.45, 0.085, 0], COL.steelDark, { tile: "steel" }));
  parts.push(cyl([0.14, 0.07, 0.14], [-0.45, cy, 0], COL.steelDark, { rot: X90, tile: "steel" }));
  parts.push(box([0.07, 0.17, 0.2], [0.44, 0.085, 0], COL.steelDark, { tile: "steel" }));
  parts.push(cyl([0.14, 0.07, 0.14], [0.44, cy, 0], COL.steelDark, { rot: X90, tile: "steel" }));
  parts.push(cyl([0.05, 0.1, 0.05], [-0.5, cy, 0], COL.chrome, { rot: X90, tile: "steel" }));
  parts.push(cyl([0.05, 0.08, 0.05], [0.49, cy, 0], COL.chrome, { rot: X90, tile: "steel" }));
  return parts;
};

/** Fren balatası: açık karton kutu içinde iki balata; biri sürtünme yüzü yukarı, biri çelik taban yukarı. */
const frenBalatasi: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  parts.push(box([0.76, 0.02, 0.46], [0, 0.01, 0], COL.cardboard, { tile: "concrete" }));
  parts.push(box([0.76, 0.1, 0.02], [0, 0.07, -0.22], COL.cardboard, { tile: "concrete" }));
  parts.push(box([0.76, 0.07, 0.02], [0, 0.055, 0.22], COL.cardboard, { tile: "concrete" }));
  for (const s of [-1, 1]) parts.push(box([0.02, 0.09, 0.46], [s * 0.37, 0.065, 0], COL.cardboard, { tile: "concrete" }));
  parts.push(box([0.3, 0.04, 0.004], [0.0, 0.058, 0.232], COL.labelRed, { tile: "concrete" }));
  parts.push(box([0.12, 0.03, 0.004], [-0.22, 0.058, 0.232], COL.paper, { tile: "concrete" }));
  // Balata 1: sürtünme yüzü yukarı.
  const p1 = -0.18;
  parts.push(box([0.32, 0.016, 0.22], [p1, 0.03, 0.0], COL.steel, { tile: "steel" }));
  for (const s of [-1, 1]) parts.push(box([0.03, 0.016, 0.06], [p1 + s * 0.175, 0.03, 0.0], COL.steel, { tile: "steel" }));
  parts.push(box([0.3, 0.04, 0.19], [p1, 0.058, 0.0], c.main, { tile: "concrete" }));
  parts.push(box([0.012, 0.006, 0.19], [p1, 0.079, 0.0], shade(c.main, 1.7), { tile: "concrete" }));
  parts.push(box([0.3, 0.006, 0.012], [p1, 0.079, -0.04], shade(c.main, 1.5), { tile: "concrete" }));
  parts.push(box([0.04, 0.012, 0.06], [p1 + 0.18, 0.064, 0.0], COL.gold, { tile: "steel" }));
  // Balata 2: çelik taban yukarı, yay klipsi ve perçinler.
  const p2 = 0.19;
  parts.push(box([0.3, 0.04, 0.19], [p2, 0.04, 0.0], c.main, { tile: "concrete" }));
  parts.push(box([0.32, 0.016, 0.22], [p2, 0.068, 0.0], COL.steel, { tile: "steel" }));
  for (const s of [-1, 1]) parts.push(box([0.03, 0.016, 0.06], [p2 + s * 0.175, 0.068, 0.0], COL.steel, { tile: "steel" }));
  parts.push(box([0.22, 0.006, 0.012], [p2, 0.079, 0.0], COL.steelDark, { tile: "steel" }));
  parts.push(box([0.012, 0.012, 0.1], [p2 + 0.08, 0.082, 0.0], COL.steelDark, { tile: "steel" }));
  for (const s of [-1, 1]) parts.push(cyl([0.02, 0.006, 0.02], [p2 + s * 0.1, 0.079, 0.07], COL.steelDark, { tile: "steel" }));
  return parts;
};

/** Oto lastik: dik duran tekerlek (sırt blokları, yan duvar yazısı) + önünde yatık ikinci lastik. */
const otoLastik: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const D = 0.72,
    cy = D / 2 + 0.035;
  const zs = 0.32;
  parts.push(tor([D, D, 0.22], [0, cy, zs], c.main, { tube: 0.34, tile: "concrete" }));
  parts.push(cyl([D - 0.02, 0.2, D - 0.02], [0, cy, zs], shade(c.main, 1.1), { rot: Z90, tile: "concrete" }));
  parts.push(cyl([0.24, 0.2, 0.24], [0, cy, zs - 0.01], "#3a3f43", { rot: Z90, tile: "concrete" }));
  for (let k = 0; k < 18; k++) {
    const a = (k * 2 * PI) / 18;
    const r = D / 2;
    parts.push(box([0.05, 0.022, 0.2], [Math.cos(a) * r, cy + Math.sin(a) * r, zs], shade(c.main, 0.8), { rot: [0, 0, a - PI / 2], tile: "concrete" }));
  }
  for (let k = 0; k < 6; k++) {
    const a = 0.5 + k * 0.17;
    const r = 0.27;
    parts.push(box([0.015, 0.045, 0.006], [Math.cos(a) * r, cy + Math.sin(a) * r, zs + 0.112], COL.paper, { rot: [0, 0, a - PI / 2], tile: "concrete" }));
  }
  parts.push(box([0.01, 0.06, 0.006], [-0.2, cy - 0.12, zs + 0.112], COL.paper, { rot: [0, 0, 0.9], tile: "concrete" }));
  parts.push(box([0.07, 0.03, 0.14], [0, 0.015, zs + 0.0], COL.woodDark, { tile: "wood" }));
  // Yatık lastik.
  const zl = -0.15;
  parts.push(tor([D, D, 0.22], [0, 0.115, zl], c.main, { rot: [PI / 2, 0, 0], tube: 0.34, tile: "concrete" }));
  parts.push(cyl([D - 0.02, 0.2, D - 0.02], [0, 0.115, zl], shade(c.main, 1.1), { tile: "concrete" }));
  parts.push(cyl([0.24, 0.222, 0.24], [0, 0.115, zl], "#101214", { tile: "concrete" }));
  for (let k = 0; k < 16; k++) {
    const a = (k * 2 * PI) / 16;
    const r = D / 2;
    parts.push(box([0.05, 0.2, 0.022], [Math.cos(a) * r, 0.11, zl + Math.sin(a) * r], shade(c.main, 0.8), { rot: [0, -a + PI / 2, 0], tile: "concrete" }));
  }
  return parts;
};

/** Kapı paneli: kırmızı dış sac, siyah pencere çerçevesi, cam, krom kol, yan ayna, iç döşeme. */
const kapiPaneli: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  parts.push(box([0.9, 0.38, 0.1], [0, 0.25, 0], c.main, { tile: "steel" }));
  parts.push(box([0.9, 0.05, 0.096], [0, 0.065, 0.002], shade(c.main, 0.8), { tile: "steel" }));
  parts.push(box([0.88, 0.012, 0.006], [0, 0.36, 0.052], shade(c.main, 1.35), { tile: "steel" }));
  parts.push(box([0.88, 0.01, 0.006], [0, 0.22, 0.052], shade(c.main, 0.78), { tile: "steel" }));
  parts.push(box([0.8, 0.03, 0.012], [0, 0.11, 0.054], COL.rubber, { tile: "concrete" }));
  // Pencere çerçevesi + cam.
  parts.push(box([0.9, 0.04, 0.07], [0, 0.46, 0], COL.rubber, { tile: "concrete" }));
  parts.push(box([0.86, 0.035, 0.06], [-0.02, 0.775, 0], COL.rubber, { tile: "concrete" }));
  parts.push(box([0.05, 0.34, 0.06], [-0.425, 0.62, 0], COL.rubber, { tile: "concrete" }));
  parts.push(box([0.06, 0.37, 0.06], [0.4, 0.61, 0], COL.rubber, { rot: [0, 0, -0.28], tile: "concrete" }));
  parts.push(box([0.78, 0.29, 0.012], [-0.02, 0.62, 0], COL.glass, { tile: "steel" }));
  parts.push(box([0.78, 0.01, 0.014], [-0.02, 0.5, 0], COL.steel, { tile: "steel" }));
  parts.push(box([0.2, 0.28, 0.006], [-0.22, 0.62, 0.008], shade(COL.glass, 1.2), { rot: [0, 0, 0.5], tile: "steel" }));
  // Kol ve ayna.
  parts.push(box([0.16, 0.034, 0.012], [0.18, 0.33, 0.056], COL.steelDark, { tile: "steel" }));
  parts.push(box([0.13, 0.02, 0.03], [0.18, 0.33, 0.07], COL.chrome, { tile: "steel" }));
  parts.push(cyl([0.036, 0.012, 0.036], [0.26, 0.31, 0.056], COL.steel, { rot: Z90, tile: "steel" }));
  parts.push(box([0.02, 0.03, 0.07], [0.43, 0.5, 0.07], COL.rubber, { tile: "concrete" }));
  parts.push(box([0.12, 0.09, 0.06], [0.47, 0.54, 0.1], c.main, { tile: "steel" }));
  parts.push(box([0.1, 0.07, 0.006], [0.47, 0.54, 0.132], COL.chrome, { tile: "steel" }));
  // İç döşeme ve ayaklar.
  parts.push(box([0.86, 0.34, 0.03], [0, 0.24, -0.065], COL.fabricDark, { tile: "concrete" }));
  parts.push(box([0.5, 0.06, 0.04], [-0.1, 0.19, -0.1], COL.plasticBlack, { tile: "concrete" }));
  parts.push(box([0.06, 0.04, 0.2], [-0.3, 0.02, 0], COL.rubber, { tile: "concrete" }));
  parts.push(box([0.06, 0.04, 0.2], [0.3, 0.02, 0], COL.rubber, { tile: "concrete" }));
  return parts;
};

/** Amortisör: sarı helis yay (eğik halkalar), mavi gövdeli damper, krom piston kolu, gözlü bağlantılar. */
const amortisor: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  // Alt göz.
  parts.push(box([0.08, 0.08, 0.04], [0, 0.05, 0], COL.steelDark, { tile: "steel" }));
  parts.push(cyl([0.06, 0.042, 0.06], [0, 0.04, 0], COL.steelDark, { rot: Z90, tile: "steel" }));
  parts.push(cyl([0.03, 0.046, 0.03], [0, 0.04, 0], COL.rubber, { rot: Z90, tile: "steel" }));
  // Damper gövdesi.
  parts.push(cyl([0.07, 0.34, 0.07], [0, 0.25, 0], COL.labelBlue, { tile: "steel" }));
  parts.push(cyl([0.075, 0.03, 0.075], [0, 0.4, 0], COL.steelDark, { tile: "steel" }));
  // Yay yuvaları.
  parts.push(cyl([0.22, 0.016, 0.22], [0, 0.152, 0], COL.steelDark, { tile: "steel" }));
  parts.push(cyl([0.22, 0.016, 0.22], [0, 0.69, 0], COL.steelDark, { tile: "steel" }));
  // Sarı yay: eğik halkalar.
  for (let i = 0; i < 4; i++)
    parts.push(tor([0.21, 0.21, 0.04], [0, 0.22 + i * 0.14, 0], shade(c.main, 1.06), { rot: [PI / 2 + (i % 2 ? 0.1 : -0.1), 0, 0.0], tube: 0.1, tile: "steel" }));
  // Piston kolu, tampon, toz körüğü.
  parts.push(cyl([0.026, 0.36, 0.026], [0, 0.68, 0], COL.chrome, { tile: "steel" }));
  parts.push(cone([0.06, 0.11, 0.06], [0, 0.46, 0], COL.rubber, { taper: 0.7, tile: "concrete" }));
  // Üst göz.
  parts.push(cyl([0.05, 0.02, 0.05], [0, 0.865, 0], COL.steelDark, { tile: "steel" }));
  parts.push(box([0.08, 0.07, 0.04], [0, 0.915, 0], COL.steelDark, { tile: "steel" }));
  parts.push(cyl([0.06, 0.042, 0.06], [0, 0.94, 0], COL.steelDark, { rot: Z90, tile: "steel" }));
  parts.push(cyl([0.03, 0.046, 0.03], [0, 0.94, 0], COL.rubber, { rot: Z90, tile: "steel" }));
  // Ayar halkası.
  parts.push(cyl([0.085, 0.022, 0.085], [0, 0.34, 0], COL.gold, { tile: "steel" }));
  return parts;
};

/** Egzoz: katalitik konvertör, rezonatör, oval susturucu, çift krom kuyruk, flanşlar ve kauçuk askılar. */
const egzoz: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const y = 0.11;
  const pipe = c.main;
  parts.push(cyl([0.06, 0.06, 0.06], [-0.38, y, 0], pipe, { rot: X90, tile: "steel" }));
  parts.push(cyl([0.1, 0.012, 0.1], [-0.34, y, 0], COL.steel, { rot: X90, tile: "steel" }));
  parts.push(cyl([0.17, 0.2, 0.15], [-0.21, y, 0], shade(pipe, 0.85), { rot: X90, tile: "steel" }));
  parts.push(box([0.2, 0.014, 0.17], [-0.21, 0.205, 0], COL.steel, { tile: "steel" }));
  parts.push(cone([0.12, 0.05, 0.12], [-0.315, y, 0], pipe, { taper: 0.5, rot: [0, 0, PI / 2], tile: "steel" }));
  parts.push(cone([0.12, 0.05, 0.12], [-0.095, y, 0], pipe, { taper: 0.5, rot: [0, 0, -PI / 2], tile: "steel" }));
  parts.push(cyl([0.1, 0.012, 0.1], [-0.06, y, 0], COL.steel, { rot: X90, tile: "steel" }));
  parts.push(cyl([0.06, 0.15, 0.06], [0.02, y, 0], pipe, { rot: X90, tile: "steel" }));
  // Susturucu: oval.
  parts.push(cyl([0.22, 0.36, 0.32], [0.27, 0.11, 0], pipe, { rot: X90, tile: "steel" }));
  for (const x of [0.12, 0.42]) parts.push(cyl([0.225, 0.014, 0.325], [x, 0.11, 0], COL.steelDark, { rot: X90, tile: "steel" }));
  parts.push(box([0.36, 0.012, 0.012], [0.27, 0.11, 0.161], COL.steelDark, { tile: "steel" }));
  // Çift kuyruk borusu + krom uç.
  for (const z of [-0.07, 0.07]) {
    parts.push(cyl([0.05, 0.08, 0.05], [0.49, y, z], pipe, { rot: X90, tile: "steel" }));
    parts.push(cyl([0.065, 0.06, 0.065], [0.55, y, z], COL.chrome, { rot: X90, tile: "steel" }));
    parts.push(cyl([0.04, 0.01, 0.04], [0.584, y, z], COL.rubber, { rot: X90, tile: "steel" }));
  }
  // Askılar.
  for (const x of [-0.37, 0.02]) {
    parts.push(cyl([0.026, 0.06, 0.026], [x, 0.19, 0], COL.rubber, { tile: "concrete" }));
    parts.push(box([0.08, 0.012, 0.03], [x, 0.225, 0], COL.steelDark, { tile: "steel" }));
  }
  return parts;
};

/** Emniyet kemeri: makaralı gövde (kırmızı etiket), serilmiş şerit, krom dil, siyah toka + kırmızı düğme. */
const emniyetKemeri: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const strap = shade(c.main, 1.5);
  parts.push(box([0.2, 0.26, 0.03], [-0.3, 0.13, -0.32], COL.steelDark, { tile: "steel" }));
  parts.push(box([0.16, 0.2, 0.12], [-0.3, 0.12, -0.24], c.main, { tile: "concrete" }));
  parts.push(box([0.17, 0.05, 0.13], [-0.3, 0.21, -0.24], shade(c.main, 1.5), { tile: "concrete" }));
  parts.push(box([0.12, 0.03, 0.006], [-0.3, 0.1, -0.178], COL.labelRed, { tile: "concrete" }));
  parts.push(cyl([0.05, 0.016, 0.05], [-0.3, 0.12, -0.31], COL.steel, { rot: Z90, tile: "steel" }));
  parts.push(cyl([0.04, 0.03, 0.04], [-0.3, 0.06, -0.34], COL.steelDark, { rot: Z90, tile: "steel" }));
  // Şerit.
  const seg = (x0: number, z0: number, x1: number, z1: number) => {
    const dx = x1 - x0,
      dz = z1 - z0;
    const L = Math.hypot(dx, dz);
    parts.push(box([0.055, 0.008, L], [(x0 + x1) / 2, 0.006, (z0 + z1) / 2], strap, { rot: [0, Math.atan2(dx, dz), 0], tile: "concrete" }));
    parts.push(box([0.057, 0.004, L], [(x0 + x1) / 2, 0.003, (z0 + z1) / 2], shade(strap, 0.7), { rot: [0, Math.atan2(dx, dz), 0], tile: "concrete" }));
  };
  seg(-0.3, -0.17, -0.3, 0.08);
  seg(-0.3, 0.08, -0.05, 0.3);
  seg(-0.05, 0.3, 0.2, 0.32);
  // Dil.
  parts.push(box([0.07, 0.014, 0.13], [0.26, 0.012, 0.32], COL.chrome, { rot: [0, PI / 2, 0], tile: "steel" }));
  parts.push(box([0.05, 0.016, 0.03], [0.285, 0.012, 0.32], COL.rubber, { tile: "steel" }));
  parts.push(box([0.07, 0.03, 0.05], [0.18, 0.016, 0.32], COL.plasticBlack, { tile: "concrete" }));
  // Toka.
  parts.push(box([0.08, 0.04, 0.2], [0.3, 0.02, -0.04], COL.plasticBlack, { tile: "concrete" }));
  parts.push(box([0.05, 0.016, 0.07], [0.3, 0.048, -0.0], COL.labelRed, { tile: "concrete" }));
  parts.push(box([0.06, 0.03, 0.03], [0.3, 0.02, 0.07], COL.steelDark, { tile: "steel" }));
  parts.push(box([0.016, 0.01, 0.16], [0.3, 0.005, -0.2], COL.steel, { tile: "steel" }));
  parts.push(cyl([0.04, 0.012, 0.04], [0.3, 0.006, -0.3], COL.steel, { tile: "steel" }));
  return parts;
};

/** Oto koltuk: kova koltuk (yan destekli minder + eğik sırtlık), başlık direkleri, kızaklar ve ayar kolu. */
const otoKoltuk: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const seat = c.main,
    side = shade(c.main, 0.78);
  for (const x of [-0.17, 0.17]) {
    parts.push(box([0.05, 0.03, 0.56], [x, 0.015, 0.0], COL.steelDark, { tile: "steel" }));
    parts.push(box([0.07, 0.04, 0.38], [x, 0.05, -0.02], COL.steel, { tile: "steel" }));
  }
  parts.push(box([0.46, 0.03, 0.04], [0, 0.04, 0.22], COL.steelDark, { tile: "steel" }));
  parts.push(box([0.5, 0.04, 0.5], [0, 0.1, 0], COL.plasticBlack, { tile: "concrete" }));
  parts.push(box([0.44, 0.1, 0.5], [0, 0.17, 0.0], seat, { tile: "concrete" }));
  for (const x of [-1, 1]) parts.push(box([0.08, 0.14, 0.46], [x * 0.255, 0.19, -0.0], side, { rot: [0, 0, -x * 0.18], tile: "concrete" }));
  parts.push(cyl([0.1, 0.44, 0.1], [0, 0.2, 0.25], seat, { rot: X90, tile: "concrete" }));
  parts.push(box([0.44, 0.012, 0.3], [0, 0.222, -0.02], shade(seat, 1.25), { tile: "concrete" }));
  // Sırtlık.
  const tilt = -0.2;
  parts.push(box([0.5, 0.06, 0.1], [0, 0.22, -0.26], COL.plasticBlack, { tile: "concrete" }));
  parts.push(box([0.44, 0.56, 0.1], [0, 0.52, -0.31], seat, { rot: [tilt, 0, 0], tile: "concrete" }));
  for (const x of [-1, 1]) parts.push(box([0.09, 0.5, 0.15], [x * 0.255, 0.5, -0.29], side, { rot: [tilt, 0, -x * 0.12], tile: "concrete" }));
  parts.push(box([0.28, 0.2, 0.02], [0, 0.5, -0.255], shade(seat, 1.25), { rot: [tilt, 0, 0], tile: "concrete" }));
  for (const y of [0.42, 0.5, 0.58]) parts.push(box([0.28, 0.006, 0.022], [0, y, -0.254 - (y - 0.5) * 0.2], side, { rot: [tilt, 0, 0], tile: "concrete" }));
  parts.push(box([0.4, 0.07, 0.07], [0, 0.8, -0.35], COL.plasticBlack, { rot: [tilt, 0, 0], tile: "concrete" }));
  // Başlık.
  for (const x of [-0.07, 0.07]) parts.push(cyl([0.02, 0.1, 0.02], [x, 0.89, -0.375], COL.chrome, { tile: "steel" }));
  parts.push(box([0.28, 0.17, 0.1], [0, 0.92, -0.375], seat, { rot: [tilt, 0, 0], tile: "concrete" }));
  parts.push(box([0.2, 0.1, 0.02], [0, 0.92, -0.32], shade(seat, 1.25), { rot: [tilt, 0, 0], tile: "concrete" }));
  // Ayar kolu.
  parts.push(box([0.03, 0.03, 0.14], [0.285, 0.08, 0.1], COL.plasticBlack, { tile: "concrete" }));
  parts.push(cyl([0.03, 0.05, 0.03], [0.285, 0.1, -0.26], COL.plasticBlack, { rot: X90, tile: "concrete" }));
  return parts;
};

/** Far grubu: yana doğru geriye süpürülmüş (üç açılı bölümlü) kama gövdeli otomobil farı; şeffaf lens çerçevesi, iki krom reflektör çanaklı projektör, alt kenarda LED DRL, arkada siyah gövde ve konnektör. */
const farGrubu: ModelFn = () => {
  const parts: PartSpec[] = [];
  const W = 0.3;
  const glass = shade(COL.glass, 0.85);
  type Seg = { px: number; pz: number; yaw: number; h: number; module: boolean };
  const segs: Seg[] = [
    { px: -0.32, pz: 0.12, yaw: 0, h: 0.3, module: true },
    { px: -0.027, pz: 0.076, yaw: 0.3, h: 0.27, module: true },
    { px: 0.236, pz: -0.06, yaw: 0.65, h: 0.22, module: false },
  ];
  segs.forEach((s, k) => {
    const sn = Math.sin(s.yaw),
      co = Math.cos(s.yaw);
    const at = (lx: number, y: number, lz: number): [number, number, number] => [s.px + lx * co + lz * sn, y, s.pz - lx * sn + lz * co];
    const rY: [number, number, number] = [0, s.yaw, 0];
    const rZ: [number, number, number] = [PI / 2, 0, -s.yaw];
    const h = s.h;
    // Siyah arka gövde ve iç koyu panel.
    parts.push(box([W + 0.01, h, 0.2], at(0, h / 2, -0.1), COL.plasticBlack, { rot: rY, tile: "concrete", tag: "housing" }));
    parts.push(box([W, h - 0.04, 0.02], at(0, h / 2, 0.005), shade(COL.steelDark, 0.8), { rot: rY, tile: "steel", tag: "housing" }));
    if (s.module) {
      parts.push(cyl([0.25, 0.06, 0.25], at(0, h / 2, 0.04), COL.chrome, { rot: rZ, tile: "steel", tag: "reflector" }));
      parts.push(cyl([0.18, 0.07, 0.18], at(0, h / 2, 0.06), COL.steelDark, { rot: rZ, tile: "steel", tag: "projector" }));
      parts.push(cyl([0.12, 0.03, 0.12], at(0, h / 2, 0.1), COL.plasticBlack, { rot: rZ, tile: "concrete", tag: "projector" }));
      parts.push(cyl([0.085, 0.012, 0.085], at(0, h / 2, 0.122), "#3b6f95", { rot: rZ, tile: "steel", tag: "projector" }));
    } else {
      // Dış bölüm: kehribar sinyal paneli.
      parts.push(box([W - 0.04, h - 0.1, 0.012], at(0, h / 2 + 0.01, 0.02), "#e7922b", { rot: rY, tile: "concrete", tag: "signal" }));
    }
    // LED DRL şeridi (alt kenar).
    parts.push(box([W, 0.026, 0.024], at(0, 0.03, 0.1), "#f4fbff", { rot: rY, tile: "concrete", tag: "drl" }));
    // Şeffaf lens çerçevesi (üst/alt kenar) ve uçlar.
    parts.push(box([W + 0.01, 0.018, 0.06], at(0, h - 0.009, 0.08), glass, { rot: rY, tile: "steel", tag: "lens" }));
    parts.push(box([W + 0.01, 0.018, 0.06], at(0, 0.009, 0.08), glass, { rot: rY, tile: "steel", tag: "lens" }));
    if (k === 0 || k === 2) parts.push(box([0.022, h, 0.06], at((k === 0 ? -1 : 1) * (W / 2), h / 2, 0.08), glass, { rot: rY, tile: "steel", tag: "lens" }));
    parts.push(box([W, 0.012, 0.012], at(0, h * 0.72, 0.112), shade(glass, 1.2), { rot: rY, tile: "steel", tag: "lens" }));
  });
  // Arka konnektör ve montaj kulakları.
  parts.push(box([0.2, 0.12, 0.1], [-0.12, 0.15, -0.24], COL.plasticBlack, { tile: "concrete", tag: "connector" }));
  parts.push(box([0.1, 0.08, 0.08], [-0.12, 0.15, -0.32], shade(COL.plasticBlack, 1.4), { tile: "concrete", tag: "connector" }));
  for (const dx of [-0.03, 0.03]) parts.push(cyl([0.024, 0.06, 0.024], [-0.12 + dx, 0.15, -0.375], GOLD, { rot: Z90, tile: "steel", tag: "connector" }));
  return parts;
};

/** Motor kontrol (ECU): kanatçıklı alüminyum kasa, iki büyük çok pinli konnektör, montaj kulakları, etiket. */
const motorKontrol: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  parts.push(box([0.56, 0.1, 0.4], [0, 0.07, 0], COL.steel, { tile: "steel" }));
  parts.push(box([0.6, 0.022, 0.44], [0, 0.131, 0], COL.steelDark, { tile: "steel" }));
  for (let i = 0; i < 9; i++) parts.push(box([0.016, 0.045, 0.36], [-0.24 + i * 0.06, 0.17, -0.0], COL.steel, { tile: "steel" }));
  parts.push(box([0.2, 0.05, 0.006], [-0.1, 0.16, 0.185], c.main, { tile: "concrete" }));
  parts.push(box([0.14, 0.024, 0.004], [-0.1, 0.16, 0.189], COL.paper, { tile: "concrete" }));
  // Büyük konnektörler (+z).
  parts.push(box([0.34, 0.1, 0.08], [-0.06, 0.07, 0.24], COL.plasticBlack, { tile: "concrete" }));
  parts.push(box([0.3, 0.07, 0.01], [-0.06, 0.07, 0.285], shade(COL.plasticBlack, 0.6), { tile: "concrete" }));
  for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) parts.push(box([0.014, 0.014, 0.012], [-0.18 + i * 0.03, 0.055 + r * 0.028, 0.292], GOLD, { tile: "steel" }));
  parts.push(box([0.1, 0.03, 0.05], [-0.06, 0.13, 0.25], COL.labelRed, { tile: "concrete" }));
  parts.push(box([0.16, 0.08, 0.07], [0.22, 0.06, 0.24], COL.plasticBlack, { tile: "concrete" }));
  parts.push(box([0.13, 0.05, 0.008], [0.22, 0.06, 0.279], shade(COL.plasticBlack, 0.6), { tile: "concrete" }));
  for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) parts.push(box([0.014, 0.014, 0.012], [0.17 + i * 0.03, 0.05 + r * 0.025, 0.285], GOLD, { tile: "steel" }));
  // Montaj kulakları.
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    parts.push(box([0.07, 0.02, 0.07], [x * 0.33, 0.02, z * 0.15], COL.steel, { tile: "steel" }));
    parts.push(box([0.03, 0.024, 0.03], [x * 0.33, 0.021, z * 0.15], COL.rubber, { tile: "steel" }));
  }
  return parts;
};

/** Cam mekanizması: kapı modül plakası, makas kollu regülatör, cam taşıyıcı kanal, motor + dişli kutusu. */
const camMekanizmasi: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const plate = "#4a5358";
  parts.push(box([0.86, 0.66, 0.014], [0, 0.37, -0.06], plate, { tile: "steel" }));
  for (const x of [-0.3, 0.3]) parts.push(box([0.08, 0.04, 0.2], [x, 0.02, -0.04], COL.rubber, { tile: "concrete" }));
  for (const x of [-0.38, 0.38]) for (const y of [0.1, 0.64]) parts.push(cyl([0.04, 0.01, 0.04], [x, y, -0.05], "#2c3236", { rot: Z90, tile: "steel" }));
  // Alt ve üst kanallar.
  parts.push(box([0.56, 0.032, 0.05], [0.0, 0.13, -0.02], COL.steel, { tile: "steel" }));
  parts.push(box([0.56, 0.032, 0.05], [0.0, 0.61, -0.02], COL.steel, { tile: "steel" }));
  // Makas kolları.
  const arm = (rz: number) => {
    parts.push(box([0.045, 0.64, 0.02], [0, 0.37, 0.02], COL.steel, { rot: [0, 0, rz], tile: "steel" }));
  };
  arm(0.62);
  arm(-0.62);
  parts.push(cyl([0.07, 0.034, 0.07], [0, 0.37, 0.034], c.main, { rot: Z90, tile: "steel" }));
  for (const sx of [-1, 1]) for (const [y, dir] of [[0.13, 1], [0.61, 1]] as [number, number][]) {
    parts.push(cyl([0.05, 0.034, 0.05], [sx * 0.17, y, 0.01], COL.chrome, { rot: Z90, tile: "steel" }));
    void dir;
  }
  // Cam kelepçeleri.
  for (const x of [-0.18, 0.18]) {
    parts.push(box([0.09, 0.05, 0.07], [x, 0.655, -0.02], COL.plasticBlack, { tile: "concrete" }));
    parts.push(cyl([0.026, 0.012, 0.026], [x, 0.655, 0.02], COL.steel, { rot: Z90, tile: "steel" }));
  }
  parts.push(box([0.64, 0.012, 0.012], [0, 0.6, -0.03], COL.steelDark, { tile: "steel" }));
  // Motor + dişli kutusu + kablo.
  parts.push(box([0.16, 0.16, 0.08], [0.3, 0.2, 0.0], COL.plasticBlack, { tile: "concrete" }));
  parts.push(cyl([0.12, 0.22, 0.12], [0.42, 0.2, 0.0], c.main, { rot: X90, tile: "steel" }));
  parts.push(cyl([0.1, 0.02, 0.1], [0.425, 0.2, 0.0], COL.steelDark, { rot: X90, tile: "steel" }));
  parts.push(cyl([0.07, 0.03, 0.07], [0.3, 0.2, 0.05], COL.steel, { rot: Z90, tile: "steel" }));
  parts.push(box([0.06, 0.05, 0.05], [0.4, 0.08, 0.0], COL.paper, { tile: "concrete" }));
  parts.push(cyl([0.018, 0.14, 0.018], [0.4, 0.14, 0.0], COL.rubber, { tile: "concrete" }));
  return parts;
};

/** Komple motor: karter, blok, kapak (renkli supap kapağı), emme runner'ları, egzoz manifoldu, alternatör, kasnaklar ve kayış. */
const kompleMotor: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const blk = c.main,
    head = shade(c.main, 1.2);
  parts.push(box([0.52, 0.1, 0.3], [0.0, 0.05, 0], COL.steelDark, { tile: "steel" }));
  parts.push(box([0.54, 0.02, 0.32], [0, 0.11, 0], COL.steel, { tile: "steel" }));
  parts.push(box([0.56, 0.2, 0.3], [0, 0.22, 0], blk, { tile: "steel" }));
  parts.push(box([0.56, 0.11, 0.3], [0, 0.375, 0], head, { tile: "steel" }));
  parts.push(box([0.5, 0.07, 0.24], [0, 0.465, 0], COL.labelRed, { tile: "steel" }));
  for (let i = 0; i < 5; i++) parts.push(box([0.012, 0.012, 0.24], [-0.2 + i * 0.1, 0.505, 0], shade(COL.labelRed, 0.75), { tile: "steel" }));
  parts.push(cyl([0.07, 0.025, 0.07], [0.05, 0.512, 0.0], COL.plasticBlack, { tile: "concrete" }));
  for (let i = 0; i < 4; i++) parts.push(box([0.05, 0.07, 0.04], [-0.15 + i * 0.1, 0.52, 0.0], COL.plasticBlack, { tile: "concrete" }));
  // Emme: plenum + runner'lar (+z).
  parts.push(cyl([0.085, 0.46, 0.085], [-0.02, 0.45, 0.2], COL.plasticBlack, { rot: X90, tile: "concrete" }));
  for (let i = 0; i < 4; i++) {
    const x = -0.15 + i * 0.1 - 0.0;
    parts.push(cyl([0.044, 0.1, 0.044], [x, 0.42, 0.155], COL.plasticBlack, { rot: Z90, tile: "concrete" }));
    parts.push(cyl([0.044, 0.08, 0.044], [x, 0.4, 0.2], COL.plasticBlack, { tile: "concrete" }));
  }
  parts.push(cyl([0.09, 0.07, 0.09], [0.27, 0.45, 0.2], COL.steel, { rot: X90, tile: "steel" }));
  // Egzoz manifoldu (-z).
  for (let i = 0; i < 4; i++) parts.push(cyl([0.04, 0.1, 0.04], [-0.15 + i * 0.1, 0.35, -0.2], "#7a5a42", { rot: Z90, tile: "steel" }));
  parts.push(cyl([0.07, 0.46, 0.07], [0.0, 0.33, -0.255], "#7a5a42", { rot: X90, tile: "steel" }));
  parts.push(box([0.4, 0.12, 0.012], [0.0, 0.35, -0.285], COL.steel, { tile: "steel" }));
  // Yağ filtresi.
  parts.push(cyl([0.08, 0.13, 0.08], [-0.12, 0.18, 0.2], COL.labelBlue, { tile: "steel" }));
  parts.push(cyl([0.082, 0.02, 0.082], [-0.12, 0.12, 0.2], COL.steel, { tile: "steel" }));
  // Ön taraf (+x): kasnaklar, alternatör, kayış.
  const px = 0.31;
  parts.push(box([0.04, 0.34, 0.28], [0.3, 0.26, 0], shade(blk, 0.8), { tile: "steel" }));
  const crank: [number, number] = [0.0, 0.14];
  const pump: [number, number] = [-0.06, 0.4];
  const alt: [number, number] = [0.18, 0.28];
  parts.push(cyl([0.14, 0.05, 0.14], [px + 0.04, crank[1], crank[0]], COL.steelDark, { rot: X90, tile: "steel" }));
  parts.push(cyl([0.1, 0.05, 0.1], [px + 0.04, pump[1], pump[0]], COL.steelDark, { rot: X90, tile: "steel" }));
  parts.push(cyl([0.07, 0.17, 0.07], [px - 0.03 + 0.04, alt[1], alt[0]], COL.steel, { rot: X90, tile: "steel" }));
  parts.push(cyl([0.13, 0.12, 0.13], [px - 0.07, alt[1], alt[0]], COL.steel, { rot: X90, tile: "steel" }));
  parts.push(cyl([0.07, 0.04, 0.07], [px + 0.07, alt[1], alt[0]], COL.steelDark, { rot: X90, tile: "steel" }));
  const belt = (a: [number, number], b: [number, number]) => {
    const dz = b[0] - a[0],
      dy = b[1] - a[1];
    parts.push(box([0.04, Math.hypot(dz, dy), 0.01], [px + 0.04, (a[1] + b[1]) / 2, (a[0] + b[0]) / 2], COL.rubber, { rot: [Math.atan2(dz, dy), 0, 0], tile: "concrete" }));
  };
  // Kayış, kasnak dış tarafından geçer.
  belt([crank[0] + 0.07, crank[1]], [pump[0] + 0.05, pump[1]]);
  belt([pump[0] + 0.05, pump[1]], [alt[0] + 0.035, alt[1]]);
  belt([alt[0] + 0.035, alt[1]], [crank[0] + 0.07, crank[1]]);
  parts.push(cyl([0.012, 0.15, 0.012], [-0.25, 0.54, 0.0], COL.steel, { tile: "steel" }));
  parts.push(cyl([0.036, 0.03, 0.036], [-0.25, 0.1, 0.0], COL.steelDark, { tile: "steel" }));
  return parts;
};

const centred = (fn: ModelFn): ModelFn => (c) => {
  const p = fn(c);
  const f = footprint(p);
  return p.map((q) => ({ ...q, at: [q.at[0] - f.cx, q.at[1], q.at[2] - f.cz] }));
};

const RAW: Record<string, ModelFn> = {
  kaucuk,
  jant,
  "fren-diski": frenDiski,
  "motor-blogu": motorBlogu,
  "aks-mili": aksMili,
  piston,
  "sanziman-disli": sanzimanDisli,
  "fren-balatasi": frenBalatasi,
  "oto-lastik": otoLastik,
  "kapi-paneli": kapiPaneli,
  amortisor,
  egzoz,
  "emniyet-kemeri": emniyetKemeri,
  "oto-koltuk": otoKoltuk,
  "far-grubu": farGrubu,
  "motor-kontrol": motorKontrol,
  "cam-mekanizmasi": camMekanizmasi,
  "komple-motor": kompleMotor,
};

export const MODELS: Record<string, ModelFn> = Object.fromEntries(Object.entries(RAW).map(([k, v]) => [k, centred(v)]));

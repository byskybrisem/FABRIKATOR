// Moda kolu ürün modelleri (docs/PRODUCT_MODELS.md). Birim metre, taban y=0, ön yüz +z.
import { box, COL, cone, cyl, shade, sph, type ModelFn, type PartSpec } from "./kit.ts";

const PI = Math.PI;
const RX: [number, number, number] = [0, 0, PI / 2];

/** Ahşap askı (kanca + iki kol), üst noktası `top`. */
function hanger(parts: PartSpec[], top: number) {
  parts.push(cyl([0.014, 0.08, 0.014], [0, top, 0], COL.steelDark, { tile: "steel", tag: "hanger" }));
  parts.push(box([0.36, 0.012, 0.02], [-0.19, top - 0.08, 0], COL.woodDark, { rot: [0, 0, 0.2], tile: "wood", tag: "hanger" }));
  parts.push(box([0.36, 0.012, 0.02], [0.19, top - 0.08, 0], COL.woodDark, { rot: [0, 0, -0.2], tile: "wood", tag: "hanger" }));
}

/** Yaka etiketi + fiyat kartı (moda ürünlerinin ortak ayrıntısı). */
function tag(parts: PartSpec[], x: number, y: number, z: number) {
  parts.push(box([0.06, 0.09, 0.004], [x, y, z], COL.paper, { tile: "concrete", tag: "pricetag" }));
  parts.push(box([0.05, 0.015, 0.005], [x, y + 0.02, z + 0.001], COL.labelRed, { tile: "concrete", tag: "pricetag" }));
}

/** Kollu üst giysi gövdesi (kazak, sweatshirt): gövde, uzun kollar, manşet, bel lastiği. */
function top(parts: PartSpec[], main: string, w: number, h: number) {
  parts.push(box([w, h, 0.07], [0, 0.12 + h / 2, 0], main, { tile: "concrete", tag: "body" }));
  parts.push(box([w + 0.006, 0.05, 0.074], [0, 0.14, 0], shade(main, 0.82), { tile: "concrete", tag: "rib" }));
  for (const s of [-1, 1]) {
    parts.push(box([0.11, h * 0.92, 0.065], [s * (w / 2 + 0.06), 0.14 + h * 0.5, 0], shade(main, 0.95), { rot: [0, 0, s * 0.16], tile: "concrete", tag: "sleeve" }));
    parts.push(box([0.115, 0.05, 0.07], [s * (w / 2 + 0.095), 0.16, 0], shade(main, 0.8), { rot: [0, 0, s * 0.16], tile: "concrete", tag: "cuff" }));
  }
}

/** Ham yün: çuvaldan taşan kabarık krem yün tutamları, ip bağlı ağız. */
const yun: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  parts.push(cyl([0.56, 0.5, 0.48], [0, 0.25, 0], "#b69c72", { tile: "concrete", tag: "sack" }));
  parts.push(cyl([0.6, 0.04, 0.52], [0, 0.48, 0], shade("#b69c72", 0.8), { tile: "concrete", tag: "rope" }));
  for (const [x, z, s] of [
    [-0.12, 0.04, 0.28],
    [0.12, -0.06, 0.26],
    [0.02, 0.1, 0.24],
    [0.0, -0.12, 0.22],
  ] as const)
    parts.push(sph([s, s * 0.6, s], [x, 0.56, z], c.main, { tile: "concrete", tag: "fleece" }));
  parts.push(sph([0.2, 0.12, 0.18], [0.3, 0.07, 0.24], shade(c.main, 0.96), { tile: "concrete", tag: "fleece" }));
  parts.push(box([0.16, 0.1, 0.004], [0, 0.26, 0.242], COL.paper, { tile: "concrete", tag: "label" }));
  return parts;
};

/** Yün ipliği: renkli yumak ve çile istifi (krem, hardal, bordo). */
const yunIpligi: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const cols = [c.main, "#c99a2e", "#7b2d3a"];
  let k = 0;
  for (const x of [-0.17, 0.17])
    for (const z of [-0.13, 0.15]) {
      const col = cols[k++ % 3];
      parts.push(sph([0.24, 0.22, 0.24], [x, 0.11, z], col, { tile: "concrete", tag: "ball" }));
      // Sarım izi: topun ortasından geçen ince bant (torustan çok daha az köşe).
      parts.push(cyl([0.245, 0.03, 0.245], [x, 0.11, z], shade(col, 0.82), { rot: [0.5, x * 3, 0], tile: "concrete", tag: "strand" }));
    }
  parts.push(sph([0.2, 0.18, 0.2], [0.0, 0.29, 0.01], cols[1], { tile: "concrete", tag: "ball" }));
  parts.push(cyl([0.012, 0.3, 0.012], [0.0, 0.35, 0.05], COL.woodLight, { rot: [0.5, 0, 0.6], tile: "wood", tag: "needle" }));
  return parts;
};

/** Kumaş topu (yün veya örme): kartondan tüplü top, açık kenar ve etiket. */
const fabricRoll: (knit: boolean) => ModelFn = (knit) => (c) => {
  const parts: PartSpec[] = [];
  for (const [z, y] of [
    [-0.16, 0.13],
    [0.16, 0.13],
    [0, 0.36],
  ] as const) {
    parts.push(cyl([0.26, 0.86, 0.26], [0, y, z], c.main, { rot: RX, tile: "concrete", tag: "roll" }));
    parts.push(cyl([0.07, 0.9, 0.07], [0, y, z], COL.cardboard, { rot: RX, tile: "concrete", tag: "core" }));
    if (knit) for (const x of [-0.3, -0.1, 0.1, 0.3]) parts.push(cyl([0.262, 0.012, 0.262], [x, y, z], shade(c.main, 0.86), { rot: RX, tile: "concrete", tag: "rib" }));
    else parts.push(cyl([0.262, 0.03, 0.262], [0.25, y, z], shade(c.main, 1.25), { rot: RX, tile: "concrete", tag: "check" }));
  }
  parts.push(box([0.3, 0.01, 0.14], [0.1, 0.005, 0.27], c.main, { tile: "concrete", tag: "loose" }));
  parts.push(box([0.12, 0.07, 0.004], [0.2, 0.36, 0.131], COL.paper, { tile: "concrete", tag: "label" }));
  return parts;
};

/** Çorap paketi: karton bantlı üç çift çorap (beyaz, gri, lacivert) yan yana. */
const corap: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const cols = [c.main, COL.fabricGrey, "#23395f"];
  cols.forEach((col, i) => {
    const x = -0.2 + i * 0.2;
    parts.push(box([0.15, 0.06, 0.46], [x, 0.03, -0.08], col, { tile: "concrete", tag: "sock" }));
    parts.push(box([0.15, 0.06, 0.16], [x, 0.03, 0.21], col, { rot: [0, 0, 0], tile: "concrete", tag: "foot" }));
    parts.push(box([0.152, 0.062, 0.05], [x, 0.031, 0.29], shade(col, 0.75), { tile: "concrete", tag: "toe" }));
    parts.push(box([0.152, 0.062, 0.06], [x, 0.031, -0.28], shade(col, 0.85), { tile: "concrete", tag: "rib" }));
  });
  parts.push(box([0.64, 0.07, 0.12], [0, 0.035, -0.06], COL.cardboard, { tile: "concrete", tag: "band" }));
  parts.push(box([0.3, 0.04, 0.004], [0, 0.04, 0.002], COL.labelBlue, { tile: "concrete", tag: "band" }));
  return parts;
};

/** Yün kazak: katlı, örgü desenli (dikey saç örgüsü), balıkçı yaka; yanında askıda bir tane. */
const kazak: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  top(parts, c.main, 0.42, 0.52);
  for (const x of [-0.12, 0, 0.12]) parts.push(box([0.04, 0.46, 0.006], [x, 0.4, 0.038], shade(c.main, 1.15), { tile: "concrete", tag: "cable" }));
  parts.push(cyl([0.16, 0.08, 0.1], [0, 0.69, 0], shade(c.main, 0.9), { tile: "concrete", tag: "collar" }));
  hanger(parts, 0.82);
  tag(parts, 0.17, 0.6, 0.04);
  return parts;
};

/** Bere ve atkı takımı: ponponlu bere, uzun saçaklı atkı kıvrılmış. */
const bereAtki: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  parts.push(box([0.68, 0.03, 0.16], [0, 0.015, 0.12], c.main, { tile: "concrete", tag: "scarf" }));
  parts.push(box([0.2, 0.03, 0.16], [0.2, 0.045, 0.12], shade(c.main, 0.9), { rot: [0, 0.4, 0], tile: "concrete", tag: "scarf" }));
  for (let i = 0; i < 6; i++) parts.push(box([0.012, 0.01, 0.06], [-0.34 + i * 0.012 + 0.03, 0.01, 0.23], shade(c.main, 0.8), { tile: "concrete", tag: "fringe" }));
  for (const x of [-0.24, -0.12, 0, 0.12, 0.24]) parts.push(box([0.04, 0.032, 0.162], [x, 0.016, 0.12], COL.paper, { tile: "concrete", tag: "stripe" }));
  parts.push(sph([0.3, 0.26, 0.3], [-0.05, 0.13, -0.12], c.main, { tile: "concrete", tag: "beanie" }));
  parts.push(cyl([0.31, 0.06, 0.31], [-0.05, 0.06, -0.12], shade(c.main, 0.82), { tile: "concrete", tag: "brim" }));
  parts.push(sph([0.1, 0.1, 0.1], [-0.05, 0.27, -0.12], COL.paper, { tile: "concrete", tag: "pompom" }));
  return parts;
};

/** Sweatshirt: kapüşonlu, kanguru cepli, kordonlu gri sweatshirt (askıda). */
const sweatshirt: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  top(parts, c.main, 0.42, 0.52);
  parts.push(box([0.26, 0.13, 0.01], [0, 0.26, 0.04], shade(c.main, 0.9), { tile: "concrete", tag: "pocket" }));
  parts.push(sph([0.24, 0.2, 0.12], [0, 0.69, -0.03], shade(c.main, 0.92), { tile: "concrete", tag: "hood" }));
  for (const s of [-1, 1]) parts.push(cyl([0.012, 0.14, 0.012], [s * 0.04, 0.56, 0.04], COL.paper, { tile: "concrete", tag: "cord" }));
  parts.push(box([0.1, 0.05, 0.006], [0, 0.45, 0.038], COL.paper, { tile: "concrete", tag: "logo" }));
  hanger(parts, 0.86);
  return parts;
};

/** Elbise: askılı manken gövdesinde dar beden, kloş etek, bel kuşağı. */
const elbise: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  parts.push(cyl([0.18, 0.04, 0.18], [0, 0.02, 0], COL.plasticBlack, { tile: "steel", tag: "stand" }));
  parts.push(cyl([0.02, 0.2, 0.02], [0, 0.12, 0], COL.chrome, { tile: "steel", tag: "stand" }));
  parts.push(cone([0.44, 0.38, 0.34], [0, 0.41, 0], c.main, { taper: 0.45, tile: "concrete", tag: "skirt" }));
  parts.push(cyl([0.2, 0.05, 0.15], [0, 0.62, 0], shade(c.main, 0.7), { tile: "concrete", tag: "belt" }));
  parts.push(cone([0.21, 0.24, 0.15], [0, 0.765, 0], c.main, { taper: 1.25, tile: "concrete", tag: "bodice" }));
  for (const s of [-1, 1]) parts.push(box([0.03, 0.07, 0.02], [s * 0.08, 0.91, 0], c.main, { tile: "concrete", tag: "strap" }));
  parts.push(cyl([0.06, 0.08, 0.06], [0, 0.93, 0], COL.fabricLight, { tile: "concrete", tag: "neck" }));
  tag(parts, 0.14, 0.4, 0.15);
  return parts;
};

/** Eşofman takımı: fermuarlı ceket (yan şeritli) ve katlı alt, istif. */
const esofman: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  parts.push(box([0.5, 0.08, 0.36], [0, 0.04, 0], c.main, { tile: "concrete", tag: "pants" }));
  for (const x of [-0.2, 0.2]) parts.push(box([0.03, 0.082, 0.362], [x, 0.041, 0], COL.paper, { tile: "concrete", tag: "stripe" }));
  parts.push(box([0.48, 0.09, 0.34], [0, 0.125, 0], shade(c.main, 1.06), { tile: "concrete", tag: "jacket" }));
  parts.push(box([0.012, 0.092, 0.342], [0, 0.125, 0.0], COL.chrome, { tile: "steel", tag: "zip" }));
  parts.push(box([0.2, 0.05, 0.1], [0, 0.19, -0.12], shade(c.main, 0.8), { tile: "concrete", tag: "collar" }));
  for (const s of [-1, 1]) parts.push(box([0.03, 0.092, 0.342], [s * 0.18, 0.125, 0], COL.labelRed, { tile: "concrete", tag: "stripe" }));
  parts.push(box([0.5, 0.004, 0.06], [0, 0.172, 0.12], COL.glass, { tile: "steel", tag: "bag" }));
  return parts;
};

/** Spor ayakkabı: kutusunun kapağında bir çift beyaz örme ayakkabı (kauçuk taban, bağcık). */
const sporAyakkabi: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  parts.push(box([0.6, 0.16, 0.36], [0, 0.08, -0.08], COL.cardboard, { tile: "concrete", tag: "box" }));
  parts.push(box([0.62, 0.03, 0.38], [0, 0.17, -0.08], COL.plasticBlack, { tile: "concrete", tag: "lid" }));
  for (const s of [-1, 1]) {
    const x = s * 0.13;
    parts.push(box([0.12, 0.04, 0.34], [x, 0.205, 0.0], COL.rubber, { tile: "concrete", tag: "sole" }));
    parts.push(box([0.11, 0.08, 0.28], [x, 0.265, -0.02], c.main, { tile: "concrete", tag: "upper" }));
    parts.push(sph([0.11, 0.08, 0.1], [x, 0.255, 0.12], c.main, { tile: "concrete", tag: "toe" }));
    parts.push(box([0.112, 0.1, 0.07], [x, 0.29, -0.14], shade(c.main, 0.9), { tile: "concrete", tag: "heel" }));
    for (const z of [-0.04, 0.0, 0.04]) parts.push(box([0.07, 0.008, 0.01], [x, 0.31, z], COL.labelRed, { tile: "concrete", tag: "lace" }));
    parts.push(box([0.004, 0.03, 0.12], [x + s * 0.057, 0.25, 0.0], COL.labelRed, { tile: "concrete", tag: "swoosh" }));
  }
  return parts;
};

/** Mont: kapitone şişme mont (yatay dikiş bölmeleri), dik yaka, fermuar, askıda. */
const mont: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  for (let i = 0; i < 5; i++) {
    const y = 0.17 + i * 0.12;
    parts.push(box([0.46, 0.11, 0.1], [0, y, 0], i % 2 ? shade(c.main, 0.95) : c.main, { tile: "concrete", tag: "quilt" }));
    for (const s of [-1, 1]) parts.push(box([0.12, 0.11, 0.09], [s * 0.29, y + 0.02, 0], shade(c.main, 0.92), { rot: [0, 0, s * 0.14], tile: "concrete", tag: "sleeve" }));
  }
  parts.push(box([0.24, 0.08, 0.11], [0, 0.78, 0], shade(c.main, 0.8), { tile: "concrete", tag: "collar" }));
  parts.push(box([0.016, 0.66, 0.006], [0, 0.44, 0.053], COL.chrome, { tile: "steel", tag: "zip" }));
  hanger(parts, 0.9);
  tag(parts, 0.19, 0.62, 0.055);
  return parts;
};

/** Yün palto: uzun, kruvaze (iki sıra düğme), yakalı, kemerli kahverengi palto. */
const palto: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  parts.push(box([0.44, 0.84, 0.07], [0, 0.46, 0], c.main, { tile: "concrete", tag: "body" }));
  for (const s of [-1, 1]) {
    parts.push(box([0.11, 0.6, 0.065], [s * 0.28, 0.57, 0], shade(c.main, 0.94), { rot: [0, 0, s * 0.12], tile: "concrete", tag: "sleeve" }));
    parts.push(box([0.12, 0.24, 0.02], [s * 0.08, 0.76, 0.04], shade(c.main, 1.12), { rot: [0, 0, s * -0.35], tile: "concrete", tag: "lapel" }));
    for (const y of [0.42, 0.54, 0.66]) parts.push(cyl([0.03, 0.01, 0.03], [s * 0.07, y, 0.04], COL.woodDark, { rot: [PI / 2, 0, 0], tile: "wood", tag: "button" }));
  }
  parts.push(box([0.446, 0.04, 0.076], [0, 0.4, 0], shade(c.main, 0.75), { tile: "concrete", tag: "belt" }));
  parts.push(box([0.05, 0.05, 0.08], [0.1, 0.4, 0.002], COL.gold, { tile: "steel", tag: "buckle" }));
  hanger(parts, 0.98);
  return parts;
};

/** Takım elbise: ceket (yaka, mendil cebi) + beyaz gömlek ve kravat, katlı pantolon önde. */
const takimElbise: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  parts.push(box([0.42, 0.62, 0.07], [0, 0.42, -0.06], c.main, { tile: "concrete", tag: "jacket" }));
  parts.push(box([0.14, 0.34, 0.072], [0, 0.6, -0.055], COL.paper, { tile: "concrete", tag: "shirt" }));
  parts.push(box([0.05, 0.28, 0.01], [0, 0.6, -0.018], COL.labelRed, { tile: "concrete", tag: "tie" }));
  for (const s of [-1, 1]) {
    parts.push(box([0.11, 0.54, 0.065], [s * 0.27, 0.48, -0.06], shade(c.main, 0.92), { rot: [0, 0, s * 0.12], tile: "concrete", tag: "sleeve" }));
    parts.push(box([0.1, 0.3, 0.02], [s * 0.1, 0.6, -0.02], shade(c.main, 1.2), { rot: [0, 0, s * -0.3], tile: "concrete", tag: "lapel" }));
  }
  parts.push(box([0.07, 0.02, 0.008], [-0.13, 0.62, -0.02], COL.paper, { tile: "concrete", tag: "pocket" }));
  for (const y of [0.3, 0.4]) parts.push(cyl([0.026, 0.01, 0.026], [0.03, y, -0.02], COL.plasticBlack, { rot: [PI / 2, 0, 0], tile: "concrete", tag: "button" }));
  // Katlı pantolon (önde).
  parts.push(box([0.4, 0.05, 0.22], [0, 0.025, 0.1], shade(c.main, 0.95), { tile: "concrete", tag: "trousers" }));
  parts.push(box([0.402, 0.004, 0.02], [0, 0.051, 0.1], shade(c.main, 1.3), { tile: "concrete", tag: "crease" }));
  hanger(parts, 0.86);
  return parts;
};

export const MODELS: Record<string, ModelFn> = {
  yun,
  "yun-ipligi": yunIpligi,
  "yun-kumas": fabricRoll(false),
  "orme-kumas": fabricRoll(true),
  corap,
  kazak,
  "bere-atki": bereAtki,
  sweatshirt,
  elbise,
  esofman,
  "spor-ayakkabi": sporAyakkabi,
  mont,
  palto,
  "takim-elbise": takimElbise,
};

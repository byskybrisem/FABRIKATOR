// Tekstil kolu ürün modelleri (docs/PRODUCT_MODELS.md). Birim metre, taban y=0, ön yüz +z.
import { box, COL, cone, cyl, shade, sph, tor, type ModelFn, type PartSpec } from "./kit.ts";

const PI = Math.PI;
const RX: [number, number, number] = [0, 0, PI / 2];

/** Pamuk: çelik çemberli sıkıştırılmış balya, üstte ve kenarlarda kabaran pamuk tutamları. */
const pamuk: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  parts.push(box([0.72, 0.54, 0.5], [0, 0.27, 0], c.main, { tile: "concrete", tag: "bale" }));
  for (const [x, y, z, w, h, d, ry] of [
    [-0.12, 0.545, 0.1, 0.34, 0.03, 0.22, 0.2],
    [0.15, 0.545, -0.08, 0.3, 0.03, 0.25, -0.3],
    [0.0, 0.56, 0.0, 0.22, 0.04, 0.18, 0.6],
  ] as const)
    parts.push(box([w, h, d], [x, y, z], shade(c.main, 1.03), { rot: [0.08, ry, 0.05], tile: "concrete", tag: "fluff" }));
  for (const x of [-0.25, -0.08, 0.09, 0.26]) parts.push(box([0.02, 0.552, 0.512], [x, 0.27, 0], COL.steelDark, { tile: "steel", tag: "strap" }));
  // Bantlar arasında şişen pamuk.
  for (const x of [-0.165, 0.0, 0.175]) parts.push(sph([0.15, 0.44, 0.07], [x, 0.27, 0.25], shade(c.main, 1.02), { tile: "concrete", tag: "bulge" }));
  parts.push(sph([0.2, 0.1, 0.17], [-0.2, 0.58, -0.08], shade(c.main, 1.04), { tile: "concrete", tag: "tuft" }));
  parts.push(sph([0.16, 0.09, 0.14], [0.2, 0.58, 0.1], shade(c.main, 1.04), { tile: "concrete", tag: "tuft" }));
  parts.push(box([0.14, 0.09, 0.004], [0.22, 0.34, 0.254], COL.paper, { tile: "concrete", tag: "label" }));
  parts.push(box([0.1, 0.02, 0.005], [0.22, 0.36, 0.256], COL.labelBlue, { tile: "concrete", tag: "label" }));
  return parts;
};

/** Tekstil boyası: iki mavi plastik varil (renkli kapak, nervür) + açık kova (mavi sıvı). */
const tekstilBoyasi: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const drum = (x: number, z: number, lid: string) => {
    const h = 0.5,
      d = 0.34;
    parts.push(cyl([d, h, d], [x, h / 2, z], c.main, { tile: "concrete", tag: "drum" }));
    for (const y of [0.1, 0.4]) parts.push(cyl([d + 0.016, 0.03, d + 0.016], [x, y, z], shade(c.main, 0.8), { tile: "concrete", tag: "drum" }));
    parts.push(cyl([d + 0.01, 0.05, d + 0.01], [x, h + 0.02, z], lid, { tile: "concrete", tag: "lid" }));
    parts.push(cyl([0.07, 0.02, 0.07], [x + 0.07, h + 0.055, z - 0.03], shade(lid, 0.7), { tile: "concrete", tag: "bung" }));
    parts.push(cyl([d + 0.004, 0.14, d + 0.004], [x, 0.27, z], COL.paper, { tile: "concrete", tag: "label" }));
    parts.push(cyl([d + 0.008, 0.03, d + 0.008], [x, 0.31, z], COL.labelBlue, { tile: "concrete", tag: "label" }));
  };
  drum(-0.22, -0.14, COL.labelRed);
  drum(0.22, -0.14, "#e3b02f");
  // Açık kova.
  parts.push(cone([0.26, 0.22, 0.26], [0.0, 0.11, 0.3], COL.plasticWhite, { taper: 0.85, tile: "concrete", tag: "pail" }));
  parts.push(cyl([0.24, 0.012, 0.24], [0.0, 0.2, 0.3], "#3a7fc4", { tile: "concrete", tag: "dye" }));
  parts.push(cyl([0.272, 0.02, 0.272], [0.0, 0.222, 0.3], COL.plasticWhite, { tile: "concrete", tag: "pail" }));
  parts.push(box([0.26, 0.014, 0.014], [0.0, 0.3, 0.3], COL.steelDark, { tile: "steel", tag: "pail" }));
  for (const s of [-1, 1]) parts.push(box([0.012, 0.09, 0.012], [s * 0.13, 0.265, 0.3], COL.steelDark, { tile: "steel", tag: "pail" }));
  return parts;
};

/** Pamuk ipliği: krem konik iplik makaraları 3×2 (kartus tüp, alt flanş, üç renkli etiket). */
const pamukIpligi: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  for (const x of [-0.3, 0, 0.3])
    for (const z of [-0.17, 0.17]) {
      parts.push(cyl([0.15, 0.025, 0.15], [x, 0.0125, z], COL.cardboard, { tile: "concrete", tag: "cone" }));
      parts.push(cone([0.26, 0.28, 0.26], [x, 0.165, z], c.main, { taper: 0.4, tile: "concrete", tag: "cone" }));
      parts.push(cyl([0.045, 0.1, 0.045], [x, 0.34, z], COL.cardboard, { tile: "concrete", tag: "cone" }));
      parts.push(cyl([0.262, 0.02, 0.262], [x, 0.06, z], shade(c.main, 0.8), { tile: "concrete", tag: "cone" }));
    }
  return parts;
};

/** Polyester iplik: açık mavi silindirik bobinler, şeffaf flanşlı; koni değil, silindir. */
const polyesterIplik: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  for (const x of [-0.3, 0, 0.3])
    for (const z of [-0.17, 0.17]) {
      parts.push(cyl([0.07, 0.3, 0.07], [x, 0.15, z], COL.plasticWhite, { tile: "concrete", tag: "bobbin" }));
      parts.push(cyl([0.26, 0.022, 0.26], [x, 0.011, z], "#d6e4ee", { tile: "concrete", tag: "bobbin" }));
      parts.push(cyl([0.26, 0.022, 0.26], [x, 0.29, z], "#d6e4ee", { tile: "concrete", tag: "bobbin" }));
      parts.push(cyl([0.22, 0.25, 0.22], [x, 0.15, z], c.main, { tile: "concrete", tag: "bobbin" }));
      parts.push(cyl([0.224, 0.014, 0.224], [x, 0.15, z], shade(c.main, 0.78), { tile: "concrete", tag: "bobbin" }));
    }
  return parts;
};

/** Ham bez: kartonluk üstünde yatan büyük ekru kumaş rulosu, ön tarafa sarkan kumaş ucu. */
const hamBez: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const r = 0.4,
    y = r / 2 + 0.02;
  parts.push(cyl([r, 0.78, r], [0, y, -0.05], c.main, { rot: RX, tile: "concrete", tag: "roll" }));
  for (const s of [-1, 1]) {
    parts.push(cyl([r - 0.04, 0.008, r - 0.04], [s * 0.394, y, -0.05], shade(c.main, 0.92), { rot: RX, tile: "concrete", tag: "roll" }));
    parts.push(cyl([r * 0.55, 0.012, r * 0.55], [s * 0.396, y, -0.05], shade(c.main, 0.8), { rot: RX, tile: "concrete", tag: "roll" }));
    parts.push(cyl([0.1, 0.02, 0.1], [s * 0.397, y, -0.05], COL.cardboard, { rot: RX, tile: "concrete", tag: "core" }));
  }
  parts.push(cyl([0.1, 0.84, 0.1], [0, y, -0.05], COL.cardboard, { rot: RX, tile: "concrete", tag: "core" }));
  // Ön tarafa sarkan uç.
  parts.push(box([0.76, 0.012, 0.12], [0, y + r / 2 - 0.01, 0.17], shade(c.main, 1.03), { rot: [0.35, 0, 0], tile: "concrete", tag: "flap" }));
  parts.push(box([0.76, 0.2, 0.012], [0, y - 0.02, 0.228], shade(c.main, 1.03), { tile: "concrete", tag: "flap" }));
  parts.push(box([0.76, 0.01, 0.14], [0, 0.03, 0.29], shade(c.main, 0.97), { tile: "concrete", tag: "flap" }));
  return parts;
};

/** Denim: yatan indigo kumaş rulosu (uçlarda kat katlı sargı, kenarda beyaz-kırmızı selvedge), kâğıt bant, önde sarkan uç ve katlı numuneler. */
const denim: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const r = 0.36,
    y = r / 2 + 0.02,
    z0 = -0.24;
  parts.push(cyl([r, 0.8, r], [0, y, z0], c.main, { rot: RX, tile: "concrete", tag: "roll" }));
  // Çapraz dimi izleri (yüzeyde hafif açık şeritler).
  for (const x of [-0.3, -0.1, 0.1, 0.3])
    parts.push(box([0.05, 0.004, 0.2], [x, y + r / 2 - 0.004, z0 + 0.03], shade(c.main, 1.3), { rot: [0, 0.6, 0], tile: "concrete", tag: "twill" }));
  for (const s of [-1, 1]) {
    // Uç yüzde kat kat sargı halkaları, selvedge kenarı.
    parts.push(cyl([r + 0.006, 0.014, r + 0.006], [s * 0.404, y, z0], COL.paper, { rot: RX, tile: "concrete", tag: "selvedge" }));
    parts.push(cyl([r * 0.82, 0.012, r * 0.82], [s * 0.41, y, z0], shade(c.main, 0.85), { rot: RX, tile: "concrete", tag: "roll" }));
    parts.push(cyl([r * 0.62, 0.012, r * 0.62], [s * 0.414, y, z0], shade(c.main, 1.25), { rot: RX, tile: "concrete", tag: "roll" }));
    parts.push(cyl([r * 0.44, 0.012, r * 0.44], [s * 0.418, y, z0], shade(c.main, 0.8), { rot: RX, tile: "concrete", tag: "roll" }));
    parts.push(cyl([0.09, 0.02, 0.09], [s * 0.42, y, z0], COL.cardboard, { rot: RX, tile: "concrete", tag: "core" }));
  }
  parts.push(cyl([0.08, 0.86, 0.08], [0, y, z0], COL.cardboard, { rot: RX, tile: "concrete", tag: "core" }));
  // Kâğıt bant + etiket.
  parts.push(cyl([r + 0.012, 0.1, r + 0.012], [-0.15, y, z0], COL.paper, { rot: RX, tile: "concrete", tag: "band" }));
  parts.push(box([0.07, 0.05, 0.004], [-0.15, y, z0 + r / 2 + 0.008], COL.labelRed, { tile: "concrete", tag: "label" }));
  // Ruloda sarkan uç: üstten ön tarafa eğimle inen kumaş, kenarı beyaz-kırmızı dokuma.
  const dz = z0 + 0.185;
  parts.push(box([0.76, 0.012, 0.46], [0, 0.2, dz], shade(c.main, 1.15), { rot: [0.8, 0, 0], tile: "concrete", tag: "flap" }));
  parts.push(box([0.014, 0.014, 0.46], [-0.37, 0.2, dz], COL.paper, { rot: [0.8, 0, 0], tile: "concrete", tag: "selvedge" }));
  parts.push(box([0.007, 0.016, 0.46], [-0.37, 0.2, dz], COL.labelRed, { rot: [0.8, 0, 0], tile: "concrete", tag: "selvedge" }));
  // Önde katlı denim numuneleri.
  [0.9, 1.25, 1.05].forEach((k, i) =>
    parts.push(box([0.4, 0.03, 0.22], [0.2 + i * 0.01, 0.015 + i * 0.03, 0.28], shade(c.main, k), { rot: [0, 0.05 * i, 0], tile: "concrete", tag: "swatch" })),
  );
  return parts;
};

/** Döşemelik kumaş: mor desenli yatan rulo + yanında katlı numune istifi. */
const dosemelikKumas: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const r = 0.34;
  parts.push(cyl([r, 0.7, r], [-0.1, r / 2, -0.2], c.main, { rot: RX, tile: "concrete", tag: "roll" }));
  for (const x of [-0.3, -0.18, -0.06, 0.06])
    parts.push(cyl([r + 0.006, 0.018, r + 0.006], [x - 0.1 + 0.1, r / 2, -0.2], shade(c.main, 1.28), { rot: RX, tile: "concrete", tag: "pattern" }));
  for (const s of [-1, 1]) {
    parts.push(cyl([r * 0.55, 0.01, r * 0.55], [-0.1 + s * 0.352, r / 2, -0.2], shade(c.main, 0.75), { rot: RX, tile: "concrete", tag: "roll" }));
    parts.push(cyl([0.09, 0.02, 0.09], [-0.1 + s * 0.355, r / 2, -0.2], COL.cardboard, { rot: RX, tile: "concrete", tag: "core" }));
  }
  parts.push(box([0.7, 0.012, 0.1], [-0.1, r + 0.005, -0.04], shade(c.main, 1.05), { rot: [0.25, 0, 0], tile: "concrete", tag: "flap" }));
  // Numune istifi.
  [shade(c.main, 1.0), shade(c.main, 1.4), "#c9a45a", "#5f7a5a", shade(c.main, 0.8)].forEach((col, i) =>
    parts.push(box([0.3, 0.025, 0.3], [0.28 + Math.sin(i * 2) * 0.01, 0.0125 + i * 0.027, 0.22 + Math.cos(i * 3) * 0.01], col, { rot: [0, i * 0.08 - 0.1, 0], tile: "concrete", tag: "swatch" })),
  );
  parts.push(box([0.12, 0.05, 0.004], [0.28, 0.05, 0.38], COL.paper, { tile: "concrete", tag: "tag" }));
  return parts;
};

/** Akustik keçe: koyu gri keçe panelleri; üst panelde kabartmalı altıgen/petek dizisi. */
const akustikKece: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  for (let i = 0; i < 3; i++) parts.push(box([0.82, 0.05, 0.6], [Math.sin(i * 2.4) * 0.012, 0.025 + i * 0.05, 0], shade(c.main, 1 - (i % 2) * 0.12), { tile: "concrete", tag: "panel" }));
  const y = 0.15 + 0.008;
  for (let r = 0; r < 5; r++) {
    const n = r % 2 ? 5 : 6;
    for (let k = 0; k < n; k++)
      parts.push(cyl([0.12, 0.016, 0.12], [(k - (n - 1) / 2) * 0.13, y, -0.22 + r * 0.11], shade(c.main, 1.25), { tile: "concrete", tag: "hex" }));
  }
  return parts;
};

/** Emniyet kemeri şeridi: siyah dokuma şerit makaraları (düz, geniş flanşlı), ucu öne sarkan. */
const kemerSeridi: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const reel = (x: number, z: number, h: number) => {
    parts.push(cyl([0.3, 0.01, 0.3], [x, 0.005, z], COL.steelDark, { tile: "steel", tag: "reel" }));
    parts.push(cyl([0.3, 0.01, 0.3], [x, h - 0.005, z], COL.steelDark, { tile: "steel", tag: "reel" }));
    parts.push(cyl([0.25, h - 0.02, 0.25], [x, h / 2, z], c.main, { tile: "concrete", tag: "webbing" }));
    for (const f of [0.3, 0.55, 0.8]) parts.push(cyl([0.252, 0.008, 0.252], [x, h * f, z], shade(c.main, 2.6), { tile: "concrete", tag: "webbing" }));
    parts.push(cyl([0.07, h + 0.01, 0.07], [x, h / 2, z], COL.steel, { tile: "steel", tag: "hub" }));
  };
  reel(-0.25, -0.25, 0.17);
  reel(0.25, -0.25, 0.17);
  reel(0.0, 0.05, 0.17);
  // Öne uzanan şerit ucu (açık gri dokuma, kırmızı dikiş çizgileri).
  parts.push(box([0.07, 0.006, 0.3], [0.0, 0.003, 0.35], "#565c61", { tile: "concrete", tag: "tail" }));
  parts.push(box([0.07, 0.04, 0.006], [0.0, 0.02, 0.2], shade(c.main, 1.4), { tile: "concrete", tag: "tail" }));
  for (const x of [-0.022, 0.022]) parts.push(box([0.005, 0.007, 0.3], [x, 0.004, 0.35], COL.labelRed, { tile: "concrete", tag: "tail" }));
  return parts;
};

/** Boyalı kumaş: karton levhalara sarılı üç düz kumaş balyası (kırmızı + iki ton). */
const boyaliKumas: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  [
    [-0.31, c.main, 0.0],
    [0.0, "#d98a2b", 0.05],
    [0.31, "#2f6aa3", -0.03],
  ].forEach(([x, col, z], i) => {
    const cx = x as number,
      cz = (z as number) - 0.05;
    const colr = col as string;
    parts.push(box([0.27, 0.66, 0.034], [cx, 0.33, cz], COL.cardboard, { rot: [0, 0, (i - 1) * 0.02], tile: "concrete", tag: "board" }));
    parts.push(box([0.255, 0.54, 0.09], [cx, 0.34, cz], colr, { rot: [0, 0, (i - 1) * 0.02], tile: "concrete", tag: "bolt" }));
    for (const y of [0.12, 0.2, 0.28, 0.36, 0.44, 0.52])
      parts.push(box([0.257, 0.005, 0.092], [cx, y + 0.06, cz], shade(colr, 0.8), { rot: [0, 0, (i - 1) * 0.02], tile: "concrete", tag: "fold" }));
    parts.push(box([0.1, 0.07, 0.004], [cx, 0.55, cz + 0.047], COL.paper, { rot: [0, 0, (i - 1) * 0.02], tile: "concrete", tag: "tag" }));
  });
  return parts;
};

/** Havlu: renkli kenar bantlı katlı havlu istifi + iki rulo havlu. */
const havlu: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  for (let i = 0; i < 4; i++) {
    const y = 0.035 + i * 0.07;
    parts.push(box([0.58, 0.066, 0.4], [-0.1 + Math.sin(i * 2.2) * 0.01, y, -0.17], i % 2 ? shade(c.main, 0.96) : c.main, { tile: "concrete", tag: "towel" }));
    parts.push(box([0.584, 0.02, 0.404], [-0.1 + Math.sin(i * 2.2) * 0.01, y - 0.01, -0.17], COL.labelBlue, { tile: "concrete", tag: "stripe" }));
  }
  parts.push(box([0.5, 0.004, 0.03], [-0.1, 0.282, -0.05], COL.labelBlue, { tile: "concrete", tag: "stripe" }));
  parts.push(box([0.5, 0.004, 0.03], [-0.1, 0.282, -0.12], COL.labelBlue, { tile: "concrete", tag: "stripe" }));
  // Rulo havlular.
  for (const [x, z] of [
    [-0.12, 0.3],
    [0.22, 0.28],
  ] as const) {
    parts.push(cyl([0.17, 0.4, 0.17], [x, 0.085, z], c.main, { rot: RX, tile: "concrete", tag: "roll" }));
    parts.push(cyl([0.172, 0.04, 0.172], [x - 0.12, 0.085, z], COL.labelBlue, { rot: RX, tile: "concrete", tag: "roll" }));
    parts.push(cyl([0.172, 0.04, 0.172], [x + 0.12, 0.085, z], COL.labelBlue, { rot: RX, tile: "concrete", tag: "roll" }));
    parts.push(cyl([0.1, 0.004, 0.1], [x + 0.2, 0.085, z], shade(c.main, 0.9), { rot: RX, tile: "concrete", tag: "roll" }));
  }
  return parts;
};

/** Askılı tişört: kısa kollu, yuvarlak yakalı sarı tişört, ahşap askı. */
const tisort: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const shirt = shade(c.main, 0.97);
  parts.push(box([0.4, 0.56, 0.05], [0, 0.4, 0], shirt, { tile: "concrete", tag: "body" }));
  parts.push(box([0.404, 0.03, 0.054], [0, 0.135, 0], shade(shirt, 0.86), { tile: "concrete", tag: "hem" }));
  for (const s of [-1, 1]) {
    parts.push(box([0.2, 0.17, 0.05], [s * 0.285, 0.64, 0], shirt, { rot: [0, 0, s * 0.55], tile: "concrete", tag: "sleeve" }));
    parts.push(box([0.2, 0.026, 0.054], [s * 0.34, 0.585, 0], shade(shirt, 0.86), { rot: [0, 0, s * 0.55], tile: "concrete", tag: "cuff" }));
    parts.push(box([0.15, 0.04, 0.05], [s * 0.115, 0.7, 0], shirt, { rot: [0, 0, s * -0.3], tile: "concrete", tag: "shoulder" }));
  }
  parts.push(tor([0.14, 0.14, 0.04], [0, 0.69, 0.006], shade(shirt, 0.8), { tube: 0.22, tile: "concrete", tag: "collar" }));
  parts.push(box([0.12, 0.06, 0.006], [0, 0.42, 0.028], shade(shirt, 0.62), { tile: "concrete", tag: "logo" }));
  // Askı.
  parts.push(cyl([0.014, 0.08, 0.014], [0, 0.82, 0], COL.steelDark, { tile: "steel", tag: "hanger" }));
  parts.push(box([0.36, 0.012, 0.02], [-0.19, 0.74, 0], COL.woodDark, { rot: [0, 0, 0.2], tile: "wood", tag: "hanger" }));
  parts.push(box([0.36, 0.012, 0.02], [0.19, 0.74, 0], COL.woodDark, { rot: [0, 0, -0.2], tile: "wood", tag: "hanger" }));
  return parts;
};

/** Nevresim takımı: katlı çizgili nevresim + yastık kılıfı, kurdele; şeffaf ambalaj kenar çizgisi. */
const nevresim: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  parts.push(box([0.62, 0.2, 0.44], [0, 0.1, 0], COL.paper, { tile: "concrete", tag: "duvet" }));
  for (let i = 0; i < 7; i++) {
    const x = -0.27 + i * 0.09;
    parts.push(box([0.045, 0.2, 0.442], [x, 0.1, 0], i % 2 ? c.main : shade(c.main, 0.8), { tile: "concrete", tag: "stripe" }));
  }
  parts.push(box([0.4, 0.09, 0.3], [0.04, 0.245, 0.02], shade(c.main, 1.2), { tile: "concrete", tag: "pillow" }));
  for (let i = 0; i < 4; i++)
    parts.push(box([0.04, 0.092, 0.302], [-0.12 + i * 0.09, 0.245, 0.02], i % 2 ? COL.paper : c.main, { tile: "concrete", tag: "pillow" }));
  parts.push(box([0.05, 0.26, 0.5], [0.12, 0.13, 0.0], COL.labelBlue, { tile: "concrete", tag: "ribbon" }));
  parts.push(box([0.2, 0.05, 0.006], [0.12, 0.2, 0.254], COL.paper, { tile: "concrete", tag: "label" }));
  parts.push(box([0.3, 0.012, 0.012], [0.0, 0.295, 0.0], COL.glass, { tile: "steel", tag: "pack" }));
  return parts;
};

/** Perde: kornişten halkalı, pilili iki kanat (öne-arkaya dalgalı), sol kanat bağlı, püskül. */
const perde: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  parts.push(cyl([0.03, 0.9, 0.03], [0, 0.92, 0], COL.woodDark, { rot: RX, tile: "wood", tag: "rod" }));
  for (const s of [-1, 1]) {
    parts.push(cyl([0.06, 0.06, 0.06], [s * 0.46, 0.92, 0], COL.gold, { tile: "steel", tag: "finial" }));
    parts.push(box([0.02, 0.05, 0.1], [s * 0.36, 0.92, -0.04], COL.steelDark, { tile: "steel", tag: "bracket" }));
  }
  const pleat = (x0: number, n: number, w: number, tie: boolean) => {
    for (let i = 0; i < n; i++) {
      const x = x0 + i * w;
      const bulge = i % 2 ? 0.05 : 0;
      parts.push(box([w * 0.98, 0.82, 0.03], [x, 0.49, bulge], i % 2 ? shade(c.main, 0.88) : shade(c.main, 1.04), { tile: "concrete", tag: "pleat" }));
      parts.push(box([0.024, 0.024, 0.04], [x, 0.92, 0], COL.gold, { tile: "steel", tag: "ring" }));
    }
    if (tie) {
      parts.push(box([n * w + 0.01, 0.036, 0.1], [x0 + (n - 1) * w * 0.5, 0.42, 0.02], COL.labelRed, { tile: "concrete", tag: "tie" }));
      parts.push(cone([0.05, 0.12, 0.05], [x0 + (n - 1) * w * 0.5 + 0.12, 0.34, 0.07], COL.labelRed, { taper: 0.4, tile: "concrete", tag: "tassel" }));
    }
  };
  pleat(-0.4, 6, 0.05, true);
  pleat(-0.02, 6, 0.08, false);
  return parts;
};

/** Gömlek: askılı, yakalı, düğmeli ön patlı, cepli, uzun kollu ve kolluklu beyaz gömlek. */
const gomlek: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  parts.push(box([0.42, 0.62, 0.05], [0, 0.4, 0], c.main, { tile: "concrete", tag: "body" }));
  parts.push(box([0.05, 0.6, 0.056], [0, 0.4, 0.0], shade(c.main, 0.9), { tile: "concrete", tag: "placket" }));
  for (const y of [0.18, 0.3, 0.42, 0.54, 0.64]) parts.push(cyl([0.016, 0.01, 0.016], [0, y, 0.03], COL.paper, { rot: [PI / 2, 0, 0], tile: "concrete", tag: "button" }));
  for (const s of [-1, 1]) {
    parts.push(box([0.11, 0.5, 0.05], [s * 0.255, 0.5, 0], shade(c.main, 0.97), { rot: [0, 0, s * 0.3], tile: "concrete", tag: "sleeve" }));
    parts.push(box([0.095, 0.05, 0.054], [s * 0.255 + s * 0.095, 0.245, 0], shade(c.main, 0.82), { rot: [0, 0, s * 0.3], tile: "concrete", tag: "cuff" }));
    parts.push(box([0.17, 0.045, 0.045], [s * 0.1, 0.705, 0.006], shade(c.main, 1.0), { rot: [0, 0, s * -0.35], tile: "concrete", tag: "collar" }));
    parts.push(box([0.07, 0.07, 0.014], [s * 0.065, 0.69, 0.034], c.main, { rot: [0, 0, s * 0.8], tile: "concrete", tag: "collar" }));
  }
  parts.push(box([0.09, 0.1, 0.008], [-0.12, 0.58, 0.03], shade(c.main, 0.92), { tile: "concrete", tag: "pocket" }));
  parts.push(box([0.09, 0.014, 0.01], [-0.12, 0.625, 0.032], COL.labelBlue, { tile: "concrete", tag: "pocket" }));
  // Askı.
  parts.push(cyl([0.014, 0.08, 0.014], [0, 0.85, 0], COL.steelDark, { tile: "steel", tag: "hanger" }));
  parts.push(box([0.36, 0.012, 0.02], [-0.19, 0.76, 0], COL.woodDark, { rot: [0, 0, 0.2], tile: "wood", tag: "hanger" }));
  parts.push(box([0.36, 0.012, 0.02], [0.19, 0.76, 0], COL.woodDark, { rot: [0, 0, -0.2], tile: "wood", tag: "hanger" }));
  return parts;
};

/** Kot pantolon: ayakta, ön +z; kasıktan paçaya açık aralıkla ayrılmış iki konik paça, katlı paça ağzı, kemerli bel, turuncu dikiş, cepler. */
const kotPantolon: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const stitch = "#e0922b";
  const light = shade(c.main, 1.3);
  for (const s of [-1, 1]) {
    const m = s > 0 ? c.main : shade(c.main, 0.94);
    // Uyluk (bitişik), baldır ve paça: x'te daralır, ortada açık aralık oluşur.
    parts.push(box([0.19, 0.24, 0.082], [s * 0.105, 0.52, 0], m, { tile: "concrete", tag: "leg" }));
    parts.push(box([0.16, 0.2, 0.078], [s * 0.115, 0.3, 0], m, { tile: "concrete", tag: "leg" }));
    parts.push(box([0.14, 0.2, 0.076], [s * 0.125, 0.14, 0], m, { tile: "concrete", tag: "leg" }));
    // Katlı paça ağzı + dikişi.
    parts.push(box([0.15, 0.045, 0.084], [s * 0.125, 0.035, 0], light, { tile: "concrete", tag: "cuff" }));
    parts.push(box([0.145, 0.005, 0.088], [s * 0.125, 0.06, 0], stitch, { tile: "concrete", tag: "cuff" }));
    // Dış dikiş (turuncu) ve iç dikiş.
    parts.push(box([0.005, 0.5, 0.004], [s * 0.196, 0.33, 0.042], stitch, { tile: "concrete", tag: "seam" }));
    parts.push(box([0.005, 0.5, 0.004], [s * 0.196, 0.33, -0.042], stitch, { tile: "concrete", tag: "seam" }));
    // Ön cep: koyu ağız ve turuncu dikişi.
    parts.push(box([0.09, 0.07, 0.006], [s * 0.125, 0.605, 0.043], shade(c.main, 0.8), { rot: [0, 0, s * 0.45], tile: "concrete", tag: "pocket" }));
    parts.push(box([0.1, 0.006, 0.006], [s * 0.15, 0.58, 0.047], stitch, { rot: [0, 0, s * -0.55], tile: "concrete", tag: "pocket" }));
    // Arka cep (arka yüzde, dikişli).
    parts.push(box([0.09, 0.09, 0.006], [s * 0.1, 0.55, -0.043], shade(c.main, 1.12), { tile: "concrete", tag: "pocket" }));
    parts.push(box([0.07, 0.006, 0.008], [s * 0.1, 0.52, -0.047], stitch, { tile: "concrete", tag: "pocket" }));
  }
  // Kasık bağlantısı ve sepet.
  parts.push(box([0.02, 0.1, 0.08], [0, 0.46, 0], shade(c.main, 0.7), { tile: "concrete", tag: "crotch" }));
  parts.push(box([0.4, 0.07, 0.086], [0, 0.69, 0], shade(c.main, 0.88), { tile: "concrete", tag: "waist" }));
  parts.push(box([0.4, 0.004, 0.09], [0, 0.66, 0], stitch, { tile: "concrete", tag: "waist" }));
  for (const x of [-0.17, -0.09, 0.09, 0.17]) parts.push(box([0.018, 0.075, 0.092], [x, 0.69, 0], light, { tile: "concrete", tag: "loop" }));
  parts.push(box([0.012, 0.14, 0.006], [-0.01, 0.58, 0.043], stitch, { rot: [0, 0, 0.05], tile: "concrete", tag: "fly" }));
  parts.push(box([0.07, 0.006, 0.006], [0.025, 0.51, 0.043], stitch, { tile: "concrete", tag: "fly" }));
  parts.push(cyl([0.036, 0.012, 0.036], [0.0, 0.69, 0.046], COL.copper, { rot: [PI / 2, 0, 0], tile: "steel", tag: "button" }));
  return parts;
};

/** İş tulumu: turuncu tulum, askıda; yansıtıcı gümüş bantlar, ortada fermuar, göğüs cepleri. */
const isTulumu: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const silver = "#d7dde0";
  parts.push(box([0.42, 0.42, 0.07], [0, 0.66, 0], c.main, { tile: "concrete", tag: "torso" }));
  for (const s of [-1, 1]) {
    parts.push(box([0.19, 0.42, 0.07], [s * 0.1, 0.25, 0], s > 0 ? c.main : shade(c.main, 0.96), { tile: "concrete", tag: "leg" }));
    parts.push(box([0.11, 0.4, 0.06], [s * 0.275, 0.64, 0], shade(c.main, 0.95), { rot: [0, 0, s * 0.18], tile: "concrete", tag: "sleeve" }));
    parts.push(box([0.115, 0.045, 0.074], [s * 0.325, 0.46, 0], shade(c.main, 0.7), { rot: [0, 0, s * 0.18], tile: "concrete", tag: "cuff" }));
    parts.push(box([0.113, 0.03, 0.064], [s * 0.3, 0.55, 0], silver, { rot: [0, 0, s * 0.18], tile: "steel", tag: "reflective" }));
    parts.push(box([0.195, 0.03, 0.074], [s * 0.1, 0.17, 0], silver, { tile: "steel", tag: "reflective" }));
    parts.push(box([0.195, 0.045, 0.074], [s * 0.1, 0.04, 0], shade(c.main, 0.7), { tile: "concrete", tag: "cuff" }));
    parts.push(box([0.07, 0.07, 0.01], [s * 0.1, 0.77, 0.04], shade(c.main, 0.86), { tile: "concrete", tag: "pocket" }));
  }
  parts.push(box([0.43, 0.035, 0.074], [0, 0.625, 0], silver, { tile: "steel", tag: "reflective" }));
  parts.push(box([0.43, 0.035, 0.074], [0, 0.705, 0], silver, { tile: "steel", tag: "reflective" }));
  parts.push(box([0.02, 0.62, 0.004], [0, 0.55, 0.038], COL.chrome, { tile: "steel", tag: "zip" }));
  parts.push(box([0.026, 0.05, 0.01], [0, 0.78, 0.044], COL.steelDark, { tile: "steel", tag: "zip" }));
  parts.push(box([0.18, 0.05, 0.07], [0, 0.865, 0], shade(c.main, 0.82), { tile: "concrete", tag: "collar" }));
  parts.push(box([0.1, 0.03, 0.05], [0, 0.045 + 0.0, 0], shade(c.main, 0.8), { tile: "concrete", tag: "crotch" }));
  // Askı.
  parts.push(cyl([0.014, 0.07, 0.014], [0, 0.945, 0], COL.steelDark, { tile: "steel", tag: "hanger" }));
  parts.push(box([0.36, 0.012, 0.02], [-0.19, 0.9, 0], COL.woodDark, { rot: [0, 0, 0.2], tile: "wood", tag: "hanger" }));
  parts.push(box([0.36, 0.012, 0.02], [0.19, 0.9, 0], COL.woodDark, { rot: [0, 0, -0.2], tile: "wood", tag: "hanger" }));
  return parts;
};

/** Çanta: trapez gövdeli deri çanta, kapak, altın toka, iki sap, alt dikiş. */
const canta: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  parts.push(box([0.6, 0.06, 0.24], [0, 0.04, 0], shade(c.main, 0.8), { tile: "concrete", tag: "base" }));
  parts.push(box([0.58, 0.38, 0.03], [0, 0.26, 0.105], c.main, { rot: [0.13, 0, 0], tile: "concrete", tag: "front" }));
  parts.push(box([0.58, 0.38, 0.03], [0, 0.26, -0.105], shade(c.main, 0.9), { rot: [-0.13, 0, 0], tile: "concrete", tag: "back" }));
  for (const s of [-1, 1]) parts.push(box([0.03, 0.38, 0.22], [s * 0.285, 0.26, 0], shade(c.main, 0.78), { rot: [0, 0, s * -0.04], tile: "concrete", tag: "side" }));
  parts.push(box([0.52, 0.36, 0.18], [0, 0.25, 0], shade(c.main, 0.7), { tile: "concrete", tag: "fill" }));
  parts.push(box([0.55, 0.03, 0.2], [0, 0.45, 0], shade(c.main, 0.85), { tile: "concrete", tag: "top" }));
  // Kapak.
  parts.push(box([0.52, 0.16, 0.02], [0, 0.375, 0.145], shade(c.main, 1.15), { rot: [0.13, 0, 0], tile: "concrete", tag: "flap" }));
  parts.push(box([0.52, 0.01, 0.022], [0, 0.295, 0.148], shade(c.main, 0.6), { rot: [0.13, 0, 0], tile: "concrete", tag: "flap" }));
  parts.push(box([0.07, 0.065, 0.014], [0, 0.31, 0.16], COL.gold, { rot: [0.13, 0, 0], tile: "steel", tag: "buckle" }));
  parts.push(box([0.034, 0.03, 0.016], [0, 0.31, 0.164], shade(c.main, 0.5), { rot: [0.13, 0, 0], tile: "concrete", tag: "buckle" }));
  // Saplar.
  for (const z of [-0.065, 0.065]) parts.push(tor([0.34, 0.5, 0.03], [0, 0.46, z], shade(c.main, 0.65), { tube: 0.07, tile: "concrete", tag: "handle" }));
  for (const x of [-0.19, 0.19]) parts.push(cyl([0.036, 0.016, 0.036], [x, 0.46, 0.065], COL.gold, { rot: [PI / 2, 0, 0], tile: "steel", tag: "rivet" }));
  return parts;
};

export const MODELS: Record<string, ModelFn> = {
  pamuk,
  "tekstil-boyasi": tekstilBoyasi,
  "pamuk-ipligi": pamukIpligi,
  "polyester-iplik": polyesterIplik,
  "ham-bez": hamBez,
  denim,
  "dosemelik-kumas": dosemelikKumas,
  "akustik-kece": akustikKece,
  "kemer-seridi": kemerSeridi,
  "boyali-kumas": boyaliKumas,
  havlu,
  tisort,
  nevresim,
  perde,
  gomlek,
  "kot-pantolon": kotPantolon,
  "is-tulumu": isTulumu,
  canta,
};

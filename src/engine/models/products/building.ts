// building kolu ürün modelleri (docs/PRODUCT_MODELS.md). Birim metre, taban y=0, ön yüz +z.
import { box, COL, cone, cyl, shade, sph, type ModelFn, type PartSpec } from "./kit.ts";

const PI = Math.PI;
const DARK = "#14171a";
const MORTAR = "#8f8c84";

type V3 = [number, number, number];

/** Yastık biçimli çuval: gövde + bombe üst + isteğe bağlı bant (uzunluk x veya z yönünde). */
function bag(parts: PartSpec[], at: V3, len: number, wid: number, alongX: boolean, col: string, band?: string, h = 0.11) {
  const [x, y, z] = at;
  const sx = alongX ? len : wid,
    sz = alongX ? wid : len;
  parts.push(box([sx, h, sz], [x, y + h / 2, z], col, { tile: "concrete" }));
  parts.push(box([sx - (alongX ? 0.07 : 0.05), 0.03, sz - (alongX ? 0.05 : 0.07)], [x, y + h + 0.012, z], shade(col, 1.07), { tile: "concrete" }));
  if (band) {
    const bw = 0.18;
    parts.push(box([alongX ? bw : sx + 0.004, h + 0.004, alongX ? sz + 0.004 : bw], [x, y + h / 2, z], band, { tile: "concrete" }));
    parts.push(box([alongX ? bw - 0.02 : sx - 0.07, 0.004, alongX ? sz - 0.07 : bw - 0.02], [x, y + h + 0.028, z], shade(band, 1.1), { tile: "concrete" }));
  }
}

/** Çimento: 6 çuval, 3 kat çapraz istif, turuncu baskı bandı. */
const cimento: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const L = 0.56,
    Wd = 0.31;
  for (let k = 0; k < 3; k++) {
    const y = k * 0.135;
    const alongX = k % 2 === 0;
    for (const s of [-1, 1]) {
      const off = s * (Wd / 2 + 0.005);
      bag(parts, alongX ? [((k * 3) % 5) * 0.004, y, off] : [off, y, ((k * 3) % 5) * 0.004], L, Wd, alongX, k === 1 ? shade(c.main, 0.95) : c.main, "#e0802a");
    }
  }
  return parts;
};

/** Kum: beyaz big-bag (dört köşe askı kulpu, dikiş, etiket), içinde tepeleme kum. */
const kum: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const S = 0.78,
    H = 0.58,
    bagC = "#e9e6dc";
  parts.push(box([S, H, S], [0, H / 2, 0], bagC, { tile: "concrete" }));
  parts.push(sph([S - 0.06, 0.34, S - 0.06], [0, H + 0.01, 0], c.main, { tile: "concrete" }));
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      parts.push(box([0.016, H, 0.016], [sx * (S / 2 + 0.002), H / 2, sz * (S / 2 + 0.002)], shade(bagC, 0.8), { tile: "concrete" }));
      const lx = sx * (S / 2 - 0.045),
        lz = sz * (S / 2 - 0.045);
      for (const o of [-0.035, 0.035]) parts.push(box([0.026, 0.2, 0.026], [lx + o, H + 0.1, lz], COL.gold, { tile: "concrete" }));
      parts.push(box([0.096, 0.026, 0.026], [lx, H + 0.2, lz], COL.gold, { tile: "concrete" }));
    }
  for (const s of [-1, 1]) {
    parts.push(box([S + 0.01, 0.03, 0.012], [0, H - 0.015, s * (S / 2 + 0.004)], shade(bagC, 0.85), { tile: "concrete" }));
    parts.push(box([0.012, 0.03, S + 0.01], [s * (S / 2 + 0.004), H - 0.015, 0], shade(bagC, 0.85), { tile: "concrete" }));
  }
  parts.push(box([0.4, 0.26, 0.006], [0, 0.3, S / 2 + 0.004], COL.paper, { tile: "concrete" }));
  parts.push(box([0.4, 0.06, 0.008], [0, 0.37, S / 2 + 0.005], COL.labelBlue, { tile: "concrete" }));
  for (const y of [0.27, 0.23]) parts.push(box([0.3, 0.012, 0.008], [0, y, S / 2 + 0.005], DARK, { tile: "concrete" }));
  parts.push(box([0.006, 0.26, 0.4], [S / 2 + 0.004, 0.3, 0], COL.paper, { tile: "concrete" }));
  parts.push(box([0.008, 0.06, 0.4], [S / 2 + 0.005, 0.37, 0], COL.labelBlue, { tile: "concrete" }));
  return parts;
};

/** Kil: açık big-bag içinde ıslak, düzensiz ham kil topakları (tuğla biçimi yok); önde dökülmüş topaklar. */
const kil: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const bag = "#d6cdb4";
  const clay = (i: number) => shade("#7a6552", 0.85 + ((i * 7) % 6) * 0.06);
  const W = 0.72,
    D = 0.62,
    H = 0.46,
    Z = -0.12;
  // Big-bag: dokuma çuval gövdesi, ağız kenarı, dikişler, etiket, kaldırma kulpları.
  parts.push(box([W, H, D], [0, H / 2, Z], bag, { tile: "concrete", tag: "bag" }));
  parts.push(box([W + 0.02, 0.03, D + 0.02], [0, H - 0.01, Z], shade(bag, 0.9), { tile: "concrete", tag: "bag" }));
  for (const s of [-1, 1]) parts.push(box([0.02, H - 0.02, 0.012], [s * 0.18, H / 2, Z + D / 2 + 0.002], shade(bag, 0.78), { tile: "concrete", tag: "bag" }));
  parts.push(box([0.3, 0.14, 0.006], [0, 0.26, Z + D / 2 + 0.004], COL.paper, { tile: "concrete", tag: "label" }));
  parts.push(box([0.2, 0.03, 0.008], [0, 0.28, Z + D / 2 + 0.007], c.main, { tile: "concrete", tag: "label" }));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(box([0.05, 0.22, 0.012], [sx * 0.33, H + 0.1, Z + sz * 0.28], COL.labelBlue, { rot: [0, 0, sx * 0.2], tile: "concrete", tag: "loop" }));
  // Ağızdan taşan ıslak kil yığını: yassı küre ve düzensiz koniler.
  const heapS: [number, number, number, number, number, number][] = [
    [0.0, 0.5, Z, 0.5, 0.2, 0.44],
    [0.2, 0.56, Z + 0.1, 0.28, 0.16, 0.24],
    [-0.2, 0.55, Z - 0.08, 0.28, 0.16, 0.24],
  ];
  heapS.forEach(([x, y, z, w, h, d], i) => parts.push(sph([w, h, d], [x, y, z], clay(i), { rot: [i * 0.3, i * 0.9, i * 0.2], tile: "concrete", tag: "clay" })));
  const heapC: [number, number, number, number, number, number][] = [
    [-0.05, 0.62, Z + 0.02, 0.26, 0.14, 0.2],
    [0.15, 0.62, Z - 0.1, 0.22, 0.12, 0.2],
    [-0.2, 0.6, Z + 0.1, 0.2, 0.12, 0.18],
    [0.0, 0.66, Z - 0.05, 0.16, 0.1, 0.14],
  ];
  heapC.forEach(([x, y, z, w, h, d], i) => parts.push(cone([w, h, d], [x, y, z], clay(i + 3), { taper: 0.2, rot: [(i - 1.5) * 0.25, i * 1.3, (1.5 - i) * 0.2], tile: "concrete", tag: "clay" })));
  // Önde yere dökülmüş topaklar.
  [[-0.22, 0.06, 0.4, 0.22, 0.12, 0.18], [0.26, 0.05, 0.38, 0.18, 0.1, 0.15]].forEach(([x, y, z, w, h, d], i) =>
    parts.push(sph([w, h, d], [x, y, z], clay(i + 7), { rot: [0, i * 1.1, 0.1 * i], tile: "concrete", tag: "clay" })),
  );
  parts.push(cone([0.14, 0.12, 0.12], [0.02, 0.06, 0.46], clay(9), { taper: 0.15, rot: [0, 0.8, 0.1], tile: "concrete", tag: "clay" }));

  return parts;
};

/** Soda külü: ayakta duran 3x2 beyaz çuval + üstte yatan 2 çuval, mavi baskı bandı ve logo. */
const soda: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const blue = COL.labelBlue;
  for (const x of [-0.31, 0, 0.31])
    for (const z of [-0.08, 0.08]) {
      parts.push(box([0.29, 0.5, 0.15], [x, 0.25, z], c.main, { tile: "concrete" }));
      parts.push(box([0.25, 0.05, 0.12], [x, 0.525, z], shade(c.main, 0.9), { tile: "concrete" }));
      parts.push(box([0.292, 0.09, 0.152], [x, 0.32, z], blue, { tile: "concrete" }));
      if (z > 0) {
        parts.push(box([0.16, 0.12, 0.004], [x, 0.2, z + 0.077], blue, { tile: "concrete" }));
        parts.push(box([0.1, 0.012, 0.005], [x, 0.2, z + 0.078], c.main, { tile: "concrete" }));
      }
    }
  for (const x of [-0.22, 0.22]) {
    parts.push(box([0.42, 0.12, 0.3], [x, 0.58, 0], shade(c.main, 0.97), { rot: [0, ((x > 0 ? 1 : -1) * 0.05), 0], tile: "concrete" }));
    parts.push(box([0.4, 0.03, 0.26], [x, 0.655, 0], c.main, { rot: [0, ((x > 0 ? 1 : -1) * 0.05), 0], tile: "concrete" }));
    parts.push(box([0.12, 0.124, 0.304], [x, 0.58, 0], blue, { rot: [0, ((x > 0 ? 1 : -1) * 0.05), 0], tile: "concrete" }));
  }
  return parts;
};

/** Hazır harç: üç harç çuvalı (yeşil bant) + harç kovası ve mala. */
const hazirHarc: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const green = COL.labelGreen;
  for (const s of [-1, 1]) bag(parts, [-0.17, 0, s * 0.145], 0.5, 0.27, true, c.main, green);
  bag(parts, [-0.17, 0.135, 0], 0.5, 0.27, false, shade(c.main, 1.04), green);
  // Kova: geniş ağızlı, içinde harç, kulp ve mala.
  const bx = 0.33,
    bz = 0.02;
  parts.push(cone([0.34, 0.34, 0.34], [bx, 0.17, bz], COL.plasticBlack, { taper: 0.8, rot: [PI, 0, 0], tile: "concrete" }));
  parts.push(cyl([0.37, 0.025, 0.37], [bx, 0.34, bz], COL.plasticBlack, { tile: "concrete" }));
  parts.push(cyl([0.32, 0.01, 0.32], [bx, 0.345, bz], c.main, { tile: "concrete" }));
  for (const s of [-1, 1]) parts.push(box([0.012, 0.15, 0.012], [bx + s * 0.18, 0.4, bz], COL.steel, { tile: "steel" }));
  parts.push(box([0.372, 0.012, 0.012], [bx, 0.48, bz], COL.steel, { tile: "steel" }));
  parts.push(box([0.12, 0.17, 0.006], [bx - 0.04, 0.45, bz + 0.03], COL.steel, { rot: [0.3, 0.4, 0.15], tile: "steel" }));
  parts.push(box([0.026, 0.1, 0.026], [bx - 0.05, 0.56, bz + 0.08], COL.woodDark, { rot: [0.3, 0.4, 0.15], tile: "wood" }));
  return parts;
};

/** Yalıtım levhası: sarı XPS levhalar (dil-geçme kenar, kabartma çizgi), streç çember ve etiket. */
const yalitimLevhasi: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const n = 6,
    T = 0.06,
    W = 0.9,
    D = 0.6;
  for (let i = 0; i < n; i++) {
    const ox = ((i * 3) % 4) * 0.004 - 0.006;
    parts.push(box([W, T - 0.002, D], [ox, T / 2 + i * T, 0], i % 2 ? shade(c.main, 0.97) : c.main, { tile: "concrete" }));
    parts.push(box([W, T * 0.45, 0.014], [ox, T / 2 + i * T, D / 2 + 0.006], shade(c.main, 0.9), { tile: "concrete" }));
  }
  const top = n * T;
  for (let k = -2; k <= 2; k++) parts.push(box([W - 0.04, 0.002, 0.008], [0, top + 0.001, k * 0.11], shade(c.main, 0.85), { tile: "concrete" }));
  for (const x of [-0.27, 0.27]) {
    parts.push(box([0.09, 0.004, D + 0.02], [x, top + 0.002, 0], "#e6eef1", { tile: "concrete" }));
    for (const z of [-1, 1]) parts.push(box([0.09, top, 0.006], [x, top / 2, z * (D / 2 + 0.01)], "#e6eef1", { tile: "concrete" }));
  }
  parts.push(box([0.3, 0.1, 0.006], [0, top * 0.6, D / 2 + 0.016], COL.labelBlue, { tile: "concrete" }));
  parts.push(box([0.22, 0.016, 0.008], [0, top * 0.6 + 0.012, D / 2 + 0.017], COL.paper, { tile: "concrete" }));
  return parts;
};

/** Cephe boyası: iki beyaz plastik kova (renkli kapak, kulp, renk örnekli etiket) + boya merdanesi. */
const cepheBoyasi: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const bucket = (cx: number, cz: number, R: number, H: number, lid: string) => {
    parts.push(cone([2 * R, H, 2 * R], [cx, H / 2, cz], c.main, { taper: 0.84, rot: [PI, 0, 0], tile: "concrete" }));
    parts.push(cyl([2 * R * 0.96, H * 0.38, 2 * R * 0.96], [cx, H * 0.52, cz], COL.paper, { tile: "concrete" }));
    parts.push(box([R * 0.9, H * 0.22, 0.006], [cx, H * 0.52, cz + R * 0.96 + 0.004], lid, { tile: "concrete" }));
    parts.push(cyl([2 * R + 0.03, 0.045, 2 * R + 0.03], [cx, H + 0.0, cz], lid, { tile: "concrete" }));
    parts.push(cyl([2 * R - 0.05, 0.014, 2 * R - 0.05], [cx, H + 0.03, cz], shade(lid, 1.12), { tile: "concrete" }));
    parts.push(box([0.2, 0.015, 0.03], [cx, H + 0.045, cz], shade(lid, 0.8), { tile: "concrete" }));
    for (const s of [-1, 1]) parts.push(box([0.012, R * 1.2, 0.012], [cx + s * (R + 0.0), H + R * 0.55, cz], COL.steel, { rot: [0, 0, s * -0.08], tile: "steel" }));
    parts.push(box([2 * R, 0.012, 0.012], [cx, H + R * 1.15, cz], COL.steel, { tile: "steel" }));
  };
  bucket(-0.2, -0.12, 0.2, 0.42, "#c47d4a");
  bucket(0.25, -0.18, 0.15, 0.32, "#6fa3b8");
  // Merdane: köpük silindir, tel çerçeve, saplı.
  parts.push(cyl([0.075, 0.26, 0.075], [0.05, 0.04, 0.3], COL.fabricLight, { rot: [0, 0, PI / 2], tile: "concrete" }));
  parts.push(box([0.01, 0.01, 0.01], [0.2, 0.04, 0.3], COL.steel, { tile: "steel" }));
  parts.push(box([0.2, 0.012, 0.012], [0.28, 0.065, 0.3], COL.steel, { tile: "steel" }));
  parts.push(box([0.16, 0.034, 0.034], [0.39, 0.065, 0.3], COL.plasticBlack, { tile: "concrete" }));
  return parts;
};

/** Briket: gri boşluklu beton bloklar, iki kat (üst kat çapraz), üstte koyu boşluklar. */
const briket: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  let i = 0;
  const hole = (x: number, y: number, z: number, w: number, d: number) => parts.push(box([w, 0.004, d], [x, y + 0.002, z], DARK, { tile: "concrete" }));
  for (const z of [-0.21, 0, 0.21])
    for (const x of [-0.205, 0.205]) {
      parts.push(box([0.4, 0.2, 0.2], [x, 0.1, z], shade(c.main, 0.94 + ((i++ * 3) % 4) * 0.04), { tile: "concrete" }));
      if (z !== 0) for (const o of [-0.1, 0.1]) hole(x + o, 0.2, z, 0.14, 0.12);
    }
  for (let k = 0; k < 4; k++) {
    const x = -0.3 + k * 0.2;
    parts.push(box([0.2, 0.2, 0.4], [x, 0.3, 0], shade(c.main, 1.02 + ((i++ * 3) % 4) * 0.03), { tile: "concrete" }));
    for (const o of [-0.1, 0.1]) hole(x, 0.4, o, 0.12, 0.14);
  }
  parts.push(box([0.8, 0.012, 0.01], [0, 0.2, 0.0], shade(c.main, 0.8), { tile: "concrete" }));
  return parts;
};

/** Parke taşı: sol yanda döşenmiş 5x3 çimento kilit taşı deseni, sağda çapraz istif. */
const parkeTasi: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const tones = [shade(c.main, 1.12), c.main, shade(c.main, 0.7)];
  for (let r = 0; r < 3; r++)
    for (let q = 0; q < 5; q++) {
      const off = r % 2 ? 0.04 : 0;
      parts.push(box([0.1, 0.05, 0.24 - (r % 2 && q === 4 ? 0.1 : 0)], [-0.27 + (q - 2) * 0.106 + off, 0.025, -0.28 + r * 0.246], tones[(q + r) % 3], { tile: "concrete" }));
      // Kilit çıkıntısı (kemik biçimi tahmini).
      parts.push(box([0.05, 0.052, 0.07], [-0.27 + (q - 2) * 0.106 + off, 0.026, -0.28 + r * 0.246], shade(tones[(q + r) % 3], 0.92), { tile: "concrete" }));
    }
  for (let k = 0; k < 5; k++) {
    const alongX = k % 2 === 0;
    for (const s of [-1, 1])
      parts.push(box(alongX ? [0.24, 0.05, 0.116] : [0.116, 0.05, 0.24], [0.33, 0.025 + k * 0.052, alongX ? s * 0.06 : s * 0.06 * 0], tones[(k + (s > 0 ? 1 : 0)) % 3], { tile: "concrete" }));
  }
  return parts;
};

/** Bahçe duvarı: harç derzli sıralı bloklar, duvar başı taşları ve kare sütun (kapaklı). */
const bahceDuvari: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const L = 0.62,
    x0 = -0.16;
  parts.push(box([L, 0.5, 0.13], [x0, 0.26, 0], MORTAR, { tile: "concrete" }));
  for (let r = 0; r < 5; r++) {
    const y = 0.045 + r * 0.095;
    parts.push(box([L, 0.082, 0.14], [x0, y, 0], r % 2 ? shade(c.main, 0.95) : c.main, { tile: "concrete" }));
    const joints = r % 2 ? [-0.2, 0, 0.2] : [-0.1, 0.1];
    for (const j of joints) parts.push(box([0.01, 0.084, 0.142], [x0 + j, y, 0], MORTAR, { tile: "concrete" }));
  }
  parts.push(box([L + 0.04, 0.04, 0.2], [x0, 0.53, 0], shade(c.main, 1.12), { tile: "concrete" }));
  // Sütun.
  const px = 0.36;
  parts.push(box([0.2, 0.62, 0.2], [px, 0.31, 0], c.main, { tile: "concrete" }));
  for (let r = 0; r < 6; r++) parts.push(box([0.206, 0.01, 0.206], [px, 0.1 + r * 0.095, 0], MORTAR, { tile: "concrete" }));
  parts.push(box([0.26, 0.04, 0.26], [px, 0.64, 0], shade(c.main, 1.12), { tile: "concrete" }));
  parts.push(cone([0.26, 0.07, 0.26], [px, 0.695, 0], shade(c.main, 1.12), { taper: 0.3, tile: "concrete" }));
  return parts;
};

/** Prefabrik panel: ayakta beton duvar paneli, pencere boşluğu, üstte kaldırma halkaları, demir uçları, destek payandaları. */
const prekastPanel: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const W = 0.84,
    y0 = 0.1,
    Hh = 0.78,
    T = 0.1;
  const ww = 0.34,
    wy0 = 0.38,
    wy1 = 0.68;
  const side = (W - ww) / 2;
  parts.push(box([side, Hh, T], [-(ww / 2 + side / 2), y0 + Hh / 2, 0], c.main, { tile: "concrete" }));
  parts.push(box([side, Hh, T], [ww / 2 + side / 2, y0 + Hh / 2, 0], shade(c.main, 1.04), { tile: "concrete" }));
  parts.push(box([ww, wy0 - y0, T], [0, (y0 + wy0) / 2, 0], shade(c.main, 0.97), { tile: "concrete" }));
  parts.push(box([ww, y0 + Hh - wy1, T], [0, (wy1 + y0 + Hh) / 2, 0], c.main, { tile: "concrete" }));
  parts.push(box([ww, wy1 - wy0, 0.01], [0, (wy0 + wy1) / 2, -0.04], DARK, { tile: "concrete" }));
  for (const [yy, hh] of [[wy0 - 0.008, 0.016], [wy1 + 0.008, 0.016]] as [number, number][]) parts.push(box([ww + 0.03, hh, T + 0.004], [0, yy, 0], shade(c.main, 0.78), { tile: "concrete" }));
  for (const s of [-1, 1]) parts.push(box([0.016, wy1 - wy0 + 0.03, T + 0.004], [s * (ww / 2 + 0.008), (wy0 + wy1) / 2, 0], shade(c.main, 0.78), { tile: "concrete" }));
  // Kalıp derzleri (yüzeyde yatay çizgiler).
  for (const y of [0.2, 0.8]) parts.push(box([W - 0.01, 0.006, 0.004], [0, y, T / 2 + 0.001], shade(c.main, 0.78), { tile: "concrete" }));
  // Kaldırma halkaları (üstte).
  for (const x of [-0.26, 0.26]) {
    parts.push(box([0.07, 0.016, 0.05], [x, y0 + Hh + 0.008, 0], COL.steelDark, { tile: "steel" }));
    for (const o of [-0.03, 0.03]) parts.push(box([0.012, 0.07, 0.012], [x + o, y0 + Hh + 0.045, 0], COL.steel, { tile: "steel" }));
    parts.push(box([0.072, 0.012, 0.012], [x, y0 + Hh + 0.08, 0], COL.steel, { tile: "steel" }));
  }
  // Demir uçları (yan kenar ve üst).
  for (const y of [0.25, 0.5, 0.75]) {
    parts.push(cyl([0.02, 0.1, 0.02], [W / 2 + 0.04, y, 0.0], COL.steelDark, { rot: [0, 0, PI / 2], tile: "steel" }));
    parts.push(cyl([0.02, 0.1, 0.02], [-W / 2 - 0.04, y + 0.04, 0.0], COL.steelDark, { rot: [0, 0, PI / 2], tile: "steel" }));
  }
  // Payandalar ve ayak blokları.
  for (const x of [-0.3, 0.3]) {
    parts.push(box([0.03, 0.6, 0.03], [x, 0.31, -0.18], COL.steelDark, { rot: [0.42, 0, 0], tile: "steel" }));
    parts.push(box([0.06, 0.04, 0.12], [x, 0.02, -0.27], COL.steelDark, { tile: "steel" }));
    parts.push(box([0.09, 0.1, 0.12], [x, 0.05, 0.0], shade(c.main, 0.8), { tile: "concrete" }));
  }
  return parts.map((p) => ({ ...p, at: [p.at[0], p.at[1], p.at[2] + 0.1] as V3 }));
};

/** Tuğla: delikli kırmızı tuğlaların çapraz istifi (üstte 3 delik), 4 kat. */
const tugla: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  let i = 0;
  const lx = 0.3,
    th = 0.09,
    wd = 0.145;
  for (let k = 0; k < 4; k++) {
    const alongX = k % 2 === 0;
    const y = th / 2 + k * (th + 0.002);
    const cells: [number, number][] = [];
    if (alongX) for (const x of [-0.152, 0.152]) for (const z of [-0.15, 0, 0.15]) cells.push([x, z]);
    else for (const x of [-0.15, 0, 0.15]) for (const z of [-0.152, 0.152]) cells.push([x, z]);
    for (const [x, z] of cells) {
      parts.push(box(alongX ? [lx, th, wd] : [wd, th, lx], [x, y, z], shade(c.main, 0.9 + ((i * 7) % 5) * 0.05), { tile: "concrete" }));
      i++;
      if (k === 3)
        for (const o of [-0.09, 0, 0.09]) parts.push(box([0.034, 0.004, 0.034], [x + (alongX ? o : 0), y + th / 2 + 0.002, z + (alongX ? 0 : o)], DARK, { tile: "concrete" }));
    }
  }
  return parts;
};

/** Kiremit: eğimli kiremit parçası; 4 sıra üst üste binen, tepeli (S) toprak rengi kiremitler. */
const kiremit: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const th = 0.4;
  const sn = Math.sin(th),
    cs = Math.cos(th);
  const place = (x: number, yl: number, zl: number): V3 => [x, 0.2 + yl * cs - zl * sn, yl * sn + zl * cs];
  // Arka destek ve yan kızaklar.
  for (let k = 0; k < 4; k++)
    for (let q = 0; q < 5; q++) {
      const yl = (3 - k) * 0.013 + 0.02;
      const zl = -0.3 + k * 0.2;
      const x = (q - 2) * 0.158;
      const col = (k + q) % 2 ? shade(c.main, 0.93) : c.main;
      parts.push(box([0.15, 0.014, 0.26], place(x, yl, zl), col, { rot: [th, 0, 0], tile: "concrete" }));
      parts.push(cyl([0.1, 0.26, 0.05], place(x + 0.002, yl + 0.012, zl), shade(col, 1.12), { rot: [PI / 2 + th, 0, 0], tile: "concrete" }));
    }
  for (const x of [-0.3, 0.3]) parts.push(box([0.05, 0.36, 0.05], [x, 0.18, -0.31], COL.woodDark, { tile: "wood" }));
  return parts;
};

/** Seramik karo: kartonda karo yığını + öne yaslanmış üç krem karo, mavi motifli. */
const seramikKaro: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const blue = "#2f5f9a";
  // Karton kutu (sağ arkada).
  const bx = -0.2,
    bz = -0.14;
  parts.push(box([0.5, 0.18, 0.5], [bx, 0.09, bz], COL.cardboard, { tile: "concrete" }));
  for (const [i, y] of [0.19, 0.206].entries()) parts.push(box([0.46, 0.014, 0.46], [bx, y, bz], i ? shade(c.main, 1.02) : shade(c.main, 0.94), { tile: "concrete" }));
  parts.push(box([0.2, 0.002, 0.2], [bx, 0.214, bz], blue, { rot: [0, PI / 4, 0], tile: "concrete" }));
  parts.push(box([0.12, 0.003, 0.12], [bx, 0.2155, bz], c.main, { rot: [0, PI / 4, 0], tile: "concrete" }));
  parts.push(box([0.3, 0.07, 0.003], [bx, 0.1, bz + 0.252], COL.paper, { tile: "concrete" }));
  parts.push(box([0.3, 0.02, 0.004], [bx, 0.12, bz + 0.253], blue, { tile: "concrete" }));
  // Öne yaslı karolar.
  const lean = (x: number, z: number, a: number, k: number) => {
    const w = 0.34,
      h = 0.34,
      t = 0.012;
    const cy = (h / 2) * Math.cos(a) + 0.005,
      cz = z - (h / 2) * Math.sin(a);
    parts.push(box([w, h, t], [x, cy, cz], k ? c.main : shade(c.main, 0.97), { rot: [-a, 0, 0], tile: "concrete" }));
    const n: V3 = [0, Math.sin(a), Math.cos(a)];
    const o = (u: number, v: number, dn: number): V3 => [x + u, cy + v * Math.cos(a) + n[1] * dn, cz - v * Math.sin(a) + n[2] * dn];
    if (k === 2) {
      parts.push(box([0.2, 0.2, 0.003], o(0, 0, 0.008), blue, { rot: [-a, 0, PI / 4], tile: "concrete" }));
      parts.push(box([0.13, 0.13, 0.004], o(0, 0, 0.0095), c.main, { rot: [-a, 0, PI / 4], tile: "concrete" }));
      parts.push(box([0.06, 0.06, 0.005], o(0, 0, 0.011), blue, { rot: [-a, 0, PI / 4], tile: "concrete" }));
      for (const u of [-1, 1]) for (const v of [-1, 1]) parts.push(box([0.05, 0.05, 0.003], o(u * 0.115, v * 0.115, 0.008), blue, { rot: [-a, 0, 0], tile: "concrete" }));
    } else {
      for (const u of [-1, 1]) for (const v of [-1, 1]) parts.push(box([0.07, 0.07, 0.003], o(u * 0.1, v * 0.1, 0.008), blue, { rot: [-a, 0, PI / 4], tile: "concrete" }));
    }
  };
  lean(0.26, 0.24, 0.38, 0);
  lean(0.22, 0.3, 0.28, 1);
  lean(0.18, 0.36, 0.17, 2);
  return parts;
};

/** Lavabo: beyaz parlak seramik; ayaklı gövde, oval çanak, krom batarya ve gider. */
const lavabo: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const top = 0.82;
  parts.push(box([0.3, 0.04, 0.28], [0, 0.02, 0.03], shade(c.main, 0.96), { tile: "concrete" }));
  parts.push(cone([0.22, 0.58, 0.18], [0, 0.33, 0.01], c.main, { taper: 0.8, tile: "concrete" }));
  parts.push(cone([0.28, 0.1, 0.24], [0, 0.62, 0.02], shade(c.main, 0.98), { taper: 1, tile: "concrete" }));
  // Çanak gövdesi: arka düz, ön yuvarlak.
  parts.push(box([0.62, 0.16, 0.34], [0, top - 0.08, -0.04], c.main, { tile: "concrete" }));
  parts.push(cyl([0.62, 0.16, 0.18], [0, top - 0.08, 0.13], c.main, { tile: "concrete" }));
  parts.push(box([0.64, 0.05, 0.05], [0, top + 0.02, -0.2], c.main, { tile: "concrete" }));
  // Kenar çerçevesi ve çanak tabanı.
  parts.push(box([0.64, 0.02, 0.04], [0, top + 0.01, -0.16], shade(c.main, 1.02), { tile: "concrete" }));
  parts.push(box([0.03, 0.02, 0.3], [-0.3, top + 0.01, 0.0], shade(c.main, 1.02), { tile: "concrete" }));
  parts.push(box([0.03, 0.02, 0.3], [0.3, top + 0.01, 0.0], shade(c.main, 1.02), { tile: "concrete" }));
  parts.push(cyl([0.56, 0.02, 0.32], [0, top + 0.005, 0.04], shade(c.main, 0.91), { tile: "concrete" }));
  parts.push(cyl([0.05, 0.004, 0.05], [0, top + 0.016, 0.04], COL.chrome, { tile: "steel" }));
  parts.push(cyl([0.025, 0.006, 0.025], [0, top + 0.018, 0.04], DARK, { tile: "steel" }));
  // Batarya.
  parts.push(cyl([0.06, 0.03, 0.06], [0, top + 0.06, -0.15], COL.chrome, { tile: "steel" }));
  parts.push(cyl([0.04, 0.1, 0.04], [0, top + 0.12, -0.15], COL.chrome, { tile: "steel" }));
  parts.push(box([0.034, 0.03, 0.16], [0, top + 0.16, -0.08], COL.chrome, { tile: "steel" }));
  parts.push(cyl([0.03, 0.03, 0.03], [0, top + 0.145, -0.01], COL.chrome, { tile: "steel" }));
  for (const s of [-1, 1]) {
    parts.push(cyl([0.03, 0.03, 0.03], [s * 0.1, top + 0.055, -0.16], COL.chrome, { tile: "steel" }));
    parts.push(box([0.07, 0.016, 0.02], [s * 0.1 + s * 0.03, top + 0.085, -0.16], s > 0 ? COL.labelRed : COL.labelBlue, { tile: "steel" }));
  }
  return parts;
};

/** Cam kavanoz: karton ayırıcılı tepside 6 geniş, alçak, boş cam kavanoz (dişli boyun halkası, kapaksız, cam tonu). */
const camKavanoz: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const tint = shade(COL.glass, 0.92);
  // Karton tepsi: taban, dış duvarlar, ayırıcı ızgara.
  const TH = 0.1;
  parts.push(box([0.86, 0.012, 0.6], [0, 0.006, 0], COL.cardboard, { tile: "concrete", tag: "cardboardTray" }));
  for (const s of [-1, 1]) {
    parts.push(box([0.86, TH, 0.012], [0, TH / 2, s * 0.294], shade(COL.cardboard, 0.92), { tile: "concrete", tag: "cardboardTray" }));
    parts.push(box([0.012, TH, 0.6], [s * 0.424, TH / 2, 0], shade(COL.cardboard, 0.92), { tile: "concrete", tag: "cardboardTray" }));
  }
  for (const x of [-0.14, 0.14]) parts.push(box([0.008, TH, 0.58], [x, TH / 2, 0], shade(COL.cardboard, 1.06), { tile: "concrete", tag: "divider" }));
  parts.push(box([0.84, TH, 0.008], [0, TH / 2, 0], shade(COL.cardboard, 1.06), { tile: "concrete", tag: "divider" }));
  const jar = (x: number, z: number, k: number) => {
    const col = k % 2 ? shade(tint, 0.96) : tint;
    parts.push(cyl([0.27, 0.11, 0.27], [x, 0.012 + 0.055, z], col, { tile: "steel", tag: "jar" }));
    parts.push(cone([0.27, 0.035, 0.27], [x, 0.012 + 0.1275, z], col, { taper: 0.66, tile: "steel", tag: "jar" }));
    parts.push(cyl([0.18, 0.03, 0.18], [x, 0.012 + 0.16, z], shade(c.main, 1.0), { tile: "steel", tag: "jar" }));
    parts.push(cyl([0.205, 0.016, 0.205], [x, 0.012 + 0.172, z], COL.chrome, { tile: "steel", tag: "thread" }));
    parts.push(box([0.12, 0.006, 0.12], [x, 0.012 + 0.182, z], COL.steelDark, { tile: "steel", tag: "jar" }));
  };
  let k = 0;
  for (const x of [-0.28, 0, 0.28]) for (const z of [-0.15, 0.15]) jar(x, z, k++);
  return parts;
};

/** Düz cam: A-çerçeveli rafta hafif eğik duran 6 şeffaf-yeşilimsi cam levha. */
const duzCam: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const lean = 0.2;
  const sn = Math.sin(lean),
    cs = Math.cos(lean);
  const H = 0.74;
  // Raf: taban kızak + iki uç dikme (A çerçeve).
  parts.push(box([0.94, 0.04, 0.1], [0, 0.02, 0.1], COL.steelDark, { tile: "steel" }));
  parts.push(box([0.94, 0.04, 0.1], [0, 0.02, -0.15], COL.steelDark, { tile: "steel" }));
  for (const x of [-0.45, 0.45]) {
    parts.push(box([0.04, 0.04, 0.46], [x, 0.04, -0.02], COL.steelDark, { tile: "steel" }));
    parts.push(box([0.04, 0.5, 0.04], [x, 0.3, -0.27], COL.steelDark, { rot: [-0.45, 0, 0], tile: "steel" }));
  }
  parts.push(box([0.94, 0.03, 0.03], [0, 0.55, -0.32], COL.steelDark, { tile: "steel" }));
  for (let i = 0; i < 6; i++) {
    const z0 = 0.15 - i * 0.05;
    const cy = 0.07 + (H / 2) * cs,
      cz = z0 - (H / 2) * sn;
    parts.push(box([0.86, H, 0.012], [0, cy, cz], i % 2 ? shade(c.main, 0.95) : c.main, { rot: [-lean, 0, 0], tile: "steel" }));
    parts.push(box([0.862, 0.008, 0.016], [0, cy + (H / 2) * cs, cz - (H / 2) * sn], "#6fae9a", { rot: [-lean, 0, 0], tile: "steel" }));
    parts.push(box([0.01, H, 0.016], [-0.43, cy, cz], "#6fae9a", { rot: [-lean, 0, 0], tile: "steel" }));
    parts.push(box([0.01, H, 0.016], [0.43, cy, cz], "#6fae9a", { rot: [-lean, 0, 0], tile: "steel" }));
  }
  return parts.map((p) => ({ ...p, at: [p.at[0], p.at[1], p.at[2] + 0.09] as V3 }));
};

/** Temperli cam: yatay yığın, yuvarlak köşeli, delikli levhalar; damga köşede. */
const temperliCam: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const W = 0.72,
    D = 0.52,
    t = 0.014,
    r = 0.045;
  const rrect = (y: number, ox: number, oz: number, col: string) => {
    parts.push(box([W - 2 * r, t, D], [ox, y, oz], col, { tile: "steel" }));
    parts.push(box([W, t, D - 2 * r], [ox, y, oz], col, { tile: "steel" }));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(cyl([2 * r, t, 2 * r], [ox + sx * (W / 2 - r), y, oz + sz * (D / 2 - r)], col, { tile: "steel" }));
  };
  for (let i = 0; i < 3; i++) {
    const y = 0.03 + i * 0.03;
    rrect(y, ((i * 3) % 4) * 0.008 - 0.012, ((i * 5) % 3) * 0.008 - 0.008, i % 2 ? shade(c.main, 0.9) : shade(c.main, 1.05));
    for (const s of [-1, 1]) parts.push(box([0.02, 0.014, D - 0.02], [s * 0.2, y - 0.0, 0.0], COL.rubber, { tile: "concrete" }));
  }
  const ytop = 0.03 + 3 * 0.03;
  rrect(ytop, 0, 0, shade(c.main, 1.12));
  const yy = ytop + t / 2 + 0.002;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(cyl([0.04, 0.003, 0.04], [sx * (W / 2 - 0.09), yy, sz * (D / 2 - 0.09)], DARK, { tile: "steel" }));
  parts.push(cyl([0.06, 0.003, 0.06], [0, yy, 0.0], DARK, { tile: "steel" }));
  parts.push(box([0.1, 0.003, 0.045], [W / 2 - 0.1, yy, D / 2 - 0.04], COL.paper, { tile: "concrete" }));
  parts.push(box([0.07, 0.004, 0.008], [W / 2 - 0.1, yy + 0.001, D / 2 - 0.05], DARK, { tile: "concrete" }));
  parts.push(box([0.07, 0.004, 0.008], [W / 2 - 0.1, yy + 0.001, D / 2 - 0.03], DARK, { tile: "concrete" }));
  return parts;
};

/** PVC pencere: beyaz çerçeve, iki kanat (sol sabit, sağ açılır, kol), cam, denizlik. */
const pvcPencere: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const W = 0.8,
    H = 0.86,
    y0 = 0.07,
    T = 0.08,
    f = 0.06;
  // Dış kasa.
  for (const s of [-1, 1]) parts.push(box([f, H, T], [s * (W / 2 - f / 2), y0 + H / 2, 0], c.main, { tile: "concrete" }));
  parts.push(box([W, f, T], [0, y0 + H - f / 2, 0], c.main, { tile: "concrete" }));
  parts.push(box([W, f, T], [0, y0 + f / 2, 0], c.main, { tile: "concrete" }));
  parts.push(box([0.03, H - 2 * f, T], [0, y0 + H / 2, 0], shade(c.main, 0.97), { tile: "concrete" }));
  // Kanat çerçeveleri ve camlar.
  const iw = (W - 2 * f - 0.03) / 2,
    ih = H - 2 * f;
  for (const s of [-1, 1]) {
    const cx = s * (0.015 + iw / 2);
    const cy = y0 + H / 2;
    for (const t of [-1, 1]) {
      parts.push(box([iw, 0.04, 0.06], [cx, cy + t * (ih / 2 - 0.02), 0.01], shade(c.main, 1.02), { tile: "concrete" }));
      parts.push(box([0.04, ih - 0.08, 0.06], [cx + t * (iw / 2 - 0.02), cy, 0.01], shade(c.main, 1.02), { tile: "concrete" }));
    }
    parts.push(box([iw - 0.07, ih - 0.07, 0.012], [cx, cy, 0.008], COL.glass, { tile: "steel" }));
    parts.push(box([0.03, ih - 0.2, 0.014], [cx - 0.06, cy + 0.03, 0.01], "#e3f2f8", { rot: [0, 0, 0.35], tile: "steel" }));
    parts.push(box([0.016, ih - 0.28, 0.014], [cx - 0.0, cy + 0.03, 0.01], "#e3f2f8", { rot: [0, 0, 0.35], tile: "steel" }));
  }
  // Kol (sağ kanat, kenar tarafı) ve menteşeler.
  parts.push(box([0.035, 0.012, 0.015], [0.31, y0 + H / 2 - 0.02, 0.05], COL.chrome, { tile: "steel" }));
  parts.push(box([0.012, 0.09, 0.016], [0.31, y0 + H / 2 - 0.06, 0.056], COL.chrome, { tile: "steel" }));
  for (const y of [0.25, 0.75]) parts.push(box([0.016, 0.06, 0.02], [0.0 + 0.02 + 0.0, y0 + y * H, 0.04], COL.steel, { tile: "steel" }));
  // Dış ve iç denizlik.
  parts.push(box([W + 0.1, 0.03, 0.17], [0, y0 - 0.015 + 0.0, 0.045], COL.plasticWhite, { tile: "concrete" }));
  parts.push(box([W + 0.1, 0.035, 0.03], [0, y0 - 0.0175, 0.14], shade(c.main, 0.95), { tile: "concrete" }));
  return parts.map((p) => ({ ...p, at: [p.at[0], p.at[1], p.at[2] - 0.03] as V3 }));
};

/** Oto camı: bombeli üçgen parçalı ön cam, siyah serigrafi bant, bandı ve duran raf. */
const otoCami: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const lean = 0.3;
  const sn = Math.sin(lean),
    cs = Math.cos(lean);
  const Hh = 0.52;
  const glass = (z0: number, tint: boolean) => {
    const cy = 0.1 + (Hh / 2) * cs;
    const at = (x: number, y: number, dz = 0): V3 => [x, 0.1 + y * cs, z0 - y * sn + dz * cs];
    const rot = (ry: number, rz: number): V3 => [-lean, ry, rz];
    void cy;
    parts.push(box([0.6, Hh, 0.012], at(0, Hh / 2), c.main, { rot: rot(0, 0), tile: "steel" }));
    for (const s of [-1, 1]) {
      parts.push(box([0.2, Hh, 0.012], at(s * 0.35, Hh / 2 - 0.02), c.main, { rot: rot(s * 0.0, -s * 0.11), tile: "steel" }));
      parts.push(box([0.034, Hh + 0.01, 0.014], at(s * 0.435, Hh / 2 - 0.0, 0.002), DARK, { rot: rot(0, -s * 0.11), tile: "steel" }));
    }
    parts.push(box([0.88, 0.045, 0.014], at(0, 0.0225, 0.002), DARK, { rot: rot(0, 0), tile: "steel" }));
    parts.push(box([0.76, 0.045, 0.014], at(0, Hh - 0.0225, 0.002), DARK, { rot: rot(0, 0), tile: "steel" }));
    if (tint) parts.push(box([0.7, 0.08, 0.014], at(0, Hh - 0.1, 0.0), "#2c4a5e", { rot: rot(0, 0), tile: "steel" }));
    // Ayna arkası siyah nokta alanı.
    parts.push(box([0.1, 0.07, 0.016], at(0, Hh - 0.06, 0.003), DARK, { rot: rot(0, 0), tile: "steel" }));
  };
  // Raf: iki ayak, taban kızak, destek çubuğu, lastik pedleri.
  parts.push(box([0.9, 0.04, 0.12], [0, 0.02, 0.2], COL.steelDark, { tile: "steel" }));
  parts.push(box([0.9, 0.04, 0.12], [0, 0.02, -0.2], COL.steelDark, { tile: "steel" }));
  for (const x of [-0.43, 0.43]) {
    parts.push(box([0.04, 0.04, 0.5], [x, 0.04, 0.0], COL.steelDark, { tile: "steel" }));
    parts.push(box([0.04, 0.5, 0.04], [x, 0.3, -0.26], COL.steelDark, { rot: [-0.2, 0, 0], tile: "steel" }));
  }
  parts.push(box([0.9, 0.03, 0.03], [0, 0.52, -0.33], COL.steelDark, { tile: "steel" }));
  glass(0.06, false);
  glass(-0.04, true);
  for (const x of [-0.3, 0.3]) parts.push(box([0.08, 0.05, 0.03], [x, 0.06, 0.1], COL.rubber, { tile: "concrete" }));
  void sn;
  return parts;
};

export const MODELS: Record<string, ModelFn> = {
  cimento,
  kum,
  kil,
  soda,
  "hazir-harc": hazirHarc,
  "yalitim-levhasi": yalitimLevhasi,
  "cephe-boyasi": cepheBoyasi,
  briket,
  "parke-tasi": parkeTasi,
  "bahce-duvari": bahceDuvari,
  "prekast-panel": prekastPanel,
  tugla,
  kiremit,
  "seramik-karo": seramikKaro,
  lavabo,
  "cam-kavanoz": camKavanoz,
  "duz-cam": duzCam,
  "temperli-cam": temperliCam,
  "pvc-pencere": pvcPencere,
  "oto-cami": otoCami,
};

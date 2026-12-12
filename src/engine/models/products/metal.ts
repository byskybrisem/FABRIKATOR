// metal kolu ürün modelleri (docs/PRODUCT_MODELS.md). Birim metre, taban y=0, ön yüz +z.
import { box, COL, cone, cyl, shade, tor, type ModelFn, type PartSpec } from "./kit.ts";

const PI = Math.PI;
const DARK = "#14171a";
const RUST = "#6e5a4a";

/** x ekseninde uzanan silindir (çap, boy). */
const cylX = (d: number, len: number, at: [number, number, number], color: string, tile: "steel" | "concrete" = "steel", tag?: string) =>
  cyl([d, len, d], at, color, { rot: [0, 0, PI / 2], tile, tag });

/** Eksen x yönünde altıgen prizma (3 kutu, 60° arayla); F = yüzler arası, h = eksen boyu. */
function hexX(F: number, h: number, at: [number, number, number], color: string): PartSpec[] {
  return [0, 1, 2].map((k) => box([h, F, F * 0.577], at, color, { rot: [(k * PI) / 3, 0, 0], tile: "steel" }));
}
/** Eksen y yönünde altıgen prizma. */
function hexY(F: number, h: number, at: [number, number, number], color: string): PartSpec[] {
  return [0, 1, 2].map((k) => box([F, h, F * 0.577], at, color, { rot: [0, (k * PI) / 3, 0], tile: "steel" }));
}

/** Çelik sac: 14 levha (hafif kaymış), alt kızaklar, 2 çelik çember bant, etiket. */
const celikSac: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const W = 0.88,
    D = 0.6,
    T = 0.02,
    n = 14;
  for (const x of [-0.3, 0.3]) parts.push(box([0.07, 0.04, D + 0.06], [x, 0.02, 0], COL.steelDark, { tile: "steel" }));
  for (let i = 0; i < n; i++) {
    const ox = ((i * 7) % 5) * 0.004 - 0.008,
      oz = ((i * 3) % 4) * 0.004 - 0.006;
    parts.push(box([W, T - 0.002, D], [ox, 0.04 + T / 2 + i * T, oz], i % 2 ? shade(c.main, 1.1) : c.main, { tile: "steel" }));
  }
  const top = 0.04 + n * T;
  for (const x of [-0.28, 0.24]) {
    parts.push(box([0.035, 0.006, D + 0.02], [x, top + 0.003, 0], COL.steelDark, { tile: "steel" }));
    for (const z of [-1, 1]) parts.push(box([0.035, n * T + 0.01, 0.008], [x, 0.04 + (n * T) / 2, z * (D / 2 + 0.006)], COL.steelDark, { tile: "steel" }));
    parts.push(box([0.05, 0.03, 0.012], [x, top - 0.1, D / 2 + 0.012], COL.chrome, { tile: "steel" }));
  }
  parts.push(box([0.22, 0.09, 0.006], [0, 0.04 + n * T * 0.5, D / 2 + 0.004], COL.paper, { tile: "concrete" }));
  parts.push(box([0.22, 0.02, 0.008], [0, 0.04 + n * T * 0.5 + 0.02, D / 2 + 0.005], COL.labelRed, { tile: "concrete" }));
  return parts;
};

/** Alaşım kütük: piramit dizilmiş 6 uzun yuvarlak kütük, parlak kesik uçlar. */
const alasimKutuk: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const d = 0.2,
    L = 0.86;
  const rows: [number, number][] = [
    [-0.2, 0.1],
    [0, 0.1],
    [0.2, 0.1],
    [-0.1, 0.273],
    [0.1, 0.273],
    [0, 0.446],
  ];
  rows.forEach(([z, y], i) => {
    parts.push(cylX(d, L, [0, y, z], i % 2 ? shade(c.main, 0.93) : c.main));
    for (const s of [-1, 1]) parts.push(cylX(d * 0.92, 0.012, [s * (L / 2 + 0.002), y, z], COL.chrome));
  });
  return parts;
};

/** Alüminyum: çapraz istif, trapez külçeler (alt gövde + pahlı üst). */
const aluminyum: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const ingot = (x: number, y: number, z: number, alongX: boolean, k: number) => {
    const col = k % 2 ? shade(c.main, 0.94) : c.main;
    const [lw, ld] = alongX ? [0.36, 0.16] : [0.16, 0.36];
    parts.push(box([lw, 0.045, ld], [x, y + 0.0225, z], col, { tile: "steel" }));
    parts.push(box([alongX ? 0.31 : 0.12, 0.028, alongX ? 0.12 : 0.31], [x, y + 0.045 + 0.014, z], shade(col, 1.12), { tile: "steel" }));
  };
  let k = 0;
  for (let layer = 0; layer < 3; layer++) {
    const y = layer * 0.073;
    if (layer % 2 === 0) {
      for (const x of [-0.185, 0.185]) for (const z of [-0.17, 0, 0.17]) ingot(x, y, z, true, k++);
    } else {
      for (const x of [-0.255, -0.085, 0.085, 0.255]) for (const z of [-0.19, 0.19]) ingot(x, y, z, false, k++);
    }
  }
  return parts;
};

/** Çelik profil: H-kesitli IPE kirişlerden piramit demet (4-3-2), uçta sarı boya işareti. */
const celikProfil: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const L = 0.9,
    h = 0.12,
    fw = 0.1,
    tf = 0.016,
    tw = 0.014;
  const beam = (z: number, yc: number, k: number) => {
    const col = k % 2 ? shade(c.main, 1.12) : c.main;
    parts.push(box([L, h - 2 * tf, tw], [0, yc, z], col, { tile: "steel" }));
    for (const s of [-1, 1]) parts.push(box([L, tf, fw], [0, yc + s * (h / 2 - tf / 2), z], col, { tile: "steel" }));
    parts.push(box([0.006, h - 2 * tf + 0.01, tw + 0.004], [L / 2 + 0.002, yc, z], COL.gold, { tile: "concrete" }));
  };
  let k = 0;
  const layers: [number, number[]][] = [
    [0.06, [-0.173, -0.0575, 0.0575, 0.173]],
    [0.18, [-0.115, 0, 0.115]],
    [0.3, [-0.0575, 0.0575]],
  ];
  for (const [y, zs] of layers) for (const z of zs) beam(z, y, k++);
  return parts;
};

/** Metal boru: altıgen demet (2-3-2), uçta içi boş koyu halka, çember bant. */
const metalBoru: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const d = 0.2,
    L = 0.9;
  const rows: [number, number][] = [
    [-0.1, 0.1],
    [0.1, 0.1],
    [-0.2, 0.273],
    [0, 0.273],
    [0.2, 0.273],
    [-0.1, 0.446],
    [0.1, 0.446],
  ];
  rows.forEach(([z, y], i) => {
    parts.push(cylX(d, L, [0, y, z], i % 2 ? shade(c.main, 1.1) : c.main));
    parts.push(cylX(d * 0.74, 0.01, [L / 2 + 0.002, y, z], DARK));
    parts.push(cylX(d * 0.98, 0.008, [L / 2 - 0.02, y, z], shade(c.main, 0.8)));
  });
  return parts;
};

/** Çelik tel: 4 halka yığılı tel kangalı, bağ teli ve etiket. */
const celikTel: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const D = 0.76;
  for (let k = 0; k < 4; k++)
    parts.push(tor([D, D, 0.075], [0, 0.04 + k * 0.07, 0], k % 2 ? shade(c.main, 1.12) : c.main, { rot: [PI / 2, 0, 0], tube: 0.25, tile: "steel" }));
  // Bağ telleri (dış ve iç yüz).
  for (let k = 0; k < 4; k++) {
    const a = (k * PI) / 2 + PI / 4;
    for (const r of [D / 2 + 0.002, D / 2 - 0.19]) {
      parts.push(box([0.014, 0.3, 0.05], [Math.cos(a) * r, 0.145, Math.sin(a) * r], COL.plasticBlack, { rot: [0, -a, 0], tile: "concrete" }));
    }
  }
  parts.push(box([0.12, 0.003, 0.08], [0.12, 0.2965 + 0.0, 0.2], COL.paper, { tile: "concrete" }));
  return parts;
};

/** İnşaat demiri: 4-3-2 piramit, nervürlü pas renkli çubuklar, sarı uç etiketi. */
const insaatDemiri: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const d = 0.1,
    L = 0.92;
  const rows: [number[], number][] = [
    [[-0.15, -0.05, 0.05, 0.15], 0.05],
    [[-0.1, 0, 0.1], 0.1366],
    [[-0.05, 0.05], 0.2232],
  ];
  let k = 0;
  for (const [zs, y] of rows)
    for (const z of zs) {
      const col = k % 2 ? RUST : c.main;
      parts.push(cylX(d, L, [0, y, z], col));
      for (const x of [-0.33, -0.11, 0.11, 0.33]) parts.push(box([0.016, d * 1.1, d * 1.1], [x, y, z], shade(col, 0.78), { tile: "steel" }));
      k++;
    }
  parts.push(box([0.01, 0.07, 0.06], [L / 2 + 0.003, 0.2232, 0.05], COL.gold, { tile: "concrete" }));
  return parts;
};

/** Alüminyum profil: 3x3 demet, uçta T-slot kesiti, oluklu yüzler, plastik çember. */
const aluminyumProfil: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const L = 0.9,
    s = 0.1;
  for (let r = 0; r < 3; r++)
    for (let q = 0; q < 3; q++) {
      const y = s / 2 + r * s + r * 0.004,
        z = (q - 1) * (s + 0.004);
      parts.push(box([L, s, s], [0, y, z], (r + q) % 2 ? shade(c.main, 0.95) : c.main, { tile: "steel" }));
      parts.push(box([0.006, 0.072, 0.02], [L / 2 + 0.002, y, z], DARK, { tile: "steel" }));
      parts.push(box([0.006, 0.02, 0.072], [L / 2 + 0.002, y, z], DARK, { tile: "steel" }));
      parts.push(box([0.008, 0.03, 0.03], [L / 2 + 0.003, y, z], COL.chrome, { tile: "steel" }));
    }
  const top = 3 * s + 0.008;
  for (let q = 0; q < 3; q++) parts.push(box([L, 0.002, 0.018], [0, top + 0.001, (q - 1) * (s + 0.004)], DARK, { tile: "steel" }));
  for (let r = 0; r < 3; r++) parts.push(box([L, 0.018, 0.002], [0, s / 2 + r * (s + 0.004), 0.1 + 0.003], DARK, { tile: "steel" }));
  for (const x of [-0.3, 0.3]) {
    parts.push(box([0.02, 0.006, 0.33], [x, top + 0.003, 0], COL.labelBlue, { tile: "concrete" }));
    for (const z of [-1, 1]) parts.push(box([0.02, 0.31, 0.006], [x, 0.155, z * 0.168], COL.labelBlue, { tile: "concrete" }));
  }
  return parts;
};

/** Cıvata: 3 uzanmış altıgen başlı cıvata (dişli), üst üste 2 somun ve rondelalar. */
const civata: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const bolt = (z: number, F: number, d: number, L: number, h: number) => {
    const y = F / 2,
      hr = 0.43;
    parts.push(...hexX(F, h, [hr - h / 2, y, z], c.main));
    parts.push(cylX(d * 1.3, 0.012, [hr - h - 0.006, y, z], shade(c.main, 1.25)));
    parts.push(cylX(d, L, [hr - h - L / 2, y, z], shade(c.main, 1.05)));
    for (const dx of [0.06, 0.1]) parts.push(cylX(d * 1.08, 0.012, [hr - h - L + dx, y, z], shade(c.main, 1.4)));
  };
  bolt(-0.27, 0.16, 0.1, 0.56, 0.07);
  bolt(-0.1, 0.12, 0.075, 0.44, 0.055);
  bolt(0.05, 0.1, 0.06, 0.36, 0.045);
  // Somunlar (üst üste) ve rondelalar.
  const nut = (x: number, z: number, y: number) => {
    parts.push(...hexY(0.15, 0.07, [x, y + 0.035, z], shade(c.main, 1.15)));
    parts.push(cyl([0.085, 0.004, 0.085], [x, y + 0.071, z], DARK, { tile: "steel" }));
  };
  nut(-0.28, 0.29, 0);
  nut(-0.28, 0.29, 0.07);
  nut(-0.05, 0.3, 0);
  for (const [i, x] of [0.17, 0.17, 0.33].entries()) {
    const y = i === 1 ? 0.014 : 0;
    const z = 0.29;
    parts.push(cyl([0.2, 0.012, 0.2], [x, y + 0.006, z], COL.chrome, { tile: "steel" }));
    parts.push(cyl([0.095, 0.014, 0.095], [x, y + 0.006, z], DARK, { tile: "steel" }));
  }
  return parts;
};

/** Dişli: aynı düzlemde birbirine geçmiş üç düz dişli (disk + diş halkası + göbek + mil deliği). */
const disli: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const gear = (cx: number, cz: number, R: number, n: number, col: string, th: number) => {
    parts.push(cyl([2 * R, th, 2 * R], [cx, th / 2, cz], col, { tile: "steel" }));
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * PI) / n;
      parts.push(box([0.05, th, 0.044], [cx + Math.cos(a) * (R + 0.012), th / 2, cz + Math.sin(a) * (R + 0.012)], col, { rot: [0, -a, 0], tile: "steel" }));
    }
    parts.push(cyl([R * 0.7, th + 0.012, R * 0.7], [cx, th / 2 + 0.003, cz], shade(col, 0.82), { tile: "steel" }));
    parts.push(cyl([R * 0.5, th + 0.02, R * 0.5], [cx, th / 2 + 0.007, cz], COL.chrome, { tile: "steel" }));
    parts.push(cyl([R * 0.22, th + 0.024, R * 0.22], [cx, th / 2 + 0.009, cz], DARK, { tile: "steel" }));
  };
  const ox = 0.07,
    oz = -0.02;
  gear(-0.22 + ox, -0.1 + oz, 0.24, 16, c.main, 0.06);
  gear(0.17 + ox, -0.1 + oz, 0.15, 10, shade(c.main, 1.12), 0.06);
  gear(0.0615 + ox, 0.212 + oz, 0.18, 12, shade(c.main, 0.9), 0.06);
  return parts;
};

/** Teneke kutu: etiketsiz, parlak, üstü açık 6 kutu (üst kenar halkası + koyu iç). */
const tenekeKutu: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const d = 0.27,
    h = 0.3;
  for (const x of [-0.29, 0, 0.29])
    for (const z of [-0.15, 0.15]) {
      parts.push(cyl([d, h, d], [x, h / 2, z], c.main, { tile: "steel" }));
      parts.push(cyl([d + 0.016, 0.02, d + 0.016], [x, h - 0.01, z], COL.chrome, { tile: "steel" }));
      parts.push(cyl([d + 0.016, 0.02, d + 0.016], [x, 0.01, z], shade(c.main, 0.85), { tile: "steel" }));
      parts.push(cyl([d - 0.04, 0.004, d - 0.04], [x, h + 0.001, z], DARK, { tile: "steel" }));
    }
  return parts;
};

/** Yay seti: 2 helis yay (kısa eğik parçalarla sarım, tam sarımlı), büyük ve küçük. */
const yaySeti: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const spring = (cx: number, cz: number, R: number, wire: number, coils: number, seg: number, h: number, col: string) => {
    const n = coils * seg;
    const slope = Math.atan((h - wire) / (coils * 2 * PI * R));
    const chord = 2 * R * Math.sin(PI / seg) + wire * 1.1;
    for (let i = 0; i < n; i++) {
      const th = (2 * PI * (i + 0.5)) / seg;
      const y = wire / 2 + (h - wire) * ((i + 0.5) / n);
      parts.push(box([chord, wire, wire], [cx + Math.cos(th) * R, y, cz + Math.sin(th) * R], col, { rot: [0, -th - PI / 2, slope], tile: "steel", tag: "coil" }));
    }
  };
  spring(-0.22, -0.02, 0.17, 0.042, 3, 10, 0.44, c.main);
  spring(0.22, 0.04, 0.1, 0.036, 2, 12, 0.32, shade(c.main, 1.25));
  return parts;
};

/** Kaporta sacı: gri astarlı otomobil kaporta panelleri tepsiye yaslı; pencere boşluklu kapı dış kaplaması ve tekerlek kemerli ön çamurluk (her biri iki kat). */
const kaportaSaci: ModelFn = () => {
  const parts: PartSpec[] = [];
  const PRIMER = "#a3aaaf";
  const t = 0.016;
  const lean = -0.12;
  const cs = Math.cos(lean),
    sn = Math.sin(lean);
  // Yerel (x, y, z) tabandan -> dünya: arkaya hafif yaslı (x ekseninde dönme), her parça aynı eğimde.
  const P = (ox: number, oz: number, lx: number, ly: number, lz: number): [number, number, number] => [ox + lx, ly * cs - lz * sn + 0.01, oz + ly * sn + lz * cs + 0.06];
  const R: [number, number, number] = [lean, 0, 0];
  // Kapı kaplaması: omuz bölümü, üst kasa, iki sütun (pencere boşluğu açık), kulp çukuru, pres çizgisi.
  const door = (ox: number, oz: number, col: string, top: boolean) => {
    const put = (w: number, h: number, x: number, y: number, c2 = col, zz = 0, tt = t) => parts.push(box([w, h, tt], P(ox, oz, x, y, zz), c2, { rot: R, tile: "steel", tag: "door" }));
    put(0.48, 0.32, 0, 0.16);
    put(0.48, 0.045, 0, 0.5575);
    for (const sx of [-1, 1]) put(0.1, 0.2, sx * 0.19, 0.42);
    if (top) {
      put(0.07, 0.022, 0.12, 0.22, DARK, t / 2 + 0.002, 0.006);
      put(0.44, 0.008, 0, 0.3, shade(PRIMER, 1.3), t / 2 + 0.002, 0.006);
      put(0.03, 0.03, 0.25, 0.46, DARK, 0, t);
    }
  };
  door(-0.25, -0.12, shade(PRIMER, 0.78), false);
  door(-0.25, -0.06, shade(PRIMER, 0.88), false);
  door(-0.25, 0.0, PRIMER, true);
  // Ön çamurluk: kemerin üstü ve iki yanı; kemer dudağı yarım daire (küçük parçalar).
  const fender = (ox: number, oz: number, col: string, top: boolean) => {
    const put = (w: number, h: number, x: number, y: number, c2 = col, zz = 0, tt = t) => parts.push(box([w, h, tt], P(ox, oz, x, y, zz), c2, { rot: R, tile: "steel", tag: "fender" }));
    put(0.44, 0.2, 0, 0.26);
    for (const sx of [-1, 1]) put(0.09, 0.16, sx * 0.175, 0.08);
    if (top) {
      const Ra = 0.13;
      for (let i = 0; i <= 6; i++) {
        const a = (i * PI) / 6;
        const x = Math.cos(a) * Ra,
          y = Math.sin(a) * Ra;
        parts.push(box([0.07, 0.02, 0.026], P(ox, oz, x, y + 0.01, 0.018), shade(PRIMER, 0.72), { rot: [lean, 0, a - PI / 2], tile: "steel", tag: "arch" }));
      }
      put(0.4, 0.008, 0, 0.3, shade(PRIMER, 1.3), t / 2 + 0.002, 0.006);
    }
  };
  fender(0.26, -0.12, shade(PRIMER, 0.78), false);
  fender(0.26, -0.06, shade(PRIMER, 0.88), false);
  fender(0.26, 0.0, PRIMER, true);
  return parts;
};

/** Tencere seti: paslanmaz iki tencere + sos tenceresi (kapaklı) ve tava. */
const tencereSeti: ModelFn = () => {
  const parts: PartSpec[] = [];
  const Z0 = -0.04;
  const STEEL = shade(COL.steel, 0.82);
  const pot = (cx: number, cz: number, R: number, H: number, sideHandles: boolean) => {
    parts.push(cyl([2 * R, H, 2 * R], [cx, H / 2, cz], STEEL, { tile: "steel" }));
    parts.push(cyl([2 * R + 0.004, 0.05, 2 * R + 0.004], [cx, 0.025, cz], shade(STEEL, 0.78), { tile: "steel" }));
    parts.push(cyl([2 * R + 0.016, 0.014, 2 * R + 0.016], [cx, H, cz], COL.chrome, { tile: "steel" }));
    parts.push(cone([2 * R + 0.004, 0.06, 2 * R + 0.004], [cx, H + 0.037, cz], shade(STEEL, 1.05), { taper: 0.35, tile: "steel" }));
    parts.push(cyl([0.03, 0.018, 0.03], [cx, H + 0.076, cz], COL.chrome, { tile: "steel" }));
    parts.push(cyl([0.045, 0.03, 0.045], [cx, H + 0.098, cz], COL.plasticBlack, { tile: "concrete" }));
    if (sideHandles)
      for (const s of [-1, 1]) {
        parts.push(box([0.08, 0.022, 0.04], [cx + s * (R + 0.04), H - 0.05, cz], COL.plasticBlack, { tile: "concrete" }));
      }
    else parts.push(box([0.04, 0.025, 0.2], [cx, H - 0.03, cz + R + 0.1], COL.plasticBlack, { tile: "concrete" }));
  };
  pot(-0.22, -0.14 + Z0, 0.2, 0.3, true);
  pot(0.2, -0.17 + Z0, 0.16, 0.24, true);
  pot(0.2, 0.2 + Z0, 0.11, 0.15, false);
  // Tava: koyu iç, uzun sap, perçinli.
  const px = -0.2,
    pz = 0.26 + Z0;
  parts.push(cyl([0.38, 0.06, 0.38], [px, 0.03, pz], shade(STEEL, 0.9), { tile: "steel" }));
  parts.push(cyl([0.4, 0.014, 0.4], [px, 0.06, pz], COL.chrome, { tile: "steel" }));
  parts.push(cyl([0.33, 0.004, 0.33], [px, 0.059, pz], shade(STEEL, 0.55), { tile: "steel" }));
  parts.push(box([0.26, 0.026, 0.044], [px + 0.32, 0.055, pz], COL.plasticBlack, { tile: "concrete" }));
  parts.push(box([0.06, 0.012, 0.05], [px + 0.2, 0.052, pz], STEEL, { tile: "steel" }));
  return parts;
};

/** Metal raf: 4 köşebent direk (delikli), 4 raf ön kenarlı, çapraz destek, koliler ve kutular. */
const metalRaf: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const W = 0.9,
    D = 0.4,
    H = 0.95;
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      parts.push(box([0.045, H, 0.045], [x * (W / 2 - 0.0225), H / 2, z * (D / 2 - 0.0225)], c.main, { tile: "steel" }));
      parts.push(box([0.05, 0.012, 0.05], [x * (W / 2 - 0.0225), 0.006, z * (D / 2 - 0.0225)], COL.rubber, { tile: "concrete" }));
    }
  const ys = [0.12, 0.34, 0.56, 0.78];
  for (const y of ys) {
    parts.push(box([W - 0.04, 0.02, D - 0.02], [0, y, 0], shade(c.main, 1.28), { tile: "steel" }));
    parts.push(box([W - 0.04, 0.04, 0.012], [0, y + 0.01, D / 2 - 0.006], shade(c.main, 1.1), { tile: "steel" }));
  }
  for (const x of [-1, 1]) for (let i = 0; i < 6; i++) parts.push(box([0.012, 0.012, 0.004], [x * (W / 2 - 0.0225), 0.14 + i * 0.14, D / 2 - 0.0005 + 0.0005 + 0.0005], DARK, { tile: "steel" }));
  parts.push(box([W - 0.06, 0.014, 0.008], [0, 0.45, -D / 2 + 0.004], shade(c.main, 0.8), { rot: [0, 0, 0.55], tile: "steel" }));
  // Raf yükleri.
  const cb = (x: number, y: number, z: number, w: number, h: number, d: number, col: string = COL.cardboard) => {
    parts.push(box([w, h, d], [x, y + h / 2, z], col, { tile: "concrete" }));
    parts.push(box([0.04, 0.002, d + 0.002], [x, y + h + 0.001, z], shade(col, 1.25), { tile: "concrete" }));
  };
  cb(-0.22, ys[0] + 0.01, 0, 0.32, 0.2, 0.3);
  cb(0.15, ys[0] + 0.01, 0, 0.26, 0.15, 0.3);
  cb(0.34, ys[0] + 0.01, 0, 0.1, 0.1, 0.3, COL.labelBlue);
  parts.push(box([0.38, 0.13, 0.3], [-0.1, ys[1] + 0.075, 0], COL.labelBlue, { tile: "concrete" }));
  parts.push(box([0.4, 0.012, 0.3], [-0.1, ys[1] + 0.145, 0], shade(COL.labelBlue, 0.8), { tile: "concrete" }));
  cb(0.28, ys[1] + 0.01, 0, 0.22, 0.19, 0.3);
  cb(-0.28, ys[2] + 0.01, 0, 0.26, 0.17, 0.3);
  cb(0.0, ys[2] + 0.01, 0, 0.26, 0.12, 0.3);
  cb(0.3, ys[2] + 0.01, 0, 0.2, 0.15, 0.3);
  cb(-0.2, ys[3] + 0.01, 0, 0.3, 0.12, 0.3);
  parts.push(cyl([0.14, 0.17, 0.14], [0.2, ys[3] + 0.1, 0], COL.labelRed, { tile: "concrete" }));
  parts.push(cyl([0.14, 0.17, 0.14], [0.35, ys[3] + 0.1, 0], COL.labelGreen, { tile: "concrete" }));
  return parts;
};

/** Çelik kapı: ağır kasa, kabartmalı antrasit kanat, uzun boru kol, çift kilit, gözetleme, görünür menteşeler. */
const celikKapi: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const frame = shade(c.main, 0.62),
    raised = shade(c.main, 1.25),
    recess = shade(c.main, 0.72);
  for (const x of [-1, 1]) parts.push(box([0.07, 1, 0.1], [x * 0.285, 0.5, 0], frame, { tile: "steel" }));
  parts.push(box([0.64, 0.07, 0.1], [0, 0.965, 0], frame, { tile: "steel" }));
  parts.push(box([0.64, 0.014, 0.12], [0, 0.007, 0], shade(frame, 0.8), { tile: "steel" }));
  parts.push(box([0.5, 0.93, 0.07], [0, 0.48, 0.0], c.main, { tile: "steel" }));
  // Kabartmalı paneller.
  for (const y of [0.25, 0.68]) {
    const h = y > 0.5 ? 0.3 : 0.34;
    parts.push(box([0.4, h + 0.03, 0.006], [0, y, 0.036], recess, { tile: "steel" }));
    parts.push(box([0.35, h - 0.02, 0.016], [0, y, 0.043], raised, { tile: "steel" }));
    parts.push(box([0.27, h - 0.1, 0.006], [0, y, 0.053], c.main, { tile: "steel" }));
  }
  parts.push(box([0.5, 0.02, 0.012], [0, 0.465, 0.04], shade(c.main, 1.4), { tile: "steel" }));
  // Uzun boru kol (kenar tarafı) ve ana kilit.
  const hx = 0.19;
  for (const y of [0.4, 0.58]) parts.push(box([0.03, 0.03, 0.04], [hx, y, 0.06], COL.chrome, { tile: "steel" }));
  parts.push(cyl([0.03, 0.26, 0.03], [hx, 0.49, 0.085], COL.chrome, { tile: "steel" }));
  parts.push(box([0.07, 0.2, 0.012], [hx, 0.3, 0.046], COL.chrome, { tile: "steel" }));
  parts.push(cyl([0.036, 0.018, 0.036], [hx, 0.34, 0.055], COL.gold, { rot: [PI / 2, 0, 0], tile: "steel" }));
  parts.push(box([0.006, 0.026, 0.004], [hx, 0.34, 0.066], DARK, { tile: "steel" }));
  parts.push(cyl([0.036, 0.018, 0.036], [hx, 0.25, 0.055], COL.chrome, { rot: [PI / 2, 0, 0], tile: "steel" }));
  // Gözetleme ve numara plakası.
  parts.push(cyl([0.04, 0.012, 0.04], [0, 0.82, 0.045], COL.chrome, { rot: [PI / 2, 0, 0], tile: "steel" }));
  parts.push(cyl([0.016, 0.014, 0.016], [0, 0.82, 0.052], DARK, { rot: [PI / 2, 0, 0], tile: "steel" }));
  parts.push(box([0.1, 0.04, 0.006], [0, 0.89, 0.04], COL.gold, { tile: "steel" }));
  // Menteşeler (solda görünür silindirler).
  for (const y of [0.16, 0.5, 0.84]) {
    parts.push(cyl([0.035, 0.1, 0.035], [-0.262, y, 0.05], COL.chrome, { tile: "steel" }));
    parts.push(box([0.05, 0.08, 0.006], [-0.235, y, 0.042], COL.chrome, { tile: "steel" }));
  }
  return parts;
};

/** Panel radyatör: beyaz oluklu ön levha, üst ızgara, yan kapaklar, vana ve ayak/duvar braketleri. */
const panelRadyator: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const y0 = 0.08,
    H = 0.6,
    W = 0.9;
  parts.push(box([W - 0.06, H, 0.04], [0, y0 + H / 2, -0.01], shade(c.main, 0.9), { tile: "concrete" }));
  for (let i = 0; i < 13; i++)
    parts.push(box([0.034, H - 0.04, 0.03], [(i - 6) * 0.066, y0 + H / 2 - 0.01, 0.025], i % 2 ? c.main : shade(c.main, 1.02), { tile: "concrete" }));
  for (const s of [-1, 1]) parts.push(box([0.03, H, 0.09], [s * (W / 2 - 0.015), y0 + H / 2, 0.0], c.main, { tile: "concrete" }));
  parts.push(box([W, 0.016, 0.09], [0, y0 + H + 0.008, 0], shade(c.main, 0.95), { tile: "concrete" }));
  for (let i = 0; i < 13; i++) parts.push(box([0.038, 0.004, 0.06], [(i - 6) * 0.066, y0 + H + 0.018, 0], DARK, { tile: "concrete" }));
  parts.push(box([W - 0.06, 0.02, 0.08], [0, y0 + 0.01, 0.0], shade(c.main, 0.92), { tile: "concrete" }));
  // Vana (sol alt) ve hava tahliye (sağ üst).
  parts.push(cyl([0.03, 0.06, 0.03], [-W / 2 + 0.05, y0 - 0.03, 0.02], COL.chrome, { tile: "steel" }));
  parts.push(cyl([0.05, 0.05, 0.05], [-W / 2 + 0.05, y0 - 0.005, 0.02], COL.chrome, { rot: [0, 0, 0], tile: "steel" }));
  parts.push(cyl([0.04, 0.03, 0.04], [-W / 2 + 0.05, y0 - 0.05 + 0.0, 0.02], COL.plasticWhite, { rot: [PI / 2, 0, 0], tile: "concrete" }));
  parts.push(cyl([0.02, 0.02, 0.02], [W / 2 - 0.04, y0 + H + 0.03, 0.0], COL.chrome, { tile: "steel" }));
  // Ayak braketleri.
  for (const x of [-0.32, 0.32]) {
    parts.push(box([0.04, y0, 0.07], [x, y0 / 2, -0.01], COL.steelDark, { tile: "steel" }));
    parts.push(box([0.06, 0.012, 0.1], [x, 0.006, -0.01], COL.steelDark, { tile: "steel" }));
  }
  return parts;
};

/** Suay toka: ördek ağzı metal saç tokası; çelik alt çene, kemik rengi üst kapak, ortada uzun yarık, pastel noktalar. */
const suayToka: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const BODY = c.main;
  const L = 0.9,
    W0 = 0.22,
    W1 = 0.11,
    N = 4;
  const seg = L / N;
  for (let i = 0; i < N; i++) {
    const x = -L / 2 + seg * (i + 0.5);
    const w = W0 + (W1 - W0) * ((i + 0.5) / N);
    parts.push(box([seg + 0.002, 0.02, w], [x, 0.01, 0], COL.steel, { tile: "steel", tag: "jaw" }));
    parts.push(box([seg + 0.002, 0.036, w * 0.9], [x, 0.038, 0], BODY, { tile: "steel", tag: "body" }));
  }
  parts.push(cyl([W0, 0.02, W0], [-L / 2, 0.01, 0], COL.steel, { tile: "steel" }));
  parts.push(cyl([W0 * 0.9, 0.036, W0 * 0.9], [-L / 2, 0.038, 0], BODY, { tile: "steel" }));
  parts.push(cyl([W1, 0.02, W1], [L / 2, 0.01, 0], COL.steel, { tile: "steel" }));
  parts.push(cyl([W1 * 0.9, 0.036, W1 * 0.9], [L / 2, 0.038, 0], BODY, { tile: "steel" }));
  // Ortası boş uzun yarık: kabarık çerçeve ve koyu iç.
  parts.push(box([0.6, 0.006, 0.06], [0.06, 0.058, 0], shade(BODY, 1.06), { tile: "steel", tag: "slot" }));
  parts.push(box([0.56, 0.004, 0.03], [0.06, 0.061, 0], shade(BODY, 0.62), { tile: "steel", tag: "slot" }));
  // Menteşe ve yay pimi.
  parts.push(cyl([0.04, 0.27, 0.04], [-0.34, 0.03, 0], COL.steel, { rot: [PI / 2, 0, 0], tile: "steel", tag: "hinge" }));
  for (const z of [-0.14, 0.14]) parts.push(cyl([0.05, 0.016, 0.05], [-0.34, 0.03, z], COL.chrome, { rot: [PI / 2, 0, 0], tile: "steel" }));
  // Pastel noktalar (sarı, pembe, yeşil).
  const dots: [number, number, string][] = [
    [-0.42, -0.05, "#f5d64a"], [-0.36, 0.06, "#f2a0c4"], [-0.26, -0.07, "#9edfa6"], [-0.2, 0.06, "#f5d64a"],
    [-0.12, -0.05, "#f2a0c4"], [0.0, 0.05, "#9edfa6"], [0.12, -0.04, "#f5d64a"], [0.22, 0.045, "#f2a0c4"],
    [0.32, -0.035, "#9edfa6"], [0.42, 0.02, "#f5d64a"],
  ];
  for (const [x, z, col] of dots) parts.push(cyl([0.032, 0.01, 0.032], [x, 0.06, z], col, { tile: "concrete", tag: "dot" }));
  return parts;
};

export const MODELS: Record<string, ModelFn> = {
  "celik-sac": celikSac,
  "alasim-kutuk": alasimKutuk,
  aluminyum,
  "celik-profil": celikProfil,
  "metal-boru": metalBoru,
  "celik-tel": celikTel,
  "insaat-demiri": insaatDemiri,
  "aluminyum-profil": aluminyumProfil,
  civata,
  disli,
  "teneke-kutu": tenekeKutu,
  "yay-seti": yaySeti,
  "kaporta-saci": kaportaSaci,
  "tencere-seti": tencereSeti,
  "metal-raf": metalRaf,
  "celik-kapi": celikKapi,
  "panel-radyator": panelRadyator,
  "suay-toka": suayToka,
};

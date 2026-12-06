// Mobilya kolu ürün modelleri (docs/PRODUCT_MODELS.md). Birim metre, taban y=0, ön yüz +z.
import { box, COL, cone, cyl, shade, sph, tor, type ModelFn, type PartSpec } from "./kit.ts";

const PI = Math.PI;

/** Yatak: döşemeli baza + ayaklar, kalın şilte (paspas dikişli), başlık, yastıklar ve katlı pike. */
const yatak: ModelFn = (c) => {
  const fabric = "#6e7378";
  const piping = shade(c.main, 0.8);
  const parts: PartSpec[] = [];
  // Baza ve ayaklar.
  parts.push(box([0.62, 0.15, 0.88], [0, 0.135, 0.02], fabric, { tile: "concrete", tag: "base" }));
  parts.push(box([0.63, 0.012, 0.89], [0, 0.216, 0.02], shade(fabric, 1.15), { tile: "concrete", tag: "base" }));
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      parts.push(cone([0.045, 0.06, 0.045], [x * 0.27, 0.03, 0.02 + z * 0.39], COL.woodDark, { taper: 0.6, tile: "wood", tag: "base" }));
  // Şilte: gövde, yuvarlak kenar paspası, orta bant, üst dikiş çizgileri.
  parts.push(box([0.58, 0.16, 0.84], [0, 0.302, 0.02], c.main, { tile: "concrete", tag: "mattress" }));
  for (const x of [-1, 1])
    parts.push(cyl([0.04, 0.84, 0.04], [x * 0.29, 0.36, 0.02], c.main, { rot: [PI / 2, 0, 0], tile: "concrete", tag: "mattress" }));
  for (const z of [-1, 1])
    parts.push(cyl([0.04, 0.58, 0.04], [0, 0.36, 0.02 + z * 0.42], c.main, { rot: [0, 0, PI / 2], tile: "concrete", tag: "mattress" }));
  parts.push(box([0.604, 0.012, 0.864], [0, 0.3, 0.02], piping, { tile: "concrete", tag: "mattress" }));
  for (const z of [-0.22, -0.02, 0.18, 0.38])
    parts.push(box([0.56, 0.004, 0.008], [0, 0.382, z], piping, { tile: "concrete", tag: "mattress" }));
  for (const x of [-0.14, 0.14])
    parts.push(box([0.008, 0.004, 0.8], [x, 0.382, 0.02], piping, { tile: "concrete", tag: "mattress" }));
  // Başlık: döşemeli panel, ahşap üst çıta, ayak direkleri, kapitone paneller ve düğmeler.
  parts.push(box([0.66, 0.6, 0.06], [0, 0.4, -0.455], fabric, { tile: "concrete", tag: "headboard" }));
  parts.push(box([0.68, 0.035, 0.075], [0, 0.7, -0.455], COL.woodDark, { tile: "wood", tag: "headboard" }));
  for (const x of [-1, 1])
    parts.push(box([0.05, 0.1, 0.05], [x * 0.3, 0.05, -0.455], COL.woodDark, { tile: "wood", tag: "headboard" }));
  for (const x of [-0.2, 0, 0.2])
    for (const y of [0.46, 0.6])
      parts.push(box([0.17, 0.115, 0.018], [x, y, -0.419], shade(fabric, 1.3), { tile: "concrete", tag: "headboard" }));
  for (const x of [-0.1, 0.1])
    for (const y of [0.4, 0.53, 0.66])
      parts.push(box([0.022, 0.022, 0.012], [x, y, -0.41], COL.gold, { rot: [0, 0, PI / 4], tile: "steel", tag: "headboard" }));
  // Yastıklar ve katlı pike.
  for (const x of [-1, 1])
    parts.push(sph([0.27, 0.11, 0.17], [x * 0.15, 0.425, -0.32], COL.paper, { rot: [-0.18, x * 0.08, 0], tile: "concrete", tag: "pillow" }));
  parts.push(box([0.6, 0.03, 0.22], [0, 0.395, 0.3], "#5b7389", { tile: "concrete", tag: "throw" }));
  for (const z of [0.26, 0.34])
    parts.push(box([0.602, 0.032, 0.014], [0, 0.396, z], shade("#5b7389", 1.35), { tile: "concrete", tag: "throw" }));
  return parts;
};

/** İç kapı: kasa + 4 kabartmalı bölmeli kanat, krom kol/rozet/anahtar plakası, 3 menteşe. */
const icKapi: ModelFn = (c) => {
  const leaf = c.main,
    frame = c.dark,
    raised = shade(c.main, 1.14),
    recess = shade(c.main, 0.78);
  const parts: PartSpec[] = [];
  // Kasa: iki yan + üst; eşik.
  for (const x of [-1, 1]) parts.push(box([0.05, 1, 0.075], [x * 0.255, 0.5, 0], frame, { tile: "wood", tag: "frame" }));
  parts.push(box([0.56, 0.05, 0.075], [0, 0.975, 0], frame, { tile: "wood", tag: "frame" }));
  parts.push(box([0.56, 0.012, 0.1], [0, 0.006, 0], shade(frame, 0.85), { tile: "wood", tag: "frame" }));
  // Kanat ve kabartmalı bölmeler (+z yüz).
  parts.push(box([0.46, 0.95, 0.04], [0, 0.487, 0.004], leaf, { tile: "wood", tag: "leaf" }));
  for (const x of [-0.108, 0.108])
    for (const y of [0.27, 0.69]) {
      const h = y > 0.5 ? 0.3 : 0.32;
      parts.push(box([0.176, h + 0.02, 0.006], [x, y, 0.0255], recess, { tile: "wood", tag: "leaf" }));
      parts.push(box([0.14, h - 0.03, 0.014], [x, y, 0.03], raised, { tile: "wood", tag: "leaf" }));
    }
  // Kol: rozet, mil, kol, anahtar plakası.
  const hx = 0.165;
  parts.push(cyl([0.055, 0.012, 0.055], [hx, 0.47, 0.0305], COL.chrome, { rot: [PI / 2, 0, 0], tile: "steel", tag: "handle" }));
  parts.push(cyl([0.016, 0.05, 0.016], [hx, 0.47, 0.048], COL.chrome, { rot: [PI / 2, 0, 0], tile: "steel", tag: "handle" }));
  parts.push(box([0.11, 0.016, 0.016], [hx - 0.045, 0.47, 0.068], COL.chrome, { tile: "steel", tag: "handle" }));
  parts.push(cyl([0.02, 0.016, 0.02], [hx - 0.1, 0.47, 0.068], COL.chrome, { rot: [0, 0, PI / 2], tile: "steel", tag: "handle" }));
  parts.push(box([0.034, 0.09, 0.006], [hx, 0.385, 0.0285], COL.chrome, { tile: "steel", tag: "handle" }));
  parts.push(box([0.008, 0.026, 0.004], [hx, 0.385, 0.032], COL.rubber, { tile: "steel", tag: "handle" }));
  // Menteşeler: kanat kenarında üç adet.
  for (const y of [0.16, 0.48, 0.8]) {
    parts.push(cyl([0.018, 0.08, 0.018], [-0.232, y, 0.04], COL.steel, { tile: "steel", tag: "hinge" }));
    parts.push(box([0.034, 0.075, 0.004], [-0.214, y, 0.027], COL.steel, { tile: "steel", tag: "hinge" }));
  }
  return parts;
};

/** Ofis koltuğu: 5 kollu tekerlekli ayak, amortisör, kontürlü koltuk, bel destekli file arkalık, kolçaklar. */
const ofisKoltugu: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  // Yıldız ayak ve tekerlekler.
  parts.push(cyl([0.09, 0.05, 0.09], [0, 0.095, 0], COL.plasticBlack, { tile: "concrete", tag: "casters" }));
  for (let k = 0; k < 5; k++) {
    const a = (k * 2 * PI) / 5 + PI / 10;
    const ca = Math.cos(a),
      sa = Math.sin(a);
    parts.push(box([0.26, 0.03, 0.045], [ca * 0.145, 0.088, sa * 0.145], COL.steelDark, { rot: [0, -a, 0], tile: "concrete", tag: "casters" }));
    parts.push(cyl([0.022, 0.045, 0.022], [ca * 0.265, 0.062, sa * 0.265], COL.chrome, { tile: "steel", tag: "casters" }));
    parts.push(cyl([0.055, 0.028, 0.055], [ca * 0.265, 0.03, sa * 0.265], COL.rubber, { rot: [PI / 2, 0, a], tile: "concrete", tag: "casters" }));
  }
  // Amortisör.
  parts.push(cone([0.075, 0.14, 0.075], [0, 0.17, 0], COL.plasticBlack, { taper: 0.65, tile: "concrete", tag: "gasLift" }));
  parts.push(cyl([0.042, 0.2, 0.042], [0, 0.33, 0], COL.chrome, { tile: "steel", tag: "gasLift" }));
  parts.push(box([0.2, 0.045, 0.2], [0, 0.455, 0], COL.plasticBlack, { tile: "concrete", tag: "gasLift" }));
  // Koltuk: taban, minder, yan destekler, ön kavis.
  parts.push(box([0.46, 0.035, 0.46], [0, 0.495, 0], COL.plasticBlack, { tile: "concrete", tag: "seat" }));
  parts.push(box([0.46, 0.07, 0.42], [0, 0.545, -0.01], shade(c.main, 1.6), { tile: "concrete", tag: "seat" }));
  parts.push(cyl([0.07, 0.46, 0.07], [0, 0.535, 0.215], shade(c.main, 1.6), { rot: [0, 0, PI / 2], tile: "concrete", tag: "seat" }));
  for (const x of [-1, 1])
    parts.push(box([0.07, 0.085, 0.36], [x * 0.195, 0.57, -0.02], c.dark, { tile: "concrete", tag: "seat" }));
  // Arkalık: destek kolu, çerçeve, file, nervürler, bel desteği.
  parts.push(box([0.07, 0.22, 0.045], [0, 0.6, -0.245], COL.plasticBlack, { rot: [-0.18, 0, 0], tile: "concrete", tag: "backrest" }));
  parts.push(box([0.46, 0.4, 0.035], [0, 0.78, -0.29], COL.plasticBlack, { rot: [-0.15, 0, 0], tile: "concrete", tag: "backrest" }));
  parts.push(box([0.4, 0.34, 0.05], [0, 0.78, -0.272], shade(c.main, 2.6), { rot: [-0.15, 0, 0], tile: "concrete", tag: "backrest" }));
  for (const y of [0.68, 0.74, 0.8, 0.86, 0.92])
    parts.push(box([0.4, 0.008, 0.054], [0, y, -0.268 - (y - 0.78) * 0.15], c.dark, { rot: [-0.15, 0, 0], tile: "concrete", tag: "backrest" }));
  parts.push(box([0.36, 0.09, 0.05], [0, 0.66, -0.235], shade(c.main, 1.9), { rot: [-0.15, 0, 0], tile: "concrete", tag: "backrest" }));
  // Kolçaklar.
  for (const x of [-1, 1]) {
    parts.push(cyl([0.034, 0.15, 0.034], [x * 0.25, 0.595, 0.0], COL.plasticBlack, { tile: "concrete", tag: "armrest" }));
    parts.push(box([0.07, 0.035, 0.27], [x * 0.25, 0.685, -0.01], COL.plasticBlack, { tile: "concrete", tag: "armrest" }));
  }
  return parts;
};

// ---------- Yardımcılar ----------

const BOOKS = ["#a33b32", "#2f5d8a", "#d8b04a", "#3f7a4f", "#e9e2d2", "#5b3a6e", "#c4682e", "#26292b", "#7fa6b8"];

/** Silindirik kütük: x ekseninde uzanır; +x ucunda halka çizimli kesit. */
function log(z: number, y: number, len: number, d: number, bark: string): PartSpec[] {
  const R: [number, number, number] = [0, 0, PI / 2];
  const e = len / 2 + 0.003;
  return [
    cyl([d, len, d], [0, y, z], bark, { rot: R, tile: "wood", tag: "log" }),
    cyl([d * 0.92, 0.012, d * 0.92], [e, y, z], "#dcb784", { rot: R, tile: "wood", tag: "log" }),
    cyl([d * 0.6, 0.014, d * 0.6], [e, y, z], "#b98b57", { rot: R, tile: "wood", tag: "log" }),
    cyl([d * 0.26, 0.016, d * 0.26], [e, y, z], "#8d5d36", { rot: R, tile: "wood", tag: "log" }),
    cyl([d * 0.92, 0.012, d * 0.92], [-e, y, z], "#cfa874", { rot: R, tile: "wood", tag: "log" }),
  ];
}

/** Tomruk: dört kütükten piramit (3 + 2), kabuklu, kesitlerde yıllık halkalar, çelik çember. */
const tomruk: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const d = 0.27;
  [-0.27, 0, 0.27].forEach((z, i) => parts.push(...log(z, d / 2, 0.88 - i * 0.04 + (i === 1 ? 0.06 : 0), d, i === 1 ? shade(c.main, 1.12) : c.main)));
  [-0.135, 0.135].forEach((z, i) => parts.push(...log(z, d / 2 + 0.235, 0.86 - i * 0.05, d, i ? c.main : shade(c.main, 0.9))));
  for (const x of [-0.22, 0.22]) parts.push(box([0.018, 0.012, 0.86], [x, 0.505, 0], COL.steelDark, { tile: "steel", tag: "strap" }));
  return parts;
};

/** Tutkal: beyaz plastik tutkal kovaları (kapaklı, etiket bantlı, tel kulplu) + küçük şişe. */
const tutkal: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const tub = (x: number, z: number, h: number) => {
    const r = 0.17;
    parts.push(cyl([r * 2, h, r * 2], [x, h / 2, z], c.main, { tile: "concrete", tag: "tub" }));
    parts.push(cyl([r * 2 + 0.014, 0.035, r * 2 + 0.014], [x, h + 0.015, z], COL.plasticWhite, { tile: "concrete", tag: "tub" }));
    parts.push(cyl([r * 2 + 0.008, h * 0.45, r * 2 + 0.008], [x, h * 0.5, z], COL.labelBlue, { tile: "concrete", tag: "tub" }));
    parts.push(cyl([r * 2 + 0.012, h * 0.2, r * 2 + 0.012], [x, h * 0.5, z], COL.paper, { tile: "concrete", tag: "tub" }));
    for (const s of [-1, 1]) parts.push(box([0.012, 0.09, 0.012], [x + s * 0.15, h + 0.06, z], COL.steelDark, { tile: "steel", tag: "tub" }));
    parts.push(box([0.3, 0.014, 0.014], [x, h + 0.105, z], COL.steelDark, { tile: "steel", tag: "tub" }));
    parts.push(cyl([0.03, 0.12, 0.03], [x, h + 0.105, z], COL.labelRed, { rot: [0, 0, PI / 2], tile: "concrete", tag: "tub" }));
  };
  tub(-0.2, -0.2, 0.36);
  tub(0.22, -0.2, 0.36);
  tub(-0.05, 0.2, 0.3);
  // Küçük tutkal şişesi.
  parts.push(cyl([0.09, 0.2, 0.09], [0.32, 0.1, 0.25], c.main, { tile: "concrete", tag: "bottle" }));
  parts.push(cyl([0.092, 0.08, 0.092], [0.32, 0.1, 0.25], COL.labelBlue, { tile: "concrete", tag: "bottle" }));
  parts.push(cone([0.09, 0.07, 0.09], [0.32, 0.235, 0.25], COL.plasticWhite, { taper: 0.3, tile: "concrete", tag: "bottle" }));
  parts.push(cone([0.03, 0.04, 0.03], [0.32, 0.29, 0.25], "#d9822b", { taper: 0.4, tile: "concrete", tag: "bottle" }));
  return parts;
};

/** Vernik: iki kapalı metal teneke (krom kenar, tel kulp, kehribar etiket) + açık teneke ve yaslı kapak. */
const vernik: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const can = (x: number, z: number, open: boolean) => {
    const d = 0.3,
      h = 0.34;
    parts.push(cyl([d, h, d], [x, h / 2, z], COL.steel, { tile: "steel", tag: "can" }));
    parts.push(cyl([d + 0.012, 0.022, d + 0.012], [x, 0.011, z], COL.chrome, { tile: "steel", tag: "can" }));
    parts.push(cyl([d + 0.016, 0.026, d + 0.016], [x, h - 0.01, z], COL.chrome, { tile: "steel", tag: "can" }));
    parts.push(cyl([d + 0.006, 0.17, d + 0.006], [x, h * 0.5, z], c.main, { tile: "concrete", tag: "can" }));
    parts.push(cyl([d + 0.01, 0.07, d + 0.01], [x, h * 0.5, z], COL.paper, { tile: "concrete", tag: "can" }));
    if (open) {
      parts.push(cyl([d - 0.04, 0.01, d - 0.04], [x, h - 0.012, z], "#d79a3a", { tile: "concrete", tag: "can" }));
    } else {
      parts.push(cyl([d - 0.04, 0.014, d - 0.04], [x, h + 0.002, z], COL.steelDark, { tile: "steel", tag: "can" }));
      parts.push(tor([0.3, 0.26, 0.012], [x, h, z], COL.steelDark, { tube: 0.07, tile: "steel", tag: "can" }));
    }
  };
  can(-0.22, -0.16, false);
  can(0.2, -0.2, false);
  can(0.02, 0.2, true);
  // Açık tenekenin kapağı: yan yatık.
  parts.push(cyl([0.27, 0.016, 0.27], [-0.3, 0.14, 0.28], COL.steel, { rot: [1.15, 0, 0.1], tile: "steel", tag: "lid" }));
  parts.push(cyl([0.22, 0.018, 0.22], [-0.3, 0.14, 0.28], "#d79a3a", { rot: [1.15, 0, 0.1], tile: "concrete", tag: "lid" }));
  return parts;
};

/** Ahşap kaplama: ince, hafif yelpaze açılmış kaplama yaprakları; üst yaprakta damar çizgileri. */
const ahsapKaplama: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const n = 18,
    t = 0.009;
  for (let i = 0; i < n; i++) {
    const k = i - n / 2;
    parts.push(
      box([0.84, t, 0.58], [Math.sin(i * 1.7) * 0.012, t / 2 + i * t * 1.05, Math.cos(i * 2.3) * 0.01], shade(c.main, i % 2 ? 0.93 : 1.04), {
        rot: [0, k * 0.008, 0],
        tile: "wood",
        tag: "sheet",
      }),
    );
  }
  const top = n * t * 1.05 + 0.002,
    k = (n - 1 - n / 2) * 0.008;
  for (let g = 0; g < 9; g++)
    parts.push(box([0.8, 0.002, 0.007 + (g % 3) * 0.003], [Math.sin((n - 1) * 1.7) * 0.012, top, -0.24 + g * 0.06 + Math.cos((n - 1) * 2.3) * 0.01], shade(c.main, 0.7), {
      rot: [0, k, 0],
      tile: "wood",
      tag: "grain",
    }));
  return parts;
};

/** Ahşap palet: EUR palet, 9 takoz, 3 alt + 5 üst tahta. */
const ahsapPalet: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const L = 1.0;
  for (const z of [-0.28, 0, 0.28]) parts.push(box([L, 0.022, 0.1], [0, 0.011, z], shade(c.main, 0.82), { tile: "wood", tag: "pallet" }));
  for (const x of [-0.44, 0, 0.44])
    for (const z of [-0.28, 0, 0.28]) parts.push(box([0.1, 0.082, 0.1], [x, 0.063, z], shade(c.main, 0.7), { tile: "wood", tag: "pallet" }));
  [-0.26, -0.13, 0, 0.13, 0.26].forEach((z, i) =>
    parts.push(box([L, 0.022, i % 4 === 0 ? 0.13 : 0.1], [0, 0.115, z + (i === 0 ? -0.01 : i === 4 ? 0.01 : 0)], shade(c.main, 0.96 + (i % 2) * 0.1), { tile: "wood", tag: "pallet" })),
  );
  parts.push(box([0.07, 0.03, 0.004], [-0.44, 0.065, 0.352], COL.rubber, { tile: "concrete", tag: "pallet" }));
  return parts;
};

/** MDF: kalın, düz kahverengi levha istifi; ön kenarda damga etiketi. */
const mdf: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  for (let i = 0; i < 4; i++)
    parts.push(box([0.86, 0.07, 0.6], [Math.sin(i * 2.1) * 0.012, 0.035 + i * 0.07, Math.cos(i * 1.3) * 0.01], shade(c.main, 0.94 + (i % 2) * 0.07), { tile: "concrete", tag: "board" }));
  parts.push(box([0.2, 0.04, 0.004], [-0.22, 0.14, 0.303], COL.paper, { tile: "concrete", tag: "stamp" }));
  parts.push(box([0.05, 0.026, 0.005], [-0.3, 0.14, 0.305], COL.labelRed, { tile: "concrete", tag: "stamp" }));
  parts.push(box([0.1, 0.008, 0.005], [-0.2, 0.14, 0.305], COL.rubber, { tile: "concrete", tag: "stamp" }));
  return parts;
};

/** Kontrplak: kat kat (açık/koyu) kenarlı levha istifi. */
const kontrplak: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const layer = 0.0085;
  for (let s = 0; s < 4; s++) {
    const ox = Math.sin(s * 2.1) * 0.014,
      oz = Math.cos(s * 1.7) * 0.012;
    for (let l = 0; l < 6; l++)
      parts.push(box([0.86, layer, 0.6], [ox, layer / 2 + (s * 6 + l) * layer + s * 0.004, oz], l % 2 ? shade(c.main, 0.66) : shade(c.main, 1.1), { tile: "wood", tag: "sheet" }));
  }
  const top = 24 * layer + 3 * 0.004 + 0.001;
  parts.push(box([0.86, 0.002, 0.6], [Math.sin(6.3) * 0.014, top, Math.cos(5.1) * 0.012], shade(c.main, 1.18), { tile: "wood", tag: "face" }));
  for (let g = 0; g < 6; g++) parts.push(box([0.8, 0.002, 0.008], [0, top + 0.001, -0.22 + g * 0.09], shade(c.main, 0.8), { tile: "wood", tag: "grain" }));
  return parts;
};

/** Ahşap panel: tutkallı masif şeritlerden (dönüşümlü ahşap tonları) 3 panel. */
const ahsapPanel: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const strips = 8,
    sw = 0.108;
  for (let p = 0; p < 3; p++)
    for (let i = 0; i < strips; i++) {
      const tone = [1.12, 0.86, 1.0, 0.76, 1.06, 0.9, 1.15, 0.82][(i + p * 3) % 8];
      parts.push(box([sw - 0.002, 0.055, 0.6], [(i - (strips - 1) / 2) * sw + (p - 1) * 0.015, 0.0275 + p * 0.057, (p - 1) * 0.012], shade(c.main, tone), { tile: "wood", tag: "panel" }));
    }
  return parts;
};

/** Lamine parke: iki karton paket (baskılı kapak) + üstte tık-tak profilli gevşek tahtalar. */
const lamineParke: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const pack = (y: number, x: number, z: number, w: number) => {
    parts.push(box([w, 0.1, 0.24], [x, y + 0.05, z], COL.cardboard, { tile: "concrete", tag: "pack" }));
    parts.push(box([w - 0.03, 0.006, 0.21], [x, y + 0.1, z], shade(c.main, 1.1), { tile: "wood", tag: "pack" }));
    for (let k = 0; k < 3; k++)
      parts.push(box([w - 0.03, 0.002, 0.003], [x, y + 0.104, z - 0.04 + k * 0.04], shade(c.main, 0.7), { tile: "wood", tag: "pack" }));
    parts.push(box([w * 0.55, 0.07, 0.004], [x - w * 0.12, y + 0.05, z + 0.122], COL.paper, { tile: "concrete", tag: "pack" }));
    parts.push(box([w * 0.55, 0.018, 0.005], [x - w * 0.12, y + 0.075, z + 0.123], c.main, { tile: "concrete", tag: "pack" }));
    parts.push(box([0.04, 0.04, 0.005], [x + w * 0.3, y + 0.05, z + 0.123], COL.labelRed, { tile: "concrete", tag: "pack" }));
  };
  pack(0, 0, -0.32, 0.86);
  pack(0.1, 0.02, -0.31, 0.8);
  // Gevşek tahtalar: kademeli dizilmiş, kenarda tık-tak dili.
  [0, 1, 2, 3].forEach((i) => {
    const off = (i % 2) * 0.22 - 0.1;
    const z = -0.05 + i * 0.12;
    const tone = [1.0, 0.86, 1.1, 0.94][i];
    parts.push(box([0.7, 0.016, 0.105], [off, 0.008, z], shade(c.main, tone), { tile: "wood", tag: "plank" }));
    parts.push(box([0.7, 0.004, 0.012], [off, 0.01, z + 0.058], shade(c.main, tone * 0.55), { tile: "wood", tag: "plank" }));
    parts.push(box([0.012, 0.01, 0.105], [off + 0.356, 0.006, z], shade(c.main, tone * 0.6), { tile: "wood", tag: "plank" }));
  });
  parts.push(box([0.66, 0.016, 0.1], [0.1, 0.024, 0.31], shade(c.main, 0.98), { rot: [0, -0.05, 0], tile: "wood", tag: "plank" }));
  return parts;
};

/** Çalışma masası: 3 çekmeceli sol komodin, sağda panel ayak, ön paneli, krom kollar. */
const calismaMasasi: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const topY = 0.64;
  parts.push(box([0.98, 0.04, 0.52], [0, topY, 0], c.main, { tile: "wood", tag: "top" }));
  parts.push(box([0.99, 0.01, 0.53], [0, topY + 0.022, 0], shade(c.main, 1.12), { tile: "wood", tag: "top" }));
  // Komodin.
  parts.push(box([0.26, 0.6, 0.46], [-0.33, 0.3, -0.01], shade(c.main, 0.82), { tile: "wood", tag: "pedestal" }));
  [0.5, 0.33, 0.16].forEach((y, i) => {
    parts.push(box([0.24, i === 0 ? 0.12 : 0.15, 0.016], [-0.33, y + (i === 0 ? 0.04 : 0.02), 0.228], shade(c.main, 1.0), { tile: "wood", tag: "drawer" }));
    parts.push(box([0.1, 0.014, 0.018], [-0.33, y + (i === 0 ? 0.08 : 0.065), 0.246], COL.chrome, { tile: "steel", tag: "handle" }));
  });
  // Sağ panel ayak, ön paneli.
  parts.push(box([0.04, 0.6, 0.48], [0.45, 0.3, 0], shade(c.main, 0.82), { tile: "wood", tag: "leg" }));
  parts.push(box([0.6, 0.24, 0.018], [0.14, 0.46, -0.2], shade(c.main, 0.72), { tile: "wood", tag: "modesty" }));
  parts.push(box([0.6, 0.02, 0.4], [0.14, 0.04, -0.02], shade(c.main, 0.72), { tile: "wood", tag: "stretcher" }));
  // Küçük masaüstü detayı: kablo deliği ve kalem lokması.
  parts.push(cyl([0.05, 0.006, 0.05], [0.32, topY + 0.027, -0.17], COL.rubber, { tile: "concrete", tag: "grommet" }));
  parts.push(box([0.12, 0.01, 0.08], [0.1, topY + 0.027, 0.15], COL.plasticBlack, { tile: "concrete", tag: "pad" }));
  return parts;
};

/** Kitaplık: yan/arka panel, 5 raf, çeşitli renkte kitaplar. */
const kitaplik: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const W = 0.62,
    D = 0.28;
  parts.push(box([W, 1.0, 0.012], [0, 0.5, -D / 2 + 0.006], shade(c.main, 0.7), { tile: "wood", tag: "back" }));
  for (const x of [-1, 1]) parts.push(box([0.026, 1.0, D], [x * (W / 2 - 0.013), 0.5, 0], c.main, { tile: "wood", tag: "side" }));
  const shelves = [0.04, 0.27, 0.5, 0.73, 0.987];
  shelves.forEach((y, i) => parts.push(box([W - 0.052, 0.024, D - 0.012], [0, y, 0.003], shade(c.main, 1.06), { tile: "wood", tag: "shelf" })));
  parts.push(box([W + 0.01, 0.07, D], [0, 0.035, 0.0], shade(c.main, 0.86), { tile: "wood", tag: "plinth" }));
  // Kitaplar (0..2: dolu, 3: yarı boş, dekor).
  const widths = [0.035, 0.028, 0.04, 0.03, 0.045, 0.026, 0.036, 0.032, 0.04, 0.03];
  [1, 2, 3].forEach((row) => {
    const y0 = shelves[row - 1 + 0] + 0.012;
    let x = -W / 2 + 0.035;
    const limit = row === 3 ? 0.1 : W / 2 - 0.04;
    for (let k = 0; x < limit; k++) {
      const w = widths[(k + row * 3) % widths.length];
      const h = 0.15 + ((k * 7 + row * 5) % 5) * 0.012;
      if ((k + row) % 6 === 5) {
        parts.push(box([0.17, 0.03, 0.17], [x + 0.085, y0 + 0.015, 0.0], COL.paper, { tile: "concrete", tag: "book" }));
        x += 0.18;
        continue;
      }
      parts.push(box([w, h, 0.19], [x + w / 2, y0 + h / 2, 0.01], BOOKS[(k * 3 + row) % BOOKS.length], { tile: "concrete", tag: "book" }));
      x += w + 0.002;
    }
  });
  // Üst raf: yatık kitaplar ve küçük dekor (saksı).
  parts.push(box([0.2, 0.03, 0.17], [-0.15, 0.783, 0.0], BOOKS[1], { tile: "concrete", tag: "book" }));
  parts.push(box([0.18, 0.026, 0.15], [-0.14, 0.811, 0.0], BOOKS[2], { tile: "concrete", tag: "book" }));
  parts.push(cyl([0.07, 0.07, 0.07], [0.12, 0.79, 0.0], COL.copper, { tile: "steel", tag: "decor" }));
  parts.push(cone([0.1, 0.08, 0.1], [0.12, 0.865, 0.0], COL.labelGreen, { taper: 0.5, tile: "concrete", tag: "decor" }));
  // Alt bölme: dolu kutu.
  parts.push(box([0.22, 0.15, 0.2], [0.12, 0.1, 0.0], COL.cardboard, { tile: "concrete", tag: "decor" }));
  return parts;
};

/** Komodin: iki çekmeceli gövde, tepsi başlık, konik ayaklar, yuvarlak düğmeler, küçük abajur. */
const komodin: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const legH = 0.13;
  for (const x of [-1, 1])
    for (const z of [-1, 1]) parts.push(cone([0.045, legH, 0.045], [x * 0.17, legH / 2, z * 0.14], COL.woodDark, { taper: 0.6, tile: "wood", tag: "leg" }));
  parts.push(box([0.44, 0.38, 0.34], [0, legH + 0.19, 0], shade(c.main, 0.88), { tile: "wood", tag: "body" }));
  parts.push(box([0.48, 0.026, 0.38], [0, legH + 0.393, 0], c.main, { tile: "wood", tag: "top" }));
  [0.2, 0.36].forEach((y, i) => {
    parts.push(box([0.4, 0.165, 0.018], [0, legH + y - 0.1 + (i ? 0.04 : 0.0), 0.176], c.main, { tile: "wood", tag: "drawer" }));
    parts.push(cyl([0.032, 0.026, 0.032], [0, legH + y - 0.1 + (i ? 0.04 : 0.0), 0.2], COL.gold, { rot: [PI / 2, 0, 0], tile: "steel", tag: "knob" }));
  });
  // Lamba.
  const top = legH + 0.406;
  parts.push(cyl([0.1, 0.014, 0.1], [0.1, top + 0.007, -0.04], COL.steelDark, { tile: "steel", tag: "lamp" }));
  parts.push(cyl([0.014, 0.14, 0.014], [0.1, top + 0.08, -0.04], COL.chrome, { tile: "steel", tag: "lamp" }));
  parts.push(cone([0.16, 0.11, 0.16], [0.1, top + 0.18, -0.04], COL.paper, { taper: 0.65, tile: "concrete", tag: "lamp" }));
  return parts;
};

/** Mutfak dolabı: taş tezgâh, üst çekmece, iki kapak (bar kol), süpürgelik. */
const mutfakDolabi: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  parts.push(box([0.86, 0.1, 0.52], [0, 0.05, -0.02], COL.fabricDark, { tile: "concrete", tag: "plinth" }));
  parts.push(box([0.9, 0.5, 0.58], [0, 0.35, 0], shade(c.main, 0.9), { tile: "wood", tag: "body" }));
  parts.push(box([0.96, 0.04, 0.66], [0, 0.62, 0.02], "#7d8185", { tile: "steel", tag: "counter" }));
  parts.push(box([0.96, 0.012, 0.66], [0, 0.644, 0.02], "#8d9195", { tile: "steel", tag: "counter" }));
  parts.push(box([0.86, 0.11, 0.022], [0, 0.55, 0.296], c.main, { tile: "wood", tag: "drawer" }));
  parts.push(box([0.3, 0.014, 0.022], [0, 0.55, 0.325], COL.chrome, { tile: "steel", tag: "handle" }));
  for (const x of [-0.22, 0.22]) {
    parts.push(box([0.42, 0.37, 0.022], [x, 0.265, 0.296], c.main, { tile: "wood", tag: "door" }));
    parts.push(box([0.34, 0.29, 0.008], [x, 0.265, 0.311], shade(c.main, 1.04), { tile: "wood", tag: "door" }));
    const hx = x < 0 ? -0.04 : 0.04;
    parts.push(cyl([0.014, 0.17, 0.014], [hx, 0.39, 0.342], COL.chrome, { tile: "steel", tag: "handle" }));
    for (const y of [0.32, 0.46]) parts.push(box([0.012, 0.012, 0.03], [hx, y, 0.322], COL.chrome, { tile: "steel", tag: "handle" }));
  }
  return parts;
};

/** Gardırop: kornişli üç kapaklı, ortada aynalı, uzun krom kollu, süpürgelikli. */
const gardirop: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  parts.push(box([0.9, 0.07, 0.46], [0, 0.035, 0], shade(c.main, 0.6), { tile: "wood", tag: "plinth" }));
  parts.push(box([0.92, 0.86, 0.48], [0, 0.5, 0], shade(c.main, 0.85), { tile: "wood", tag: "body" }));
  parts.push(box([0.98, 0.04, 0.52], [0, 0.95, 0.0], c.main, { tile: "wood", tag: "cornice" }));
  parts.push(box([0.95, 0.03, 0.5], [0, 0.915, 0.0], shade(c.main, 1.12), { tile: "wood", tag: "cornice" }));
  [-0.3, 0, 0.3].forEach((x, i) => {
    const mirror = i === 1;
    parts.push(box([0.29, 0.8, 0.02], [x, 0.49, 0.245], c.main, { tile: "wood", tag: "door" }));
    if (mirror) {
      parts.push(box([0.22, 0.68, 0.01], [x, 0.49, 0.257], COL.glass, { tile: "steel", tag: "mirror" }));
      parts.push(box([0.02, 0.5, 0.004], [x - 0.05, 0.55, 0.263], COL.chrome, { rot: [0, 0, 0.35], tile: "steel", tag: "mirror" }));
    } else {
      parts.push(box([0.2, 0.34, 0.01], [x, 0.7, 0.257], shade(c.main, 1.18), { tile: "wood", tag: "door" }));
      parts.push(box([0.2, 0.34, 0.01], [x, 0.3, 0.257], shade(c.main, 1.18), { tile: "wood", tag: "door" }));
    }
    const hx = x + (i === 0 ? 0.11 : i === 2 ? -0.11 : 0.115);
    parts.push(cyl([0.016, 0.42, 0.016], [hx, 0.5, 0.286], COL.chrome, { tile: "steel", tag: "handle" }));
    for (const y of [0.32, 0.68]) parts.push(box([0.012, 0.012, 0.03], [hx, y, 0.265], COL.chrome, { tile: "steel", tag: "handle" }));
  });
  return parts;
};

/** Tekli koltuk: kalın kolçaklı, sırt/oturma minderli, konik ahşap ayaklı koltuk. */
const tekliKoltuk: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const piping = shade(c.main, 0.78);
  for (const x of [-1, 1])
    for (const z of [-1, 1]) parts.push(cone([0.05, 0.09, 0.05], [x * 0.3, 0.045, z * 0.26], COL.woodDark, { taper: 0.55, tile: "wood", tag: "leg" }));
  parts.push(box([0.72, 0.17, 0.62], [0, 0.175, 0.0], c.main, { tile: "concrete", tag: "base" }));
  parts.push(box([0.723, 0.012, 0.623], [0, 0.17, 0.0], piping, { tile: "concrete", tag: "base" }));
  // Sırt gövdesi (hafif yatık).
  parts.push(box([0.72, 0.5, 0.16], [0, 0.45, -0.24], c.main, { rot: [-0.1, 0, 0], tile: "concrete", tag: "back" }));
  parts.push(cyl([0.16, 0.72, 0.16], [0, 0.69, -0.265], c.main, { rot: [0, 0, PI / 2], tile: "concrete", tag: "back" }));
  // Kolçaklar.
  for (const x of [-1, 1]) {
    parts.push(box([0.13, 0.28, 0.58], [x * 0.295, 0.3, 0.02], shade(c.main, 0.94), { tile: "concrete", tag: "arm" }));
    parts.push(cyl([0.15, 0.58, 0.15], [x * 0.295, 0.46, 0.02], c.main, { rot: [PI / 2, 0, 0], tile: "concrete", tag: "arm" }));
  }
  // Minderler.
  parts.push(box([0.46, 0.11, 0.46], [0, 0.31, 0.06], shade(c.main, 1.14), { tile: "concrete", tag: "seat" }));
  parts.push(box([0.462, 0.012, 0.462], [0, 0.285, 0.06], piping, { tile: "concrete", tag: "seat" }));
  parts.push(box([0.44, 0.34, 0.1], [0, 0.55, -0.15], shade(c.main, 1.14), { rot: [-0.22, 0, 0], tile: "concrete", tag: "cushion" }));
  parts.push(box([0.442, 0.012, 0.102], [0, 0.4, -0.115], piping, { rot: [-0.22, 0, 0], tile: "concrete", tag: "cushion" }));
  return parts;
};

/** Üçlü kanepe: yuvarlak kolçak, 3 oturma + 3 sırt minderi, iki atma yastık, ahşap ayak. */
const kanepe: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const piping = shade(c.main, 0.78),
    lite = shade(c.main, 1.14);
  for (const x of [-1, 1])
    for (const z of [-1, 1]) parts.push(cyl([0.04, 0.07, 0.04], [x * 0.46, 0.035, z * 0.19], COL.woodDark, { tile: "wood", tag: "leg" }));
  parts.push(box([0.98, 0.13, 0.5], [0, 0.135, 0.0], c.main, { tile: "concrete", tag: "base" }));
  parts.push(box([0.983, 0.01, 0.503], [0, 0.125, 0.0], piping, { tile: "concrete", tag: "base" }));
  parts.push(box([0.98, 0.36, 0.14], [0, 0.34, -0.18], c.main, { rot: [-0.08, 0, 0], tile: "concrete", tag: "back" }));
  parts.push(cyl([0.13, 0.98, 0.13], [0, 0.51, -0.2], c.main, { rot: [0, 0, PI / 2], tile: "concrete", tag: "back" }));
  for (const x of [-1, 1]) {
    parts.push(box([0.11, 0.26, 0.5], [x * 0.435, 0.28, 0.0], shade(c.main, 0.94), { tile: "concrete", tag: "arm" }));
    parts.push(cyl([0.13, 0.5, 0.13], [x * 0.435, 0.41, 0.0], c.main, { rot: [PI / 2, 0, 0], tile: "concrete", tag: "arm" }));
  }
  for (const x of [-0.275, 0, 0.275]) {
    parts.push(box([0.27, 0.085, 0.4], [x, 0.248, 0.06], lite, { tile: "concrete", tag: "seat" }));
    parts.push(box([0.27, 0.27, 0.085], [x, 0.4, -0.13], lite, { rot: [-0.2, 0, 0], tile: "concrete", tag: "cushion" }));
  }
  for (const [x, rz] of [
    [-0.34, 0.25],
    [0.33, -0.2],
  ] as const)
    parts.push(box([0.17, 0.17, 0.05], [x, 0.38, -0.02], shade(c.main, 1.5), { rot: [-0.25, 0, rz], tile: "concrete", tag: "pillow" }));
  return parts;
};

export const MODELS: Record<string, ModelFn> = {
  tomruk,
  tutkal,
  vernik,
  "ahsap-kaplama": ahsapKaplama,
  "ahsap-palet": ahsapPalet,
  mdf,
  kontrplak,
  "ahsap-panel": ahsapPanel,
  "lamine-parke": lamineParke,
  "calisma-masasi": calismaMasasi,
  kitaplik,
  komodin,
  "mutfak-dolabi": mutfakDolabi,
  gardirop,
  "tekli-koltuk": tekliKoltuk,
  kanepe,
  yatak,
  "ic-kapi": icKapi,
  "ofis-koltugu": ofisKoltugu,
};

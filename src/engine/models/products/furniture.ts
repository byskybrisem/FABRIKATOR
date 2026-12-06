// Mobilya kolu ürün modelleri (docs/PRODUCT_MODELS.md). Birim metre, taban y=0, ön yüz +z.
import { box, COL, cone, cyl, shade, sph, type ModelFn, type PartSpec } from "./kit.ts";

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

export const MODELS: Record<string, ModelFn> = {
  yatak,
  "ic-kapi": icKapi,
  "ofis-koltugu": ofisKoltugu,
};

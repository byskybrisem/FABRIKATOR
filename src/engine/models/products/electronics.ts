// electronics kolu ürün modelleri (docs/PRODUCT_MODELS.md). Birim metre, taban y=0, ön yüz +z.
import { box, COL, cone, cyl, shade, sph, tor, type ModelFn, type PartSpec } from "./kit.ts";

const PI = Math.PI;
const GOLD = "#e0b84f";
const PCB_DARK = "#173f2c";
const CHIP = "#1c1e20";
const X90: [number, number, number] = [0, 0, PI / 2]; // silindir ekseni x
const Z90: [number, number, number] = [PI / 2, 0, 0]; // silindir ekseni z

/** Bakır katot: iki istif, her levhada askı çubuğu; çelik çemberli. */
const bakir: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const y = 0.03 + i * 0.054;
      const col = i % 2 ? shade(c.main, 0.9) : shade(c.main, 1.12);
      parts.push(box([0.46, 0.046, 0.5], [sx * 0.26, y, 0], col, { tile: "steel" }));
      parts.push(box([0.58, 0.02, 0.03], [sx * 0.26, y + 0.016, 0.255 * (i % 2 ? 1 : -1) * 0.92], shade(c.main, 0.7), { tile: "steel" }));
    }
    for (const z of [-0.14, 0.14]) parts.push(box([0.47, 0.34, 0.012], [sx * 0.26, 0.17, z], COL.steelDark, { tile: "steel" }));
  }
  parts.push(box([0.12, 0.012, 0.5], [0, 0.34, 0], COL.steelDark, { tile: "steel" }));
  return parts;
};

/** Silikon yonga: iki yonga kaseti, içinde dik dizilmiş yansıtıcı koyu diskler. */
const silikonYonga: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  for (const sx of [-1, 1]) {
    const x = sx * 0.145;
    parts.push(box([0.27, 0.02, 0.42], [x, 0.01, 0], COL.plasticWhite, { tile: "concrete" }));
    for (const s of [-1, 1]) {
      parts.push(box([0.016, 0.22, 0.4], [x + s * 0.126, 0.13, 0], COL.plasticWhite, { tile: "concrete" }));
      parts.push(box([0.27, 0.02, 0.016], [x, 0.24, s * 0.2], COL.plasticWhite, { tile: "concrete" }));
    }
    parts.push(box([0.15, 0.03, 0.03], [x, 0.265, 0.17], COL.labelBlue, { tile: "concrete" }));
    for (let i = 0; i < 12; i++)
      parts.push(cyl([0.22, 0.01, 0.22], [x, 0.135, -0.165 + i * 0.03], i % 2 ? "#45566f" : c.main === "#26292b" ? "#34404f" : c.main, { rot: Z90, tile: "steel" }));
  }
  return parts;
};

/** Pasif bileşen: SMD bant makaraları + tepside dirençler ve kapasitörler. */
const pasifBilesen: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  for (const sx of [-1, 1]) {
    const x = sx * 0.2;
    parts.push(cyl([0.36, 0.012, 0.36], [x, 0.18, -0.24], COL.plasticWhite, { rot: Z90, tile: "concrete" }));
    parts.push(cyl([0.36, 0.012, 0.36], [x, 0.18, -0.12], COL.plasticWhite, { rot: Z90, tile: "concrete" }));
    parts.push(cyl([0.3, 0.1, 0.3], [x, 0.18, -0.18], "#d9c28f", { rot: Z90, tile: "concrete" }));
    parts.push(cyl([0.1, 0.12, 0.1], [x, 0.18, -0.18], COL.plasticBlack, { rot: Z90, tile: "concrete" }));
    parts.push(box([0.1, 0.02, 0.1], [x, 0.012, -0.18], COL.plasticBlack, { tile: "concrete" }));
    parts.push(box([0.05, 0.3, 0.002], [x + sx * 0.1, 0.18, -0.115], c.main, { rot: [0, 0, 0.7], tile: "concrete" }));
  }
  parts.push(box([0.7, 0.04, 0.26], [0, 0.02, 0.2], COL.plasticBlack, { tile: "concrete" }));
  parts.push(box([0.66, 0.02, 0.22], [0, 0.048, 0.2], shade(COL.plasticBlack, 1.5), { tile: "concrete" }));
  const res = ["#d7b98a", "#c8a874", "#d7b98a"];
  for (let i = 0; i < 8; i++) {
    const x = -0.28 + (i % 4) * 0.075,
      z = 0.13 + Math.floor(i / 4) * 0.07;
    parts.push(cyl([0.026, 0.07, 0.026], [x - 0.0, 0.07, z], res[i % 3], { rot: X90, tile: "concrete" }));
    parts.push(cyl([0.0285, 0.01, 0.0285], [x, 0.07, z], COL.labelRed, { rot: X90, tile: "concrete" }));
    parts.push(box([0.11, 0.004, 0.004], [x, 0.07, z], COL.steel, { tile: "steel" }));
  }
  for (let i = 0; i < 4; i++) {
    const x = 0.04 + i * 0.065;
    parts.push(cyl([0.04, 0.06, 0.04], [x + 0.06, 0.1, 0.2], i % 2 ? COL.labelBlue : COL.plasticBlack, { tile: "concrete" }));
    parts.push(cyl([0.043, 0.012, 0.043], [x + 0.06, 0.128, 0.2], COL.steel, { tile: "steel" }));
    parts.push(cyl([0.005, 0.04, 0.005], [x + 0.052, 0.048, 0.2], COL.steel, { tile: "steel" }));
    parts.push(cyl([0.005, 0.04, 0.005], [x + 0.068, 0.048, 0.2], COL.steel, { tile: "steel" }));
  }
  return parts;
};

/** Bakır yollar, pedler ve montaj delikleriyle bir yüzü detaylı kart. */
function boardDetail(parts: PartSpec[], w: number, d: number, y: number) {
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      parts.push(cyl([0.026, 0.004, 0.026], [sx * (w / 2 - 0.035), y, sz * (d / 2 - 0.035)], COL.rubber, { tile: "concrete" }));
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      parts.push(cyl([0.04, 0.003, 0.04], [sx * (w / 2 - 0.035), y - 0.0005, sz * (d / 2 - 0.035)], GOLD, { tile: "steel" }));
}

/** Boş PCB: istif; üst kartta bakır yollar, pedler ve kenar konnektör parmakları. */
const bosPcb: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  for (let i = 0; i < 4; i++) {
    const col = shade(c.main, 0.85 + (i % 2) * 0.2);
    parts.push(box([0.62, 0.016, 0.46], [(i % 2 ? 0.01 : -0.008) * 1, 0.012 + i * 0.019, (i % 2 ? 0.008 : -0.006)], col, { tile: "concrete" }));
  }
  const top = 0.012 + 3 * 0.019 + 0.01;
  boardDetail(parts, 0.62, 0.46, top);
  for (let i = 0; i < 12; i++) parts.push(box([0.016, 0.003, 0.05], [-0.22 + i * 0.04, top, 0.2], GOLD, { tile: "steel" }));
  for (let i = 0; i < 4; i++) parts.push(box([0.4 - i * 0.05, 0.002, 0.008], [-0.02, top, -0.12 + i * 0.045], shade(c.main, 1.55), { tile: "steel" }));
  for (let i = 0; i < 3; i++) parts.push(box([0.008, 0.002, 0.16], [-0.2 + i * 0.1, top, 0.04], shade(c.main, 1.55), { tile: "steel" }));
  for (const x of [-0.12, 0, 0.12]) parts.push(box([0.06, 0.003, 0.06], [x, top, -0.04], GOLD, { tile: "steel" }));
  return parts;
};

/** Devre kartı: çipler, elektrolitik kapasitörler, pin başlıkları, soğutucu, USB. */
const devreKarti: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  parts.push(box([0.66, 0.02, 0.5], [0, 0.01, 0], c.main, { tile: "concrete" }));
  const t = 0.02;
  boardDetail(parts, 0.66, 0.5, t);
  // Büyük çip + bacaklar.
  parts.push(box([0.14, 0.03, 0.14], [-0.1, t + 0.015, 0.02], CHIP, { tile: "concrete" }));
  for (let i = 0; i < 6; i++)
    for (const s of [-1, 1]) parts.push(box([0.012, 0.006, 0.02], [-0.1 - 0.055 + i * 0.022, t + 0.004, 0.02 + s * 0.08], COL.steel, { tile: "steel" }));
  // Soğutucu.
  parts.push(box([0.14, 0.012, 0.14], [0.17, t + 0.006, 0.0], COL.steel, { tile: "steel" }));
  for (let i = 0; i < 6; i++) parts.push(box([0.012, 0.07, 0.14], [0.115 + i * 0.022, t + 0.045, 0.0], COL.steel, { tile: "steel" }));
  // Kapasitörler.
  for (let i = 0; i < 4; i++) {
    parts.push(cyl([0.05, 0.07, 0.05], [-0.26 + i * 0.065, t + 0.035, -0.17], i % 2 ? COL.plasticBlack : "#2c5d99", { tile: "concrete" }));
    parts.push(cyl([0.04, 0.008, 0.04], [-0.26 + i * 0.065, t + 0.072, -0.17], COL.steel, { tile: "steel" }));
  }
  // Pin başlığı.
  parts.push(box([0.3, 0.025, 0.04], [-0.0, t + 0.0125, 0.21], COL.plasticBlack, { tile: "concrete" }));
  for (let i = 0; i < 10; i++) parts.push(box([0.008, 0.03, 0.008], [-0.135 + i * 0.03, t + 0.04, 0.21], GOLD, { tile: "steel" }));
  // USB konnektör ve küçük çipler.
  parts.push(box([0.07, 0.04, 0.09], [0.26, t + 0.02, 0.17], COL.steel, { tile: "steel" }));
  parts.push(box([0.05, 0.012, 0.08], [0.26, t + 0.03, 0.18], COL.rubber, { tile: "concrete" }));
  for (const p of [[0.12, -0.19], [0.2, -0.19], [-0.2, 0.17]])
    parts.push(box([0.06, 0.014, 0.06], [p[0], t + 0.007, p[1]], CHIP, { tile: "concrete" }));
  parts.push(cyl([0.035, 0.012, 0.02], [0.02, t + 0.006, -0.1], COL.steel, { rot: [0, 0, 0], tile: "steel" }));
  return parts;
};

/** LED modül: iki alüminyum çubuk kart (sarı-beyaz LED sıraları) + yuvarlak modül. */
const ledModul: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const led = "#fff3b0";
  for (const z of [-0.22, 0.02]) {
    parts.push(box([0.82, 0.016, 0.2], [0, 0.008, z], COL.plasticWhite, { tile: "concrete" }));
    parts.push(box([0.82, 0.004, 0.012], [0, 0.018, z], c.main, { tile: "concrete" }));
    for (let i = 0; i < 6; i++)
      for (const s of [-1, 1]) {
        const x = -0.34 + i * 0.136;
        parts.push(box([0.05, 0.018, 0.05], [x, 0.025, z + s * 0.055], led, { tile: "concrete" }));
        parts.push(box([0.036, 0.008, 0.036], [x, 0.037, z + s * 0.055], c.main, { tile: "concrete" }));
      }
    for (const s of [-1, 1]) parts.push(box([0.025, 0.012, 0.04], [s * 0.4, 0.02, z], GOLD, { tile: "steel" }));
  }
  parts.push(cyl([0.26, 0.03, 0.26], [0.0, 0.015, 0.31], COL.steel, { tile: "steel" }));
  parts.push(cyl([0.22, 0.01, 0.22], [0, 0.035, 0.31], COL.plasticWhite, { tile: "concrete" }));
  for (let i = 0; i < 6; i++) {
    const a = (i * PI) / 3;
    parts.push(box([0.05, 0.016, 0.05], [Math.cos(a) * 0.08, 0.048, 0.31 + Math.sin(a) * 0.08], led, { tile: "concrete" }));
  }
  parts.push(cyl([0.07, 0.02, 0.07], [0, 0.05, 0.31], c.main, { tile: "concrete" }));
  return parts;
};

/** Sensör: üç paslanmaz sıcaklık probu; plastik baş, kablo ve rakor. */
const sensor: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  for (let k = 0; k < 3; k++) {
    const x = (k - 1) * 0.27;
    const cy = 0.045;
    parts.push(cyl([0.026, 0.5, 0.026], [x, cy, 0.22], COL.chrome, { rot: Z90, tile: "steel" }));
    parts.push(cone([0.026, 0.05, 0.026], [x, cy, 0.5], COL.chrome, { taper: 0.3, rot: [PI / 2, 0, 0], tile: "steel" }));
    parts.push(cyl([0.05, 0.05, 0.05], [x, cy, -0.04], COL.steelDark, { rot: Z90, tile: "steel" }));
    parts.push(box([0.07, 0.08, 0.14], [x, 0.04, -0.12], c.main, { tile: "concrete" }));
    parts.push(box([0.05, 0.004, 0.08], [x, 0.082, -0.12], COL.plasticWhite, { tile: "concrete" }));
    parts.push(cyl([0.022, 0.06, 0.022], [x, 0.04, -0.2], COL.plasticBlack, { rot: Z90, tile: "concrete" }));
    parts.push(cyl([0.014, 0.18, 0.014], [x, 0.014, -0.32], COL.plasticBlack, { rot: Z90, tile: "concrete" }));
    parts.push(cyl([0.014, 0.14, 0.014], [x + 0.05, 0.014, -0.4], COL.plasticBlack, { rot: [PI / 2, 0, 0.0], tile: "concrete" }));
    parts.push(box([0.02, 0.028, 0.03], [x, 0.014, 0.0], COL.steel, { tile: "steel" }));
  }
  return parts;
};

/** Bakır kablo: ahşap makara (flanşlar + bakır sargı halkaları), serbest uç ve pabuç. */
const bakirKablo: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const cy = 0.34;
  for (const s of [-1, 1]) {
    parts.push(cyl([0.68, 0.045, 0.68], [s * 0.22, cy, 0], COL.woodLight, { rot: X90, tile: "wood" }));
    parts.push(cyl([0.6, 0.012, 0.6], [s * 0.2425, cy, 0], COL.woodDark, { rot: X90, tile: "wood" }));
    parts.push(cyl([0.07, 0.014, 0.07], [s * 0.2475, cy, 0], COL.steel, { rot: X90, tile: "steel" }));
  }
  parts.push(cyl([0.16, 0.4, 0.16], [0, cy, 0], COL.woodDark, { rot: X90, tile: "wood" }));
  for (let i = 0; i < 6; i++) {
    const col = i % 2 ? shade(c.main, 0.8) : c.main;
    parts.push(cyl([0.52, 0.065, 0.52], [-0.165 + i * 0.066, cy, 0], col, { rot: X90, tile: "steel" }));
  }
  parts.push(cyl([0.54, 0.04, 0.54], [0.16, cy, 0], shade(c.main, 1.12), { rot: X90, tile: "steel" }));
  parts.push(cyl([0.02, 0.3, 0.02], [0.1, 0.1, 0.38], c.main, { rot: Z90, tile: "steel" }));
  parts.push(cyl([0.045, 0.05, 0.045], [0.1, 0.1, 0.55], COL.steel, { rot: Z90, tile: "steel" }));
  parts.push(box([0.7, 0.02, 0.07], [0, 0.01, 0.15], COL.woodDark, { tile: "wood" }));
  parts.push(box([0.7, 0.02, 0.07], [0, 0.01, -0.15], COL.woodDark, { tile: "wood" }));
  return parts;
};

/** Konnektörler: siyah/beyaz/mavi/kırmızı gövdeler, altın pinler, vidalı klemens, D-sub. */
const konnektor: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  // Siyah çok pinli soket (arka sol).
  parts.push(box([0.34, 0.08, 0.12], [-0.2, 0.04, -0.22], c.main, { tile: "concrete" }));
  parts.push(box([0.3, 0.018, 0.08], [-0.2, 0.089, -0.22], shade(c.main, 1.6), { tile: "concrete" }));
  for (let i = 0; i < 10; i++) parts.push(cyl([0.012, 0.06, 0.012], [-0.32 + i * 0.027, 0.11, -0.22], GOLD, { tile: "steel" }));
  // Beyaz JST tipi fiş.
  parts.push(box([0.24, 0.1, 0.11], [0.22, 0.05, -0.22], COL.paper, { tile: "concrete" }));
  parts.push(box([0.2, 0.03, 0.02], [0.22, 0.11, -0.17], COL.paper, { tile: "concrete" }));
  for (let i = 0; i < 4; i++) parts.push(cyl([0.016, 0.05, 0.016], [0.15 + i * 0.047, 0.125, -0.22], GOLD, { tile: "steel" }));
  // Mavi vidalı klemens.
  parts.push(box([0.36, 0.1, 0.14], [-0.2, 0.05, 0.0], COL.labelBlue, { tile: "concrete" }));
  for (let i = 0; i < 4; i++) {
    parts.push(cyl([0.045, 0.02, 0.045], [-0.32 + i * 0.08, 0.11, 0.0], COL.steel, { tile: "steel" }));
    parts.push(box([0.05, 0.006, 0.008], [-0.32 + i * 0.08, 0.122, 0.0], COL.steelDark, { rot: [0, i * 0.5, 0], tile: "steel" }));
    parts.push(box([0.05, 0.04, 0.01], [-0.32 + i * 0.08, 0.05, 0.075], COL.steelDark, { tile: "steel" }));
  }
  // Kırmızı fiş.
  parts.push(box([0.2, 0.09, 0.12], [0.2, 0.045, 0.0], COL.labelRed, { tile: "concrete" }));
  parts.push(cyl([0.045, 0.1, 0.045], [0.2, 0.055, 0.1], COL.plasticBlack, { rot: Z90, tile: "concrete" }));
  for (const s of [-1, 1]) parts.push(box([0.016, 0.02, 0.05], [0.2 + s * 0.04, 0.09, -0.065], COL.steel, { tile: "steel" }));
  // D-sub: trapez metal kabuk + pin sıraları.
  parts.push(box([0.3, 0.07, 0.08], [-0.15, 0.035, 0.22], COL.steel, { tile: "steel" }));
  parts.push(box([0.24, 0.04, 0.05], [-0.15, 0.09, 0.22], COL.steel, { tile: "steel" }));
  parts.push(box([0.2, 0.02, 0.04], [-0.15, 0.115, 0.22], COL.plasticBlack, { tile: "concrete" }));
  for (const s of [-1, 1]) parts.push(cyl([0.03, 0.06, 0.03], [-0.15 + s * 0.17, 0.045, 0.22], COL.steel, { tile: "steel" }));
  for (let i = 0; i < 7; i++) parts.push(cyl([0.008, 0.02, 0.008], [-0.24 + i * 0.03, 0.134, 0.22], GOLD, { tile: "steel" }));
  // USB-A tipi.
  parts.push(box([0.14, 0.06, 0.2], [0.24, 0.03, 0.24], COL.steel, { tile: "steel" }));
  parts.push(box([0.11, 0.03, 0.04], [0.24, 0.035, 0.34], COL.labelBlue, { tile: "concrete" }));
  return parts;
};

/** Kablo demeti: turuncu oluklu ana gövde, renkli dallar, uçlarda konnektör, bant sargıları. */
const kabloDemeti: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const y = 0.05;
  parts.push(cyl([0.09, 0.62, 0.09], [0, y, 0], c.main, { rot: X90, tile: "concrete" }));
  for (let i = 0; i < 9; i++) parts.push(cyl([0.1, 0.014, 0.1], [-0.27 + i * 0.068, y, 0], shade(c.main, 0.78), { rot: X90, tile: "concrete" }));
  for (const x of [-0.12, 0.2]) parts.push(cyl([0.096, 0.03, 0.096], [x, y, 0], COL.rubber, { rot: X90, tile: "concrete" }));
  const cols = ["#c0392b", "#2f6aa3", "#e3b02f", "#3f7a4f"];
  const branch = (len: number, ang: number, ox: number, oz: number, col: string, conn: string) => {
    const a = ang;
    const cx = ox + Math.cos(a) * len * 0.5,
      cz = oz + Math.sin(a) * len * 0.5;
    parts.push(cyl([0.035, len, 0.035], [cx, y, cz], col, { rot: [0, -a, PI / 2], tile: "concrete" }));
    const ex = ox + Math.cos(a) * len,
      ez = oz + Math.sin(a) * len;
    parts.push(box([0.07, 0.08, 0.1], [ex + Math.cos(a) * 0.04, 0.04, ez + Math.sin(a) * 0.04], conn, { rot: [0, -a, 0], tile: "concrete" }));
    parts.push(box([0.02, 0.03, 0.07], [ex + Math.cos(a) * 0.1, 0.045, ez + Math.sin(a) * 0.1], GOLD, { rot: [0, -a, 0], tile: "steel" }));
  };
  branch(0.3, 0.55, 0.31, 0.0, cols[0], COL.paper);
  branch(0.3, -0.55, 0.31, 0.0, cols[1], COL.plasticBlack);
  branch(0.25, 0.0, 0.31, 0.0, cols[2], COL.labelBlue);
  branch(0.3, PI - 0.55, -0.31, 0.0, cols[3], COL.plasticBlack);
  branch(0.3, PI + 0.55, -0.31, 0.0, cols[0], COL.paper);
  branch(0.22, PI, -0.31, 0.0, cols[1], COL.labelRed);
  return parts;
};

/** LED ampul: E27 ampul (opal küre + gövde + dişli duy) ve perakende kutusu. */
const ledLamba: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const bx = 0.16,
    bz = 0.2;
  // Kutu.
  parts.push(box([0.3, 0.48, 0.16], [-0.2, 0.24, -0.15], COL.paper, { tile: "concrete" }));
  parts.push(box([0.3, 0.1, 0.162], [-0.2, 0.43, -0.15], c.main, { tile: "concrete" }));
  parts.push(box([0.3, 0.06, 0.162], [-0.2, 0.04, -0.15], COL.labelBlue, { tile: "concrete" }));
  parts.push(cyl([0.18, 0.008, 0.18], [-0.2, 0.25, -0.0685], COL.glass, { rot: Z90, tile: "concrete" }));
  parts.push(cyl([0.12, 0.01, 0.12], [-0.2, 0.25, -0.066], "#fff6c0", { rot: Z90, tile: "concrete" }));
  parts.push(box([0.2, 0.02, 0.006], [-0.2, 0.12, -0.068], COL.labelRed, { tile: "concrete" }));
  // Ampul.
  parts.push(sph([0.27, 0.27, 0.27], [bx, 0.31, bz - 0.15], "#fbf6dc", { tile: "concrete" }));
  parts.push(cone([0.16, 0.12, 0.16], [bx, 0.145, bz - 0.15], COL.plasticWhite, { taper: 0.75, tile: "concrete" }));
  parts.push(cyl([0.115, 0.05, 0.115], [bx, 0.07, bz - 0.15], COL.chrome, { tile: "steel" }));
  for (const y of [0.06, 0.082]) parts.push(cyl([0.124, 0.01, 0.124], [bx, y, bz - 0.15], COL.steel, { tile: "steel" }));
  parts.push(cone([0.1, 0.03, 0.1], [bx, 0.015, bz - 0.15], COL.plasticBlack, { taper: 0.7, tile: "concrete" }));
  parts.push(cyl([0.03, 0.01, 0.03], [bx, 0.005, bz - 0.15], COL.steelDark, { tile: "steel" }));
  return parts;
};

/** Şarj cihazı: beyaz priz adaptörü (üstte iki pim), USB girişi, spiral kablo ve konnektör. */
const sarjCihazi: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  parts.push(box([0.3, 0.11, 0.3], [-0.15, 0.055, -0.1], c.main, { tile: "concrete" }));
  parts.push(box([0.3, 0.01, 0.3], [-0.15, 0.105, -0.1], shade(c.main, 1.04), { tile: "concrete" }));
  for (const x of [-0.19, -0.11]) {
    parts.push(box([0.022, 0.07, 0.008], [x, 0.14, -0.1], COL.steel, { tile: "steel" }));
    parts.push(cyl([0.014, 0.01, 0.014], [x, 0.168, -0.1], COL.steelDark, { rot: Z90, tile: "steel" }));
  }
  parts.push(box([0.07, 0.04, 0.006], [-0.15, 0.06, 0.054], COL.plasticBlack, { tile: "concrete" }));
  parts.push(box([0.05, 0.008, 0.01], [-0.15, 0.068, 0.058], COL.steel, { tile: "steel" }));
  parts.push(box([0.05, 0.012, 0.002], [-0.28, 0.09, 0.051], COL.labelBlue, { tile: "concrete" }));
  parts.push(cyl([0.02, 0.012, 0.02], [-0.04, 0.055, -0.1], COL.labelGreen, { rot: X90, tile: "concrete" }));
  // Kablo: bir halka sarım + uçlar.
  parts.push(cyl([0.026, 0.14, 0.026], [-0.15, 0.06, 0.13], COL.plasticWhite, { rot: Z90, tile: "concrete" }));
  parts.push(tor([0.34, 0.34, 0.036], [0.22, 0.02, 0.2], COL.plasticWhite, { rot: [PI / 2, 0, 0], tube: 0.1, tile: "concrete" }));
  parts.push(cyl([0.026, 0.28, 0.026], [0.06, 0.03, 0.2], COL.plasticWhite, { rot: X90, tile: "concrete" }));
  parts.push(box([0.07, 0.04, 0.09], [0.4, 0.025, 0.1], COL.plasticWhite, { tile: "concrete" }));
  parts.push(box([0.05, 0.022, 0.07], [0.4, 0.022, 0.18], COL.steel, { tile: "steel" }));
  parts.push(cyl([0.026, 0.12, 0.026], [0.32, 0.03, 0.2], COL.plasticWhite, { rot: [0, 0.5, PI / 2], tile: "concrete" }));
  return parts;
};

/** Güç kaynağı: delikli metal kutu, fan ızgarası (üst), ön yüzde klemens, anahtar, IEC girişi. */
const gucKaynagi: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  parts.push(box([0.62, 0.34, 0.5], [0, 0.17, 0], c.main, { tile: "steel" }));
  parts.push(box([0.64, 0.012, 0.52], [0, 0.337, 0], shade(c.main, 0.8), { tile: "steel" }));
  // Fan ızgarası.
  parts.push(tor([0.3, 0.3, 0.03], [0, 0.352, -0.02], COL.chrome, { rot: [PI / 2, 0, 0], tube: 0.1, tile: "steel" }));
  parts.push(cyl([0.26, 0.01, 0.26], [0, 0.343, -0.02], COL.rubber, { tile: "concrete" }));
  parts.push(box([0.3, 0.008, 0.012], [0, 0.358, -0.02], COL.chrome, { tile: "steel" }));
  parts.push(box([0.012, 0.008, 0.3], [0, 0.358, -0.02], COL.chrome, { tile: "steel" }));
  parts.push(cyl([0.14, 0.008, 0.14], [0, 0.356, -0.02], COL.chrome, { tile: "steel" }));
  parts.push(cyl([0.07, 0.014, 0.07], [0, 0.358, -0.02], COL.steelDark, { tile: "steel" }));
  // Havalandırma yarıkları (yan).
  for (let i = 0; i < 6; i++) parts.push(box([0.004, 0.02, 0.24], [0.312, 0.07 + i * 0.045, -0.04], COL.rubber, { tile: "concrete" }));
  parts.push(box([0.004, 0.08, 0.12], [0.312, 0.29, 0.14], COL.paper, { tile: "concrete" }));
  // Ön yüz (+z): klemens, IEC, anahtar, etiket.
  parts.push(box([0.4, 0.05, 0.006], [-0.1, 0.07, 0.253], COL.steelDark, { tile: "steel" }));
  parts.push(box([0.3, 0.08, 0.035], [-0.14, 0.155, 0.268], COL.labelGreen, { tile: "concrete" }));
  for (let i = 0; i < 5; i++) {
    parts.push(cyl([0.04, 0.02, 0.04], [-0.26 + i * 0.06, 0.16, 0.292], COL.steel, { rot: Z90, tile: "steel" }));
    parts.push(box([0.032, 0.006, 0.004], [-0.26 + i * 0.06, 0.16, 0.303], COL.steelDark, { rot: [0, 0, i * 0.5], tile: "steel" }));
  }
  parts.push(box([0.12, 0.09, 0.03], [0.2, 0.2, 0.263], COL.plasticBlack, { tile: "concrete" }));
  parts.push(box([0.07, 0.04, 0.01], [0.2, 0.2, 0.28], COL.rubber, { tile: "concrete" }));
  for (const s of [-1, 1]) parts.push(box([0.01, 0.014, 0.012], [0.2 + s * 0.022, 0.2, 0.285], COL.steel, { tile: "steel" }));
  parts.push(box([0.07, 0.045, 0.02], [0.2, 0.08, 0.26], COL.plasticBlack, { tile: "concrete" }));
  parts.push(box([0.05, 0.02, 0.02], [0.2, 0.09, 0.274], COL.labelRed, { rot: [0.4, 0, 0], tile: "concrete" }));
  parts.push(cyl([0.016, 0.01, 0.016], [0.03, 0.08, 0.26], COL.labelGreen, { rot: Z90, tile: "concrete" }));
  // Ayaklar.
  for (const x of [-1, 1]) for (const z of [-1, 1]) parts.push(box([0.05, 0.012, 0.05], [x * 0.27, 0.006, z * 0.22], COL.rubber, { tile: "concrete" }));
  return parts;
};

/** Kumanda: uzun yuvarlak siyah gövde (üstte düğme ızgarası), kırmızı güç, D-pad, renkli düğmeler, IR penceresi (+z). */
const kumanda: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const top = 0.052;
  parts.push(box([0.2, 0.05, 0.84], [0, 0.028, 0.0], c.main, { tile: "concrete" }));
  for (const s of [-1, 1]) parts.push(cyl([0.05, 0.84, 0.05], [s * 0.1, 0.028, 0], c.main, { rot: Z90, tile: "concrete" }));
  parts.push(cyl([0.2, 0.05, 0.2], [0, 0.028, -0.42], c.main, { tile: "concrete" }));
  parts.push(cyl([0.2, 0.05, 0.2], [0, 0.028, 0.42], c.main, { tile: "concrete" }));
  parts.push(box([0.12, 0.014, 0.03], [0, 0.04, 0.44], "#5a1c1c", { tile: "concrete" }));
  parts.push(box([0.16, 0.004, 0.7], [0, top + 0.001, -0.02], shade(c.main, 1.35), { tile: "concrete" }));
  parts.push(cyl([0.065, 0.012, 0.065], [0.0, top + 0.01, -0.33], COL.labelRed, { tile: "concrete" }));
  // D-pad.
  parts.push(cyl([0.16, 0.012, 0.16], [0, top + 0.01, -0.17], COL.fabricDark, { tile: "concrete" }));
  parts.push(cyl([0.06, 0.016, 0.06], [0, top + 0.012, -0.17], shade(COL.fabricDark, 1.5), { tile: "concrete" }));
  for (const [dx, dz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) parts.push(box([0.025, 0.014, 0.025], [dx * 0.055, top + 0.013, -0.17 + dz * 0.055], COL.paper, { tile: "concrete" }));
  // Renkli düğmeler.
  const cc = [COL.labelRed, COL.labelGreen, COL.gold, COL.labelBlue];
  for (let i = 0; i < 4; i++) parts.push(box([0.034, 0.012, 0.034], [-0.057 + i * 0.038, top + 0.01, -0.03], cc[i], { tile: "concrete" }));
  // Düğme ızgarası.
  for (let r = 0; r < 4; r++)
    for (let k = 0; k < 3; k++) parts.push(box([0.04, 0.012, 0.045], [(k - 1) * 0.052, top + 0.01, 0.07 + r * 0.075], k === 1 && r === 0 ? COL.labelBlue : COL.fabricGrey, { tile: "concrete" }));
  parts.push(box([0.05, 0.012, 0.03], [-0.052, top + 0.01, 0.38], COL.fabricGrey, { tile: "concrete" }));
  parts.push(box([0.05, 0.012, 0.03], [0.052, top + 0.01, 0.38], COL.fabricGrey, { tile: "concrete" }));
  return parts;
};

/** Kontrol ünitesi: gri metal pano, ekran + düğmeler, kablo rakorları; önünde DIN ray ve klemensler. */
const kontrolUnitesi: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  parts.push(box([0.52, 0.62, 0.2], [0, 0.31, -0.12], COL.steel, { tile: "steel" }));
  parts.push(box([0.46, 0.56, 0.02], [0, 0.31, -0.01], c.main, { tile: "steel" }));
  parts.push(box([0.52, 0.04, 0.012], [0, 0.31, -0.015], COL.steelDark, { tile: "steel" }));
  parts.push(box([0.3, 0.17, 0.014], [0, 0.45, 0.004], COL.rubber, { tile: "concrete" }));
  parts.push(box([0.26, 0.13, 0.006], [0, 0.45, 0.012], "#7fd3a0", { tile: "concrete" }));
  for (const y of [0.47, 0.44, 0.41]) parts.push(box([0.2 - (y === 0.44 ? 0.06 : 0), 0.012, 0.004], [-0.02, y, 0.016], "#1f6b45", { tile: "concrete" }));
  const cc = [COL.labelGreen, COL.labelRed, COL.gold, COL.labelBlue];
  for (let i = 0; i < 4; i++) parts.push(cyl([0.05, 0.016, 0.05], [-0.15 + i * 0.1, 0.27, 0.012], cc[i], { rot: Z90, tile: "concrete" }));
  for (let i = 0; i < 3; i++) parts.push(cyl([0.02, 0.012, 0.02], [-0.15 + i * 0.075, 0.2, 0.012], i === 0 ? COL.labelGreen : COL.paper, { rot: Z90, tile: "concrete" }));
  for (const x of [-1, 1]) for (const y of [0.04, 0.58]) parts.push(cyl([0.026, 0.012, 0.026], [x * 0.22, y, 0.01], COL.steelDark, { rot: Z90, tile: "steel" }));
  for (const p of parts) p.at = [p.at[0], p.at[1] + 0.07, p.at[2]];
  for (const x of [-0.14, 0, 0.14]) {
    parts.push(cyl([0.05, 0.07, 0.05], [x, 0.035, -0.12], COL.plasticBlack, { tile: "concrete" }));
    parts.push(cyl([0.07, 0.016, 0.07], [x, 0.012, -0.12], COL.plasticBlack, { tile: "concrete" }));
  }
  // DIN ray + klemensler (ön).
  parts.push(box([0.5, 0.012, 0.06], [0, 0.006, 0.26], COL.steel, { tile: "steel" }));
  parts.push(box([0.5, 0.014, 0.012], [0, 0.02, 0.26], COL.steelDark, { tile: "steel" }));
  const tc = [COL.labelBlue, COL.labelGreen, COL.paper, COL.labelRed, COL.fabricGrey];
  for (let i = 0; i < 5; i++) {
    parts.push(box([0.07, 0.11, 0.07], [-0.2 + i * 0.1, 0.06, 0.26], tc[i], { tile: "concrete" }));
    parts.push(cyl([0.026, 0.01, 0.026], [-0.2 + i * 0.1, 0.12, 0.26], COL.steel, { tile: "steel" }));
  }
  return parts;
};

/** Termostat: kare duvar plakası + yuvarlak beyaz gövde, koyu ekran halkası ve "21" rakamları. */
const termostat: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  parts.push(box([0.6, 0.04, 0.2], [0, 0.02, -0.06], COL.steelDark, { tile: "steel" }));
  parts.push(box([0.58, 0.6, 0.025], [0, 0.34, -0.12], COL.plasticWhite, { tile: "concrete" }));
  parts.push(box([0.5, 0.52, 0.006], [0, 0.34, -0.1], shade(COL.plasticWhite, 0.93), { tile: "concrete" }));
  const cy = 0.34,
    z0 = -0.09;
  parts.push(cyl([0.5, 0.09, 0.5], [0, cy, z0 + 0.045], c.main, { rot: Z90, tile: "concrete" }));
  parts.push(cyl([0.52, 0.02, 0.52], [0, cy, z0 + 0.03], COL.chrome, { rot: Z90, tile: "steel" }));
  parts.push(cyl([0.4, 0.012, 0.4], [0, cy, z0 + 0.094], COL.chrome, { rot: Z90, tile: "steel" }));
  parts.push(cyl([0.37, 0.016, 0.37], [0, cy, z0 + 0.098], COL.rubber, { rot: Z90, tile: "concrete" }));
  const seg = (ox: number, on: boolean[]) => {
    const w = 0.065,
      h = 0.1,
      t = 0.016;
    const z = z0 + 0.108;
    const S: [number, number, number, number][] = [
      [0, h, w, t], [-w / 2, h / 2, t, h], [w / 2, h / 2, t, h], [0, 0, w, t], [-w / 2, -h / 2, t, h], [w / 2, -h / 2, t, h], [0, -h, w, t],
    ];
    const map = [on[0], on[1], on[2], on[3], on[4], on[5], on[6]];
    S.forEach((s, i) => { if (map[i]) parts.push(box([s[2], s[3], 0.006], [ox + s[0], cy + s[1], z], "#9fe3ff", { tile: "concrete" })); });
  };
  seg(-0.06, [true, false, true, true, true, false, true]); // 2
  seg(0.06, [false, false, true, false, false, true, false]); // 1
  parts.push(cyl([0.02, 0.006, 0.02], [0.14, cy + 0.1, z0 + 0.108], "#9fe3ff", { rot: Z90, tile: "concrete" }));
  parts.push(box([0.2, 0.012, 0.006], [0, cy - 0.15, z0 + 0.108], COL.labelRed, { tile: "concrete" }));
  parts.push(box([0.1, 0.012, 0.006], [0.05, cy - 0.15, z0 + 0.108], COL.labelBlue, { tile: "concrete" }));
  return parts;
};

/** Elektrik motoru: nervürlü gövde, ayaklar, kama yuvalı mil, fan kapağı, üstte klemens kutusu. */
const elektrikMotoru: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  const cy = 0.22;
  parts.push(cyl([0.34, 0.44, 0.34], [0, cy, 0], c.main, { rot: X90, tile: "steel" }));
  for (let i = 0; i < 9; i++) parts.push(cyl([0.372, 0.018, 0.372], [-0.19 + i * 0.045, cy, 0], shade(c.main, 0.9), { rot: X90, tile: "steel" }));
  parts.push(cyl([0.33, 0.07, 0.33], [0.255, cy, 0], c.dark, { rot: X90, tile: "steel" }));
  parts.push(cone([0.18, 0.045, 0.18], [0.31, cy, 0], c.dark, { taper: 0.5, rot: [0, 0, -PI / 2], tile: "steel" }));
  // Mil + kama.
  parts.push(cyl([0.05, 0.16, 0.05], [0.4, cy, 0], COL.chrome, { rot: X90, tile: "steel" }));
  parts.push(box([0.1, 0.01, 0.014], [0.42, cy + 0.025, 0], COL.steelDark, { tile: "steel" }));
  // Fan kapağı (arka).
  parts.push(cyl([0.33, 0.08, 0.33], [-0.27, cy, 0], COL.plasticBlack, { rot: X90, tile: "concrete" }));
  parts.push(cone([0.31, 0.06, 0.31], [-0.34, cy, 0], COL.plasticBlack, { taper: 0.55, rot: [0, 0, PI / 2], tile: "concrete" }));
  for (let i = 0; i < 6; i++) parts.push(box([0.03, 0.012, 0.3], [-0.24 - 0.0, cy - 0.12 + i * 0.048, 0], COL.steelDark, { tile: "steel" }));
  // Ayaklar.
  parts.push(box([0.44, 0.04, 0.32], [0, 0.03, 0], c.dark, { tile: "steel" }));
  for (const x of [-0.16, 0.16]) for (const z of [-0.14, 0.14]) parts.push(cyl([0.03, 0.045, 0.03], [x, 0.0225, z], COL.steelDark, { tile: "steel" }));
  // Klemens kutusu.
  parts.push(box([0.17, 0.09, 0.17], [0.0, cy + 0.2, 0], c.dark, { tile: "steel" }));
  parts.push(box([0.18, 0.02, 0.18], [0, cy + 0.255, 0], shade(c.dark, 1.2), { tile: "steel" }));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(cyl([0.016, 0.01, 0.016], [sx * 0.07, cy + 0.27, sz * 0.07], COL.steel, { tile: "steel" }));
  parts.push(cyl([0.05, 0.05, 0.05], [0.0, cy + 0.2, 0.13], COL.plasticBlack, { rot: Z90, tile: "concrete" }));
  // Plaka (+z).
  parts.push(box([0.14, 0.07, 0.006], [0.02, cy + 0.02, 0.171], COL.steel, { tile: "steel" }));
  parts.push(box([0.1, 0.012, 0.004], [0.02, cy + 0.03, 0.175], COL.labelRed, { tile: "steel" }));
  return parts;
};

/** Güvenlik kamerası: duvar plakası, mafsallı kol, beyaz bullet gövde, güneşlik, lens (+z) ve IR LED halkası. */
const guvenlikKamerasi: ModelFn = (c) => {
  const parts: PartSpec[] = [];
  parts.push(box([0.4, 0.04, 0.34], [0, 0.02, -0.1], COL.steelDark, { tile: "steel" }));
  parts.push(box([0.34, 0.58, 0.03], [0, 0.31, -0.26], COL.fabricLight, { tile: "concrete" }));
  for (const sx of [-1, 1]) for (const y of [0.1, 0.52]) parts.push(cyl([0.026, 0.01, 0.026], [sx * 0.12, y, -0.24], COL.steel, { rot: Z90, tile: "steel" }));
  parts.push(box([0.16, 0.14, 0.1], [0, 0.38, -0.2], c.main, { tile: "concrete" }));
  parts.push(cyl([0.07, 0.2, 0.07], [0, 0.4, -0.1], c.main, { rot: Z90, tile: "concrete" }));
  parts.push(sph([0.11, 0.11, 0.11], [0, 0.4, -0.0], c.main, { tile: "concrete" }));
  parts.push(cyl([0.02, 0.07, 0.02], [0.08, 0.4, -0.0], COL.steelDark, { rot: X90, tile: "steel" }));
  // Gövde.
  parts.push(cyl([0.16, 0.44, 0.16], [0, 0.4, 0.1], c.main, { rot: Z90, tile: "concrete" }));
  parts.push(cyl([0.18, 0.04, 0.18], [0, 0.4, 0.31], COL.plasticBlack, { rot: Z90, tile: "concrete" }));
  parts.push(cyl([0.14, 0.01, 0.14], [0, 0.4, 0.335], COL.rubber, { rot: Z90, tile: "concrete" }));
  parts.push(cyl([0.08, 0.008, 0.08], [0, 0.4, 0.34], "#2a4a66", { rot: Z90, tile: "steel" }));
  parts.push(cyl([0.04, 0.008, 0.04], [0, 0.4, 0.346], "#6aa4d6", { rot: Z90, tile: "steel" }));
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4;
    parts.push(box([0.016, 0.016, 0.01], [Math.cos(a) * 0.058, 0.4 + Math.sin(a) * 0.058, 0.342], "#a31f2a", { tile: "concrete" }));
  }
  // Güneşlik.
  parts.push(box([0.21, 0.014, 0.4], [0, 0.49, 0.14], COL.plasticWhite, { tile: "concrete" }));
  parts.push(box([0.21, 0.04, 0.014], [0, 0.472, 0.34], COL.plasticWhite, { tile: "concrete" }));
  parts.push(cyl([0.014, 0.1, 0.014], [0, 0.35, -0.1], COL.plasticBlack, { tile: "concrete" }));
  return parts;
};

export const MODELS: Record<string, ModelFn> = {
  bakir,
  "silikon-yonga": silikonYonga,
  "pasif-bilesen": pasifBilesen,
  "bos-pcb": bosPcb,
  "devre-karti": devreKarti,
  "led-modul": ledModul,
  sensor,
  "bakir-kablo": bakirKablo,
  konnektor,
  "kablo-demeti": kabloDemeti,
  "led-lamba": ledLamba,
  "sarj-cihazi": sarjCihazi,
  "guc-kaynagi": gucKaynagi,
  kumanda,
  "kontrol-unitesi": kontrolUnitesi,
  termostat,
  "elektrik-motoru": elektrikMotoru,
  "guvenlik-kamerasi": guvenlikKamerasi,
};

// food kolu ürün modelleri (docs/PRODUCT_MODELS.md). Birim metre, taban y=0, ön yüz +z.
import { box, COL, cone, cyl, footprint, shade, sph, tor, type ModelFn, type PartSpec } from "./kit.ts";

const PI = Math.PI;
const rnd = (i: number) => Math.abs(Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1;
const JUTE = "#a98a58";
const KRAFT = COL.cardboard;

/** Yumuşak, şişkin jüt çuval: yuvarlak karın, omuza daralan üst, devrilmiş kıvrık ağız ve içinde tane (merkez x,z; taban y). */
const juteSack = (p: PartSpec[], x: number, z: number, y: number, s: number, grain: string, grainCol: string, band: string) => {
  const o = (dx: number, yy: number, dz: number): [number, number, number] => [x + dx * s, y + yy * s, z + dz * s];
  const z3 = (w: number, h: number, d: number): [number, number, number] => [w * s, h * s, d * s];
  p.push(cyl(z3(0.34, 0.04, 0.26), o(0, 0.02, 0), shade(JUTE, 0.8), { tile: "concrete" }));
  p.push(sph(z3(0.46, 0.34, 0.36), o(0, 0.19, 0), JUTE, { tile: "concrete" }));
  p.push(sph(z3(0.4, 0.3, 0.32), o(0.01, 0.31, 0), shade(JUTE, 1.06), { tile: "concrete" }));
  p.push(sph(z3(0.16, 0.2, 0.2), o(0.2, 0.2, 0.08), shade(JUTE, 0.92), { tile: "concrete" }));
  p.push(cone(z3(0.34, 0.14, 0.28), o(0, 0.44, 0), shade(JUTE, 0.95), { taper: 0.75, tile: "concrete" }));
  p.push(tor(z3(0.32, 0.32, 0.09), o(0, 0.52, 0), shade(JUTE, 1.1), { rot: [PI / 2, 0, 0], tube: 0.3, tile: "concrete" }));
  p.push(cyl(z3(0.24, 0.03, 0.24), o(0, 0.53, 0), shade(JUTE, 0.5), { tile: "concrete" }));
  p.push(sph(z3(0.24, 0.1, 0.24), o(0, 0.545, 0), grain, { tile: "concrete" }));
  for (let i = 0; i < 7; i++) p.push(sph(z3(0.04, 0.03, 0.03), o((rnd(i + 3) - 0.5) * 0.2, 0.585, (rnd(i + 7) - 0.5) * 0.18), grainCol, { rot: [rnd(i), rnd(i + 4), 0], tile: "concrete" }));
  p.push(tor(z3(0.34, 0.34, 0.05), o(0, 0.4, 0), COL.woodDark, { rot: [PI / 2, 0, 0], tube: 0.22, tile: "concrete" }));
  p.push(box(z3(0.01, 0.34, 0.01), o(-0.14, 0.2, 0.15), shade(JUTE, 0.7), { rot: [0, 0, 0.2], tile: "concrete" }));
  p.push(box(z3(0.2, 0.12, 0.012), o(0, 0.22, 0.176), band, { tile: "concrete" }));
  p.push(box(z3(0.12, 0.014, 0.014), o(0, 0.22, 0.18), COL.paper, { tile: "concrete" }));
};

/** Buğday: şişkin, ağzı kıvrık jüt çuval (altın tane dolu), çuvaldan uzanan başaklar + yatan ikinci çuval. */
const bugday: ModelFn = (c) => {
  const p: PartSpec[] = [];
  juteSack(p, -0.14, -0.1, 0, 1.0, "#d8b04a", c.main, COL.labelRed);
  // Buğday başakları: ince sap, taneli başak, sakal.
  for (let i = 0; i < 6; i++) {
    const tilt = (i - 2.5) * 0.11,
      x = -0.14 + (i - 2.5) * 0.055,
      z = -0.1 + (i % 2 ? 0.05 : -0.04);
    p.push(cyl([0.012, 0.3, 0.012], [x + tilt * 0.12, 0.7, z], shade(c.main, 1.1), { rot: [0, 0, -tilt], tile: "concrete" }));
    p.push(sph([0.05, 0.16, 0.04], [x + tilt * 0.3, 0.88 + (i % 3) * 0.02, z], shade(c.main, 0.95), { rot: [0, 0, -tilt], tile: "concrete" }));
    for (const [dx, dr] of [[-0.02, 0.12], [0.02, -0.12]] as [number, number][])
      p.push(cyl([0.006, 0.12, 0.006], [x + tilt * 0.3 + dx, 0.99 + (i % 3) * 0.015, z], shade(c.main, 1.2), { rot: [0, 0, -tilt + dr], tile: "concrete" }));
  }
  // Yatan çuval (ağzı sağa doğru bağlı).
  p.push(sph([0.5, 0.26, 0.34], [0.26, 0.15, 0.27], JUTE, { rot: [0, 0.35, 0], tile: "concrete" }));
  p.push(sph([0.3, 0.2, 0.3], [0.2, 0.22, 0.24], shade(JUTE, 1.08), { rot: [0, 0.35, 0], tile: "concrete" }));
  p.push(cone([0.14, 0.14, 0.14], [0.5, 0.14, 0.18], shade(JUTE, 0.9), { taper: 0.4, rot: [0, 0.35, -PI / 2], tile: "concrete" }));
  p.push(cyl([0.07, 0.03, 0.07], [0.56, 0.14, 0.17], COL.woodDark, { rot: [0, 0.35, -PI / 2], tile: "concrete" }));
  p.push(box([0.2, 0.1, 0.012], [0.23, 0.15, 0.435], COL.labelRed, { rot: [0, 0.35, 0], tile: "concrete" }));
  return p;
};

/** Çiğ süt: üç paslanmaz süt güğümü (gövde, omuz, boyun, kapak, kulplar). */
const cigSut: ModelFn = (c) => {
  const p: PartSpec[] = [];
  const spots: [number, number][] = [
    [-0.21, -0.12],
    [0.21, -0.12],
    [0, 0.19],
  ];
  spots.forEach(([x, z], i) => {
    p.push(cyl([0.3, 0.46, 0.3], [x, 0.23, z], COL.steel, { tile: "steel" }));
    p.push(cyl([0.315, 0.035, 0.315], [x, 0.02, z], COL.steelDark, { tile: "steel" }));
    p.push(cyl([0.31, 0.02, 0.31], [x, 0.4, z], COL.steelDark, { tile: "steel" }));
    p.push(cone([0.3, 0.12, 0.3], [x, 0.52, z], c.main, { taper: 0.5, tile: "steel" }));
    p.push(cyl([0.15, 0.06, 0.15], [x, 0.61, z], COL.steel, { tile: "steel" }));
    p.push(cone([0.19, 0.07, 0.19], [x, 0.675, z], i === 2 ? COL.labelBlue : c.main, { taper: 0.5, tile: "steel" }));
    p.push(box([0.03, 0.03, 0.03], [x, 0.725, z], COL.steelDark, { tile: "steel" }));
    for (const sx of [-1, 1]) p.push(box([0.07, 0.02, 0.03], [x + sx * 0.165, 0.5, z], COL.steelDark, { rot: [0, 0, sx * 0.4], tile: "steel" }));
    p.push(box([0.1, 0.1, 0.004], [x, 0.26, z + 0.152], COL.labelBlue, { tile: "concrete" }));
  });
  return p;
};

/** Pillow çuval yardımcısı: dolgun yatan çuval + üst dikiş + baskı bandı. */
const sack = (p: PartSpec[], col: string, x: number, y: number, z: number, w: number, h: number, d: number, band: string, yaw = 0) => {
  const r: [number, number, number] = [0, yaw, 0];
  const s = Math.sin(yaw),
    co = Math.cos(yaw);
  const at = (dx: number, yy: number, dz: number): [number, number, number] => [x + dx * co + dz * s, y + yy, z - dx * s + dz * co];
  p.push(box([w, h, d], at(0, h / 2, 0), col, { rot: r, tile: "concrete" }));
  p.push(box([w * 0.94, h * 0.3, d * 0.96], at(0, h * 0.95, 0), shade(col, 0.96), { rot: r, tile: "concrete" }));
  p.push(box([w, 0.01, 0.01], at(0, h * 1.02, d * 0.36), shade(col, 0.7), { rot: r, tile: "concrete" }));
  p.push(box([w * 0.7, h * 0.4, 0.006], at(0, h * 0.5, d / 2 + 0.002), band, { rot: r, tile: "concrete" }));
};

/** Şeker: üst üste yatan beyaz 50 kg çuvallar, mavi baskı bandı. */
const seker: ModelFn = (c) => {
  const p: PartSpec[] = [];
  for (const x of [-0.23, 0.23]) {
    sack(p, c.main, x, 0, 0, 0.44, 0.13, 0.62, COL.labelBlue);
    sack(p, c.main, x * 0.9 + (x < 0 ? 0.02 : -0.02), 0.14, 0, 0.44, 0.13, 0.62, COL.labelBlue, x < 0 ? 0.05 : -0.05);
  }
  sack(p, c.main, 0, 0.28, 0, 0.44, 0.13, 0.62, COL.labelBlue, 0.04);
  p.push(box([0.2, 0.02, 0.006], [0, 0.33, 0.316], COL.labelRed, { rot: [0, 0.04, 0], tile: "concrete" }));
  return p;
};

/** Meyve: tahta çıtalı sandık, portakal dolgusu, üstte portakallar + elma; önde dağınık meyve. */
const meyve: ModelFn = (c) => {
  const p: PartSpec[] = [];
  const Z = -0.12;
  p.push(box([0.6, 0.02, 0.4], [0, 0.01, Z], COL.woodDark, { tile: "wood" }));
  p.push(box([0.54, 0.16, 0.34], [0, 0.16, Z], c.main, { tile: "concrete" }));
  for (const y of [0.05, 0.12, 0.19, 0.26])
    for (const sz of [-1, 1]) p.push(box([0.62, 0.05, 0.015], [0, y, Z + sz * 0.195], COL.woodLight, { tile: "wood" }));
  for (const y of [0.05, 0.12, 0.19, 0.26]) for (const sx of [-1, 1]) p.push(box([0.015, 0.05, 0.36], [sx * 0.3, y, Z], COL.woodLight, { tile: "wood" }));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push(box([0.04, 0.3, 0.04], [sx * 0.29, 0.15, Z + sz * 0.185], COL.woodDark, { tile: "wood" }));
  p.push(box([0.14, 0.05, 0.004], [0.1, 0.19, Z + 0.205], COL.labelRed, { tile: "concrete" }));
  // Üst meyveler.
  p.push(sph([0.14, 0.14, 0.14], [-0.15, 0.3, Z - 0.07], c.main, { tile: "concrete" }));
  p.push(sph([0.14, 0.14, 0.14], [0.05, 0.3, Z - 0.05], shade(c.main, 1.08), { tile: "concrete" }));
  p.push(sph([0.14, 0.14, 0.14], [0.2, 0.3, Z + 0.06], c.main, { tile: "concrete" }));
  p.push(sph([0.14, 0.13, 0.14], [-0.1, 0.3, Z + 0.09], COL.labelRed, { tile: "concrete" }));
  // Önde dağınık.
  p.push(sph([0.13, 0.12, 0.13], [0.16, 0.06, 0.3], COL.labelRed, { tile: "concrete" }));
  p.push(box([0.03, 0.02, 0.01], [0.16, 0.13, 0.3], COL.labelGreen, { rot: [0, 0.6, 0.3], tile: "concrete" }));
  return p;
};

/** Kakao: şişkin, ağzı kıvrık jüt çuval (kakao çekirdeği dolu) + önde nervürlü kakao meyveleri ve çekirdekler. */
const kakao: ModelFn = (c) => {
  const p: PartSpec[] = [];
  const bean = shade(c.main, 0.8);
  juteSack(p, -0.17, -0.12, 0, 1.0, bean, shade(c.main, 0.65), COL.labelGreen);
  // Kakao meyveleri: sarı-turuncu, uzun, sivri uçlu, boyuna nervürlü.
  const pods: [number, number, number][] = [
    [0.25, 0.09, 0.18],
    [0.08, 0.09, 0.34],
    [0.36, 0.09, -0.08],
  ];
  pods.forEach(([x, y, z], i) => {
    const col = i === 1 ? "#d98a2a" : "#c9722a";
    const yaw = 0.5 * i + 0.3;
    const ax: [number, number, number] = [Math.sin(yaw), 0, Math.cos(yaw)];
    p.push(sph([0.15, 0.17, 0.3], [x, y, z], col, { rot: [0, yaw, 0], tile: "concrete" }));
    p.push(cone([0.07, 0.1, 0.07], [x + ax[0] * 0.17, y, z + ax[2] * 0.17], shade(col, 0.85), { taper: 0.2, rot: [PI / 2, yaw, 0], tile: "concrete" }));
    for (const dx of [-0.045, 0, 0.045])
      p.push(box([0.008, 0.008, 0.24], [x + Math.cos(yaw) * dx, y + 0.075 - Math.abs(dx) * 0.4, z - Math.sin(yaw) * dx], shade(col, 0.62), { rot: [0, yaw, 0], tile: "concrete" }));
  });
  for (let i = 0; i < 6; i++) p.push(sph([0.04, 0.025, 0.028], [0.0 + rnd(i + 20) * 0.3, 0.014, 0.12 + rnd(i + 25) * 0.1], bean, { rot: [0, rnd(i), 0], tile: "concrete" }));
  return p;
};

/** Ambalaj: düz katlı karton levha yığını (bantlı) + açık kapaklı kurulu koli. */
const ambalaj: ModelFn = (c) => {
  const p: PartSpec[] = [];
  const X = -0.2;
  for (let i = 0; i < 4; i++) p.push(box([0.6, 0.045, 0.78], [X + (rnd(i) - 0.5) * 0.02, 0.0225 + i * 0.048, (rnd(i + 5) - 0.5) * 0.03], i % 2 ? shade(c.main, 0.93) : c.main, { rot: [0, (rnd(i + 2) - 0.5) * 0.06, 0], tile: "concrete" }));
  p.push(box([0.62, 0.2, 0.05], [X, 0.095, 0.0], COL.labelRed, { tile: "concrete" }));
  p.push(box([0.62, 0.2, 0.012], [X, 0.095, 0.22], COL.steelDark, { tile: "concrete" }));
  p.push(box([0.3, 0.004, 0.2], [X, 0.196, 0.0], COL.paper, { tile: "concrete" }));
  // Kurulu koli.
  const bx = 0.28,
    bz = 0.05,
    w = 0.34,
    d = 0.3,
    h = 0.3;
  p.push(box([w, 0.012, d], [bx, 0.006, bz], shade(c.main, 0.8), { tile: "concrete" }));
  p.push(box([w, h, 0.012], [bx, h / 2, bz + d / 2], c.main, { tile: "concrete" }));
  p.push(box([w, h, 0.012], [bx, h / 2, bz - d / 2], shade(c.main, 0.9), { tile: "concrete" }));
  for (const sx of [-1, 1]) p.push(box([0.012, h, d], [bx + sx * w / 2, h / 2, bz], shade(c.main, 0.95), { tile: "concrete" }));
  p.push(box([w - 0.02, 0.012, d - 0.02], [bx, 0.014, bz], shade(c.main, 0.55), { tile: "concrete" }));
  // Açık kapaklar.
  p.push(box([w, 0.012, 0.15], [bx, h + 0.04, bz + d / 2 + 0.065], c.main, { rot: [-0.55, 0, 0], tile: "concrete" }));
  p.push(box([w, 0.012, 0.15], [bx, h + 0.04, bz - d / 2 - 0.065], shade(c.main, 0.9), { rot: [0.55, 0, 0], tile: "concrete" }));
  for (const sx of [-1, 1]) p.push(box([0.15, 0.012, d], [bx + sx * (w / 2 + 0.065), h + 0.04, bz], shade(c.main, 1.05), { rot: [0, 0, sx * 0.55], tile: "concrete" }));
  p.push(box([0.14, 0.1, 0.004], [bx, 0.17, bz + d / 2 + 0.008], COL.paper, { tile: "concrete" }));
  p.push(box([0.05, 0.05, 0.006], [bx, 0.17, bz + d / 2 + 0.01], COL.labelBlue, { tile: "concrete" }));
  return p;
};

/** Un: ayakta duran dar kâğıt çuvallar, kırmızı bant ve buğday başağı simgesi. */
const un: ModelFn = (c) => {
  const p: PartSpec[] = [];
  const spots: [number, number, number][] = [
    [-0.27, -0.05, 0.1],
    [0.0, -0.1, -0.05],
    [0.27, 0.0, -0.12],
  ];
  for (const [x, z, yaw] of spots) {
    const s = Math.sin(yaw),
      co = Math.cos(yaw);
    const at = (dx: number, y: number, dz: number): [number, number, number] => [x + dx * co + dz * s, y, z - dx * s + dz * co];
    const r: [number, number, number] = [0, yaw, 0];
    p.push(box([0.26, 0.52, 0.13], at(0, 0.26, 0), c.main, { rot: r, tile: "concrete" }));
    p.push(box([0.26, 0.04, 0.1], at(0, 0.54, 0), shade(c.main, 0.85), { rot: r, tile: "concrete" }));
    p.push(box([0.27, 0.016, 0.135], at(0, 0.5, 0), shade(c.main, 0.65), { rot: r, tile: "concrete" }));
    p.push(box([0.27, 0.1, 0.006], at(0, 0.3, 0.067), COL.labelRed, { rot: r, tile: "concrete" }));
    p.push(box([0.006, 0.12, 0.004], at(0, 0.4, 0.068), COL.gold, { rot: r, tile: "concrete" }));
    for (const sx of [-1, 1]) p.push(box([0.05, 0.016, 0.004], at(sx * 0.03, 0.43 + 0.015, 0.068), COL.gold, { rot: [0, yaw, sx * 0.6], tile: "concrete" }));
  }
  return p;
};

/** Kepekli yem: dolgun, üstü açık dokuma çuvallar; biri pelet dolu; yeşil etiket bandı. */
const kepekliYem: ModelFn = (c) => {
  const p: PartSpec[] = [];
  const bag = (x: number, z: number, yaw: number, open: boolean) => {
    const s = Math.sin(yaw),
      co = Math.cos(yaw);
    const at = (dx: number, y: number, dz: number): [number, number, number] => [x + dx * co + dz * s, y, z - dx * s + dz * co];
    const r: [number, number, number] = [0, yaw, 0];
    p.push(box([0.42, 0.56, 0.24], at(0, 0.28, 0), c.main, { rot: r, tile: "concrete" }));
    p.push(box([0.44, 0.06, 0.26], at(0, 0.58, 0), shade(c.main, 0.82), { rot: r, tile: "concrete" }));
    p.push(box([0.43, 0.012, 0.25], at(0, 0.1, 0), shade(c.main, 0.7), { rot: r, tile: "concrete" }));
    p.push(box([0.43, 0.012, 0.25], at(0, 0.3, 0), shade(c.main, 0.7), { rot: r, tile: "concrete" }));
    p.push(box([0.43, 0.14, 0.006], at(0, 0.38, 0.123), COL.labelGreen, { rot: r, tile: "concrete" }));
    p.push(cyl([0.07, 0.01, 0.07], at(-0.1, 0.38, 0.128), COL.paper, { rot: [PI / 2, yaw, 0], tile: "concrete" }));
    p.push(box([0.17, 0.02, 0.006], at(0.07, 0.4, 0.127), COL.paper, { rot: r, tile: "concrete" }));
    p.push(box([0.12, 0.016, 0.006], at(0.07, 0.355, 0.127), COL.paper, { rot: r, tile: "concrete" }));
    if (open) {
      p.push(box([0.36, 0.03, 0.18], at(0, 0.6, 0), "#5a4a30", { rot: r, tile: "concrete" }));
      for (let i = 0; i < 9; i++) p.push(cyl([0.035, 0.04, 0.035], at((rnd(i) - 0.5) * 0.3, 0.64 + rnd(i + 3) * 0.02, (rnd(i + 9) - 0.5) * 0.14), i % 2 ? "#8a6a3c" : "#6c5230", { rot: [rnd(i) * 1.5, rnd(i + 2) * 3, 0], tile: "concrete" }));
    } else p.push(box([0.4, 0.03, 0.04], at(0, 0.62, 0), shade(c.main, 0.7), { rot: r, tile: "concrete" }));
  };
  bag(-0.2, -0.04, 0.12, true);
  bag(0.22, 0.02, -0.18, false);
  return p;
};

/** İrmik: sarı iri çuvallar yatık, bağlı köşe kulaklı; mavi bant ve tahıl simgesi. */
const irmik: ModelFn = (c) => {
  const p: PartSpec[] = [];
  for (const x of [-0.24, 0.24]) sack(p, c.main, x, 0, 0.0, 0.42, 0.15, 0.6, COL.labelBlue, x < 0 ? 0.06 : -0.06);
  sack(p, c.main, 0, 0.16, 0, 0.42, 0.15, 0.6, COL.labelBlue, 0.0);
  // Bağlı uç kulakları.
  for (const x of [-0.17, 0.17]) p.push(cone([0.09, 0.07, 0.09], [x, 0.345, -0.28], shade(c.main, 0.8), { taper: 0.25, tile: "concrete" }));
  p.push(cyl([0.074, 0.014, 0.074], [0.17, 0.32, -0.28], COL.labelRed, { tile: "concrete" }));
  p.push(cyl([0.074, 0.014, 0.074], [-0.17, 0.32, -0.28], COL.labelRed, { tile: "concrete" }));
  p.push(cyl([0.1, 0.006, 0.1], [0, 0.22, 0.31], COL.paper, { rot: [PI / 2, 0, 0], tile: "concrete" }));
  return p;
};

/** Makarna: şeffaf kalem paketi, spagetti paketi, gevşek spagetti demeti ve kalem makarnalar. */
const makarna: ModelFn = (c) => {
  const p: PartSpec[] = [];
  // Kalem makarna paketi (ayakta).
  p.push(box([0.22, 0.34, 0.08], [-0.28, 0.17, -0.05], COL.plasticWhite, { rot: [0, 0.2, 0], tile: "concrete" }));
  p.push(box([0.2, 0.26, 0.084], [-0.28, 0.15, -0.05], c.main, { rot: [0, 0.2, 0], tile: "concrete" }));
  p.push(box([0.22, 0.04, 0.09], [-0.28, 0.34, -0.05], COL.labelBlue, { rot: [0, 0.2, 0], tile: "concrete" }));
  p.push(box([0.17, 0.1, 0.006], [-0.265, 0.2, -0.005], COL.labelRed, { rot: [0, 0.2, 0], tile: "concrete" }));
  // Spagetti paketi (yatık, uzun).
  p.push(box([0.6, 0.06, 0.1], [0.1, 0.03, -0.1], c.main, { rot: [0, -0.1, 0], tile: "concrete" }));
  p.push(box([0.66, 0.05, 0.075], [0.1, 0.03, -0.1], shade(c.main, 0.9), { rot: [0, -0.1, 0], tile: "concrete" }));
  p.push(box([0.2, 0.062, 0.102], [0.1, 0.03, -0.1], COL.labelRed, { rot: [0, -0.1, 0], tile: "concrete" }));
  // Gevşek demet.
  p.push(cyl([0.07, 0.56, 0.07], [0.1, 0.035, 0.12], c.main, { rot: [0, 0, PI / 2], tile: "concrete" }));
  for (const x of [-0.12, 0.32]) p.push(cyl([0.074, 0.03, 0.074], [x + 0.0, 0.035, 0.12], COL.labelRed, { rot: [0, 0, PI / 2], tile: "concrete" }));
  for (let i = 0; i < 4; i++) p.push(cyl([0.012, 0.18, 0.012], [0.4 + i * 0.02, 0.035 + (i - 1.5) * 0.015, 0.12 + (i - 1.5) * 0.012], shade(c.main, 1.05), { rot: [0, 0.08 * i, PI / 2], tile: "concrete" }));
  // Kalem makarnalar.
  const pen: [number, number, number][] = [
    [0.0, 0.3, 0.3],
    [0.12, 0.3, -0.3],
    [0.25, 0.3, 0.7],
    [-0.1, 0.3, 0.45],
    [0.4, 0.28, 0.2],
  ];
  pen.forEach(([x, , yaw], i) => {
    p.push(cyl([0.03, 0.07, 0.03], [x - 0.05, 0.016, 0.31 + (i % 2) * 0.05], c.main, { rot: [PI / 2 - 0.7, yaw, PI / 2], tile: "concrete" }));
  });
  return p;
};

/** Ekmek: üç somun/baget: kesik çizgili altın kabuk; biri uzun baget, biri yuvarlak somun. */
const ekmek: ModelFn = (c) => {
  const p: PartSpec[] = [];
  const crust = shade(c.main, 0.82),
    cut = shade(c.main, 1.18);
  const loaf = (x: number, z: number, yaw: number, w: number, h: number, d: number, n: number) => {
    const s = Math.sin(yaw),
      co = Math.cos(yaw);
    const at = (dx: number, y: number, dz: number): [number, number, number] => [x + dx * co + dz * s, y, z - dx * s + dz * co];
    p.push(sph([w, h, d], at(0, h / 2, 0), crust, { rot: [0, yaw, 0], tile: "concrete" }));
    for (let i = 0; i < n; i++) p.push(box([0.012, 0.012, d * 0.55], at(((i + 0.5) / n - 0.5) * w * 0.62, h * 0.93, 0), cut, { rot: [0, yaw + 0.55, 0], tile: "concrete" }));
  };
  loaf(-0.12, -0.2, 0.15, 0.5, 0.17, 0.24, 4);
  loaf(0.2, 0.12, -0.2, 0.4, 0.17, 0.22, 3);
  loaf(-0.3, 0.26, 0.5, 0.2, 0.17, 0.2, 2);
  // Baget.
  p.push(cyl([0.085, 0.62, 0.085], [0.12, 0.06, -0.37], crust, { rot: [0, 0, PI / 2 - 0.05], tile: "concrete" }));
  for (let i = 0; i < 5; i++) p.push(box([0.012, 0.012, 0.05], [-0.07 + i * 0.1, 0.092, -0.37 - i * 0.002], cut, { rot: [0, 0.8, 0], tile: "concrete" }));
  return p;
};

/** Yufka: ince, yuvarlak yufka yığını (kâğıt bantlı) + yanında küçük, kavrulmuş benekli yığın. */
const yufka: ModelFn = (c) => {
  const p: PartSpec[] = [];
  const tones = [c.main, shade(c.main, 0.95), "#ecd9b5", shade(c.main, 0.9), c.main];
  tones.forEach((t, i) => p.push(cyl([0.62 - i * 0.004, 0.032, 0.62 - i * 0.004], [-0.14 + (rnd(i) - 0.5) * 0.02, 0.016 + i * 0.032, -0.02 + (rnd(i + 3) - 0.5) * 0.03], t, { tile: "concrete" })));
  p.push(cyl([0.63, 0.04, 0.63], [-0.14, 0.09, -0.02], COL.labelRed, { tile: "concrete" }));
  p.push(box([0.22, 0.03, 0.004], [-0.14, 0.09, 0.3], COL.paper, { tile: "concrete" }));
  // İkinci yığın, kavrulmuş benekler.
  for (let i = 0; i < 3; i++) p.push(cyl([0.4, 0.03, 0.4], [0.3, 0.015 + i * 0.03, 0.26], i % 2 ? shade(c.main, 0.93) : c.main, { rot: [0, 0, 0], tile: "concrete" }));
  for (let i = 0; i < 5; i++) p.push(cyl([0.045, 0.004, 0.045], [0.3 + (rnd(i) - 0.5) * 0.28, 0.092, 0.26 + (rnd(i + 8) - 0.5) * 0.28], "#a8743c", { tile: "concrete" }));
  return p;
};

/** Bisküvi: turuncu baskılı uzun paket + dağınık yuvarlak ve kare delikli bisküviler. */
const biskuvi: ModelFn = (c) => {
  const p: PartSpec[] = [];
  const pk = "#e07a22";
  p.push(box([0.6, 0.1, 0.2], [0, 0.05, -0.12], pk, { rot: [0, -0.12, 0], tile: "concrete" }));
  for (const sx of [-1, 1]) p.push(box([0.025, 0.11, 0.21], [sx * 0.305, 0.055, -0.12 + sx * 0.037], shade(pk, 0.75), { rot: [0, -0.12, 0], tile: "concrete" }));
  p.push(box([0.4, 0.002, 0.15], [0, 0.101, -0.12], shade(pk, 1.15), { rot: [0, -0.12, 0], tile: "concrete" }));
  p.push(cyl([0.1, 0.004, 0.1], [-0.05, 0.103, -0.115], c.main, { rot: [0, -0.12, 0], tile: "concrete" }));
  p.push(box([0.14, 0.004, 0.04], [0.14, 0.103, -0.14], COL.paper, { rot: [0, -0.12, 0], tile: "concrete" }));
  p.push(box([0.3, 0.04, 0.004], [0, 0.05, -0.014], COL.paper, { rot: [0, -0.12, 0], tile: "concrete" }));
  // Bisküviler.
  const dots = (x: number, y: number, z: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * PI * 2;
      p.push(box([0.01, 0.004, 0.01], [x + Math.cos(a) * 0.028, y, z + Math.sin(a) * 0.028], "#7a5230", { tile: "concrete" }));
    }
  };
  const rb: [number, number][] = [
    [-0.15, 0.22],
    [0.0, 0.3],
  ];
  for (const [x, z] of rb) {
    p.push(cyl([0.13, 0.02, 0.13], [x, 0.01, z], c.main, { tile: "concrete" }));
    p.push(cyl([0.075, 0.004, 0.075], [x, 0.022, z], shade(c.main, 1.12), { tile: "concrete" }));
    dots(x, 0.025, z, 5);
  }
  for (const [x, z] of [[0.18, 0.28], [0.34, 0.15]] as const) {
    p.push(box([0.12, 0.02, 0.12], [x, 0.01, z], c.main, { rot: [0, 0.3, 0], tile: "concrete" }));
    p.push(box([0.075, 0.004, 0.075], [x, 0.022, z], shade(c.main, 1.12), { rot: [0, 0.3, 0], tile: "concrete" }));
    dots(x, 0.025, z, 4);
  }
  return p;
};

/** Paket kek: pencereli, tek tek sarılı dilim kek paketleri + ambalajsız cupcake. */
const paketKek: ModelFn = (c) => {
  const p: PartSpec[] = [];
  const spots: [number, number, number, number][] = [
    [-0.12, 0.0, -0.18, 0.1],
    [0.0, 0.065, -0.1, -0.05],
    [-0.1, 0.13, -0.05, 0.08],
  ];
  for (const [x, y, z, yaw] of spots) {
    const r: [number, number, number] = [0, yaw, 0];
    p.push(box([0.46, 0.06, 0.26], [x, y + 0.03, z], c.main, { rot: r, tile: "concrete" }));
    p.push(box([0.3, 0.062, 0.12], [x, y + 0.031, z + 0.02], "#e8c06a", { rot: r, tile: "concrete" }));
    p.push(box([0.3, 0.016, 0.12], [x, y + 0.062, z + 0.02], "#6a4326", { rot: r, tile: "concrete" }));
    p.push(box([0.02, 0.058, 0.26], [x - 0.24 * Math.cos(yaw), y + 0.03, z + 0.24 * Math.sin(yaw)], shade(c.main, 0.75), { rot: r, tile: "concrete" }));
  }
  p.push(box([0.2, 0.01, 0.03], [-0.1, 0.19, 0.0], COL.labelRed, { tile: "concrete" }));
  // Cupcake.
  p.push(cone([0.12, 0.08, 0.12], [0.3, 0.04, 0.25], COL.labelRed, { taper: 0.75, rot: [0, 0, 0], tile: "concrete" }));
  p.push(sph([0.14, 0.09, 0.14], [0.3, 0.11, 0.25], "#6a4326", { tile: "concrete" }));
  p.push(sph([0.025, 0.025, 0.025], [0.3, 0.165, 0.25], COL.labelRed, { tile: "concrete" }));
  // Dilim.
  p.push(box([0.13, 0.07, 0.09], [-0.28, 0.035, 0.28], "#e8c06a", { rot: [0, 0.4, 0], tile: "concrete" }));
  p.push(box([0.13, 0.012, 0.09], [-0.28, 0.076, 0.28], "#6a4326", { rot: [0, 0.4, 0], tile: "concrete" }));
  return p;
};

/** Çikolata: sarılı kahverengi altın folyolu tablet + açılmış kareli tablet. */
const cikolata: ModelFn = (c) => {
  const p: PartSpec[] = [];
  const bar = shade(c.main, 1.0);
  // Ambalajlı tablet (iki adet üst üste).
  for (let i = 0; i < 2; i++) {
    p.push(box([0.52, 0.03, 0.24], [-0.05, 0.015 + i * 0.032, -0.2 + i * 0.01], i ? shade(c.main, 1.2) : c.main, { rot: [0, -0.08 + i * 0.12, 0], tile: "concrete" }));
    p.push(box([0.22, 0.032, 0.242], [-0.05, 0.016 + i * 0.032, -0.2 + i * 0.01], COL.gold, { rot: [0, -0.08 + i * 0.12, 0], tile: "steel" }));
    p.push(box([0.2, 0.005, 0.06], [-0.05, 0.034 + i * 0.032, -0.2 + i * 0.01], COL.paper, { rot: [0, -0.08 + i * 0.12, 0], tile: "concrete" }));
  }
  // Açılmış kareli tablet.
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 2; j++) p.push(box([0.11, 0.028, 0.1], [-0.16 + i * 0.115, 0.016, 0.1 + j * 0.105], i % 2 === j % 2 ? bar : shade(c.main, 1.12), { tile: "concrete" }));
  p.push(box([0.46, 0.006, 0.005], [0.0, 0.032, 0.151], shade(c.main, 0.6), { tile: "concrete" }));
  // Yırtık folyo.
  p.push(box([0.2, 0.012, 0.24], [0.33, 0.03, 0.15], COL.gold, { rot: [0, 0.25, 0.08], tile: "steel" }));
  p.push(box([0.12, 0.012, 0.1], [0.36, 0.03, 0.0], COL.gold, { rot: [0, -0.5, 0.2], tile: "steel" }));
  // Kırık parça.
  p.push(box([0.07, 0.025, 0.06], [0.28, 0.0125, 0.33], bar, { rot: [0, 0.6, 0], tile: "concrete" }));
  return p;
};

/** Yoğurt: beyaz tek kullanımlık kapaklı kovalar (kısa kesik koni, mavi baskı), 2 boy. */
const yogurt: ModelFn = (c) => {
  const p: PartSpec[] = [];
  const tub = (x: number, z: number, d: number, h: number) => {
    p.push(cone([d, h, d], [x, h / 2, z], c.main, { taper: 0.75, rot: [PI, 0, 0], tile: "concrete" }));
    p.push(cyl([d * 0.98, h * 0.4, d * 0.98], [x, h * 0.55, z], COL.labelBlue, { tile: "concrete" }));
    p.push(cyl([d * 1.04, h * 0.1, d * 1.04], [x, h + 0.015, z], c.main, { tile: "concrete" }));
    p.push(cyl([d * 0.82, h * 0.05, d * 0.82], [x, h + 0.045, z], shade(c.main, 0.93), { tile: "concrete" }));
    p.push(cyl([d * 0.55, 0.006, d * 0.55], [x, h + 0.071, z], COL.labelBlue, { tile: "concrete" }));
    p.push(cyl([d * 0.3, 0.008, d * 0.3], [x, h * 0.55, z + d * 0.5 + 0.001], COL.paper, { rot: [PI / 2, 0, 0], tile: "concrete" }));
  };
  tub(-0.21, -0.1, 0.4, 0.34);
  tub(0.24, -0.04, 0.32, 0.28);
  tub(0.0, 0.26, 0.24, 0.2);
  return p;
};

/** Beyaz peynir: kare teneke kutu (halka kapak, mavi bant) + salamura parlak peynir bloğu ve dilimler. */
const beyazPeynir: ModelFn = (c) => {
  const p: PartSpec[] = [];
  p.push(box([0.34, 0.34, 0.34], [-0.22, 0.17, -0.12], COL.steel, { tile: "steel" }));
  p.push(box([0.35, 0.03, 0.35], [-0.22, 0.345, -0.12], COL.steelDark, { tile: "steel" }));
  p.push(box([0.35, 0.03, 0.35], [-0.22, 0.015, -0.12], COL.steelDark, { tile: "steel" }));
  p.push(box([0.3, 0.12, 0.004], [-0.22, 0.19, 0.052], COL.labelBlue, { tile: "concrete" }));
  p.push(box([0.1, 0.07, 0.006], [-0.22, 0.19, 0.055], c.main, { tile: "concrete" }));
  p.push(cyl([0.07, 0.012, 0.07], [-0.2, 0.366, -0.1], COL.chrome, { tile: "steel" }));
  p.push(box([0.05, 0.012, 0.012], [-0.15, 0.378, -0.1], COL.chrome, { tile: "steel" }));
  // Peynir bloğu + salamura parlaması.
  p.push(box([0.36, 0.14, 0.28], [0.22, 0.07, 0.04], c.main, { tile: "concrete" }));
  p.push(box([0.37, 0.012, 0.29], [0.22, 0.146, 0.04], "#dbe9ee", { tile: "steel" }));
  for (let i = 0; i < 3; i++) p.push(box([0.3, 0.035, 0.08], [0.2, 0.2 + i * 0.0, 0.2 + 0.0], c.main, { rot: [0, 0.1, 0], tile: "concrete" }));
  p.push(box([0.015, 0.14, 0.28], [0.045, 0.07, 0.04], shade(c.main, 0.85), { tile: "concrete" }));
  return p;
};

/** Tereyağı: altın folyolu blok paketler; biri açık, sarı yağ bloğu ve katlı folyo. */
const tereyagi: ModelFn = (c) => {
  const p: PartSpec[] = [];
  const pack = (x: number, y: number, z: number, yaw: number) => {
    p.push(box([0.3, 0.1, 0.16], [x, y + 0.05, z], COL.gold, { rot: [0, yaw, 0], tile: "steel" }));
    p.push(box([0.302, 0.102, 0.05], [x, y + 0.051, z], COL.labelRed, { rot: [0, yaw, 0], tile: "concrete" }));
    p.push(box([0.2, 0.004, 0.1], [x, y + 0.102, z], shade(COL.gold, 1.15), { rot: [0, yaw, 0], tile: "steel" }));
  };
  pack(-0.22, 0, -0.15, 0.1);
  pack(0.0, 0, -0.17, -0.05);
  pack(-0.12, 0.1, -0.16, 0.05);
  // Açık paket.
  p.push(box([0.3, 0.095, 0.15], [0.12, 0.0475, 0.17], c.main, { rot: [0, -0.15, 0], tile: "concrete" }));
  p.push(box([0.3, 0.012, 0.16], [0.12, 0.095, 0.17], shade(c.main, 1.1), { rot: [0, -0.15, 0], tile: "concrete" }));
  p.push(box([0.3, 0.012, 0.18], [0.13, 0.02, 0.25], COL.gold, { rot: [0.0, -0.15, 0.0], tile: "steel" }));
  p.push(box([0.12, 0.06, 0.012], [0.22, 0.05, 0.265], COL.gold, { rot: [-0.4, -0.15, 0.1], tile: "steel" }));
  p.push(box([0.12, 0.06, 0.012], [0.0, 0.05, 0.25], COL.gold, { rot: [-0.6, 0.35, 0.0], tile: "steel" }));
  // Tereyağı bıçağı.
  p.push(box([0.15, 0.008, 0.026], [-0.2, 0.01, 0.25], COL.steel, { rot: [0, 0.4, 0], tile: "steel" }));
  p.push(box([0.08, 0.016, 0.022], [-0.3, 0.012, 0.29], COL.woodDark, { rot: [0, 0.4, 0], tile: "wood" }));
  return p;
};

/** Meyve suyu: turuncu desenli üçgen çatılı karton kutular (4 adet), meyve dairesi. */
const meyveSuyu: ModelFn = (c) => {
  const p: PartSpec[] = [];
  const carton = (x: number, z: number, yaw: number) => {
    const s = Math.sin(yaw),
      co = Math.cos(yaw);
    const at = (dx: number, y: number, dz: number): [number, number, number] => [x + dx * co + dz * s, y, z - dx * s + dz * co];
    const r: [number, number, number] = [0, yaw, 0];
    p.push(box([0.16, 0.3, 0.16], at(0, 0.15, 0), c.main, { rot: r, tile: "concrete" }));
    p.push(box([0.165, 0.04, 0.165], at(0, 0.04, 0), shade(c.main, 0.9), { rot: r, tile: "concrete" }));
    for (const sx of [-1, 1]) p.push(box([0.1, 0.014, 0.16], at(sx * 0.04, 0.343, 0), COL.paper, { rot: [0, yaw, sx * -0.65], tile: "concrete" }));
    p.push(box([0.016, 0.05, 0.16], at(0, 0.39, 0), COL.paper, { rot: r, tile: "concrete" }));
    p.push(cyl([0.1, 0.004, 0.1], at(0, 0.18, 0.082), COL.paper, { rot: [PI / 2, yaw, 0], tile: "concrete" }));
    p.push(cyl([0.07, 0.006, 0.07], at(0, 0.18, 0.084), shade(c.main, 1.2), { rot: [PI / 2, yaw, 0], tile: "concrete" }));
    p.push(box([0.04, 0.012, 0.006], at(0.02, 0.235, 0.086), COL.labelGreen, { rot: [0, yaw, 0.5], tile: "concrete" }));
  };
  carton(-0.2, -0.12, 0.15);
  carton(0.04, -0.17, -0.1);
  carton(0.26, -0.1, 0.1);
  carton(-0.08, 0.14, -0.05);
  return p;
};

/** Reçel: üç cam kavanoz; kırmızı reçel, kâğıt etiket, ekose kumaş kapak ve sicim. */
const recel: ModelFn = (c) => {
  const p: PartSpec[] = [];
  const jar = (x: number, z: number, s: number, yaw: number) => {
    const sn = Math.sin(yaw),
      co = Math.cos(yaw);
    const at = (dx: number, y: number, dz: number): [number, number, number] => [x + dx * s * co + dz * s * sn, y * s, z - dx * s * sn + dz * s * co];
    p.push(cyl([0.2 * s, 0.03 * s, 0.2 * s], at(0, 0.015, 0), COL.glass, { tile: "steel" }));
    p.push(cyl([0.196 * s, 0.17 * s, 0.196 * s], at(0, 0.115, 0), c.main, { tile: "concrete" }));
    p.push(cone([0.2 * s, 0.05 * s, 0.2 * s], at(0, 0.225, 0), COL.glass, { taper: 0.8, tile: "steel" }));
    p.push(cyl([0.15 * s, 0.03 * s, 0.15 * s], at(0, 0.265, 0), COL.glass, { tile: "steel" }));
    p.push(box([0.13 * s, 0.1 * s, 0.01 * s], at(0, 0.115, 0.1), COL.paper, { rot: [0, yaw, 0], tile: "concrete" }));
    p.push(box([0.09 * s, 0.03 * s, 0.012 * s], at(0, 0.13, 0.1), COL.labelRed, { rot: [0, yaw, 0], tile: "concrete" }));
    // Ekose kumaş kapak: kırmızı koni + beyaz kareler + sicim.
    p.push(cone([0.24 * s, 0.07 * s, 0.24 * s], at(0, 0.315, 0), COL.labelRed, { taper: 0.55, tile: "concrete" }));
    p.push(cyl([0.155 * s, 0.012 * s, 0.155 * s], at(0, 0.292, 0), "#c9a76a", { tile: "concrete" }));
    for (const [dx, dz] of [[-0.03, -0.02], [0.035, 0.01], [-0.005, 0.04]]) p.push(box([0.026 * s, 0.004, 0.026 * s], at(dx, 0.352, dz), COL.plasticWhite, { rot: [0, yaw, 0], tile: "concrete" }));
  };
  jar(-0.22, -0.08, 1.15, 0.3);
  jar(0.22, -0.08, 1.0, -0.2);
  jar(0.0, 0.24, 0.85, 0.1);
  return p;
};

/** Konserve: yeşil etiketli teneke kutular, piramit dizilim, halka kapaklı. */
const konserve: ModelFn = (c) => {
  const p: PartSpec[] = [];
  const can = (x: number, y: number, z: number, front: boolean) => {
    p.push(cyl([0.2, 0.15, 0.2], [x, y + 0.075, z], COL.steel, { tile: "steel" }));
    p.push(cyl([0.204, 0.095, 0.204], [x, y + 0.075, z], c.main, { tile: "concrete" }));
    p.push(cyl([0.208, 0.014, 0.208], [x, y + 0.146, z], COL.steelDark, { tile: "steel" }));
    if (front) p.push(cyl([0.07, 0.006, 0.07], [x, y + 0.075, z + 0.1], COL.labelRed, { rot: [PI / 2, 0, 0], tile: "concrete" }));
  };
  for (const x of [-0.22, 0, 0.22]) can(x, 0, 0.0, true);
  for (const x of [-0.11, 0.11]) can(x, 0.15, 0.0, true);
  can(0, 0.3, 0.0, true);
  return p;
};

/** Hazır yemek: siyah tepsi, bölmelerde sos/makarna/yeşillik, ince film çerçeve ve karton kılıf. */
const hazirYemek: ModelFn = (c) => {
  const p: PartSpec[] = [];
  const Z = 0.1;
  p.push(box([0.56, 0.05, 0.38], [0, 0.025, Z], COL.plasticBlack, { tile: "concrete" }));
  p.push(box([0.52, 0.03, 0.34], [0, 0.058, Z], shade(COL.plasticBlack, 1.25), { tile: "concrete" }));
  p.push(box([0.012, 0.035, 0.34], [-0.1, 0.07, Z], COL.plasticBlack, { tile: "concrete" }));
  p.push(box([0.012, 0.035, 0.34], [0.1, 0.07, Z], COL.plasticBlack, { tile: "concrete" }));
  // Yiyecekler.
  p.push(box([0.17, 0.04, 0.32], [-0.19, 0.08, Z], c.main, { tile: "concrete" }));
  p.push(box([0.17, 0.04, 0.3], [0.0, 0.082, Z], "#e8c06a", { tile: "concrete" }));
  for (let i = 0; i < 6; i++) p.push(cyl([0.025, 0.06, 0.025], [-0.05 + (i % 3) * 0.05, 0.11, Z - 0.1 + Math.floor(i / 3) * 0.12], shade("#e8c06a", 0.9 + rnd(i) * 0.2), { rot: [0.6, rnd(i) * 3, 1.2], tile: "concrete" }));
  p.push(box([0.17, 0.04, 0.32], [0.19, 0.08, Z], COL.labelGreen, { tile: "concrete" }));
  for (let i = 0; i < 4; i++) p.push(box([0.05, 0.03, 0.05], [0.15 + (i % 2) * 0.07, 0.115, Z - 0.08 + Math.floor(i / 2) * 0.16], shade(COL.labelGreen, 1.15 + rnd(i) * 0.3), { rot: [rnd(i), rnd(i + 2), 0], tile: "concrete" }));
  // Film çerçeve (yarı saydam kenar).
  p.push(box([0.58, 0.012, 0.03], [0, 0.098, Z + 0.185], COL.plasticWhite, { tile: "concrete" }));
  p.push(box([0.58, 0.012, 0.03], [0, 0.098, Z - 0.185], COL.plasticWhite, { tile: "concrete" }));
  for (const sx of [-1, 1]) p.push(box([0.03, 0.012, 0.4], [sx * 0.275, 0.098, Z], COL.plasticWhite, { tile: "concrete" }));
  // Karton kılıf arkada.
  p.push(box([0.56, 0.36, 0.02], [0, 0.2, -0.17], COL.paper, { rot: [-0.18, 0, 0], tile: "concrete" }));
  p.push(box([0.56, 0.08, 0.024], [0, 0.31, -0.188], COL.labelRed, { rot: [-0.18, 0, 0], tile: "concrete" }));
  p.push(box([0.3, 0.13, 0.024], [-0.05, 0.19, -0.145], c.main, { rot: [-0.18, 0, 0], tile: "concrete" }));
  p.push(box([0.16, 0.05, 0.026], [0.13, 0.24, -0.148], COL.gold, { rot: [-0.18, 0, 0], tile: "concrete" }));
  return p;
};

/** Ayak izi merkezini x/z orijinine alır. */
const centred = (fn: ModelFn): ModelFn => (c) => {
  const parts = fn(c);
  const f = footprint(parts);
  return parts.map((q) => ({ ...q, at: [q.at[0] - f.cx, q.at[1], q.at[2] - f.cz] }));
};

const RAW: Record<string, ModelFn> = {
  bugday,
  "cig-sut": cigSut,
  seker,
  meyve,
  kakao,
  ambalaj,
  un,
  "kepekli-yem": kepekliYem,
  irmik,
  makarna,
  ekmek,
  yufka,
  biskuvi,
  "paket-kek": paketKek,
  cikolata,
  yogurt,
  "beyaz-peynir": beyazPeynir,
  tereyagi,
  "meyve-suyu": meyveSuyu,
  recel,
  konserve,
  "hazir-yemek": hazirYemek,
};

export const MODELS: Record<string, ModelFn> = Object.fromEntries(Object.entries(RAW).map(([k, v]) => [k, centred(v)]));

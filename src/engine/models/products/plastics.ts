// plastics kolu ürün modelleri (docs/PRODUCT_MODELS.md). Birim metre, taban y=0, ön yüz +z.
import { box, COL, cone, cyl, footprint, shade, sph, type ModelFn, type PartSpec } from "./kit.ts";

const PI = Math.PI;
/** Kimlikten bağımsız, deterministik sahte rastgele (0..1). */
const rnd = (i: number) => Math.abs(Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1;

/** Granül: açık big-bag (kulplu), üstte granül yığını + yanında küçük çuval. */
const granul: ModelFn = (c) => {
  const p: PartSpec[] = [];
  const bag = c.main,
    X = -0.15;
  p.push(box([0.58, 0.5, 0.58], [X, 0.25, 0], bag, { tile: "concrete" }));
  p.push(box([0.6, 0.04, 0.6], [X, 0.5, 0], shade(bag, 0.88), { tile: "concrete" }));
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      p.push(box([0.035, 0.46, 0.012], [X + sx * 0.296, 0.27, sz * 0.2], COL.labelBlue, { tile: "concrete" }));
      p.push(box([0.05, 0.14, 0.05], [X + sx * 0.29, 0.58, sz * 0.29], COL.labelBlue, { rot: [0, 0, -sx * 0.1], tile: "concrete" }));
    }
  p.push(box([0.3, 0.3, 0.004], [X, 0.28, 0.292], COL.paper, { tile: "concrete" }));
  p.push(box([0.2, 0.05, 0.006], [X, 0.3, 0.294], COL.labelBlue, { tile: "concrete" }));
  // Granül yığını: yassı koni + dağınık taneler.
  p.push(cone([0.5, 0.12, 0.5], [X, 0.58, 0], COL.plasticWhite, { taper: 0.3, tile: "concrete" }));
  for (let i = 0; i < 16; i++) {
    const a = rnd(i) * PI * 2,
      r = 0.05 + rnd(i + 30) * 0.2;
    p.push(box([0.034, 0.026, 0.034], [X + Math.cos(a) * r, 0.62 + (0.2 - r) * 0.2, Math.sin(a) * r], i % 3 ? "#f6f7f7" : "#dfe3e3", { rot: [rnd(i + 5), rnd(i + 9), rnd(i + 2)], tile: "concrete" }));
  }
  // Küçük çuval.
  p.push(box([0.26, 0.38, 0.14], [0.33, 0.19, 0.2], COL.paper, { rot: [0, -0.3, 0], tile: "concrete" }));
  p.push(box([0.26, 0.05, 0.14], [0.33, 0.4, 0.2], shade(COL.paper, 0.9), { rot: [0, -0.3, 0], tile: "concrete" }));
  p.push(box([0.2, 0.08, 0.006], [0.37, 0.22, 0.272], COL.labelBlue, { rot: [0, -0.3, 0], tile: "concrete" }));
  return p;
};

/** Pigment: kırmızı/mavi/sarı üç kova, açık kovalarda toz tepecikleri. */
const pigment: ModelFn = (c) => {
  const p: PartSpec[] = [];
  const spots: [number, number, string][] = [
    [-0.22, -0.13, c.main],
    [0.22, -0.13, COL.labelBlue],
    [0, 0.2, COL.gold],
  ];
  spots.forEach(([x, z, col], i) => {
    p.push(cyl([0.3, 0.34, 0.3], [x, 0.17, z], col, { tile: "concrete" }));
    p.push(cyl([0.32, 0.03, 0.32], [x, 0.325, z], shade(col, 0.82), { tile: "concrete" }));
    p.push(cyl([0.31, 0.025, 0.31], [x, 0.015, z], shade(col, 0.82), { tile: "concrete" }));
    p.push(cone([0.26, 0.09, 0.26], [x, 0.385, z], shade(col, 1.15), { taper: 0.25, tile: "concrete" }));
    p.push(box([0.16, 0.1, 0.004], [x, 0.18, z + 0.152], COL.paper, { tile: "concrete" }));
    p.push(box([0.01, 0.2, 0.01], [x - 0.16, 0.4, z], COL.steelDark, { tile: "steel" }));
    p.push(box([0.01, 0.2, 0.01], [x + 0.16, 0.4, z], COL.steelDark, { tile: "steel" }));
    if (i !== 1) p.push(box([0.33, 0.012, 0.012], [x, 0.5, z], COL.steelDark, { tile: "steel" }));
  });
  return p;
};

/** PE streç film: yatan şeffaf-soluk makaralar, uçlarda kartondan göbek. */
const peFilm: ModelFn = (c) => {
  const p: PartSpec[] = [];
  const rolls: [number, number][] = [
    [-0.12, 0.11],
    [0.12, 0.11],
    [0, 0.31],
  ];
  for (const [z, y] of rolls) {
    p.push(cyl([0.22, 0.46, 0.22], [0, y, z], c.main, { rot: [0, 0, PI / 2], tile: "concrete" }));
    p.push(cyl([0.075, 0.54, 0.075], [0, y, z], COL.cardboard, { rot: [0, 0, PI / 2], tile: "concrete" }));
    for (const sx of [-1, 1]) {
      p.push(cyl([0.225, 0.012, 0.225], [sx * 0.2, y, z], shade(c.main, 0.9), { rot: [0, 0, PI / 2], tile: "concrete" }));
      p.push(cyl([0.05, 0.545, 0.05], [0, y, z], COL.rubber, { rot: [0, 0, PI / 2], tile: "concrete" }));
    }
    p.push(box([0.2, 0.06, 0.004], [0, y, z + 0.113], COL.labelBlue, { tile: "concrete" }));
  }
  return p;
};

/** PVC boru: bantlı yığın, içi boş uçlar, bir boruda geniş soket. */
const pvcBoru: ModelFn = (c) => {
  const p: PartSpec[] = [];
  const spots: [number, number][] = [
    [-0.15, 0.07],
    [0, 0.07],
    [0.15, 0.07],
    [-0.075, 0.2],
    [0.075, 0.2],
    [0, 0.33],
  ];
  spots.forEach(([z, y], i) => {
    const col = i % 2 ? COL.plasticWhite : c.main;
    p.push(cyl([0.14, 0.9, 0.14], [0, y, z], col, { rot: [0, 0, PI / 2], tile: "concrete" }));
    for (const sx of [-1, 1]) p.push(cyl([0.1, 0.006, 0.1], [sx * 0.451, y, z], COL.plasticBlack, { rot: [0, 0, PI / 2], tile: "concrete" }));
    p.push(box([0.2, 0.05, 0.004], [-0.1, y, z + 0.071], COL.labelBlue, { tile: "concrete" }));
  });
  // Soket (geniş yaka) ve bantlar.
  p.push(cyl([0.175, 0.11, 0.175], [-0.4, 0.0875, 0.15], COL.plasticWhite, { rot: [0, 0, PI / 2], tile: "concrete" }));
  for (const x of [-0.2, 0.22]) p.push(box([0.025, 0.47, 0.5], [x, 0.235, 0], COL.labelBlue, { tile: "concrete" }));
  return p;
};

/** PU sünger: sarı bloklar, üstte yumurta-kasası bumbuları. */
const sunger: ModelFn = (c) => {
  const p: PartSpec[] = [];
  p.push(box([0.7, 0.13, 0.5], [0, 0.065, 0], c.main, { tile: "concrete" }));
  p.push(box([0.68, 0.13, 0.5], [0.01, 0.195, 0.0], shade(c.main, 0.93), { rot: [0, 0.05, 0], tile: "concrete" }));
  p.push(box([0.66, 0.1, 0.48], [-0.015, 0.31, -0.01], shade(c.main, 1.06), { rot: [0, -0.04, 0], tile: "concrete" }));
  // Yumurta-kasası dokusu: dama dizilimli bumbular.
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 4; j++)
      if ((i + j) % 2 === 0) p.push(box([0.09, 0.03, 0.09], [-0.285 + i * 0.11, 0.375, -0.165 + j * 0.11], shade(c.main, 1.1), { tile: "concrete" }));
  return p;
};

/** PVC pencere profili: çok odacıklı kesit, bantlı bir demet. */
const pvcProfil: ModelFn = (c) => {
  const p: PartSpec[] = [];
  const spots: [number, number, number][] = [
    [-0.16, 0.05, 0.085],
    [0, 0.05, 0.085],
    [0.16, 0.05, 0.085],
    [-0.08, 0.15, 0.085],
    [0.08, 0.15, 0.085],
    [0, 0.245, 0.085],
  ];
  spots.forEach(([z, y], i) => {
    const col = i % 2 ? c.main : COL.plasticWhite;
    p.push(box([0.9, 0.095, 0.14], [0, y, z], col, { tile: "concrete" }));
    p.push(box([0.9, 0.012, 0.03], [0, y + 0.052, z + 0.05], col, { tile: "concrete" }));
    // Uç yüzde kamaralar (koyu boşluklar).
    for (const sx of [-1, 1]) {
      p.push(box([0.004, 0.035, 0.035], [sx * 0.451, y, z - 0.035], COL.plasticBlack, { tile: "concrete" }));
      p.push(box([0.004, 0.035, 0.035], [sx * 0.451, y, z + 0.03], COL.plasticBlack, { tile: "concrete" }));
    }
    p.push(box([0.9, 0.012, 0.01], [0, y + 0.01, z + 0.075], COL.plasticBlack, { tile: "concrete" }));
  });
  for (const x of [-0.25, 0.25]) p.push(box([0.025, 0.37, 0.52], [x, 0.19, 0.0], COL.labelBlue, { tile: "concrete" }));
  return p;
};

/** Kablo kılıfı: siyah kablo sarılı ahşap makara, uç kuyruk. */
const kabloKilifi: ModelFn = (c) => {
  const p: PartSpec[] = [];
  const R = 0.26;
  for (const sz of [-1, 1]) p.push(cyl([R * 2, 0.03, R * 2], [0, R, sz * 0.16], COL.woodLight, { rot: [PI / 2, 0, 0], tile: "wood" }));
  p.push(cyl([0.1, 0.34, 0.1], [0, R, 0], COL.woodDark, { rot: [PI / 2, 0, 0], tile: "wood" }));
  p.push(cyl([0.46, 0.3, 0.46], [0, R, 0], c.main, { rot: [PI / 2, 0, 0], tile: "concrete" }));
  for (const z of [-0.1, -0.03, 0.04, 0.11]) p.push(cyl([0.465, 0.014, 0.465], [0, R, z], shade(c.main, 1.7), { rot: [PI / 2, 0, 0], tile: "concrete" }));
  p.push(cyl([0.08, 0.005, 0.08], [0, R, 0.1775], COL.steel, { rot: [PI / 2, 0, 0], tile: "steel" }));
  p.push(box([0.2, 0.12, 0.004], [0, R + 0.16, 0.177], COL.gold, { tile: "concrete" }));
  p.push(box([0.2, 0.012, 0.012], [0.12, 0.012, 0.3], c.main, { rot: [0, -0.2, 0], tile: "concrete" }));
  p.push(box([0.3, 0.014, 0.014], [0.26, 0.02, 0.2], c.main, { rot: [0, 0.35, 0], tile: "concrete" }));
  return p;
};

/** Düğme: kart üzerinde delikli düğmeler + birkaç gevşek düğme. */
const dugme: ModelFn = (c) => {
  const p: PartSpec[] = [];
  p.push(box([0.62, 0.016, 0.42], [-0.05, 0.008, -0.05], COL.paper, { tile: "concrete" }));
  p.push(box([0.62, 0.018, 0.07], [-0.05, 0.009, -0.225], COL.labelRed, { tile: "concrete" }));
  const button = (x: number, y: number, z: number, d: number, col: string) => {
    p.push(cyl([d, 0.022, d], [x, y, z], col, { tile: "concrete" }));
    p.push(cyl([d * 0.7, 0.006, d * 0.7], [x, y + 0.011, z], shade(col, 0.88), { tile: "concrete" }));
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.push(box([0.012, 0.004, 0.012], [x + dx * d * 0.14, y + 0.015, z + dz * d * 0.14], COL.plasticBlack, { tile: "concrete" }));
  };
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 2; j++) button(-0.25 + i * 0.2, 0.027, -0.12 + j * 0.15, 0.12, j ? shade(c.main, 0.8) : c.main);
  button(0.37, 0.011, 0.28, 0.1, COL.labelRed);
  button(0.1, 0.011, 0.34, 0.1, COL.labelBlue);
  return p;
};

/** Tekerlek: dönen göbekli küçük mobilya tekerlekleri, çatallı braket. */
const tekerlek: ModelFn = (c) => {
  const p: PartSpec[] = [];
  const spots: [number, number, number][] = [
    [-0.22, -0.2, 0.3],
    [0.22, -0.2, -0.2],
    [-0.22, 0.2, -0.5],
    [0.22, 0.2, 0.15],
  ];
  for (const [x, z, yaw] of spots) {
    const r: [number, number, number] = [0, yaw, 0];
    const at = (dx: number, y: number, dz: number): [number, number, number] => {
      const s = Math.sin(yaw),
        co = Math.cos(yaw);
      return [x + dx * co + dz * s, y, z - dx * s + dz * co];
    };
    p.push(cyl([0.18, 0.06, 0.18], at(0, 0.09, 0), c.main, { rot: [0, yaw, PI / 2], tile: "concrete" }));
    p.push(cyl([0.085, 0.075, 0.085], at(0, 0.09, 0), COL.steel, { rot: [0, yaw, PI / 2], tile: "steel" }));
    for (const sx of [-1, 1]) p.push(box([0.012, 0.15, 0.05], at(sx * 0.04, 0.14, 0), COL.steelDark, { rot: r, tile: "steel" }));
    p.push(box([0.1, 0.014, 0.075], at(0, 0.215, 0), COL.steelDark, { rot: r, tile: "steel" }));
    p.push(cyl([0.03, 0.04, 0.03], at(0, 0.24, 0), COL.chrome, { tile: "steel" }));
  }
  return p;
};

/** Plastik gövde: cihaz muhafazası; yuvarlak köşeli iki mavi kabuk yarısı (biri kapalı, biri açık: vida kuleleri ve nervürler görünür). */
const plastikGovde: ModelFn = (c) => {
  const p: PartSpec[] = [];
  const R = 0.045;
  const closedShell = (x: number, z: number, w: number, d: number, h: number, yaw: number) => {
    const s = Math.sin(yaw),
      co = Math.cos(yaw);
    const at = (dx: number, yy: number, dz: number): [number, number, number] => [x + dx * co + dz * s, yy, z - dx * s + dz * co];
    const r: [number, number, number] = [0, yaw, 0];
    p.push(box([w, h, d - 2 * R], at(0, h / 2, 0), c.main, { rot: r, tile: "concrete", tag: "shell" }));
    p.push(box([w - 2 * R, h, d], at(0, h / 2, 0), c.main, { rot: r, tile: "concrete", tag: "shell" }));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push(cyl([2 * R, h, 2 * R], at(sx * (w / 2 - R), h / 2, sz * (d / 2 - R)), c.main, { tile: "concrete", tag: "shell" }));
    p.push(box([w - 0.06, 0.008, d - 0.06], at(0, h + 0.003, 0), shade(c.main, 1.12), { rot: r, tile: "concrete", tag: "shell" }));
    for (let i = 0; i < 5; i++) p.push(box([0.02, 0.006, 0.1], at(-w * 0.3 + i * 0.045, h + 0.009, -d * 0.18), shade(c.main, 0.45), { rot: r, tile: "concrete", tag: "vent" }));
    p.push(box([0.16, 0.006, 0.07], at(w * 0.18, h + 0.009, d * 0.16), COL.paper, { rot: r, tile: "concrete", tag: "label" }));
    p.push(cyl([0.045, 0.012, 0.045], at(-w * 0.3, h + 0.012, d * 0.2), COL.plasticWhite, { tile: "concrete", tag: "button" }));
  };
  const openShell = (x: number, z: number, w: number, d: number, h: number, yaw: number) => {
    const s = Math.sin(yaw),
      co = Math.cos(yaw);
    const at = (dx: number, yy: number, dz: number): [number, number, number] => [x + dx * co + dz * s, yy, z - dx * s + dz * co];
    const r: [number, number, number] = [0, yaw, 0];
    const t = 0.02;
    const col = shade(c.main, 0.92);
    p.push(box([w - 2 * R, 0.014, d - 2 * R], at(0, 0.007, 0), shade(c.main, 0.72), { rot: r, tile: "concrete", tag: "shell" }));
    for (const sz of [-1, 1]) p.push(box([w - 2 * R, h, t], at(0, h / 2, sz * (d / 2 - t / 2)), col, { rot: r, tile: "concrete", tag: "shell" }));
    for (const sx of [-1, 1]) p.push(box([t, h, d - 2 * R], at(sx * (w / 2 - t / 2), h / 2, 0), col, { rot: r, tile: "concrete", tag: "shell" }));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push(cyl([2 * R, h, 2 * R], at(sx * (w / 2 - R), h / 2, sz * (d / 2 - R)), col, { tile: "concrete", tag: "shell" }));
    // Vida kuleleri (üstte delikli) ve nervürler.
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        p.push(cyl([0.05, h * 0.8, 0.05], at(sx * (w / 2 - 0.1), h * 0.4, sz * (d / 2 - 0.1)), shade(c.main, 0.8), { tile: "concrete", tag: "boss" }));
        p.push(cyl([0.02, 0.006, 0.02], at(sx * (w / 2 - 0.1), h * 0.8 + 0.002, sz * (d / 2 - 0.1)), COL.plasticBlack, { tile: "concrete", tag: "boss" }));
      }
    for (const dz of [-0.07, 0, 0.07]) p.push(box([w - 0.2, h * 0.5, 0.008], at(0, h * 0.25, dz), shade(c.main, 0.8), { rot: r, tile: "concrete", tag: "rib" }));
    for (const dx of [-0.12, 0.12]) p.push(box([0.008, h * 0.45, d - 0.22], at(dx, h * 0.23, 0), shade(c.main, 0.8), { rot: r, tile: "concrete", tag: "rib" }));
    // Ön duvarda konnektör boşluğu.
    p.push(box([0.12, 0.04, 0.006], at(w * 0.18, h * 0.45, d / 2 + 0.002), COL.plasticBlack, { rot: r, tile: "concrete", tag: "port" }));
  };
  closedShell(-0.08, -0.2, 0.62, 0.4, 0.12, 0.08);
  openShell(0.06, 0.24, 0.62, 0.4, 0.11, -0.06);
  return p;
};

/** Bahçe sandalyesi: tek parça beyaz monoblok; ızgara arkalık, kavisli üst, kolçaklı, açık ayaklı. */
const bahceSandalyesi: ModelFn = (c) => {
  const p: PartSpec[] = [];
  const col = c.main,
    edge = shade(col, 0.9);
  // Oturak ve ön lip.
  p.push(box([0.46, 0.045, 0.44], [0, 0.44, 0.02], col, { tile: "concrete" }));
  p.push(box([0.46, 0.04, 0.035], [0, 0.425, 0.25], edge, { tile: "concrete" }));
  for (const x of [-0.12, 0, 0.12]) p.push(box([0.02, 0.012, 0.3], [x, 0.466, 0.04], edge, { tile: "concrete" }));
  // Ayaklar: dışa açık.
  for (const sx of [-1, 1]) {
    p.push(box([0.05, 0.43, 0.05], [sx * 0.2, 0.235, 0.19], col, { rot: [-0.1, 0, sx * 0.1], tile: "concrete" }));
    p.push(box([0.05, 0.43, 0.05], [sx * 0.2, 0.235, -0.17], col, { rot: [0.12, 0, sx * 0.1], tile: "concrete" }));
  }
  p.push(box([0.4, 0.03, 0.03], [0, 0.18, 0.15], edge, { tile: "concrete" }));
  p.push(box([0.4, 0.03, 0.03], [0, 0.18, -0.14], edge, { tile: "concrete" }));
  // Arkalık: yan dikmeler, dikey çıtalar, kavisli üst kenar.
  for (const sx of [-1, 1]) p.push(box([0.045, 0.46, 0.04], [sx * 0.21, 0.66, -0.245], col, { rot: [-0.25, 0, 0], tile: "concrete" }));
  for (const x of [-0.15, -0.075, 0, 0.075, 0.15]) p.push(box([0.04, 0.36, 0.022], [x, 0.64, -0.245], edge, { rot: [-0.25, 0, 0], tile: "concrete" }));
  p.push(box([0.32, 0.07, 0.035], [0, 0.9, -0.31], col, { rot: [-0.25, 0, 0], tile: "concrete" }));
  for (const sx of [-1, 1]) p.push(box([0.16, 0.065, 0.035], [sx * 0.2, 0.885, -0.305], col, { rot: [-0.25, 0, -sx * 0.22], tile: "concrete" }));
  p.push(box([0.46, 0.04, 0.04], [0, 0.46, -0.205], col, { rot: [-0.25, 0, 0], tile: "concrete" }));
  // Kolçaklar.
  for (const sx of [-1, 1]) {
    p.push(box([0.055, 0.04, 0.44], [sx * 0.255, 0.65, -0.03], col, { tile: "concrete" }));
    p.push(box([0.045, 0.2, 0.045], [sx * 0.255, 0.54, 0.17], col, { tile: "concrete" }));
    p.push(box([0.04, 0.22, 0.04], [sx * 0.255, 0.55, -0.2], col, { tile: "concrete" }));
  }
  return p;
};

/** Tampon: koyu mavi, ortası ve kanatları açılı ön tampon; ızgara, sis lambası, alt dudak. */
const tampon: ModelFn = (c) => {
  const p: PartSpec[] = [];
  const dark = shade(c.main, 0.55);
  p.push(box([0.52, 0.2, 0.12], [0, 0.25, 0.2], c.main, { tile: "concrete" }));
  p.push(box([0.52, 0.13, 0.14], [0, 0.08, 0.21], shade(c.main, 0.92), { tile: "concrete" }));
  p.push(box([0.54, 0.025, 0.17], [0, 0.0125, 0.215], COL.plasticBlack, { tile: "concrete" }));
  for (const s of [-1, 1]) {
    p.push(box([0.28, 0.2, 0.12], [s * 0.375, 0.25, 0.125], c.main, { rot: [0, s * 0.55, 0], tile: "concrete" }));
    p.push(box([0.28, 0.13, 0.14], [s * 0.375, 0.08, 0.135], shade(c.main, 0.92), { rot: [0, s * 0.55, 0], tile: "concrete" }));
    p.push(box([0.09, 0.07, 0.012], [s * 0.34, 0.285, 0.185], COL.plasticBlack, { rot: [0, s * 0.55, 0], tile: "concrete" }));
    p.push(box([0.1, 0.1, 0.1], [s * 0.19, 0.05, 0.12], COL.plasticBlack, { tile: "concrete" }));
  }
  // Izgara, plaka yuvası, hava girişi, sis lambaları.
  p.push(box([0.34, 0.08, 0.01], [0, 0.29, 0.262], COL.plasticBlack, { tile: "concrete" }));
  for (const y of [0.275, 0.305]) p.push(box([0.34, 0.01, 0.012], [0, y, 0.265], COL.chrome, { tile: "steel" }));
  p.push(box([0.2, 0.06, 0.008], [0, 0.2, 0.263], COL.paper, { tile: "concrete" }));
  p.push(box([0.3, 0.05, 0.01], [0, 0.075, 0.282], COL.plasticBlack, { tile: "concrete" }));
  for (const s of [-1, 1]) {
    p.push(cyl([0.07, 0.012, 0.07], [s * 0.21, 0.085, 0.281], COL.plasticBlack, { rot: [PI / 2, 0, 0], tile: "concrete" }));
    p.push(cyl([0.04, 0.006, 0.04], [s * 0.21, 0.085, 0.289], COL.glass, { rot: [PI / 2, 0, 0], tile: "steel" }));
  }
  p.push(box([0.9, 0.08, 0.05], [0, 0.16, 0.0], dark, { tile: "concrete" }));
  return p;
};

/** Konsol paneli: otomobil göstergesi; basamaklı koyu gri uzun pano, kaşlı gösterge bölmesi (iki yuvarlak kadran), orta dokunmatik ekran, ızgaralı havalandırmalar, direksiyon mili boşluğu, torpido. */
const konsolPaneli: ModelFn = () => {
  const p: PartSpec[] = [];
  const F = 0.15;
  const base = "#8d949a",
    pad = "#6c737a",
    soft = "#7b8289",
    dk = COL.plasticBlack;
  // Gövde ve basamaklı üst pano (sürücü tarafı daha yüksek, eğimli).
  p.push(box([0.94, 0.22, 0.3], [0, 0.12, 0], base, { tile: "concrete", tag: "body" }));
  p.push(box([0.5, 0.06, 0.36], [-0.22, 0.25, -0.03], pad, { rot: [0.1, 0, 0], tile: "concrete", tag: "top" }));
  p.push(box([0.2, 0.05, 0.36], [0.15, 0.245, -0.03], soft, { rot: [0.1, 0, 0], tile: "concrete", tag: "top" }));
  p.push(box([0.3, 0.045, 0.36], [0.33, 0.24, -0.03], pad, { rot: [0.1, 0, 0], tile: "concrete", tag: "top" }));
  p.push(cyl([0.05, 0.94, 0.05], [0, 0.255, 0.15], pad, { rot: [0, 0, PI / 2], tile: "concrete", tag: "top" }));
  p.push(box([0.93, 0.005, 0.01], [0, 0.275, F + 0.002], COL.chrome, { tile: "steel", tag: "trim" }));
  // Gösterge bölmesi: kaş, siyah panel, iki yuvarlak kadran.
  p.push(box([0.32, 0.07, 0.15], [-0.25, 0.3, 0.1], "#4a5056", { tile: "concrete", tag: "binnacle" }));
  p.push(cyl([0.07, 0.32, 0.07], [-0.25, 0.335, 0.165], "#4a5056", { rot: [0, 0, PI / 2], tile: "concrete", tag: "binnacle" }));
  p.push(box([0.3, 0.12, 0.014], [-0.25, 0.225, F + 0.004], dk, { tile: "concrete", tag: "binnacle" }));
  for (const x of [-0.31, -0.19]) {
    p.push(cyl([0.1, 0.012, 0.1], [x, 0.225, F + 0.014], COL.chrome, { rot: [PI / 2, 0, 0], tile: "steel", tag: "gauge" }));
    p.push(cyl([0.082, 0.012, 0.082], [x, 0.225, F + 0.02], COL.plasticWhite, { rot: [PI / 2, 0, 0], tile: "concrete", tag: "gauge" }));
    p.push(box([0.006, 0.04, 0.004], [x, 0.24, F + 0.028], COL.labelRed, { rot: [0, 0, 0.6], tile: "concrete", tag: "gauge" }));
  }
  // Direksiyon mili boşluğu (gösterge altında).
  p.push(box([0.14, 0.09, 0.012], [-0.25, 0.1, F + 0.003], dk, { tile: "concrete", tag: "column" }));
  p.push(cyl([0.05, 0.02, 0.05], [-0.25, 0.1, F + 0.015], COL.steelDark, { rot: [PI / 2, 0, 0], tile: "steel", tag: "column" }));
  // Orta dokunmatik ekran.
  p.push(box([0.2, 0.12, 0.016], [0.07, 0.22, F + 0.006], dk, { tile: "concrete", tag: "screen" }));
  p.push(box([0.17, 0.09, 0.006], [0.07, 0.22, F + 0.016], COL.labelBlue, { tile: "concrete", tag: "screen" }));
  p.push(box([0.05, 0.02, 0.004], [0.04, 0.24, F + 0.02], COL.glass, { tile: "steel", tag: "screen" }));
  // Izgaralı havalandırmalar: dış uçlarda ve ekran üstünde.
  for (const [x, y] of [[-0.42, 0.2], [0.03, 0.31], [0.13, 0.31], [0.42, 0.2]] as [number, number][]) {
    p.push(box([0.08, 0.05, 0.012], [x, y, F + 0.004], dk, { tile: "concrete", tag: "vent" }));
    for (const dy of [-0.014, 0.014]) p.push(box([0.07, 0.006, 0.01], [x, y + dy, F + 0.01], COL.chrome, { rot: [0.3, 0, 0], tile: "steel", tag: "vent" }));
  }
  // Klima düğmeleri.
  p.push(box([0.2, 0.025, 0.01], [0.07, 0.115, F + 0.003], "#4a5056", { tile: "concrete", tag: "controls" }));
  for (const x of [0.0, 0.07, 0.14]) p.push(cyl([0.03, 0.012, 0.03], [x, 0.115, F + 0.01], COL.chrome, { rot: [PI / 2, 0, 0], tile: "steel", tag: "controls" }));
  // Yolcu tarafı torpido: ayrı panel, derin koyu derz ve kol.
  p.push(box([0.3, 0.14, 0.01], [0.3, 0.12, F + 0.003], "#aab1b6", { tile: "concrete", tag: "glovebox" }));
  p.push(box([0.31, 0.006, 0.014], [0.3, 0.19, F + 0.004], dk, { tile: "concrete", tag: "glovebox" }));
  p.push(box([0.31, 0.006, 0.014], [0.3, 0.05, F + 0.004], dk, { tile: "concrete", tag: "glovebox" }));
  p.push(box([0.006, 0.14, 0.014], [0.15, 0.12, F + 0.004], dk, { tile: "concrete", tag: "glovebox" }));
  p.push(box([0.006, 0.14, 0.014], [0.45, 0.12, F + 0.004], dk, { tile: "concrete", tag: "glovebox" }));
  p.push(box([0.08, 0.014, 0.016], [0.3, 0.175, F + 0.014], COL.chrome, { tile: "steel", tag: "glovebox" }));
  return p;
};

/** PET şişe: 3×2 shrink paket, omuzlu açık mavi şişeler, mavi kapak ve etiket. */
const petSise: ModelFn = (c) => {
  const p: PartSpec[] = [];
  p.push(box([0.6, 0.012, 0.42], [0, 0.006, 0], COL.cardboard, { tile: "concrete" }));
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 2; j++) {
      const x = (i - 1) * 0.185,
        z = (j - 0.5) * 0.19;
      p.push(cyl([0.17, 0.25, 0.17], [x, 0.137, z], c.main, { tile: "concrete" }));
      p.push(cone([0.17, 0.07, 0.17], [x, 0.297, z], c.main, { taper: 0.3, tile: "concrete" }));
      p.push(cyl([0.055, 0.05, 0.055], [x, 0.357, z], COL.labelBlue, { tile: "concrete" }));
      if (j) p.push(cyl([0.174, 0.08, 0.174], [x, 0.14, z], COL.labelBlue, { tile: "concrete" }));
    }
  p.push(box([0.6, 0.02, 0.012], [0, 0.265, 0.2], COL.plasticWhite, { tile: "concrete" }));
  return p;
};

/** Bidon: üç mavi bidon; üstte entegre kulp, yan köşede ağız ve kapak, kabartma nervürler. */
const bidon: ModelFn = (c) => {
  const p: PartSpec[] = [];
  const cans: [number, number, number][] = [
    [-0.3, -0.04, 0.12],
    [0.02, 0.03, -0.1],
    [0.34, -0.03, 0.18],
  ];
  for (const [x, z, yaw] of cans) {
    const s = Math.sin(yaw),
      co = Math.cos(yaw);
    const at = (dx: number, y: number, dz: number): [number, number, number] => [x + dx * co + dz * s, y, z - dx * s + dz * co];
    const r: [number, number, number] = [0, yaw, 0];
    p.push(box([0.3, 0.38, 0.15], at(0, 0.19, 0), c.main, { rot: r, tile: "concrete" }));
    p.push(box([0.28, 0.04, 0.13], at(0, 0.4, 0), shade(c.main, 1.1), { rot: r, tile: "concrete" }));
    p.push(box([0.3, 0.012, 0.152], at(0, 0.09, 0), shade(c.main, 0.8), { rot: r, tile: "concrete" }));
    p.push(box([0.3, 0.012, 0.152], at(0, 0.27, 0), shade(c.main, 0.8), { rot: r, tile: "concrete" }));
    // Kulp (sol) ve ağız (sağ).
    p.push(box([0.02, 0.1, 0.08], at(-0.08, 0.47, 0), shade(c.main, 1.05), { rot: r, tile: "concrete" }));
    p.push(box([0.02, 0.1, 0.08], at(-0.14, 0.47, 0), shade(c.main, 1.05), { rot: r, tile: "concrete" }));
    p.push(box([0.1, 0.035, 0.08], at(-0.11, 0.52, 0), shade(c.main, 1.05), { rot: r, tile: "concrete" }));
    p.push(cyl([0.06, 0.05, 0.06], at(0.09, 0.45, 0), shade(c.main, 0.9), { tile: "concrete" }));
    p.push(cyl([0.065, 0.035, 0.065], at(0.09, 0.495, 0), COL.plasticBlack, { tile: "concrete" }));
    p.push(box([0.14, 0.12, 0.004], at(0, 0.19, 0.077), COL.paper, { rot: r, tile: "concrete" }));
  }
  return p;
};

/** Su deposu: dikey nervürlü silindir, kubbeli üst, kapak, alt çıkış vanası. */
const suDeposu: ModelFn = (c) => {
  const p: PartSpec[] = [];
  p.push(cyl([0.6, 0.72, 0.6], [0, 0.4, 0], c.main, { tile: "concrete" }));
  for (const y of [0.15, 0.3, 0.45, 0.6, 0.72]) p.push(cyl([0.64, 0.028, 0.64], [0, y + 0.04, 0], shade(c.main, 0.82), { tile: "concrete" }));
  p.push(sph([0.6, 0.24, 0.6], [0, 0.76, 0], c.main, { tile: "concrete" }));
  p.push(cyl([0.2, 0.05, 0.2], [0, 0.89, 0], shade(c.main, 0.65), { tile: "concrete" }));
  p.push(cyl([0.14, 0.03, 0.14], [0, 0.925, 0], COL.plasticBlack, { tile: "concrete" }));
  p.push(box([0.05, 0.5, 0.01], [0.24, 0.43, 0.284], COL.plasticWhite, { rot: [0, 0.6, 0], tile: "concrete" }));
  // Alt çıkış vanası.
  p.push(cyl([0.05, 0.12, 0.05], [0, 0.1, 0.34], COL.steel, { rot: [PI / 2, 0, 0], tile: "steel" }));
  p.push(box([0.08, 0.07, 0.06], [0, 0.1, 0.38], COL.steelDark, { tile: "steel" }));
  p.push(box([0.1, 0.012, 0.012], [0, 0.15, 0.38], COL.labelRed, { tile: "concrete" }));
  p.push(cyl([0.04, 0.12, 0.04], [0, 0.06, 0.4], COL.chrome, { tile: "steel" }));
  return p;
};

/** Fermuar: kasaların üzerinde düz yatan dört fermuar şeridi (bant, diş bandı, kaydırıcı). */
const fermuar: ModelFn = (c) => {
  const p: PartSpec[] = [];
  const cols = [c.main, COL.labelRed, COL.labelBlue, COL.fabricLight];
  const lens = [0.82, 0.74, 0.78, 0.68];
  const zs = [-0.26, -0.09, 0.09, 0.26];
  zs.forEach((z, i) => {
    const L = lens[i],
      x0 = -0.41 + (0.82 - L) / 2 + (i % 2 ? 0.03 : -0.02);
    const mid = x0 + L / 2;
    p.push(box([L, 0.008, 0.05], [mid, 0.004, z], cols[i], { tile: "concrete" }));
    p.push(box([L, 0.012, 0.016], [mid, 0.01, z], COL.steelDark, { tile: "steel" }));
    for (let k = 0; k < 5; k++) p.push(box([0.016, 0.01, 0.03], [x0 + 0.1 + k * 0.14, 0.013, z], COL.chrome, { tile: "steel" }));
    p.push(box([0.07, 0.03, 0.034], [x0 + L * 0.7, 0.025, z], COL.chrome, { tile: "steel" }));
    p.push(box([0.05, 0.01, 0.026], [x0 + L * 0.7 + 0.055, 0.03, z], COL.steel, { rot: [0, 0, 0.0], tile: "steel" }));
    p.push(box([0.016, 0.02, 0.06], [x0 + 0.01, 0.014, z], COL.steelDark, { tile: "steel" }));
  });
  return p;
};

/** Oyuncak seti: sarı-kırmızı damperli oyuncak kamyon + renkli ahşap bloklar ve top. */
const oyuncakSeti: ModelFn = (c) => {
  const p: PartSpec[] = [];
  const X = 0.17;
  const ink = shade(c.main, 0.98);
  // Şasi ve kabin (ön +z).
  p.push(box([0.22, 0.06, 0.56], [X, 0.09, 0], COL.plasticBlack, { tile: "concrete" }));
  p.push(box([0.24, 0.15, 0.16], [X, 0.2, 0.2], COL.labelRed, { tile: "concrete" }));
  p.push(box([0.2, 0.06, 0.012], [X, 0.24, 0.282], COL.glass, { tile: "steel" }));
  p.push(box([0.24, 0.04, 0.05], [X, 0.12, 0.3], COL.chrome, { tile: "steel" }));
  p.push(box([0.24, 0.02, 0.16], [X, 0.285, 0.2], shade(COL.labelRed, 0.85), { tile: "concrete" }));
  for (const sx of [-1, 1]) p.push(box([0.03, 0.03, 0.012], [X + sx * 0.08, 0.14, 0.312], COL.gold, { tile: "concrete" }));
  // Damper kasası (arkadan eğik).
  p.push(box([0.24, 0.02, 0.34], [X, 0.18, -0.14], ink, { rot: [0.22, 0, 0], tile: "concrete" }));
  for (const sx of [-1, 1]) p.push(box([0.02, 0.1, 0.34], [X + sx * 0.12, 0.225, -0.14], ink, { rot: [0.22, 0, 0], tile: "concrete" }));
  p.push(box([0.24, 0.1, 0.02], [X, 0.2, 0.02], ink, { rot: [0.22, 0, 0], tile: "concrete" }));
  p.push(box([0.24, 0.1, 0.02], [X, 0.12, -0.3], shade(ink, 0.8), { rot: [0.22, 0, 0], tile: "concrete" }));
  // Tekerlekler.
  for (const sx of [-1, 1])
    for (const z of [0.2, -0.17]) {
      p.push(cyl([0.12, 0.05, 0.12], [X + sx * 0.14, 0.06, z], COL.rubber, { rot: [0, 0, PI / 2], tile: "concrete" }));
      p.push(cyl([0.06, 0.055, 0.06], [X + sx * 0.14, 0.06, z], COL.chrome, { rot: [0, 0, PI / 2], tile: "steel" }));
    }
  // Bloklar ve top.
  const blk = (x: number, y: number, z: number, col: string, yaw: number) => p.push(box([0.11, 0.11, 0.11], [x, y, z], col, { rot: [0, yaw, 0], tile: "concrete" }));
  blk(-0.42, 0.055, 0.05, COL.labelRed, 0.1);
  blk(-0.28, 0.055, 0.0, COL.labelBlue, -0.1);
  blk(-0.35, 0.055, -0.14, COL.labelGreen, 0.2);
  blk(-0.35, 0.165, -0.04, COL.gold, 0.3);
  p.push(cone([0.12, 0.1, 0.12], [-0.4, 0.05, 0.25], COL.labelRed, { taper: 0.1, tile: "concrete" }));
  p.push(cyl([0.1, 0.1, 0.1], [-0.25, 0.05, 0.22], COL.labelBlue, { tile: "concrete" }));
  p.push(sph([0.11, 0.11, 0.11], [-0.1, 0.055, 0.34], COL.labelGreen, { tile: "concrete" }));
  return p;
};

/** Ayak izi merkezini x/z orijinine alır. */
const centred = (fn: ModelFn): ModelFn => (c) => {
  const parts = fn(c);
  const f = footprint(parts);
  return parts.map((q) => ({ ...q, at: [q.at[0] - f.cx, q.at[1], q.at[2] - f.cz] }));
};

const RAW: Record<string, ModelFn> = {
  granul,
  pigment,
  "pe-film": peFilm,
  "pvc-boru": pvcBoru,
  sunger,
  "pvc-profil": pvcProfil,
  "kablo-kilifi": kabloKilifi,
  dugme,
  tekerlek,
  "plastik-govde": plastikGovde,
  "bahce-sandalyesi": bahceSandalyesi,
  tampon,
  "konsol-paneli": konsolPaneli,
  "pet-sise": petSise,
  bidon,
  "su-deposu": suDeposu,
  fermuar,
  "oyuncak-seti": oyuncakSeti,
};

export const MODELS: Record<string, ModelFn> = Object.fromEntries(Object.entries(RAW).map(([k, v]) => [k, centred(v)]));

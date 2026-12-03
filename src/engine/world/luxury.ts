// Lüks Fabrika süsleri: altın korniş ve lambri çıtası, parlatılmış damalı zemin, premium tabela
// ve asılı flamalar, ışıma şeritleri. Hepsi prosedürel geometri ve DataTexture (Blender/GLB yok).
// Bütçe: en fazla `MAX_DECOR_DRAWS` çizim çağrısı (zemin, altın+tabela, yazı, ışıma); gölge yok.
// Kurulum yalnız lüks açıkken yapılır; kapanınca `dispose()` bütün GPU kaynağını bırakır.
import {
  DataTexture,
  DoubleSide,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshStandardMaterial,
  NearestFilter,
  PlaneGeometry,
  Quaternion,
  RepeatWrapping,
  RGBAFormat,
  SRGBColorSpace,
  Vector3,
  type BufferGeometry,
  type Material,
  type Texture,
} from "three";
import { mergeParts, type AssetManager, type Part } from "../assets.ts";
import { LUXURY_LAYOUT as L, type LuxuryStyle } from "../luxury.ts";

type Disposable = { dispose(): void };

const GOLD = "#d9a82a",
  GOLD_DEEP = "#a8791c",
  GOLD_PALE = "#f0cf7a",
  PANEL = "#1a1713",
  BURGUNDY = "#5b1420",
  NAVY = "#16243f";

/** Deterministik gürültü (her cihazda aynı doku). */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 2x2 döşemeli (krem / koyu taupe) damalı mermer, ince altın derz ve damar (64x64, tekrarlanır). */
export function floorPixels(size = 64) {
  const px = new Uint8Array(size * size * 4);
  const half = size / 2,
    r = rng(2027);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dark = (Math.floor(x / half) + Math.floor(y / half)) % 2 === 1;
      const u = x % half,
        v = y % half;
      const n = r();
      const vein = Math.sin((x * 0.31 + y * 0.17) + n * 2.2) > 0.965 ? 22 : 0;
      let c = dark ? [128, 112, 94] : [226, 216, 196];
      c = c.map((k) => k * (0.95 + n * 0.07) + vein);
      if (u === 0 || v === 0) c = [168, 128, 52]; // altın derz
      const i = (y * size + x) * 4;
      px[i] = Math.min(255, c[0]);
      px[i + 1] = Math.min(255, c[1]);
      px[i + 2] = Math.min(255, c[2]);
      px[i + 3] = 255;
    }
  return px;
}

/** 5x7 piksel yazı tipi (yalnız "FABRİKATÖR" harfleri); üstte nokta/umlaut için ek satır. */
const GLYPHS: Record<string, string[]> = {
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  İ: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  Ö: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
};
export const SIGN_TEXT = "FABRİKATÖR";
const ADVANCE = 6;

/** Tabela yazısı: altın pikseller, saydam zemin (RGBA8). */
export function signPixels(text = SIGN_TEXT) {
  const w = text.length * ADVANCE - 1 + 2,
    h = 10;
  const px = new Uint8Array(w * h * 4);
  // DataTexture satır 0 = alt kenar: yazı satırları ters çevrilerek yazılır.
  const put = (x: number, y: number) => px.set([240, 200, 96, 255], ((h - 1 - y) * w + x) * 4);
  [...text].forEach((ch, k) => {
    const g = GLYPHS[ch];
    if (!g) return;
    g.forEach((row, ry) =>
      [...row].forEach((bit, rx) => {
        if (bit === "1") put(1 + k * ADVANCE + rx, 2 + ry);
      }),
    );
    // İ ve Ö: üstte nokta(lar).
    if (ch === "İ") put(1 + k * ADVANCE + 2, 0);
    if (ch === "Ö") {
      put(1 + k * ADVANCE + 1, 0);
      put(1 + k * ADVANCE + 3, 0);
    }
  });
  return { px, w, h };
}

class PartList {
  parts: Part[] = [];
  private q = new Quaternion();
  private assets: AssetManager;
  constructor(assets: AssetManager) {
    this.assets = assets;
  }
  /** Kutu: boyut, merkez, renk; isteğe bağlı z ekseni etrafında dönüş. */
  box(size: [number, number, number], at: [number, number, number], color: string, rotZ = 0) {
    this.q.setFromAxisAngle(new Vector3(0, 0, 1), rotZ);
    this.parts.push({
      geometry: this.assets.box,
      matrix: new Matrix4().compose(new Vector3(...at), this.q, new Vector3(...size)),
      color,
    });
  }
  /** z eksenli disk (yarıçap, kalınlık). */
  disc(r: number, depth: number, at: [number, number, number], color: string) {
    this.q.setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2);
    this.parts.push({
      geometry: this.assets.cylinder(20),
      matrix: new Matrix4().compose(new Vector3(...at), this.q, new Vector3(r * 2, depth, r * 2)),
      color,
    });
  }
}

export class LuxuryDecor {
  readonly group = new Group();
  /** Çizim çağrısı sayısı (bütçe testi). */
  readonly draws: number;
  private own: Disposable[] = [];

  constructor(assets: AssetManager, style: LuxuryStyle, shadows: boolean) {
    this.group.name = "luxury";
    const half = L.half;
    const ownTex = <T extends Texture>(t: T) => (this.own.push(t), t);
    const ownMat = <T extends Material>(m: T) => (this.own.push(m), m);
    const ownGeo = <T extends BufferGeometry>(g: T) => (this.own.push(g), g);

    // ---- Parlatılmış zemin (mermer dama) ----
    const floorTex = ownTex(new DataTexture(floorPixels(), 64, 64, RGBAFormat));
    floorTex.colorSpace = SRGBColorSpace;
    floorTex.wrapS = floorTex.wrapT = RepeatWrapping;
    floorTex.repeat.set(7, 7);
    floorTex.magFilter = LinearFilter;
    floorTex.minFilter = LinearMipmapLinearFilter;
    floorTex.generateMipmaps = true;
    floorTex.needsUpdate = true;
    const floorMat = ownMat(
      style.pbr && style.floor
        ? new MeshStandardMaterial({ map: floorTex, roughness: style.floor.roughness, metalness: style.floor.metalness })
        : new MeshLambertMaterial({ map: floorTex }),
    );
    floorMat.polygonOffset = true;
    floorMat.polygonOffsetFactor = floorMat.polygonOffsetUnits = -2;
    const floor = new Mesh(ownGeo(new PlaneGeometry(half * 2, half * 2)), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0.012, 0);
    floor.receiveShadow = shadows;
    floor.name = "luxury.floor";
    floor.matrixAutoUpdate = false;
    floor.updateMatrix();

    // ---- Altın şeritler, tabela ve flamalar: tek birleşik geometri (köşe rengi) ----
    const t = new PartList(assets);
    const wz = -half + 0.05; // arka duvar iç yüzünün önü
    const wx = -half + 0.05; // sol duvar
    // Korniş (tavan altı) ve lambri çıtası: arka ve sol duvar boyunca.
    t.box([half * 2, 0.16, 0.1], [0, L.cornice, wz], GOLD);
    t.box([0.1, 0.16, half * 2], [wx, L.cornice, 0], GOLD);
    t.box([half * 2, 0.04, 0.13], [0, L.cornice - 0.12, wz + 0.01], GOLD_DEEP);
    t.box([0.13, 0.04, half * 2], [wx + 0.01, L.cornice - 0.12, 0], GOLD_DEEP);
    t.box([half * 2, 0.07, 0.1], [0, L.rail, wz], GOLD);
    const [d0, d1] = L.door;
    for (const [a, b] of [[-half, d0], [d1, half]] as const)
      t.box([0.1, 0.07, b - a], [wx, L.rail, (a + b) / 2], GOLD);
    // Köşe pilastrı.
    t.box([0.16, 3.4, 0.16], [-half + 0.08, 1.7, -half + 0.08], GOLD_DEEP);
    t.box([0.22, 0.12, 0.22], [-half + 0.11, 3.34, -half + 0.11], GOLD);
    t.box([0.22, 0.14, 0.22], [-half + 0.11, 0.07, -half + 0.11], GOLD);

    // Zemin kakması: eski sarı yürüme yolu şeritleri altına dönüşür, çerçeve ve eşik.
    const fy = 0.02;
    t.box([11.2, 0.006, 0.08], [0.4, fy, -2.55], GOLD);
    t.box([0.08, 0.006, 7.4], [-4.4, fy, -2.3], GOLD);
    t.box([half * 2 - 0.7, 0.006, 0.05], [0.0, fy, -half + 0.35], GOLD_DEEP);
    t.box([0.05, 0.006, half * 2 - 0.7], [-half + 0.35, fy, 0.0], GOLD_DEEP);
    t.box([half * 2 - 0.7, 0.006, 0.05], [0.0, fy, half - 0.35], GOLD_DEEP);
    t.box([0.05, 0.006, half * 2 - 0.7], [half - 0.35, fy, 0.0], GOLD_DEEP);
    t.box([half * 2, 0.03, 0.14], [0, 0.015, half - 0.07], GOLD); // ön eşik
    t.box([0.14, 0.03, half * 2], [half - 0.07, 0.015, 0], GOLD); // sağ eşik

    // Tabela: koyu panel, altın çerçeve, dişli amblem.
    const s = L.sign;
    const pz = -half + 0.04;
    t.box([s.w, s.h, 0.06], [s.x, s.y, pz], PANEL);
    for (const dy of [-1, 1]) t.box([s.w + 0.12, 0.06, 0.09], [s.x, s.y + (dy * (s.h + 0.06)) / 2, pz + 0.01], GOLD);
    for (const dx of [-1, 1]) t.box([0.06, s.h + 0.12, 0.09], [s.x + (dx * (s.w + 0.06)) / 2, s.y, pz + 0.01], GOLD);
    const ex = s.x - s.w / 2 + 0.5,
      ez = pz + 0.04;
    t.disc(0.32, 0.05, [ex, s.y, ez], GOLD);
    t.disc(0.23, 0.06, [ex, s.y, ez + 0.005], PANEL);
    t.disc(0.1, 0.07, [ex, s.y, ez + 0.01], GOLD_PALE);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      t.box([0.1, 0.12, 0.05], [ex + Math.cos(a) * 0.35, s.y + Math.sin(a) * 0.35, ez], GOLD, a - Math.PI / 2);
    }
    // Tabela altında ince altın çizgi ve konsol.
    t.box([s.w * 0.7, 0.03, 0.06], [s.x, s.y - s.h / 2 - 0.2, pz], GOLD_DEEP);

    // Asılı flamalar: çubuk, kumaş, altın şerit ve eşkenar amblem, saçak, uç topları.
    L.banners.forEach((x, i) => {
      const cloth = i % 2 === 0 ? BURGUNDY : NAVY;
      const z = -half + 0.04;
      t.box([0.96, 0.06, 0.07], [x, 3.0, z + 0.01], GOLD);
      for (const dx of [-1, 1]) t.box([0.1, 0.1, 0.1], [x + dx * 0.5, 3.0, z + 0.01], GOLD_PALE);
      t.box([0.8, 1.85, 0.03], [x, 2.05, z], cloth);
      t.box([0.1, 1.6, 0.04], [x, 2.02, z + 0.01], GOLD);
      t.box([0.26, 0.26, 0.04], [x, 2.55, z + 0.02], GOLD_PALE, Math.PI / 4);
      t.box([0.8, 0.07, 0.045], [x, 1.16, z + 0.01], GOLD);
    });
    const trimGeo = ownGeo(mergeParts(t.parts));
    const trimMat = ownMat(
      style.pbr
        ? new MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.38, emissive: "#1e1504" })
        : new MeshLambertMaterial({ vertexColors: true, emissive: "#1e1504" }),
    );
    const trim = new Mesh(trimGeo, trimMat);
    trim.name = "luxury.trim";
    trim.matrixAutoUpdate = false;
    trim.updateMatrix();

    // ---- Tabela yazısı: piksel yazı (en yakın filtre), alfa kesme ----
    const sp = signPixels();
    const signTex = ownTex(new DataTexture(sp.px, sp.w, sp.h, RGBAFormat));
    signTex.colorSpace = SRGBColorSpace;
    signTex.magFilter = signTex.minFilter = NearestFilter;
    signTex.generateMipmaps = false;
    signTex.needsUpdate = true;
    const signMat = ownMat(new MeshBasicMaterial({ map: signTex, alphaTest: 0.5, side: DoubleSide, toneMapped: false }));
    const tw = 1.9;
    const text = new Mesh(ownGeo(new PlaneGeometry(tw, (tw * sp.h) / sp.w)), signMat);
    text.position.set(s.x + 0.42, s.y, pz + 0.045);
    text.name = "luxury.text";
    text.matrixAutoUpdate = false;
    text.updateMatrix();

    this.group.add(floor, trim, text);

    // ---- Işıma şeritleri (ışık kaynağı değil, MeshBasic): yalnız PBR profillerinde ----
    if (style.glow) {
      const g = new PartList(assets);
      g.box([half * 2 - 0.3, 0.025, 0.03], [0, L.cornice - 0.2, wz + 0.02], "#ffe3a0");
      g.box([0.03, 0.025, half * 2 - 0.3], [wx + 0.02, L.cornice - 0.2, 0], "#ffe3a0");
      g.box([s.w + 0.3, 0.02, 0.03], [s.x, s.y + s.h / 2 + 0.16, pz + 0.02], "#ffe3a0");
      for (const x of L.banners) g.box([0.9, 0.02, 0.03], [x, 3.12, wz + 0.02], "#ffe3a0");
      const glowGeo = ownGeo(mergeParts(g.parts));
      const glowMat = ownMat(new MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
      const glow = new Mesh(glowGeo, glowMat);
      glow.name = "luxury.glow";
      glow.matrixAutoUpdate = false;
      glow.updateMatrix();
      this.group.add(glow);
    }
    this.draws = this.group.children.length;
  }

  /** Bütün GPU kaynaklarını bırakır ve gruptan çıkar. */
  dispose() {
    for (const o of this.own) o.dispose();
    this.own = [];
    this.group.removeFromParent();
    this.group.clear();
  }
}

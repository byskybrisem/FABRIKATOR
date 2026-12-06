// AssetManager: geometri, materyal ve doku önbelleği; tek noktadan GPU kaynak temizliği.
// Prosedürel doku atlası ve parça birleştirme (tek çizim çağrısı) yardımcıları.
import {
  BufferAttribute,
  BufferGeometry,
  BoxGeometry,
  Color,
  CylinderGeometry,
  SphereGeometry,
  TorusGeometry,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  MeshLambertMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
  RGBAFormat,
  SRGBColorSpace,
  type Material,
  type Texture,
} from "three";

type Disposable = { dispose(): void };

export class AssetManager {
  private geometries = new Map<string, BufferGeometry>();
  private materials = new Map<string, Material>();
  private textures = new Map<string, Texture>();
  private extra = new Set<Disposable>();
  /** LOW kalitede ucuz Lambert gölgelendirme. */
  readonly cheap: boolean;
  constructor(cheap = false) {
    this.cheap = cheap;
  }

  geometry<T extends BufferGeometry>(key: string, make: () => T): T {
    let g = this.geometries.get(key);
    if (!g) this.geometries.set(key, (g = make()));
    return g as T;
  }
  material<T extends Material>(key: string, make: () => T): T {
    let m = this.materials.get(key);
    if (!m) this.materials.set(key, (m = make()));
    return m as T;
  }
  texture<T extends Texture>(key: string, make: () => T): T {
    let t = this.textures.get(key);
    if (!t) this.textures.set(key, (t = make()));
    return t as T;
  }
  /** Önbellek dışı, sahneye özel kaynak (ör. dinamik parçacık tamponu). */
  track<T extends Disposable>(r: T): T {
    this.extra.add(r);
    return r;
  }

  /** Birim kutu ve silindir: tüm sahne aynı iki geometriyi ölçekleyerek paylaşır. */
  get box() {
    return this.geometry("box", () => new BoxGeometry(1, 1, 1));
  }
  cylinder(segments = 12) {
    return this.geometry("cyl" + segments, () => new CylinderGeometry(0.5, 0.5, 1, segments));
  }
  /** Kesik koni: üst yarıçap = taper * alt yarıçap; sınır kutusu 1x1x1 (taper 0.05 adımla önbelleklenir). */
  cone(taper = 0) {
    const t = Math.min(1, Math.max(0, Math.round(taper * 20) / 20));
    return this.geometry("cone" + t.toFixed(2), () => new CylinderGeometry(0.5 * t, 0.5, 1, 12));
  }
  /** Küre/elipsoid birimi (çap 1). */
  sphere() {
    return this.geometry("sph", () => new SphereGeometry(0.5, 12, 8));
  }
  /** XY düzleminde halka: dış çap 1, derinlik z ekseninde 1'e ölçeklenir; tube = kalınlık / dış çap (0.1–0.5, 0.05 adımlı). */
  torus(tube = 0.25) {
    const t = Math.min(0.5, Math.max(0.1, Math.round(tube * 20) / 20));
    return this.geometry("tor" + t.toFixed(2), () => {
      const g = new TorusGeometry(0.5 - t / 2, t / 2, 6, 16);
      // Kesit 6 dilimli: en uç köşe sin(60°) * tüp yarıçapı; z sınırı birime ölçeklenir.
      g.scale(1, 1, 1 / (t * Math.sin(Math.PI / 3)));
      return g;
    });
  }

  /** Paletteki adlı yüzey. Renk ve pürüzlülük tek yerde tanımlıdır. */
  surface(name: SurfaceName, opts: { map?: Texture; vertexColors?: boolean } = {}) {
    const key = name + (opts.map ? ":map" : "") + (opts.vertexColors ? ":vc" : "");
    return this.material(key, () => {
      const s: Surface = SURFACES[name];
      const base = {
        color: new Color(opts.vertexColors ? "#ffffff" : s.color),
        map: opts.map ?? null,
        vertexColors: !!opts.vertexColors,
        emissive: new Color(s.emissive ?? "#000000"),
        emissiveIntensity: s.emissive ? 1 : 0,
      };
      return this.cheap
        ? new MeshLambertMaterial(base)
        : new MeshStandardMaterial({ ...base, roughness: s.roughness, metalness: s.metalness });
    });
  }

  stats() {
    return {
      geometries: this.geometries.size,
      materials: this.materials.size,
      textures: this.textures.size,
      extra: this.extra.size,
    };
  }

  dispose() {
    for (const m of [this.geometries, this.materials, this.textures])
      for (const r of m.values()) r.dispose();
    for (const r of this.extra) r.dispose();
    this.geometries.clear();
    this.materials.clear();
    this.textures.clear();
    this.extra.clear();
  }
}

export type SurfaceName = keyof typeof SURFACES;
type Surface = {
  color: string;
  roughness: number;
  metalness: number;
  emissive?: string;
};
/** Yarı gerçekçi sanayi paleti: doymuşluğu düşük, malzeme farkı pürüzlülükle. */
export const SURFACES = {
  concrete: { color: "#8d8f8a", roughness: 0.92, metalness: 0 },
  wall: { color: "#b9b2a4", roughness: 0.95, metalness: 0 },
  brick: { color: "#8a5a44", roughness: 0.9, metalness: 0 },
  trim: { color: "#3d4547", roughness: 0.7, metalness: 0.3 },
  steel: { color: "#9aa3a6", roughness: 0.42, metalness: 0.75 },
  steelDark: { color: "#4b5457", roughness: 0.55, metalness: 0.6 },
  paint: { color: "#d9822b", roughness: 0.5, metalness: 0.15 },
  paintGreen: { color: "#3f6f5d", roughness: 0.55, metalness: 0.1 },
  safety: { color: "#e3b02f", roughness: 0.6, metalness: 0.05 },
  rubber: { color: "#22262a", roughness: 0.85, metalness: 0 },
  wood: { color: "#c18c55", roughness: 0.78, metalness: 0 },
  woodDark: { color: "#8a5c36", roughness: 0.8, metalness: 0 },
  cardboard: { color: "#b48a5a", roughness: 0.95, metalness: 0 },
  overall: { color: "#2f5d8a", roughness: 0.85, metalness: 0 },
  skin: { color: "#c98e6b", roughness: 0.7, metalness: 0 },
  helmet: { color: "#f2c230", roughness: 0.45, metalness: 0.05 },
  glass: { color: "#9fc7d6", roughness: 0.15, metalness: 0.1, emissive: "#24404a" },
  lamp: { color: "#fff4d6", roughness: 0.3, metalness: 0, emissive: "#ffe2a8" },
  lightOff: { color: "#3a3f40", roughness: 0.4, metalness: 0.2 },
  lightGreen: { color: "#46d27a", roughness: 0.3, metalness: 0, emissive: "#2fd06a" },
  lightAmber: { color: "#ffb43b", roughness: 0.3, metalness: 0, emissive: "#ff9d1f" },
  lightRed: { color: "#ff4b3e", roughness: 0.3, metalness: 0, emissive: "#ff2a1d" },
} satisfies Record<string, Surface>;

// ---------- Prosedürel dokular ----------

/** Deterministik gürültü: aynı tohum her cihazda aynı dokuyu verir. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const ATLAS_SIZE = 256;
export const ATLAS_TILES = { concrete: 0, wood: 1, steel: 2, hazard: 3 } as const;
export type AtlasTile = keyof typeof ATLAS_TILES;

/** 2x2 döşemeli atlas: beton, ahşap damarı, fırçalanmış çelik, ikaz şeridi (RGBA8). */
export function atlasPixels(size = ATLAS_SIZE) {
  const px = new Uint8Array(size * size * 4);
  const half = size / 2;
  const r = rng(7);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const tile = (y >= half ? 2 : 0) + (x >= half ? 1 : 0);
      const u = x % half,
        v = y % half;
      const n = r();
      let c: [number, number, number];
      if (tile === 0) {
        const g = 196 + n * 40 - (n > 0.985 ? 60 : 0);
        c = [g, g, g - 4];
      } else if (tile === 1) {
        const grain = Math.sin(v * 0.9 + Math.sin(u * 0.07) * 6) * 0.5 + 0.5;
        const g = 200 + grain * 40 + n * 14;
        c = [g, g * 0.86, g * 0.7];
      } else if (tile === 2) {
        const g = 205 + Math.sin(v * 3.1) * 6 + n * 22;
        c = [g, g, g + 4];
      } else {
        const stripe = Math.floor((u + v) / 16) % 2 === 0;
        c = stripe ? [250, 214, 70] : [40, 40, 40];
        c = c.map((k) => k - n * 18) as typeof c;
      }
      const i = (y * size + x) * 4;
      px[i] = Math.max(0, Math.min(255, c[0]));
      px[i + 1] = Math.max(0, Math.min(255, c[1]));
      px[i + 2] = Math.max(0, Math.min(255, c[2]));
      px[i + 3] = 255;
    }
  return px;
}

export function atlasTexture(assets: AssetManager) {
  return assets.texture("atlas", () => {
    const t = new DataTexture(atlasPixels(), ATLAS_SIZE, ATLAS_SIZE, RGBAFormat);
    t.colorSpace = SRGBColorSpace;
    t.magFilter = LinearFilter;
    t.minFilter = LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.needsUpdate = true;
    return t;
  });
}

/** Zemin için tekrarlanabilir beton (64x64), derz çizgileriyle. */
export function floorTexture(assets: AssetManager, repeat: number) {
  return assets.texture("floor" + repeat, () => {
    const size = 64,
      px = new Uint8Array(size * size * 4),
      r = rng(11);
    for (let i = 0; i < size * size; i++) {
      const x = i % size,
        y = Math.floor(i / size);
      const joint = x === 0 || y === 0 ? -26 : 0;
      const g = 178 + r() * 26 + joint;
      px.set([g, g, g - 3, 255], i * 4);
    }
    const t = new DataTexture(px, size, size, RGBAFormat);
    t.colorSpace = SRGBColorSpace;
    t.wrapS = t.wrapT = RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.magFilter = LinearFilter;
    t.minFilter = LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.needsUpdate = true;
    return t;
  });
}

/** Atlas döşemesinin UV kaydırma ve aralığı. */
function tileRect(tile: AtlasTile) {
  const i = ATLAS_TILES[tile],
    pad = 2 / ATLAS_SIZE;
  return { ox: (i % 2) * 0.5 + pad, oy: Math.floor(i / 2) * 0.5 + pad, span: 0.5 - pad * 2 };
}

/** Geometrinin UV'lerini atlas döşemesine sıkıştırır (yerinde). */
export function toAtlas(g: BufferGeometry, tile: AtlasTile) {
  const uv = g.getAttribute("uv") as BufferAttribute | undefined;
  if (!uv) return g;
  const { ox, oy, span } = tileRect(tile);
  for (let k = 0; k < uv.count; k++)
    uv.setXY(k, ox + uv.getX(k) * span, oy + uv.getY(k) * span);
  uv.needsUpdate = true;
  return g;
}

// ---------- Parça birleştirme ----------

export type Part = {
  geometry: BufferGeometry;
  matrix: Matrix4;
  color: string;
  /** Verilirse bu parçanın UV'leri doğrudan atlas döşemesine sıkıştırılır (toAtlas gerekmez). */
  tile?: AtlasTile;
};

/**
 * Parçaları tek geometride birleştirir (konum, normal, köşe rengi, uv).
 * Sonuç InstancedMesh ile yüzlerce kopya için tek çizim çağrısıdır.
 */
export function mergeParts(parts: Part[]): BufferGeometry {
  const pos: number[] = [],
    nor: number[] = [],
    col: number[] = [],
    uvs: number[] = [];
  const normalMatrix = new Matrix4();
  const c = new Color();
  for (const p of parts) {
    const g = p.geometry.index ? p.geometry.toNonIndexed() : p.geometry;
    const P = g.getAttribute("position"),
      N = g.getAttribute("normal"),
      U = g.getAttribute("uv");
    normalMatrix.copy(p.matrix).invert().transpose();
    c.set(p.color);
    const rect = p.tile ? tileRect(p.tile) : null;
    const e = p.matrix.elements,
      n = normalMatrix.elements;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i),
        y = P.getY(i),
        z = P.getZ(i);
      pos.push(
        e[0] * x + e[4] * y + e[8] * z + e[12],
        e[1] * x + e[5] * y + e[9] * z + e[13],
        e[2] * x + e[6] * y + e[10] * z + e[14],
      );
      const a = N.getX(i),
        b = N.getY(i),
        d = N.getZ(i);
      const nx = n[0] * a + n[4] * b + n[8] * d,
        ny = n[1] * a + n[5] * b + n[9] * d,
        nz = n[2] * a + n[6] * b + n[10] * d;
      const l = Math.hypot(nx, ny, nz) || 1;
      nor.push(nx / l, ny / l, nz / l);
      col.push(c.r, c.g, c.b);
      const u = U ? U.getX(i) : 0,
        w = U ? U.getY(i) : 0;
      if (rect) uvs.push(rect.ox + u * rect.span, rect.oy + w * rect.span);
      else uvs.push(u, w);
    }
    if (g !== p.geometry) g.dispose();
  }
  const out = new BufferGeometry();
  out.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  out.setAttribute("normal", new BufferAttribute(new Float32Array(nor), 3));
  out.setAttribute("color", new BufferAttribute(new Float32Array(col), 3));
  out.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}

// Parametrik model sistemi: ürünler ve ham maddeler elle modellenmez, arketip +
// parametre + palet tanımından birleştirilmiş tek geometri olarak üretilir.
// Yeni ürün = PRODUCT_PREFABS içine bir satır. Blender'da üretilen GLB modeller
// aynı kimlikle `assets/3d/manifest.json` üzerinden bu tanımların yerini alabilir.
import { Euler, Matrix4, Quaternion, Vector3, type BufferGeometry } from "three";
import { mergeParts, toAtlas, type AssetManager, type Part } from "./assets.ts";

export type Shape = "box" | "cyl";
export type PartSpec = {
  shape: Shape;
  /** Genişlik (x), yükseklik (y), derinlik (z). */
  size: [number, number, number];
  /** Parçanın merkezi. */
  at: [number, number, number];
  rot?: [number, number, number];
  color: string;
};

type Params = Record<string, number>;
export type Palette = { main: string; dark: string; accent: string };

const box = (
  size: PartSpec["size"],
  at: PartSpec["at"],
  color: string,
  rot?: PartSpec["rot"],
): PartSpec => ({ shape: "box", size, at, color, rot });
const cyl = (
  size: PartSpec["size"],
  at: PartSpec["at"],
  color: string,
  rot?: PartSpec["rot"],
): PartSpec => ({ shape: "cyl", size, at, color, rot });

/** Arketipler: ölçüleri metre. Taban y=0'da durur. */
export const ARCHETYPES = {
  chair(p: Params, c: Palette): PartSpec[] {
    const w = p.w ?? 0.46,
      seat = p.seat ?? 0.45,
      back = p.back ?? 0.45,
      leg = 0.045;
    const parts: PartSpec[] = [box([w, 0.05, w], [0, seat, 0], c.main)];
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const)
      parts.push(box([leg, seat, leg], [(x * (w - leg)) / 2, seat / 2, (z * (w - leg)) / 2], c.dark));
    for (const x of [-1, 1])
      parts.push(box([leg, back, leg], [(x * (w - leg)) / 2, seat + back / 2, -(w - leg) / 2], c.dark));
    parts.push(box([w, 0.12, 0.03], [0, seat + back - 0.08, -(w - leg) / 2], c.main));
    parts.push(box([w, 0.06, 0.025], [0, seat + back * 0.45, -(w - leg) / 2], c.accent));
    return parts;
  },
  table(p: Params, c: Palette): PartSpec[] {
    const w = p.w ?? 1.1,
      d = p.d ?? 0.7,
      h = p.h ?? 0.74,
      leg = 0.06;
    const parts = [box([w, 0.05, d], [0, h - 0.025, 0], c.main)];
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const)
      parts.push(box([leg, h - 0.05, leg], [(x * (w - leg * 2)) / 2, (h - 0.05) / 2, (z * (d - leg * 2)) / 2], c.dark));
    parts.push(box([w - 0.2, 0.06, 0.02], [0, h - 0.09, (d - leg * 2) / 2], c.accent));
    return parts;
  },
  shelf(p: Params, c: Palette): PartSpec[] {
    const w = p.w ?? 0.8,
      h = p.h ?? 1.2,
      d = p.d ?? 0.3,
      levels = p.levels ?? 4,
      t = 0.03;
    const parts = [
      box([t, h, d], [-(w - t) / 2, h / 2, 0], c.dark),
      box([t, h, d], [(w - t) / 2, h / 2, 0], c.dark),
      box([w, h, 0.01], [0, h / 2, -d / 2 + 0.005], c.accent),
    ];
    for (let i = 0; i < levels; i++)
      parts.push(box([w - t * 2, t, d], [0, t / 2 + (i * (h - t)) / (levels - 1), 0], c.main));
    return parts;
  },
  /** Bilinmeyen/yeni ürün için ambalajlı koli; sektör rengiyle ayırt edilir. */
  crate(p: Params, c: Palette): PartSpec[] {
    const s = p.s ?? 0.5;
    return [
      box([s, s * 0.8, s], [0, s * 0.4, 0], c.main),
      box([s + 0.01, 0.05, 0.08], [0, s * 0.8, 0], c.accent),
      box([0.08, s * 0.8 + 0.01, s + 0.01], [0, s * 0.4, 0], c.accent),
    ];
  },
  plank(p: Params, c: Palette): PartSpec[] {
    return [box([p.l ?? 1.2, p.t ?? 0.04, p.w ?? 0.16], [0, (p.t ?? 0.04) / 2, 0], c.main)];
  },
  kitBox(p: Params, c: Palette): PartSpec[] {
    const s = p.s ?? 0.3;
    return [
      box([s, s * 0.6, s * 0.8], [0, s * 0.3, 0], c.main),
      box([s * 0.6, 0.01, s * 0.3], [0, s * 0.6 + 0.005, 0], c.accent),
    ];
  },
  pallet(_p: Params, c: Palette): PartSpec[] {
    const parts: PartSpec[] = [];
    for (const z of [-0.5, 0, 0.5]) parts.push(box([1.2, 0.1, 0.12], [0, 0.05, z * 0.88], c.dark));
    for (let i = 0; i < 6; i++) parts.push(box([0.16, 0.025, 1.0], [-0.5 + i * 0.2, 0.112, 0], c.main));
    return parts;
  },
  /** Endüstriyel makara (bant). */
  roller(p: Params, c: Palette): PartSpec[] {
    return [cyl([0.09, p.l ?? 0.9, 0.09], [0, 0, 0], c.main, [Math.PI / 2, 0, 0])];
  },
} satisfies Record<string, (p: Params, c: Palette) => PartSpec[]>;

export type Archetype = keyof typeof ARCHETYPES;
export type Prefab = { archetype: Archetype; params?: Params; palette: Palette };

const WOOD: Palette = { main: "#c8925a", dark: "#8d5d36", accent: "#a87346" };

/** Oyundaki her ürün ve malzemenin modeli. Kimlik = katalogdaki kimlik. */
export const PREFABS: Record<string, Prefab> = {
  chair: { archetype: "chair", palette: WOOD },
  table: { archetype: "table", palette: { ...WOOD, main: "#b98250" } },
  shelf: { archetype: "shelf", palette: { main: "#d2a36c", dark: "#7a5232", accent: "#9b6b43" } },
  board: { archetype: "plank", palette: WOOD },
  kit: { archetype: "kitBox", palette: { main: "#a98658", dark: "#6d5639", accent: "#3e6f9a" } },
  pallet: { archetype: "pallet", palette: { main: "#a57d50", dark: "#7c5b39", accent: "#7c5b39" } },
  roller: { archetype: "roller", params: { l: 0.9 }, palette: { main: "#9aa3a6", dark: "#4b5457", accent: "#4b5457" } },
};

/** Tanımsız ürün kimliği için deterministik renkli koli (çökme yerine yer tutucu). */
export function prefabFor(id: string): Prefab {
  const p = PREFABS[id];
  if (p) return p;
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const hue = h % 360;
  return {
    archetype: "crate",
    palette: { main: "#b48a5a", dark: "#7c5b39", accent: `hsl(${hue}, 45%, 45%)` },
  };
}

const q = new Quaternion(),
  e = new Euler(),
  v = new Vector3(),
  s = new Vector3();

export function partsToGeometry(assets: AssetManager, specs: PartSpec[]): BufferGeometry {
  const parts: Part[] = specs.map((p) => {
    e.set(...(p.rot ?? [0, 0, 0]));
    q.setFromEuler(e);
    return {
      geometry: p.shape === "box" ? assets.box : assets.cylinder(10),
      matrix: new Matrix4().compose(v.set(...p.at), q, s.set(...p.size)),
      color: p.color,
    };
  });
  return toAtlas(mergeParts(parts), "wood");
}

/** Önbellekli prefab geometrisi: aynı ürünün bütün kopyaları bu tek geometriyi paylaşır. */
export function prefabGeometry(assets: AssetManager, id: string) {
  return assets.geometry("prefab:" + id, () => {
    const p = prefabFor(id);
    return partsToGeometry(assets, ARCHETYPES[p.archetype](p.params ?? {}, p.palette));
  });
}

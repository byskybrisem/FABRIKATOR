// Sanayi bölgesi: atölye merkezde, sektör parselleri çevresinde (20 m aralık), yollar,
// kaldırımlar, sokak lambaları, ağaçlar ve lojistik sahası. Parsel durumu gerçek kayıttan.
import { Group, Matrix4, Mesh, Quaternion, Vector3, InstancedMesh, type Object3D } from "three";
import { mergeParts, type AssetManager, type Part } from "../assets.ts";
import { instantiate, loadPack, packLoaded } from "../models/library.ts";
import { classMaterial, type MaterialQuality } from "../models/materials.ts";
import { primGeometry } from "../models/format.ts";
import { PlantSite, type SiteContext } from "./plant.ts";
import type { FactorySnapshot } from "../../game/factoryState.ts";
import { sectorIds, type Sector } from "../../industry.ts";

export const PITCH = 20;
/** Parsel merkezleri (oyun metresi, x/z). Açılış sırasına göre kameraya yakın parseller önce. */
export const PLOTS: Record<Sector | "workshop" | "depot", [number, number]> = {
  workshop: [0, 0],
  textile: [PITCH, 0],
  plastics: [0, PITCH],
  food: [PITCH, PITCH],
  metal: [-PITCH, 0],
  building: [0, -PITCH],
  electronics: [-PITCH, PITCH],
  automotive: [PITCH, -PITCH],
  depot: [-PITCH, -PITCH],
  // Moda sonradan eklendi: doğuya açılan dördüncü sütun (x = 40), x = 50'de yeni bir yol.
  fashion: [2 * PITCH, 0],
};
/** Kuzey-güney (sabit x) yollar; doğuda Moda sütunu için bir yol fazla. */
export const ROADS_X = [-30, -10, 10, 30, 50];
/** Doğu-batı (sabit z) yollar. */
export const ROADS = [-30, -10, 10, 30];
export const EXTENT = 40;
/** Bölgenin doğuya taşan payı (Moda sütunu). */
export const EAST = 20;

const C = {
  asphalt: "#3b3e40",
  asphaltWorn: "#45484a",
  line: "#e8e6dc",
  yellow: "#e3b02f",
  curb: "#a9a9a2",
  walk: "#8e8f88",
  grass: "#4f6a3d",
  soil: "#5d5040",
};

/** Yol ağı + kaldırım + çim: tek birleşik geometri (tek çizim çağrısı, köşe rengi). */
export function roadGeometry(assets: AssetManager) {
  return assets.geometry("district:roads", () => {
    const parts: Part[] = [];
    const q = new Quaternion();
    const add = (sx: number, sy: number, sz: number, x: number, y: number, z: number, color: string) =>
      parts.push({ geometry: assets.box, matrix: new Matrix4().compose(new Vector3(x, y, z), q, new Vector3(sx, sy, sz)), color });
    const L = EXTENT * 2 + 20;
    const LX = L + EAST;
    const cx = EAST / 2;
    add(LX, 0.2, L, cx, -0.32, 0, C.grass);
    for (const r of ROADS_X) {
      add(4, 0.06, L, r, -0.2, 0, C.asphalt);
      for (const side of [-1, 1]) {
        add(0.9, 0.16, L, r + side * 2.45, -0.17, 0, C.walk);
        add(0.12, 0.2, L, r + side * 2.0, -0.15, 0, C.curb);
      }
      for (let k = -L / 2 + 1; k < L / 2; k += 3) {
        if (ROADS.some((o) => Math.abs(k - o) < 2.6)) continue;
        add(0.12, 0.01, 1.5, r, -0.165, k, C.line);
      }
      for (const o of ROADS)
        for (let i = -3; i <= 3; i++) add(0.35, 0.01, 1.0, r + i * 0.55, -0.164, o + 2.6, C.line);
    }
    for (const r of ROADS) {
      add(LX, 0.062, 4, cx, -0.199, r, C.asphalt);
      for (const side of [-1, 1]) {
        add(LX, 0.162, 0.9, cx, -0.169, r + side * 2.45, C.walk);
        add(LX, 0.202, 0.12, cx, -0.149, r + side * 2.0, C.curb);
      }
      for (let k = -L / 2 + 1; k < L / 2 + EAST; k += 3) {
        if (ROADS_X.some((o) => Math.abs(k - o) < 2.6)) continue;
        add(1.5, 0.01, 0.12, k, -0.165, r, C.line);
      }
      for (const o of ROADS_X)
        for (let i = -3; i <= 3; i++) add(1.0, 0.01, 0.35, o + 2.6, -0.164, r + i * 0.55, C.line);
    }
    return mergeParts(parts);
  });
}

export type DistrictOptions = {
  assets: AssetManager;
  quality: MaterialQuality;
  shadows: boolean;
  /** LOW: LOD1 gövdeler, az dekor. */
  lod1: boolean;
  details: boolean;
};

export class District {
  readonly group = new Group();
  readonly sites: PlantSite[] = [];
  private o: DistrictOptions;
  private ctx: SiteContext;
  private props: Group | null = null;
  private depot: Object3D | null = null;
  private lamps: Object3D[] = [];
  night = 0;

  constructor(o: DistrictOptions, ctx: SiteContext) {
    this.o = o;
    this.ctx = ctx;
    const roads = new Mesh(roadGeometry(o.assets), classMaterial(o.assets, "matte", o.quality));
    roads.receiveShadow = o.shadows;
    roads.matrixAutoUpdate = false;
    roads.name = "roads";
    this.group.add(roads);
    for (const id of sectorIds) {
      const [x, z] = PLOTS[id];
      const site = new PlantSite(ctx, id, x, z);
      this.sites.push(site);
      this.group.add(site.group, site.goods);
    }
    loadPack("district")
      .then(() => {
        this.decorate();
        for (const s of this.sites) if (s.plot !== "owned") s.setPlot(s.plot, (n) => this.plotModel(n));
        ctx.request();
      })
      .catch(() => {});
  }

  get proxies() {
    return this.sites.map((s) => s.proxy);
  }

  site(id: string) {
    return this.sites.find((s) => s.id === id) ?? null;
  }

  /** Bölge paketinden parsel modeli (kilitli/hazır). Paket yoksa null (sade zemin). */
  plotModel(name: string): Object3D | null {
    const pack = packLoaded("district");
    if (!pack || !pack.header.nodes.some((n) => n.n === name && n.p < 0)) return null;
    return instantiate(this.o.assets, "district", pack, name, {
      quality: this.o.quality,
      shadows: this.o.shadows,
      lod1: true,
      merge: true,
    }).root;
  }

  /** Sokak lambaları, ağaçlar, babalar: paylaşılan geometri, InstancedMesh (az çizim çağrısı). */
  private decorate() {
    const pack = packLoaded("district");
    if (!pack || this.props) return;
    this.props = new Group();
    const lamps: [number, number, number][] = [];
    const trees: [number, number, number][] = [];
    for (const a of ROADS_X)
      for (const b of ROADS) {
        lamps.push([a + 2.5, b + 2.5, 0]);
        lamps.push([a - 2.5, b - 2.5, Math.PI]);
      }
    for (let k = -EXTENT; k <= EXTENT + EAST; k += 8)
      for (const edge of [-EXTENT + 2, EXTENT - 2]) trees.push([k + 1.3, edge, k * 7]);
    for (let k = -EXTENT; k <= EXTENT; k += 8)
      for (const edge of [-EXTENT + 2, EXTENT + EAST - 2]) trees.push([edge, k + 0.7, k * 3]);
    const H = pack.header;
    const instancedProp = (asset: string, at: [number, number, number][]) => {
      const root = H.nodes.findIndex((n) => n.n === asset && n.p < 0);
      if (root < 0) return;
      H.nodes.forEach((n, i) => {
        if (n.p !== root || n.m === undefined || n.lod1) return;
        H.meshes[n.m].forEach((prim, k) => {
          const geo = this.o.assets.geometry(`pk:district:${n.n}:${k}`, () => primGeometry(pack, prim));
          const mesh = new InstancedMesh(geo, classMaterial(this.o.assets, prim.mat, this.o.quality), at.length);
          const q = new Quaternion();
          const local = new Matrix4().compose(new Vector3(...n.t), new Quaternion(...n.r), new Vector3(...n.s));
          at.forEach(([x, z, yaw], j) => {
            q.setFromAxisAngle(new Vector3(0, 1, 0), yaw);
            mesh.setMatrixAt(j, new Matrix4().compose(new Vector3(x, 0, z), q, new Vector3(1, 1, 1)).multiply(local));
          });
          mesh.castShadow = this.o.shadows && prim.mat !== "light";
          mesh.receiveShadow = this.o.shadows;
          mesh.computeBoundingSphere();
          this.o.assets.track({ dispose: () => mesh.dispose() });
          if (n.n.endsWith(".glow")) this.lamps.push(mesh);
          this.props!.add(mesh);
        });
      });
    };
    instancedProp("streetlight", lamps);
    if (this.o.details) instancedProp("tree", trees);
    this.group.add(this.props);
    const [dx, dz] = PLOTS.depot;
    this.depot = this.plotModel("depot");
    if (this.depot) {
      this.depot.position.set(dx, 0, dz);
      this.group.add(this.depot);
    }
  }

  /** Kayıt: parsel durumları ve sanayi hatları. */
  apply(s: FactorySnapshot, now: number) {
    for (const site of this.sites) {
      const plot = s.plots.find((p) => p.id === site.id);
      site.setPlot(plot?.state ?? "locked", (n) => this.plotModel(n));
      site.setPlant(
        s.plants.find((p) => p.id === site.id),
        now,
        (s.lines ?? []).filter((l) => l.branch === site.id),
      );
    }
  }

  /** Genel bakış: parseller LOD1 gövdeye, ağaçlar kalır. */
  setFar(far: boolean) {
    for (const s of this.sites) s.setFar(far);
  }

  update(t: number, dt: number, now: number) {
    let active = false;
    for (const s of this.sites) if (s.update(t, dt, now)) active = true;
    return active;
  }

  dispose() {
    for (const s of this.sites) s.dispose();
  }
}

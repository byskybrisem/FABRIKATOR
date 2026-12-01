// Sahne parçaları: statik ortam (birleştirilmiş), makine, bant, işçiler ve kaynaklar.
// Her çizici yalnızca kendi nesnelerini değiştirir; durum FactoryScene'den gelir.
import {
  BoxGeometry,
  Color,
  DataTexture,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  Quaternion,
  RepeatWrapping,
  RGBAFormat,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
  type Material,
} from "three";
import {
  atlasTexture,
  floorTexture,
  mergeParts,
  SURFACES,
  toAtlas,
  type AssetManager,
  type AtlasTile,
  type Part,
  type SurfaceName,
} from "./assets.ts";
import { prefabGeometry } from "./prefabs.ts";
import type { MachineStatus, PlantView } from "../game/factoryState.ts";

export type Vec3 = [number, number, number];

/** Fabrika yerleşimi (metre). Kamera, ışık ve seçim aynı tabloyu kullanır. */
export const LAYOUT = {
  half: 7,
  wallH: 3.6,
  machine: { x: -2.2, z: -4.6 },
  belt: { x0: -0.9, x1: 4.3, z: -4.6, y: 0.78 },
  bench: { x: 5.4, z: -4.6 },
  stations: [
    [-2.2, -3.45],
    [0.6, -3.55],
    [2.4, -3.55],
    [5.4, -3.55],
  ] as [number, number][],
  raw: [
    [-5.4, -5.2],
    [-5.4, -3.2],
    [-5.4, -1.2],
  ] as [number, number][],
  kits: [-5.4, 0.9] as [number, number],
  racks: [
    { id: "chair", x: 6.1, z: -1.4 },
    { id: "table", x: 6.1, z: 1.2 },
    { id: "shelf", x: 6.1, z: 3.8 },
  ],
  breakArea: [-4.4, 4.6] as [number, number],
  plants: { x0: -2.4, z: 2.4, step: 1.7 },
};

/** Raf katlarının yüksekliği (ürün bu katların üstüne dizilir). */
export const RACK_LEVELS = [0.1, 1.05, 2.0];

// ---------- Statik ortam: tüm sabit parçalar iki çizim çağrısında ----------

class Batch {
  parts: Part[] = [];
  private q = new Quaternion();
  private assets: AssetManager;
  constructor(assets: AssetManager) {
    this.assets = assets;
  }
  box(size: Vec3, at: Vec3, color: string, rotY = 0) {
    this.q.setFromAxisAngle(new Vector3(0, 1, 0), rotY);
    this.parts.push({
      geometry: this.assets.box,
      matrix: new Matrix4().compose(new Vector3(...at), this.q, new Vector3(...size)),
      color,
    });
  }
  cyl(size: Vec3, at: Vec3, color: string, rotX = 0) {
    this.q.setFromAxisAngle(new Vector3(1, 0, 0), rotX);
    this.parts.push({
      geometry: this.assets.cylinder(10),
      matrix: new Matrix4().compose(new Vector3(...at), this.q, new Vector3(...size)),
      color,
    });
  }
  mesh(key: string, surface: SurfaceName, tile: AtlasTile, shadows: boolean) {
    const g = this.assets.geometry("batch:" + key, () => toAtlas(mergeParts(this.parts), tile));
    const m = new Mesh(g, this.assets.surface(surface, { map: atlasTexture(this.assets), vertexColors: true }));
    m.castShadow = shadows;
    m.receiveShadow = shadows;
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    return m;
  }
}
const C = (s: SurfaceName) => SURFACES[s].color;

export type Proxy = { kind: string; id: string; x: number; z: number };

/** Raycast için görünmez seçim kutusu (çizilmez). */
function proxy(assets: AssetManager, p: Proxy, size: Vec3, y = size[1] / 2) {
  const m = new Mesh(
    assets.box,
    assets.material("proxy", () => new MeshBasicMaterial({ visible: false })),
  );
  m.position.set(p.x, y, p.z);
  m.scale.set(...size);
  m.visible = false;
  m.userData.pick = p;
  m.updateMatrixWorld();
  return m;
}

export function buildEnvironment(assets: AssetManager, shadows: boolean, details: boolean) {
  const group = new Group();
  const { half, wallH } = LAYOUT;
  // Dış zemin ve fabrika döşemesi (tekrarlı beton dokusu).
  const yard = new Mesh(assets.box, assets.surface("rubber"));
  yard.scale.set(60, 0.1, 60);
  yard.position.set(0, -0.26, 0);
  const floor = new Mesh(
    assets.box,
    assets.material("floor", () => {
      const m = assets.surface("concrete").clone();
      (m as Material & { map: unknown }).map = floorTexture(assets, 7);
      return m;
    }),
  );
  floor.scale.set(half * 2, 0.4, half * 2);
  floor.position.set(0, -0.2, 0);
  floor.receiveShadow = shadows;
  group.add(yard, floor);

  const matte = new Batch(assets),
    metal = new Batch(assets);
  // Arka duvarlar (kesit görünüm: ön taraf açık).
  matte.box([half * 2, wallH, 0.3], [0, wallH / 2, -half - 0.15], C("wall"));
  matte.box([0.3, wallH, half * 2], [-half - 0.15, wallH / 2, 0], C("wall"));
  matte.box([half * 2, 0.6, 0.32], [0, 0.3, -half - 0.15], C("brick"));
  matte.box([0.32, 0.6, half * 2], [-half - 0.15, 0.3, 0], C("brick"));
  // Pencere şeritleri (camlar ayrı ışıklı materyal).
  for (let i = 0; i < 4; i++) {
    matte.box([2.4, 1.1, 0.34], [-5 + i * 3.4, 2.35, -half - 0.15], C("trim"));
    matte.box([0.34, 1.1, 2.4], [-half - 0.15, 2.35, -5 + i * 3.4], C("trim"));
  }
  // Kolonlar ve tavan kirişleri.
  for (const [x, z] of [[-half, -half], [half, -half], [-half, half], [0, -half], [-half, 0]] as const)
    metal.box([0.35, wallH + 0.3, 0.35], [x, (wallH + 0.3) / 2, z], C("steelDark"));
  metal.box([half * 2, 0.3, 0.25], [0, wallH + 0.15, -half], C("steelDark"));
  metal.box([0.25, 0.3, half * 2], [-half, wallH + 0.15, 0], C("steelDark"));
  // Zemin şeritleri: yürüme yolu ve çalışma alanı.
  for (const z of [-2.7, 0.2]) matte.box([10.5, 0.012, 0.1], [0.6, 0.006, z], C("safety"));
  matte.box([0.1, 0.012, 9.6], [-4.0, 0.006, -2.3], C("safety"));
  // Hammadde paletleri.
  const pallet = new Mesh(prefabGeometry(assets, "pallet"), woodMaterial(assets));
  for (const [x, z] of [...LAYOUT.raw, LAYOUT.kits]) {
    const p = pallet.clone();
    p.position.set(x, 0, z);
    p.castShadow = p.receiveShadow = shadows;
    group.add(p);
  }
  // Depo rafları (çelik dikme + ahşap raf).
  for (const r of LAYOUT.racks) {
    for (const dz of [-1.05, 1.05])
      for (const dx of [-0.45, 0.45]) metal.box([0.08, 2.9, 0.08], [r.x + dx, 1.45, r.z + dz], C("paint"));
    for (const y of RACK_LEVELS)
      matte.box([1.0, 0.06, 2.2], [r.x, y, r.z], C("woodDark"));
  }
  // Montaj tezgâhı ve mola alanı.
  const b = LAYOUT.bench;
  matte.box([1.3, 0.08, 1.0], [b.x, 0.9, b.z], C("wood"));
  metal.box([1.2, 0.86, 0.9], [b.x, 0.43, b.z], C("steelDark"));
  const [bx, bz] = LAYOUT.breakArea;
  matte.box([1.2, 0.06, 0.8], [bx, 0.72, bz], C("wood"));
  metal.box([0.06, 0.7, 0.06], [bx, 0.36, bz], C("steelDark"));
  matte.box([1.4, 0.4, 0.35], [bx, 0.2, bz + 0.8], C("paintGreen"));
  // Duvar lambaları ve ikaz levhaları.
  for (let i = 0; i < 3; i++) {
    metal.box([0.5, 0.12, 0.3], [-4.5 + i * 4.5, 3.05, -half + 0.15], C("trim"));
    metal.box([0.3, 0.12, 0.5], [-half + 0.15, 3.05, -4.5 + i * 4.5], C("trim"));
  }
  if (details) {
    // Yangın dolabı, elektrik panosu, kablo kanalı.
    matte.box([0.6, 0.8, 0.2], [2.5, 1.2, -half + 0.12], C("lightRed"));
    metal.box([0.9, 1.3, 0.3], [-half + 0.17, 1.2, 2.6], C("trim"));
    metal.box([12, 0.08, 0.12], [0, 2.9, -half + 0.1], C("steel"));
  }
  const glass = new Batch(assets);
  for (let i = 0; i < 4; i++) {
    glass.box([2.2, 0.9, 0.36], [-5 + i * 3.4, 2.35, -half - 0.15], "#ffffff");
    glass.box([0.36, 0.9, 2.2], [-half - 0.15, 2.35, -5 + i * 3.4], "#ffffff");
  }
  const lamps = new Batch(assets);
  for (let i = 0; i < 3; i++) {
    lamps.box([0.42, 0.04, 0.22], [-4.5 + i * 4.5, 2.98, -half + 0.15], "#ffffff");
    lamps.box([0.22, 0.04, 0.42], [-half + 0.15, 2.98, -4.5 + i * 4.5], "#ffffff");
  }
  group.add(
    matte.mesh("matte", "wall", "concrete", shadows),
    metal.mesh("metal", "steel", "steel", shadows),
    new Mesh(assets.geometry("batch:glass", () => mergeParts(glass.parts)), assets.surface("glass")),
    new Mesh(assets.geometry("batch:lamps", () => mergeParts(lamps.parts)), assets.surface("lamp")),
  );
  const proxies = [
    proxy(assets, { kind: "raw", id: "raw", x: -5.4, z: -2.6 }, [1.6, 1.4, 6.0]),
    proxy(assets, { kind: "storage", id: "storage", x: 6.1, z: 1.2 }, [1.2, 2.3, 7.6]),
    proxy(assets, { kind: "conveyor", id: "conveyor", x: 1.7, z: -4.6 }, [5.2, 1.0, 1.0]),
    proxy(assets, { kind: "bench", id: "bench", x: b.x, z: b.z }, [1.3, 1.0, 1.0]),
  ];
  return { group, proxies };
}

export function woodMaterial(assets: AssetManager) {
  return assets.surface("wood", { map: atlasTexture(assets), vertexColors: true });
}

// ---------- Makine ----------

const BEACON: Record<MachineStatus, SurfaceName> = {
  idle: "lightOff",
  running: "lightGreen",
  blocked: "lightAmber",
  broken: "lightRed",
};

/** Makine okunaklı olsun diye gerçek ölçünün biraz üstünde çizilir. */
const MACHINE_SCALE = 1.15;

export class MachineRenderer {
  readonly group = new Group();
  readonly proxy: Mesh;
  private blade: Mesh;
  private beacon: Mesh;
  private modules: Group[] = [];
  private head: Mesh;
  private status: MachineStatus = "idle";
  private spin = 0;
  private assets: AssetManager;
  constructor(assets: AssetManager, shadows: boolean, details: boolean) {
    this.assets = assets;
    const { x, z } = LAYOUT.machine;
    const body = new Batch(assets);
    // Panel ebatlama makinesi: gövde, tabla, motor, koruma, kumanda.
    body.box([2.6, 0.82, 1.3], [0, 0.41, 0], C("paint"));
    body.box([2.8, 0.08, 1.5], [0, 0.86, 0], C("steel"));
    body.box([0.7, 0.55, 0.9], [-1.05, 1.17, -0.15], C("steelDark"));
    body.box([0.9, 0.12, 1.25], [0.2, 1.42, 0], C("paint"));
    body.box([0.12, 0.6, 0.12], [0.2, 1.15, -0.55], C("steelDark"));
    body.box([0.45, 0.7, 0.3], [1.15, 1.25, 0.55], C("trim"));
    body.box([0.3, 0.04, 0.2], [1.15, 1.45, 0.71], C("safety"));
    body.box([2.62, 0.08, 0.06], [0, 0.6, 0.66], C("safety"));
    if (details)
      for (const dx of [-1.15, 1.15]) body.cyl([0.18, 0.06, 0.18], [dx, 0.03, 0.55], C("rubber"));
    const mesh = body.mesh("machine", "paint", "steel", shadows);
    this.group.add(mesh);
    this.blade = new Mesh(assets.cylinder(24), assets.surface("steel"));
    this.blade.scale.set(0.62, 0.025, 0.62);
    this.blade.rotation.x = Math.PI / 2;
    this.blade.position.set(0.2, 1.05, 0);
    this.blade.castShadow = shadows;
    this.head = new Mesh(assets.box, assets.surface("steelDark"));
    this.head.scale.set(0.3, 0.2, 0.3);
    this.head.position.set(0.2, 1.36, 0);
    // Durum işareti: direk + üç katlı ikaz lambası.
    const pole = new Mesh(assets.cylinder(8), assets.surface("steelDark"));
    pole.scale.set(0.05, 0.9, 0.05);
    pole.position.set(1.15, 2.05, 0.55);
    this.beacon = new Mesh(assets.cylinder(12), assets.surface("lightOff"));
    this.beacon.scale.set(0.16, 0.26, 0.16);
    this.beacon.position.set(1.15, 2.6, 0.55);
    this.group.add(this.blade, this.head, pole, this.beacon);
    // Seviye modülleri: 2 = matkap ünitesi, 3 = CNC kabini.
    for (let level = 2; level <= 3; level++) {
      const m = new Group();
      const unit = new Mesh(assets.box, assets.surface(level === 2 ? "paintGreen" : "trim"));
      unit.scale.set(0.8, level === 2 ? 1.1 : 1.6, 0.9);
      unit.position.set(-2.0 - (level - 2) * 0.95, unit.scale.y / 2, 0.1);
      unit.castShadow = shadows;
      const cap = new Mesh(assets.box, assets.surface(level === 2 ? "steel" : "glass"));
      cap.scale.set(0.5, 0.35, 0.05);
      cap.position.set(unit.position.x, unit.scale.y * 0.7, 0.57);
      m.add(unit, cap);
      m.visible = false;
      this.modules.push(m);
      this.group.add(m);
    }
    this.group.position.set(x, 0, z);
    this.group.scale.setScalar(MACHINE_SCALE);
    this.proxy = proxy(assets, { kind: "machine", id: "workshop", x, z }, [3.6, 2.6, 1.9]);
  }

  set(status: MachineStatus, level: number) {
    this.status = status;
    this.beacon.material = this.assets.surface(BEACON[status]);
    this.modules.forEach((m, i) => (m.visible = level >= i + 2));
    this.head.position.y = status === "running" ? 1.3 : 1.36;
  }

  /** Bıçak dönüşü yalnızca üretim sürerken; arızada lamba yanıp söner. */
  update(t: number, dt: number) {
    if (this.status === "running") {
      this.spin = (this.spin + dt * 0.03) % (Math.PI * 2);
      this.blade.rotation.y = this.spin;
      this.head.position.y = 1.3 + Math.sin(t * 0.012) * 0.015;
      return true;
    }
    if (this.status === "broken") {
      this.beacon.visible = Math.floor(t / 400) % 2 === 0;
      return true;
    }
    this.beacon.visible = true;
    return false;
  }
}

// ---------- Konveyör ----------

export class ConveyorRenderer {
  readonly group = new Group();
  private belt: Mesh;
  private texture: DataTexture;
  private running = false;
  constructor(assets: AssetManager, shadows: boolean, details: boolean) {
    const { x0, x1, z, y } = LAYOUT.belt;
    const len = x1 - x0,
      cx = (x0 + x1) / 2;
    const frame = new Batch(assets);
    frame.box([len, 0.12, 0.08], [cx, y - 0.06, z - 0.47], C("safety"));
    frame.box([len, 0.12, 0.08], [cx, y - 0.06, z + 0.47], C("safety"));
    for (let i = 0; i <= 4; i++)
      for (const dz of [-0.42, 0.42])
        frame.box([0.07, y - 0.1, 0.07], [x0 + 0.1 + (i * (len - 0.2)) / 4, (y - 0.1) / 2, z + dz], C("steelDark"));
    if (details)
      for (let i = 0; i < 12; i++)
        frame.cyl([0.1, 0.86, 0.1], [x0 + 0.2 + (i * (len - 0.4)) / 11, y - 0.07, z], C("steel"), Math.PI / 2);
    this.group.add(frame.mesh("conveyor", "steel", "steel", shadows));
    // Bant yüzeyi: kayan şerit dokusu (UV kaydırma, geometri değişmez).
    const size = 16,
      px = new Uint8Array(size * size * 4);
    for (let i = 0; i < size * size; i++) {
      const u = i % size;
      const g = u % 8 < 1 ? 70 : 38;
      px.set([g, g, g + 2, 255], i * 4);
    }
    this.texture = assets.texture("belt", () => {
      const t = new DataTexture(px, size, size, RGBAFormat);
      t.colorSpace = SRGBColorSpace;
      t.wrapS = t.wrapT = RepeatWrapping;
      t.repeat.set(len * 2, 1);
      t.needsUpdate = true;
      return t;
    });
    const mat = assets.material("belt", () => {
      const m = assets.surface("rubber").clone();
      (m as Material & { map: unknown }).map = this.texture;
      (m as Material & { color: Color }).color = new Color("#ffffff");
      return m;
    });
    this.belt = new Mesh(assets.box, mat);
    this.belt.scale.set(len, 0.04, 0.86);
    this.belt.position.set(cx, y - 0.02, z);
    this.belt.receiveShadow = shadows;
    this.group.add(this.belt);
  }
  set(running: boolean) {
    this.running = running;
  }
  update(_t: number, dt: number) {
    if (!this.running) return false;
    this.texture.offset.x = (this.texture.offset.x - dt * 0.0012) % 1;
    return true;
  }
}

// ---------- İşçiler ----------

type WorkerRig = { root: Group; armL: Object3D; armR: Object3D; torso: Mesh; proxy: Mesh };

export class WorkerRenderer {
  readonly group = new Group();
  private rigs: WorkerRig[] = [];
  private working = false;
  private ambient: boolean;
  private crew = 0;
  /** Uzak görünümde gizlenen küçük ayrıntılar (LOD). */
  readonly details: Object3D[] = [];
  constructor(assets: AssetManager, max: number, shadows: boolean, details: boolean, ambient: boolean) {
    this.ambient = ambient;
    const head = assets.geometry("head", () => new SphereGeometry(0.5, details ? 12 : 8, details ? 10 : 6));
    const helmet = assets.geometry("helmet", () => new SphereGeometry(0.5, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2));
    const limb = assets.geometry("limb", () => {
      const g = new BoxGeometry(1, 1, 1);
      g.translate(0, -0.5, 0); // omuzdan sarkar
      return g;
    });
    for (let i = 0; i < max; i++) {
      const root = new Group();
      const part = (g: Mesh["geometry"], s: SurfaceName, scale: Vec3, at: Vec3) => {
        const m = new Mesh(g, assets.surface(s));
        m.scale.set(...scale);
        m.position.set(...at);
        m.castShadow = shadows;
        return m;
      };
      const legs = [-0.09, 0.09].map((x) => part(assets.box, "overall", [0.13, 0.78, 0.16], [x, 0.39, 0]));
      const torso = part(assets.box, "overall", [0.42, 0.55, 0.24], [0, 1.05, 0]);
      const vest = part(assets.box, "safety", [0.44, 0.18, 0.26], [0, 1.12, 0]);
      const h = part(head, "skin", [0.24, 0.26, 0.24], [0, 1.47, 0]);
      const hat = part(helmet, "helmet", [0.29, 0.26, 0.29], [0, 1.52, 0]);
      const armL = part(limb, "overall", [0.11, 0.52, 0.12], [-0.27, 1.3, 0]);
      const armR = part(limb, "overall", [0.11, 0.52, 0.12], [0.27, 1.3, 0]);
      root.add(...legs, torso, vest, h, hat, armL, armR);
      if (!details) vest.visible = false;
      else this.details.push(vest, hat);
      root.visible = false;
      const px = proxy(assets, { kind: "worker", id: String(i), x: 0, z: 0 }, [0.6, 1.7, 0.6]);
      this.group.add(root);
      this.rigs.push({ root, armL, armR, torso, proxy: px });
    }
  }
  get proxies() {
    return this.rigs.map((r) => r.proxy);
  }
  /** Hattaki ekip istasyonlarda (makineye dönük), boştakiler mola alanında. */
  set(crew: number, staff: number, working: boolean) {
    this.working = working;
    this.crew = crew;
    const [bx, bz] = LAYOUT.breakArea;
    this.rigs.forEach((r, i) => {
      const onLine = i < crew;
      const visible = i < staff;
      r.root.visible = visible;
      r.proxy.userData.pick = visible ? { kind: "worker", id: String(i), x: 0, z: 0 } : null;
      let x: number, z: number, rot: number;
      if (onLine) {
        [x, z] = LAYOUT.stations[i % LAYOUT.stations.length];
        rot = Math.PI; // bandın tarafına bakar
      } else {
        const k = i - crew;
        x = bx - 0.6 + (k % 3) * 0.6;
        z = bz - 0.6 + Math.floor(k / 3) * 0.5;
        rot = Math.PI * 0.75;
      }
      r.root.position.set(x, 0, z);
      r.root.rotation.y = rot;
      r.armL.rotation.x = r.armR.rotation.x = onLine ? -0.5 : 0;
      r.proxy.position.set(x, 0.85, z);
      r.proxy.userData.pick && Object.assign(r.proxy.userData.pick, { x, z });
      r.proxy.updateMatrixWorld();
    });
  }
  update(t: number) {
    if (!this.working && !this.ambient) return false;
    this.rigs.forEach((r, i) => {
      if (!r.root.visible) return;
      if (this.working && i < this.crew) {
        const s = Math.sin(t * 0.008 + i * 1.7);
        r.armL.rotation.x = -0.6 + s * 0.35;
        r.armR.rotation.x = -0.6 - s * 0.35;
        r.torso.rotation.x = 0.06 + s * 0.03;
      } else if (this.ambient) r.torso.position.y = 1.05 + Math.sin(t * 0.002 + i) * 0.006;
    });
    return true;
  }
}

// ---------- Kaynaklar: hammadde, bant üstü ürün, depo ----------

const m4 = new Matrix4(),
  q4 = new Quaternion(),
  v4 = new Vector3(),
  one = new Vector3(1, 1, 1),
  yAxis = new Vector3(0, 1, 0);

function instanced(assets: AssetManager, id: string, count: number, shadows: boolean) {
  const m = new InstancedMesh(prefabGeometry(assets, id), woodMaterial(assets), count);
  m.instanceMatrix.setUsage(DynamicDrawUsage);
  m.count = 0;
  m.castShadow = shadows;
  m.receiveShadow = shadows;
  return m;
}
const scaled = new Vector3();
const place = (m: InstancedMesh, i: number, x: number, y: number, z: number, rot = 0, scale = 1) => {
  q4.setFromAxisAngle(yAxis, rot);
  m.setMatrixAt(i, m4.compose(v4.set(x, y, z), q4, scale === 1 ? one : scaled.setScalar(scale)));
};
const finish = (m: InstancedMesh, n: number) => {
  m.count = n;
  m.instanceMatrix.needsUpdate = true;
  m.computeBoundingSphere();
};

/** Görünür kopya sınırları: sayı büyüse de çizim maliyeti sabit kalır. */
export const CAPS = { planks: 36, kits: 12, beltItems: 6, rack: 12 } as const;
export const BOARDS_PER_PLANK = 4;
export const KITS_PER_BOX = 2;

export class ResourceRenderer {
  readonly group = new Group();
  private planks: InstancedMesh;
  private kits: InstancedMesh;
  private beltPlanks: InstancedMesh;
  private beltGoods = new Map<string, InstancedMesh>();
  private racks = new Map<string, InstancedMesh>();
  private product = "";
  private running = false;
  private units = 0;
  /** Bant üzerindeki ilerleme (0–1); gerçek üretim süresinden hesaplanır. */
  private ratio = 0;
  constructor(assets: AssetManager, products: readonly string[], shadows: boolean) {
    this.planks = instanced(assets, "board", CAPS.planks, shadows);
    this.kits = instanced(assets, "kit", CAPS.kits, shadows);
    this.beltPlanks = instanced(assets, "board", CAPS.beltItems, shadows);
    this.group.add(this.planks, this.kits, this.beltPlanks);
    for (const p of products) {
      const belt = instanced(assets, p, CAPS.beltItems, shadows);
      const rack = instanced(assets, p, CAPS.rack, shadows);
      this.beltGoods.set(p, belt);
      this.racks.set(p, rack);
      this.group.add(belt, rack);
    }
  }

  /** Sayılar oyun durumundan gelir; görünür kopya sınırlıdır. */
  set(boards: number, kits: number, goods: Record<string, number>) {
    const planks = Math.min(CAPS.planks, Math.ceil(boards / BOARDS_PER_PLANK));
    for (let i = 0; i < planks; i++) {
      const pallet = Math.floor(i / 12),
        k = i % 12;
      const [px, pz] = LAYOUT.raw[pallet];
      place(this.planks, i, px + ((k % 2) - 0.5) * 0.02, 0.14 + Math.floor(k / 2) * 0.065, pz - 0.36 + (k % 2) * 0.36 + (k % 3) * 0.08, Math.PI / 2);
    }
    finish(this.planks, planks);
    const boxes = Math.min(CAPS.kits, Math.ceil(kits / KITS_PER_BOX));
    for (let i = 0; i < boxes; i++) {
      const [kx, kz] = LAYOUT.kits;
      place(this.kits, i, kx - 0.33 + (i % 3) * 0.33, 0.13 + Math.floor(i / 6) * 0.18, kz - 0.25 + (Math.floor(i / 3) % 2) * 0.4);
    }
    finish(this.kits, boxes);
    for (const r of LAYOUT.racks) {
      const m = this.racks.get(r.id);
      if (!m) continue;
      const n = Math.min(CAPS.rack, goods[r.id] ?? 0);
      for (let i = 0; i < n; i++) {
        const level = Math.floor(i / 4),
          slot = i % 4;
        place(m, i, r.x, RACK_LEVELS[level] + 0.03, r.z - 0.78 + slot * 0.52, -Math.PI / 2, 0.85);
      }
      finish(m, n);
    }
  }

  setJob(product: string, units: number, running: boolean) {
    this.product = product;
    this.units = units;
    this.running = running;
    if (!running) this.layoutBelt(0);
  }

  setProgress(ratio: number) {
    this.ratio = ratio;
  }

  /** Bant: tahtalar makineden çıkar, tezgâha yaklaşınca ürüne dönüşür. */
  private layoutBelt(count: number) {
    const { x0, x1, z, y } = LAYOUT.belt;
    let planks = 0,
      goods = 0;
    const goodsMesh = this.beltGoods.get(this.product);
    for (let i = 0; i < count; i++) {
      const phase = (this.ratio * 3 * Math.max(1, this.units / 10) + i / count) % 1;
      const x = x0 + 0.3 + phase * (x1 - x0 - 0.3);
      if (phase < 0.72) place(this.beltPlanks, planks++, x, y, z, 0);
      else if (goodsMesh) place(goodsMesh, goods++, x, y, z, Math.PI / 4);
    }
    finish(this.beltPlanks, planks);
    for (const [id, m] of this.beltGoods) finish(m, id === this.product ? goods : 0);
  }

  update() {
    if (!this.running) return false;
    this.layoutBelt(Math.min(CAPS.beltItems, Math.max(2, Math.ceil(this.units / 5))));
    return true;
  }
}

// ---------- Sanayi hatları (isteğe bağlı kayıt alanı) ----------

export class PlantRenderer {
  readonly group = new Group();
  private units = new Map<string, { root: Group; beacon: Mesh; ring: Mesh; proxy: Mesh }>();
  private blinking = false;
  private assets: AssetManager;
  private shadows: boolean;
  constructor(assets: AssetManager, shadows: boolean) {
    this.assets = assets;
    this.shadows = shadows;
  }
  get proxies() {
    return [...this.units.values()].map((u) => u.proxy);
  }
  /** Arızalı hat: kırmızı ikaz ve duman konumu döndürür. */
  set(plants: PlantView[]): Vec3[] {
    const { x0, z, step } = LAYOUT.plants;
    const smoke: Vec3[] = [];
    plants.slice(0, 8).forEach((p, i) => {
      let u = this.units.get(p.id);
      const x = x0 + (i % 5) * step,
        zz = z + Math.floor(i / 5) * 2.2;
      if (!u) {
        const root = new Group();
        const body = new Mesh(this.assets.box, this.assets.surface("paintGreen"));
        body.scale.set(1.2, 1.1, 1.1);
        body.position.y = 0.55;
        body.castShadow = this.shadows;
        const top = new Mesh(this.assets.box, this.assets.surface("steel"));
        top.scale.set(1.25, 0.08, 1.15);
        top.position.y = 1.14;
        const beacon = new Mesh(this.assets.cylinder(10), this.assets.surface("lightOff"));
        beacon.scale.set(0.14, 0.22, 0.14);
        beacon.position.set(0.45, 1.3, 0.4);
        const ring = new Mesh(this.assets.cylinder(24), this.assets.surface("lightRed"));
        ring.scale.set(1.9, 0.02, 1.9);
        ring.position.y = 0.012;
        ring.visible = false;
        root.add(body, top, beacon, ring);
        u = { root, beacon, ring, proxy: proxy(this.assets, { kind: "plant", id: p.id, x, z: zz }, [1.3, 1.4, 1.3]) };
        this.units.set(p.id, u);
        this.group.add(root);
      }
      u.root.position.set(x, 0, zz);
      u.proxy.position.set(x, 0.7, zz);
      u.proxy.userData.pick = { kind: "plant", id: p.id, x, z: zz };
      u.proxy.updateMatrixWorld();
      u.beacon.material = this.assets.surface(p.broken ? "lightRed" : p.running ? "lightGreen" : "lightOff");
      u.ring.visible = p.broken;
      u.beacon.scale.set(p.broken ? 0.22 : 0.14, p.broken ? 0.34 : 0.22, p.broken ? 0.22 : 0.14);
      if (p.broken) smoke.push([x, 1.3, zz]);
    });
    this.blinking = smoke.length > 0;
    return smoke;
  }
  update(t: number) {
    if (!this.blinking) return false;
    for (const u of this.units.values())
      if (u.beacon.material === this.assets.surface("lightRed"))
        u.beacon.visible = Math.floor(t / 400) % 2 === 0;
    return true;
  }
}

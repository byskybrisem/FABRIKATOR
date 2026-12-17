// Sanayi parseli: sektör fabrikası (Blender paketi), parsel durumu (kilitli / açılmaya hazır /
// sahip olunan), makine animasyonu, bant ve raf ürünleri, vardiya ekibi ve efektler.
// Bütün görsel durum gerçek kayıttan (PlantView, PlotView) gelir; ekonomiye yazmaz.
import {
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  Vector3,
  type Object3D,
} from "three";
import type { AssetManager } from "../assets.ts";
import { prefabGeometry, SECTOR_GOODS } from "../prefabs.ts";
import { items } from "../../production/catalog.ts";
import { woodMaterial } from "../renderers.ts";
import type { ParticleEffects, EmitterKind } from "../particles.ts";
import { instantiate, loadPack, markerPose, mergeStatics, packLoaded, type ModelInstance } from "../models/library.ts";
import { MachineMotion, type MachinePhase } from "../models/motion.ts";
import type { MaterialQuality } from "../models/materials.ts";
import type { Agent, Crowd } from "./crowd.ts";
import { lineActive, lineProgress, plantProgress, type LineView, type PlantView, type PlotView } from "../../game/factoryState.ts";
import { sectors, type Sector } from "../../industry.ts";

/** Sektörün süreç efekti (yalnız çalışırken; düşük profilde kapalı). */
export const SECTOR_FX: Record<Sector, EmitterKind | null> = {
  textile: "lint",
  fashion: "lint",
  plastics: "steam",
  food: "flour",
  metal: "spark",
  building: "grit",
  electronics: null,
  automotive: "steam",
};

export type SiteContext = {
  assets: AssetManager;
  quality: MaterialQuality;
  shadows: boolean;
  lod1: boolean;
  crowd: Crowd;
  particles: ParticleEffects;
  request: () => void;
  /** Kamyon/forklift seferi (lojistik katmanı). */
  logistics?: (trip: { site: PlantSite; kind: "delivery" | "shipment" }) => void;
};

export type Pose = { x: number; y: number; z: number; yaw: number };

const m4 = new Matrix4(),
  q4 = new Quaternion(),
  v4 = new Vector3(),
  one = new Vector3(1, 1, 1),
  yAxis = new Vector3(0, 1, 0);

/** Görünür kopya sınırları (sayı büyüse de çizim maliyeti sabit). */
export const PLANT_CAPS = { belt: 6, rack: 15, raw: 2 } as const;

export class PlantSite {
  readonly id: Sector;
  readonly group = new Group();
  /** Dünya koordinatlı ürün kopyaları (bant, raf, hammadde). */
  readonly goods = new Group();
  readonly x: number;
  readonly z: number;
  readonly proxy: Mesh;
  plot: PlotView["state"] = "locked";
  view: PlantView | null = null;
  /** Bu koldaki üretim ağı hatları (salt okunur görünüm). */
  lines: LineView[] = [];
  models: Record<string, ModelInstance> = {};
  motion: MachineMotion | null = null;
  markers = new Map<string, Pose>();
  private ctx: SiteContext;
  private placeholder: Object3D | null = null;
  private loading = false;
  private belt: InstancedMesh | null = null;
  private rack: InstancedMesh | null = null;
  private raw: InstancedMesh | null = null;
  private crew: Agent[] = [];
  private repairUntil = 0;
  private shown = { product: "", material: "" };
  private lastQty = -1;
  private lastQueue = -1;
  private clock = 0;
  phase: MachinePhase = "idle";
  private near: Group | null = null;
  private farStatics: Group | null = null;
  private far = false;
  private staffed = false;

  constructor(ctx: SiteContext, id: Sector, x: number, z: number) {
    this.ctx = ctx;
    this.id = id;
    this.x = x;
    this.z = z;
    this.group.position.set(x, 0, z);
    this.group.name = "plot:" + id;
    this.proxy = new Mesh(ctx.assets.box, ctx.assets.material("proxy", () => new MeshBasicMaterial({ visible: false })));
    this.proxy.position.set(x + 1.2, 1.5, z - 1);
    this.proxy.scale.set(13, 3, 9);
    this.proxy.visible = false;
    this.proxy.userData.pick = { kind: "plant", id, x: x + 1.2, z: z - 1 };
    this.proxy.updateMatrixWorld();
  }

  get ready() {
    return !!this.models.line;
  }

  /** Parsel durumu: kilitli/hazır için bölge paketi, sahip olunanda sektör paketi (tembel). */
  setPlot(state: PlotView["state"], district: (name: string) => Object3D | null) {
    if (state === this.plot && (this.ready || this.placeholder)) return;
    this.plot = state;
    if (state !== "owned") {
      this.setPlaceholder(district(state === "available" ? "site" : "locked"));
      this.proxy.userData.pick = { kind: "plot", id: this.id, x: this.x, z: this.z };
      return;
    }
    this.proxy.userData.pick = { kind: "plant", id: this.id, x: this.x + 1.2, z: this.z - 1 };
    if (this.ready) return;
    const pack = packLoaded(this.id);
    if (pack) return this.build();
    this.setPlaceholder(district("site"));
    if (this.loading) return;
    this.loading = true;
    loadPack(this.id)
      .then(() => {
        this.loading = false;
        if (this.plot === "owned" && !this.ready) {
          this.build();
          this.ctx.request();
        }
      })
      .catch(() => (this.loading = false));
  }

  private setPlaceholder(o: Object3D | null) {
    if (this.placeholder) this.group.remove(this.placeholder);
    this.placeholder = o;
    if (o) this.group.add(o);
  }

  /** Sektör paketinden fabrika: hol + hat + teknoloji modülleri, işaretler, ürün kopyaları. */
  build() {
    const pack = packLoaded(this.id);
    if (!pack || this.ready) return;
    this.setPlaceholder(null);
    const { assets, quality, shadows, lod1 } = this.ctx;
    for (const part of ["hall", "line", "tech2", "tech3"]) {
      const name = `${this.id}.${part}`;
      if (!pack.header.nodes.some((n) => n.n === name && n.p < 0)) continue;
      const inst = instantiate(assets, this.id, pack, name, { quality, shadows, lod1, merge: true });
      this.models[part] = inst;
      if (part.startsWith("tech")) inst.root.visible = false;
      this.group.add(inst.root);
    }
    // Hol + hat statik gövdeleri parsel başına sınıf başına tek ağ (çizim çağrısı azaltma).
    const fixed = ["hall", "line"].map((k) => this.models[k]?.root).filter(Boolean) as Object3D[];
    this.near = mergeStatics(assets, fixed, { quality, shadows });
    this.group.add(this.near);
    this.group.updateMatrixWorld(true);
    for (const inst of Object.values(this.models))
      for (const [k, m] of inst.markers) this.markers.set(k, markerPose(m));
    this.motion = new MachineMotion(assets, Object.values(this.models));
    const goods = SECTOR_GOODS(this.id);
    const make = (id: string, n: number) => {
      const mesh = new InstancedMesh(prefabGeometry(assets, id), woodMaterial(assets), n);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.count = 0;
      mesh.castShadow = shadows;
      mesh.receiveShadow = shadows;
      mesh.frustumCulled = false;
      assets.track({ dispose: () => mesh.dispose() });
      this.goods.add(mesh);
      return mesh;
    };
    this.belt = make(goods.product, PLANT_CAPS.belt);
    this.rack = make(goods.product, PLANT_CAPS.rack);
    this.raw = make(goods.material, PLANT_CAPS.raw);
    this.shown = { product: goods.product, material: goods.material };
    if (this.view) this.setPlant(this.view, this.clock, this.lines);
  }

  /** O koldaki ağ hattının gösterilecek ürünü: şimdi çalışan hat, yoksa son ürünü olan hat. */
  private netLine(now: number): LineView | null {
    const live = this.lines.find((l) => lineActive(l, now) && l.item);
    return live ?? this.lines.find((l) => l.item) ?? null;
  }

  /** Bant ürünü ve girdi paleti: ağ hattının gerçek ürünü, yoksa eski sektör ürünü. Geometri önbellekten paylaşılır. */
  private syncGoods(now: number) {
    if (!this.belt || !this.rack || !this.raw) return;
    const goods = SECTOR_GOODS(this.id);
    const line = this.netLine(now);
    const product = line?.item || goods.product;
    const first = line ? items[line.item]?.recipe?.inputs[0]?.item : undefined;
    const material = first && items[first] ? first : goods.material;
    // Yalnız paylaşılan önbellek geometrisi atanır; eski geometri önbellekte kalır (dispose edilmez).
    if (product !== this.shown.product) {
      // Raf sektör stoğunu sayar; modeli eski ürün kalır. Bant çalışan hattın ürününü taşır.
      this.belt.geometry = prefabGeometry(this.ctx.assets, product);
      this.shown.product = product;
    }
    if (material !== this.shown.material) {
      this.raw.geometry = prefabGeometry(this.ctx.assets, material);
      this.shown.material = material;
    }
  }

  private netActive(now: number) {
    return this.lines.some((l) => lineActive(l, now));
  }

  /**
   * Uzak görünüm (genel bakış): statik gövdeler LOD1 sürümüne geçer (tembel kurulur).
   * LOW profil zaten LOD1 kullanır.
   */
  setFar(far: boolean) {
    if (!this.ready || this.ctx.lod1 || far === this.far) return;
    this.far = far;
    if (far && !this.farStatics) {
      const pack = packLoaded(this.id);
      if (!pack) return;
      const { assets, quality, shadows } = this.ctx;
      const roots = ["hall", "line"]
        .filter((k) => this.models[k])
        .map((k) => instantiate(assets, this.id, pack, `${this.id}.${k}`, { quality, shadows, lod1: true, merge: true }).root);
      this.farStatics = mergeStatics(assets, roots, { quality, shadows });
      this.group.add(this.farStatics);
    }
    if (this.near) this.near.visible = !far;
    if (this.farStatics) this.farStatics.visible = far;
  }

  /** Çizim gruplarına ürün kopyalarını ekler (dünya koordinatı). */
  get instanced() {
    return [this.belt, this.rack, this.raw].filter(Boolean) as InstancedMesh[];
  }

  marker(name: string): Pose | null {
    return this.markers.get(name) ?? null;
  }

  /** Kayıttaki sanayi hattı. `now`: gerçek saat (ms). */
  setPlant(v: PlantView | undefined, now: number, lines: LineView[] = []) {
    this.clock = now;
    const prev = this.view;
    this.view = v ?? null;
    this.lines = lines;
    if (!v || !this.ready) return;
    for (const [k, inst] of Object.entries(this.models))
      if (k.startsWith("tech")) inst.root.visible = v.technology >= Number(k.slice(4));
    // Gerçek geçişler: parti başladı (hammadde teslimi), parti bitti (raf), satış (sevkiyat).
    if (prev && this.lastQueue === 0 && v.queue > 0) this.ctx.logistics?.({ site: this, kind: "delivery" });
    if (prev && this.lastQty >= 0 && v.qty > this.lastQty) this.burst("spark");
    if (prev && this.lastQty > 0 && v.qty < this.lastQty && v.queue === prev.queue)
      this.ctx.logistics?.({ site: this, kind: "shipment" });
    this.lastQty = v.qty;
    this.lastQueue = v.queue;
    this.refresh(now);
  }

  /** Bakım tamamlandı (MACHINE_REPAIRED olayı): kısa bakım animasyonu, kıvılcım. */
  repaired(now: number) {
    this.repairUntil = now + 5000;
    this.burst("spark");
    this.refresh(now);
  }

  private burst(kind: EmitterKind) {
    const fx = this.marker("fx");
    if (fx) this.ctx.particles.burst(kind, [fx.x, fx.y + 0.4, fx.z], 18);
  }

  private phaseAt(now: number): MachinePhase {
    const v = this.view;
    if (!v) return "idle";
    if (v.broken) return "broken";
    if (v.queue > 0 && now >= v.readyAt) return "done";
    if (v.queue > 0 || this.netActive(now)) return v.worn ? "worn" : "running";
    return v.worn ? "blocked" : "idle";
  }

  private refresh(now: number) {
    const v = this.view;
    if (!v || !this.motion) return;
    this.phase = this.phaseAt(now);
    this.syncGoods(now);
    this.motion.set({ phase: this.phase, speed: v.technology });
    const p = this.ctx.particles;
    const fx = this.marker("fx"),
      smoke = this.marker("smoke");
    const kind = SECTOR_FX[this.id];
    p.emitter("fx:" + this.id, (this.phase === "running" || this.phase === "worn") && kind ? kind : null, fx ? [fx.x, fx.y, fx.z] : undefined);
    p.emitter("smoke:" + this.id, this.phase === "broken" ? "smoke" : null, smoke ? [smoke.x, smoke.y, smoke.z] : undefined);
    this.staff(now);
    this.layoutStock();
    this.layoutRaw();
  }

  /** Vardiya ekibi: çalışırken sektörün ekip sayısı makinede; boşta bir sorumlu; arızada bakımcı. */
  private staff(now: number) {
    const crowd = this.ctx.crowd;
    const want: { role: "operator" | "maintenance" | "supervisor" | "clean"; at: Pose; clip: "operate" | "panel" | "inspect" | "repair" | "lift" | "idle" }[] = [];
    const role = this.id === "electronics" ? "clean" : "operator";
    const ph = this.phase;
    if (ph === "running" || ph === "worn") {
      const n = Math.min(4, sectors[this.id].crew + 1);
      for (let i = 0; i < n; i++) {
        const m = this.marker("crew" + i);
        if (m) want.push({ role, at: m, clip: i === n - 1 && n > 1 ? "panel" : "operate" });
      }
    } else if (ph === "done") {
      const m = this.marker("belt1") ?? this.marker("crew0");
      if (m) want.push({ role, at: { ...m, yaw: m.yaw }, clip: "lift" });
    } else {
      const m = this.marker("office") ?? this.marker("crew0");
      if (m) want.push({ role: "supervisor", at: m, clip: "idle" });
    }
    const svc = this.marker("service");
    if (svc && (ph === "broken" || now < this.repairUntil))
      want.push({ role: "maintenance", at: svc, clip: now < this.repairUntil ? "repair" : "inspect" });
    const first = !this.staffed;
    const entry = this.marker("ramp") ?? { x: this.x + 4.6, y: 0, z: this.z + 4, yaw: 0 };
    // Fazla ekip rampaya yürür ve ayrılır; eksik ekip rampadan gelir.
    while (this.crew.length > want.length) {
      const a = this.crew.pop()!;
      crowd.walk(a, [{ x: entry.x, z: entry.z }], "idle", 0);
      a.leave = true;
    }
    want.forEach((w, i) => {
      let a = this.crew[i];
      if (!a) {
        // İlk kurulumda ekip yerinde başlar; sonraki vardiyalar rampadan yürüyerek gelir.
        const from = this.staffed ? entry : w.at;
        const added = crowd.add(w.role, from.x, from.z, w.at.yaw, w.clip);
        if (!added) return;
        a = added;
        this.crew[i] = a;
      }
      a.leave = false;
      a.role = w.role;
      const there = Math.hypot(a.x - w.at.x, a.z - w.at.z) < 0.05;
      if (there) {
        a.clip = w.clip;
        a.yaw = w.at.yaw;
      } else crowd.walk(a, [{ x: w.at.x, z: w.at.z }], w.clip, w.at.yaw);
    });
    if (first) this.staffed = true;
  }

  private place(mesh: InstancedMesh, i: number, x: number, y: number, z: number, yaw: number) {
    q4.setFromAxisAngle(yAxis, yaw);
    mesh.setMatrixAt(i, m4.compose(v4.set(x, y, z), q4, one));
  }

  private finish(mesh: InstancedMesh, n: number) {
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
  }

  /** Raf: depodaki mamul (2 adet = 1 görünür birim), seviye x yuva. */
  private layoutStock() {
    const v = this.view,
      m = this.marker("stock");
    if (!v || !m || !this.rack) return;
    const n = Math.min(PLANT_CAPS.rack, Math.ceil(v.qty / 2));
    const dx = Math.sin(m.yaw),
      dz = Math.cos(m.yaw);
    for (let i = 0; i < n; i++) {
      const level = Math.floor(i / 5),
        slot = i % 5;
      const s = (slot - 2) * 0.85;
      this.place(this.rack, i, m.x + dx * s, [0.18, 1.11, 2.05][level], m.z + dz * s, m.yaw + Math.PI / 2);
    }
    this.finish(this.rack, n);
  }

  /** Hammadde paleti: yalnız parti sürerken (girdi partiyle birlikte satın alınır). */
  private layoutRaw() {
    const v = this.view,
      m = this.marker("raw");
    if (!v || !m || !this.raw) return;
    const busy = v.queue > 0 || this.netActive(this.clock);
    const n = busy && !v.broken ? Math.min(PLANT_CAPS.raw, Math.max(1, v.queue) + 1) : 0;
    for (let i = 0; i < n; i++) this.place(this.raw, i, m.x + (i - 0.5) * 0.8, m.y, m.z + (i % 2) * 0.3, 0);
    this.finish(this.raw, n);
  }

  /** Bant: gerçek ilerleme (başlangıç-bitiş) ile ürünler akar; bitince uçta toplanır. */
  private layoutBelt(now: number) {
    const v = this.view,
      a = this.marker("belt0"),
      b = this.marker("belt1");
    if (!v || !a || !b || !this.belt) return;
    let n = 0;
    if (this.phase === "running" || this.phase === "worn") {
      const live = v.queue > 0 ? null : this.lines.find((l) => lineActive(l, now));
      const r = live ? lineProgress(live, now) : plantProgress(v, now);
      const count = Math.min(PLANT_CAPS.belt, 3 + (live ? live.queue : v.queue));
      for (let i = 0; i < count; i++) {
        const t = (r * 4.37 + i / count) % 1;
        this.place(this.belt, n++, a.x + (b.x - a.x) * t, a.y, a.z + (b.z - a.z) * t, Math.atan2(b.x - a.x, b.z - a.z));
      }
    } else if (this.phase === "done") {
      for (let i = 0; i < Math.min(PLANT_CAPS.belt, v.queue * 2); i++)
        this.place(this.belt, n++, b.x - (a.x - b.x === 0 ? 0 : Math.sign(b.x - a.x)) * i * 0.6, b.y, b.z - (b.z - a.z === 0 ? 0 : Math.sign(b.z - a.z)) * i * 0.6, Math.atan2(b.x - a.x, b.z - a.z));
    }
    this.finish(this.belt, n);
  }

  update(t: number, dt: number, now: number) {
    if (!this.ready || !this.view) return false;
    this.clock = now;
    const ph = this.phaseAt(now);
    if (ph !== this.phase) this.refresh(now);
    const moving = this.motion!.update(t, dt);
    this.layoutBelt(now);
    return moving || now < this.repairUntil;
  }

  dispose() {
    const p = this.ctx.particles;
    p.emitter("fx:" + this.id, null);
    p.emitter("smoke:" + this.id, null);
    for (const a of this.crew) this.ctx.crowd.remove(a);
    this.crew = [];
  }
}

// FactoryScene: yaşayan sanayi bölgesi. Merkezde mobilya atölyesi (ilk tesis), çevresinde
// yedi sektör parseli, yollar, işçiler ve lojistik. Gerçek oyun durumunu (FactorySnapshot)
// ve olayları okur; ekonomi hesaplamaz. Platformdan bağımsızdır (GL bağlamı SceneManager'da).
import { Raycaster, Scene, Color, Fog, Vector2, type Mesh, type Object3D } from "three";
import { AssetManager } from "./assets.ts";
import { AnimationController } from "./animation.ts";
import { CameraController } from "./camera.ts";
import { applyDaylight, createLighting, type LightRig } from "./lighting.ts";
import { luxuryStyle } from "./luxury.ts";
import { ParticleEffects } from "./particles.ts";
import { PROFILES, type QualityTier } from "./quality.ts";
import {
  buildEnvironment,
  ConveyorRenderer,
  LAYOUT,
  MachineRenderer,
  ResourceRenderer,
  WorkerRenderer,
} from "./renderers.ts";
import type { PickHit } from "./interaction.ts";
import { instantiate, loadPack, type ModelInstance } from "./models/library.ts";
import { MachineMotion, type MachinePhase } from "./models/motion.ts";
import type { Pack } from "./models/format.ts";
import { Group } from "three";
import { applyLuxuryMetal, type MaterialQuality } from "./models/materials.ts";
import { LuxuryDecor } from "./world/luxury.ts";
import { Crowd } from "./world/crowd.ts";
import { District, PLOTS } from "./world/district.ts";
import { Logistics, type TripSpec } from "./world/logistics.ts";
import { NetBelt } from "./world/netbelt.ts";
import { BASE_BOUNDS, EmpireWorld, empireBounds } from "./world/empire.ts";
import type { EmpireView } from "../empire/types.ts";
import type { PlantSite } from "./world/plant.ts";
import { SECTOR_GOODS } from "./prefabs.ts";
import { finishedGoods, progress, type FactorySnapshot } from "../game/factoryState.ts";
import type { GameEvent } from "../game/events.ts";

/** Bu yakınlığın altında küçük ayrıntılar gizlenir. */
export const LOD_ZOOM = 0.9;
/** Bu yakınlığın altında parsel gövdeleri LOD1 (genel bakış). */
export const FAR_ZOOM = 0.62;
/** Kalabalık kapasitesi (işçi) ve eşzamanlı lojistik seferi: profile göre. */
export const CROWD = { LOW: 16, MEDIUM: 32, HIGH: 48 } as const;
export const TRIPS = { LOW: 1, MEDIUM: 2, HIGH: 3 } as const;
const FLATBED = new Set(["metal", "building", "automotive"]);

export type FactorySceneOptions = {
  tier: QualityTier;
  products: readonly string[];
  maxStaff: number;
  /** Ekrandaki nokta yoğunluğu: parçacık boyu için. */
  pixelRatio?: number;
  /** Saat kaynağı (ms). Gerçek zaman; testlerde sabitlenebilir. */
  clock?: () => number;
  /** Yerel saat (0–24) gün/gece için; verilmezse cihaz saati. */
  hour?: () => number;
};

export class FactoryScene {
  readonly scene = new Scene();
  readonly assets: AssetManager;
  readonly camera: CameraController;
  readonly animation = new AnimationController();
  readonly tier: QualityTier;
  readonly crowd: Crowd;
  readonly district: District;
  readonly logistics: Logistics;
  /** Kurumsal katman (`snapshot.empire`); alan yoksa veya kapalıysa hiçbir şey çizilmez. */
  readonly empire: EmpireWorld;
  /** Çekirdek paketler (işçi, araç, bölge, sahip olunan sektörler) yüklenince çözülür. */
  readonly ready: Promise<void>;
  private lights: LightRig;
  private machine: MachineRenderer;
  private conveyor: ConveyorRenderer;
  private workers: WorkerRenderer;
  private resources: ResourceRenderer;
  private netBelt: NetBelt;
  private particles: ParticleEffects;
  private pickables: Object3D[] = [];
  private raycaster = new Raycaster();
  private snap: FactorySnapshot | null = null;
  private clock: () => number;
  private hour: () => number;
  private lastHour = -1;
  private near = true;
  private disposed = false;
  private env: { group: Object3D };
  private quality: MaterialQuality;
  /** Blender atölyesi (paket yüklenince prosedürel kabuk ve makinenin yerini alır). */
  private shop: { group: Group; motion: MachineMotion; levels: ModelInstance[] } | null = null;
  private wake = () => {};
  /** "Lüks Fabrika" görünümü açık mı (kayıttaki `owned`); yalnız kozmetik. */
  private luxuryOn = false;
  private decor: LuxuryDecor | null = null;
  night = 0;
  selected: PickHit | null = null;

  constructor(o: FactorySceneOptions) {
    const q = PROFILES[o.tier];
    this.tier = o.tier;
    this.clock = o.clock ?? Date.now;
    this.hour = o.hour ?? (() => {
      const d = new Date(this.clock());
      return d.getHours() + d.getMinutes() / 60;
    });
    this.assets = new AssetManager(o.tier === "LOW");
    const bg = new Color("#1b2124");
    this.scene.background = bg;
    this.scene.fog = new Fog(bg, 70, 150);
    this.scene.userData.environment = o.tier === "HIGH" ? 0.55 : 0.4;
    const quality: MaterialQuality = { cheap: o.tier === "LOW", detail: q.details };
    this.quality = quality;
    const env = buildEnvironment(this.assets, q.shadows, q.details);
    this.env = env;
    this.machine = new MachineRenderer(this.assets, q.shadows, q.details);
    this.conveyor = new ConveyorRenderer(this.assets, q.shadows, q.details);
    this.workers = new WorkerRenderer(this.assets, o.maxStaff, q.shadows, q.details, q.ambientMotion);
    this.resources = new ResourceRenderer(this.assets, o.products, q.shadows);
    this.netBelt = new NetBelt(this.assets, q.shadows);
    this.particles = new ParticleEffects(
      this.scene,
      this.assets,
      q.particles,
      Math.round(6 * Math.min(o.pixelRatio ?? 1, q.pixelRatio)),
    );
    // Düşük profilde sürekli süreç efektleri kapalı (arıza dumanı kalır).
    this.particles.continuous = o.tier !== "LOW";
    this.crowd = new Crowd(this.assets, CROWD[o.tier], quality, q.shadows);
    this.logistics = new Logistics(this.assets, quality, q.shadows, TRIPS[o.tier]);
    this.district = new District(
      { assets: this.assets, quality, shadows: q.shadows, lod1: o.tier === "LOW", details: q.details },
      {
        assets: this.assets,
        quality,
        shadows: q.shadows,
        lod1: o.tier === "LOW",
        crowd: this.crowd,
        particles: this.particles,
        request: () => this.wake(),
        logistics: ({ site, kind }) => this.siteTrip(site, kind),
      },
    );
    this.empire = new EmpireWorld(this.assets, o.tier);
    this.scene.add(
      this.district.group,
      env.group,
      this.machine.group,
      this.conveyor.group,
      this.workers.group,
      this.resources.group,
      this.netBelt.group,
      this.crowd.group,
      this.logistics.group,
      this.empire.group,
    );
    this.lights = createLighting(this.scene, q, { halfX: LAYOUT.half, halfZ: LAYOUT.half });
    this.pickables = [...env.proxies, this.machine.proxy, ...this.workers.proxies, ...this.district.proxies];
    this.camera = new CameraController({
      fitWidth: 17,
      bounds: { ...BASE_BOUNDS },
      target: { x: 0.2, z: -0.6 },
      minZoom: 0.3,
    });
    this.animation.add({ update: (t, dt) => this.machine.update(t, dt) });
    this.animation.add({ update: (t, dt) => this.conveyor.update(t, dt) });
    this.animation.add({ update: (t) => this.workers.update(t) });
    this.animation.add({ update: () => this.tickProgress() });
    this.animation.add({ update: () => this.netBelt.update(this.clock()) });
    this.animation.add({ update: (t, dt) => this.district.update(t, dt, this.clock()) });
    this.animation.add({ update: (t, dt) => this.crowd.update(t, dt) });
    this.animation.add({ update: (t, dt) => this.logistics.update(t, dt) });
    this.animation.add({ update: (t, dt) => this.empire.update(t, dt) });
    this.animation.add({ update: (t, dt) => this.particles.update(t, dt) });
    this.scene.traverse((obj) => {
      if ((obj as Mesh).isMesh) obj.frustumCulled = true;
    });
    this.daylight();
    const chars = loadPack("characters").then((pack) => {
      if (this.disposed) return;
      this.crowd.attach(pack);
      this.workers.useCrowd(this.crowd);
      this.wake();
    });
    const shop = loadPack("workshop").then((pack) => {
      if (this.disposed) return;
      this.useWorkshop(pack);
      this.wake();
    });
    this.ready = Promise.allSettled([chars, shop, loadPack("vehicles"), loadPack("district")]).then(() => this.whenSites());
  }

  /** Premium atölye modeli: aynı yerleşim (LAYOUT), Blender kabuğu, panel ebatlama ve seviye modülleri. */
  private useWorkshop(pack: Pack) {
    const q = PROFILES[this.tier];
    const opt = { quality: this.quality, shadows: q.shadows, lod1: this.tier === "LOW", merge: true };
    const has = (n: string) => pack.header.nodes.some((x) => x.n === n && x.p < 0);
    if (!has("workshop.hall") || !has("workshop.line")) return;
    const group = new Group();
    group.name = "workshop";
    const hall = instantiate(this.assets, "workshop", pack, "workshop.hall", opt);
    const line = instantiate(this.assets, "workshop", pack, "workshop.line", opt);
    const levels = ["workshop.lvl2", "workshop.lvl3"].filter(has).map((n) => instantiate(this.assets, "workshop", pack, n, opt));
    group.add(hall.root, line.root, ...levels.map((l) => l.root));
    this.scene.add(group);
    this.env.group.visible = false;
    this.machine.group.visible = false;
    this.conveyor.group.visible = false;
    const motion = new MachineMotion(this.assets, [line, ...levels]);
    this.shop = { group, motion, levels };
    this.animation.add({ update: (t, dt) => motion.update(t, dt) });
    if (this.snap) this.applyShop(this.snap);
  }

  private applyShop(s: FactorySnapshot) {
    if (!this.shop) return;
    const phase: MachinePhase = s.status === "running" ? "running" : s.status === "broken" ? "broken" : s.status === "blocked" ? "blocked" : "idle";
    this.shop.motion.set({ phase, speed: s.level });
    this.shop.levels.forEach((l, i) => (l.root.visible = s.level >= i + 2));
  }

  /** Çekirdek paketler + o anda sahip olunan sektör modelleri hazır olunca çözülür. */
  async loaded() {
    await this.ready;
    await this.whenSites();
  }

  /** Sahip olunan sektör paketleri de yüklenene kadar bekler (harness ve testler). */
  private async whenSites() {
    for (let i = 0; i < 50; i++) {
      const pending = this.district.sites.filter((s) => s.plot === "owned" && !s.ready);
      if (!pending.length) return;
      await Promise.allSettled(pending.map((s) => loadPack(s.id)));
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  /** Paket yüklenince yeni kare isteyen çağrı (SceneManager.requestRender). */
  set onWake(fn: () => void) {
    this.wake = fn;
  }

  /** Oyun durumunu sahneye uygular. Aynı revizyon ikinci kez gelirse yalnızca saat ilerler. */
  apply(s: FactorySnapshot) {
    this.setLuxury(s.luxury);
    // Atölye deposundan mamul çıktı (sipariş teslimi veya toptancı satışı): sevkiyat kamyonu.
    // Sanayi satışı atölye deposunu değiştirmez; parsel kendi stok düşüşünü izler.
    const goods = finishedGoods(s);
    if (this.snap && s.rev > this.snap.rev && goods < finishedGoods(this.snap)) {
      const out = (Object.keys(s.goods) as (keyof typeof s.goods)[]).find((k) => s.goods[k] < this.snap!.goods[k]);
      this.workshopTrip("shipment", out ?? "chair");
    }
    this.snap = s;
    const running = s.status === "running";
    this.machine.set(s.status, s.level);
    this.conveyor.set(running);
    this.workers.set(s.crew, s.staff, running);
    this.resources.set(s.boards, s.kits, s.goods);
    this.resources.setJob(s.product, s.units, running);
    this.netBelt.set(s.lines ?? [], running, this.clock());
    this.district.apply(s, this.clock());
    this.applyShop(s);
    this.applyEmpire((s as { empire?: EmpireView }).empire);
    const { x, z } = LAYOUT.machine;
    this.particles.emitter("saw", running ? "dust" : null, [x + 0.2, 1.1, z]);
    this.tickProgress();
  }

  /** Kurumsal görünümü uygular; harita sınırı (kamera) yeni alanlara göre genişler/daralır. */
  private applyEmpire(view: EmpireView | undefined) {
    if (!this.empire.set(view)) return;
    Object.assign(this.camera.bounds, empireBounds(view, BASE_BOUNDS));
    this.wake();
  }

  /** Lüks görünüm açık mı (sınama ve harness okur). */
  get luxury() {
    return this.luxuryOn;
  }

  /**
   * Lüks görünümü yerinde açar/kapatır; sahne yeniden kurulmaz. Açılışta süsler (zemin, altın
   * şerit, tabela, flama) kurulur ve pirinç metal ile altın ışık tonu uygulanır; kapanışta süsler
   * GPU kaynaklarıyla birlikte bırakılır, materyal ve ışık eski haline döner. Ekonomiye dokunmaz.
   */
  private setLuxury(on: boolean) {
    if (on === this.luxuryOn || this.disposed) return;
    this.luxuryOn = on;
    const style = luxuryStyle(on, this.tier);
    this.lights.luxury = style;
    applyLuxuryMetal(this.assets, this.quality, style);
    this.decor?.dispose();
    this.decor = null;
    if (style.decor) {
      this.decor = new LuxuryDecor(this.assets, style, PROFILES[this.tier].shadows);
      this.scene.add(this.decor.group);
    }
    // Işık tonu hemen yenilenir (aynı saat için de), sahne bir kare çizer.
    this.lastHour = -1;
    this.daylight();
    this.wake();
  }

  /** Olaylar yalnızca görsel geri bildirim üretir (kıvılcım, toz, kamyon seferi). */
  onEvent(e: GameEvent) {
    if (e.type === "PRODUCTION_COMPLETED") {
      const rack = LAYOUT.racks.find((r) => r.id === e.data.product) ?? LAYOUT.racks[0];
      this.particles.burst("spark", [rack.x, 1.2, rack.z], 20);
    } else if (e.type === "MATERIAL_PURCHASED") {
      const [x, z] = LAYOUT.raw[0];
      this.particles.burst("dust", [x, 0.8, z], 12);
      this.workshopTrip("delivery", e.data.material === "kit" ? "kit" : "board");
    } else if (e.type === "MACHINE_UPGRADED" && e.data.machine === "workshop") {
      const { x, z } = LAYOUT.machine;
      this.particles.burst("spark", [x, 1.6, z], 24);
    } else if (e.type === "MACHINE_REPAIRED") {
      this.district.site(String(e.data.machine))?.repaired(this.clock());
    }
    this.wake();
  }

  /** Atölye seferi: ön yoldan (kameraya bakan taraf) gelir; forklift açık cepheden girer. */
  private workshopTrip(kind: "delivery" | "shipment", cargo: string) {
    const lane = 10.9;
    const raw = LAYOUT.raw[2],
      rack = LAYOUT.racks[0];
    const spec: TripSpec =
      kind === "delivery"
        ? {
            id: "workshop:in",
            kind,
            lane: [{ x: -36, z: lane }, { x: -4.6, z: lane }, { x: 48, z: lane }],
            yard: { x: -2.6, z: 8.6 },
            route: [{ x: -4.6, z: 9.3 }, { x: -4.4, z: 5.4 }, { x: raw[0] + 1.1, z: raw[1] }],
            cargo,
            loads: 2,
            flatbed: true,
          }
        : {
            id: "workshop:out",
            kind,
            lane: [{ x: -36, z: lane }, { x: 6.4, z: lane }, { x: 48, z: lane }],
            yard: { x: 3.6, z: 8.6 },
            route: [{ x: 6.4, z: 9.3 }, { x: 7.3, z: 5.8 }, { x: rack.x + 1.1, z: rack.z }],
            cargo,
            loads: 1,
            flatbed: false,
          };
    this.logistics.request(spec);
  }

  private siteTrip(site: PlantSite, kind: "delivery" | "shipment") {
    const dock = site.marker("dock");
    const target = site.marker(kind === "delivery" ? "raw" : "stock");
    if (!dock || !target) return;
    const lane = site.z + 10.9;
    const goods = SECTOR_GOODS(site.id);
    this.logistics.request({
      id: "site:" + site.id,
      kind,
      lane: [{ x: -48, z: lane }, { x: dock.x, z: lane }, { x: 48, z: lane }],
      yard: { x: site.x + 1.6, z: site.z + 6.6 },
      route: [{ x: dock.x, z: lane - 1.6 }, { x: site.x + 1.4, z: site.z + 4.0 }, { x: target.x + 0.8, z: target.z + 0.6 }],
      cargo: kind === "delivery" ? goods.material : goods.product,
      loads: 2,
      flatbed: FLATBED.has(site.id),
    });
  }

  get snapshot() {
    return this.snap;
  }

  /** Atölye bandındaki ağ ürünü kopyaları (sınama okur). */
  get netBeltMesh() {
    return this.netBelt.mesh;
  }

  /** Gerçek saatle üretim ilerlemesi: kareler arasında yumuşak, kayıtla tutarlı. */
  private tickProgress() {
    if (!this.snap || this.snap.status !== "running") {
      this.resources.setProgress(0);
      return this.resources.update();
    }
    this.resources.setProgress(progress(this.snap, this.clock()));
    return this.resources.update();
  }

  get progress() {
    return this.snap ? progress(this.snap, this.clock()) : 0;
  }

  /** Ekran noktasındaki (NDC) seçilebilir nesne. */
  pick(ndcX: number, ndcY: number): PickHit | null {
    this.raycaster.setFromCamera(new Vector2(ndcX, ndcY), this.camera.camera);
    const hits = this.raycaster.intersectObjects(
      this.pickables.filter((p) => p.userData.pick),
      false,
    );
    return (hits[0]?.object.userData.pick as PickHit | undefined) ?? null;
  }

  select(hit: PickHit | null, now: number) {
    this.selected = hit;
    if (hit) {
      const zoom = hit.kind === "worker" ? 2.6 : hit.kind === "plant" || hit.kind === "plot" ? 1.05 : 2.1;
      this.camera.focus(hit.x, hit.z, zoom, 650, now);
    }
  }

  /** Gün/gece: yerel saate göre ışık, gökyüzü ve lambalar (dakikada bir güncellenir). */
  daylight(hour = this.hour()) {
    const h = Math.round(hour * 60) / 60;
    if (h === this.lastHour) return false;
    this.lastHour = h;
    const d = applyDaylight(this.lights, h);
    this.night = d.night;
    // Ortam yansıması (PMREM) gece kısılır; aksi hâlde gece gündüz gibi parlak görünür.
    const env = this.scene.userData.environment as number;
    this.scene.environmentIntensity = env * (1 - 0.75 * d.night);
    (this.scene.background as Color).copy(d.sky);
    this.scene.fog?.color.copy(d.sky);
    this.district.night = d.night;
    return true;
  }

  /** Uyuyan sahnenin ışığı için sonraki dakika başına kalan süre (ms): köprü bu sürede bir kare ister. */
  get lightRefreshIn() {
    return 60_000 - (this.clock() % 60_000);
  }

  /** Bir karede: kamera + animasyon. Hareket yoksa false (çizim durur). */
  update(now: number, dt: number) {
    const cam = this.camera.update(now, dt);
    // Basit LOD: uzaklaşınca küçük ayrıntılar çizilmez.
    const near = this.camera.zoom >= LOD_ZOOM;
    if (near !== this.near) {
      this.near = near;
      for (const d of this.workers.details) d.visible = near;
    }
    if (cam) {
      this.followShadow();
      // Uzak görünüm LOD'u: genel bakışta parsel gövdeleri LOD1.
      this.district.setFar(this.camera.zoom < FAR_ZOOM);
    }
    // Saat değiştiyse bu kare çizilir (uyuyan sahne de güncel ışığı gösterir).
    const light = this.daylight();
    const anim = this.animation.update(now);
    return cam || anim || light;
  }

  /** Gölge kamerası görünen bölgeyi izler (tek gölge haritası, sabit maliyet). */
  private followShadow() {
    const key = this.lights.key;
    const t = this.camera.target;
    key.target.position.set(t.x, 0, t.z);
    key.position.set(t.x - 6, 14, t.z + 9);
    key.target.updateMatrixWorld();
    if (!key.castShadow) return;
    const r = Math.min(30, 17 / this.camera.zoom / 1.2 + 3);
    const c = key.shadow.camera;
    if (Math.abs(c.right - r) > 0.5) {
      c.left = c.bottom = -r;
      c.right = c.top = r;
      c.updateProjectionMatrix();
    }
  }

  /** Tüm GPU kaynaklarını bırakır. Renderer'ın kendisi SceneManager'dadır. */
  dispose() {
    this.disposed = true;
    this.animation.clear();
    this.decor?.dispose();
    this.decor = null;
    this.empire.dispose();
    this.district.dispose();
    this.crowd.clear();
    this.lights.dispose();
    this.scene.clear();
    this.assets.dispose();
    this.pickables = [];
  }
}

export { PLOTS };

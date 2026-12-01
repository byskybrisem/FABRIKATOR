// FactoryScene: mobilya atölyesinin 3B sahnesi. Gerçek oyun durumunu (FactorySnapshot)
// okur; ekonomi hesaplamaz. Platformdan bağımsızdır (GL bağlamı SceneManager'da).
import { Raycaster, Scene, Color, Fog, Vector2, type Mesh, type Object3D } from "three";
import { AssetManager } from "./assets.ts";
import { AnimationController } from "./animation.ts";
import { CameraController } from "./camera.ts";
import { createLighting, type LightRig } from "./lighting.ts";
import { ParticleEffects } from "./particles.ts";
import { PROFILES, type QualityTier } from "./quality.ts";
import {
  buildEnvironment,
  ConveyorRenderer,
  LAYOUT,
  MachineRenderer,
  PlantRenderer,
  ResourceRenderer,
  WorkerRenderer,
} from "./renderers.ts";
import type { PickHit } from "./interaction.ts";
import { progress, type FactorySnapshot } from "../game/factoryState.ts";
import type { GameEvent } from "../game/events.ts";

/** Bu yakınlığın altında küçük ayrıntılar gizlenir. */
export const LOD_ZOOM = 0.9;

export type FactorySceneOptions = {
  tier: QualityTier;
  products: readonly string[];
  maxStaff: number;
  /** Ekrandaki nokta yoğunluğu: parçacık boyu için. */
  pixelRatio?: number;
  /** Saat kaynağı (ms). Gerçek zaman; testlerde sabitlenebilir. */
  clock?: () => number;
};

export class FactoryScene {
  readonly scene = new Scene();
  readonly assets: AssetManager;
  readonly camera: CameraController;
  readonly animation = new AnimationController();
  readonly tier: QualityTier;
  private lights: LightRig;
  private machine: MachineRenderer;
  private conveyor: ConveyorRenderer;
  private workers: WorkerRenderer;
  private resources: ResourceRenderer;
  private plants: PlantRenderer;
  private particles: ParticleEffects;
  private pickables: Object3D[] = [];
  private raycaster = new Raycaster();
  private snap: FactorySnapshot | null = null;
  private clock: () => number;
  private near = true;
  selected: PickHit | null = null;

  constructor(o: FactorySceneOptions) {
    const q = PROFILES[o.tier];
    this.tier = o.tier;
    this.clock = o.clock ?? Date.now;
    this.assets = new AssetManager(o.tier === "LOW");
    const bg = new Color("#1b2124");
    this.scene.background = bg;
    this.scene.fog = new Fog(bg, 70, 110);
    const env = buildEnvironment(this.assets, q.shadows, q.details);
    this.machine = new MachineRenderer(this.assets, q.shadows, q.details);
    this.conveyor = new ConveyorRenderer(this.assets, q.shadows, q.details);
    this.workers = new WorkerRenderer(this.assets, o.maxStaff, q.shadows, q.details, q.ambientMotion);
    this.resources = new ResourceRenderer(this.assets, o.products, q.shadows);
    this.plants = new PlantRenderer(this.assets, q.shadows);
    this.particles = new ParticleEffects(
      this.scene,
      this.assets,
      q.particles,
      Math.round(6 * Math.min(o.pixelRatio ?? 1, q.pixelRatio)),
    );
    this.scene.add(
      env.group,
      this.machine.group,
      this.conveyor.group,
      this.workers.group,
      this.resources.group,
      this.plants.group,
    );
    this.lights = createLighting(this.scene, q, { halfX: LAYOUT.half, halfZ: LAYOUT.half });
    this.pickables = [...env.proxies, this.machine.proxy, ...this.workers.proxies];
    this.camera = new CameraController({
      fitWidth: 17,
      bounds: { minX: -6, maxX: 6, minZ: -6, maxZ: 6 },
      target: { x: 0.2, z: -0.6 },
    });
    this.animation.add({ update: (t, dt) => this.machine.update(t, dt) });
    this.animation.add({ update: (t, dt) => this.conveyor.update(t, dt) });
    this.animation.add({ update: (t) => this.workers.update(t) });
    this.animation.add({ update: () => this.tickProgress() });
    this.animation.add({ update: (t) => this.plants.update(t) });
    this.animation.add({ update: (t, dt) => this.particles.update(t, dt) });
    this.scene.traverse((obj) => {
      if ((obj as Mesh).isMesh) obj.frustumCulled = true;
    });
  }

  /** Oyun durumunu sahneye uygular. Aynı revizyon ikinci kez gelirse yalnızca saat ilerler. */
  apply(s: FactorySnapshot) {
    this.snap = s;
    const running = s.status === "running";
    this.machine.set(s.status, s.level);
    this.conveyor.set(running);
    this.workers.set(s.crew, s.staff, running);
    this.resources.set(s.boards, s.kits, s.goods);
    this.resources.setJob(s.product, s.units, running);
    const smoke = this.plants.set(s.plants);
    this.pickables = [
      ...this.pickables.filter((p) => p.userData.pick?.kind !== "plant"),
      ...this.plants.proxies,
    ];
    const { x, z } = LAYOUT.machine;
    this.particles.emitter("saw", running ? "dust" : null, [x + 0.2, 1.1, z]);
    for (let i = 0; i < 8; i++) this.particles.emitter("fault" + i, smoke[i] ? "smoke" : null, smoke[i]);
    this.tickProgress();
  }

  /** Olaylar yalnızca görsel geri bildirim üretir. */
  onEvent(e: GameEvent) {
    if (e.type === "PRODUCTION_COMPLETED") {
      const rack = LAYOUT.racks.find((r) => r.id === e.data.product) ?? LAYOUT.racks[0];
      this.particles.burst("spark", [rack.x, 1.2, rack.z], 20);
    } else if (e.type === "MATERIAL_PURCHASED") {
      const [x, z] = LAYOUT.raw[0];
      this.particles.burst("dust", [x, 0.8, z], 12);
    } else if (e.type === "MACHINE_UPGRADED") {
      const { x, z } = LAYOUT.machine;
      this.particles.burst("spark", [x, 1.6, z], 24);
    }
  }

  get snapshot() {
    return this.snap;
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
    if (hit) this.camera.focus(hit.x, hit.z, hit.kind === "worker" ? 2.6 : 2.1, 650, now);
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
    const anim = this.animation.update(now);
    return cam || anim;
  }

  /** Tüm GPU kaynaklarını bırakır. Renderer'ın kendisi SceneManager'dadır. */
  dispose() {
    this.animation.clear();
    this.lights.dispose();
    this.scene.clear();
    this.assets.dispose();
    this.pickables = [];
  }
}

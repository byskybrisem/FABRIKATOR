// SceneManager: WebGL çizicisi, isteğe bağlı çizim döngüsü, duraklatma/devam ve temizlik.
// Sahne boştayken (hareket yok) kare çizilmez ve döngü uyur; dokunuş, durum değişikliği
// veya animasyon yeniden uyandırır.
import {
  ACESFilmicToneMapping,
  PCFShadowMap,
  PMREMGenerator,
  type Texture,
  SRGBColorSpace,
  WebGLRenderer,
  type Camera,
  type Scene,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { FrameGovernor, PROFILES, type QualityTier } from "./quality.ts";

export type World = {
  scene: Scene;
  camera: { camera: Camera; resize(w: number, h: number): void };
  update(now: number, dt: number): boolean;
  dispose(): void;
};

export type GLHost = {
  /** WebGL2 bağlamı (expo-gl veya tarayıcı). */
  gl: WebGL2RenderingContext | WebGLRenderingContext;
  /** Tarayıcıda gerçek tuval; yerelde sahte nesne. */
  canvas: HTMLCanvasElement | ReturnType<typeof canvasShim>;
  /** Mantıksal boyut (nokta). */
  width: number;
  height: number;
  /** Çizim tamponu / mantıksal boyut. expo-gl'de tampon zaten cihaz pikselidir. */
  pixelRatio: number;
  /** Kare sonu (expo-gl: gl.endFrameEXP). */
  present?: () => void;
  raf?: (cb: (t: number) => void) => number;
  caf?: (id: number) => void;
  now?: () => number;
};

/** three.js'in tuvalden beklediği en küçük yüzey (expo-gl için). */
export function canvasShim(width: number, height: number) {
  return {
    width,
    height,
    clientWidth: width,
    clientHeight: height,
    style: {} as Record<string, string>,
    addEventListener: () => {},
    removeEventListener: () => {},
    getContext: () => null,
  };
}

export type RenderStats = {
  frames: number;
  fps: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  tier: QualityTier;
  sleeping: boolean;
};

export class SceneManager {
  readonly renderer: WebGLRenderer;
  readonly governor: FrameGovernor;
  private host: GLHost;
  private world: World | null = null;
  private running = false;
  private handle = 0;
  private looping = false;
  private dirty = true;
  private lastFrame = -1;
  private lastRender = -1;
  private frames = 0;
  private lastCalls = 0;
  private lastTris = 0;
  private disposed = false;
  leftover = { geometries: 0, textures: 0 };
  /** Otomatik kalite düşüşü olunca çağrılır (sahne yeniden kurulmalı). */
  onDowngrade: (tier: QualityTier) => void = () => {};

  constructor(host: GLHost, tier: QualityTier) {
    this.host = host;
    this.governor = new FrameGovernor(tier);
    const q = PROFILES[tier];
    this.renderer = new WebGLRenderer({
      canvas: host.canvas as HTMLCanvasElement,
      context: host.gl as WebGL2RenderingContext,
      antialias: q.antialias,
      powerPreference: "low-power",
      stencil: false,
    });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = q.shadows;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.info.autoReset = true;
    this.resize(host.width, host.height, host.pixelRatio);
  }

  get tier() {
    return this.governor.tier;
  }

  private env: { texture: Texture; dispose(): void } | null = null;

  /**
   * Metal yüzeyler için küçük ortam yansıması (PMREM, tek sefer). LOW profilde yok.
   * Dünya `scene.userData.environment` ile ister; doku temizlikte bırakılır.
   */
  private environment(world: World) {
    if (!world.scene.userData.environment || this.governor.tier === "LOW") return;
    if (!this.env) {
      const pm = new PMREMGenerator(this.renderer);
      const room = new RoomEnvironment();
      this.env = pm.fromScene(room, 0.04);
      room.traverse((o) => {
        const m = o as { geometry?: { dispose(): void }; material?: { dispose(): void } };
        m.geometry?.dispose();
        m.material?.dispose();
      });
      pm.dispose();
    }
    world.scene.environment = this.env.texture;
    world.scene.environmentIntensity = world.scene.userData.environment as number;
  }

  setWorld(world: World | null) {
    this.world = world;
    if (world) this.environment(world);
    // Tembel yüklenen model paketi gelince yeni kare.
    if (world && "onWake" in world) (world as { onWake: () => void }).onWake = () => this.requestRender();
    world?.camera.resize(this.host.width, this.host.height);
    this.requestRender();
  }

  resize(width: number, height: number, pixelRatio = this.host.pixelRatio) {
    this.host.width = width;
    this.host.height = height;
    this.host.pixelRatio = pixelRatio;
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height, false);
    this.world?.camera.resize(width, height);
    this.requestRender();
  }

  start() {
    if (this.disposed || this.running) return;
    this.running = true;
    this.lastFrame = -1;
    this.dirty = true;
    this.schedule();
  }

  /** Arka plan veya ekrandan çıkış: döngü tamamen durur, GPU boşta kalır. */
  stop() {
    this.running = false;
    if (this.looping) (this.host.caf ?? cancelAnimationFrame)(this.handle);
    this.looping = false;
  }

  get active() {
    return this.running;
  }

  requestRender() {
    this.dirty = true;
    if (this.running && !this.looping) this.schedule();
  }

  private schedule() {
    this.looping = true;
    const raf = this.host.raf ?? requestAnimationFrame;
    this.handle = raf(() => this.tick());
  }

  private now() {
    return this.host.now?.() ?? performance.now();
  }

  /** Tek kare: dünya güncellenir; gerekiyorsa ve fps sınırı izin veriyorsa çizilir. */
  tick() {
    this.looping = false;
    if (!this.running || this.disposed || !this.world) return;
    const now = this.now();
    const dt = this.lastFrame < 0 ? 16 : now - this.lastFrame;
    this.lastFrame = now;
    const moving = this.world.update(now, dt);
    if ((moving || this.dirty) && this.governor.due(this.lastRender, now)) {
      this.renderNow(now);
    }
    if (moving || this.dirty) this.schedule();
    else this.lastFrame = -1; // uyku: sonraki uyanışta büyük dt oluşmaz
  }

  renderNow(now = this.now()) {
    if (!this.world || this.disposed) return;
    const started = this.now();
    this.renderer.render(this.world.scene, this.world.camera.camera);
    this.host.present?.();
    this.frames++;
    this.lastCalls = this.renderer.info.render.calls;
    this.lastTris = this.renderer.info.render.triangles;
    this.lastRender = now;
    this.dirty = false;
    const down = this.governor.record(now, this.now() - started);
    if (down) this.onDowngrade(down);
  }

  stats(): RenderStats {
    return {
      frames: this.frames,
      fps: Math.round(this.governor.fps() * 10) / 10,
      drawCalls: this.lastCalls,
      triangles: this.lastTris,
      geometries: this.renderer.info.memory.geometries,
      textures: this.renderer.info.memory.textures,
      tier: this.governor.tier,
      sleeping: !this.looping,
    };
  }

  /** Dünya ve çizici kaynaklarını bırakır. İkinci çağrı etkisizdir. */
  dispose() {
    if (this.disposed) return;
    this.stop();
    this.world?.dispose();
    this.world = null;
    this.env?.dispose();
    this.env = null;
    /** Dünya bırakıldıktan sonra GPU'da kalan geometri/doku sayısı (sızıntı denetimi). */
    this.leftover = { ...this.renderer.info.memory };
    this.renderer.renderLists.dispose();
    this.renderer.dispose();
    this.disposed = true;
  }
}

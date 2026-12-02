// ParticleEffects: tek Points nesnesi, sabit boyutlu tampon. Talaş (çalışırken),
// duman (arızada) ve tamamlanma kıvılcımı aynı havuzu kullanır.
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Points,
  PointsMaterial,
  type Scene,
} from "three";
import type { AssetManager } from "./assets.ts";

type Emitter = {
  x: number;
  y: number;
  z: number;
  rate: number;
  color: Color;
  rise: number;
  spread: number;
  life: number;
};
export type EmitterKind = "dust" | "smoke" | "spark" | "steam" | "lint" | "flour" | "grit";

const KINDS: Record<EmitterKind, Omit<Emitter, "x" | "y" | "z">> = {
  dust: { rate: 0.03, color: new Color("#e6c48f"), rise: 0.0006, spread: 0.0016, life: 900 },
  smoke: { rate: 0.05, color: new Color("#3a3d3f"), rise: 0.0009, spread: 0.0007, life: 2600 },
  spark: { rate: 0, color: new Color("#ffe08a"), rise: 0.0025, spread: 0.002, life: 700 },
  steam: { rate: 0.03, color: new Color("#e9eef0"), rise: 0.0011, spread: 0.0005, life: 2200 },
  lint: { rate: 0.012, color: new Color("#f4f1ea"), rise: 0.0003, spread: 0.0009, life: 1800 },
  flour: { rate: 0.025, color: new Color("#f6f2e8"), rise: 0.0004, spread: 0.0012, life: 1400 },
  grit: { rate: 0.03, color: new Color("#b8b5ac"), rise: 0.0005, spread: 0.0014, life: 1200 },
};

export class ParticleEffects {
  readonly points: Points;
  private pos: Float32Array;
  private col: Float32Array;
  private vel: Float32Array;
  private age: Float32Array;
  private life: Float32Array;
  private next = 0;
  private emitters = new Map<string, Emitter>();
  private alive = 0;
  private carry = 0;
  readonly capacity: number;

  /** `size`: ortografik kamerada piksel cinsinden nokta boyu. */
  constructor(scene: Scene, assets: AssetManager, capacity: number, size = 5) {
    this.capacity = Math.max(1, capacity);
    const n = this.capacity;
    this.pos = new Float32Array(n * 3).fill(-999);
    this.col = new Float32Array(n * 3);
    this.vel = new Float32Array(n * 3);
    this.age = new Float32Array(n).fill(1e9);
    this.life = new Float32Array(n).fill(1);
    const g = assets.track(new BufferGeometry());
    g.setAttribute("position", new BufferAttribute(this.pos, 3));
    g.setAttribute("color", new BufferAttribute(this.col, 3));
    const m = assets.track(
      new PointsMaterial({
        size,
        sizeAttenuation: false,
        vertexColors: true,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
    );
    this.points = new Points(g, m);
    this.points.frustumCulled = false;
    this.points.renderOrder = 10;
    scene.add(this.points);
  }

  /** Yangın/arıza dışındaki sürekli efektler düşük profilde kapatılabilir. */
  continuous = true;

  emitter(id: string, kind: EmitterKind | null, at?: [number, number, number]) {
    if (kind && kind !== "smoke" && !this.continuous) kind = null;
    if (!kind || !at) {
      this.emitters.delete(id);
      return;
    }
    this.emitters.set(id, { ...KINDS[kind], x: at[0], y: at[1], z: at[2] });
  }

  burst(kind: EmitterKind, at: [number, number, number], count = 16) {
    const k = KINDS[kind];
    for (let i = 0; i < Math.min(count, this.capacity); i++)
      this.spawn({ ...k, x: at[0], y: at[1], z: at[2] }, 1.6);
  }

  get active() {
    return this.alive > 0 || this.emitters.size > 0;
  }

  private spawn(e: Emitter, boost = 1) {
    const i = this.next;
    this.next = (this.next + 1) % this.capacity;
    const r = () => Math.random() - 0.5;
    this.pos.set([e.x + r() * 0.2, e.y, e.z + r() * 0.2], i * 3);
    this.vel.set([r() * e.spread * boost, e.rise * (0.6 + Math.random() * 0.6) * boost, r() * e.spread * boost], i * 3);
    this.col.set([e.color.r, e.color.g, e.color.b], i * 3);
    this.age[i] = 0;
    this.life[i] = e.life * (0.7 + Math.random() * 0.6);
  }

  update(_t: number, dt: number) {
    for (const e of this.emitters.values()) {
      this.carry += e.rate * dt;
      while (this.carry >= 1) {
        this.carry -= 1;
        this.spawn(e);
      }
    }
    let alive = 0;
    for (let i = 0; i < this.capacity; i++) {
      if (this.age[i] >= this.life[i]) continue;
      this.age[i] += dt;
      if (this.age[i] >= this.life[i]) {
        this.pos[i * 3 + 1] = -999;
        continue;
      }
      alive++;
      for (let k = 0; k < 3; k++) this.pos[i * 3 + k] += this.vel[i * 3 + k] * dt;
      this.vel[i * 3 + 1] -= dt * 0.0000006;
    }
    this.alive = alive;
    (this.points.geometry.getAttribute("position") as BufferAttribute).needsUpdate = true;
    (this.points.geometry.getAttribute("color") as BufferAttribute).needsUpdate = true;
    return this.active;
  }
}

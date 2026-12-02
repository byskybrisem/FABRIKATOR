// Animasyon sözlüğü: model düğümünün son ekine göre hareket (scripts/blender/README.md).
// Hareket yalnızca gerçek oyun durumundan gelen `MotionState` ile sürer; boştaki makine durur.
// Eksenler glTF'e göredir: Blender X = X, Blender Z (yukarı) = Y, Blender Y = -Z.
import {
  DataTexture,
  MeshLambertMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
  RGBAFormat,
  SRGBColorSpace,
  type Material,
  type Mesh,
  type Object3D,
  type Texture,
} from "three";
import type { AssetManager } from "../assets.ts";
import { lampMaterial } from "./materials.ts";
import type { ModelInstance } from "./library.ts";

export type MachinePhase = "idle" | "running" | "done" | "worn" | "broken" | "blocked";
export type MotionState = {
  phase: MachinePhase;
  /** Teknoloji/seviye: çalışma hızını ölçekler (1–3). */
  speed: number;
};

type Track = {
  node: Object3D;
  kind: string;
  base: { px: number; py: number; pz: number; rx: number; ry: number; rz: number };
  seed: number;
};

const KINDS = [
  "warp", "cloth", "roll", "roller", "spin", "spinx", "spiny", "shaft1", "shaft2", "sley", "ram", "clamp", "slide",
  "slidey", "lift", "shake", "base", "shoulder", "elbow", "wrist", "door", "wheel", "mast", "forks",
] as const;
export type MotionKind = (typeof KINDS)[number];

export const suffixOf = (name: string) => name.slice(name.lastIndexOf(".") + 1);
export const isMotion = (name: string) => (KINDS as readonly string[]).includes(suffixOf(name));

/** Bir model örneğinin hareketli düğümleri ve andon lambaları. */
export class MachineMotion {
  readonly tracks: Track[] = [];
  private lamps: { node: Object3D; tone: "red" | "amber" | "green" | "glow"; meshes: Mesh[]; off: Material[] }[] = [];
  private state: MotionState = { phase: "idle", speed: 1 };
  /** Bant yüzeyleri: örneğe özel doku kayması (diğer bantlar etkilenmez). */
  private belts: Texture[] = [];
  private assets: AssetManager;
  private t = 0;
  /** Animasyon saati yalnız çalışırken ilerler: durunca parçalar olduğu yerde kalır. */
  private run = 0;
  constructor(assets: AssetManager, models: ModelInstance[]) {
    this.assets = assets;
    let seed = 0;
    for (const m of models)
      for (const [name, node] of m.nodes) {
        const s = suffixOf(name);
        if (s.startsWith("lamp_") || s === "glow") {
          const tone = (s === "glow" ? "glow" : s.slice(5)) as "red" | "amber" | "green" | "glow";
          const meshes: Mesh[] = [];
          node.traverse((o) => (o as Mesh).isMesh && meshes.push(o as Mesh));
          this.lamps.push({ node, tone, meshes, off: meshes.map((x) => x.material as Material) });
          continue;
        }
        if (s === "belt") {
          this.belt(node);
          continue;
        }
        if (!(KINDS as readonly string[]).includes(s)) continue;
        this.tracks.push({
          node,
          kind: s,
          base: {
            px: node.position.x, py: node.position.y, pz: node.position.z,
            rx: node.rotation.x, ry: node.rotation.y, rz: node.rotation.z,
          },
          seed: seed++,
        });
      }
    this.apply(0);
  }

  /** Kauçuk bant: çizgili doku, çalışırken UV kayar. */
  private belt(node: Object3D) {
    const base = this.assets.texture("belt-stripes", () => {
      const size = 16,
        px = new Uint8Array(size * size * 4);
      for (let i = 0; i < size * size; i++) {
        const g = i % size < 2 ? 120 : 200;
        px.set([g, g, g, 255], i * 4);
      }
      const t = new DataTexture(px, size, size, RGBAFormat);
      t.colorSpace = SRGBColorSpace;
      t.wrapS = t.wrapT = RepeatWrapping;
      t.needsUpdate = true;
      return t;
    });
    const tex = this.assets.track(base.clone());
    tex.repeat.set(6, 1);
    tex.needsUpdate = true;
    this.belts.push(tex);
    const mat = this.assets.track(
      this.assets.cheap
        ? new MeshLambertMaterial({ vertexColors: true, map: tex })
        : new MeshStandardMaterial({ vertexColors: true, map: tex, roughness: 0.85, metalness: 0 }),
    );
    node.traverse((o) => {
      if ((o as Mesh).isMesh) (o as Mesh).material = mat;
    });
  }

  get lampCount() {
    return this.lamps.length;
  }

  set(s: MotionState) {
    this.state = s;
    this.lights(this.t);
  }

  get phase() {
    return this.state.phase;
  }

  /** Andon: kırmızı = arıza, sarı = aşınma/bekleme/bitti, yeşil = çalışma. Yanıp sönme saatle. */
  private lights(t: number) {
    const p = this.state.phase;
    const blink = Math.floor(t / 420) % 2 === 0;
    for (const l of this.lamps) {
      const on =
        (l.tone === "red" && p === "broken" && blink) ||
        (l.tone === "amber" && (p === "worn" || p === "blocked" || (p === "done" && blink))) ||
        ((l.tone === "green" || l.tone === "glow") && (p === "running" || p === "worn"));
      const lit = l.tone === "glow" ? "orange" : l.tone;
      l.meshes.forEach((m, i) => (m.material = on ? lampMaterial(this.assets, lit) : l.off[i]));
    }
  }

  /** `dt` ms. Hareket varsa true (çizim sürer). */
  update(t: number, dt: number) {
    this.t = t;
    const p = this.state.phase;
    const running = p === "running" || p === "worn";
    if (running) {
      this.run += dt * (0.75 + 0.25 * this.state.speed);
      for (const b of this.belts) b.offset.x = (b.offset.x - dt * 0.0011 * (0.75 + 0.25 * this.state.speed)) % 1;
    }
    this.apply(running ? 1 : 0, p === "worn");
    this.lights(t);
    return running || p === "broken" || p === "done";
  }

  private apply(on: number, worn = false) {
    const T = this.run / 1000;
    for (const k of this.tracks) {
      // Duran makine son pozunda kalır (kapı hariç: boşta açılır).
      if (!on && k.kind !== "door" && this.run > 0) continue;
      const n = k.node,
        b = k.base;
      const ph = k.seed * 0.37;
      switch (k.kind as MotionKind) {
        case "warp":
        case "cloth":
        case "roll":
        case "roller":
          n.rotation.x = b.rx - T * (k.kind === "warp" ? 0.08 : 0.6);
          break;
        case "spin":
          n.rotation.y = b.ry + T * 9;
          break;
        case "spinx":
          n.rotation.x = b.rx + T * 9;
          break;
        case "spiny":
          n.rotation.z = b.rz - T * 12;
          break;
        case "shaft1":
        case "shaft2": {
          const s = Math.sin(T * 9.4 + (k.kind === "shaft2" ? Math.PI : 0));
          n.position.y = b.py + s * 0.06 * on;
          break;
        }
        case "sley":
          n.rotation.x = b.rx + Math.sin(T * 18.8) * 0.22 * on;
          break;
        case "ram": {
          const c = (T * 0.65 + ph) % 1;
          const d = c < 0.18 ? c / 0.18 : c < 0.3 ? 1 : 1 - (c - 0.3) / 0.7;
          n.position.y = b.py - 0.3 * d * d * on;
          break;
        }
        case "clamp": {
          const c = (T * 0.25 + ph) % 1;
          const open = c < 0.2 ? c / 0.2 : c < 0.6 ? 1 : c < 0.8 ? 1 - (c - 0.6) / 0.2 : 0;
          n.position.x = b.px - 0.35 * open * on;
          break;
        }
        case "slide":
          n.position.x = b.px + Math.sin(T * 1.6 + ph) * 0.6 * on;
          break;
        case "slidey":
          n.position.z = b.pz + Math.sin(T * 2.3 + ph) * 0.4 * on;
          break;
        case "lift":
          n.position.y = b.py + (0.5 - Math.cos(T * 1.8 + ph) * 0.5) * 0.5 * on;
          break;
        case "shake":
          n.position.x = b.px + Math.sin(T * 61) * 0.008 * on;
          n.position.y = b.py + Math.sin(T * 47) * 0.006 * on;
          break;
        case "base":
          n.rotation.y = b.ry + Math.sin(T * 0.9 + ph) * 1.1 * on;
          break;
        case "shoulder":
          n.rotation.x = b.rx + Math.sin(T * 1.8 + ph) * 0.35 * on;
          break;
        case "elbow":
          n.rotation.x = b.rx + Math.sin(T * 1.8 + ph + 1.1) * 0.5 * on;
          break;
        case "wrist":
          n.rotation.x = b.rx + Math.sin(T * 3.6 + ph) * 0.4 * on;
          break;
        case "door":
          // CNC kapısı: işlerken kapalı, boşta açık.
          n.position.x = b.px + (on ? 0 : 0.8);
          break;
        default:
          break;
      }
      if (worn && (k.kind === "ram" || k.kind === "spin" || k.kind === "sley"))
        n.position.x = b.px + Math.sin(T * 70) * 0.006;
    }
  }
}

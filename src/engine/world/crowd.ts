// İşçi kalabalığı: Blender'da modellenen eklemli işçinin her parçası tek bir InstancedMesh.
// Bütün işçiler (atölye + sanayi hatları + lojistik) ~17 çizim çağrısıdır; işçi sayısından
// bağımsızdır. Pozlar klip işlevlerinden ileri kinematikle hesaplanır (deri/kemik yok).
import {
  Color,
  DynamicDrawUsage,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
  type BufferGeometry,
} from "three";
import type { AssetManager } from "../assets.ts";
import type { Pack } from "../models/format.ts";
import { classMaterial, type MaterialQuality } from "../models/materials.ts";
import { primGeometry } from "../models/format.ts";

export type Clip = "idle" | "walk" | "operate" | "panel" | "carry" | "repair" | "lift" | "inspect";
export type Role = "operator" | "maintenance" | "logistics" | "supervisor" | "clean";

/** Görev renkleri: ceket, pantolon, kask. Kıyafet beyaz modellenir; kopya rengiyle boyanır. */
export const ROLE_COLORS: Record<Role, { jacket: string; pants: string; helmet: string; vest: boolean }> = {
  operator: { jacket: "#2f5d8a", pants: "#26415e", helmet: "#f2c230", vest: false },
  maintenance: { jacket: "#d9822b", pants: "#3c4448", helmet: "#f2f2ee", vest: false },
  logistics: { jacket: "#3c4448", pants: "#2c3236", helmet: "#f2c230", vest: true },
  supervisor: { jacket: "#e8eaea", pants: "#3a4a5c", helmet: "#f2f2ee", vest: false },
  clean: { jacket: "#e9eef2", pants: "#dfe6ea", helmet: "#3aa0ff", vest: false },
};
const BASE_SKIN = new Color("#c98e6b");
const SKIN = ["#c98e6b", "#a8714f", "#e0b08f", "#8a5a3c", "#d29c78"];

const SEGMENTS = [
  "pelvis", "torso", "vest", "head", "helmet",
  "upperarmL", "forearmL", "handL", "upperarmR", "forearmR", "handR",
  "thighL", "shinL", "bootL", "thighR", "shinR", "bootR",
] as const;
type Segment = (typeof SEGMENTS)[number];
const PARENT: Record<Segment, Segment | null> = {
  pelvis: null, torso: "pelvis", vest: "torso", head: "torso", helmet: "head",
  upperarmL: "torso", forearmL: "upperarmL", handL: "forearmL",
  upperarmR: "torso", forearmR: "upperarmR", handR: "forearmR",
  thighL: "pelvis", shinL: "thighL", bootL: "shinL",
  thighR: "pelvis", shinR: "thighR", bootR: "shinR",
};
const TINT: Partial<Record<Segment, "jacket" | "pants" | "helmet" | "skin">> = {
  pelvis: "pants", thighL: "pants", thighR: "pants", shinL: "pants", shinR: "pants",
  torso: "jacket", upperarmL: "jacket", upperarmR: "jacket", forearmL: "jacket", forearmR: "jacket",
  helmet: "helmet", head: "skin",
};

export type Agent = {
  x: number;
  z: number;
  yaw: number;
  clip: Clip;
  role: Role;
  visible: boolean;
  /** Klip içinde kişiye özgü faz (eşzamanlı robot görünümünü önler). */
  phase: number;
  /** Yürüyüş hedefleri (dünya); boşsa yerinde klip. */
  path: { x: number; z: number }[];
  /** Hedefe varınca oynatılacak klip ve bakış. */
  then?: { clip: Clip; yaw: number };
  speed: number;
  skin: number;
  /** Hedefe varınca sahneden çıkar (vardiya bitti). */
  leave?: boolean;
  /** İç: sayaç. */
  id: number;
};

type Pose = Partial<Record<Segment, [number, number, number]>> & { lift?: number };

/**
 * Klip pozu: eklem açıları (radyan). Karakter +z'ye bakar. Sağ-el kuralı, X ekseni:
 * uyluk/kol negatif = ileri, ön kol negatif = dirsek ileri bükülür, baldır pozitif = diz bükülür
 * (ayak geriye), gövde/baş pozitif = öne eğilme. Z: kolu yana açma (sol +, sağ -). Y: dönüş.
 * Açılar eklem başına ebeveyne göredir; bot, ayağı yere paralel tutmak için -(uyluk+baldır) alır.
 * `t` saniye.
 */
export function pose(clip: Clip, t: number): Pose {
  const s = Math.sin,
    c = Math.cos;
  /** Ayak tabanı yerle paralel kalsın: bot = -(uyluk + baldır) (+ ayak ucu eğimi). */
  const flat = (thigh: number, shin: number, toe = 0): [number, number, number] => [-(thigh + shin) + toe, 0, 0];
  switch (clip) {
    case "walk": {
      const w = t * 7.2;
      const sw = s(w);
      const thL = sw * 0.32, thR = -sw * 0.32;
      // Diz yalnız salınım fazında (bacak ileri geçerken) bükülür; basma fazında hafif esner.
      const shL = 0.06 + Math.max(0, -c(w)) * 0.75, shR = 0.06 + Math.max(0, c(w)) * 0.75;
      return {
        pelvis: [0, sw * 0.08, 0],
        thighL: [thL, 0, 0.02], thighR: [thR, 0, -0.02],
        shinL: [shL, 0, 0], shinR: [shR, 0, 0],
        bootL: flat(thL, shL), bootR: flat(thR, shR),
        // Karşıt kol sallanımı: sol kol, sol bacak gerideyken ileri.
        upperarmL: [-sw * 0.35, 0, 0.09], upperarmR: [sw * 0.35, 0, -0.09],
        forearmL: [-0.25 - Math.max(0, sw) * 0.3, 0, 0], forearmR: [-0.25 - Math.max(0, -sw) * 0.3, 0, 0],
        torso: [0.06, -sw * 0.15, 0], head: [-0.04, 0, 0], lift: -0.045 * Math.abs(sw),
      };
    }
    case "carry": {
      // Koli göğüs/bel önünde, dirsekler bükülü; hafif geri yaslanma.
      const w = t * 6.4;
      const sw = s(w);
      const thL = sw * 0.3, thR = -sw * 0.3;
      const shL = 0.06 + Math.max(0, -c(w)) * 0.75, shR = 0.06 + Math.max(0, c(w)) * 0.75;
      return {
        pelvis: [0, sw * 0.04, 0],
        thighL: [thL, 0, 0.02], thighR: [thR, 0, -0.02],
        shinL: [shL, 0, 0], shinR: [shR, 0, 0],
        bootL: flat(thL, shL), bootR: flat(thR, shR),
        upperarmL: [-0.4, 0, 0.12], upperarmR: [-0.4, 0, -0.12],
        forearmL: [-1.15, 0, 0], forearmR: [-1.15, 0, 0],
        torso: [-0.05, -sw * 0.05, 0], lift: -0.035 * Math.abs(sw),
      };
    }
    case "operate": {
      // Makine/bant başında (yüzey ~0,92 m): gövde hafif önde, eller bant yüksekliğinde,
      // bir el iter bir el çeker (besleme ritmi). Ayaklar yerde, bir diz hafif esnek.
      const w = t * 3.1;
      return {
        thighL: [-0.05, 0, 0.03], thighR: [0.05, 0, -0.03], shinL: [0.1, 0, 0], shinR: [0.06, 0, 0],
        bootL: flat(-0.05, 0.1), bootR: flat(0.05, 0.06),
        upperarmL: [-0.45 + s(w) * 0.16, 0, 0.1], upperarmR: [-0.45 - s(w) * 0.16, 0, -0.1],
        forearmL: [-1.0 + s(w + 1) * 0.22, 0, 0], forearmR: [-1.0 - s(w + 1) * 0.22, 0, 0],
        torso: [0.2 + s(w) * 0.03, s(w * 0.5) * 0.06, 0], head: [0.12, 0, 0], lift: -0.01,
      };
    }
    case "panel": {
      // Kumanda paneli: sağ el göğüs hizasında dokunmatik ekranda, ara sıra kafa çevirme.
      const tap = Math.max(0, s(t * 5.5)) ** 4;
      return {
        thighL: [-0.03, 0, 0.03], thighR: [0.03, 0, -0.03], shinL: [0.05, 0, 0], shinR: [0.05, 0, 0],
        bootL: flat(-0.03, 0.05), bootR: flat(0.03, 0.05),
        upperarmR: [-0.75, 0, -0.12], forearmR: [-1.0 - tap * 0.12, 0, 0],
        upperarmL: [-0.08, 0, 0.1], forearmL: [-0.4, 0, 0],
        head: [0.08, s(t * 0.7) * 0.3, 0], torso: [0.07, 0, 0],
      };
    }
    case "repair": {
      // Bakım: tek diz yerde (sol ayak yerde, dizi 90°; sağ diz yerde), gövde öne eğik, anahtar çevirme.
      const w = t * 4.2;
      return {
        thighL: [-1.5, 0, 0.1], shinL: [1.5, 0, 0], bootL: flat(-1.5, 1.5),
        thighR: [0.3, 0, -0.08], shinR: [1.3, 0, 0], bootR: [0.8, 0, 0],
        torso: [0.4, 0, 0], head: [0.15, 0, 0],
        upperarmR: [-0.95 + s(w) * 0.2, 0, -0.12], forearmR: [-0.95 + s(w) * 0.3, 0, 0],
        upperarmL: [-0.8, 0, 0.15], forearmL: [-0.8, 0, 0], lift: -0.4,
      };
    }
    case "lift": {
      // Depo: dizleri ve kalçayı bükerek eğilip koli kaldırma döngüsü (ayak yerde, sırt dik kalmaya yakın).
      const k = (s(t * 2.2) + 1) / 2;
      const th = -k * 1.0, sh = k * 1.7;
      return {
        torso: [0.2 + k * 0.45, 0, 0], head: [-k * 0.2, 0, 0],
        thighL: [th, 0, 0.04], thighR: [th, 0, -0.04], shinL: [sh, 0, 0], shinR: [sh, 0, 0],
        bootL: flat(th, sh), bootR: flat(th, sh),
        upperarmL: [-0.45 - k * 0.75, 0, 0.08], upperarmR: [-0.45 - k * 0.75, 0, -0.08],
        forearmL: [-1.0 + k * 0.9, 0, 0], forearmR: [-1.0 + k * 0.9, 0, 0], lift: -k * 0.29,
      };
    }
    case "inspect":
      return {
        thighL: [-0.03, 0, 0.03], thighR: [0.03, 0, -0.03], shinL: [0.05, 0, 0], shinR: [0.05, 0, 0],
        bootL: flat(-0.03, 0.05), bootR: flat(0.03, 0.05),
        upperarmL: [-0.25, 0, 0.08], forearmL: [-1.3, 0, 0], upperarmR: [-0.2, 0, -0.08], forearmR: [-1.2, 0, 0],
        head: [0.2 + s(t * 0.9) * 0.08, s(t * 0.4) * 0.4, 0], torso: [0.08, 0, 0],
      };
    default: {
      // Bekleme: rahat duruş, kollar gövdeden hafif açık ve dirsekler hafif bükük; nefes ve ağırlık aktarımı.
      const b = s(t * 1.6) * 0.012;
      const sh = s(t * 0.5) * 0.02;
      return {
        pelvis: [0, 0, sh],
        thighL: [-0.02, 0, 0.02 - sh * 0.5], thighR: [0.03, 0, -0.02 - sh * 0.5],
        shinL: [0.05, 0, 0], shinR: [0.08, 0, 0], bootL: flat(-0.02, 0.05), bootR: flat(0.03, 0.08),
        torso: [b, 0, -sh], head: [0.03, s(t * 0.3) * 0.25, 0],
        upperarmL: [-0.03, 0, 0.1], upperarmR: [0.02, 0, -0.1],
        forearmL: [-0.15, 0, 0.02], forearmR: [-0.17, 0, -0.02],
      };
    }
  }
}

type SegDraw = { seg: Segment; mesh: InstancedMesh; rest: Vector3 };
const ZERO: [number, number, number] = [0, 0, 0];
const ONE = new Vector3(1, 1, 1);

export class Crowd {
  readonly group = new Group();
  readonly agents: Agent[] = [];
  private draws: SegDraw[] = [];
  private rest = new Map<Segment, Vector3>();
  private capacity: number;
  private next = 0;
  private active = false;
  private ready = false;
  private quality: MaterialQuality;
  private shadows: boolean;
  private assets: AssetManager;
  /** Yalnız kameraya yakın işçiler her karede pozlanır; uzaktakiler düşük sıklıkta. */
  frame = 0;

  constructor(assets: AssetManager, capacity: number, quality: MaterialQuality, shadows: boolean) {
    this.assets = assets;
    this.capacity = capacity;
    this.quality = quality;
    this.shadows = shadows;
  }

  get isReady() {
    return this.ready;
  }

  /** Karakter paketi yüklenince parçalar kurulur; o zamana kadar ajanlar yalnız veridir. */
  attach(pack: Pack) {
    if (this.ready) return;
    const H = pack.header;
    const idx = new Map(H.nodes.map((n, i) => [n.n, i]));
    for (const seg of SEGMENTS) {
      const i = idx.get("worker." + seg);
      if (i === undefined) continue;
      const n = H.nodes[i];
      this.rest.set(seg, new Vector3(...n.t));
      if (n.m === undefined) continue;
      H.meshes[n.m].forEach((prim, k) => {
        const geo = this.assets.geometry(`pk:characters:${seg}:${k}`, () => primGeometry(pack, prim)) as BufferGeometry;
        const mesh = new InstancedMesh(geo, classMaterial(this.assets, prim.mat, this.quality), this.capacity);
        mesh.instanceMatrix.setUsage(DynamicDrawUsage);
        mesh.count = 0;
        mesh.castShadow = this.shadows;
        mesh.frustumCulled = false;
        this.assets.track({ dispose: () => mesh.dispose() });
        this.group.add(mesh);
        this.draws.push({ seg, mesh, rest: this.rest.get(seg)! });
      });
    }
    this.ready = true;
    this.active = true;
  }

  add(role: Role, x: number, z: number, yaw = 0, clip: Clip = "idle"): Agent | null {
    if (this.agents.length >= this.capacity) return null;
    const id = this.next++;
    const a: Agent = { x, z, yaw, clip, role, visible: true, phase: (id * 0.618) % 1 * 10, path: [], speed: 1.25, skin: id % SKIN.length, id };
    this.agents.push(a);
    this.active = true;
    return a;
  }

  remove(a: Agent) {
    const i = this.agents.indexOf(a);
    if (i >= 0) this.agents.splice(i, 1);
    this.active = true;
  }

  /** Ajanı yola koyar: varınca `clip` oynar ve `yaw` yönüne döner. */
  walk(a: Agent, to: { x: number; z: number }[], clip: Clip, yaw: number, carrying = false) {
    a.path = to.slice();
    a.then = { clip, yaw };
    a.clip = carrying ? "carry" : "walk";
    this.active = true;
  }

  private local = new Matrix4();
  private v = new Vector3();
  private world = new Map<Segment, Matrix4>();
  private q = new Quaternion();
  private e = new Euler();
  private color = new Color();

  /** Ajan hareketi + poz. Hareket yoksa false. */
  update(t: number, dt: number) {
    if (!this.agents.length && !this.active) return false;
    let moving = false;
    const sec = t / 1000;
    const gone: Agent[] = [];
    for (const a of this.agents) {
      if (!a.path.length) continue;
      const target = a.path[0];
      const dx = target.x - a.x,
        dz = target.z - a.z;
      const d = Math.hypot(dx, dz);
      const step = (a.speed * dt) / 1000;
      if (d <= step) {
        a.x = target.x;
        a.z = target.z;
        a.path.shift();
        if (!a.path.length && a.leave) {
          a.visible = false;
          gone.push(a);
        } else if (!a.path.length && a.then) {
          a.clip = a.then.clip;
          a.yaw = a.then.yaw;
          a.then = undefined;
        }
      } else {
        a.x += (dx / d) * step;
        a.z += (dz / d) * step;
        const want = Math.atan2(dx, dz);
        let diff = want - a.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        a.yaw += diff * Math.min(1, dt / 120);
      }
      moving = true;
    }
    for (const a of gone) this.remove(a);
    if (this.ready) this.write(sec);
    // Yerinde "idle" klibi sahneyi uyanık tutmaz (pil): yalnız iş klipleri ve yürüyüş.
    const animated = this.agents.some((a) => a.visible && a.clip !== "idle");
    const wrote = this.active;
    this.active = moving;
    return moving || animated || wrote;
  }

  private write(sec: number) {
    const counts = new Map<InstancedMesh, number>();
    for (const d of this.draws) counts.set(d.mesh, 0);
    for (const a of this.agents) {
      if (!a.visible) continue;
      const p = pose(a.clip, sec + a.phase);
      const role = ROLE_COLORS[a.role];
      for (const seg of SEGMENTS) {
        const parent = PARENT[seg];
        const rest = this.rest.get(seg);
        if (!rest) continue;
        const r = p[seg] ?? ZERO;
        this.e.set(r[0], r[1], r[2], "YXZ");
        this.q.setFromEuler(this.e);
        const w = this.world.get(seg) ?? this.world.set(seg, new Matrix4()).get(seg)!;
        if (parent) {
          this.local.compose(rest, this.q, ONE);
          w.multiplyMatrices(this.world.get(parent)!, this.local);
        } else {
          this.local.compose(this.v.set(0, rest.y + (p.lift ?? 0), 0), this.q, ONE);
          this.e.set(0, a.yaw, 0);
          this.q.setFromEuler(this.e);
          w.compose(this.v.set(a.x, 0, a.z), this.q, ONE).multiply(this.local);
        }
      }
      for (const d of this.draws) {
        if (d.seg === "vest" && !role.vest) continue;
        const w = this.world.get(d.seg);
        if (!w) continue;
        const i = counts.get(d.mesh)!;
        d.mesh.setMatrixAt(i, w);
        const tint = TINT[d.seg];
        if (tint === "skin") {
          // Ten rengi modeldeki temel tenin oranıyla verilir (saç ve göz koyu kalır).
          this.color.set(SKIN[a.skin]);
          this.color.r /= BASE_SKIN.r;
          this.color.g /= BASE_SKIN.g;
          this.color.b /= BASE_SKIN.b;
        } else this.color.set(tint ? role[tint] : "#ffffff");
        d.mesh.setColorAt(i, this.color);
        counts.set(d.mesh, i + 1);
      }
    }
    for (const [mesh, n] of counts) {
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  get drawCalls() {
    return this.draws.length;
  }

  clear() {
    this.agents.length = 0;
    this.active = true;
  }
}


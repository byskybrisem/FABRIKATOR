// InteractionController: dokunuşları kamera hareketine ve nesne seçimine çevirir.
// Platformdan bağımsızdır: React Native responder olayları veya tarayıcı pointer olayları
// aynı `Touch` listesini verir.
import type { CameraController } from "./camera.ts";

export type Touch = { id: number | string; x: number; y: number };
export type PickHit = { kind: string; id: string; x: number; z: number };
export type Picker = (ndcX: number, ndcY: number) => PickHit | null;

/** Bu kadar pikselden az kayan dokunuş seçimdir. */
export const TAP_SLOP = 10;
export const TAP_MS = 350;

type Mode = "none" | "pending" | "pan" | "pinch";

export class InteractionController {
  private width = 1;
  private height = 1;
  private mode: Mode = "none";
  private start = { x: 0, y: 0, t: 0 };
  private last = new Map<Touch["id"], { x: number; y: number }>();
  private lastT = 0;
  private spread = 0;
  readonly camera: CameraController;
  private picker: Picker;
  private onSelect: (hit: PickHit | null) => void;
  /** Kamera veya seçim değişti; sahne yeniden çizilmeli. */
  onChange: () => void = () => {};

  constructor(
    camera: CameraController,
    picker: Picker,
    onSelect: (hit: PickHit | null) => void,
  ) {
    this.camera = camera;
    this.picker = picker;
    this.onSelect = onSelect;
  }

  setViewport(width: number, height: number) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
  }

  private ndc(x: number, y: number) {
    return [(x / this.width) * 2 - 1, -(y / this.height) * 2 + 1] as const;
  }

  begin(touches: Touch[], t: number) {
    this.camera.hold();
    this.sync(touches);
    this.lastT = t;
    if (touches.length >= 2) {
      this.mode = "pinch";
      this.spread = this.distance(touches);
    } else if (touches.length === 1) {
      this.mode = "pending";
      this.start = { x: touches[0].x, y: touches[0].y, t };
    }
  }

  move(touches: Touch[], t: number) {
    const dt = Math.max(1, t - this.lastT);
    this.lastT = t;
    if (touches.length >= 2) {
      const d = this.distance(touches);
      if (this.mode !== "pinch" || !this.spread) {
        this.mode = "pinch";
        this.spread = d;
      } else if (d > 0) {
        const [mx, my] = this.mid(touches);
        const [nx, ny] = this.ndc(mx, my);
        this.camera.pinch(d / this.spread, nx, ny);
        this.spread = d;
        this.onChange();
      }
      this.sync(touches);
      return;
    }
    if (touches.length !== 1) return;
    const p = touches[0];
    const prev = this.last.get(p.id);
    if (this.mode === "pending" &&
        Math.hypot(p.x - this.start.x, p.y - this.start.y) > TAP_SLOP)
      this.mode = "pan";
    if (this.mode === "pinch") this.mode = "pan"; // ikinci parmak kalktı
    if (this.mode === "pan" && prev) {
      const [ax, ay] = this.ndc(prev.x, prev.y);
      const [bx, by] = this.ndc(p.x, p.y);
      this.camera.pan(ax, ay, bx, by, dt);
      this.onChange();
    }
    this.sync(touches);
  }

  /** `touches`: hâlâ ekranda kalan parmaklar. */
  end(touches: Touch[], t: number) {
    if (this.mode === "pending" && touches.length === 0 && t - this.start.t <= TAP_MS) {
      const [nx, ny] = this.ndc(this.start.x, this.start.y);
      this.onSelect(this.picker(nx, ny));
      this.onChange();
    }
    if (touches.length === 0) {
      if (this.mode === "pan") this.camera.release();
      this.mode = "none";
      this.last.clear();
      return;
    }
    if (touches.length === 1) {
      this.mode = "pan";
      this.spread = 0;
    }
    this.sync(touches);
  }

  cancel() {
    this.mode = "none";
    this.last.clear();
    this.camera.hold();
  }

  get gesture() {
    return this.mode;
  }

  private sync(touches: Touch[]) {
    this.last.clear();
    for (const p of touches) this.last.set(p.id, { x: p.x, y: p.y });
  }
  private distance(t: Touch[]) {
    return Math.hypot(t[0].x - t[1].x, t[0].y - t[1].y);
  }
  private mid(t: Touch[]) {
    return [(t[0].x + t[1].x) / 2, (t[0].y + t[1].y) / 2] as const;
  }
}

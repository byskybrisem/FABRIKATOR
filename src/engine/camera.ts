// CameraController: dikey ekran için izometrik ortografik kamera.
// Kaydırma, iki parmak yakınlaştırma, sınırlar, ataletli bırakma, odaklanma ve açılış geçişi.
import { MathUtils, OrthographicCamera, Vector3 } from "three";

export type Bounds = { minX: number; maxX: number; minZ: number; maxZ: number };
export type CameraOptions = {
  /** Yakınlık 1'de ekrana sığan dünya genişliği. */
  fitWidth: number;
  bounds: Bounds;
  minZoom?: number;
  maxZoom?: number;
  /** Başlangıç hedefi (zemin). */
  target?: { x: number; z: number };
};

const ISO_ELEVATION = Math.atan(1 / Math.SQRT2); // 35.264°
const ISO_AZIMUTH = Math.PI / 4;
const DISTANCE = 60;
const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

type Pose = { x: number; z: number; zoom: number; az: number; el: number };
type Tween = { from: Pose; to: Pose; start: number; ms: number };

export class CameraController {
  readonly camera: OrthographicCamera;
  readonly bounds: Bounds;
  readonly minZoom: number;
  readonly maxZoom: number;
  private fitWidth: number;
  private aspect = 1;
  private pose: Pose;
  private home: Pose;
  private tween: Tween | null = null;
  private velocity = { x: 0, z: 0 };
  private dirty = true;
  private tmp = new Vector3();
  private dir = new Vector3();

  constructor(o: CameraOptions) {
    this.fitWidth = o.fitWidth;
    this.bounds = o.bounds;
    this.minZoom = o.minZoom ?? 0.7;
    this.maxZoom = o.maxZoom ?? 3.2;
    const t = o.target ?? {
      x: (o.bounds.minX + o.bounds.maxX) / 2,
      z: (o.bounds.minZ + o.bounds.maxZ) / 2,
    };
    this.home = { x: t.x, z: t.z, zoom: 1, az: ISO_AZIMUTH, el: ISO_ELEVATION };
    this.pose = { ...this.home };
    this.camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
    this.apply();
  }

  get zoom() {
    return this.pose.zoom;
  }
  get target() {
    return { x: this.pose.x, z: this.pose.z };
  }
  get animating() {
    return !!this.tween || Math.hypot(this.velocity.x, this.velocity.z) > 1e-5;
  }

  resize(width: number, height: number) {
    this.aspect = Math.max(0.1, width / Math.max(1, height));
    this.dirty = true;
    this.apply();
  }

  /** Ekran koordinatının (NDC, -1..1) zemindeki karşılığı. */
  groundAt(ndcX: number, ndcY: number, out = new Vector3()) {
    this.camera.updateMatrixWorld();
    out.set(ndcX, ndcY, -1).unproject(this.camera);
    this.camera.getWorldDirection(this.dir);
    const t = -out.y / (this.dir.y || -1e-6);
    return out.addScaledVector(this.dir, t);
  }

  /** Kaydırma: önceki ve yeni parmak konumu (NDC). Zemin noktası parmağın altında kalır. */
  pan(fromX: number, fromY: number, toX: number, toY: number, dtMs = 16) {
    this.tween = null;
    const a = this.groundAt(fromX, fromY, new Vector3());
    const b = this.groundAt(toX, toY, this.tmp);
    const dx = a.x - b.x,
      dz = a.z - b.z;
    this.pose.x += dx;
    this.pose.z += dz;
    const k = 1 / Math.max(8, dtMs);
    this.velocity = { x: dx * k, z: dz * k };
    this.clamp();
    this.apply();
  }

  /** İki parmak yakınlaştırma: `scale` > 1 yaklaşır, odak noktası sabit kalır. */
  pinch(scale: number, focusX: number, focusY: number) {
    this.tween = null;
    this.velocity = { x: 0, z: 0 };
    const before = this.groundAt(focusX, focusY, new Vector3());
    this.pose.zoom = MathUtils.clamp(this.pose.zoom * scale, this.minZoom, this.maxZoom);
    this.apply();
    const after = this.groundAt(focusX, focusY, this.tmp);
    this.pose.x += before.x - after.x;
    this.pose.z += before.z - after.z;
    this.clamp();
    this.apply();
  }

  /** Parmak bırakılınca atalet devam eder; dokunuş başında durur. */
  release() {
    if (Math.hypot(this.velocity.x, this.velocity.z) < 2e-4) this.velocity = { x: 0, z: 0 };
  }
  hold() {
    this.velocity = { x: 0, z: 0 };
  }

  focus(x: number, z: number, zoom = 2, ms = 700, now = 0) {
    this.velocity = { x: 0, z: 0 };
    this.tween = {
      from: { ...this.pose },
      to: {
        ...this.home,
        x: MathUtils.clamp(x, this.bounds.minX, this.bounds.maxX),
        z: MathUtils.clamp(z, this.bounds.minZ, this.bounds.maxZ),
        zoom: MathUtils.clamp(zoom, this.minZoom, this.maxZoom),
      },
      start: now,
      ms,
    };
  }

  reset(ms = 600, now = 0) {
    this.focus(this.home.x, this.home.z, this.home.zoom, ms, now);
  }

  /** Fabrika açılışı: uzaktan ve yandan süzülerek izometrik görünüme iner. */
  intro(now = 0, ms = 1600) {
    this.pose = {
      ...this.home,
      zoom: this.minZoom,
      az: ISO_AZIMUTH + 0.55,
      el: ISO_ELEVATION + 0.3,
    };
    this.apply();
    this.tween = { from: { ...this.pose }, to: { ...this.home }, start: now, ms };
  }

  /** Kare başına çağrılır; kamera hareket ettiyse true. */
  update(now: number, dtMs: number) {
    let moved = this.dirty;
    this.dirty = false;
    if (this.tween) {
      const { from, to, start, ms } = this.tween;
      const t = MathUtils.clamp((now - start) / ms, 0, 1);
      const e = easeInOut(t);
      for (const k of ["x", "z", "zoom", "az", "el"] as const)
        this.pose[k] = from[k] + (to[k] - from[k]) * e;
      if (t >= 1) this.tween = null;
      moved = true;
    } else if (this.velocity.x || this.velocity.z) {
      this.pose.x += this.velocity.x * dtMs;
      this.pose.z += this.velocity.z * dtMs;
      const decay = Math.exp(-dtMs / 220);
      this.velocity.x *= decay;
      this.velocity.z *= decay;
      if (Math.hypot(this.velocity.x, this.velocity.z) < 2e-5) this.velocity = { x: 0, z: 0 };
      this.clamp();
      moved = true;
    }
    if (moved) this.apply();
    return moved;
  }

  private clamp() {
    const b = this.bounds;
    if (this.pose.x < b.minX || this.pose.x > b.maxX) this.velocity.x = 0;
    if (this.pose.z < b.minZ || this.pose.z > b.maxZ) this.velocity.z = 0;
    this.pose.x = MathUtils.clamp(this.pose.x, b.minX, b.maxX);
    this.pose.z = MathUtils.clamp(this.pose.z, b.minZ, b.maxZ);
  }

  private apply() {
    const { x, z, zoom, az, el } = this.pose;
    const c = this.camera;
    const halfW = this.fitWidth / 2;
    const halfH = halfW / this.aspect;
    c.left = -halfW;
    c.right = halfW;
    c.top = halfH;
    c.bottom = -halfH;
    c.zoom = zoom;
    c.position.set(
      x + DISTANCE * Math.cos(el) * Math.sin(az),
      DISTANCE * Math.sin(el),
      z + DISTANCE * Math.cos(el) * Math.cos(az),
    );
    c.lookAt(x, 0, z);
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
  }
}

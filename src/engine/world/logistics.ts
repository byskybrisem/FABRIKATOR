// Lojistik: kamyon ve forklift seferleri. Yalnız gerçek olaylarla başlar (ham madde alımı,
// sanayi partisi girdisi, sipariş teslimi/satış ile stok düşüşü); ekonomiye yazmaz, süreyi
// etkilemez. Kamyon yoldan gelir, rampada durur, forklift paletleri taşır, kamyon ayrılır.
import { Group, Mesh, type Object3D } from "three";
import type { AssetManager } from "../assets.ts";
import { prefabGeometry } from "../prefabs.ts";
import { woodMaterial } from "../renderers.ts";
import { instantiate, packLoaded, loadPack, type ModelInstance } from "../models/library.ts";
import type { MaterialQuality } from "../models/materials.ts";

export type XZ = { x: number; z: number };
export type TripSpec = {
  id: string;
  kind: "delivery" | "shipment";
  /** Kamyon: giriş, duruş, çıkış (yol şeridi). */
  lane: [XZ, XZ, XZ];
  /** Forklift park yeri. */
  yard: XZ;
  /** Kamyon yanındaki yükleme noktası ve iç hedef (hammadde alanı / raf) arasındaki yol. */
  route: XZ[];
  /** Palet üstündeki yük modeli (prefab kimliği). */
  cargo: string;
  loads: number;
  flatbed: boolean;
};

type Vehicle = { model: ModelInstance; wheels: Object3D[]; mast?: Object3D; forks?: Object3D; busy: boolean };
type Trip = {
  spec: TripSpec;
  truck: Vehicle;
  lift: Vehicle;
  step: "arrive" | "fetch" | "carry" | "return" | "leave" | "done";
  load: number;
  path: XZ[];
  pallet: Group;
  wait: number;
};

const TRUCK_SPEED = 9 / 1000,
  LIFT_SPEED = 2.4 / 1000;

export class Logistics {
  readonly group = new Group();
  private assets: AssetManager;
  private quality: MaterialQuality;
  private shadows: boolean;
  private trucks: Vehicle[] = [];
  private lifts = new Map<string, Vehicle>();
  private trips: Trip[] = [];
  private maxTrips: number;
  private ready = false;
  private queued: TripSpec[] = [];

  constructor(assets: AssetManager, quality: MaterialQuality, shadows: boolean, maxTrips: number) {
    this.assets = assets;
    this.quality = quality;
    this.shadows = shadows;
    this.maxTrips = maxTrips;
    loadPack("vehicles")
      .then(() => {
        this.ready = true;
        const q = this.queued.splice(0);
        for (const s of q) this.request(s);
      })
      .catch(() => {});
  }

  get active() {
    return this.trips.length;
  }

  private vehicle(asset: string): Vehicle | null {
    const pack = packLoaded("vehicles");
    if (!pack || !pack.header.nodes.some((n) => n.n === asset && n.p < 0)) return null;
    const model = instantiate(this.assets, "vehicles", pack, asset, {
      quality: this.quality,
      shadows: this.shadows,
      lod1: false,
      merge: true,
    });
    const wheels = [...model.nodes].filter(([k]) => k.endsWith("wheel")).map(([, v]) => v);
    const v: Vehicle = { model, wheels, mast: model.nodes.get("mast"), forks: model.nodes.get("forks"), busy: false };
    this.group.add(model.root);
    return v;
  }

  /** Park hâlindeki forklift (parselde her zaman görünür, sefer yoksa durur). */
  park(site: string, yard: XZ, yaw = 0) {
    if (!this.ready || this.lifts.has(site)) return;
    const v = this.vehicle("forklift");
    if (!v) return;
    v.model.root.position.set(yard.x, 0, yard.z);
    v.model.root.rotation.y = yaw;
    this.lifts.set(site, v);
  }

  /** Sefer ister; aynı anda en fazla `maxTrips` (fazlası yok sayılır: görsel, ekonomi değil). */
  request(spec: TripSpec) {
    if (!this.ready) {
      if (this.queued.length < 4) this.queued.push(spec);
      return false;
    }
    if (this.trips.length >= this.maxTrips || this.trips.some((t) => t.spec.id === spec.id)) return false;
    let truck = this.trucks.find((t) => !t.busy && (t.model.root.name === (spec.flatbed ? "truck_flat" : "truck_box")));
    if (!truck) {
      const made = this.vehicle(spec.flatbed ? "truck_flat" : "truck_box");
      if (!made) return false;
      truck = made;
      this.trucks.push(truck);
    }
    this.park(spec.id, spec.yard);
    const lift = this.lifts.get(spec.id);
    if (!lift) return false;
    truck.busy = true;
    truck.model.root.visible = true;
    truck.model.root.position.set(spec.lane[0].x, 0, spec.lane[0].z);
    face(truck.model.root, spec.lane[0], spec.lane[1]);
    const pallet = new Group();
    const base = new Mesh(prefabGeometry(this.assets, "pallet"), woodMaterial(this.assets));
    const load = new Mesh(prefabGeometry(this.assets, spec.cargo), woodMaterial(this.assets));
    load.position.y = 0.14;
    pallet.add(base, load);
    pallet.visible = false;
    this.group.add(pallet);
    this.trips.push({ spec, truck, lift, step: "arrive", load: 0, path: [spec.lane[1]], pallet, wait: 0 });
    return true;
  }

  update(_t: number, dt: number) {
    for (const trip of this.trips) this.step(trip, dt);
    this.trips = this.trips.filter((t) => {
      if (t.step !== "done") return true;
      t.truck.busy = false;
      t.truck.model.root.visible = false;
      this.group.remove(t.pallet);
      return false;
    });
    return this.trips.length > 0;
  }

  private step(trip: Trip, dt: number) {
    const { spec, truck, lift } = trip;
    const route = spec.route;
    if (trip.wait > 0) {
      trip.wait -= dt;
      return;
    }
    switch (trip.step) {
      case "arrive":
        if (drive(truck, trip.path, TRUCK_SPEED * dt)) {
          trip.step = "fetch";
          trip.wait = 600;
          // Teslimatta yük kamyonda başlar; sevkiyatta raftan alınır.
          trip.path = spec.kind === "delivery" ? [route[0]] : route.slice(1);
        }
        break;
      case "fetch":
        if (drive(lift, trip.path, LIFT_SPEED * dt)) {
          this.forks(lift, 0.9);
          trip.pallet.visible = true;
          lift.forks?.add(trip.pallet);
          trip.pallet.position.set(0.55, 0.05, 0);
          trip.step = "carry";
          trip.wait = 700;
          trip.path = spec.kind === "delivery" ? route.slice(1) : [...route].reverse().slice(1);
        }
        break;
      case "carry":
        if (drive(lift, trip.path, LIFT_SPEED * dt)) {
          this.forks(lift, 0);
          lift.forks?.remove(trip.pallet);
          trip.pallet.visible = false;
          trip.load++;
          trip.wait = 600;
          if (trip.load >= spec.loads) {
            trip.step = "return";
            trip.path = [...trip.path.slice(0, 0), spec.yard];
          } else {
            trip.step = "fetch";
            trip.path = spec.kind === "delivery" ? [...route].reverse() : route.slice(1);
          }
        }
        break;
      case "return":
        if (drive(lift, trip.path, LIFT_SPEED * dt)) {
          trip.step = "leave";
          trip.path = [spec.lane[2]];
        }
        break;
      case "leave":
        if (drive(truck, trip.path, TRUCK_SPEED * dt)) trip.step = "done";
        break;
    }
  }

  private forks(v: Vehicle, h: number) {
    if (v.forks) v.forks.position.y = (v.forks.userData.y0 ??= v.forks.position.y) + h * 0.6;
    if (v.mast) v.mast.position.y = (v.mast.userData.y0 ??= v.mast.position.y) + h * 0.25;
  }
}

function face(o: Object3D, a: XZ, b: XZ) {
  o.rotation.y = Math.atan2(-(b.z - a.z), b.x - a.x);
}

/** Araç yol boyunca ilerler (model +x yönüne bakar); varınca true. */
function drive(v: Vehicle, path: XZ[], step: number) {
  const o = v.model.root;
  while (path.length) {
    const t = path[0];
    const dx = t.x - o.position.x,
      dz = t.z - o.position.z;
    const d = Math.hypot(dx, dz);
    if (d < 1e-3) {
      path.shift();
      continue;
    }
    const want = Math.atan2(-dz, dx);
    let diff = want - o.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    o.rotation.y += diff * Math.min(1, step * 3);
    const s = Math.min(d, step);
    o.position.x += (dx / d) * s;
    o.position.z += (dz / d) * s;
    for (const w of v.wheels) w.rotation.z -= s / 0.35;
    if (s >= d) path.shift();
    return false;
  }
  return true;
}

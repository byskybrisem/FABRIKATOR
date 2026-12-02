// Model kütüphanesi: FBM1 paketlerini tembel yükler (dinamik import), geometrileri
// AssetManager'da önbellekler ve varlık örnekleri (Object3D ağacı) üretir.
//
// - Paket yalnız ihtiyaç anında çözülür: sahibi olunmayan sektörün modeli belleğe girmez.
// - Aynı düğümün geometrisi bütün örneklerde paylaşılır; materyaller sınıf başına ortaktır.
// - `merge`: bir varlığın statik gövdeleri (animasyonsuz düğümler) sınıf başına tek ağa
//   birleştirilir (çizim çağrısı azaltma). Animasyon düğümleri ayrı kalır.
import {
  Group,
  Matrix4,
  Mesh,
  Object3D,
  Quaternion,
  Vector3,
  type BufferGeometry,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { AssetManager } from "../assets.ts";
import { classMaterial, type MaterialQuality } from "./materials.ts";
import { primGeometry, readPack, type MaterialClass, type Pack, type PackNode } from "./format.ts";

import { PACK_SOURCES } from "./data/index.ts";
export { PACK_SOURCES };

const cache = new Map<string, Promise<Pack>>();
const loaded = new Map<string, Pack>();

/** Paketi bir kez çözer (bütün sahneler paylaşır; ham veri küçük, geometri sahneye özel). */
export function loadPack(name: string): Promise<Pack> {
  let p = cache.get(name);
  if (!p) {
    const src = PACK_SOURCES[name];
    if (!src) return Promise.reject(new Error("Model paketi yok: " + name));
    p = src().then((m) => {
      const pack = readPack(m.default);
      loaded.set(name, pack);
      return pack;
    });
    p.catch(() => cache.delete(name));
    cache.set(name, p);
  }
  return p;
}

export const packLoaded = (name: string) => loaded.get(name) ?? null;
export const hasPack = (name: string) => name in PACK_SOURCES;

/** Testler ve yerel araçlar için: paketi elle kaydeder. */
export function registerPack(name: string, src: string | Uint8Array) {
  const pack = readPack(src);
  loaded.set(name, pack);
  cache.set(name, Promise.resolve(pack));
  return pack;
}

export type ModelOptions = {
  quality: MaterialQuality;
  shadows: boolean;
  /** true: LOD1 gövdeleri kullan (uzak/LOW); false: tam ayrıntı. */
  lod1: boolean;
  /** Statik gövdeleri sınıf başına birleştir. */
  merge?: boolean;
};

export type ModelInstance = {
  root: Group;
  /** Ad -> düğüm (animasyon ve işaret düğümleri). Ad: varlık önekisiz (ör. "a.sley", "mk.crew0"). */
  nodes: Map<string, Object3D>;
  markers: Map<string, Object3D>;
};

function geometryFor(assets: AssetManager, packName: string, pack: Pack, node: PackNode, i: number) {
  return assets.geometry(`pk:${packName}:${node.n}:${i}`, () => primGeometry(pack, pack.header.meshes[node.m!][i]));
}

/** Pakette varlık kökü olarak dışa aktarılan adlar (ör. "textile.hall"). */
export function assetNames(pack: Pack) {
  return pack.header.nodes.filter((n) => n.p < 0).map((n) => n.n);
}

const _m = new Matrix4(),
  _q = new Quaternion(),
  _v = new Vector3(),
  _s = new Vector3();

/** Varlık örneği üretir. `asset`: kök adı (ör. "textile.line"). */
export function instantiate(
  assets: AssetManager,
  packName: string,
  pack: Pack,
  asset: string,
  o: ModelOptions,
): ModelInstance {
  const H = pack.header;
  const rootIndex = H.nodes.findIndex((n) => n.n === asset && n.p < 0);
  if (rootIndex < 0) throw new Error(`Varlık yok: ${asset} (${packName})`);
  const objs = new Map<number, Object3D>();
  const nodes = new Map<string, Object3D>();
  const markers = new Map<string, Object3D>();
  const root = new Group();
  root.name = asset;
  const r = H.nodes[rootIndex];
  root.position.set(...r.t);
  root.quaternion.set(...r.r);
  root.scale.set(...r.s);
  objs.set(rootIndex, root);
  const prefix = asset + ".";
  // Sıra: ebeveyn her zaman önce (glTF dizisi ağaç sırası garanti etmez, iki geçiş).
  const pending = H.nodes.map((_, i) => i).filter((i) => i !== rootIndex);
  const statics: { geo: BufferGeometry; cls: MaterialClass; matrix: Matrix4 }[] = [];
  let guard = 0;
  while (pending.length && guard++ < 10000) {
    const i = pending.shift()!;
    const n = H.nodes[i];
    const parent = objs.get(n.p);
    if (parent === undefined) {
      if (!isUnder(H.nodes, i, rootIndex)) continue;
      pending.push(i);
      continue;
    }
    const short = n.n.startsWith(prefix) ? n.n.slice(prefix.length) : n.n;
    const isBody = short === "body" || short === "body.lod1";
    if (isBody && (short === "body.lod1") !== o.lod1) {
      // İstenmeyen LOD seviyesi: hiç kurulmaz.
      objs.set(i, new Object3D());
      continue;
    }
    const obj = new Group();
    obj.name = short;
    obj.position.set(...n.t);
    obj.quaternion.set(...n.r);
    obj.scale.set(...n.s);
    parent.add(obj);
    objs.set(i, obj);
    if (short.startsWith("mk.")) {
      markers.set(short.slice(3), obj);
      continue;
    }
    if (!isBody) nodes.set(short, obj);
    if (n.m === undefined) continue;
    const prims = H.meshes[n.m];
    if (isBody && o.merge) {
      obj.updateMatrix();
      for (let k = 0; k < prims.length; k++)
        statics.push({ geo: geometryFor(assets, packName, pack, n, k), cls: prims[k].mat, matrix: obj.matrix.clone() });
      continue;
    }
    for (let k = 0; k < prims.length; k++) {
      const mesh = new Mesh(geometryFor(assets, packName, pack, n, k), classMaterial(assets, prims[k].mat, o.quality));
      mesh.castShadow = o.shadows && prims[k].mat !== "glass" && prims[k].mat !== "light";
      mesh.receiveShadow = o.shadows;
      mesh.userData.cls = prims[k].mat;
      obj.add(mesh);
    }
  }
  if (statics.length) {
    const byClass = new Map<MaterialClass, BufferGeometry[]>();
    for (const s of statics) {
      const g = s.geo.clone().applyMatrix4(s.matrix);
      (byClass.get(s.cls) ?? byClass.set(s.cls, []).get(s.cls)!).push(g);
    }
    for (const [cls, list] of byClass) {
      const merged = mergeGeometries(list, false);
      for (const g of list) g.dispose();
      if (!merged) continue;
      assets.track(merged);
      merged.computeBoundingSphere();
      const mesh = new Mesh(merged, classMaterial(assets, cls, o.quality));
      mesh.castShadow = o.shadows && cls !== "glass" && cls !== "light";
      mesh.receiveShadow = o.shadows;
      mesh.userData.cls = cls;
      mesh.name = "static:" + cls;
      root.add(mesh);
    }
  }
  return { root, nodes, markers };
}

/**
 * Birden çok örneğin statik gövdelerini ("static:*") sınıf başına tek ağda birleştirir ve
 * örneklerden çıkarır (ör. hol + hat: parsel başına ~6 çizim çağrısı). Örnekler aynı yerel uzayda.
 */
export function mergeStatics(assets: AssetManager, roots: Object3D[], o: { quality: MaterialQuality; shadows: boolean }) {
  const byClass = new Map<MaterialClass, BufferGeometry[]>();
  for (const root of roots) {
    root.updateMatrix();
    for (const child of [...root.children]) {
      const mesh = child as Mesh;
      if (!mesh.isMesh || !mesh.name.startsWith("static:")) continue;
      const cls = mesh.userData.cls as MaterialClass;
      (byClass.get(cls) ?? byClass.set(cls, []).get(cls)!).push(mesh.geometry.clone().applyMatrix4(root.matrix));
      root.remove(mesh);
      mesh.geometry.dispose();
    }
  }
  const group = new Group();
  group.name = "statics";
  for (const [cls, list] of byClass) {
    const merged = list.length === 1 ? list[0] : mergeGeometries(list, false);
    if (list.length > 1) for (const g of list) g.dispose();
    if (!merged) continue;
    assets.track(merged);
    merged.computeBoundingSphere();
    const mesh = new Mesh(merged, classMaterial(assets, cls, o.quality));
    mesh.castShadow = o.shadows && cls !== "glass" && cls !== "light";
    mesh.receiveShadow = o.shadows;
    mesh.userData.cls = cls;
    mesh.name = "static:" + cls;
    group.add(mesh);
  }
  return group;
}

function isUnder(nodes: PackNode[], i: number, root: number) {
  let p = nodes[i].p,
    guard = 0;
  while (p >= 0 && guard++ < 64) {
    if (p === root) return true;
    p = nodes[p].p;
  }
  return false;
}

/** İşaretin dünya konumu ve yönü (Blender XY açısı -> oyunda Y etrafında dönüş). */
export function markerPose(m: Object3D) {
  m.updateWorldMatrix(true, false);
  m.matrixWorld.decompose(_v, _q, _s);
  // İşaretin yerel +X ekseni bakış yönüdür.
  const dir = new Vector3(1, 0, 0).applyQuaternion(_q);
  return { x: _v.x, y: _v.y, z: _v.z, yaw: Math.atan2(dir.x, dir.z) };
}

export function _resetPacksForTests() {
  cache.clear();
  loaded.clear();
  void _m;
}

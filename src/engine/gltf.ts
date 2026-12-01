// GLB/glTF yükleme (Blender çıktısı). Prosedürel sahne bunu kullanmaz; GLTFLoader yalnızca
// bu modülü içe aktaran ekranlarda pakete girer (çalışan uygulamada şu an yok).
import type { BufferGeometry, Material } from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { AssetManager } from "./assets.ts";

/** İkili GLB verisini çözer; geometri ve materyaller AssetManager'a kaydedilir (temizlik tek noktada). */
export async function parseGLB(assets: AssetManager, data: ArrayBuffer, path = ""): Promise<GLTF> {
  const gltf = await new GLTFLoader().parseAsync(data, path);
  gltf.scene.traverse((o) => {
    const m = o as { geometry?: BufferGeometry; material?: Material | Material[] };
    if (m.geometry) assets.track(m.geometry);
    for (const mat of ([] as Material[]).concat(m.material ?? [])) assets.track(mat);
  });
  return gltf;
}

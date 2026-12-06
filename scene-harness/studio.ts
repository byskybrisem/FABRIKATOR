// Ortak stüdyo: sabit ışık, zemin gölgesi ve sınır küresine sabit oranlı ortografik kamera.
// Küçük görseller (thumbs.ts) ve önizleme kataloğu (catalog.ts) aynı çizimi paylaşır.
import {
  ACESFilmicToneMapping,
  AmbientLight,
  Box3,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  OrthographicCamera,
  PCFSoftShadowMap,
  PlaneGeometry,
  Scene,
  ShadowMaterial,
  Sphere,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from "three";
import { AssetManager } from "../src/engine/assets.ts";
import { prefabGeometry } from "../src/engine/prefabs.ts";
import { woodMaterial } from "../src/engine/renderers.ts";

/** Kadraj sabiti: bütün ağ modelleri sınır küresinin aynı oranında yer kaplar (eski görseller 1.12 kullanır). */
export const ZOOM = 1;

export function createStudio(canvas: HTMLCanvasElement, size = 768) {
  canvas.width = canvas.height = size;
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(size, size, false);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.setClearColor(new Color("#000000"), 0);
  const assets = new AssetManager(false);

  const scene = new Scene();
  scene.add(new HemisphereLight(new Color("#e8f0ff"), new Color("#3a3026"), 1.1));
  scene.add(new AmbientLight(new Color("#ffffff"), 0.25));
  const key = new DirectionalLight(new Color("#fff0da"), 2.4);
  key.position.set(3, 5, 2.5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 6;
  key.shadow.camera.left = key.shadow.camera.bottom = -2;
  key.shadow.camera.right = key.shadow.camera.top = 2;
  scene.add(key);
  const rim = new DirectionalLight(new Color("#9cc4ff"), 0.9);
  rim.position.set(-3, 2, -3);
  scene.add(rim);
  const holder = new Group();
  scene.add(holder);
  const ground = new Mesh(new PlaneGeometry(6, 6), new ShadowMaterial({ opacity: 0.32 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  const cam = new OrthographicCamera(-1, 1, 1, -1, 0.01, 50);
  const dir = new Vector3(1, 0.82, 1).normalize();
  const box = new Box3(),
    sphere = new Sphere();

  /** Tek ürün modeli (paylaşılan önbellek geometrisi, ortak malzeme). */
  function model(id: string) {
    const m = new Mesh(prefabGeometry(assets, id), woodMaterial(assets));
    m.castShadow = true;
    return m;
  }

  /** Grubu çizer ve yumuşatılarak küçültülmüş 2B tuval döndürür. */
  function draw(group: Group, outSize: number, zoom = ZOOM) {
    holder.clear();
    holder.add(group);
    box.setFromObject(group).getBoundingSphere(sphere);
    cam.position.copy(sphere.center).addScaledVector(dir, 10);
    cam.lookAt(sphere.center);
    const r = sphere.radius / zoom;
    cam.left = cam.bottom = -r;
    cam.right = cam.top = r;
    cam.updateProjectionMatrix();
    renderer.render(scene, cam);
    holder.clear();
    const out = document.createElement("canvas");
    out.width = out.height = outSize;
    const ctx = out.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(canvas, 0, 0, outSize, outSize);
    return out;
  }

  return { assets, model, draw };
}

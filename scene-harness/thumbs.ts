// Ürün ve ham madde küçük görselleri: oyundaki prefab modellerin (prefabs.ts) aynısı
// stüdyo ışığında, şeffaf zeminde çizilir. Çıktı `assets/products/*.png` (scripts/render-thumbs.mjs).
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
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from "three";
import { AssetManager } from "../src/engine/assets.ts";
import { prefabGeometry } from "../src/engine/prefabs.ts";
import { items } from "../src/production/catalog.ts";
import { woodMaterial } from "../src/engine/renderers.ts";

const SIZE = 768;
/** Çıktı boyutu (px): ağ ürünleri 176 px, dosya başına ≤ 25 KB hedefi. */
const OUT = 176;
const canvas = document.getElementById("scene") as HTMLCanvasElement;
canvas.width = canvas.height = SIZE;
const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(SIZE, SIZE, false);
renderer.outputColorSpace = SRGBColorSpace;
renderer.toneMapping = ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFSoftShadowMap;
renderer.setClearColor(new Color("#000000"), 0);
const assets = new AssetManager(false);

/** Kompozisyon: bir kimlik birden çok kopyayla (ör. tahta yığını) dizilebilir. */
const LAYOUT: Record<string, { id: string; at: [number, number, number]; rotY?: number }[]> = {
  chair: [{ id: "chair", at: [0, 0, 0], rotY: 0.35 }],
  table: [{ id: "table", at: [0, 0, 0], rotY: 0.2 }],
  shelf: [{ id: "shelf", at: [0, 0, 0], rotY: 0.3 }],
  // Tahta yığını: üç katlı, her katta üç kalas; katlar hafif kaydırılmış.
  board: Array.from({ length: 9 }, (_, i) => ({
    id: "board",
    at: [Math.floor(i / 3) * 0.06 - 0.06, Math.floor(i / 3) * 0.042, ((i % 3) - 1) * 0.165] as [number, number, number],
  })),
  kit: [
    { id: "kit", at: [-0.12, 0, 0.05], rotY: 0.3 },
    { id: "kit", at: [0.2, 0, -0.08], rotY: 0.1 },
    { id: "kit", at: [0.03, 0.18, -0.02], rotY: 0.5 },
  ],
  // Sanayi sektörleri: ürün ve ham madde (kimlik "sektör:product" -> dosya "sektör-product").
  ...Object.fromEntries(
    ["textile", "plastics", "food", "metal", "building", "electronics", "automotive"].flatMap((s) => [
      [s + "-product", [{ id: s + ":product", at: [0, 0, 0], rotY: 0.45 }]],
      [s + "-material", [{ id: s + ":material", at: [0, 0, 0], rotY: 0.35 }]],
    ]),
  ),
};

type Slot = { id: string; at: [number, number, number]; rotY?: number };
/** Ağ ürünü kompozisyonu: büyük parça tek, küçükler 2–4 kopya (kimlikten sabit yerleşim). */
function netLayout(id: string): Slot[] {
  const geo = prefabGeometry(assets, id);
  geo.computeBoundingBox();
  const size = geo.boundingBox!.getSize(new Vector3());
  const span = Math.max(size.x, size.z);
  const big = span > 0.9 || size.y > 0.9;
  if (big) return [{ id, at: [0, 0, 0], rotY: 0.4 }];
  const n = span > 0.55 ? 2 : span > 0.35 ? 3 : 4;
  const gap = span * 1.1 + 0.04;
  const spots: [number, number, number][] = [
    [0, 0, 0],
    [gap * 0.9, 0, -gap * 0.55],
    [-gap * 0.55, 0, gap * 0.9],
    [gap * 0.35, size.y * 0.9, gap * 0.1],
  ];
  return spots.slice(0, n).map((at, i) => ({ id, at, rotY: 0.35 + i * 0.5 }));
}
// Ağ ürünleri ve ham maddeleri: katalogdan otomatik (dosya assets/products/net/<id>.png).
const NET_IDS = Object.values(items)
  .filter((it) => it.store === "net")
  .map((it) => it.id);

export function render(name: string, outSize = OUT) {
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
  const group = new Group();
  for (const item of LAYOUT[name] ?? netLayout(name)) {
    const m = new Mesh(prefabGeometry(assets, item.id), woodMaterial(assets));
    m.position.set(...item.at);
    m.rotation.y = item.rotY ?? 0;
    m.castShadow = true;
    group.add(m);
  }
  if (name === "board") group.rotation.y = -0.5;
  scene.add(group);
  const ground = new Mesh(new PlaneGeometry(6, 6), new ShadowMaterial({ opacity: 0.32 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  // Kamera: oyundaki izometrik açıyla aynı yön; nesneye sığdırılır.
  const box = new Box3().setFromObject(group);
  const center = box.getCenter(new Vector3());
  const radius = box.getSize(new Vector3()).length() / 2;
  const cam = new OrthographicCamera(-radius, radius, radius, -radius, 0.01, 50);
  const dir = new Vector3(1, 0.82, 1).normalize();
  cam.position.copy(center).addScaledVector(dir, 10);
  cam.lookAt(center);
  const zoom = 1.12;
  cam.left = cam.bottom = -radius / zoom;
  cam.right = cam.top = radius / zoom;
  cam.updateProjectionMatrix();
  renderer.render(scene, cam);
  // Yüksek çözünürlükte çizilip yumuşatılarak küçültülür (kenar yumuşatma + küçük dosya).
  const out = document.createElement("canvas");
  out.width = out.height = outSize;
  const ctx = out.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(canvas, 0, 0, outSize, outSize);
  return out.toDataURL("image/png");
}

(window as unknown as { renderThumb: typeof render; thumbNames: string[] }).renderThumb = render;
(window as unknown as { thumbNames: string[] }).thumbNames = Object.keys(LAYOUT);
(window as unknown as { netThumbNames: string[] }).netThumbNames = NET_IDS;

// Ürün ve ham madde küçük görselleri: oyundaki prefab modellerin (prefabs.ts) aynısı
// ortak stüdyoda (studio.ts), şeffaf zeminde çizilir. Çıktı `assets/products/*.png` (scripts/render-thumbs.mjs).
import { Group } from "three";
import { items } from "../src/production/catalog.ts";
import { createStudio } from "./studio.ts";

const SIZE = 768;
/** Çıktı boyutu (px): ağ ürünleri 176 px, dosya başına ≤ 25 KB hedefi. */
const OUT = 176;
const studio = createStudio(document.getElementById("scene") as HTMLCanvasElement, SIZE);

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

// Ağ ürünleri ve ham maddeleri: katalogdan otomatik (dosya assets/products/net/<id>.png).
const NET_IDS = Object.values(items)
  .filter((it) => it.store === "net")
  .map((it) => it.id);

export function render(name: string, outSize = OUT) {
  const group = new Group();
  // Ağ ürünü: tek model, sabit yön; eski kompozisyonlar LAYOUT'ta kalır.
  for (const item of LAYOUT[name] ?? [{ id: name, at: [0, 0, 0] as [number, number, number], rotY: 0 }]) {
    const m = studio.model(item.id);
    m.position.set(...item.at);
    m.rotation.y = item.rotY ?? 0;
    group.add(m);
  }
  if (name === "board") group.rotation.y = -0.5;
  return studio.draw(group, outSize, LAYOUT[name] ? 1.12 : undefined).toDataURL("image/png");
}

(window as unknown as { renderThumb: typeof render; thumbNames: string[] }).renderThumb = render;
(window as unknown as { thumbNames: string[] }).thumbNames = Object.keys(LAYOUT);
(window as unknown as { netThumbNames: string[] }).netThumbNames = NET_IDS;

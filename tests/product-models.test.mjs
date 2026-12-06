// Ürün 3B modelleri (docs/PRODUCT_MODELS.md): kayıt tamlığı, sınırlar, bütçe, aşama dili, zorunlu parçalar.
import test from "node:test";
import assert from "node:assert/strict";
import { AssetManager } from "../src/engine/assets.ts";
import { partsToGeometry, prefabFor, prefabGeometry, prefabSignature } from "../src/engine/prefabs.ts";
import { PRODUCT_MODELS, productParts, stageOf } from "../src/engine/models/products/index.ts";
import { box, COL, withStage } from "../src/engine/models/products/kit.ts";
import { items } from "../src/production/catalog.ts";

const netItems = Object.values(items).filter((it) => it.store === "net");
/** Şu an uygulanmış modeller; Faz B ilerledikçe kendiliğinden genişler. */
const implemented = Object.keys(PRODUCT_MODELS);
const assets = new AssetManager(false);
const bounds = (id) => {
  const g = prefabGeometry(assets, id);
  g.computeBoundingBox();
  return { box: g.boundingBox, verts: g.getAttribute("position").count };
};
const bottom = (p) => p.at[1] - p.size[1] / 2;

test("(a) her ağ ürününün özel modeli var (Faz B tamamlanınca geçer)", () => {
  const missing = netItems.filter((it) => !Object.hasOwn(PRODUCT_MODELS, it.id)).map((it) => it.id);
  assert.deepEqual(missing, [], `${missing.length} model eksik`);
});

test("uygulanmış modeller katalogda bir ağ ürününe karşılık gelir ve prefabFor modele bağlanır", () => {
  assert.ok(implemented.length >= 3);
  for (const id of implemented) {
    assert.ok(netItems.some((it) => it.id === id), id + " katalogda ağ ürünü değil");
    assert.equal(prefabFor(id).model, id, id);
  }
});

test("(b) sınırlar: x,z ≤ 1.1, y ≤ 1.1, en büyük kenar ≥ 0.22, taban y=0, merkez ±0.06", () => {
  for (const id of implemented) {
    const { box: b } = bounds(id);
    const s = b.getSize(b.max.clone());
    assert.ok(s.x <= 1.1 && s.z <= 1.1 && s.y <= 1.1, `${id} boyut ${s.x.toFixed(2)}x${s.y.toFixed(2)}x${s.z.toFixed(2)}`);
    assert.ok(Math.max(s.x, s.y, s.z) >= 0.22, id + " çok küçük");
    assert.ok(b.min.y >= -0.001, id + " zeminin altında " + b.min.y);
    assert.ok(Math.abs((b.min.x + b.max.x) / 2) <= 0.06 && Math.abs((b.min.z + b.max.z) / 2) <= 0.06, id + " merkezde değil");
  }
});

test("(c) bütçe: ≤ 60 parça ve ≤ 4000 köşe", () => {
  for (const id of implemented) {
    assert.ok(productParts(id).length <= 60, `${id} ${productParts(id).length} parça`);
    assert.ok(bounds(id).verts <= 4000, `${id} ${bounds(id).verts} köşe`);
  }
});

test("(d) aşama: raw palet, semi tepsi, final tabansız", () => {
  for (const id of implemented) {
    const parts = productParts(id);
    const stage = stageOf(id);
    // Taban parçaları rengiyle değil `tag` ile (pallet/tray) ayırt edilir; katalog renkleri taban renkleriyle çakışabilir.
    const isBase = (p) => p.tag === "pallet" || p.tag === "tray";
    if (stage === "raw") assert.ok(parts.some((p) => p.tag === "pallet" && p.color === COL.palletWood && bottom(p) < 0.08), id + " palet yok");
    else if (stage === "semi") assert.ok(parts.some((p) => p.tag === "tray" && p.color === COL.tray && bottom(p) < 0.04), id + " tepsi yok");
    else assert.ok(!parts.some(isBase), id + " nihai ürün tabanlı");
    if (stage === "raw") assert.ok(!parts.some((p) => p.tag === "tray"), id + " hammaddede tepsi var");
    if (stage === "semi") assert.ok(!parts.some((p) => p.tag === "pallet"), id + " yarı mamulde palet var");
  }
});

test("withStage: raw ahşap palet, semi çelik tepsi ekler ve parçaları kaldırır; final değişmez", () => {
  const parts = [box([0.4, 0.2, 0.3], [0.1, 0.1, 0], "#888888"), box([0.1, 0.1, 0.5], [0, 0.05, 0], "#777777", { rot: [0, 0.8, 0] })];
  assert.equal(withStage("final", parts), parts);
  const raw = withStage("raw", parts);
  assert.equal(raw.filter((p) => p.color === COL.palletDark).length, 3);
  assert.equal(raw.filter((p) => p.color === COL.palletWood).length, 5);
  assert.ok(raw.every((p) => p.color.startsWith("#")));
  const semi = withStage("semi", parts);
  assert.ok(semi.some((p) => p.color === COL.tray) && semi.some((p) => p.color === COL.trayMark));
  for (const out of [raw, semi]) {
    const rest = out.filter((p) => parts.some((q) => q.color === p.color));
    assert.equal(rest.length, 2);
    assert.ok(rest.every((p) => bottom(p) >= 0.017), "parçalar tabanın üstüne çıkar");
    const wood = out.filter((p) => p.tile === "wood" || p.tile === "steel");
    assert.ok(wood.length > 0);
    for (const p of out) assert.ok(p.size[0] <= 1.1 && p.size[2] <= 1.1);
  }
  const big = withStage("raw", [box([1.4, 0.3, 1.4], [0, 0.15, 0], "#999999")]);
  assert.ok(Math.max(...big.filter((p) => p.color === COL.palletWood).map((p) => p.size[2])) <= 1.1, "taban 1.1 ile sınırlı");
});

test("(e) zorunlu parçalar (tag)", () => {
  const need = {
    yatak: ["mattress", "base", "headboard"],
    "ic-kapi": ["frame", "leaf", "handle"],
    "ofis-koltugu": ["casters", "gasLift", "seat", "backrest", "armrest"],
  };
  for (const [id, tags] of Object.entries(need)) {
    const have = new Set(productParts(id).map((p) => p.tag));
    for (const t of tags) assert.ok(have.has(t), `${id}: ${t} yok`);
  }
});

test("(f) uygulanmış modellerin imzaları birbirinden farklı", () => {
  const seen = new Map();
  for (const id of implemented) {
    const sig = prefabSignature(id);
    assert.ok(!seen.has(sig), `${id} ile ${seen.get(sig)} aynı model`);
    seen.set(sig, id);
  }
});

test("ilkeller: cone/sph/tor birim sınır kutusu, önbellek anahtarı ve parça başına atlas döşemesi", () => {
  const a = new AssetManager(false);
  const size = (g) => {
    g.computeBoundingBox();
    return g.boundingBox.getSize(g.boundingBox.max.clone());
  };
  for (const g of [a.cone(0.4), a.sphere(), a.torus(0.25), a.torus(0.5)]) {
    const s = size(g);
    for (const k of [s.x, s.y, s.z]) assert.ok(Math.abs(k - 1) < 0.02, `birim değil ${k}`);
  }
  assert.equal(a.cone(0.31), a.cone(0.3));
  assert.notEqual(a.cone(0.3), a.cone(0.5));
  assert.equal(a.torus(0.26), a.torus(0.25));
  // Atlas: steel = indeks 2 (sol-üst), wood = indeks 1 (sağ-alt); parça döşemesi yoksa prefab döşemesi (wood).
  const geo = partsToGeometry(a, [
    { shape: "box", size: [1, 1, 1], at: [0, 0, 0], color: "#ffffff", tile: "steel" },
    { shape: "sph", size: [1, 1, 1], at: [2, 0, 0], color: "#ffffff" },
  ], "wood");
  const uv = geo.getAttribute("uv");
  const first = [uv.getX(0), uv.getY(0)];
  const last = [uv.getX(uv.count - 1), uv.getY(uv.count - 1)];
  assert.ok(first[0] < 0.5 && first[1] >= 0.5, "steel döşemesi (sol-üst)");
  assert.ok(last[0] >= 0.5 && last[1] < 0.5, "wood döşemesi (sağ-alt)");
  a.dispose();
});

test("modelli ürünün katalog ailesi geriye dönük uyum için arketip olarak kalır", () => {
  for (const id of implemented) assert.equal(prefabFor(id).archetype, items[id].family, id);
});

// Üretim ağı görselleri: her ürün/ham madde için ayırt edilebilir prefab, küçük görsel dosyası,
// görsel kaydı ve 3B bağlama (snapshot.lines, sanayi parseli bandı). Ekonomiye yazmaz.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { ARCHETYPES, prefabFor, prefabGeometry, prefabSignature, PREFABS } from "../src/engine/prefabs.ts";
import { PRODUCT_MODELS } from "../src/engine/models/products/index.ts";
import { AssetManager } from "../src/engine/assets.ts";
import { FactoryScene } from "../src/engine/factoryScene.ts";
import { items, machines, recipeIds } from "../src/production/catalog.ts";
import { emptyNet } from "../src/production/engine.ts";
import { lineActive, lineProgress, snapshot } from "../src/game/factoryState.ts";
import { advance, initial, products, MAX_STAFF } from "../src/workshop.ts";

const netItems = Object.values(items).filter((it) => it.store === "net");
const file = (id) => new URL(`../assets/products/net/${id}.png`, import.meta.url);

test("her katalog ürünü için prefabFor geçerli arketip döndürür", () => {
  for (const it of Object.values(items)) {
    const p = prefabFor(it.id);
    assert.ok(Object.hasOwn(ARCHETYPES, p.archetype), it.id);
    for (const key of ["main", "dark", "accent"]) assert.match(p.palette[key], /^#[0-9a-f]{6}$|^hsl\(/i, it.id + ":" + key);
    if (it.store === "net") {
      // Özel modeli olanlar modele bağlanır; diğerleri ailesinin arketipiyle çizilir.
      if (Object.hasOwn(PRODUCT_MODELS, it.id)) assert.equal(p.model, it.id, it.id + " özel modeli");
      else assert.equal(p.archetype, it.family, it.id + " ailesinin arketipi");
    }
  }
});

test("mevcut prefab kimlikleri değişmedi", () => {
  for (const id of ["chair", "table", "shelf", "board", "kit", "textile:product", "automotive:material"]) {
    assert.equal(prefabFor(id), PREFABS[id], id);
  }
  assert.equal(prefabFor("chair").archetype, "chair");
  assert.equal(prefabFor("board").archetype, "plank");
  assert.equal(prefabFor("kit").archetype, "kitBox");
});

test("ağ ürünlerinin en az %95'i ayırt edilebilir imzaya sahip", () => {
  const seen = new Map();
  for (const it of netItems) seen.set(prefabSignature(it.id), it.id);
  assert.ok(seen.size / netItems.length >= 0.95, `ayırt edilebilir: ${seen.size}/${netItems.length}`);
  // Aynı aileden ve aynı renkli ürünler de birbirinden ayrılır.
  const same = netItems.filter((it) => it.family === "coil" && it.color === "#b87333");
  assert.ok(same.length >= 2);
  assert.notEqual(prefabSignature(same[0].id), prefabSignature(same[1].id));
  // Kimlikten deterministik.
  assert.equal(prefabSignature("denim"), prefabSignature("denim"));
});

test("prefab geometrisi önbellekten paylaşılır ve her ağ ürünü çizilebilir", () => {
  const assets = new AssetManager(false);
  for (const it of netItems) {
    const g = prefabGeometry(assets, it.id);
    assert.ok(g.getAttribute("position").count >= 24, it.id);
    assert.equal(prefabGeometry(assets, it.id), g);
  }
  assets.dispose();
  assert.deepEqual(assets.stats(), { geometries: 0, materials: 0, textures: 0, extra: 0 });
});

test("her ağ ürünü için küçük görsel dosyası var ve ≤ 40 KB", () => {
  let total = 0;
  for (const it of netItems) {
    assert.ok(existsSync(file(it.id)), it.id + ".png yok");
    const size = statSync(file(it.id)).size;
    assert.ok(size > 500 && size <= 40 * 1024, `${it.id}.png ${size} B`);
    total += size;
    assert.equal(readFileSync(file(it.id)).subarray(1, 4).toString(), "PNG");
  }
  assert.ok(total > 0);
});

test("productArt.ts bütün ağ kimliklerini kapsar; eski sanayi kimlikleri takma adla bağlı", () => {
  const art = readFileSync(new URL("../src/design/productArt.ts", import.meta.url), "utf8");
  for (const it of netItems)
    assert.ok(art.includes(`"${it.id}": require("../../assets/products/net/${it.id}.png")`), it.id + " kayıtta yok");
  const comp = readFileSync(new URL("../src/design/components.tsx", import.meta.url), "utf8");
  assert.ok(comp.includes("...NET_ART"));
  for (const [alias, id] of Object.entries({
    "kumas-topu": "textile:product",
    kasa: "plastics:product",
    "un-cuvali": "food:product",
    "baglanti-plakasi": "metal:product",
    "yapi-blogu": "building:product",
    "kontrol-karti": "electronics:product",
    "mil-yatagi": "automotive:product",
  })) {
    assert.ok(comp.includes(`${/^[a-z]+$/.test(alias) ? alias : `"${alias}"`}: "${id}"`), alias);
    assert.ok(!netItems.some((it) => it.id === alias), alias + " ağ kimliğiyle çakışmaz");
  }
});

/** Elle kurulan ağ kaydı: gerçek komut gerekmez; yalnız görünüm okunur. */
function withLine(item, start, ready, extra = {}) {
  const g = initial(0);
  const machine = items[item].recipe.machine;
  g.net = {
    ...emptyNet(),
    lines: [
      {
        id: "L1", machine, tier: 1, mods: {}, wear: 120, frac: 0, runs: 0, item: "",
        jobs: start === null ? [] : [{ item, lots: 1, start, ready, wip: 0, paid: 0, q: 70, parts: [] }],
        ...extra,
      },
    ],
  };
  return g;
}

test("snapshot ağ olmadan ve bozuk ağ verisiyle çökmez", () => {
  const g = initial(0);
  delete g.net;
  assert.deepEqual(snapshot(g).lines, []);
  for (const bad of [null, 5, "x", [], { lines: 7 }, { lines: [null, 3, "a", {}, { machine: 4 }, { machine: "yok" }] },
    { lines: [{ machine: Object.keys(machines)[0], jobs: "x", item: 9, wear: "a" }] },
    { lines: [{ machine: Object.keys(machines)[0], jobs: [null, 5], item: "yok-urun", wear: NaN }] }]) {
    const h = initial(0);
    h.net = bad;
    const lines = snapshot(h).lines;
    assert.ok(Array.isArray(lines));
    for (const l of lines) {
      assert.equal(l.running, false);
      assert.equal(l.item, "");
      assert.ok(Number.isFinite(l.wear));
    }
  }
});

test("snapshot aktif hat ürününü raporlar; now ile aktiflik ve ilerleme", () => {
  const item = "ham-bez";
  const g = withLine(item, 1000, 5000);
  const [l] = snapshot(g).lines;
  assert.equal(l.item, item);
  assert.equal(l.branch, items[item].branch);
  assert.equal(l.machine, items[item].recipe.machine);
  assert.equal(l.running, true);
  assert.equal(l.queue, 1);
  assert.equal(l.wear, 120);
  assert.equal(l.startedAt, 1000);
  assert.equal(l.readyAt, 5000);
  assert.equal(lineActive(l, 500), false);
  assert.equal(lineActive(l, 3000), true);
  assert.equal(lineActive(l, 5000), false);
  assert.equal(lineProgress(l, 3000), 0.5);
  assert.equal(lineProgress(l, 9000), 1);
  // İş yoksa son ürün raporlanır, çalışmıyor.
  const idle = snapshot(withLine(item, null, 0, { item })).lines[0];
  assert.equal(idle.item, item);
  assert.equal(idle.running, false);
  assert.equal(lineActive(idle, 3000), false);
  // Salt okunur: kayıt değişmez.
  const before = JSON.stringify(g.net);
  snapshot(g);
  assert.equal(JSON.stringify(g.net), before);
  assert.ok(recipeIds.includes(item));
});

test("sanayi parseli bandı ağ hattının gerçek ürününü gösterir, hat durunca uyur", async () => {
  const item = "ham-bez";
  let g = initial(0);
  for (const cmd of ["buy", "assign", "start"]) g = advance(g, cmd, 0);
  g = advance(g, "finish", g.ready);
  g = advance(g, "sell", g.last, 10);
  g = advance(g, "plantBuy", g.last, { sector: "textile" });
  let now = g.last;
  const run = withLine(item, now - 1000, now + 60_000);
  g.net = run.net;
  const scene = new FactoryScene({ tier: "MEDIUM", products, maxStaff: MAX_STAFF, clock: () => now, hour: () => 12 });
  scene.apply(snapshot(g));
  await scene.loaded();
  scene.apply(snapshot(g));
  const site = scene.district.site("textile");
  assert.ok(site.ready);
  scene.update(16, 16);
  assert.equal(site.phase, "running", "ağ hattı çalışırken makine çalışır");
  const [belt] = site.instanced;
  assert.equal(belt.geometry, prefabGeometry(scene.assets, item), "bant ürünü paylaşılan önbellek geometrisi");
  // Ağ kaydı yokken eski sektör ürünü.
  delete g.net;
  scene.apply(snapshot(g));
  assert.equal(belt.geometry, prefabGeometry(scene.assets, "textile:product"));
  // Hat bitince uyku.
  g.net = withLine(item, now - 61_000, now - 1000).net;
  now += 1000;
  scene.apply(snapshot(g));
  scene.update(32, 16);
  assert.equal(site.phase, "idle");
  scene.dispose();
  assert.deepEqual(scene.assets.stats(), { geometries: 0, materials: 0, textures: 0, extra: 0 });
});

test("mobilya atölyesi bandı: atölye işi yokken mobilya hattı ürünü akar", async () => {
  const item = "ahsap-kaplama";
  const g = withLine(item, 0, 60_000);
  const now = 30_000;
  const scene = new FactoryScene({ tier: "LOW", products, maxStaff: MAX_STAFF, clock: () => now, hour: () => 12 });
  scene.apply(snapshot(g));
  await scene.loaded();
  const belt = scene.netBeltMesh;
  assert.equal(belt.count > 0, true);
  assert.equal(belt.geometry, prefabGeometry(scene.assets, item));
  assert.equal(scene.update(16, 16), true, "bant akarken sahne uyanık");
  const idle = initial(0);
  scene.apply(snapshot(idle));
  assert.equal(belt.count, 0);
  scene.dispose();
  assert.deepEqual(scene.assets.stats(), { geometries: 0, materials: 0, textures: 0, extra: 0 });
});

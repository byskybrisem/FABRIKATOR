import { Buffer } from "node:buffer";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Matrix4, Vector3 } from "three";
import { CameraController } from "../src/engine/camera.ts";
import { InteractionController, TAP_SLOP } from "../src/engine/interaction.ts";
import { FrameGovernor, pickTier, PROFILES } from "../src/engine/quality.ts";
import { AssetManager, mergeParts, atlasPixels, ATLAS_SIZE } from "../src/engine/assets.ts";
import { PREFABS, prefabFor, prefabGeometry, ARCHETYPES } from "../src/engine/prefabs.ts";
import { FactoryScene, PLOTS } from "../src/engine/factoryScene.ts";
import { LAYOUT, CAPS } from "../src/engine/renderers.ts";
import { keyTintMix, luxuryStyle, MAX_ACCENT_LIGHTS, MAX_DECOR_DRAWS } from "../src/engine/luxury.ts";
import { CLASS_SPECS, classMaterial } from "../src/engine/models/materials.ts";
import { floorPixels, signPixels } from "../src/engine/world/luxury.ts";
import { snapshot } from "../src/game/factoryState.ts";
import { describe as describeHit } from "../src/game/selection.ts";
import { advance, initial, products, MAX_STAFF, catalog } from "../src/workshop.ts";

const camera = () =>
  new CameraController({ fitWidth: 20, bounds: { minX: -6, maxX: 6, minZ: -6, maxZ: 6 } });

test("kamera: kaydırmada parmağın altındaki zemin noktası sabit kalır", () => {
  const c = camera();
  c.resize(390, 460);
  const before = c.groundAt(0.2, -0.1);
  c.pan(0.2, -0.1, -0.1, 0.15);
  const after = c.groundAt(-0.1, 0.15);
  assert.ok(before.distanceTo(after) < 1e-6);
});

test("kamera: iki parmak yakınlaştırma sınırlıdır ve odak noktası kaymaz", () => {
  const c = camera();
  c.resize(390, 460);
  const focus = c.groundAt(0.3, 0.3);
  c.pinch(1.5, 0.3, 0.3);
  assert.ok(c.zoom > 1.49 && c.zoom < 1.51);
  assert.ok(c.groundAt(0.3, 0.3).distanceTo(focus) < 1e-6);
  c.pinch(100, 0, 0);
  assert.equal(c.zoom, c.maxZoom);
  c.pinch(0.0001, 0, 0);
  assert.equal(c.zoom, c.minZoom);
});

test("kamera: sınırlar, atalet, odaklanma ve açılış geçişi", () => {
  const c = camera();
  c.resize(390, 460);
  for (let i = 0; i < 40; i++) c.pan(0, 0, 0.9, 0.9);
  const t = c.target;
  assert.ok(t.x >= -6 && t.x <= 6 && t.z >= -6 && t.z <= 6);
  c.reset(10, 0);
  c.update(100, 16);
  c.pan(0, 0, 0.05, 0, 16);
  c.release();
  assert.ok(c.animating);
  let now = 0;
  while (c.animating && now < 10000) c.update((now += 16), 16);
  assert.ok(!c.animating, "atalet durmalı");
  c.focus(LAYOUT.machine.x, LAYOUT.machine.z, 2, 500, 0);
  c.update(250, 16);
  c.update(600, 16);
  for (const [a, b] of [[c.target.x, LAYOUT.machine.x], [c.target.z, LAYOUT.machine.z], [c.zoom, 2]])
    assert.ok(Math.abs(a - b) < 1e-9, a + " ≠ " + b);
  c.intro(0, 1000);
  assert.equal(c.zoom, c.minZoom);
  c.update(1000, 16);
  assert.equal(c.zoom, 1);
  assert.equal(c.update(1100, 16), false, "geçiş bitince kamera uyur");
});

test("etkileşim: dokunma seçer, sürükleme seçmez, iki parmak yakınlaştırır", () => {
  const c = camera();
  c.resize(400, 400);
  const picks = [];
  const i = new InteractionController(c, (x, y) => ({ kind: "machine", id: "m", x, z: y }), (h) => picks.push(h));
  i.setViewport(400, 400);
  i.begin([{ id: 1, x: 200, y: 200 }], 0);
  i.move([{ id: 1, x: 203, y: 201 }], 50);
  i.end([], 120);
  assert.equal(picks.length, 1);
  assert.deepEqual([picks[0].x, picks[0].z], [0, 0]);
  const start = c.target;
  i.begin([{ id: 1, x: 200, y: 200 }], 200);
  i.move([{ id: 1, x: 200 + TAP_SLOP + 30, y: 200 }], 230);
  i.move([{ id: 1, x: 300, y: 260 }], 260);
  i.end([], 280);
  assert.equal(picks.length, 1, "sürükleme seçim değildir");
  assert.notDeepEqual(c.target, start);
  const zoom = c.zoom;
  i.begin([{ id: 1, x: 150, y: 200 }, { id: 2, x: 250, y: 200 }], 400);
  i.move([{ id: 1, x: 100, y: 200 }, { id: 2, x: 300, y: 200 }], 420);
  i.end([], 440);
  assert.ok(c.zoom > zoom * 1.9);
  assert.equal(picks.length, 1);
});

test("kalite: cihaz tahmini, kare sınırı ve ölçüme dayalı düşürme", () => {
  assert.equal(pickTier({ platform: "ios", osVersion: 18, pixelRatio: 3, shortSide: 402 }), "HIGH");
  assert.equal(pickTier({ platform: "ios", osVersion: 16, pixelRatio: 2, shortSide: 375 }), "MEDIUM");
  assert.equal(pickTier({ platform: "android", osVersion: 26, pixelRatio: 2, shortSide: 360 }), "LOW");
  assert.equal(pickTier({ platform: "ios", osVersion: 18, pixelRatio: 3, shortSide: 402, lowPower: true }), "LOW");
  assert.deepEqual([PROFILES.LOW.fps, PROFILES.MEDIUM.fps, PROFILES.HIGH.fps], [30, 30, 60]);
  assert.equal(PROFILES.LOW.shadows, false);
  const g = new FrameGovernor("HIGH", 1000);
  assert.equal(g.due(0, 10), false);
  assert.equal(g.due(0, 16), true);
  let t = 0,
    down;
  // 25 fps, her kare 30 ms: HIGH (60) hedefinin altında.
  for (let i = 0; i < 80 && !down; i++) down = g.record((t += 40), 30);
  assert.equal(down, "MEDIUM");
  // Seyrek kareler (boş sahne) karar vermez.
  const idle = new FrameGovernor("MEDIUM", 100);
  for (let i = 0; i < 50; i++) assert.equal(idle.record(i * 5000, 50), undefined);
  // LOW en alt kademe.
  const low = new FrameGovernor("LOW", 10);
  for (let i = 0; i < 200; i++) assert.equal(low.record(i * 100, 90), undefined);
});

test("prefab: her ürün ve malzemenin modeli var, kopyalar tek geometriyi paylaşır", () => {
  for (const p of products) assert.ok(PREFABS[p], p + " modeli yok");
  assert.equal(prefabFor("yeni-urun").archetype, "crate");
  const a = new AssetManager();
  const g1 = prefabGeometry(a, "chair");
  assert.equal(prefabGeometry(a, "chair"), g1);
  assert.ok(g1.getAttribute("color"));
  // 100+ ürün: tanım dışı kimlikler de geometri üretir ve önbelleğe girer.
  for (let i = 0; i < 120; i++) prefabGeometry(a, "urun-" + i);
  assert.ok(a.stats().geometries >= 121);
  for (const [name, make] of Object.entries(ARCHETYPES))
    assert.ok(make({}, { main: "#fff", dark: "#000", accent: "#888" }).length > 0, name);
  a.dispose();
  assert.deepEqual(a.stats(), { geometries: 0, materials: 0, textures: 0, extra: 0 });
});

test("atlas ve birleştirme: deterministik doku, parça birleştirme köşe sayısı", () => {
  assert.deepEqual(atlasPixels(32), atlasPixels(32));
  assert.equal(atlasPixels().length, ATLAS_SIZE * ATLAS_SIZE * 4);
  const a = new AssetManager();
  const merged = mergeParts([
    { geometry: a.box, matrix: new Matrix4(), color: "#ff0000" },
    { geometry: a.box, matrix: new Matrix4().makeTranslation(2, 0, 0), color: "#00ff00" },
  ]);
  assert.equal(merged.getAttribute("position").count, 72);
  assert.ok(merged.boundingBox.max.x > 2.4);
  merged.dispose();
  a.dispose();
});

test("varlık kaydı: her kayıt lisanslı, türü geçerli, prefab kimliği mevcut", () => {
  const m = JSON.parse(readFileSync(new URL("../assets/3d/manifest.json", import.meta.url), "utf8"));
  const ids = new Set();
  for (const a of m.assets) {
    assert.ok(m.kinds.includes(a.kind), a.id + " türü");
    assert.ok(m.licenses[a.license], a.id + " lisansı");
    assert.ok(a.prefab || a.module, a.id + " kaynağı");
    if (a.prefab) assert.ok(PREFABS[a.prefab], a.id + " prefab");
    assert.ok(!ids.has(a.id), a.id + " tekrar");
    ids.add(a.id);
  }
  for (const p of products) assert.ok(ids.has(p), p + " kayıtta yok");
});

function running() {
  let t = 1_000_000,
    g = initial(t);
  for (const [c, a] of [["buy", 2], ["hire"], ["assign"], ["assign"], ["start", 1]]) g = advance(g, c, (t += 10), a);
  return g;
}
const sceneFor = (tier, clock) =>
  new FactoryScene({ tier, products, maxStaff: MAX_STAFF, clock });

test("sahne: gerçek üretim durumu bandı, makineyi ve depoyu sürer", () => {
  const g = running();
  const s = snapshot(g);
  let now = s.startedAt;
  const scene = sceneFor("MEDIUM", () => now);
  scene.camera.resize(390, 460);
  scene.apply(s);
  assert.equal(scene.update(0, 16), true, "üretim sürerken kare istenir");
  const items = () => {
    let n = 0, xs = [];
    scene.scene.traverse((o) => {
      if (!o.isInstancedMesh || !o.count) return;
      const m = new Matrix4();
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m);
        const p = new Vector3().setFromMatrixPosition(m);
        if (Math.abs(p.z - LAYOUT.belt.z) < 0.01 && Math.abs(p.y - LAYOUT.belt.y) < 0.01) {
          n++;
          xs.push(p.x);
        }
      }
    });
    return { n, xs };
  };
  const first = items();
  assert.ok(first.n >= 2, "bantta ürün olmalı");
  now = (s.startedAt + s.readyAt) / 2;
  scene.update(16, 16);
  const mid = items();
  assert.notDeepEqual(mid.xs, first.xs, "ürünler bantta ilerler");
  // Üretim bitti: kayıt güncellenince bant boşalır, depo dolar, animasyon durur.
  const done = advance(g, "finish", g.ready);
  scene.apply(snapshot(done));
  assert.equal(items().n, 0);
  let stored = 0;
  scene.scene.traverse((o) => {
    if (o.isInstancedMesh && Math.abs(o.position.x) < 1e-9) {
      const m = new Matrix4();
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m);
        if (Math.abs(new Vector3().setFromMatrixPosition(m).x - LAYOUT.racks[0].x) < 0.01) stored++;
      }
    }
  });
  assert.equal(stored, Math.min(CAPS.rack, done.goods.chair.qty));
  let frames = 0;
  while (scene.update(100 + frames * 16, 16) && frames < 400) frames++;
  assert.ok(frames < 400, "boşta sahne uyumalı (çizim durur)");
  scene.dispose();
});

test("sahne: arızalı hat kırmızı ikaz ve duman; seçim ve odak", () => {
  const g = { ...structuredClone(running()), plants: { textile: { wear: 10, technology: 1, queue: 0 } } };
  const scene = sceneFor("HIGH", () => 0);
  scene.camera.resize(390, 460);
  scene.apply(snapshot(g));
  assert.equal(scene.snapshot.status, "running", "atölye hattı çalışmaya devam eder");
  assert.equal(scene.snapshot.faults, 1);
  assert.equal(scene.update(0, 16), true);
  // Makinenin ekrandaki konumuna dokunma onu seçer.
  const p = new Vector3(LAYOUT.machine.x, 1, LAYOUT.machine.z).project(scene.camera.camera);
  const hit = scene.pick(p.x, p.y);
  assert.equal(hit?.kind, "machine");
  scene.select(hit, 0);
  let t = 0;
  while (scene.camera.animating && t < 3000) scene.update((t += 16), 16);
  assert.ok(Math.abs(scene.camera.target.x - LAYOUT.machine.x) < 1e-6);
  scene.camera.reset(1, t);
  scene.update(t + 10, 16);
  // Sanayi parseli bölge haritasında: kamera parsele gider, dokunma hattı seçer.
  scene.camera.focus(PLOTS.textile[0] + 1.2, PLOTS.textile[1] - 1, 1, 1, t + 20);
  scene.update(t + 40, 16);
  const q = new Vector3(PLOTS.textile[0] + 1.2, 1.5, PLOTS.textile[1] - 1).project(scene.camera.camera);
  assert.equal(scene.pick(q.x, q.y)?.kind, "plant");
  assert.match(describeHit({ kind: "plant", id: "textile" }, g, 0).lines[0][1], /Arızalı/);
  assert.match(describeHit({ kind: "machine", id: "workshop" }, running(), 0).title, /makine/);
  scene.dispose();
});

test("sahne: kalite profilleri gölge, parçacık ve ayrıntıyı değiştirir; temizlik eksiksiz", () => {
  const count = (tier) => {
    const scene = sceneFor(tier, () => 0);
    scene.apply(snapshot(running()));
    let shadows = 0,
      meshes = 0;
    scene.scene.traverse((o) => {
      if (o.isMesh) meshes++;
      if (o.castShadow) shadows++;
    });
    const r = { shadows, meshes, particles: scene.scene.children.find((o) => o.isPoints).geometry.getAttribute("position").count, stats: scene.assets.stats() };
    scene.dispose();
    assert.deepEqual(scene.assets.stats(), { geometries: 0, materials: 0, textures: 0, extra: 0 });
    assert.equal(scene.scene.children.length, 0);
    return r;
  };
  const low = count("LOW"),
    mid = count("MEDIUM"),
    high = count("HIGH");
  assert.equal(low.shadows, 0);
  assert.ok(mid.shadows > 0 && high.shadows > 0);
  assert.ok(low.particles < mid.particles && mid.particles < high.particles);
  assert.ok(low.meshes <= high.meshes);
  // Sahne binlerce satırlık durumdan bağımsız: geometri sayısı sabit (instancing).
  assert.ok(high.stats.geometries < 40, "geometri sayısı: " + high.stats.geometries);
});

test("çok ürün: her katalog ürünü depoda ve bantta çizilebilir", () => {
  for (const p of products) assert.ok(catalog[p] && PREFABS[p]);
});

/** En küçük GLB: tek üçgen (Blender dışa aktarımının biçimi). */
function triangleGLB() {
  const bin = Buffer.alloc(36);
  [0, 0, 0, 1, 0, 0, 0, 1, 0].forEach((v, i) => bin.writeFloatLE(v, i * 4));
  const json = {
    asset: { version: "2.0", generator: "fabrikator-test" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name: "parca" }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: "VEC3", min: [0, 0, 0], max: [1, 1, 0] }],
    bufferViews: [{ buffer: 0, byteLength: 36 }],
    buffers: [{ byteLength: 36 }],
  };
  let text = Buffer.from(JSON.stringify(json));
  text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)]);
  const header = Buffer.alloc(12);
  const total = 12 + 8 + text.length + 8 + bin.length;
  header.write("glTF", 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(total, 8);
  const chunk = (data, type) => {
    const h = Buffer.alloc(8);
    h.writeUInt32LE(data.length, 0);
    h.writeUInt32LE(type, 4);
    return Buffer.concat([h, data]);
  };
  const out = Buffer.concat([header, chunk(text, 0x4e4f534a), chunk(bin, 0x004e4942)]);
  return out.buffer.slice(out.byteOffset, out.byteOffset + out.length);
}

test("GLB yükleme: Blender biçimindeki model çözülür, kaynakları yöneticide temizlenir", async () => {
  const { parseGLB } = await import("../src/engine/gltf.ts");
  const a = new AssetManager();
  const gltf = await parseGLB(a, triangleGLB());
  const mesh = gltf.scene.getObjectByName("parca");
  assert.equal(mesh.geometry.getAttribute("position").count, 3);
  assert.ok(a.stats().extra >= 2);
  a.dispose();
  assert.equal(a.stats().extra, 0);
});

// ---------- Lüks Fabrika görünümü (kozmetik) ----------

const withOwned = (g, owned) => ({ ...structuredClone(g), owned });

test("lüks: snapshot.luxury yalnız owned listesindeki 'luxury'den gelir; başka alan değişmez", () => {
  const g = running();
  const base = snapshot(g);
  assert.equal(base.luxury, false, "yeni oyunda lüks yok");
  assert.equal(snapshot(withOwned(g, ["production"])).luxury, false);
  assert.equal(snapshot(withOwned(g, ["luxury"])).luxury, true);
  assert.equal(snapshot(withOwned(g, ["production", "luxury", "empire"])).luxury, true);
  assert.equal(snapshot({ ...g, owned: undefined }).luxury, false, "alan yoksa güvenli");
  assert.equal(snapshot({ ...g, owned: "luxury" }).luxury, false, "bozuk kayıt sahneyi düşürmez");
  const { luxury, ...rest } = snapshot(withOwned(g, ["luxury"]));
  const { luxury: off, ...restOff } = base;
  assert.deepEqual(rest, restOff, "görünüm bayrağı oyun durumunu değiştirmez");
});

test("lüks: bayrak -> malzeme/ışık parametre seçimi (saf işlev) ve kalite bütçeleri", () => {
  for (const tier of ["LOW", "MEDIUM", "HIGH"]) {
    const off = luxuryStyle(false, tier);
    assert.deepEqual([off.on, off.brass, off.floor, off.accentLights, off.glow, off.decor], [false, null, null, 0, false, false]);
    assert.equal(keyTintMix(off, 0), 0, "kapalıyken ışık tonu karışmaz");
  }
  const low = luxuryStyle(true, "LOW"),
    mid = luxuryStyle(true, "MEDIUM"),
    high = luxuryStyle(true, "HIGH");
  // LOW: pahalı etki yok; yalnız renk/doku farkı.
  assert.equal(low.pbr, false);
  assert.equal(low.accentLights, 0);
  assert.equal(low.glow, false);
  assert.equal(low.floor.metalness, 0);
  assert.ok(low.brass && low.decor && low.key.mix > 0, "LOW'da pirinç rengi, süs ve altın ışık tonu var");
  // MEDIUM: parlak zemin ve metalik pirinç, ek ışık yok. HIGH: sınırlı ek lamba.
  assert.ok(mid.pbr && mid.floor.roughness < 0.3 && mid.floor.metalness > 0.2);
  assert.ok(mid.brass.metalness > 0.8 && mid.brass.roughness < CLASS_SPECS.metal.rough + 0.1);
  assert.equal(mid.accentLights, 0);
  assert.equal(high.accentLights, MAX_ACCENT_LIGHTS);
  assert.ok(high.accentLights <= PROFILES.HIGH.extraLights * 2 && PROFILES.MEDIUM.extraLights === false);
  // Anahtar ışık tonu: gündüz tam, gece ay ışığına bırakır, sınırlı.
  assert.ok(keyTintMix(mid, 0) > 0 && keyTintMix(mid, 1) === 0);
  assert.ok(keyTintMix(mid, 0.5) < keyTintMix(mid, 0) && keyTintMix(mid, -3) === keyTintMix(mid, 0));
  // Doku üreticileri deterministik ve boyutlu.
  assert.deepEqual(floorPixels(), floorPixels());
  const sp = signPixels();
  assert.equal(sp.px.length, sp.w * sp.h * 4);
  assert.ok(sp.px.some((v, i) => i % 4 === 3 && v === 255), "tabela yazısı boş değil");
});

test("lüks: sahnede yerinde açılıp kapanır; çizim/ışık bütçesi, uyku ve temizlik", () => {
  const count = (scene) => {
    let decor = 0,
      lights = 0,
      names = [];
    scene.scene.traverse((o) => {
      if (o.name?.startsWith("luxury.")) {
        decor++;
        names.push(o.name);
      }
      if (o.isPointLight && o.visible) lights++;
    });
    return { decor, lights, names };
  };
  for (const tier of ["LOW", "MEDIUM", "HIGH"]) {
    const g = running();
    // Öğlen (altın ışık tonu gündüz tam; gece ay ışığına bırakır).
    const scene = new FactoryScene({ tier, products, maxStaff: MAX_STAFF, clock: () => 0, hour: () => 12 });
    scene.camera.resize(390, 460);
    scene.apply(snapshot(g));
    const before = count(scene);
    assert.equal(before.decor, 0, "lüks yokken süs kurulmaz");
    const metal = classMaterial(scene.assets, "metal", { cheap: tier === "LOW", detail: tier !== "LOW" });
    const rest = [metal.color.getHex(), metal.emissive.getHex(), metal.metalness, metal.roughness];
    const keyOff = scene.scene.children.find((o) => o.isDirectionalLight).color.getHex();
    // Satın alma: aynı sahnede, yeniden kurulmadan.
    scene.apply(snapshot(withOwned(g, ["luxury"])));
    assert.equal(scene.luxury, true);
    const on = count(scene);
    assert.ok(on.decor >= 3 && on.decor <= MAX_DECOR_DRAWS, tier + " süs çizim çağrısı: " + on.decor);
    assert.equal(on.lights - before.lights, luxuryStyle(true, tier).accentLights, tier + " ek ışık");
    assert.ok(on.lights - before.lights <= MAX_ACCENT_LIGHTS);
    if (tier === "LOW") assert.ok(!on.names.includes("luxury.glow"), "LOW'da ışıma şeridi yok");
    assert.notEqual(metal.color.getHex(), 0xffffff, "metal sınıfı pirinç tonunda");
    assert.notEqual(scene.scene.children.find((o) => o.isDirectionalLight).color.getHex(), keyOff, "anahtar ışık altına çekilir");
    // Aynı kayıt tekrar gelirse süs ikilenmez.
    scene.apply(snapshot(withOwned(g, ["luxury"])));
    assert.equal(count(scene).decor, on.decor);
    // Boştayken uyuma bozulmaz: hareket yoksa döngü durur.
    scene.apply(snapshot(withOwned(advance(g, "finish", g.ready), ["luxury"])));
    let frames = 0;
    while (scene.update(100 + frames * 16, 16) && frames < 400) frames++;
    // HIGH'ta boştaki ortam hareketi (işçi nefesi, lamba) tasarım gereği sürer; lüks bunu değiştirmez.
    if (tier !== "HIGH") assert.ok(frames < 400, tier + ": lüks açıkken boşta sahne uyumalı");
    // Kapanış: süsler ve ışıklar gider, malzeme eski haline döner.
    scene.apply(snapshot(withOwned(g, [])));
    assert.equal(scene.luxury, false);
    const off = count(scene);
    assert.deepEqual([off.decor, off.lights], [0, before.lights]);
    assert.deepEqual([metal.color.getHex(), metal.emissive.getHex(), metal.metalness, metal.roughness], rest);
    assert.equal(scene.scene.children.find((o) => o.isDirectionalLight).color.getHex(), keyOff);
    // Açıkken sökülürse hiçbir kaynak kalmaz.
    scene.apply(snapshot(withOwned(g, ["luxury"])));
    scene.dispose();
    assert.deepEqual(scene.assets.stats(), { geometries: 0, materials: 0, textures: 0, extra: 0 });
    assert.equal(scene.scene.children.length, 0);
  }
});

test("lüks: ekonomiyi çağırmaz, durum yalnız okunur", () => {
  const g = withOwned(running(), ["luxury"]);
  const frozen = JSON.stringify(g);
  const scene = sceneFor("HIGH", () => 0);
  scene.apply(snapshot(g));
  scene.update(0, 16);
  scene.dispose();
  assert.equal(JSON.stringify(g), frozen);
});

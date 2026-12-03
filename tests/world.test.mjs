// Premium 3B dünya: Blender model paketleri, sektör parselleri, işçiler, lojistik, ses
// manzarası ve gün/gece. Ekonomi yalnızca gerçek komutlarla (advance) sürülür.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { Color, Matrix4, Vector3 } from "three";
import { AssetManager } from "../src/engine/assets.ts";
import { FactoryScene, CROWD, TRIPS } from "../src/engine/factoryScene.ts";
import { instantiate, loadPack, PACK_SOURCES, markerPose } from "../src/engine/models/library.ts";
import { packStats, readPack, MATERIAL_CLASSES, fromBase64 } from "../src/engine/models/format.ts";
import { MachineMotion, suffixOf } from "../src/engine/models/motion.ts";
import { lampMaterial } from "../src/engine/models/materials.ts";
import { Crowd, pose } from "../src/engine/world/crowd.ts";
import { PLOTS } from "../src/engine/world/district.ts";
import { applyDaylight, daylight } from "../src/engine/lighting.ts";
import { FrameGovernor, pickTier } from "../src/engine/quality.ts";
import { sceneGate } from "../src/scene/sceneGate.ts";
import { FAMILIES, familyPrefab, prefabGeometry, PREFABS, SECTOR_GOODS } from "../src/engine/prefabs.ts";
import { plotsOf, snapshot, plantProgress } from "../src/game/factoryState.ts";
import { loopsFor, oneShots } from "../src/game/soundscape.ts";
import { describe as describeHit } from "../src/game/selection.ts";
import { advance, due, initial, products, MAX_STAFF } from "../src/workshop.ts";
import { sectorIds, sectors } from "../src/industry.ts";

const manifest = JSON.parse(readFileSync(new URL("../assets/3d/manifest.json", import.meta.url)));
const report = JSON.parse(readFileSync(new URL("../assets/3d/build-report.json", import.meta.url)));
const quality = { cheap: false, detail: true };

function operator() {
  let g = initial(0);
  for (const cmd of ["buy", "assign", "start"]) g = advance(g, cmd, 0);
  g = advance(g, "finish", g.ready);
  return advance(g, "sell", g.last, 10);
}
const settle = (g, now) => {
  while (due(g, now)) g = advance(g, due(g, now), now);
  return g;
};
const sceneFor = (tier, clock) =>
  new FactoryScene({ tier, products, maxStaff: MAX_STAFF, clock, hour: () => 12 });

test("varlık kaydı: her Blender paketi kayıtlı, lisanslı, GLB ve FBM1 çıktısı mevcut, bütçe içinde", async () => {
  const packs = manifest.assets.filter((a) => a.source === "blender");
  assert.ok(packs.length >= 2, "Blender varlıkları kayıtlı olmalı");
  for (const a of packs) {
    assert.equal(a.license, "original", a.id);
    assert.ok(manifest.kinds.includes(a.kind), a.id);
    // GLB yerel derleme çıktısıdır (depoda değil); varsa raporla aynı boyutta olmalı.
    const glb = new URL("../" + a.glb, import.meta.url);
    if (existsSync(glb)) assert.equal(readFileSync(glb).byteLength, report.packs[a.pack].bytes, a.glb);
    assert.ok(PACK_SOURCES[a.pack], "paket kaynağı yok: " + a.pack);
    const built = report.packs[a.pack];
    assert.ok(built, "derleme raporunda yok: " + a.pack);
    assert.equal(built.license, "original");
    assert.equal(built.source, "blender");
  }
  for (const [name, load] of Object.entries(PACK_SOURCES)) {
    const pack = readPack((await load()).default);
    const st = packStats(pack);
    assert.ok(st.lod0 > 0, name);
    // Paket bütçesi: sektör <= 30 bin üçgen (LOD0), diğerleri daha az.
    assert.ok(st.lod0 <= 30000, `${name}: ${st.lod0} üçgen`);
    for (const prims of pack.header.meshes) for (const p of prims) assert.ok(MATERIAL_CLASSES.includes(p.mat), name + " " + p.mat);
    assert.ok(manifest.assets.some((a) => a.pack === name), "manifestte yok: " + name);
  }
});

test("model yükleme: paket tembel çözülür, düğümler/işaretler kurulur, geometri paylaşılır", async () => {
  const pack = await loadPack("textile");
  assert.equal(await loadPack("textile"), pack, "ikinci yükleme aynı çözümü kullanır");
  const assets = new AssetManager();
  const opt = { quality, shadows: true, lod1: false, merge: true };
  const a = instantiate(assets, "textile", pack, "textile.line", opt);
  const b = instantiate(assets, "textile", pack, "textile.line", opt);
  for (const m of ["belt0", "belt1", "stock", "raw", "crew0", "service", "fx", "smoke"]) assert.ok(a.markers.has(m), m);
  assert.ok([...a.nodes.keys()].some((k) => suffixOf(k) === "sley"));
  const geoA = [], geoB = [];
  a.nodes.get("a.sley").traverse((o) => o.isMesh && geoA.push(o.geometry));
  b.nodes.get("a.sley").traverse((o) => o.isMesh && geoB.push(o.geometry));
  assert.equal(geoA[0], geoB[0], "aynı düğüm geometrisi paylaşılır");
  // Statik gövde sınıf başına birleşir: en fazla yedi statik ağ.
  assert.ok(a.root.children.filter((c) => c.name.startsWith("static:")).length <= MATERIAL_CLASSES.length);
  const pose0 = markerPose(a.markers.get("crew0"));
  assert.ok(Number.isFinite(pose0.yaw) && Math.abs(pose0.y) < 0.2);
  assets.dispose();
  assert.deepEqual(assets.stats(), { geometries: 0, materials: 0, textures: 0, extra: 0 });
});

test("eksik varlık: bilinmeyen paket/varlık hata verir, sahne düşmez ve yer tutucuyla sürer", async () => {
  await assert.rejects(loadPack("yok-boyle-paket"));
  const pack = await loadPack("characters");
  assert.throws(() => instantiate(new AssetManager(), "characters", pack, "olmayan", { quality, shadows: false, lod1: false }));
  assert.equal(fromBase64("AAEC").length, 3);
  // Kayıtta bilinmeyen sektör: sahne görmezden gelir.
  const g = { ...operator(), plants: { bilinmeyen: { wear: 3, technology: 1, queue: 1 } } };
  const scene = sceneFor("MEDIUM", () => 0);
  scene.apply(snapshot(g));
  assert.equal(scene.update(0, 16) !== undefined, true);
  scene.dispose();
});

test("makine animasyonu: durum geçişleri gerçek faza bağlı, andon doğru renkte", async () => {
  const pack = await loadPack("textile");
  const assets = new AssetManager();
  const inst = instantiate(assets, "textile", pack, "textile.line", { quality, shadows: false, lod1: false, merge: true });
  const motion = new MachineMotion(assets, [inst]);
  assert.ok(motion.tracks.length >= 5 && motion.lampCount === 3);
  const sley = inst.nodes.get("a.sley");
  const lamp = (tone) => {
    const m = [];
    inst.nodes.get("andon.lamp_" + tone).traverse((o) => o.isMesh && m.push(o.material));
    return m[0];
  };
  motion.set({ phase: "idle", speed: 1 });
  const r0 = sley.rotation.x;
  assert.equal(motion.update(0, 16), false, "boşta makine hareket etmez, çizim uyur");
  motion.update(500, 500);
  assert.equal(sley.rotation.x, r0);
  motion.set({ phase: "running", speed: 2 });
  assert.equal(motion.update(520, 20), true);
  motion.update(700, 180);
  assert.notEqual(sley.rotation.x, r0, "çalışırken tefe sallanır");
  assert.equal(lamp("green"), lampMaterial(assets, "green"));
  motion.set({ phase: "broken", speed: 2 });
  const stopped = sley.rotation.x;
  motion.update(800, 100);
  motion.update(1300, 500);
  assert.equal(sley.rotation.x, stopped, "arızada makine durur");
  const reds = new Set();
  for (let t = 0; t < 2000; t += 210) {
    motion.update(t, 10);
    reds.add(lamp("red"));
  }
  assert.ok(reds.has(lampMaterial(assets, "red")) && reds.size === 2, "arıza lambası yanıp söner");
  assert.notEqual(lamp("green"), lampMaterial(assets, "green"));
  assets.dispose();
});

test("gerçek üretim: tekstil fabrikası satın alınır, parti sahnede akar, biter, satılır", async () => {
  let g = operator();
  g = advance(g, "plantBuy", g.last, { sector: "textile" });
  let now = g.last;
  const scene = sceneFor("MEDIUM", () => now);
  scene.apply(snapshot(g));
  await scene.loaded();
  const site = scene.district.site("textile");
  assert.equal(site.plot, "owned");
  assert.ok(site.ready, "sahip olunan sektörün modeli yüklendi");
  assert.equal(site.phase, "idle");
  assert.equal(scene.district.site("food").plot, "locked");
  g = advance(g, "plantStart", now, { sector: "textile", qty: 1 });
  scene.apply(snapshot(g));
  scene.update(16, 16);
  assert.equal(site.phase, "running");
  const v = snapshot(g).plants.find((p) => p.id === "textile");
  assert.equal(v.readyAt, g.plants.textile.ready);
  assert.ok(Math.abs(plantProgress(v, v.startedAt) - 0) < 1e-9);
  const beltPos = () => {
    const m = new Matrix4(), out = [];
    const belt = site.instanced[0];
    for (let i = 0; i < belt.count; i++) {
      belt.getMatrixAt(i, m);
      out.push(new Vector3().setFromMatrixPosition(m).x.toFixed(3));
    }
    return out;
  };
  const first = beltPos();
  assert.ok(first.length >= 3, "bantta ürün akar");
  now = (v.startedAt + v.readyAt) / 2;
  scene.update(32, 16);
  assert.notDeepEqual(beltPos(), first, "ürün gerçek süreye göre ilerler");
  assert.equal(site.instanced[1].count, 0, "parti bitmeden raf boş");
  // Süre doldu ama kayıt henüz kapanmadı: tamamlandı gösterilmez, "bitti" fazı.
  now = v.readyAt + 1;
  scene.update(48, 16);
  assert.equal(site.phase, "done");
  g = settle(g, now);
  scene.apply(snapshot(g));
  scene.update(64, 16);
  assert.equal(site.phase, "idle");
  assert.equal(site.instanced[1].count, Math.ceil(g.plants.textile.qty / 2), "raf gerçek stoğu gösterir");
  const trips = scene.logistics.active;
  g = advance(g, "plantSell", now, { sector: "textile", qty: 2 });
  scene.apply(snapshot(g));
  assert.ok(scene.logistics.active >= trips, "satış sevkiyatı (kamyon) ister");
  assert.match(describeHit({ kind: "plant", id: "textile" }, g, now).title, /Tekstil: Dokuma tezgâhı/);
  scene.dispose();
});

test("parseller: kilitli / açılmaya hazır / sahip olunan kayıttan türetilir", () => {
  const g = initial(0);
  assert.ok(plotsOf(g).every((p) => p.state === "locked"));
  const o = operator();
  const ready = plotsOf(o).filter((p) => p.state === "available").map((p) => p.id);
  assert.deepEqual(ready, ["textile"], "10 satışta yalnız tekstil açılır");
  const bought = advance(o, "plantBuy", o.last, { sector: "textile" });
  assert.equal(plotsOf(bought).find((p) => p.id === "textile").state, "owned");
  for (const id of sectorIds) assert.ok(PLOTS[id], id);
  assert.match(describeHit({ kind: "plot", id: "food" }, o, 0).lines[1][1], /10 \/ 75 satış/);
});

test("kalite profilleri: LOW ucuz materyal, az işçi/sefer; ayrıntı dokuları yalnız MEDIUM/HIGH", async () => {
  assert.ok(CROWD.LOW < CROWD.MEDIUM && CROWD.MEDIUM < CROWD.HIGH);
  assert.ok(TRIPS.LOW <= TRIPS.MEDIUM && TRIPS.MEDIUM <= TRIPS.HIGH);
  const pack = await loadPack("textile");
  for (const [tier, cheap, detail] of [["LOW", true, false], ["HIGH", false, true]]) {
    const assets = new AssetManager(cheap);
    const inst = instantiate(assets, "textile", pack, "textile.hall", { quality: { cheap, detail }, shadows: !cheap, lod1: cheap, merge: true });
    const mats = new Set();
    inst.root.traverse((o) => o.isMesh && mats.add(o.material));
    for (const m of mats) {
      if (m.type === "MeshBasicMaterial") continue;
      assert.equal(m.type === "MeshLambertMaterial", cheap, tier);
      if (!cheap && m.type === "MeshStandardMaterial" && !m.transparent) assert.ok(m.normalMap, tier + " normal");
    }
    let tris = 0;
    inst.root.traverse((o) => o.isMesh && (tris += o.geometry.index.count / 3));
    if (cheap) assert.ok(tris < packStats(pack).lod0, "LOW: LOD1 gövde");
    assets.dispose();
  }
});

test("işçiler: tek InstancedMesh seti, klip pozları sonlu, yürüyüp varınca klip, vardiya sonu ayrılır", async () => {
  const assets = new AssetManager();
  const crowd = new Crowd(assets, 8, quality, false);
  crowd.attach(await loadPack("characters"));
  const calls = crowd.drawCalls;
  assert.ok(calls >= 15 && calls <= 20, "çizim çağrısı: " + calls);
  for (const clip of ["idle", "walk", "operate", "panel", "carry", "repair", "lift", "inspect"])
    for (const v of Object.values(pose(clip, 1.234))) for (const n of [].concat(v)) assert.ok(Number.isFinite(n), clip);
  const a = crowd.add("operator", 0, 0);
  for (let i = 0; i < 7; i++) crowd.add("logistics", i, 0);
  assert.equal(crowd.add("operator", 0, 0), null, "kapasite sınırı");
  assert.equal(crowd.drawCalls, calls, "işçi sayısı çizim çağrısını artırmaz");
  crowd.walk(a, [{ x: 2, z: 0 }], "operate", Math.PI);
  assert.equal(a.clip, "walk");
  for (let t = 0; t < 3000; t += 50) crowd.update(t, 50);
  assert.equal(a.clip, "operate");
  assert.ok(Math.abs(a.x - 2) < 1e-6);
  a.leave = true;
  crowd.walk(a, [{ x: 5, z: 0 }], "idle", 0);
  for (let t = 3000; t < 7000; t += 50) crowd.update(t, 50);
  assert.ok(!crowd.agents.includes(a), "ayrılan işçi kaldırılır");
  assets.dispose();
});

test("ürün altyapısı: her sektör ürünü/ham maddesi modelli; aileler 100+ ayırt edilebilir model üretir", () => {
  const assets = new AssetManager();
  for (const id of sectorIds) {
    const g = SECTOR_GOODS(id);
    assert.ok(PREFABS[g.product] && PREFABS[g.material], id);
    assert.ok(prefabGeometry(assets, g.product).getAttribute("position").count > 24, id);
  }
  const seen = new Set();
  const fams = Object.keys(FAMILIES);
  for (let i = 0; i < 120; i++) {
    const fam = fams[i % fams.length];
    const p = familyPrefab(fam, "urun-" + i);
    seen.add(JSON.stringify([p.archetype, p.params, p.palette.main]));
  }
  assert.ok(seen.size >= 100, "ayırt edilebilir model: " + seen.size);
  assets.dispose();
});

test("ses manzarası: döngüler gerçek duruma bağlı, tercihlere uyar; tek seferlik sesler farktan", () => {
  let g = operator();
  g = advance(g, "plantBuy", g.last, { sector: "textile" });
  const idle = snapshot(g);
  const prefs = { ambience: true, sound: true };
  assert.deepEqual(loopsFor(idle, prefs, true), { ambience: true, workshop: false, industry: false, alarm: false });
  assert.equal(loopsFor(idle, prefs, false).ambience, false, "arka planda ses yok");
  const g2 = advance(g, "plantStart", g.last, { sector: "textile", qty: 1 });
  const run = snapshot(g2);
  assert.equal(loopsFor(run, prefs, true).industry, true);
  assert.equal(loopsFor(run, { ambience: false, sound: true }, true).industry, false);
  assert.ok(oneShots(idle, run).includes("forklift"), "parti girdisi teslimi");
  const done = snapshot(settle(g2, g2.plants.textile.ready));
  assert.ok(oneShots(run, done).includes("complete"));
  assert.deepEqual(oneShots(done, done), [], "aynı revizyon ses üretmez");
  const broken = { ...run, faults: 1 };
  assert.equal(loopsFor(broken, prefs, true).alarm, true);
  assert.equal(loopsFor(broken, { ambience: true, sound: false }, true).alarm, false);
});

test("gün/gece: uyuyan sahne saat değişince bir kare ister, aynı dakikada uyur", () => {
  let hour = 12;
  const g = initial(0);
  const scene = new FactoryScene({ tier: "LOW", products, maxStaff: MAX_STAFF, clock: () => 0, hour: () => hour });
  scene.apply(snapshot(g));
  let t = 0;
  while (scene.update((t += 16), 16) && t < 20000);
  assert.equal(scene.update((t += 16), 16), false, "boşta sahne uyur");
  hour = 12 + 1 / 60;
  assert.equal(scene.update((t += 16), 16), true, "dakika değişti: ışık güncellenir ve çizilir");
  assert.equal(scene.update((t += 16), 16), false);
  hour = 22;
  scene.update((t += 16), 16);
  assert.ok(scene.night > 0.9);
  assert.ok(scene.lightRefreshIn > 0 && scene.lightRefreshIn <= 60000);
  scene.dispose();
});

test("gün/gece: öğlen aydınlık, gece lambalar; temizlik ve yeniden açma sızıntısız", async () => {
  assert.equal(daylight(12).night, 0);
  assert.equal(daylight(23).night, 1);
  assert.ok(daylight(12).keyIntensity > daylight(23).keyIntensity);
  // İç tavan lambaları (HIGH) gündüz de yanar, gece güçlenir: bilinçli tasarım.
  const rig = { key: { color: new Color(), castShadow: true }, hemi: { color: new Color() }, ambient: {}, lamps: [{ intensity: 0 }] };
  applyDaylight(rig, 12);
  assert.equal(rig.lamps[0].intensity, 4);
  applyDaylight(rig, 23);
  assert.equal(rig.lamps[0].intensity, 10);
  for (let k = 0; k < 2; k++) {
    let g = operator();
    g = advance(g, "plantBuy", g.last, { sector: "textile" });
    const scene = sceneFor(k ? "LOW" : "HIGH", () => g.last);
    scene.apply(snapshot(g));
    await scene.loaded();
    scene.apply(snapshot(g));
    scene.daylight(23);
    assert.ok(scene.night > 0.9);
    // Arka plandan dönüş: büyük zaman sıçraması animasyonu bozmaz.
    scene.animation.resume();
    assert.equal(typeof scene.update(1e9, 16), "boolean");
    scene.dispose();
    assert.deepEqual(scene.assets.stats(), { geometries: 0, materials: 0, textures: 0, extra: 0 });
    assert.equal(scene.scene.children.length, 0);
  }
});

test("sektör paketleri: her sahip olunan sektör için hol, hat ve gerekli işaretler", async () => {
  for (const id of sectorIds) {
    if (!PACK_SOURCES[id]) continue;
    const pack = await loadPack(id);
    const assets = new AssetManager();
    const line = instantiate(assets, id, pack, id + ".line", { quality, shadows: false, lod1: false, merge: true });
    for (const m of ["belt0", "belt1", "stock", "raw", "crew0", "service", "fx", "smoke"]) assert.ok(line.markers.has(m), `${id}: ${m}`);
    const lamps = [...line.nodes.keys()].filter((k) => k.includes("lamp_"));
    assert.equal(lamps.length, 3, id + " andon");
    instantiate(assets, id, pack, id + ".hall", { quality, shadows: false, lod1: false, merge: true });
    assert.ok(sectors[id].crew >= 1);
    assets.dispose();
  }
});

test("kalite: simülatör otomatik LOW, fiziksel cihaz aynı; aşırı yavaş kareler hemen düşürür", () => {
  const phone = { platform: "ios", osVersion: 26, pixelRatio: 3, shortSide: 402 };
  assert.equal(pickTier(phone), "HIGH");
  assert.equal(pickTier({ ...phone, simulator: true }), "LOW");
  assert.equal(pickTier({ ...phone, simulator: false }), "HIGH");
  const g = new FrameGovernor("HIGH");
  // 2 sn süren kareler: saniyede 10 kare hiç birikmez; yine de 3 karede bir kademe düşer.
  assert.equal(g.record(0, 2000), undefined);
  assert.equal(g.record(2000, 2000), undefined);
  assert.equal(g.record(4000, 2000), "MEDIUM");
  const ok = new FrameGovernor("HIGH");
  for (let t = 0; t < 5000; t += 16) assert.equal(ok.record(t, 4), undefined, "hızlı cihaz düşürülmez");
});

test("sahne kapısı: uygulama menüyle açılır, kapı başta kapalı; menü kapanınca açılır", () => {
  assert.equal(sceneGate.get(), true, "açılışta 3B sahne kurulmaz");
  let calls = 0;
  const off = sceneGate.subscribe(() => calls++);
  sceneGate.set(false);
  sceneGate.set(false);
  assert.equal(sceneGate.get(), false);
  assert.equal(calls, 1, "aynı değer bildirim üretmez");
  off();
  sceneGate.set(true);
});

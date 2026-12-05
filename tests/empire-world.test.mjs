// Kurumsal 3B dünya: saf yerleşim planı (deterministik, sınırlı, çakışmasız), kamera sınırı ve
// üç.js çevirisi (çizim bütçesi, kaynak bırakma). Ekonomi çağrılmaz; yalnız sabit EmpireView verilir.
import test from "node:test";
import assert from "node:assert/strict";
import { AssetManager } from "../src/engine/assets.ts";
import { FactoryScene } from "../src/engine/factoryScene.ts";
import {
  BASE_BOUNDS,
  CELL_HALF,
  EMPIRE_CAPS,
  EmpireWorld,
  empireBounds,
  empireCells,
  empireLayout,
} from "../src/engine/world/empire.ts";
import { snapshot } from "../src/game/factoryState.ts";
import { initial, products, MAX_STAFF } from "../src/workshop.ts";

const TIERS = ["LOW", "MEDIUM", "HIGH"];
const BRANCHES = ["furniture", "textile", "plastics", "food", "metal", "building", "electronics", "automotive"];
const fac = (branch, n = 0, extra = {}) => ({
  branch, hat: n, makine: n, robot: n, kalite: n, paket: n, iklim: n, depo: n, lojistik: n, closed: false, util: 0.6, ...extra,
});
const empty = () => ({
  on: true,
  tier: 1,
  facilities: [],
  parcels: [],
  fleet: { kamyonet: 0, kamyon: 0, tir: 0 },
  energy: { gunes: 0, ruzgar: 0, depolama: 0, santral: 0 },
  hq: 0,
  megas: [],
  prestige: [],
  builds: [],
});
const USES = ["fabrika", "depo", "dagitim", "gunes", "ruzgar", "kompleks", ""];
const REGIONS = ["osb", "liman", "serbest", "teknopark", "koridor", "uluslararasi"];
const MEGAS = ["megafabrika", "lojistikmerkezi", "enerjikompleksi", "arastirma", "kampus", "genelmerkez", "ihracatmerkezi", "entegre", "uluslararasibolge", "sanayisehri", "kureselag"];
const PRESTIGE = ["kurumsalkimlik", "filorengi", "cephe", "muze1", "muze2", "muze3", "lobi", "heykel", "cati", "imparatorluk"];
function full() {
  const v = empty();
  v.tier = 6;
  v.facilities = BRANCHES.map((b, i) => fac(b, 1 + (i % 4)));
  v.parcels = Array.from({ length: 30 }, (_, i) => ({
    id: "p" + String(i).padStart(2, "0"),
    region: REGIONS[i % 6],
    use: USES[i % USES.length],
    lv: 1 + (i % 3),
    branch: i % 2 ? BRANCHES[i % 8] : "",
  }));
  v.fleet = { kamyonet: 30, kamyon: 30, tir: 30 };
  v.energy = { gunes: 9, ruzgar: 6, depolama: 8, santral: 2 };
  v.hq = 3;
  v.megas = MEGAS.map((id, i) => ({ id, ph: i % 6 }));
  v.prestige = [...PRESTIGE];
  v.builds = [
    { kind: "exp", key: "furniture:hat" },
    { kind: "parcel", key: "p01" },
    { kind: "mega", key: "kampus" },
    { kind: "energy", key: "santral" },
    { kind: "prestige", key: "heykel" },
    { kind: "research", key: "kalite" },
  ];
  return v;
}
const count = (items, kind) => items.filter((i) => i.kind === kind).length;

test("boş, kapalı veya eksik görünümde plan ve hücre boş; kamera sınırı tabanla aynı", () => {
  for (const tier of TIERS) {
    assert.deepEqual(empireLayout(undefined, tier), []);
    assert.deepEqual(empireLayout({ ...full(), on: false }, tier), []);
    assert.deepEqual(empireLayout(empty(), tier), []);
  }
  assert.deepEqual(empireCells(empty()), []);
  assert.deepEqual(empireBounds(undefined), BASE_BOUNDS);
  assert.deepEqual(empireBounds(empty()), BASE_BOUNDS);
  assert.notEqual(empireBounds(empty()), BASE_BOUNDS, "taban nesnesi paylaşılmaz");
});

test("aynı görünüm aynı plan: sıra bağımsız, tekrarlanabilir, JSON ile birebir", () => {
  const v = full();
  for (const tier of TIERS) {
    const a = empireLayout(v, tier);
    assert.deepEqual(empireLayout(structuredClone(v), tier), a);
    const shuffled = { ...structuredClone(v), parcels: [...v.parcels].reverse(), facilities: [...v.facilities].reverse(), megas: [...v.megas].reverse() };
    assert.deepEqual(empireLayout(shuffled, tier), a, "giriş sırası planı değiştirmez");
    assert.ok(a.length > 100);
  }
});

test("seviye ve adet arttıkça nesne artar, üst sınırlar aşılmaz", () => {
  const sizes = [];
  for (let n = 0; n <= 4; n++) {
    const v = empty();
    v.facilities = [fac("furniture", n)];
    sizes.push(empireLayout(v, "HIGH").length);
  }
  for (let i = 1; i < sizes.length; i++) assert.ok(sizes[i] >= sizes[i - 1], "tesis seviyesi: " + sizes);
  assert.ok(sizes[4] > sizes[0]);
  const fleet = [];
  for (const n of [1, 2, 4, 8, 20, 99]) {
    const v = empty();
    v.fleet = { kamyonet: n, kamyon: n, tir: n };
    fleet.push(empireLayout(v, "HIGH").filter((i) => ["van", "truck", "semi"].includes(i.kind)).length);
  }
  for (let i = 1; i < fleet.length; i++) assert.ok(fleet[i] >= fleet[i - 1], "filo: " + fleet);
  assert.ok(fleet[fleet.length - 1] <= 24, "kamyon çizimi <= 24: " + fleet);
  const f = full();
  const per = {};
  for (const tier of TIERS) {
    const items = empireLayout(f, tier);
    per[tier] = items.length;
    const caps = EMPIRE_CAPS[tier];
    assert.ok(count(items, "van") + count(items, "truck") + count(items, "semi") <= 24, tier);
    for (const k of ["van", "truck", "semi", "panel", "turbine", "crane"]) assert.ok(count(items, k) <= caps[k], `${tier} ${k} ${count(items, k)}`);
    assert.ok(count(items, "rotor") <= caps.turbine);
    assert.ok(count(items, "panel") > 0 && count(items, "turbine") > 0 && count(items, "crane") > 0, tier + " içerik");
  }
  assert.ok(per.LOW <= per.MEDIUM && per.MEDIUM <= per.HIGH, JSON.stringify(per));
  // Yüzlerce parsel/mega olsa da hücre ve nesne sayısı sınırlı.
  const huge = full();
  huge.parcels = Array.from({ length: 400 }, (_, i) => ({ id: "x" + i, region: "osb", use: "gunes", lv: 3, branch: "" }));
  assert.ok(empireCells(huge).length <= 8 + 24 + 11 + 5, "hücre sınırı");
  assert.ok(empireLayout(huge, "HIGH").length < 4000);
});

test("bütün konumlar sonlu, hücre içinde ve alanlar çakışmaz (sahipler ayrık hücrelerde)", () => {
  for (const tier of TIERS) {
    const v = full();
    const items = empireLayout(v, tier);
    const cells = empireCells(v);
    const keys = new Set(cells.map((c) => c.i + "," + c.j));
    assert.equal(keys.size, cells.length, "her sahip ayrı hücre");
    for (const c of cells) assert.ok(Math.max(Math.abs(c.i), Math.abs(c.j)) >= 2, "mevcut sanayi bölgesinin dışında");
    const byOwner = new Map(cells.map((c) => [c.owner, c]));
    const ids = new Set();
    for (const it of items) {
      assert.ok(!ids.has(it.id), "tekil kimlik " + it.id);
      ids.add(it.id);
      for (const n of [it.x, it.y, it.z, it.sx, it.sy, it.sz, it.rot, it.fw, it.fd]) assert.ok(Number.isFinite(n), it.id);
      assert.ok(it.sx > 0 && it.sy > 0 && it.sz > 0, it.id);
      assert.ok(it.stage >= 0 && it.stage <= 5);
      if (it.owner === "ground" || it.kind === "pad" || it.kind === "rotor") continue;
      const c = byOwner.get(it.owner);
      assert.ok(c, "hücresiz sahip " + it.owner);
      assert.ok(Math.abs(it.x - c.x) + it.fw / 2 <= CELL_HALF + 0.02, `${it.id} x taşıyor`);
      assert.ok(Math.abs(it.z - c.z) + it.fd / 2 <= CELL_HALF + 0.02, `${it.id} z taşıyor`);
    }
    const solid = items.filter((i) => !i.over && i.owner !== "ground");
    for (let a = 0; a < solid.length; a++)
      for (let b = a + 1; b < solid.length; b++) {
        const p = solid[a],
          q = solid[b];
        const ox = Math.abs(p.x - q.x) < (p.fw + q.fw) / 2 - 1e-6,
          oz = Math.abs(p.z - q.z) < (p.fd + q.fd) / 2 - 1e-6;
        assert.ok(!(ox && oz), `çakışma: ${p.id} / ${q.id}`);
      }
  }
});

test("kamera sınırı: yeni parseller sınırı genişletir, hepsini kapsar, kademe pay ekler", () => {
  const v = empty();
  v.parcels = [{ id: "a", region: "osb", use: "fabrika", lv: 1, branch: "" }];
  const one = empireBounds(v);
  assert.ok(one.maxX > BASE_BOUNDS.maxX || one.maxZ > BASE_BOUNDS.maxZ || one.minX < BASE_BOUNDS.minX || one.minZ < BASE_BOUNDS.minZ);
  const f = full();
  const b = empireBounds(f);
  for (const c of empireCells(f)) {
    assert.ok(c.x - CELL_HALF >= b.minX && c.x + CELL_HALF <= b.maxX, "x kapsanır");
    assert.ok(c.z - CELL_HALF >= b.minZ && c.z + CELL_HALF <= b.maxZ, "z kapsanır");
  }
  assert.ok(b.maxX - b.minX > one.maxX - one.minX);
  const hi = empireBounds({ ...v, tier: 5 });
  assert.ok(hi.maxX - hi.minX >= one.maxX - one.minX);
  assert.ok(Number.isFinite(b.minX + b.maxX + b.minZ + b.maxZ));
  assert.deepEqual(empireBounds({ ...f, on: false }), BASE_BOUNDS);
});

test("mega proje aşamaları: işaretler, iskele, bina, ekipman, ışıklı yapı", () => {
  const kinds = [];
  for (let ph = 0; ph <= 5; ph++) {
    const v = empty();
    v.megas = [{ id: "megafabrika", ph }];
    const items = empireLayout(v, "HIGH").filter((i) => i.owner.startsWith("mega:"));
    kinds.push(new Set(items.map((i) => i.kind)));
    assert.ok(items.length > 0, "aşama " + ph);
  }
  assert.ok(kinds[0].has("marker") && !kinds[0].has("hall"));
  assert.ok(kinds[1].has("scaffold") && !kinds[1].has("hall"));
  assert.ok(kinds[2].has("hall") && !kinds[2].has("scaffold") && !kinds[2].has("tank"));
  assert.ok(kinds[3].has("tank"));
  const stages = [];
  for (let ph = 2; ph <= 5; ph++) {
    const v = empty();
    v.megas = [{ id: "megafabrika", ph }];
    stages.push(Math.min(...empireLayout(v, "HIGH").filter((i) => i.kind === "hall").map((i) => i.stage)));
  }
  assert.deepEqual(stages, [2, 3, 4, 5]);
  for (const id of MEGAS) {
    const v = empty();
    v.megas = [{ id, ph: 5 }];
    assert.ok(empireLayout(v, "MEDIUM").some((i) => i.owner === "mega:" + id && !i.over), id);
  }
});

test("parsel kullanımları ve holding seviyesi görünür", () => {
  for (const use of USES) {
    const v = empty();
    v.parcels = [{ id: "p", region: "osb", use, lv: 2, branch: "textile" }];
    const items = empireLayout(v, "HIGH").filter((i) => i.owner === "parcel:p");
    assert.ok(items.length > 0, "kullanım: " + use);
  }
  const h = [];
  for (let hq = 1; hq <= 3; hq++) {
    const v = empty();
    v.hq = hq;
    h.push(empireLayout(v, "HIGH").find((i) => i.kind === "tower").sy);
  }
  assert.ok(h[0] < h[1] && h[1] < h[2], "kat sayısı: " + h);
  const p = empty();
  p.prestige = ["heykel", "muze1", "imparatorluk"];
  const kinds = new Set(empireLayout(p, "HIGH").map((i) => i.kind));
  for (const k of ["monument", "pedestal", "arch"]) assert.ok(kinds.has(k), k);
});

test("EmpireWorld: çizim bütçesi, aynı görünüm yeniden kurmaz, kapanınca boşalır, kaynak sızmaz", () => {
  for (const tier of TIERS) {
    const assets = new AssetManager(tier === "LOW");
    const world = new EmpireWorld(assets, tier);
    assert.equal(world.group.visible, false);
    assert.equal(world.set(undefined), false, "boş görünüm işlem değil");
    assert.equal(world.group.children.length, 0);
    const v = full();
    assert.equal(world.set(v), true);
    assert.equal(world.group.visible, true);
    assert.equal(world.set(structuredClone(v)), false, "aynı plan yeniden kurulmaz");
    const st = world.stats();
    assert.ok(st.drawCalls >= 4 && st.drawCalls <= 40, `${tier} çizim çağrısı ${st.drawCalls}`);
    const geos = new Set(),
      disposed = new Set();
    world.group.traverse((o) => {
      if (o.isMesh) {
        geos.add(o.geometry);
        o.geometry.addEventListener("dispose", () => disposed.add(o.geometry));
      }
    });
    // Hareket yalnız HIGH profilde (sahne boşta uyur).
    assert.equal(world.update(1000, 16), tier === "HIGH", tier + " hareket");
    assert.equal(world.set({ ...v, on: false }), true);
    assert.equal(world.group.visible, false);
    assert.equal(world.group.children.length, 0, "kapalı: çizilen bir şey yok");
    assert.equal(world.update(2000, 16), false);
    assert.ok(disposed.size > 0 && disposed.size <= geos.size);
    world.set(v);
    const again = new Set();
    world.group.traverse((o) => o.isMesh && o.geometry.addEventListener("dispose", () => again.add(o.geometry)));
    world.dispose();
    assets.dispose();
    assert.equal(world.group.children.length, 0);
    assert.ok(again.size > 0, "dispose geometrileri bıraktı");
    let n = 0;
    world.group.traverse(() => n++);
    assert.equal(n, 1);
    assert.equal(world.set(v), false, "dispose sonrası kurulmaz");
  }
});

test("FactoryScene: empire alanı yoksa görünüm değişmez; varsa çizilir ve kamera sınırı genişler", () => {
  const scene = new FactoryScene({ tier: "MEDIUM", products, maxStaff: MAX_STAFF, clock: () => 0, hour: () => 12 });
  const snap = snapshot(initial(0));
  const base = { ...scene.camera.bounds };
  const before = scene.scene.children.length;
  scene.apply(snap);
  assert.equal(scene.empire.group.visible, false);
  assert.equal(scene.empire.group.children.length, 0);
  assert.deepEqual(scene.camera.bounds, base);
  assert.equal(scene.scene.children.length, before);
  scene.apply({ ...snap, empire: full() });
  assert.equal(scene.empire.group.visible, true);
  assert.ok(scene.camera.bounds.maxX > base.maxX || scene.camera.bounds.maxZ > base.maxZ);
  scene.apply({ ...snap, empire: { ...full(), on: false } });
  assert.equal(scene.empire.group.visible, false);
  assert.deepEqual(scene.camera.bounds, base, "kapanınca sınır geri döner");
  scene.apply(snap);
  assert.equal(scene.empire.group.children.length, 0);
  scene.dispose();
});

// Üretim ağı motoru testleri: katalog bütünlüğü, arbitraj, zincirler, rezervasyon, muhasebe, fire,
// kapasite, tedarik, satış, siparişler, çevrimdışı ilerleme ve kayıt. Saf motor + node:sqlite; arayüz yok.
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { apply, openWorkshop, read, resume } from "../src/store.ts";
import {
  advance,
  assets,
  available,
  debt,
  due,
  equity,
  generateOffers,
  initial,
  profit,
  stockValue,
  upgradeGame,
  validate,
  DAY,
} from "../src/workshop.ts";
import { catalog as legacyCatalog, customers, materials as legacyMaterials, products } from "../src/catalog.ts";
import { sectors, sectorIds } from "../src/industry.ts";
import { LEGACY_PLANT_ITEMS, MACHINES, RAW, RECIPES, branchIds } from "../src/production/data.ts";
import { items, itemIds, machines, producibleIds, rawIds, recipeIds } from "../src/production/catalog.ts";
import {
  BULK_QTY,
  DEPOT_CAPACITY,
  DEPOT_PRICE,
  OFFLINE_CAP,
  SUPPLIERS,
  WEAR_STOP,
  depotCapacity,
  depotUsed,
  emptyNet,
  haveOf,
  itemStatus,
  lineStats,
  makeable,
  netDue,
  netMarket,
  netValue,
  planJob,
  qualityOf,
  scrapBps,
  serviceCost,
  shiftOffline,
  supplyQuote,
  BRANCH_EXP,
  linePrice,
  TIER_RUNS,
} from "../src/production/engine.ts";

const T0 = 1_700_000_000_000;
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAYMS = 24 * HOUR;

// ── Yardımcılar ───────────────────────────────────────────────────────────────

function db(t) {
  const sql = new DatabaseSync(":memory:");
  t.after(() => sql.isOpen && sql.close());
  return {
    sql,
    execSync: (q) => sql.exec(q),
    getFirstSync: (q, ...a) => sql.prepare(q).get(...a),
    runSync: (q, ...a) => sql.prepare(q).run(...a),
  };
}
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clone = (v) => JSON.parse(JSON.stringify(v));

/**
 * Oyun simülasyonu: gerçek `advance`/`due` ile ilerler. `fund` yalnız doğrulanabilir bir durum kurar
 * (kasa ve `grants` birlikte artar: ödülle gelen para gibi, `validate` geçer). `unlock` fabrikayı gerçek
 * `plantBuy` komutuyla alır; yalnız satış sayacı (g.sold) eşik değere çıkarılır.
 */
function sim(born = T0) {
  const s = { g: initial(born), t: born };
  s.run = (cmd, arg) => (s.g = advance(s.g, cmd, s.t, arg));
  s.fails = (cmd, arg, re) => {
    const before = s.g;
    assert.throws(() => advance(s.g, cmd, s.t, arg), re);
    assert.equal(s.g, before);
  };
  s.settle = () => {
    for (let i = 0, c = due(s.g, s.t); c; c = due(s.g, s.t)) {
      assert.ok(++i < 200, "due() sonsuz döngü");
      s.g = advance(s.g, c, s.t);
    }
    return s.g;
  };
  s.wait = (ms) => {
    s.t += ms;
    return s.settle();
  };
  s.fund = (amount) => (s.g = { ...s.g, cash: s.g.cash + amount, grants: s.g.grants + amount });
  s.unlock = (sector) => {
    s.fund(sectors[sector].purchase);
    if (s.g.sold < sectors[sector].unlockSales) s.g = { ...s.g, sold: sectors[sector].unlockSales };
    return s.run("plantBuy", { sector });
  };
  /**
   * Üretim deneyimi kısayolu: ilk hattın tamamlanmış parti sayacı (runs) gereken değere çıkarılır
   * (ilerleme kuralı ayrı testte gerçek üretimle sınanır). Hat yoksa önce bir hızar hattı kurulur.
   */
  s.season = (exp) => {
    if (!s.g.net.lines.length) s.buy("hizar");
    const have = s.g.net.lines.reduce((n, l) => n + l.runs, 0);
    if (have >= exp) return;
    const [first, ...rest] = s.g.net.lines;
    s.g = { ...s.g, net: { ...s.g.net, lines: [{ ...first, runs: first.runs + exp - have }, ...rest] } };
  };
  s.buy = (machine) => {
    const b = machines[machine].branch;
    if (BRANCH_EXP[b] > 0) s.season(BRANCH_EXP[b]);
    s.fund(linePrice(s.g.net, machine));
    s.run("lineBuy", { machine });
    return s.g.net.lines[s.g.net.lines.length - 1].id;
  };
  s.up = (line, module) => {
    if (module === "tier") {
      const l = s.g.net.lines.find((x) => x.id === line);
      const need = TIER_RUNS[l.tier + 1] ?? 0;
      if (l.runs < need) s.g = { ...s.g, net: { ...s.g.net, lines: s.g.net.lines.map((x) => (x.id === line ? { ...x, runs: need } : x)) } };
    }
    s.fund(4 * machines[s.g.net.lines.find((l) => l.id === line).machine].price);
    return s.run("lineUpgrade", { line, module });
  };
  s.supply = (item, qty, supplier = "bolge") => {
    s.fund(supplyQuote(item, supplier, qty).total);
    return s.run("supply", { item, supplier, qty });
  };
  /** Tedarik et ve gelmesini bekle. */
  s.stock = (item, qty, supplier = "bolge") => {
    s.supply(item, qty, supplier);
    return s.wait(SUPPLIERS[supplier].lead);
  };
  s.queue = (line, item, qty = 1) => {
    s.fund(5_000_000);
    return s.run("lineQueue", { line, item, qty });
  };
  /** Kuyruktaki tüm işler bitene kadar bekle. */
  s.drain = () => {
    const ready = Math.max(s.t, ...s.g.net.lines.flatMap((l) => l.jobs.map((j) => j.ready)));
    s.t = ready;
    return s.settle();
  };
  s.line = (id) => s.g.net.lines.find((l) => l.id === id);
  s.net = () => s.g.net;
  return s;
}

function check(g, where = "") {
  assert.equal(assets(g) - debt(g), equity(g), "varlık − borç = özkaynak " + where);
  assert.doesNotThrow(() => validate(g), "validate " + where);
  assert.ok(g.cash >= 0 && g.bank >= 0, "kasa eksi " + where);
  for (const [id, s] of Object.entries(g.net.stock)) {
    assert.ok(s.qty >= 0 && s.cost >= 0 && s.reserved >= 0 && s.qp >= 0 && s.reserved <= s.qty, "ağ stoğu " + id + " " + where);
  }
  for (const [id, s] of Object.entries(g.materials)) assert.ok(s.qty >= 0 && s.cost >= 0, "malzeme " + id);
  for (const [id, s] of Object.entries(g.goods)) assert.ok(s.qty >= 0 && s.cost >= 0 && s.reserved >= 0 && s.reserved <= s.qty, "mamul " + id);
  for (const [id, p] of Object.entries(g.plants)) assert.ok(p.qty >= 0 && p.cost >= 0, "fabrika " + id);
  for (const l of g.net.lines) assert.ok(l.wear >= 0 && l.wear <= 1000 && l.frac >= 0 && l.frac < 10_000, "hat " + l.id);
}

// ── 1. Katalog bütünlüğü ──────────────────────────────────────────────────────

test("katalog: tarif ve üretilebilir ürün sayısı, kimlikler benzersiz", () => {
  assert.ok(recipeIds.length >= 100, "recipeIds=" + recipeIds.length);
  assert.ok(producibleIds.length >= 100, "producibleIds=" + producibleIds.length);
  assert.equal(new Set(recipeIds).size, recipeIds.length, "tarif kimlikleri benzersiz");
  assert.equal(new Set(producibleIds).size, producibleIds.length, "üretilebilir kimlikler benzersiz");
  assert.equal(new Set(rawIds).size, rawIds.length, "ham madde kimlikleri benzersiz");
  assert.equal(new Set(itemIds).size, itemIds.length);
  for (const id of rawIds) assert.ok(!recipeIds.includes(id), "ham madde ile tarif çakışır: " + id);
  assert.equal(new Set(MACHINES.map((m) => m[0])).size, MACHINES.length, "makine kimlikleri benzersiz");
  assert.equal(new Set(RAW.map((r) => r[0])).size, RAW.length);
  assert.equal(new Set(RECIPES.map((r) => r[0])).size, RECIPES.length);
  for (const id of producibleIds) assert.ok(items[id], "katalogda yok: " + id);
});

test("katalog: 8 kolun her birinde en az 12 tarif; tarifler geçerli makine ve seviyede", () => {
  assert.equal(branchIds.length, 8);
  for (const b of branchIds) {
    const n = recipeIds.filter((id) => items[id].branch === b).length;
    assert.ok(n >= 12, b + " kolunda yalnız " + n + " tarif");
  }
  for (const id of recipeIds) {
    const r = items[id].recipe;
    assert.ok(r && machines[r.machine], "makine tanımsız: " + id);
    assert.ok([1, 2, 3].includes(r.tier), "seviye: " + id);
    assert.ok(Number.isInteger(r.out) && r.out >= 1 && r.time > 0, "çıktı/süre: " + id);
    assert.equal(items[id].branch, machines[r.machine].branch, "kol makineyle uyumlu: " + id);
    assert.ok(r.inputs.length >= 1);
  }
});

test("katalog: her girdi tanımlı, miktarlar pozitif tam sayı, zincirde döngü yok", () => {
  for (const id of recipeIds)
    for (const i of items[id].recipe.inputs) {
      assert.ok(items[i.item], id + " girdisi tanımsız: " + i.item);
      assert.ok(Number.isInteger(i.qty) && i.qty >= 1, id + " girdi miktarı: " + i.item);
      assert.notEqual(i.item, id, "kendi girdisi: " + id);
    }
  // Bağımsız döngü denetimi (katalog kurulurken de atar; içe aktarma buraya kadar geldi).
  const state = {};
  const visit = (id, path) => {
    if (state[id] === 2) return;
    assert.notEqual(state[id], 1, "döngü: " + [...path, id].join(" > "));
    state[id] = 1;
    for (const i of items[id].recipe?.inputs ?? []) visit(i.item, [...path, id]);
    state[id] = 2;
  };
  for (const id of itemIds) visit(id, []);
});

test("katalog: her ara mamul satın alınabilir veya ham madde; plant girdileri yalnız kendi kolunda", () => {
  const used = new Set(RECIPES.flatMap((row) => row[7].split(",").map((p) => p.split(":")[0])));
  for (const id of itemIds) {
    const it = items[id];
    if (it.store !== "net" || !used.has(id)) continue;
    assert.ok(it.kind === "raw" || it.buyable, "ara mamul alınamaz ve ham madde değil: " + id);
    if (it.recipe) assert.equal(it.kind, "part", id);
  }
  // Atölye malzemesi (board, kit) da tedarik edilebilir.
  for (const id of ["board", "kit"]) assert.ok(items[id].buyable, id);
  for (const id of recipeIds)
    for (const i of items[id].recipe.inputs)
      if (items[i.item].store === "plant")
        assert.equal(items[i.item].branch, items[id].branch, `${id} girdisi ${i.item} başka kolun sanayi ürünü`);
  for (const id of recipeIds)
    for (const i of items[id].recipe.inputs)
      if (items[i.item].store === "goods") assert.fail("mobilya mamulü girdi olamaz: " + id);
});

test("katalog: eski kimlikler mevcut ve src/catalog.ts, src/industry.ts ile uyumlu", () => {
  for (const id of ["chair", "table", "shelf"]) {
    assert.ok(items[id] && producibleIds.includes(id), id);
    assert.equal(items[id].store, "goods");
    assert.equal(items[id].price, legacyCatalog[id].basePrice, id + " fiyatı");
    assert.equal(items[id].freight, legacyCatalog[id].shippingPerUnit, id + " nakliyesi");
  }
  assert.deepEqual([...products], ["chair", "table", "shelf"]);
  for (const id of ["board", "kit"]) {
    assert.ok(items[id], id);
    assert.equal(items[id].store, "material");
    assert.equal(items[id].name, legacyMaterials[id].name);
    assert.ok(items[id].recipe, id + " ağda da üretilebilir");
    assert.ok(items[id].ref <= legacyMaterials[id].price, id + " ağ üretimi liste fiyatından ucuz");
  }
  assert.deepEqual(Object.keys(LEGACY_PLANT_ITEMS).length, 7);
  assert.deepEqual(
    Object.values(LEGACY_PLANT_ITEMS).map((v) => v.sector).sort(),
    [...sectorIds].sort(),
    "her sanayi ürünü bir sektörle eşleşir",
  );
  for (const [id, info] of Object.entries(LEGACY_PLANT_ITEMS)) {
    assert.ok(items[id] && producibleIds.includes(id), id);
    assert.equal(items[id].store, "plant");
    assert.equal(items[id].branch, info.sector);
    assert.equal(items[id].price, sectors[info.sector].price, id + " fiyatı");
    assert.equal(items[id].vol, 1);
  }
});

test("katalog: her ürünün fiyatı pozitif ve vergi/nakliye sonrası kendi üretimi kârlı (price*0.93 > ref)", () => {
  for (const id of itemIds) {
    const it = items[id];
    if (it.kind === "raw") {
      assert.ok(it.ref > 0 && it.price === 0, id);
      continue;
    }
    assert.ok(it.price > 0, id + " fiyatı");
    assert.ok(it.ref > 0, id + " maliyeti");
    assert.ok(it.price * 0.93 > it.ref, `${id}: price*0.93=${it.price * 0.93} ref=${it.ref}`);
  }
});

// ── 2. Arbitraj yok ───────────────────────────────────────────────────────────

test("arbitraj yok: alınabilir ve satılabilir her ürünün alış fiyatı, en iyi gün ve kalite 100 net satışından yüksek", () => {
  let checked = 0;
  for (const id of itemIds) {
    const it = items[id];
    if (!it.buyable || !it.sellable) continue;
    // En iyi gün: fiyat döngüsünün en yüksek çarpanı (×1,10); kalite 100 → çarpan tam.
    const base = Math.round((it.price * 110) / 100);
    for (const supplier of Object.keys(SUPPLIERS))
      for (const qty of [1, 500]) {
        const q = supplyQuote(id, supplier, qty);
        if (q.reason) continue;
        const gross = base * qty;
        const net = (gross - Math.round((gross * 5) / 100) - it.freight * qty) / qty;
        assert.ok(q.unit > net, `${id} ${supplier} x${qty}: alış ${q.unit} <= satış ${net}`);
        checked++;
      }
  }
  assert.ok(checked > 100, "denetlenen çift sayısı " + checked);
});

// ── Zincirler ve yeni üretim komutları ────────────────────────────────────────

test("zincir: tomruk → board → mdf → çalışma masası gerçek komutlarla üretilir", () => {
  const s = sim();
  const hizar = s.buy("hizar"),
    pres = s.buy("panel-presi"),
    cnc = s.buy("ahsap-cnc");
  s.supply("tomruk", 40);
  s.supply("tutkal", 40);
  s.supply("kit", 5);
  assert.equal(haveOf(s.g, "tomruk"), 0, "teslimat süresi dolmadan stok yok");
  s.wait(150_000);
  assert.equal(haveOf(s.g, "tomruk"), 40);
  assert.equal(s.g.materials.kit.qty, 5, "kit atölye malzeme deposuna girer");

  s.queue(hizar, "board", 2);
  s.drain();
  assert.equal(s.g.materials.board.qty, 16, "2 parti × 8 tahta");
  assert.equal(haveOf(s.g, "tomruk"), 36);

  s.queue(pres, "mdf", 2);
  s.drain();
  assert.equal(s.g.net.stock.mdf.qty, 8);
  assert.equal(s.g.materials.board.qty, 10);
  assert.equal(haveOf(s.g, "tutkal"), 32);

  s.queue(cnc, "calisma-masasi", 2);
  s.drain();
  const table = s.g.net.stock["calisma-masasi"];
  assert.ok(table && table.qty >= 5 && table.qty <= 6, "masa " + table?.qty);
  assert.equal(haveOf(s.g, "mdf"), 4);
  assert.equal(s.g.materials.kit.qty, 3);
  assert.ok(table.cost > 0 && table.qp >= 40 * table.qty && table.qp <= 100 * table.qty);
  check(s.g);
});

test("zincir: granül → plastik gövde; bakır/yonga → sensör ve kontrol ünitesi", () => {
  const s = sim();
  // Plastik kolu: fabrika gerçek komutla alınır.
  assert.throws(() => s.run("lineBuy", { machine: "enjeksiyon" }), /fabrikasını önce/);
  s.unlock("plastics");
  const enj = s.buy("enjeksiyon");
  s.stock("granul", 40);
  s.stock("pigment", 10);
  assert.throws(() => s.queue(enj, "plastik-govde", 1), /seviyesi 2/, "gövde seviye 2 ister");
  s.up(enj, "tier");
  s.queue(enj, "plastik-govde", 2);
  s.drain();
  assert.ok(s.g.net.stock["plastik-govde"].qty >= 11, "gövde " + s.g.net.stock["plastik-govde"].qty);

  // Elektronik kolu.
  s.unlock("electronics");
  const ext = s.buy("ekstruder"),
    pcb = s.buy("pcb"),
    smt = s.buy("smt"),
    kablo = s.buy("kablo"),
    mon = s.buy("elektronik-montaj");
  s.up(ext, "tier");
  s.up(smt, "tier");
  s.up(mon, "tier");
  for (const [item, qty] of [["bakir", 10], ["pasif-bilesen", 10], ["silikon-yonga", 10], ["granul", 20]]) s.stock(item, qty);
  const steps = [
    [pcb, "bos-pcb"],
    [smt, "devre-karti"],
    [smt, "sensor"],
    [ext, "kablo-kilifi"],
    [kablo, "bakir-kablo"],
  ];
  for (const [line, item] of steps) {
    s.queue(line, item, 1);
    s.drain();
    assert.ok(s.g.net.stock[item]?.qty >= 1, item + " üretilemedi");
  }
  s.queue(mon, "kontrol-unitesi", 1);
  s.drain();
  assert.ok(s.g.net.stock["kontrol-unitesi"].qty >= 1);
  assert.ok(s.g.net.stock.sensor.qty >= 5);
  assert.ok(s.g.net.stock["devre-karti"].qty >= 1 && haveOf(s.g, "devre-karti") === s.g.net.stock["devre-karti"].qty, "devre kartı: 4 üretildi, 2 tüketildi");
  assert.ok(haveOf(s.g, "devre-karti") <= 2 && haveOf(s.g, "plastik-govde") >= 10);
  check(s.g);
});

// ── 4. Rezervasyon ────────────────────────────────────────────────────────────

test("rezervasyon: girdi stoktan düşer ve aynı stokla ikinci iş reddedilir", () => {
  const s = sim();
  const hizar = s.buy("hizar");
  s.stock("tomruk", 2);
  assert.equal(haveOf(s.g, "tomruk"), 2);
  const cash = s.g.cash;
  s.queue(hizar, "board", 1);
  assert.equal(haveOf(s.g, "tomruk"), 0, "girdi kuyruğa alınınca stoktan düşer");
  assert.ok(s.g.cash < cash + 5_000_000, "enerji ve işçilik kasadan çıkar");
  s.fails("lineQueue", { line: hizar, item: "board", qty: 1 }, /Tomruk stoğu eksik|eksik/);
  check(s.g);
});

test("rezervasyon: lineCancel malzemeyi aynı maliyet ve kalite puanıyla, enerji+işçiliği kasaya iade eder", () => {
  const s = sim();
  const hizar = s.buy("hizar"),
    pres = s.buy("panel-presi");
  s.stock("tomruk", 20);
  s.stock("tutkal", 40);
  s.queue(hizar, "ahsap-kaplama", 1); // kalite puanı BASE_QUALITY'den farklı bir girdi üretmek için
  s.queue(hizar, "board", 2);
  s.drain();
  // board atölye deposuna girer; kalite puanlı ağ girdisi için kaplama + tutkal kullanan kontrplak.
  s.stock("tomruk", 20);
  s.queue(hizar, "ahsap-kaplama", 2);
  s.queue(hizar, "ahsap-kaplama", 2);
  s.drain();
  assert.ok(qualityOf(s.g, "ahsap-kaplama") !== 70, "kaplama kalitesi tedarik kalitesinden farklı");
  s.queue(pres, "kontrplak", 1); // 10 kaplama + 3 tutkal
  const before = clone({ cash: s.g.cash, stock: s.g.net.stock, jobs: s.line(pres).jobs, materials: s.g.materials, wip: netValue(s.g.net), maintenance: s.g.maintenance });
  s.queue(pres, "kontrplak", 1); // ikinci iş: ilkinin arkasında, başlamamış
  const job = s.line(pres).jobs[1];
  assert.ok(job.start > s.g.last, "ikinci iş başlamamış");
  assert.ok(s.g.cash < before.cash + 5_000_000);
  assert.notDeepEqual(clone(s.g.net.stock), before.stock);
  const cashAfterQueue = s.g.cash;
  s.run("lineCancel", { line: pres });
  assert.equal(s.g.cash - cashAfterQueue, job.paid, "enerji+işçilik iade");
  assert.deepEqual(clone(s.g.net.stock), before.stock, "ağ stoğu (maliyet ve kalite puanı dahil) birebir geri döndü");
  assert.deepEqual(clone(s.line(pres).jobs), before.jobs);
  assert.deepEqual(clone(s.g.materials), before.materials);
  assert.equal(netValue(s.g.net), before.wip);
  check(s.g);
});

test("rezervasyon: kasa ve stok iptalden sonra tam eski hâlinde; başlamış iş iptal edilemez", () => {
  const s = sim();
  const hizar = s.buy("hizar");
  s.stock("tomruk", 10);
  s.fund(10_000_000);
  s.run("lineQueue", { line: hizar, item: "board", qty: 1 });
  // Tek iş hemen başladı (start == now): iptal edilemez.
  s.fails("lineCancel", { line: hizar }, /Başlamış iş iptal edilemez/);
  assert.equal(haveOf(s.g, "tomruk"), 8);
  const afterFirst = { cash: s.g.cash, tomruk: clone(s.g.net.stock.tomruk) };
  s.run("lineQueue", { line: hizar, item: "board", qty: 1 });
  assert.equal(haveOf(s.g, "tomruk"), 6);
  s.run("lineCancel", { line: hizar });
  assert.equal(s.g.cash, afterFirst.cash, "kasa iptalden sonra tam eski hâlinde");
  assert.deepEqual(clone(s.g.net.stock.tomruk), afterFirst.tomruk, "stok (maliyet, kalite puanı) tam eski hâlinde");
  assert.equal(s.line(hizar).jobs.length, 1);
  // İlk iş sürerken bile ikinci iptalden sonra kalan iş başlamış sayılır.
  s.fails("lineCancel", { line: hizar }, /Başlamış/);
  // Bitince işi iptal edecek bir şey kalmaz.
  s.drain();
  s.fails("lineCancel", { line: hizar }, /Başlamış/);
  check(s.g);
});

// ── 5. Muhasebe: tohumlu rastgele komut dizileri ──────────────────────────────

const WORKSHOP_CMDS = ["buy", "hire", "assign", "start", "sell", "reserve", "deliver", "decline", "accept", "finish", "upgrade"];
function randomRun(seed, steps) {
  const rand = rng(seed * 7919 + 13);
  const pick = (a) => a[Math.floor(rand() * a.length)];
  const s = sim(T0 + seed * 1000);
  const stats = { ok: 0, fail: 0, ticks: 0, made: 0, sold: 0, orders: 0, scrapped: 0 };
  const rich = seed % 2 === 1;
  if (rich) {
    s.fund(3_000_000_000);
    for (const sec of sectorIds) s.unlock(sec);
  }
  const owned = () => Object.values(machines).filter((m) => m.branch === "furniture" || s.g.plants[m.branch]);
  const attempt = (cmd, arg) => {
    const prev = s.g;
    const before = clone(prev);
    const nv0 = netValue(prev.net) + stockValue(prev) + prev.writeoffs;
    try {
      s.g = advance(prev, cmd, s.t, arg);
      stats.ok++;
      if (cmd === "netTick") {
        stats.ticks++;
        assert.equal(netValue(s.g.net) + stockValue(s.g) + s.g.writeoffs, nv0, "netTick: yarı mamul maliyeti stoğa/zarara aynen geçer");
      }
    } catch (e) {
      stats.fail++;
      assert.deepEqual(clone(prev), before, "reddedilen komut durumu değiştirmedi: " + cmd + " " + e.message);
      s.g = prev;
    }
    check(s.g, `seed=${seed} cmd=${cmd}`);
  };
  const settle = () => {
    for (let c = due(s.g, s.t); c; c = due(s.g, s.t)) attempt(c, {});
  };
  // Kasa tükenince kısa bir ödülle devam: doğrulanabilir durum (grants) olarak eklenir.
  for (let step = 0; step < steps; step++) {
    if (s.g.cash < 3_000_000) s.fund(8_000_000);
    const r = rand();
    const g = s.g;
    const lines = g.net.lines;
    if (r < 0.1) {
      const m = pick(owned());
      attempt("lineBuy", { machine: m.id });
    } else if (r < 0.3 && lines.length) {
      // Eksik girdiyi tedarik et.
      const l = pick(lines);
      const cand = recipeIds.filter((id) => items[id].recipe.machine === l.machine);
      const id = pick(cand);
      const lots = 1 + Math.floor(rand() * 2);
      const p = planJob(g, l.id, id, lots, s.t);
      for (const i of p.inputs)
        if (i.have < i.need && items[i.item].buyable) {
          const supplier = pick(["yerel", "bolge", "ithal"]);
          const qty = Math.max(i.need - i.have, supplier === "ithal" ? 100 : 1) + Math.floor(rand() * 4) * (rand() < 0.1 ? 200 : 1);
          attempt("supply", { item: i.item, supplier, qty });
        }
    } else if (r < 0.55) {
      const ready = recipeIds.filter((id) => itemStatus(g, id, s.t).status === "ready");
      if (ready.length) {
        const id = pick(ready);
        const line = itemStatus(g, id, s.t).line;
        attempt("lineQueue", { line, item: id, qty: 1 + Math.floor(rand() * 2) });
      }
    } else if (r < 0.7) {
      const big = rand() < 0.08;
      s.t += big ? 9 * HOUR + Math.floor(rand() * 40 * HOUR) : 5000 + Math.floor(rand() * 20 * MIN);
      settle();
    } else if (r < 0.8) {
      const sellable = Object.keys(g.net.stock).filter((id) => items[id].sellable);
      if (sellable.length) {
        const id = pick(sellable);
        const today = 1 + Math.floor((Math.max(g.last, s.t) - g.born) / DAY);
        const m = netMarket(g, id, today);
        const qty = 1 + Math.floor(rand() * Math.max(1, Math.min(haveOf(g, id), m.demand + 2)));
        const had = g.sold;
        attempt("netSell", { item: id, qty });
        stats.sold += s.g.sold - had;
      }
    } else if (r < 0.84 && lines.length) {
      attempt("lineCancel", { line: pick(lines).id });
    } else if (r < 0.88 && lines.length) {
      attempt("lineService", { line: pick(lines).id });
    } else if (r < 0.93 && lines.length) {
      attempt("lineUpgrade", { line: pick(lines).id, module: pick(["tier", "speed", "size", "power", "yield", "quality", "care"]) });
    } else if (r < 0.94) {
      attempt("depotUpgrade", {});
    } else {
      const cmd = pick(WORKSHOP_CMDS);
      const offer = g.offers.length ? pick(g.offers) : null;
      const order = g.orders.length ? pick(g.orders) : null;
      const arg = { id: cmd === "accept" || cmd === "decline" ? offer?.id : order?.id, qty: 1 + Math.floor(rand() * 5), product: pick(["chair", "table", "shelf"]) };
      attempt(cmd, arg);
      if (cmd === "accept" && s.g.orders.length) stats.orders++;
    }
    stats.made = s.g.net.made;
    stats.scrapped = s.g.net.scrap;
  }
  return stats;
}

test("muhasebe: 20 tohum × 320 adım rastgele komut; varlık−borç=özkaynak, validate, stok/kasa ≥ 0, netTick maliyet korunumu", () => {
  const total = { ok: 0, fail: 0, ticks: 0, made: 0, sold: 0, orders: 0, scrapped: 0 };
  for (let seed = 1; seed <= 20; seed++) {
    const st = randomRun(seed, 320);
    for (const k of Object.keys(total)) total[k] += st[k];
  }
  // Test boş geçmesin: hatlar kurulup üretim, satış ve fire gerçekten oluşmuş olmalı.
  assert.ok(total.ok > 2000, "başarılı komut " + total.ok);
  assert.ok(total.ticks > 100, "netTick " + total.ticks);
  assert.ok(total.made > 500, "üretilen " + total.made);
  assert.ok(total.sold > 50, "satılan " + total.sold);
});

test("muhasebe: tamamlanan işin yarı mamul tutarı çıktı stok maliyetine eşit; fire maliyeti sağlam ürüne yüklenir", () => {
  const s = sim();
  const hizar = s.buy("hizar");
  s.stock("tomruk", 120);
  let lostTotal = 0;
  for (let i = 0; i < 40; i++) {
    if (s.line(hizar).wear > 800) s.run("lineService", { line: hizar });
    s.queue(hizar, "ahsap-kaplama", 2);
    const job = s.line(hizar).jobs[0];
    const cost0 = s.g.net.stock["ahsap-kaplama"]?.cost ?? 0,
      qty0 = s.g.net.stock["ahsap-kaplama"]?.qty ?? 0,
      scrap0 = s.g.net.scrap,
      nv0 = netValue(s.g.net);
    s.drain();
    const st = s.g.net.stock["ahsap-kaplama"];
    assert.equal(st.cost - cost0, job.wip, "iş " + i + ": stok maliyeti artışı = yarı mamul tutarı");
    const lost = s.g.net.scrap - scrap0;
    lostTotal += lost;
    assert.equal(st.qty - qty0, 20 - lost, "çıktı = parti − fire");
    assert.equal(netValue(s.g.net), nv0 - job.wip + job.wip, "ağ değeri değişmez");
    check(s.g);
  }
  assert.ok(lostTotal > 0, "fire gerçekten oluşmalı");
  // Birim maliyet fireli: toplam maliyet sağlam adetlere bölünür (fire başına ayrı maliyet yok).
  const st = s.g.net.stock["ahsap-kaplama"];
  assert.ok(st.cost / st.qty > items["ahsap-kaplama"].ref * 0.9);
});

// ── 6. Fire ve kalite ─────────────────────────────────────────────────────────

test("fire: frac birikimi uzun dönemde scrapBps ile birebir uyumlu (kesirli fire kaybolmaz)", () => {
  const s = sim();
  const hizar = s.buy("hizar");
  s.stock("tomruk", 150);
  const r = items["ahsap-kaplama"].recipe;
  let sumBps = 0,
    units = 0;
  for (let i = 0; i < 100; i++) {
    if (s.line(hizar).wear > 700) s.run("lineService", { line: hizar });
    s.queue(hizar, "ahsap-kaplama", 1);
    // Bitiş anındaki aşınmayla fire oranı: iş bitmeden önceki aşınma ile hesaplanır.
    sumBps += r.out * scrapBps(s.line(hizar), r);
    units += r.out;
    s.drain();
  }
  const l = s.line(hizar);
  assert.equal(s.g.net.scrap, Math.floor(sumBps / 10_000), "toplam fire = ⌊Σ adet×bps / 10000⌋");
  assert.equal(l.frac, sumBps % 10_000, "kalan kesir frac'te saklı");
  assert.equal(s.g.net.made + s.g.net.scrap, units);
  const rate = s.g.net.scrap / units;
  assert.ok(Math.abs(rate - sumBps / units / 10_000) < 1 / units + 1e-9, "fire oranı scrapBps ile uyumlu: " + rate);
  check(s.g);
});

test("fire: yield modülü fireyi azaltır; quality modülü ve hat seviyesi satış fiyatını artırır", () => {
  const run = (yieldLevel, qualityLevel, tier) => {
    const s = sim();
    const hizar = s.buy("hizar");
    for (let i = 0; i < yieldLevel; i++) s.up(hizar, "yield");
    for (let i = 0; i < qualityLevel; i++) s.up(hizar, "quality");
    if (tier) s.up(hizar, "tier");
    s.stock("tomruk", 100);
    for (let i = 0; i < 45; i++) {
      if (s.line(hizar).wear > 700) s.run("lineService", { line: hizar });
      s.queue(hizar, "ahsap-kaplama", 2);
      s.drain();
    }
    const today = 1 + Math.floor((s.g.last - s.g.born) / DAY);
    return { scrap: s.g.net.scrap, made: s.g.net.made, quality: qualityOf(s.g, "ahsap-kaplama"), price: netMarket(s.g, "ahsap-kaplama", today).price, today };
  };
  const base = run(0, 0, false);
  const yielded = run(3, 0, false);
  assert.ok(yielded.scrap < base.scrap, `yield: ${yielded.scrap} < ${base.scrap}`);
  assert.ok(yielded.made > base.made);
  const q = run(0, 3, false);
  assert.ok(q.quality > base.quality, `kalite ${q.quality} > ${base.quality}`);
  assert.equal(q.today, base.today);
  assert.ok(q.price > base.price, `fiyat ${q.price} > ${base.price}`);
  const t2 = run(0, 0, true);
  assert.ok(t2.quality > base.quality && t2.price > base.price, "seviye 2 hat kalite ve fiyatı artırır");
  assert.equal(scrapBps({ tier: 1, mods: { yield: 3 }, wear: 0 }, { tier: 1 }), 60);
  assert.ok(lineStats({ tier: 1, mods: { quality: 3, speed: 0, size: 0, power: 0, care: 0, yield: 0 }, wear: 0 }).quality > lineStats({ tier: 1, mods: { quality: 0, speed: 0, size: 0, power: 0, care: 0, yield: 0 }, wear: 0 }).quality);
});

test("aşınma: WEAR_STOP'ta yeni iş engellenir, lineService aşınmayı sıfırlar ve gider yazar", () => {
  const s = sim();
  const hizar = s.buy("hizar");
  s.stock("tomruk", 150);
  let blocked = false;
  for (let i = 0; i < 60 && !blocked; i++) {
    try {
      s.queue(hizar, "ahsap-kaplama", 1);
    } catch (e) {
      assert.match(e.message, /bakım bekliyor/);
      blocked = true;
      break;
    }
    s.drain();
  }
  assert.ok(blocked, "aşınma sınırında yeni iş reddedilmeli");
  const l = s.line(hizar);
  assert.ok(l.wear >= WEAR_STOP - 20 && l.wear <= 1000, "aşınma " + l.wear);
  assert.equal(planJob(s.g, hizar, "ahsap-kaplama", 1, s.t).ok, false);
  assert.equal(itemStatus(s.g, "ahsap-kaplama", s.t).status, "busy");
  const cost = serviceCost(l),
    cash = s.g.cash,
    maint = s.g.maintenance,
    prof = profit(s.g);
  assert.ok(cost > 0);
  s.run("lineService", { line: hizar });
  assert.equal(s.line(hizar).wear, 0);
  assert.equal(cash - s.g.cash, cost);
  assert.equal(s.g.maintenance - maint, cost, "bakım gideri yazılır");
  assert.equal(prof - profit(s.g), cost, "kâr bakım gideri kadar düşer");
  s.fails("lineService", { line: hizar }, /Bakım için/);
  assert.doesNotThrow(() => s.queue(hizar, "ahsap-kaplama", 1));
  check(s.g);
});

// ── 7. Kapasite ───────────────────────────────────────────────────────────────

test("kapasite: depo dolunca supply ve lineQueue reddedilir; depotUpgrade sonrası kabul edilir", () => {
  const s = sim();
  const hizar = s.buy("hizar");
  assert.equal(depotCapacity(s.g.net), 2000);
  s.stock("tomruk", 332); // 332 × 6 = 1992
  s.stock("tutkal", 8); // + 8 = 2000: depo tam dolu
  assert.equal(depotUsed(s.g.net), 2000);
  s.fund(50_000_000);
  s.fails("supply", { item: "tutkal", supplier: "bolge", qty: 1 }, /Depoda yer yok/);
  // 1 parti kaplama: girdi 6 hacim çıkar, 10 hacim eklenir → taşar.
  s.fails("lineQueue", { line: hizar, item: "ahsap-kaplama", qty: 1 }, /Depoda yer yok/);
  assert.equal(s.g.net.lines[0].jobs.length, 0);
  const cash = s.g.cash,
    invest0 = s.g.investment;
  s.fund(DEPOT_PRICE[1]);
  s.run("depotUpgrade", {});
  assert.equal(s.g.net.depot, 1);
  assert.equal(depotCapacity(s.g.net), DEPOT_CAPACITY[1]);
  assert.equal(s.g.cash, cash + DEPOT_PRICE[1] - DEPOT_PRICE[1], "depo bedeli kasadan düşer");
  assert.equal(s.g.investment - invest0, DEPOT_PRICE[1], "depo bedeli yatırım olarak yazılır");
  s.run("supply", { item: "tutkal", supplier: "bolge", qty: 1 });
  s.run("lineQueue", { line: hizar, item: "ahsap-kaplama", qty: 1 });
  check(s.g);
  // Yoldaki tedarik de yer tutar.
  const s2 = sim();
  s2.supply("tomruk", 333);
  s2.fund(10_000_000);
  s2.fails("supply", { item: "tomruk", supplier: "bolge", qty: 1 }, /Depoda yer yok/);
  // Depo seviyesi tavandayken artık yükseltilemez.
  s2.g = { ...s2.g, net: { ...s2.g.net, depot: DEPOT_CAPACITY.length - 1 } };
  s2.fund(10_000_000_000);
  s2.fails("depotUpgrade", {}, /en büyük/);
});

// ── 8. Tedarik ────────────────────────────────────────────────────────────────

test("tedarik: teslim süresi (lead) dolmadan stok gelmez; dolunca netTick due döner", () => {
  for (const [supplier, lead] of [["yerel", 20_000], ["bolge", 150_000]]) {
    const s = sim();
    s.supply("tomruk", 10, supplier);
    const d = s.g.net.deliveries[0];
    assert.equal(d.at, s.g.last + lead);
    s.t = d.at - 1;
    assert.equal(due(s.g, s.t), undefined, "lead dolmadan due yok");
    assert.equal(netDue(s.g, s.t), false);
    s.settle();
    assert.equal(haveOf(s.g, "tomruk"), 0);
    assert.equal(s.g.net.deliveries.length, 1);
    s.t = d.at;
    assert.equal(due(s.g, s.t), "netTick");
    s.settle();
    assert.equal(haveOf(s.g, "tomruk"), 10);
    assert.equal(s.g.net.deliveries.length, 0);
    check(s.g);
  }
});

test("tedarik: ithal en az 100 ve yalnız ham madde; yerel/bölge ara mamulü satar; toplu indirim ≥ 500", () => {
  const s = sim();
  s.fund(1_000_000_000);
  s.fails("supply", { item: "tomruk", supplier: "ithal", qty: 99 }, /en az 100/);
  s.fails("supply", { item: "mdf", supplier: "ithal", qty: 100 }, /satmıyor/);
  s.fails("supply", { item: "tomruk", supplier: "bolge", qty: 5001 }, /5000/);
  s.fails("supply", { item: "tomruk", supplier: "bolge", qty: 0 }, /en az/);
  s.fails("supply", { item: "tomruk", supplier: "yok", qty: 1 }, /Tedarikçi/);
  s.fails("supply", { item: "yok", supplier: "bolge", qty: 1 }, /Ürün seçin/);
  s.fails("supply", { item: "chair", supplier: "bolge", qty: 1 }, /satmıyor/);
  s.run("supply", { item: "tomruk", supplier: "ithal", qty: 100 });
  assert.doesNotThrow(() => s.run("supply", { item: "mdf", supplier: "bolge", qty: 5 }));
  // Toplu indirim ham maddede 500'den başlar; ara mamulde yok.
  for (const sup of Object.keys(SUPPLIERS)) {
    const a = supplyQuote("tutkal", sup, BULK_QTY - 1),
      b = supplyQuote("tutkal", sup, BULK_QTY);
    assert.equal(a.bulk, false);
    assert.equal(b.bulk, true);
    assert.ok(b.unit < a.unit, `${sup}: ${b.unit} < ${a.unit}`);
    assert.ok(b.unit <= Math.ceil(a.unit * 0.95) + 1);
  }
  assert.equal(supplyQuote("mdf", "bolge", 500).bulk, false);
  assert.equal(supplyQuote("mdf", "bolge", 500).unit, supplyQuote("mdf", "bolge", 1).unit);
  // Tedarik ucuzluğu: ithal < bölge < yerel.
  const u = (sup) => supplyQuote("granul", sup, 100).unit;
  assert.ok(u("ithal") < u("bolge") && u("bolge") < u("yerel"));
  // Kasa tam toplam kadar azalır.
  const s2 = sim();
  const q = supplyQuote("granul", "bolge", 500);
  const cash = s2.g.cash;
  s2.run("supply", { item: "granul", supplier: "bolge", qty: 500 });
  assert.equal(cash - s2.g.cash, q.total);
  assert.equal(netValue(s2.g.net), q.total, "yoldaki tedarik peşin ödenmiş varlıktır");
  check(s2.g);
});

test("tedarik: gecikme deterministik (aynı kayıt aynı sonuç) ve ithalde gerçekten görülür", () => {
  const at = (born) => {
    const s = sim(born);
    s.fund(500_000_000);
    s.run("supply", { item: "tomruk", supplier: "ithal", qty: 100 });
    return s.g.net.deliveries[0].at - s.g.last;
  };
  let late = 0,
    onTime = 0;
  for (let i = 0; i < 200; i++) {
    const born = T0 + i * 7919;
    const a = at(born),
      b = at(born);
    assert.equal(a, b, "aynı oyun aynı gecikme");
    assert.ok(a === SUPPLIERS.ithal.lead || a === SUPPLIERS.ithal.lead + SUPPLIERS.ithal.delay, "gecikme " + a);
    if (a === SUPPLIERS.ithal.lead) onTime++;
    else late++;
  }
  assert.ok(late > 10 && late < 70, "gecikme oranı ~%15: " + late + "/200");
  assert.ok(onTime > 100);
  // Gecikmesiz tedarikçiler asla gecikmez.
  for (const sup of ["yerel", "bolge"]) {
    const s = sim();
    s.run("supply", { item: "tomruk", supplier: sup, qty: 1 });
    assert.equal(s.g.net.deliveries[0].at - s.g.last, SUPPLIERS[sup].lead);
  }
  // Kayıttan okuyup tekrar oynatmak aynı sonucu verir.
  const s = sim();
  s.fund(500_000_000);
  s.run("supply", { item: "tomruk", supplier: "ithal", qty: 100 });
  const copy = clone(s.g);
  assert.deepEqual(clone(advance(copy, "supply", s.t, { item: "tomruk", supplier: "ithal", qty: 100 }).net.deliveries[1]), clone(advance(s.g, "supply", s.t, { item: "tomruk", supplier: "ithal", qty: 100 }).net.deliveries[1]));
});

test("tedarik: en çok 8 yoldaki sipariş", () => {
  const s = sim();
  s.fund(1_000_000_000);
  for (let i = 0; i < 8; i++) s.run("supply", { item: "tutkal", supplier: "bolge", qty: 1 });
  s.fails("supply", { item: "tutkal", supplier: "bolge", qty: 1 }, /en çok 8/);
});

// ── 9. Satış ──────────────────────────────────────────────────────────────────

function kaplamaStock(lots = 4) {
  const s = sim();
  const hizar = s.buy("hizar");
  s.stock("tomruk", 20);
  for (let i = 0; i < lots / 2; i++) s.queue(hizar, "ahsap-kaplama", 2);
  s.drain();
  return { s, hizar };
}
const dayOf = (s) => 1 + Math.floor((s.g.last - s.g.born) / DAY);

test("satış: günlük talep sınırı; aşan ikinci satış reddedilir; yeni günde talep yenilenir", () => {
  const { s } = kaplamaStock(4);
  assert.ok(haveOf(s.g, "ahsap-kaplama") >= 30);
  const today = dayOf(s);
  const m = netMarket(s.g, "ahsap-kaplama", today);
  assert.ok(m.demand > 0 && m.demand < haveOf(s.g, "ahsap-kaplama"), "talep " + m.demand);
  const half = Math.floor(m.demand / 2);
  const cash = s.g.cash;
  s.run("netSell", { item: "ahsap-kaplama", qty: half });
  assert.ok(s.g.cash > cash);
  assert.equal(netMarket(s.g, "ahsap-kaplama", today).demand, m.demand - half);
  // Kalan talebi aşan satış reddedilir.
  s.fails("netSell", { item: "ahsap-kaplama", qty: m.demand - half + 1 }, /talep yetersiz/);
  s.run("netSell", { item: "ahsap-kaplama", qty: m.demand - half });
  assert.equal(netMarket(s.g, "ahsap-kaplama", today).demand, 0);
  s.fails("netSell", { item: "ahsap-kaplama", qty: 1 }, /talep yetersiz/);
  check(s.g);
  // Yeni gün: sayaç sıfırlanır.
  s.wait(DAY);
  const t2 = dayOf(s);
  assert.ok(t2 > today);
  const m2 = netMarket(s.g, "ahsap-kaplama", t2);
  assert.ok(m2.demand > 0, "yeni günde talep yenilendi");
  assert.equal(s.g.net.sales["ahsap-kaplama"] ?? 0, 0, "gün değişince satış sayacı sıfır");
  s.run("netSell", { item: "ahsap-kaplama", qty: 1 });
  assert.equal(s.g.net.sales["ahsap-kaplama"], 1);
  assert.equal(s.g.net.saleDay, t2);
  check(s.g);
});

test("satış: stoktan fazla ve geçersiz miktar satılamaz; satılamaz ürünler reddedilir; kasa/maliyet hesabı doğru", () => {
  const { s } = kaplamaStock(2);
  const have = haveOf(s.g, "ahsap-kaplama");
  const st = s.g.net.stock["ahsap-kaplama"];
  s.fails("netSell", { item: "ahsap-kaplama", qty: have + 1 }, /yetersiz/);
  s.fails("netSell", { item: "ahsap-kaplama", qty: 0 }, /yetersiz/);
  s.fails("netSell", { item: "ahsap-kaplama", qty: 1.5 }, /yetersiz/);
  s.fails("netSell", { item: "ahsap-kaplama", qty: -1 }, /yetersiz/);
  s.fails("netSell", { item: "tomruk", qty: 1 }, /satılmaz/);
  s.fails("netSell", { item: "chair", qty: 1 }, /satılmaz/);
  s.fails("netSell", { item: "yok", qty: 1 }, /satılmaz/);
  const m = netMarket(s.g, "ahsap-kaplama", dayOf(s));
  const qty = Math.min(have, m.demand, 5);
  const cash = s.g.cash,
    cogs = s.g.cogs,
    sold = s.g.sold;
  const basis = Math.round((st.cost * qty) / st.qty);
  s.run("netSell", { item: "ahsap-kaplama", qty });
  const gross = m.price * qty,
    tax = Math.round((gross * 5) / 100),
    freight = items["ahsap-kaplama"].freight * qty;
  assert.equal(s.g.cash - cash, gross - tax - freight);
  assert.equal(s.g.cogs - cogs, basis);
  assert.equal(s.g.sold - sold, qty);
  check(s.g);
});

test("satış: siparişe ayrılmış ağ stoğu netSell ile satılamaz (çift satış yok)", () => {
  const { s } = kaplamaStock(4);
  const have = s.g.net.stock["ahsap-kaplama"].qty;
  const offer = { id: "1-9", customer: 0, product: "ahsap-kaplama", qty: have - 3, price: 9_000_000, shipping: 40_000, rep: 2, dueDay: 9, ceiling: 9_500_000 };
  s.g = { ...s.g, offers: [offer] };
  s.run("accept", { id: "1-9" });
  s.run("reserve", { id: "1-9" });
  const st = s.g.net.stock["ahsap-kaplama"];
  assert.equal(st.reserved, have - 3);
  assert.equal(haveOf(s.g, "ahsap-kaplama"), 3);
  assert.equal(available(s.g, "ahsap-kaplama"), 3);
  s.fails("netSell", { item: "ahsap-kaplama", qty: 4 }, /yetersiz/);
  s.run("netSell", { item: "ahsap-kaplama", qty: 3 });
  assert.equal(s.g.net.stock["ahsap-kaplama"].reserved, have - 3, "ayrılmış stok dokunulmadı");
  assert.equal(s.g.net.stock["ahsap-kaplama"].qty, have - 3);
  s.fails("netSell", { item: "ahsap-kaplama", qty: 1 }, /yetersiz/);
  // Ayrılmış stok iş girdisi olarak da çekilemez.
  const pres = s.buy("panel-presi");
  s.stock("tutkal", 10);
  s.fails("lineQueue", { line: pres, item: "kontrplak", qty: 1 }, /eksik/);
  check(s.g);
});

// ── 10. Siparişler ────────────────────────────────────────────────────────────

/** Hizar hattı + kaplama stoğu hazır, ertesi gün teklifleri üretilmiş; ağ ürünlü (kaplama) teklifli bir oyun bulur. */
function orderGame() {
  for (let i = 0; i < 200; i++) {
    const s = sim(T0 + i * 12_345);
    const hizar = s.buy("hizar");
    s.stock("tomruk", 12);
    for (let k = 0; k < 4; k++) s.queue(hizar, "ahsap-kaplama", 2);
    s.drain();
    s.wait(1000);
    const o = s.g.offers.find((x) => x.product === "ahsap-kaplama" && x.qty <= s.g.net.stock["ahsap-kaplama"].qty);
    if (o) return { s, o };
  }
  assert.fail("ağ ürünlü teklif bulunamadı");
}

test("siparişler: hat varken generateOffers ağ ürünlerini üretir; teklifler geçerli ve ürünler üretilebilir", () => {
  const s = sim();
  assert.deepEqual(makeable(s.g), []);
  s.buy("hizar");
  const open = makeable(s.g);
  assert.ok(open.includes("ahsap-kaplama") && open.includes("ahsap-palet"));
  for (const id of open) assert.ok(items[id].store === "net" && items[id].sellable && items[id].recipe.tier === 1 && items[id].recipe.machine === "hizar", id);
  const seen = new Set();
  for (let d = 1; d < 120; d++)
    for (const o of generateOffers(s.g, d)) {
      seen.add(o.product);
      assert.ok(o.price > 0 && o.price % 10_000 === 0 && o.qty >= 1 && o.dueDay > d && o.dueDay <= d + 3);
      assert.ok(o.product === "chair" || open.includes(o.product), "teklif ürünü açık değil: " + o.product);
      if (o.product !== "chair") assert.equal(o.qty % items[o.product].recipe.out, 0, "teklif miktarı parti katı");
    }
  assert.ok(seen.has("ahsap-kaplama") && seen.has("ahsap-palet"), "ağ ürünleri teklif edilir: " + [...seen]);
  assert.deepEqual(generateOffers(s.g, 7), generateOffers(s.g, 7));
});

test("siparişler: hat yokken generateOffers eski davranışla birebir aynı", () => {
  // Eski algoritmanın bağımsız kopyası (ağ yok).
  const refOffers = (g, d) => {
    const rand = rng((g.born % 2147483647) ^ Math.imul(d, 2654435761));
    const open = products.filter((p) => {
      const u = legacyCatalog[p].unlock;
      return !((u?.rep && g.rep < u.rep) || (u?.level && g.level < u.level));
    });
    const count = 2 + (g.rep >= 40 ? 1 : 0) + (g.rep >= 75 ? 1 : 0);
    const out = [];
    const roundTL = (k, step = 10000) => Math.max(step, Math.round(k / step) * step);
    for (let i = 0; i < count; i++) {
      const c = Math.floor(rand() * customers.length),
        who = customers[c];
      const product = open[Math.floor(rand() * open.length)],
        p = legacyCatalog[product];
      const lots = 1 + Math.floor(rand() * (1 + g.level + who.size));
      const qty = p.batch * lots;
      const factor = 0.5 + rand() * 0.7 + who.bias + g.rep / 2000;
      const price = roundTL(qty * p.basePrice * factor);
      const shipping = roundTL(qty * p.shippingPerUnit * (0.8 + rand() * 0.8), p.shippingPerUnit < 1000 ? 100 : 1000);
      const days = 1 + Math.floor(rand() * 3);
      const rep = 1 + (lots >= 3 || rand() < 0.3 ? 1 : 0);
      const ceiling = Math.round(price * (1.02 + rand() * 0.16));
      out.push({ id: d + "-" + i, customer: c, product, qty, price, shipping, rep, dueDay: d + days, ceiling });
    }
    return out;
  };
  for (const born of [0, 123456789, T0, 987654321]) {
    const g = initial(born);
    assert.deepEqual(g.offers, generateOffers(initial(born), 1), "initial teklifleri aynı born ile aynı");
    for (const variant of [g, { ...g, rep: 50 }, { ...g, rep: 80 }, { ...g, rep: 60, level: 3 }, upgradeGame((({ net, ...rest }) => rest)(g))])
      for (let d = 1; d < 60; d++) assert.deepEqual(generateOffers(variant, d), refOffers(variant, d), `born=${born} d=${d}`);
  }
  // Hat satıldıysa/kurulmadıysa (boş net) makeable boş.
  assert.deepEqual(makeable({ ...initial(0), net: emptyNet() }), []);
  // Hat kurulunca teklif listesi değişir (ağ ürünleri girer).
  const s = sim(123456789);
  const noLines = JSON.stringify(Array.from({ length: 30 }, (_, d) => generateOffers(s.g, d + 1)));
  s.buy("hizar");
  assert.notEqual(JSON.stringify(Array.from({ length: 30 }, (_, d) => generateOffers(s.g, d + 1))), noLines);
});

test("siparişler: ağ ürünlü sipariş accept → reserve → deliver akışı stok, rezerve ve maliyeti doğru düşer", () => {
  const { s, o } = orderGame();
  const st0 = clone(s.g.net.stock["ahsap-kaplama"]);
  const cash0 = s.g.cash,
    cogs0 = s.g.cogs,
    sold0 = s.g.sold,
    del0 = s.g.delivered,
    rep0 = s.g.rep;
  s.run("accept", { id: o.id });
  assert.equal(s.g.orders.length, 1);
  assert.equal(s.g.orders[0].reserved, 0);
  assert.equal(s.g.net.stock["ahsap-kaplama"].reserved, 0);
  s.run("reserve", { id: o.id });
  assert.equal(s.g.orders[0].reserved, o.qty);
  assert.equal(s.g.net.stock["ahsap-kaplama"].reserved, o.qty);
  assert.equal(s.g.net.stock["ahsap-kaplama"].qty, st0.qty, "ayırma stoktan düşmez");
  assert.equal(haveOf(s.g, "ahsap-kaplama"), st0.qty - o.qty);
  s.fails("reserve", { id: o.id }, /zaten ayrıldı/);
  check(s.g);
  s.run("deliver", { id: o.id });
  const st = s.g.net.stock["ahsap-kaplama"];
  const basis = Math.round((st0.cost * o.qty) / st0.qty);
  assert.equal(s.g.orders.length, 0);
  assert.equal(st?.qty ?? 0, st0.qty - o.qty);
  assert.equal(st?.reserved ?? 0, 0);
  assert.equal(st?.cost ?? 0, st0.cost - basis, "stok maliyeti satılan malın payı kadar düşer");
  assert.equal(st?.qp ?? 0, st0.qp - Math.round((st0.qp * o.qty) / st0.qty));
  const tax = Math.round((o.price * 5) / 100);
  assert.equal(s.g.cash - cash0, o.price - tax - o.shipping);
  assert.equal(s.g.cogs - cogs0, basis);
  assert.equal(s.g.sold - sold0, o.qty);
  assert.equal(s.g.delivered - del0, 1);
  assert.ok(s.g.rep >= rep0);
  check(s.g);
});

test("siparişler: teslim tarihi geçince expire ayrılmış stoğu serbest bırakır, ceza uygular", () => {
  const { s, o } = orderGame();
  s.run("accept", { id: o.id });
  s.run("reserve", { id: o.id });
  const qty = s.g.net.stock["ahsap-kaplama"].qty;
  const rep0 = s.g.rep,
    pen0 = s.g.penalties;
  // Teslim gününün sonuna kadar süresi var; bir gün sonra due() expire döner.
  s.t = s.g.born + (o.dueDay - 1) * DAY + DAY - 1000; // dueDay'in son saniyeleri
  s.settle();
  assert.equal(s.g.orders.length, 1, "süre dolmadan expire yok");
  s.t += 2000;
  assert.equal(due(s.g, s.t), "payroll", "yeni gün önce maaşı işler");
  s.settle();
  assert.equal(s.g.orders.length, 0, "süresi geçen sipariş iptal");
  assert.equal(s.g.net.stock["ahsap-kaplama"].reserved, 0, "rezerv serbest");
  assert.equal(s.g.net.stock["ahsap-kaplama"].qty, qty, "stok yerinde");
  assert.ok(s.g.penalties > pen0 && s.g.rep < rep0 + 1);
  assert.equal(haveOf(s.g, "ahsap-kaplama"), qty);
  check(s.g);
  // Serbest kalan stok satılabilir.
  const m = netMarket(s.g, "ahsap-kaplama", dayOf(s));
  assert.doesNotThrow(() => s.run("netSell", { item: "ahsap-kaplama", qty: Math.min(2, m.demand) }));
});

test("siparişler: stoğu kalmamış ağ girdisi kaydı silinir; expire boş kaydı bırakmaz", () => {
  const s = sim();
  const hizar = s.buy("hizar");
  s.stock("tomruk", 4);
  s.queue(hizar, "ahsap-kaplama", 1);
  s.drain();
  const offer = { id: "1-0", customer: 0, product: "ahsap-kaplama", qty: 5, price: 500_000, shipping: 10_000, rep: 1, dueDay: 1, ceiling: 600_000 };
  s.g = { ...s.g, offers: [offer] };
  s.run("accept", { id: "1-0" });
  s.run("reserve", { id: "1-0" });
  s.t = s.g.born + 2 * DAY;
  s.settle();
  assert.equal(s.g.orders.length, 0);
  assert.equal(s.g.net.stock["ahsap-kaplama"].reserved, 0);
  assert.ok(s.g.net.stock["ahsap-kaplama"].qty >= 9);
  check(s.g);
});

// ── 11. Çevrimdışı ────────────────────────────────────────────────────────────

test("çevrimdışı: 8 saatten uzun kapalı kalınca yalnız 8 saatlik ilerleme sayılır (shiftOffline, netDue, advance)", () => {
  const n = emptyNet();
  const job = (start, ready) => ({ item: "ahsap-kaplama", lots: 1, start, ready, wip: 1, paid: 1, q: 70, parts: [] });
  const last = 1_000_000;
  const mk = () => ({ ...n, lines: [{ id: "L1", machine: "hizar", tier: 1, mods: {}, wear: 0, frac: 0, runs: 0, item: "", jobs: [job(last, last + HOUR), job(last + HOUR, last + 9 * HOUR)] }] });
  // Sınır altı: değişmez.
  let a = mk();
  shiftOffline(a, last, last + OFFLINE_CAP);
  assert.deepEqual(a, mk());
  // 60 gün kapalı: yalnız 8 saati aşan iş ertelenir; sınırdan önce biten iş değişmez.
  a = mk();
  const gap = 60 * DAYMS - OFFLINE_CAP;
  shiftOffline(a, last, last + 60 * DAYMS);
  assert.equal(a.lines[0].jobs[0].ready, last + HOUR);
  assert.equal(a.lines[0].jobs[1].start, last + HOUR + gap);
  assert.equal(a.lines[0].jobs[1].ready, last + 9 * HOUR + gap);
  // Gerçek oyunda: 9 saatlik uzun bir iş 60 gün kapalı kalsa da kalan 1 saatlik iş bitmez.
  const s = sim();
  const hizar = s.buy("hizar");
  s.stock("tomruk", 4);
  s.queue(hizar, "ahsap-kaplama", 1);
  const g = clone(s.g);
  g.net.lines[0].jobs[0].ready = g.last + 9 * HOUR; // yalnız bu birim testi için uzun iş
  assert.equal(netDue(g, g.last + 60 * DAYMS), false, "8 saatlik sınırdan sonra biten iş bugün hazır sayılmaz");
  assert.equal(netDue(g, g.last + 8 * HOUR), false);
  assert.equal(netDue({ ...g, net: { ...g.net, lines: [{ ...g.net.lines[0], jobs: [{ ...g.net.lines[0].jobs[0], ready: g.last + 8 * HOUR }] }] } }, g.last + 60 * DAYMS), true);
  const after = advance(g, "netTick", g.last + 60 * DAYMS);
  assert.equal(after.net.lines[0].jobs.length, 1, "iş bitmedi (yalnız 8 saat ilerleme)");
  assert.equal(after.net.lines[0].jobs[0].ready, g.last + 9 * HOUR + (60 * DAYMS - OFFLINE_CAP));
  assert.doesNotThrow(() => validate(after));
});

function openedStore(t) {
  const d = db(t);
  let g = openWorkshop(d, T0);
  g = apply(d, "lineBuy", g.rev, T0, { machine: "hizar" });
  g = apply(d, "supply", g.rev, T0, { item: "tomruk", supplier: "yerel", qty: 50 });
  const now = T0 + 25_000;
  g = apply(d, "lineQueue", g.rev, now, { line: "L1", item: "ahsap-kaplama", qty: 2 });
  for (let i = 0; i < 3; i++) g = apply(d, "lineQueue", g.rev, now, { line: "L1", item: "ahsap-kaplama", qty: 2 });
  return { d, g, now };
}

test("çevrimdışı: 1 dk / 3 gün / 60 gün kapalı kalma sonrası openWorkshop + resume kayıt bozmadan açılır; ikinci açılış ek ilerleme vermez", (t) => {
  const outcomes = {};
  for (const [name, gap] of [["1dk", MIN], ["3gün", 3 * DAYMS], ["60gün", 60 * DAYMS]]) {
    const { d, g } = openedStore(t);
    assert.equal(g.net.lines[0].jobs.length, 4);
    const reopenAt = g.last + gap;
    const opened = openWorkshop(d, reopenAt);
    assert.equal(read(d).rev, opened.rev, name);
    check(opened, name);
    assert.deepEqual(clone(read(d)), clone(opened), name + ": kayıt = bellek");
    const doneJobs = 4 - opened.net.lines[0].jobs.length;
    if (gap >= 3 * DAYMS) {
      assert.equal(opened.net.lines[0].jobs.length, 0, name + ": tüm işler bitti");
      assert.equal(opened.net.made + opened.net.scrap, 80, "4 iş × 2 parti × 10 adet");
    } else assert.ok(doneJobs >= 0 && doneJobs < 4, name + ": kısmi ilerleme");
    // İkinci açılış (aynı an ve 1 dk sonra) üretime ek ilerleme vermez.
    const again = openWorkshop(d, reopenAt);
    assert.equal(again.rev, opened.rev, name + ": aynı anda ikinci açılış yeni satır yazmaz");
    assert.deepEqual(clone(again.net), clone(opened.net), name + ": ikinci açılış ek ilerleme vermez");
    const later = openWorkshop(d, reopenAt + MIN);
    if (gap >= 3 * DAYMS) {
      // Hepsi bitmiş: 1 dk sonra açmak üretimi değiştirmez.
      assert.deepEqual(clone(later.net.stock), clone(opened.net.stock), name);
      assert.equal(later.net.made, opened.net.made, name);
      assert.equal(later.net.scrap, opened.net.scrap, name);
    } else assert.ok(later.net.made >= opened.net.made && later.net.made + later.net.scrap <= 80, name);
    assert.ok(later.cash <= opened.cash, "yalnız maaş düşebilir");
    assert.equal(resume(d, reopenAt + MIN).rev, later.rev);
    outcomes[name] = opened;
  }
  const prod = (g) => ({ ...clone(g.net), saleDay: 0 });
  assert.deepEqual(prod(outcomes["3gün"]), prod(outcomes["60gün"]), "uzun kapalı kalma üretimi artırmaz (yalnız satış günü sayacı farklı)");
  assert.equal(outcomes["3gün"].cash, outcomes["60gün"].cash, "maaş yetişmesi 3 günle sınırlı");
});

// ── 12. Kayıt ─────────────────────────────────────────────────────────────────

test("kayıt: aynı rev ikinci kez gönderilince reddedilir (çift dokunuş); durum bir kez uygulanır", (t) => {
  const d = db(t);
  const g0 = openWorkshop(d, T0);
  const g1 = apply(d, "lineBuy", g0.rev, T0, { machine: "hizar" });
  assert.throws(() => apply(d, "lineBuy", g0.rev, T0, { machine: "hizar" }), /zaten işlendi/);
  assert.equal(read(d).net.lines.length, 1);
  assert.equal(read(d).cash, g1.cash);
  const g2 = apply(d, "supply", g1.rev, T0, { item: "tomruk", supplier: "bolge", qty: 3 });
  assert.throws(() => apply(d, "supply", g1.rev, T0, { item: "tomruk", supplier: "bolge", qty: 3 }), /zaten işlendi/);
  assert.equal(read(d).net.deliveries.length, 1);
  assert.equal(read(d).rev, g2.rev);
  const logs = d.getFirstSync("SELECT COUNT(*) n FROM factory_log").n;
  assert.throws(() => apply(d, "supply", 0, T0, { item: "tomruk", supplier: "bolge", qty: 3 }), /zaten işlendi/);
  assert.equal(d.getFirstSync("SELECT COUNT(*) n FROM factory_log").n, logs, "reddedilen işlem defter satırı yazmaz");
});

test("kayıt: ağ durumu save → read sonrası birebir aynı (hatlar, kuyruk, tedarik, stok, satış)", (t) => {
  const d = db(t);
  let g = openWorkshop(d, T0);
  let now = T0;
  const step = (cmd, arg, dt = 0) => {
    now += dt;
    g = apply(d, cmd, g.rev, now, arg);
    assert.deepEqual(clone(read(d)), clone(g), cmd);
    check(read(d), cmd);
  };
  step("lineBuy", { machine: "hizar" });
  step("lineUpgrade", { line: "L1", module: "quality" });
  step("supply", { item: "tomruk", supplier: "yerel", qty: 10 });
  step("supply", { item: "tutkal", supplier: "ithal", qty: 100 });
  step("lineQueue", { line: "L1", item: "ahsap-kaplama", qty: 2 }, 30_000);
  step("lineQueue", { line: "L1", item: "ahsap-kaplama", qty: 2 });
  step("lineCancel", { line: "L1" });
  step("netSell", { item: "ahsap-kaplama", qty: 1 }, 5 * MIN);
  step("netTick", {}, 15 * MIN);
});

test("kayıt: ağ alanı olmayan eski kayıt upgradeGame ile boş ağla açılır; veritabanındaki eski satır da açılır", (t) => {
  const fresh = initial(T0);
  const { net, ...old } = clone(fresh);
  assert.equal("net" in old, false);
  const up = upgradeGame(old);
  assert.deepEqual(up.net, emptyNet());
  assert.doesNotThrow(() => validate(up));
  assert.deepEqual(clone(up), clone(fresh));
  // Veritabanında net alanı olmayan satır (güncellemeden önce yazılmış kayıt).
  const d = db(t);
  const g = openWorkshop(d, T0);
  const row = JSON.parse(d.getFirstSync("SELECT data FROM factory_save WHERE id=1").data);
  delete row.net;
  const data = JSON.stringify(row);
  d.runSync("UPDATE factory_save SET data=? WHERE id=1", data);
  d.runSync("UPDATE factory_checkpoint SET data=? WHERE id=1", data);
  const reopened = openWorkshop(d, T0 + MIN);
  assert.deepEqual(reopened.net, emptyNet());
  assert.equal(reopened.cash, g.cash);
  // Eski kayıtla yeni komutlar çalışır.
  const g2 = apply(d, "lineBuy", reopened.rev, T0 + MIN, { machine: "hizar" });
  assert.equal(g2.net.lines.length, 1);
  assert.equal(read(d).net.lines.length, 1);
});

test("kayıt: bozuk ağ kaydı gizlenmez (validate reddeder)", () => {
  const s = sim();
  const hizar = s.buy("hizar");
  s.stock("tomruk", 4);
  s.queue(hizar, "ahsap-kaplama", 1);
  const bad = (mutate) => {
    const g = clone(s.g);
    mutate(g);
    assert.throws(() => validate(g), /tutarsız|doğrulanamadı/);
  };
  bad((g) => (g.net.depot = 99));
  bad((g) => (g.net.lines[0].jobs[0].wip += 1));
  bad((g) => (g.net.lines[0].wear = 2000));
  bad((g) => (g.net.lines[0].machine = "yok"));
  bad((g) => (g.net.stock.tomruk = { qty: 5, cost: 5, reserved: 0, qp: 5 * 70 }));
  bad((g) => (g.net.deliveries.push({ id: "X", item: "chair", qty: 1, cost: 1, at: 1, supplier: "yerel" })));
  assert.equal(itemIds.length > 100, true);
  assert.equal(rawIds.length, RAW.length);
});

test("ilerleme: kol deneyimi, hat seviyesi deneyimi ve artan hat bedeli", () => {
  const s = sim();
  // Kollar sırayla açılır; eşikler artan.
  const order = ["furniture", "textile", "plastics", "food", "metal", "building", "electronics", "automotive"];
  for (let i = 1; i < order.length; i++) assert.ok(BRANCH_EXP[order[i]] > BRANCH_EXP[order[i - 1]], order[i]);
  // İmkânsız kilit yok: her makinede seviye-1 tarif var, hat deneyimi gerçek üretimle birikir.
  for (const m of Object.keys(machines)) assert.ok(recipeIds.some((id) => items[id].recipe.machine === m && items[id].recipe.tier === 1), m);
  // Deneyim gerçek üretimle (tamamlanan parti) artar.
  const hizar = s.buy("hizar");
  s.stock("tomruk", 40);
  s.queue(hizar, "board", 2);
  s.drain();
  assert.equal(s.line(hizar).runs, 2);
  // Fabrika alınmış olsa da deneyim eşiği altında tekstil hattı kurulamaz; kalem kilitli görünür.
  s.unlock("textile");
  s.fund(10_000_000);
  s.fails("lineBuy", { machine: "iplik" }, /parti üretim deneyimi/);
  const st = itemStatus(s.g, "pamuk-ipligi", s.t);
  assert.equal(st.status, "locked");
  assert.match(st.reason, /deneyim/);
  s.season(BRANCH_EXP.textile);
  assert.doesNotThrow(() => s.run("lineBuy", { machine: "iplik" }));
  // Hat seviyesi o hattın deneyimini ister.
  const fresh = s.g.net.lines.find((l) => l.machine === "iplik").id;
  s.fund(machines.iplik.price * 4);
  s.fails("lineUpgrade", { line: fresh, module: "tier" }, /parti deneyimi/);
  // Aynı koldaki her ek hat daha pahalıdır; bedel yatırıma yazılır.
  const p1 = linePrice(s.g.net, "hizar");
  assert.equal(p1, Math.round((machines.hizar.price * 160) / 100));
  const inv = s.g.investment;
  s.fund(p1);
  s.run("lineBuy", { machine: "hizar" });
  assert.equal(s.g.investment - inv, p1);
  assert.ok(linePrice(s.g.net, "hizar") > p1);
  check(s.g);
});

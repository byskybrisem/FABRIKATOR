import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { advance, initial, upgradeGame, validate, market, cycle, due, DAY, catalog, materials } from "../src/workshop.ts";
import { openWorkshop, grantReward, read } from "../src/store.ts";
import { DEFAULT_CONFIG, LIMITS, validateConfig, combineBps, applyBps } from "../src/liveops/schema.ts";
import * as effective from "../src/liveops/effective.ts";
import { gameCatalog } from "../src/liveops/catalog.ts";
import { adRules, AD_MIN_GAP, AD_DAILY_TOTAL, FREE_PACK, LOGIN_REWARDS, dailyTasks } from "../src/monetization/rewards.ts";
import { adOption, dailyView } from "../src/monetization/retention/model.ts";
import { items, machineIds, machines } from "../src/production/catalog.ts";
import { supplyQuote, netMarket, partBase, refAt, linePrice, SUPPLIERS } from "../src/production/engine.ts";
import { shiftCost, shiftTime, serviceCost as plantService, sectors, industryMarket, plantPrice } from "../src/industry.ts";
import { activate, cfg, db, DAY_MS, TL, resetActiveConfig } from "./liveops-helpers.mjs";

const T0 = 10 * DAY_MS + 3 * 3600_000;

test("DEFAULT_CONFIG gömülü ödül sabitleriyle birebir aynıdır ve geçerlidir", () => {
  const e = DEFAULT_CONFIG.econ;
  assert.equal(e.adCoin, adRules.coin.amount);
  assert.deepEqual(e.loginRewards, LOGIN_REWARDS);
  assert.equal(e.freePack, FREE_PACK);
  for (const q of DEFAULT_CONFIG.quests) {
    assert.equal(q.goal, dailyTasks[q.id].goal);
    assert.equal(q.reward, dailyTasks[q.id].reward);
    assert.equal(q.enabled, true);
  }
  assert.equal(validateConfig(structuredClone(DEFAULT_CONFIG), gameCatalog()).ok, true);
});

test("varsayılan yapılandırma: getter'lar kimlik; doğrulanmış varsayılan kopyası aynı sonucu verir", () => {
  const g = initial(T0);
  const ids = Object.keys(items);
  const snap = () => ({
    market: ["chair", "table", "shelf"].map((p) => [1, 2, 3, 4, 5].map((d) => market({ ...g, born: T0 - (d - 1) * DAY }, T0, p).price)),
    net: ids.map((id) => netMarket(g, id, 3, T0).base),
    supply: ids.flatMap((id) => Object.keys(SUPPLIERS).map((s) => supplyQuote(id, s, 3, T0).unit)),
    parts: ids.filter((id) => items[id].recipe && items[id].store === "net").map((id) => partBase(items[id], T0)),
    plants: Object.keys(sectors).map((s) => [shiftCost(s, T0), shiftTime(s, { technology: 2 }, T0), plantPrice(s), industryMarket(s, { soldDay: 0, taken: 0 }, 2, T0).price]),
    adCoin: effective.adCoin(T0),
    login: effective.loginRewards(T0),
    line: machineIds.map((m) => linePrice({ lines: [] }, m)),
  });
  const neutral = snap();
  effective.setActiveConfig(structuredClone(DEFAULT_CONFIG));
  const cloned = snap();
  resetActiveConfig();
  assert.deepEqual(cloned, neutral);
  assert.equal(neutral.adCoin, 3000 * TL);
});

test("etkinlik penceresi dışında etkisiz, içinde etkili; etkiler combineBps ile birleşir ve kırpılır", (t) => {
  const from = 1_000_000, to = from + 3600_000;
  activate(t, {
    events: [
      { id: "a", type: "event", title: "A", body: "b", from, to, effects: [{ kind: "price", target: "all", bps: 12000 }] },
      { id: "b", type: "campaign", title: "B", body: "b", from, to, effects: [{ kind: "price", target: "chair", bps: 30000 }, { kind: "adCoin", target: "all", bps: 20000 }, { kind: "login", target: "all", bps: 20000 }] },
    ],
  });
  assert.equal(effective.priceBps("chair", "furniture", from - 1), 10000);
  assert.equal(effective.priceBps("chair", "furniture", to), 10000);
  assert.equal(effective.priceBps("table", "furniture", from), 12000);
  // 12000 × 30000 → 36000 → 2× sınırına kırpılır
  assert.equal(effective.priceBps("chair", "furniture", from), LIMITS.bps.max);
  assert.equal(effective.adCoin(from - 1), 3000 * TL);
  assert.equal(effective.adCoin(from), 6000 * TL);
  assert.equal(effective.loginRewards(from)[0], 2000 * TL);
  assert.equal(effective.loginRewards(to)[0], 1000 * TL);
  assert.equal(effective.activeEvents(from).length, 2);
  assert.equal(effective.activeEvents(to).length, 0);
  assert.equal(combineBps([12000, 30000]), 20000);
});

test("ödül tutarı LIMITS.adCoin ile kırpılır", (t) => {
  activate(t, {
    econ: { adCoin: LIMITS.adCoin.max },
    events: [{ id: "a", type: "event", title: "A", body: "b", from: 0, to: DAY_MS, effects: [{ kind: "adCoin", target: "all", bps: 30000 }] }],
  });
  assert.equal(effective.adCoin(1), LIMITS.adCoin.max);
});

test("reklam ödülü 3.000 → 30.000 TL (×20): tam tutar, günlük sınır, aralık ve yineleme koruması sürer", (t) => {
  activate(t, { econ: { adCoin: 30_000 * TL } });
  let g = initial(T0);
  const before = g.cash;
  g = advance(g, "grant", T0, { id: "ad:coin", tz: 0 });
  assert.equal(g.cash - before, 30_000 * TL * 20);
  assert.equal(g.grants, 30_000 * TL * 20);
  // aralık: 20 sn dolmadan ikinci ödül yok
  assert.throws(() => advance(g, "grant", T0 + AD_MIN_GAP - 1, { id: "ad:coin", tz: 0 }), /hızlı/i);
  g = advance(g, "grant", T0 + AD_MIN_GAP, { id: "ad:coin", tz: 0 });
  assert.equal(g.grants, 60_000 * TL * 20);
  // günlük sınır yok: üçüncü ödül de verilir
  g = advance(g, "grant", T0 + 2 * AD_MIN_GAP, { id: "ad:coin", tz: 0 });
  assert.equal(g.grants, 90_000 * TL * 20);
  assert.ok(AD_DAILY_TOTAL >= 1_000_000);
  validate(g);
  // arayüz görünümü
  const opt = adOption(g, "coin", T0, 0, { enabled: true, ready: true });
  assert.equal(opt.amount, 30_000 * TL * 20);
  assert.match(adOption(initial(T0), "coin", T0, 0, { enabled: true, ready: true }).detail, /600\.000 sanal TL/);
});

test("aynı ödül iki kez verilmez (işlem defteri) ve yapılandırma kayda yazılmaz", (t) => {
  activate(t, { econ: { adCoin: 30_000 * TL }, announcements: [{ id: "duyuru-xyz", level: "info", title: "GIZLI-BASLIK", body: "b", from: 0, to: DAY_MS, }] });
  const sql = new DatabaseSync(":memory:");
  t.after(() => sql.close());
  const d = db(sql);
  openWorkshop(d, T0);
  const a = grantReward(d, "ad", "tx-ad-1", "ad:coin", T0 + 1000);
  const b = grantReward(d, "ad", "tx-ad-1", "ad:coin", T0 + 2000);
  assert.equal(a.amount, 30_000 * TL * 20);
  assert.equal(b.duplicate, true);
  assert.equal(b.game.grants, a.game.grants);
  const json = JSON.stringify(read(d));
  assert.ok(!json.includes("GIZLI-BASLIK") && !json.includes("duyuru-xyz") && !json.includes("econ") && !json.includes("announcements"));
  const rows = sql.prepare("SELECT data FROM factory_save").all();
  for (const r of rows) assert.ok(!r.data.includes("GIZLI-BASLIK"));
});

test("giriş serisi, günlük paket ve görevler yapılandırmayı kullanım anında okur", (t) => {
  activate(t, {
    econ: { loginRewards: [2000, 2000, 2000, 2000, 2000, 2000, 2000].map((v) => v * TL), freePack: 5000 * TL },
    quests: [
      { id: "sell", enabled: true, goal: 3, reward: 777 * TL },
      { id: "deliver", enabled: false, goal: 1, reward: 3000 * TL },
      { id: "batch", enabled: true, goal: 2, reward: 2000 * TL },
    ],
  });
  let g = initial(T0);
  const c0 = g.cash;
  g = advance(g, "grant", T0, { id: "login", tz: 0 });
  assert.equal(g.cash - c0, 2000 * TL);
  g = advance(g, "grant", T0, { id: "free", tz: 0 });
  assert.equal(g.cash - c0, 7000 * TL);
  assert.throws(() => advance(g, "grant", T0, { id: "task:deliver", tz: 0 }), /kapalı/);
  assert.throws(() => advance(g, "grant", T0, { id: "task:sell", tz: 0 }), /tamamlanmadı/);
  const v = dailyView(g, T0, 0);
  assert.ok(!v.tasks.some((x) => x.id === "deliver"));
  assert.equal(v.tasks.find((x) => x.id === "sell").goal, 3);
  assert.equal(v.tasks.find((x) => x.id === "sell").detail, "Bugün 3 ürün sat.");
  assert.equal(v.freeAmount, 5000 * TL);
  // iki katlama güncel tabloyu kullanır
  g = advance(g, "grant", T0 + AD_MIN_GAP, { id: "ad:double", tz: 0 });
  assert.equal(g.grants, 2000 * TL + 5000 * TL + 2000 * TL * 20);
});

test("fiyat, hammadde ve makine çarpanları; ürün/kol/etkinlik birlikte; tam sayı kuruş", (t) => {
  activate(t, {
    econ: {
      price: { all: 12000, branch: { furniture: 10500 }, item: { chair: 9000 } },
      rawCost: { all: 8000, byKey: { board: 5000 } },
      machine: { all: 15000, byKey: {} },
      upkeep: 12000,
      time: { all: BPS(), branch: {} },
    },
  });
  const g = initial(T0);
  const base = (catalog.chair.basePrice * 100) / 100;
  const bps = combineBps([12000, 10500, 9000]);
  assert.equal(effective.priceBps("chair", "furniture", T0), bps);
  assert.equal(market(g, T0, "chair").price, applyBps(base, bps));
  assert.ok(Number.isInteger(market(g, T0, "table").price));
  // ham madde: alış anında uygulanır; stok maliyeti ödenen bedeldir
  const c0 = g.cash;
  const bought = advance(g, "buy", T0, { product: "chair" });
  const boardCost = applyBps(20 * materials.board.price, combineBps([8000, 5000]));
  const kitCost = applyBps(10 * materials.kit.price, 8000);
  assert.equal(c0 - bought.cash, boardCost + kitCost);
  assert.equal(bought.materials.board.cost, boardCost);
  validate(bought);
  // makine ve bakım
  const m0 = machineIds[0];
  assert.equal(linePrice({ lines: [] }, m0), applyBps(Math.round(machines[m0].price), 15000));
  assert.equal(plantPrice("textile"), applyBps(sectors.textile.purchase, 15000));
  assert.equal(plantService("textile", { wear: 4 }), applyBps(4 * sectors.textile.energy, 12000));
});
function BPS() { return 10000; }

test("arbitraj değişmezi: etkin fiyat/maliyet çarpanlarında ara mamul tedariki satıştan ve maliyetten pahalı kalır", (t) => {
  for (const patch of [
    { price: { all: 20000, branch: {}, item: {} }, rawCost: { all: 5000, byKey: {} } },
    { price: { all: 5000, branch: {}, item: {} }, rawCost: { all: 20000, byKey: {} } },
    { price: { all: 14000, branch: { metal: 20000 }, item: {} }, rawCost: { all: 9000, byKey: {} } },
  ]) {
    activate(t, { econ: patch });
    const g = initial(T0);
    for (const id of Object.keys(items)) {
      const it = items[id];
      if (!it.recipe || !it.buyable || it.store !== "net") continue;
      const base = partBase(it, T0);
      const price = applyBps(it.price, effective.priceBps(id, it.branch, T0));
      assert.ok(base >= Math.ceil((price * 105) / 100), id + " satış fiyatı");
      assert.ok(base >= Math.ceil((refAt(id, T0) * 115) / 100), id + " maliyet");
      // kalite 70 tedarik malı en iyi gün fiyatından satılsa da zarar
      for (const supplier of ["yerel", "bolge"]) {
        const unit = supplyQuote(id, supplier, 1, T0).unit;
        for (let d = 1; d <= 5; d++) {
          const m = netMarket(g, id, d, T0);
          assert.ok(unit >= Math.round((m.base * 9250) / 10000), id + " gün " + d + " " + supplier);
        }
      }
    }
  }
});

let T0_ = 0;
test("süre çarpanı yalnız yeni başlayan işlere uygulanır (atölye hattı, sanayi, ağ hattı)", (t) => {
  let g = initial(T0);
  g = advance(g, "buy", T0, { product: "chair" });
  g = advance(g, "assign", T0);
  g = advance(g, "start", T0, { product: "chair", qty: 1 });
  const readyBefore = g.ready;
  activate(t, { econ: { time: { all: 5000, branch: {} } } });
  assert.equal(g.ready, readyBefore);
  validate(g);
  let done = advance(g, "finish", readyBefore);
  done = advance(done, "buy", readyBefore, { product: "chair" });
  const started = advance(done, "start", readyBefore, { product: "chair", qty: 1 });
  assert.equal(started.ready - readyBefore, Math.ceil(cycle(1, 1, 1) / 2));
  // sanayi: kayıtlı kuyruk maliyeti ve süresi değişmez
  resetActiveConfig();
  let p = initial(0);
  for (const cmd of ["buy", "assign", "start"]) p = advance(p, cmd, 0);
  p = advance(p, "finish", p.ready);
  p = advance(p, "sell", p.last, 10);
  T0_ = p.last;
  p = advance(p, "plantBuy", T0_, { sector: "textile" });
  const slow = advance(p, "plantStart", T0_, { sector: "textile", qty: 1 });
  const slowSpan = shiftTime("textile", p.plants.textile, T0_);
  activate(t, { econ: { time: { all: 5000, branch: {} }, rawCost: { all: 20000, byKey: {} } } });
  const fast = advance(p, "plantStart", T0_, { sector: "textile", qty: 1 });
  assert.equal(slow.plants.textile.ready - T0_, slowSpan);
  assert.equal(fast.plants.textile.ready - T0_, Math.ceil(slowSpan / 2));
  assert.ok(fast.plants.textile.wip > slow.plants.textile.wip);
  // yapılandırma değişince kuyruktaki iş aynı kalır ve bitince KAYITLI bedel stok maliyetine geçer
  resetActiveConfig();
  validate(fast);
  const finished = advance(fast, "plantFinish", fast.plants.textile.ready);
  assert.equal(finished.plants.textile.cost, fast.plants.textile.wip);
  assert.equal(finished.plants.textile.wip, 0);
  validate(finished);
});

test("özel sipariş: pencere içinde görünür, primli, bir kez kabul/teslim edilir, pazarlığa kapalı", (t) => {
  const from = T0 - 1000, to = T0 + 3 * DAY_MS;
  activate(t, { orders: [{ id: "ozel1", title: "Bayi alımı", item: "chair", qty: 10, bonusBps: 20000, from, to }] });
  let g = initial(T0);
  // pencere dışı: görünmez
  assert.equal(due(g, T0), "liveSync");
  g = advance(g, "liveSync", T0);
  const o = g.offers.find((x) => x.special === "ozel1");
  assert.ok(o);
  assert.equal(o.product, "chair");
  assert.equal(o.qty, 10);
  const reg = catalog.chair.basePrice * 10;
  assert.ok(o.price >= reg * 2 - 10_000 && o.price <= reg * 2 + 10_000, "primli bedel");
  assert.equal(due(g, T0), undefined, "tekrar eklenmez");
  assert.throws(() => advance(g, "counter", T0, { id: o.id }), /pazarlığa kapalı/);
  g = advance(g, "accept", T0, { id: o.id });
  assert.equal(g.orders.find((x) => x.special === "ozel1").price, o.price);
  assert.deepEqual(g.lo, { done: ["ozel1"] });
  assert.ok(!g.offers.some((x) => x.special));
  validate(g);
  // aynı kimlik tekrar teklif edilmez (yeni gün dahil)
  const next = advance(g, "liveSync", T0 + 2 * DAY);
  assert.ok(!next.offers.some((x) => x.special === "ozel1"));
  assert.ok(next.offerDay > g.offerDay);
  // ret de bir kez: kabul edilmeyen teklif kaybolur ve geri gelmez
  resetActiveConfig();
  activate(t, { orders: [{ id: "ozel2", title: "X", item: "chair", qty: 5, bonusBps: 15000, from, to }] });
  let h = advance(initial(T0), "liveSync", T0);
  h = advance(h, "decline", T0, { id: "lo-ozel2" });
  assert.deepEqual(h.lo, { done: ["ozel2"] });
  assert.equal(due(h, T0), undefined);
  // pencere bitince bekleyen özel teklif kalkar
  let w = advance(initial(T0), "liveSync", T0);
  assert.ok(w.offers.some((x) => x.special));
  w = advance(w, "payroll", to + 1000);
  assert.ok(!w.offers.some((x) => x.special));
});

test("özel sipariş penceresi dışında teklif yok; bilinmeyen ürün doğrulamada reddedilir", (t) => {
  activate(t, { orders: [{ id: "gelecek", title: "X", item: "chair", qty: 5, bonusBps: 15000, from: T0 + DAY_MS, to: T0 + 2 * DAY_MS }] });
  assert.equal(due(initial(T0), T0), undefined);
  const bad = cfg({ orders: [{ id: "x", title: "X", item: "yok-boyle-urun", qty: 5, bonusBps: 15000, from: 1, to: 2 }] });
  assert.equal(validateConfig(bad, gameCatalog()).ok, false);
});

test("eski kayıt (lo alanı yok) açılır; lo varsa sınırlanır ve doğrulanır", () => {
  const g = initial(T0);
  assert.equal("lo" in g, false);
  const raw = JSON.parse(JSON.stringify(g));
  const up = upgradeGame(raw);
  assert.deepEqual(up, g);
  validate(up);
  const many = upgradeGame({ ...raw, lo: { done: Array.from({ length: 80 }, (_, i) => "id" + i) } });
  assert.equal(many.lo.done.length, 50);
  assert.equal(many.lo.done[49], "id79");
  validate(many);
  assert.deepEqual(upgradeGame({ ...raw, lo: {} }).lo, { done: [] });
  assert.throws(() => validate({ ...g, lo: { done: [1] } }));
  assert.throws(() => validate({ ...g, lo: { done: Array.from({ length: 51 }, (_, i) => "i" + i) } }));
});

test("kayıtlı eski fixture kayıtları yapılandırma etkinken de yüklenir", (t) => {
  activate(t, { econ: { price: { all: 15000, branch: {}, item: {} } } });
  const g = initial(T0);
  validate(upgradeGame(JSON.parse(JSON.stringify(g))));
});

// İlk dakika düzeltmeleri (2026-12-19): rehber/görev akışı, süre tutarlılığı, satış önizlemesi, ikinci parti,
// yarım kalmayan hızlı başlangıç. Ekonomi değişmez: hesaplar komutların kendisiyle karşılaştırılır.
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { advance, catalog, cycle, FIRST_CYCLE_MS, initial, market, profit, saleQuote, validate, upgradeGame } from "../src/workshop.ts";
import { snapshot, progress } from "../src/game/factoryState.ts";
import { nextStep, quote } from "../src/game/advisor.ts";
import { demandRenewIn, firstLoopStage, firstSale, nextBatch, quickStartCost, quickStartPlan } from "../src/game/quickStart.ts";
import { applySeq, openWorkshop, resume } from "../src/store.ts";

function db(t) {
  const sql = new DatabaseSync(":memory:");
  t.after(() => sql.close());
  return {
    execSync: (q) => sql.exec(q),
    getFirstSync: (q, ...args) => sql.prepare(q).get(...args),
    getAllSync: (q, ...args) => sql.prepare(q).all(...args),
    runSync: (q, ...args) => sql.prepare(q).run(...args),
  };
}
const run = (g, steps, at) => steps.reduce((x, st) => advance(x, st.cmd, at, st.arg), g);

test("madde 3: kısa ilk partide yüzde ve kalan süre aynı çevrimden (15 sn)", () => {
  const g = run(initial(0), quickStartPlan(initial(0)), 1000);
  assert.equal(g.jobAt, 1000);
  assert.equal(g.ready - 1000, FIRST_CYCLE_MS);
  validate(g);
  const s = snapshot(g);
  assert.equal(s.readyAt - s.startedAt, FIRST_CYCLE_MS);
  // 14 sn kala %6,7 (eski hesap %78 gösteriyordu).
  assert.ok(Math.abs(progress(s, 2000) - 1 / 15) < 1e-9);
  // Ürün ekranı da aynı süreyi gösterir ve aynı süreyi uygular.
  let m = initial(0);
  m = advance(m, "buy", 0, { product: "chair", qty: 1 });
  m = advance(m, "assign", 0);
  assert.equal(quote(m, "chair", 1, 0).time, FIRST_CYCLE_MS);
  const started = advance(m, "start", 0, { product: "chair", qty: 1, first: true });
  assert.equal(started.ready, FIRST_CYCLE_MS);
  const done = advance(g, "finish", g.ready);
  assert.equal(done.jobAt, undefined);
  validate(done);
});

test("madde 3: eski kayıtta jobAt yoksa eski hesap; bozuk jobAt yükseltmede düşer", () => {
  const g = run(initial(0), quickStartPlan(initial(0)), 0);
  const old = structuredClone(g);
  delete old.jobAt;
  const s = snapshot(old);
  assert.equal(s.readyAt - s.startedAt, cycle(1, 1, 1, "chair"));
  const bad = structuredClone(g);
  bad.jobAt = -5;
  assert.throws(() => validate(bad));
  assert.equal(upgradeGame(bad).jobAt, undefined);
});

test("madde 2: ilk görev durumu izler; sandalye dışı ilk ürün de hızlı satılır", () => {
  let g = initial(0);
  assert.equal(firstLoopStage(g, 0), "start");
  g = run(g, quickStartPlan(g), 0);
  assert.equal(firstLoopStage(g, 1000), "running");
  g = advance(g, "finish", g.ready);
  assert.equal(firstLoopStage(g, g.last), "sell");
  // Sandalye dışı ürün: masa (açıksa) ya da başka açık ürün elle üretilir.
  let h = initial(0);
  const other = Object.keys(catalog).find((p) => p !== "chair" && catalog[p].boards <= 4 && !catalog[p].unlock);
  if (other) {
    h = advance(h, "buy", 0, { product: other, qty: 1 });
    h = advance(h, "assign", 0);
    h = advance(h, "start", 0, { product: other, qty: 1 });
    h = advance(h, "finish", h.ready);
    const sale = firstSale(h, h.last);
    assert.equal(sale.product, other);
    assert.equal(firstLoopStage(h, h.last), "sell");
  }
});

test("madde 4: satış önizlemesi sell komutunun kasaya yazdığıyla aynı; kâr ayrı", () => {
  let g = run(initial(0), quickStartPlan(initial(0)), 0);
  g = advance(g, "finish", g.ready);
  const sale = firstSale(g, g.last);
  const q = saleQuote(g, g.last, sale.product, sale.qty);
  const after = advance(g, "sell", g.last, sale);
  assert.equal(after.cash - g.cash, q.net);
  assert.equal(after.cogs - g.cogs, q.basis);
  assert.equal(q.profit, q.net - q.basis);
  assert.equal(after.income - after.tax - after.freight - after.cogs, q.profit);
});

test("madde 5: talep dolunca kilitli Sat önerilmez; yenilenme süresi var; ikinci parti tek adım", () => {
  let g = run(initial(0), quickStartPlan(initial(0)), 0);
  g = advance(g, "finish", g.ready);
  const demand = market(g, g.last, "chair").demand;
  g.taken.chair += demand; // toptancı bugünlük doldu
  g.marketDay = 1;
  assert.equal(firstSale(g, g.last), null);
  assert.equal(firstLoopStage(g, g.last), "noDemand");
  assert.notEqual(nextStep(g, g.last).key, "sell");
  const left = demandRenewIn(g, g.last);
  assert.ok(left > 0 && left <= 300000);
  // İlk satıştan sonra: malzeme yoksa "1 partilik malzeme al", alınca "Sonraki partiyi başlat".
  let s = run(initial(0), quickStartPlan(initial(0)), 0);
  s = advance(s, "finish", s.ready);
  s = advance(s, "sell", s.last, firstSale(s, s.last));
  let nb = nextBatch(s, s.last);
  assert.equal(nb.kind, "buy");
  s = advance(s, nb.step.cmd, s.last, nb.step.arg);
  nb = nextBatch(s, s.last);
  assert.equal(nb.kind, "start");
  s = advance(s, nb.step.cmd, s.last, nb.step.arg);
  assert.ok(s.job > 0);
  assert.equal(s.ready - s.last, cycle(1, 1, 1, "chair"), "ikinci parti normal sürer");
});

test("madde 5: önerilen ürünün malzemesi yoksa elde malzemesi olan ürün seçilir", () => {
  let g = initial(0);
  g = advance(g, "buy", 0, { product: "chair", qty: 1 });
  g = advance(g, "assign", 0);
  const step = nextStep(g, 0);
  assert.equal(step.key, "start");
  assert.ok(step.route.includes("chair"), step.route);
});

test("madde 7: kasa yetmezse hızlı başlangıç yok; dizi tek işlemde, hata olursa hiçbir şey yazılmaz", (t) => {
  const poor = initial(0);
  poor.cash = quickStartCost(poor) - 1;
  assert.equal(quickStartPlan(poor), null);
  assert.equal(firstLoopStage(poor, 0), "manual");
  const d = db(t);
  let g = openWorkshop(d, 0);
  const before = structuredClone(g);
  // Satın alma geçer, başlatma geçersiz üründe hata verir: hepsi geri alınmalı.
  assert.throws(() => applySeq(d, [{ cmd: "buy", arg: { product: "chair", qty: 1 } }, { cmd: "assign", arg: {} }, { cmd: "start", arg: { product: "chair", qty: 99 } }], g.rev, 0));
  const after = resume(d, 0);
  assert.equal(after.cash, before.cash);
  assert.equal(after.materials.board.qty, before.materials.board.qty);
  assert.equal(after.workers, before.workers);
  assert.equal(after.rev, before.rev);
  // Geçerli dizi tek seferde yazılır.
  g = applySeq(d, quickStartPlan(after), after.rev, 0);
  assert.ok(g.job > 0 && g.jobAt === 0);
  assert.equal(resume(d, 1).job, g.job);
});

test("1.3.2 (40) hatası: ilk satıştan sonra depoda ürün birikirken kart satmayı önerir, kasa erimez", () => {
  let g = run(initial(0), quickStartPlan(initial(0)), 0);
  g = advance(g, "finish", g.ready);
  g = advance(g, "sell", g.last, firstSale(g, g.last));
  const start = g.cash;
  // Pasif oyuncu: 30 kez yalnız kartın önerdiği tek adımı yapar (eski hata: hep malzeme al → başlat).
  let sells = 0, waits = 0, t = g.last;
  for (let i = 0; i < 40; i++) {
    if (g.job) { t = Math.max(t, g.ready); g = advance(g, "finish", t); }
    const nb = nextBatch(g, t);
    if (!nb || nb.kind === "broke") break;
    if (nb.kind === "wait") { waits++; t += nb.renewIn + 1; continue; } // oyuncu talebin yenilenmesini bekler
    if (nb.kind === "sell") { sells++; assert.ok(nb.net > 0); }
    g = advance(g, nb.step.cmd, t, nb.step.arg);
  }
  assert.ok(waits > 0, "talep dolunca yeni parti yerine bekleme önerildi");
  assert.ok(sells >= 5, "satış önerildi: " + sells);
  assert.ok(g.cash > start, `kasa arttı: ${start} → ${g.cash}`);
  // Satılabilir stok varken parti önerilmez.
  let h = run(initial(0), quickStartPlan(initial(0)), 0);
  h = advance(h, "finish", h.ready);
  assert.equal(nextBatch(h, h.last).kind, "sell");
});

// 1.3.2 (41) yorum turu: toptancı dolunca ~4 dk boş bekleme. Beklerken tek dokunuşla sipariş alınır, sonra
// üretilip teslim edilir. Ekonomi değişmez: teklif sipariş ekranındakiyle aynıdır, komutlar oyunun komutlarıdır.
function play(acceptOffers, minutes = 10) {
  let g = run(initial(0), quickStartPlan(initial(0)), 0);
  let t = g.ready;
  g = advance(g, "finish", t);
  g = advance(g, "sell", t, firstSale(g, t));
  const end = minutes * 60_000;
  let idle = 0, delivered = 0, accepted = 0;
  while (t < end) {
    if (g.job) { t = Math.max(t, g.ready); if (t >= end) break; g = advance(g, "finish", t); continue; }
    const nb = nextBatch(g, t);
    if (!nb || nb.kind === "broke") break;
    if (nb.kind === "wait") {
      if (acceptOffers && nb.offer) { g = advance(g, "accept", t, { id: nb.offer.id }); accepted++; continue; }
      const step = Math.min(nb.renewIn + 1, end - t); idle += step; t += step; continue;
    }
    if (nb.kind === "deliver") delivered++;
    g = advance(g, nb.step.cmd, t, nb.step.arg);
    t += 2000; // oyuncunun dokunma süresi
  }
  return { g, idle, delivered, accepted };
}

test("1.3.2 (41): talep dolunca tek dokunuşla sipariş; üretilir, teslim edilir; boş bekleme azalır", () => {
  const passive = play(false);
  const active = play(true);
  assert.ok(active.accepted >= 1, "bekleme kartı sipariş önerdi");
  assert.ok(active.delivered >= 1, "sipariş teslim edildi: " + active.delivered);
  assert.ok(active.idle < passive.idle, `boş bekleme azaldı: ${passive.idle} → ${active.idle}`);
  // 1.3.2 (44): bekleme yerine başka ürün de üretildiği için siparişe ayrılan stok kasada değil depoda durabilir;
  // karşılaştırma şirket kârıyla (ekonominin kendi ölçüsü).
  assert.ok(profit(active.g) > profit(passive.g), `kâr daha çok arttı: ${profit(passive.g)} → ${profit(active.g)}`);
  validate(active.g);
});

test("1.3.2 (41): açık siparişe gereken stok toptancıya önerilmez; eksikse bekleme yerine üretim", () => {
  let g = run(initial(0), quickStartPlan(initial(0)), 0);
  g = advance(g, "finish", g.ready);
  g = advance(g, "sell", g.last, firstSale(g, g.last));
  const o = g.offers.find((x) => !x.special && x.product === "chair");
  assert.ok(o, "sandalye teklifi var");
  g = advance(g, "accept", g.last, { id: o.id });
  const nb = nextBatch(g, g.last);
  assert.ok(nb.kind === "buy" || nb.kind === "start", "sipariş için üret: " + nb.kind);
  assert.equal(nb.product, "chair");
  // Stok siparişe yetmiyorken toptancı talebi olsa da o stok satışa önerilmez.
  g.goods.chair.qty += o.qty - 1;
  assert.notEqual(nextBatch(g, g.last).kind, "sell");
  assert.notEqual(nextStep(g, g.last).key, "sell");
  g.goods.chair.qty += 1;
  assert.equal(nextBatch(g, g.last).kind, "deliver");
  assert.equal(nextStep(g, g.last).key, "deliver");
});

test("1.3.2 (41): görev ödülü alan oyuncu rehberin görev bilgi adımını kendiliğinden geçer", async () => {
  const { TUTORIAL, tutorialSettle } = await import("../src/game/tutorial.ts");
  const q = TUTORIAL.findIndex((s) => s.id === "quests");
  let g = run(initial(0), quickStartPlan(initial(0)), 0);
  g = advance(g, "finish", g.ready);
  g = advance(g, "sell", g.last, firstSale(g, g.last));
  assert.equal(tutorialSettle(0, g), q, "satıştan sonra görev adımı");
  g.claimed = [...g.claimed, "firstSale"];
  assert.ok(tutorialSettle(0, g) > q, "ödül alınca görev adımı geçer");
});

test("1.3.2 (42-43) yorumu: makine yükseltme hat boşken önce önerilir; işe alınan çalışan sonraki partide hatta oturur", async () => {
  const { upgradePrice, workshopUpgradeFunds, seats } = await import("../src/workshop.ts");
  // Pasif oyuncu yalnız tek düğmeye basar: birkaç satıştan sonra kart makine yükseltmeyi önerir ve yapar.
  const r = play(true, 6);
  assert.equal(r.g.level, 2, "makine yükseltildi");
  validate(r.g);
  // Yükseltme önerisi yalnız karşılanabilirken ve hat boşken (aynı fiyat ve kâr şartı).
  let g = run(initial(0), quickStartPlan(initial(0)), 0);
  g = advance(g, "finish", g.ready);
  g = advance(g, "sell", g.last, firstSale(g, g.last));
  // İlk satış kartında akış aynı: önce malzeme/ikinci parti, yükseltme ilk turdan sonra.
  assert.notEqual(nextBatch(g, g.last).kind, "upgrade");
  const later = { ...g, sold: 20 };
  assert.equal(nextBatch(later, g.last).kind === "upgrade", workshopUpgradeFunds(later) >= upgradePrice(later));
  // İşe alınan ikinci çalışan: "Sonraki partiyi başlat" önce onu hatta atar.
  let h = advance(g, "hire", g.last);
  h = advance(h, "buy", h.last, { product: "chair", qty: 1 });
  const nb = nextBatch(h, h.last);
  if (nb.kind === "start") {
    assert.deepEqual(nb.steps.map((x) => x.cmd), ["assign", "start"]);
    const started = nb.steps.reduce((x, st) => advance(x, st.cmd, x.last, st.arg), h);
    assert.equal(started.workers, Math.min(2, seats(started.level)));
    assert.ok(started.job > 0);
  } else assert.equal(nb.kind, "upgrade");
});

test("1.3.2 (44) yorumu: önerilen yeni ürünler tercihlerde tutulur (yalnız arayüz), bozuk değer düşer", async () => {
  const m = await import("../src/prefsModel.ts");
  const parse = m.parsePrefs ?? m.readPrefs ?? m.cleanPrefs;
  assert.ok(parse, "tercih ayrıştırıcı");
  const p = parse(JSON.stringify({ ...m.DEFAULT_PREFS, introduced: ["shelf", "table", "Bad Id", 3, "shelf"] }));
  assert.deepEqual(p.introduced, ["shelf", "table"]);
  assert.deepEqual(m.DEFAULT_PREFS.introduced, []);
});

test("1.3.2 (44) yorumu: talep dolunca açılmış başka ürünün talebi varsa bekleme yerine o ürün üretilir", async () => {
  const { unlocked, available } = await import("../src/workshop.ts");
  let g = run(initial(0), quickStartPlan(initial(0)), 0);
  let t = g.ready;
  g = advance(g, "finish", t);
  g = advance(g, "sell", t, firstSale(g, t));
  let waits = 0, altBuilt = 0;
  while (t < 600_000) {
    if (g.job) { t = Math.max(t, g.ready); if (t >= 600_000) break; g = advance(g, "finish", t); continue; }
    const nb = nextBatch(g, t);
    if (!nb || nb.kind === "broke") break;
    if (nb.kind === "wait") {
      waits++;
      // Bekleme yalnız açılmış hiçbir başka ürünün boş talebi yokken önerilir.
      for (const p of Object.keys(catalog))
        if (p !== nb.product && unlocked(g, p)) assert.ok(market(g, t, p).demand <= available(g, p), `${p} talebi boşta`);
      t += nb.renewIn + 1;
      continue;
    }
    if ((nb.kind === "buy" || nb.kind === "start") && nb.product !== "chair") altBuilt++;
    for (const st of nb.steps ?? [nb.step]) g = advance(g, st.cmd, t, st.arg);
    t += 2000;
  }
  assert.ok(altBuilt > 0, "bekleme yerine başka ürün üretildi");
  validate(g);
});

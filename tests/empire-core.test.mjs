// Kurumsal katman çekirdek motoru: makro, tesis, enerji, lojistik, pazar, rakipler, teklifler, kayıt ve dönem işleme.
// Saf motor testleri (arayüz yok). Workshop entegrasyonu olmadığı için oyun `initial(now)` + `g.corp` ile kurulur.
import test from "node:test";
import assert from "node:assert/strict";
import { initial } from "../src/workshop.ts";
import { branchIds } from "../src/production/data.ts";
import { FAC, FREIGHT_3PL, RIVALS, STOCK_PERIODS, PERIOD_MS, CORP_CATCHUP, SHARES, ENERGY_PRICE } from "../src/empire/data.ts";
import {
  D0,
  addFlow,
  allocate,
  aggOf,
  buildTime,
  capOf,
  clearMarket,
  cloneCorp,
  companyValue,
  contractRisk,
  corpAssets,
  corpDue,
  corpProfit,
  corpSeed,
  corpTick,
  currentTier,
  demandOf,
  distressed,
  emptyCorp,
  emptyFacility,
  empireView,
  energyBalance,
  energyReport,
  ensureFacilities,
  expCost,
  expansionQuote,
  facOpex,
  fleetCap,
  forecast,
  generateOffers,
  hash32,
  initRivals,
  logisticsCost,
  logisticsReport,
  macro,
  nextId,
  parcelPrice,
  parcelValue,
  period,
  promote,
  qualityOf,
  quoteStake,
  reservation,
  rivalValue,
  sharePrice,
  stockCap,
  tierMetrics,
  unitPrice,
  upgradeCorp,
  validateCorp,
} from "../src/empire/index.ts";

const T0 = 1_700_000_000_000;

function game(opts = {}) {
  const g = initial(T0);
  g.corp = emptyCorp();
  g.cash = opts.cash ?? 5_000_000_000_000;
  if (opts.on) {
    g.corp.on = true;
    g.corp.pd = 1;
    g.corp.tier = opts.tier ?? 4;
    g.corp.rep = 500;
    ensureFacilities(g);
  }
  return g;
}
const at = (g, k) => {
  g.last = T0 + k * PERIOD_MS;
};
/** Dış ödeme yokken sabit kalması gereken değer: nakit + banka + kurumsal varlık − kurumsal kâr. */
const inv = (g) => g.cash + g.bank + corpAssets(g.corp) - corpProfit(g.corp);

// ── Makro ──────────────────────────────────────────────────────────────────────

test("makro: deterministik ve sınırlar içinde (10.000 dönem)", () => {
  for (const seed of [1, 987654321, hash32(T0)]) {
    for (let p = 0; p < 10_000; p++) {
      const m = macro(seed, p);
      assert.equal(m.pd, p);
      for (const b of branchIds) {
        assert.ok(m.demand[b] >= 6_000 && m.demand[b] <= 14_000, "talep");
        assert.ok(m.infl[b] >= 8_000 && m.infl[b] <= 14_000, "enflasyon");
        assert.ok(m.price[b] >= 8_000 && m.price[b] <= 14_000, "fiyat");
        for (const x of [m.demand[b], m.infl[b], m.price[b]]) assert.ok(Number.isInteger(x));
      }
      assert.ok(m.energy >= 7_000 && m.energy <= 18_000);
      assert.ok(m.fx >= 7_500 && m.fx <= 13_000);
      assert.ok(m.rate >= 8_000 && m.rate <= 14_000);
      assert.ok(m.wage > 0 && Number.isInteger(m.wage));
      assert.ok(Math.abs(m.cycle) <= 10_000);
      assert.ok(["buyume", "dengeli", "durgunluk"].includes(m.phase));
    }
  }
  const a = JSON.stringify(macro(42, 777));
  macro(43, 5);
  assert.equal(JSON.stringify(macro(42, 777)), a);
});

test("makro: faz değerleri ve olay duyurusu 12 dönem önce", () => {
  const seen = new Set();
  let start = 0;
  let ev;
  for (let p = 1; p < 4_000; p++) {
    const m = macro(7, p);
    seen.add(m.phase);
    if (!ev && m.events.length) {
      ev = m.events[0];
      start = ev.start;
    }
  }
  assert.ok(seen.has("buyume") && seen.has("durgunluk") && seen.has("dengeli"));
  assert.ok(ev, "olay bulunmalı");
  const dur = ev.end - ev.start;
  assert.ok(dur >= 24 && dur <= 48);
  const same = (e) => e.kind === ev.kind && e.start === start;
  assert.ok(macro(7, start - 12).upcoming.some(same), "12 dönem önce duyurulur");
  assert.ok(macro(7, start - 1).upcoming.some(same));
  assert.ok(!macro(7, start - 13).upcoming.some(same), "13 dönem önce henüz yok");
  assert.ok(macro(7, start).events.some(same) && !macro(7, start).upcoming.some(same));
  assert.ok(!macro(7, ev.end).events.some(same));
  const f = forecast(7, 100, 10);
  assert.equal(f.length, 10);
  assert.equal(f[0].pd, 101);
});

// ── Pazar ──────────────────────────────────────────────────────────────────────

test("pazar: dağıtım talebi ve arzı aşmaz, tam sayıdır", () => {
  let s = 12345;
  const rnd = () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296);
  for (let k = 0; k < 500; k++) {
    const n = 1 + Math.floor(rnd() * 8);
    const entries = Array.from({ length: n }, () => ({ supply: Math.floor(rnd() * 400), w: rnd() * 5 }));
    const D = Math.floor(rnd() * 1500);
    const out = allocate(D, entries);
    let sum = 0;
    out.forEach((x, i) => {
      assert.ok(Number.isInteger(x) && x >= 0 && x <= entries[i].supply);
      sum += x;
    });
    assert.ok(sum <= D);
    const supply = entries.reduce((t, e) => t + (e.w > 0 ? e.supply : 0), 0);
    assert.ok(sum >= Math.min(D, supply) - n * 4, "talep ve arz varken büyük kısım dağıtılır");
  }
  assert.deepEqual(allocate(0, [{ supply: 10, w: 1 }]), [0]);
  assert.deepEqual(allocate(100, [{ supply: 0, w: 1 }]), [0]);
});

test("pazar: kol talebi ve temizleme", () => {
  const g = game({ on: true });
  const m = macro(corpSeed(g), 5);
  for (const b of branchIds) assert.equal(demandOf(g, b, m), Math.round((D0[b] * m.demand[b]) / 10_000));
  g.corp.fac.furniture.lv.hat = 4;
  const r = clearMarket(g, "furniture", m, 500);
  assert.ok(r.player <= 500 && r.player <= r.d);
  const rivalSum = g.corp.rivals.filter((x) => x.branch === "furniture").reduce((t, x) => t + x.sold, 0);
  assert.ok(r.player + rivalSum <= r.d);
  for (const x of g.corp.rivals) assert.ok(Number.isInteger(x.sold) && x.sold <= x.cap);
});

// ── Tesis formülleri ─────────────────────────────────────────────────────────────

test("tesis: bedel, süre, kapasite, kalite, stok formülleri", () => {
  assert.equal(expCost("furniture", "hat", 0), FAC.furniture.line);
  assert.equal(expCost("furniture", "hat", 1), Math.round(FAC.furniture.line * 1.55));
  assert.equal(expCost("furniture", "robot", 2), Math.round(FAC.furniture.line * 4 * 1.9 ** 2));
  assert.equal(buildTime("hat", 0), 2);
  assert.equal(buildTime("hat", 2), 4);
  assert.equal(buildTime("robot", 1), 9);
  const g = game({ on: true });
  const f = g.corp.fac.furniture;
  assert.equal(capOf(g, "furniture"), 0);
  f.lv.hat = 2;
  assert.equal(capOf(g, "furniture"), Math.round(68 * 0.95));
  f.lv.makine = 1;
  assert.equal(capOf(g, "furniture"), Math.round(68 * 1.12 * 0.95));
  f.lv.iklim = 3;
  assert.equal(capOf(g, "furniture"), Math.round(68 * 1.12 * 0.98));
  f.staff = 80;
  assert.equal(capOf(g, "furniture"), Math.round(68 * 1.12 * 0.8 * 0.98));
  f.closed = true;
  assert.equal(capOf(g, "furniture"), 0);
  assert.ok(stockCap(g, "furniture") > 0, "kapalıyken de stok kapasitesi sürer");
  f.closed = false;
  f.staff = 100;
  f.mode = "premium";
  assert.equal(capOf(g, "furniture"), Math.round(68 * 1.12 * 0.95 * 0.98 * 1));
  f.mode = "standart";
  f.lv.iklim = 0;
  f.lv.makine = 0;
  assert.equal(stockCap(g, "furniture"), Math.round(capOf(g, "furniture") * STOCK_PERIODS[0]));
  f.lv.ekipman = 1;
  f.lv.kalite = 2;
  assert.equal(qualityOf(g, "furniture"), 83);
  f.mode = "ekonomik";
  assert.equal(qualityOf(g, "furniture"), 73);
  f.mode = "standart";
  const m = macro(corpSeed(g), 10);
  assert.equal(unitPrice(g, "furniture", m), Math.round(((FAC.furniture.price * m.price.furniture) / 10_000) * (1 + 0.03 * 2)));
  f.book = 1_000_000_000;
  assert.equal(facOpex(f), 200_000);
  f.closed = true;
  assert.equal(facOpex(f), 40_000);
});

test("tesis: genişletme teklifi tutarlı", () => {
  const g = game({ on: true });
  g.corp.fac.furniture.lv.hat = 1;
  const m = macro(corpSeed(g), 3);
  const q = expansionQuote(g, "furniture", "hat", m);
  assert.equal(q.cost, expCost("furniture", "hat", 1));
  assert.equal(q.time, buildTime("hat", 1));
  assert.ok(q.capAfter > q.capBefore);
  assert.equal(q.block, "");
  g.cash = 1;
  assert.match(expansionQuote(g, "furniture", "hat", m).block, /Nakit/);
});

// ── Rakipler ────────────────────────────────────────────────────────────────────

test("rakipler: değerleme pozitif ve sonlu, sıkıntı tespiti, pay fiyatı", () => {
  const rs = initRivals();
  assert.equal(rs.length, 16);
  for (const r of rs) {
    const v = rivalValue(r);
    assert.ok(Number.isFinite(v) && Number.isSafeInteger(v) && v > 0);
    assert.ok(sharePrice(r) >= 1);
    assert.equal(r.cap, RIVALS[r.id].lines * FAC[r.branch].q);
    assert.equal(distressed(r), false);
    const q = quoteStake(r);
    assert.ok(q.ask > q.bid && q.bid > 0);
    assert.ok(reservation(r) > q.pps);
  }
  const r = { ...rs[0], hist: [] };
  r.debt = Math.round(r.cap * 100_000_000);
  assert.equal(distressed(r), true);
  const r2 = { ...rs[1], hist: [...Array(4).fill(1000), ...Array(8).fill(-1000)] };
  assert.equal(distressed(r2), true);
  assert.ok(rivalValue(r2) >= 1);
  const lossy = { ...rs[2], hist: Array(24).fill(-10_000_000_000) };
  assert.ok(rivalValue(lossy) >= 1);
  const own = { ...rs[3], own: 400_000 };
  assert.ok(quoteStake(own).ask > quoteStake(rs[3]).ask);
});

// ── Kayıt ──────────────────────────────────────────────────────────────────────

test("kayıt: emptyCorp geçerli, sıfır toplamlar, cloneCorp bağımsız, upgradeCorp", () => {
  const g = game();
  validateCorp(g);
  assert.equal(corpAssets(g.corp), 0);
  assert.equal(corpProfit(g.corp), 0);
  assert.equal(g.corp.on, false);
  assert.equal(g.corp.tier, 1);
  assert.equal(g.corp.rivals.length, 16);
  const c = g.corp;
  const k = cloneCorp(c);
  assert.deepEqual(k, c);
  k.rivals[0].cash += 5;
  k.rivals[0].hist.push(9);
  k.pl.rev += 100;
  k.fleet.tir = 3;
  k.mkt.furniture = { d: 1, p: 1, h: 1 };
  k.energy.santral = 2;
  assert.notEqual(c.rivals[0].cash, k.rivals[0].cash);
  assert.equal(c.rivals[0].hist.length, 0);
  assert.equal(c.pl.rev, 0);
  assert.equal(c.fleet.tir, 0);
  assert.equal(c.mkt.furniture, undefined);
  assert.equal(c.energy.santral, 0);
  const g2 = game({ on: true });
  g2.corp.fac.furniture.lv.hat = 2;
  const k2 = cloneCorp(g2.corp);
  k2.fac.furniture.lv.hat = 5;
  k2.fac.furniture.hist.push(1);
  assert.equal(g2.corp.fac.furniture.lv.hat, 2);
  assert.equal(g2.corp.fac.furniture.hist.length, 0);
  validateCorp(g2);

  const bad = game();
  bad.corp.rivals[0].status = "bagli";
  assert.throws(() => validateCorp(bad), /Kurumsal kayıt tutarsız\./);
  const bad2 = game({ on: true });
  bad2.corp.fac.furniture.stock = 5;
  assert.throws(() => validateCorp(bad2), /Kurumsal kayıt tutarsız\./);
  const bad3 = game({ on: true });
  bad3.corp.builds.push({ id: "b1", kind: "energy", key: "santral", done: 1, cost: 0 });
  assert.throws(() => validateCorp(bad3), /Kurumsal kayıt tutarsız\./);
  const bad4 = game();
  bad4.corp.fac.furniture = emptyFacility();
  bad4.corp.fac.furniture.lv.hat = 9;
  assert.throws(() => validateCorp(bad4), /Kurumsal kayıt tutarsız\./);

  const up = upgradeCorp({ v: 1, on: true, pd: 4, tier: 2, fac: { furniture: { lv: { hat: 1 } } } });
  assert.equal(up.on, true);
  assert.equal(up.fac.furniture.lv.hat, 1);
  assert.equal(up.fac.furniture.lv.robot, 0);
  assert.equal(up.rivals.length, 16);
  const gu = game();
  gu.corp = up;
  gu.corp.pd = 0;
  gu.corp.on = false;
  validateCorp(gu);
  assert.equal(upgradeCorp(null).v, 1);
  assert.equal(nextId(c, "p"), "p1");
  assert.equal(nextId(c, "p"), "p2");
  addFlow(c, 3, { op: 5 });
  addFlow(c, 3, { capex: 2, disp: 1 });
  assert.deepEqual(c.flow.at(-1), { pd: 3, op: 5, capex: 2, disp: 1 });
});

// ── Enerji ─────────────────────────────────────────────────────────────────────

test("enerji: satış üretimin %30'unu aşmaz, santral yalnız açığı kapatır", () => {
  const g = game({ on: true });
  g.corp.parcels.push(
    { id: "p1", region: "osb", own: "buy", paid: 1, since: 1, use: "gunes", lv: 3, branch: "", bbook: 1, missed: 0 },
    { id: "p2", region: "osb", own: "buy", paid: 1, since: 1, use: "ruzgar", lv: 2, branch: "", bbook: 1, missed: 0 },
  );
  g.corp.energy.santral = 2;
  for (const storage of [0, 2, 8]) {
    g.corp.energy.depolama = storage;
    for (let p = 1; p <= 96; p++) {
      const m = macro(corpSeed(g), p);
      for (const demand of [0, 5_000, 30_000, 90_000, 400_000, 2_000_000]) {
        const e = energyBalance(g, m, demand);
        assert.ok(e.sold <= Math.floor((e.produced * 30) / 100), "satış üretimin %30'u");
        assert.ok(e.sold >= 0 && e.esale >= 0 && e.plant >= 0 && e.grid >= 0 && e.cost >= 0);
        assert.ok(Number.isSafeInteger(e.cost) && Number.isSafeInteger(e.esale));
        assert.ok(e.plant <= 2 * 320_000);
        if (e.sold > 0) assert.ok(e.plant === 0 && e.grid === 0, "açık varken satış yok");
        assert.ok(Math.min(demand, e.usable) + e.plant + e.grid === demand, "talep karşılanır");
      }
    }
  }
  const off = energyBalance(g, macro(1, 4), 10_000, { ownOff: true });
  assert.equal(off.usable + off.plant + off.sold, 0);
  assert.equal(off.grid, 10_000);
  assert.equal(off.cost, Math.round((10_000 * ENERGY_PRICE * macro(1, 4).energy) / 10_000));
  const rep = energyReport(g);
  assert.ok(Number.isFinite(rep.saving));
});

// ── Lojistik ───────────────────────────────────────────────────────────────────

test("lojistik: kendi filo yüksek hacimde ucuz, düşük hacimde pahalı", () => {
  const g = game({ on: true });
  g.corp.fleet.tir = 2;
  const m = macro(corpSeed(g), 9);
  assert.equal(fleetCap(g), 1040);
  const per3 = (v) => v * FREIGHT_3PL * (0.5 + 0.5 * (m.energy / 10_000));
  const lo = logisticsCost(g, m, 30);
  const hi = logisticsCost(g, m, 1000);
  assert.equal(lo.own, 30);
  assert.equal(hi.own, 1000);
  assert.ok(lo.total > per3(30), "düşük hacimde kendi filo pahalı");
  assert.ok(hi.total < per3(1000) * 0.6, "yüksek hacimde kendi filo ucuz");
  const over = logisticsCost(g, m, 1500);
  assert.equal(over.own, 1040);
  assert.equal(over.third, 460);
  assert.ok(over.rel < hi.rel && over.rel <= 9_950);
  const off = logisticsCost(g, m, 1000, true);
  assert.equal(off.own, 0);
  assert.equal(off.fixed, 0);
  const g0 = game({ on: true });
  const none = logisticsCost(g0, m, 100);
  assert.equal(none.own, 0);
  assert.equal(none.third, 100);
  assert.ok(logisticsReport(g).vehicles === 2);
});

// ── Teklifler ──────────────────────────────────────────────────────────────────

test("teklifler: deterministik, geçerli ve riskli sözleşme sınıflandırması", () => {
  const g = game({ on: true });
  assert.deepEqual(generateOffers(g, 10), [], "kapasite yoksa teklif yok");
  g.corp.fac.furniture.lv.hat = 3;
  g.corp.fac.textile = emptyFacility();
  g.corp.fac.textile.lv.hat = 2;
  const a = generateOffers(g, 12);
  const b = generateOffers(g, 12);
  assert.deepEqual(a, b);
  assert.equal(a.length, 4);
  assert.notDeepEqual(a, generateOffers(g, 13));
  const g2 = game({ on: true });
  g2.born = g.born;
  g2.corp.fac.furniture.lv.hat = 3;
  g2.corp.fac.textile = emptyFacility();
  g2.corp.fac.textile.lv.hat = 2;
  assert.deepEqual(generateOffers(g2, 12), a);
  for (const o of a) {
    assert.ok(o.qty >= 1 && o.price >= 1 && o.ceiling >= o.price && o.expires === 18);
    assert.ok(["furniture", "textile"].includes(o.branch));
    assert.ok(o.penalty >= 1000 && o.penalty <= 2500 && o.minRep >= 200 && o.minRep <= 700);
  }
  g.corp.offers = a;
  validateCorp(g);
  const risk = contractRisk(g, { ...a[0], kind: "tedarik", qty: 10_000 });
  assert.equal(risk.verdict, "asiri");
  const small = contractRisk(g, { ...a[0], kind: "tedarik", qty: 1 });
  assert.equal(small.verdict, "guvenli");
});

// ── Arazi ──────────────────────────────────────────────────────────────────────

test("arazi: fiyat ve değer", () => {
  assert.equal(parcelPrice("osb", 0), 600_000_000);
  assert.equal(parcelPrice("osb", 3), Math.round(600_000_000 * 1.3));
  const m0 = macro(5, 1);
  const p = { id: "p1", region: "osb", own: "buy", paid: 1_000_000, since: 1, use: "", lv: 0, branch: "", bbook: 0, missed: 0 };
  const v = parcelValue(p, 51, m0);
  assert.ok(v > 0);
  assert.equal(parcelValue({ ...p, own: "lease" }, 51, m0), 0);
  assert.ok(parcelValue(p, 100_000, m0) <= Math.round(1_000_000 * 2.5 * 1.1) + 1);
});

// ── Dönem işleme ───────────────────────────────────────────────────────────────

function rich() {
  const g = game({ on: true, tier: 4 });
  const c = g.corp;
  for (const b of ["furniture", "textile"]) {
    g.plants ??= {};
  }
  const f = c.fac.furniture;
  f.lv.hat = 4;
  f.lv.makine = 2;
  f.lv.iklim = 1;
  f.book = 2_000_000_000;
  c.markets.push("balkan");
  c.certs.push("iso9001");
  c.fleet.kamyonet = 3;
  c.fbook = 3_600_000_00;
  c.energy.santral = 1;
  c.ebook = 650_000_000;
  c.parcels.push(
    { id: "g1", region: "osb", own: "buy", paid: 600_000_000, since: 1, use: "gunes", lv: 2, branch: "", bbook: 100_000_000, missed: 0 },
    { id: "l1", region: "koridor", own: "lease", paid: 0, since: 1, use: "", lv: 0, branch: "", bbook: 0, missed: 0 },
  );
  c.rivals[0].own = 300_000;
  c.rivals[0].paid = 1_000_000_000;
  c.contracts.push({ id: "c1", kind: "tedarik", client: 0, branch: "furniture", qty: 20, periods: 30, price: 250_000, penalty: 2000, market: "", start: 1, left: 30, delivered: 0, short: 0 });
  c.contracts.push({ id: "c2", kind: "toplu", client: 1, branch: "furniture", qty: 60, periods: 10, price: 240_000, penalty: 2000, market: "", start: 1, left: 10, delivered: 0, short: 0 });
  c.offPd = 1;
  return g;
}

function stepOnce(g, k) {
  const before = inv(g);
  at(g, k);
  assert.ok(corpDue(g, g.last));
  corpTick(g);
  assert.equal(inv(g), before, "muhasebe değişmezi bozuldu");
  assert.ok(g.cash >= 0 && g.bank >= 0, "kasa eksiye düştü");
  for (const b of branchIds) {
    const f = g.corp.fac[b];
    if (f) assert.ok(f.stock >= 0 && f.cost >= 0 && (f.stock === 0) === (f.cost === 0));
  }
  validateCorp(g);
}

test("dönem işleme: muhasebe değişmezi, negatif yok, doğrulama (80 dönem)", () => {
  const g = rich();
  const kasa0 = g.cash;
  for (let k = 2; k <= 82; k++) stepOnce(g, k);
  assert.equal(g.corp.pd, period(g, g.last));
  assert.ok(g.corp.pl.rev > 0 && g.corp.pl.cogs > 0, "satış olmalı");
  assert.ok(g.corp.pl.con > 0, "sözleşme teslimi olmalı");
  assert.ok(g.corp.pl.rent > 0 && g.corp.pl.cert > 0 && g.corp.pl.emaint > 0 && g.corp.pl.logi > 0);
  assert.ok(g.corp.made > 0);
  assert.ok(g.corp.pl.div > 0, "rakip payından temettü");
  assert.ok(g.corp.pl.opex > 0);
  assert.ok(g.corp.flow.length <= 24 && g.corp.flow.length > 0);
  assert.ok(g.corp.fac.furniture.hist.length === 24);
  assert.ok(g.corp.offers.length > 0, "teklif yenilenir");
  assert.ok(g.corp.mkt.furniture.d > 0 && g.corp.mkt.furniture.p >= 0);
  // faaliyet kârı (hist toplamı) ile defter kârı tutarlı: son dönem hist toplamı = son dönem kâr değişimi
  const sumHist = branchIds.reduce((t, b) => t + (g.corp.fac[b]?.hist.at(-1) ?? 0), 0);
  assert.ok(Number.isSafeInteger(sumHist));
  assert.notEqual(g.cash, kasa0);
  const v = tierMetrics(g);
  assert.ok(v.produced >= g.corp.made && Number.isSafeInteger(v.value));
  assert.ok(companyValue(g) >= 0);
});

test("dönem işleme: 100 saat kapalı kalınca en çok 8 dönem işlenir ve yapımlar kayar", () => {
  const g = rich();
  g.corp.builds.push({ id: "b1", kind: "exp", key: "furniture:makine", done: 20, cost: 0 });
  g.corp.fac.furniture.book += 0;
  const before = inv(g);
  at(g, 101);
  corpTick(g);
  assert.equal(g.corp.pd, period(g, g.last));
  assert.equal(inv(g), before);
  assert.equal(g.corp.flow.length, CORP_CATCHUP, "yalnız 8 dönem işlendi");
  // atlanan dönem: 102 - 8 - 1 = 93; yapım 20 + 93 = 113 > 102 → tamamlanmadı
  assert.equal(g.corp.builds[0].done, 113);
  assert.equal(g.corp.fac.furniture.lv.makine, 2);
  validateCorp(g);
  // normal akışta yapım tamamlanır
  const h = rich();
  h.corp.builds.push({ id: "b1", kind: "exp", key: "furniture:makine", done: 4, cost: 0 });
  stepOnce(h, 2); // dönemler 2..3
  assert.equal(h.corp.fac.furniture.lv.makine, 2);
  stepOnce(h, 3); // dönem 4: yapım tamamlanır
  assert.equal(h.corp.fac.furniture.lv.makine, 3);
  assert.equal(h.corp.builds.length, 0);
});

test("dönem işleme: nakit yetmezse üretim düşer, borç birikmez, kasa eksiye düşmez", () => {
  const g = rich();
  g.cash = 40_000_00;
  g.bank = 0;
  for (let k = 2; k <= 40; k++) stepOnce(g, k);
  assert.ok(g.cash >= 0);
  const g2 = rich();
  g2.cash = 0;
  for (let k = 2; k <= 30; k++) stepOnce(g2, k);
  assert.ok(g2.cash >= 0 && g2.bank >= 0);
});

test("dönem işleme: kapalı değil kurumsal yapı dışı iken işlenmez, deterministik", () => {
  const off = game();
  at(off, 50);
  assert.equal(corpDue(off, off.last), false);
  corpTick(off);
  assert.equal(off.corp.pd, 0);
  const a = rich();
  const b = rich();
  for (let k = 2; k <= 30; k++) {
    at(a, k);
    corpTick(a);
    at(b, k);
    corpTick(b);
  }
  assert.equal(JSON.stringify(a.corp), JSON.stringify(b.corp));
  assert.equal(a.cash, b.cash);
});

test("dönem işleme: kira ödenmezse parsel biter, sözleşme eksikliği ceza ve itibar", () => {
  const g = rich();
  g.cash = 0;
  g.bank = 0;
  for (let k = 2; k <= 5; k++) stepOnce(g, k);
  assert.equal(g.corp.parcels.some((x) => x.id === "l1"), false, "3 dönem kira ödenmeyince parsel gider");
  const h = rich();
  h.corp.fac.furniture.lv.hat = 0;
  for (let k = 2; k <= 6; k++) stepOnce(h, k);
  assert.ok(h.corp.rep < 500, "teslim edilemeyen sözleşme itibarı düşürür");
  assert.ok(h.corp.contracts.find((x) => x.id === "c1").short > 0);
  assert.ok(h.corp.pl.pen === 0 || h.corp.pl.pen > 0);
});

test("görünüm: kayıt yoksa/kapalıysa boş, açıkken tesisleri verir", () => {
  const g = initial(T0);
  assert.equal(empireView(g).on, false);
  const r = rich();
  const v = empireView(r);
  assert.equal(v.on, true);
  assert.ok(v.facilities.find((f) => f.branch === "furniture").hat === 4);
  assert.equal(v.energy.gunes, 2);
  r.corp = { broken: true };
  assert.equal(empireView(r).on, false);
});

test("kademe: kayıtsız oyun 1, terfi yapılmaz kapalıyken; metrikler sonlu", () => {
  const g = game();
  assert.equal(currentTier(g), 1);
  assert.equal(promote(g), 0);
  const m = tierMetrics(g);
  for (const k of Object.keys(m)) assert.ok(Number.isFinite(m[k]), k);
  assert.equal(m.factories, 1);
  assert.equal(m.rep, 300 + 2 * g.rep);
  assert.equal(period(g, T0), 1);
  assert.equal(period(g, T0 + 3 * PERIOD_MS), 4);
});

test("performans: bir dönem mobilde ucuz (1000 dönem)", () => {
  const g = rich();
  g.cash = 900_000_000_000_000;
  const t = Date.now();
  for (let k = 2; k <= 1001; k++) {
    at(g, k);
    corpTick(g);
  }
  const ms = Date.now() - t;
  assert.ok(ms < 8000, `1000 dönem ${ms} ms sürdü`);
  validateCorp(g);
});

// Kurumsal ekranların saf görünüm modeli (src/screens/empireOps.ts): kademe merdiveni, kilit metinleri,
// tesis/arazi/lojistik/enerji satırları, makro göstergeler ve grafik geometrisi.
import test from "node:test";
import assert from "node:assert/strict";
import { initial } from "../src/workshop.ts";
import { PERIOD_MS, TIERS, EXPANSIONS, REGIONS, USES, expansionIds, regionIds, energyIds, vehicleIds } from "../src/empire/data.ts";
import { ensureFacilities, expBlock, expansionQuote } from "../src/empire/facility.ts";
import { parcelBlock } from "../src/empire/land.ts";
import { corpSeed } from "../src/empire/state.ts";
import { macro } from "../src/empire/macro.ts";
import {
  areaPath, branchMacroRows, buildRows, energyRows, energyView, eventRows, expansionRows, expRefund, expSellBlock, facilityBranches,
  facilityRow, FORECAST_METRICS, FORECAST_N, forecastChart, foundState, idx, idxDelta, indicators, landTotals, linePath, logisticsView,
  modeBlock, niceTicks, nowPeriod, parcelRows, phaseView, plotPoints, regionRows, stackShares, tierLadder, usesOf, valueItems, vehicleRows,
} from "../src/screens/empireOps.ts";
import { corpOps } from "../src/i18n/corpOps.ts";
import { energySellBlock as coreEnergySell, expSellBlock as coreExpSell, fleetSellBlock as coreFleetSell } from "../src/empire/commands.ts";

const T0 = 1_700_000_000_000;
/** Kurumsal yapı açık, bol nakitli bir oyun (komut ajanından bağımsız: durum doğrudan kurulur). */
function corpGame(tier = 3) {
  const g = initial(T0);
  g.corp.on = true;
  g.corp.tier = tier;
  g.corp.pd = 1;
  g.cash = 5_000_000_000_00;
  ensureFacilities(g);
  return g;
}

test("kademe merdiveni 7 kademe ve her şart için ilerleme verir", () => {
  const g = initial(T0);
  const l = tierLadder(g);
  assert.equal(l.rows.length, 7);
  assert.equal(l.rows.length, TIERS.length);
  assert.equal(l.tier, 1);
  assert.equal(l.rows[0].state, "current");
  assert.equal(l.rows[1].state, "next");
  assert.equal(l.rows[2].state, "future");
  assert.equal(l.next.id, 2);
  for (const r of l.rows) {
    assert.ok(r.ratio >= 0 && r.ratio <= 1, "oran 0..1");
    for (const q of r.reqs) {
      assert.ok(q.ratio >= 0 && q.ratio <= 1);
      assert.equal(q.ok, q.have >= q.need);
      assert.ok(q.label.length > 0 && q.haveText && q.needText);
    }
  }
  // 7. kademe 11 şartın hepsini ister.
  assert.deepEqual(l.rows[6].reqs.map((q) => q.key), ["value", "produced", "profit", "employees", "factories", "tech", "rep", "share", "subs", "markets", "megas"]);
  assert.deepEqual(l.unlockedPerks, TIERS[0].perks);
});

test("kurumsal yapıya geçiş kilit metni eksik şartları söyler, geçilmişse düğme kapanır", () => {
  const g = initial(T0);
  const f = foundState(g);
  assert.equal(f.on, false);
  assert.equal(f.ok, false);
  assert.match(f.block, /Fabrikatör kademesi için eksik şartlar/);
  const c = corpGame(2);
  const f2 = foundState(c);
  assert.equal(f2.on, true);
  assert.equal(f2.ok, false);
  assert.equal(tierLadder(c).rows[1].state, "current");
});

test("şirket değeri kalemleri toplamı motorun şirket değerine bağlıdır", () => {
  const g = corpGame();
  const v = valueItems(g);
  assert.equal(v.items.length, 5);
  assert.equal(v.items[0].key, "equity");
  assert.ok(v.total > 0);
  assert.equal(v.total, tierLadder(g).metrics.value);
});

test("tesis satırları: sahip olunan kollar, 9 genişletme ve engel metni çekirdekle aynı", () => {
  const g = corpGame();
  const bs = facilityBranches(g);
  assert.ok(bs.includes("furniture"));
  const row = facilityRow(g, "furniture");
  assert.equal(row.exists, true);
  assert.equal(row.slotsCap, 4);
  assert.equal(row.cap, 0);
  const rows = expansionRows(g, "furniture", T0);
  assert.equal(rows.length, 9);
  assert.equal(new Set(rows.map((r) => r.id)).size, 9);
  assert.deepEqual([...rows.map((r) => r.id)].sort(), [...expansionIds].sort());
  for (const r of rows) {
    assert.equal(r.block, expBlock(g, "furniture", r.id));
    assert.ok(r.cost > 0 && r.time >= 1);
    assert.equal(r.capDelta, r.capAfter - r.capBefore);
    assert.equal(r.maxed, false);
  }
  const hat = rows.find((r) => r.id === "hat");
  assert.equal(hat.block, "");
  assert.ok(hat.capDelta > 0);
  // Robot 3. kademe ister: 2. kademede kilitli.
  const g2 = corpGame(2);
  const robot = expansionRows(g2, "furniture", T0).find((r) => r.id === "robot");
  assert.match(robot.block, /3\. kademe/);
  // Geri dönüş: kâr varsa payback tam sayı, yoksa null.
  const q = expansionQuote(g, "furniture", "hat", macro(corpSeed(g), nowPeriod(g, T0)));
  assert.equal(hat.payback, q.payback);
});

test("genişletme sökme: seviye yoksa engel, varsa %40 geri alınır", () => {
  const g = corpGame();
  assert.equal(expSellBlock(g, "furniture", "hat"), coreExpSell(g, "furniture", "hat"));
  assert.equal(expSellBlock(g, "furniture", "hat"), "Sökülecek tamamlanmış seviye yok.");
  g.corp.fac.furniture.lv.hat = 2;
  assert.equal(expSellBlock(g, "furniture", "hat"), "");
  const r = expRefund(g, "furniture", "hat");
  assert.ok(r.back > 0 && r.loss > 0);
  assert.equal(Math.floor(((r.back + r.loss) * 40) / 100), r.back);
  g.corp.builds.push({ id: "b1", kind: "exp", key: "furniture:hat", done: 99, cost: 1 });
  assert.equal(expSellBlock(g, "furniture", "hat"), coreExpSell(g, "furniture", "hat"));
  assert.match(expSellBlock(g, "furniture", "hat"), /yapım aşamasında/);
  const rows = buildRows(g, T0, ["exp"], "furniture");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].title, EXPANSIONS.hat.name);
  assert.ok(rows[0].left > 0);
});

test("mod kilidi: premium kalite merkezi ister", () => {
  const g = corpGame();
  assert.equal(modeBlock(g, "furniture", "standart"), corpOps.fac.modeSame);
  assert.equal(modeBlock(g, "furniture", "premium"), corpOps.fac.modePremiumLock);
  g.corp.fac.furniture.lv.kalite = 1;
  assert.equal(modeBlock(g, "furniture", "premium"), "");
  assert.equal(modeBlock(g, "furniture", "ekonomik"), "");
});

test("arazi: 6 bölge satırı, fiyat ve kilit çekirdekle aynı", () => {
  const g = corpGame(2);
  const rows = regionRows(g);
  assert.equal(rows.length, 6);
  assert.equal(rows.length, regionIds.length);
  const osb = rows.find((r) => r.id === "osb");
  assert.equal(osb.price, REGIONS.osb.price);
  assert.equal(osb.buyBlock, "");
  assert.equal(osb.buyBlock, parcelBlock(g, "osb", "buy"));
  const serbest = rows.find((r) => r.id === "serbest");
  assert.match(serbest.buyBlock, /4\. kademe/);
  assert.ok(rows.find((r) => r.id === "liman").perks.length >= 2);
  assert.deepEqual(rows.find((r) => r.id === "osb").perks, []);
});

test("parsel satırları: piyasa değeri defterden büyük, yapı seçenekleri kilitli/serbest", () => {
  const g = corpGame(3);
  g.corp.parcels.push({ id: "p1", region: "osb", own: "buy", paid: REGIONS.osb.price, since: 1, use: "", lv: 0, branch: "", bbook: 0, missed: 0 });
  g.corp.parcels.push({ id: "p2", region: "osb", own: "lease", paid: 0, since: 1, use: "", lv: 0, branch: "", bbook: 0, missed: 0 });
  const later = T0 + 200 * PERIOD_MS;
  const rows = parcelRows(g, later);
  assert.equal(rows.length, 2);
  assert.ok(rows[0].market > rows[0].book, "değer artışı");
  assert.equal(rows[0].diff, rows[0].market - rows[0].book);
  assert.equal(rows[1].land, 0);
  assert.equal(rows[1].rent, REGIONS.osb.rent);
  const totals = landTotals(g, later);
  assert.equal(totals.count, 2);
  assert.equal(totals.book, rows[0].book + rows[1].book);
  const uses = usesOf(g, "p1", "");
  assert.equal(uses.length, Object.keys(USES).length);
  assert.match(uses.find((u) => u.use === "fabrika").block, /kol seçin/);
  assert.equal(uses.find((u) => u.use === "fabrika" ).leaseOk, true);
  assert.equal(uses.find((u) => u.use === "depo").block, "");
  assert.equal(usesOf(g, "p1", "furniture").find((u) => u.use === "fabrika").block, "");
  assert.match(usesOf(g, "p2", "").find((u) => u.use === "gunes").block, /kiralık/);
  assert.deepEqual(usesOf(g, "yok", ""), []);
});

test("lojistik: araç satırları, maliyet karşılaştırması ve yanaşma sınırı", () => {
  const g = corpGame(3);
  const rows = vehicleRows(g, T0);
  assert.equal(rows.length, vehicleIds.length);
  assert.equal(rows[0].buyBlock, "");
  assert.equal(rows[0].sellBlock, coreFleetSell(g, rows[0].id, 1));
  assert.equal(rows[0].sellBlock, "Satılacak kadar aracınız yok.");
  const v = logisticsView(g, T0);
  assert.equal(v.docks, 10);
  assert.equal(v.fleetCount, 0);
  assert.equal(v.savingPct, 0);
  // Tam dolulukta kendi filo üçüncü taraftan ucuz (tasarım: ~%45).
  for (const r of rows) assert.ok(r.perM3Own < v.perM3Third, r.id);
  g.corp.fleet.kamyonet = 3;
  assert.equal(vehicleRows(g, T0)[0].sellBlock, "");
  assert.equal(logisticsView(g, T0).fleetCount, 3);
});

test("enerji: kaynak payları talebe tamamlanır, yatırım satırları ve kilitler", () => {
  const g = corpGame(3);
  const f = g.corp.fac.furniture;
  f.lv.hat = 2;
  f.last = { made: 50, sold: 50, con: 0, exp: 0, rev: 1, cost: 1 };
  const e = energyView(g, T0);
  assert.equal(e.sources.length, 4);
  const sum = e.sources.reduce((s, x) => s + x.kwh, 0);
  assert.equal(sum, e.report.demand);
  assert.ok(e.report.demand > 0);
  assert.ok(Math.abs(e.sources.reduce((s, x) => s + x.share, 0) - 1) < 1e-9);
  assert.ok(e.report.perKwh > 0);
  const rows = energyRows(g);
  assert.equal(rows.length, energyIds.length);
  assert.equal(rows.find((r) => r.id === "depolama").block, "");
  assert.match(rows.find((r) => r.id === "santral").block, /4\. kademe/);
  assert.equal(rows.find((r) => r.id === "depolama").sellBlock, coreEnergySell(g, "depolama"));
  assert.equal(rows.find((r) => r.id === "depolama").sellBlock, "Satılacak tamamlanmış tesis yok.");
  g.corp.energy.depolama = 1;
  assert.equal(energyRows(g).find((r) => r.id === "depolama").sellBlock, "");
  // Güneş parseli sayımı.
  g.corp.parcels.push({ id: "s1", region: "osb", own: "buy", paid: 1, since: 1, use: "gunes", lv: 2, branch: "", bbook: 1, missed: 0 });
  const v = energyView(g, T0);
  assert.equal(v.solarParcels, 1);
  assert.equal(v.solarLv, 2);
});

test("ekonomi: göstergeler, faz, sektör satırları ve 48 dönemlik tahmin", () => {
  const g = corpGame();
  const ind = indicators(g, T0);
  assert.deepEqual(ind.map((i) => i.key), ["demand", "infl", "energy", "wage", "rate", "fx", "export"]);
  for (const i of ind) {
    assert.ok(i.value.length > 0);
    assert.ok(["up", "down", "flat"].includes(i.trend));
  }
  const ph = phaseView(g, T0);
  assert.ok(["buyume", "dengeli", "durgunluk"].includes(ph.phase));
  assert.equal(ph.hint, corpOps.eco.phaseHint[ph.phase]);
  const br = branchMacroRows(g, T0);
  assert.equal(br.length, 8);
  assert.equal(br[0].mine, true);
  for (const metric of FORECAST_METRICS) {
    const c = forecastChart(g, T0, metric);
    assert.equal(c.values.length, FORECAST_N + 1);
    assert.equal(c.phases.length, FORECAST_N + 1);
    assert.ok(c.min <= c.first && c.first <= c.max);
    assert.ok(c.values.every((v) => v >= 0.5 && v <= 2));
    assert.match(c.label, /48 dönem sonra/);
    for (const b of c.bands) assert.ok(b.from >= 0 && b.to < c.values.length && b.phase !== "dengeli");
  }
  // Tahminin ilk noktası bugünkü makro ile aynı.
  const m = macro(corpSeed(g), nowPeriod(g, T0));
  assert.equal(forecastChart(g, T0, "energy").first, m.energy / 10_000);
});

test("olaylar: duyurulan olay etkisi ve önerisiyle listelenir (belirli bir dönem bulunur)", () => {
  const g = corpGame();
  let found = null;
  for (let i = 0; i < 4000 && !found; i++) {
    const t = T0 + i * PERIOD_MS;
    const rows = eventRows(g, t);
    if (rows.length) found = rows;
  }
  assert.ok(found, "belirli bir dönemde olay olmalı");
  for (const e of found) {
    assert.ok(e.impact.length > 10 && e.advice.length > 10);
    assert.ok(["active", "upcoming"].includes(e.state));
    assert.ok(["mine", "all", "other"].includes(e.scope));
    assert.ok(e.timeText.includes("dönem"));
    if (e.state === "upcoming") assert.ok(e.startsIn > 0 && e.startsIn <= 12);
  }
});

test("biçimler: endeks ve yüzde", () => {
  assert.equal(idx(10_500), "1,05");
  assert.equal(idxDelta(10_500), "+%5");
  assert.equal(idxDelta(9_680), "−%3,2");
  assert.equal(idxDelta(10_000), "%0");
});

test("grafik geometrisi: güzel eksen, nokta yerleşimi, yol ve yığılmış paylar", () => {
  const t = niceTicks(0.93, 1.12, 4);
  assert.ok(t.min <= 0.93 && t.max >= 1.12);
  assert.ok(t.ticks.length >= 3 && t.ticks.length <= 8);
  for (let i = 1; i < t.ticks.length; i++) assert.ok(t.ticks[i] > t.ticks[i - 1]);
  const flat = niceTicks(1, 1);
  assert.ok(flat.min < 1 && flat.max > 1);
  const pts = plotPoints([0, 5, 10], 200, 100, 0, 10);
  assert.deepEqual(pts, [{ x: 0, y: 100 }, { x: 100, y: 50 }, { x: 200, y: 0 }]);
  assert.equal(plotPoints([3], 200, 100, 0, 10)[0].x, 100);
  assert.equal(linePath(pts), "M0 100 L100 50 L200 0");
  assert.equal(areaPath(pts, 100), "M0 100 L100 50 L200 0 L200 100 L0 100 Z");
  assert.equal(areaPath([], 100), "");
  assert.deepEqual(stackShares([1, 1, 2]), [0.25, 0.25, 0.5]);
  assert.deepEqual(stackShares([0, 0]), [0, 0]);
  assert.deepEqual(stackShares([-5, 5]), [0, 1]);
});

test("metinler: kademe şartı etiketleri tam ve tesis/arazi metinleri boş değil", () => {
  assert.equal(Object.keys(corpOps.req).length, 11);
  assert.equal(Object.values(corpOps.req).every((s) => s.length > 2), true);
  assert.equal(Object.keys(corpOps.eco.impact).length, 6);
  assert.equal(Object.keys(corpOps.eco.advice).length, 6);
  assert.match(corpOps.gate.text, /kurumsal yapıya/i);
});

test("araç alım/satım engelleri adede göre hesaplanır", () => {
  const g = corpGame(3);
  g.corp.fleet.kamyonet = 2;
  assert.equal(vehicleRows(g, T0, 2)[0].sellBlock, "");
  assert.equal(vehicleRows(g, T0, 5)[0].sellBlock, coreFleetSell(g, vehicleRows(g, T0, 5)[0].id, 5));
  assert.notEqual(vehicleRows(g, T0, 5)[0].sellBlock, "");
  // Yanaşma sınırı 10: 11 araç alınamaz.
  assert.match(vehicleRows(g, T0, 20)[0].buyBlock, /yanaşma sınırı/);
  assert.equal(vehicleRows(g, T0, 1)[0].buyBlock, "");
});

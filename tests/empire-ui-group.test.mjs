// Kurumsal ikinci grup ekranlarının saf görünüm modeli (src/screens/empireGroup.ts): yatırım merkezi, ticaret ve risk
// önizlemesi, rakipler (gizli rezervasyon fiyatı sızmaz), holding işlemleri, mega projeler, raporlar ve gelişim.
import test from "node:test";
import assert from "node:assert/strict";
import { initial } from "../src/workshop.ts";
import { MARKETS, MEGAS, MEGA_PHASES, SHARES, RIVALS, certIds, marketIds, megaIds, prestigeIds, researchIds, rivalIds } from "../src/empire/data.ts";
import { ensureFacilities } from "../src/empire/facility.ts";
import { commandBlock, megaBlock, rescueQuote, sweepMax, tenderFloor } from "../src/empire/commands.ts";
import { contractRisk } from "../src/empire/contracts.ts";
import { quoteStake, reservation } from "../src/empire/rivals.ts";
import { investmentOptions } from "../src/empire/finance.ts";
import {
  allBuilds, cashFlowChart, certRows, contractRows, costRows, crisisView, header, holdingView, INVEST_CATS, investRoute, investView, marketRows,
  megaBlockFor, megaRows, offerOutcome, offerRows, prestigeRows, rescueOffer, researchRows, rivalRows, sectorShare, STAKE_QTY, stakeQuoteFor,
  subAmounts, subInfo, consolidatedView, subRows, takeoverInfo, takeoverLevels, takeoverOutcome, tenderBlock, tenderLevels, SUB_ACTIONS, reports, fxEffect, KINDS,
} from "../src/screens/empireGroup.ts";
import { corpGroup } from "../src/i18n/corpGroup.ts";

const T0 = 1_700_000_000_000;
function corpGame(tier = 5) {
  const g = initial(T0);
  g.corp.on = true;
  g.corp.tier = tier;
  g.corp.pd = 5;
  g.corp.rep = 800;
  g.cash = 5_000_000_000_00;
  ensureFacilities(g);
  g.corp.fac.furniture.lv.hat = 2;
  return g;
}
const offer = (over = {}) => ({ id: "o1", kind: "tedarik", client: 0, branch: "furniture", qty: 50, periods: 12, price: 20_000, penalty: 1500, minRep: 0, cert: "", market: "", expires: 30, ceiling: 24_000, countered: false, ...over });

test("üst bilgi: kasa + banka, şirket değeri ve kademe; eksik şartlar metni", () => {
  const g = corpGame(2);
  const h = header(g);
  assert.equal(h.liquid, g.cash + g.bank);
  assert.equal(h.tier, 2);
  assert.ok(h.value > 0 && h.tierName.length > 0);
  assert.ok(h.gaps.length > 0, "3. kademe için eksik şart var");
});

test("yatırım merkezi: 4 kategori, sayaçlar, filtre ve sıralama; engel metni çekirdekle aynı", () => {
  const g = corpGame();
  const all = investView(g, { cat: "all", ready: false, sort: "default" });
  const opts = investmentOptions(g);
  assert.equal(all.rows.length, opts.length);
  assert.deepEqual(INVEST_CATS, ["yatirim", "operasyon", "stratejik", "prestij"]);
  for (const c of INVEST_CATS) assert.equal(all.counts[c].total, opts.filter((o) => o.category === c).length);
  assert.equal(INVEST_CATS.reduce((s, c) => s + all.counts[c].total, 0), opts.length);
  for (const r of all.rows) {
    const o = opts.find((x) => x.id === r.id);
    if (!r.id.startsWith("takeover:")) assert.equal(r.block, o.block, r.id);
    assert.ok(r.route.startsWith("/"));
    assert.equal(r.route, investRoute(r.id));
  }
  const one = investView(g, { cat: "yatirim", ready: false, sort: "default" });
  assert.ok(one.rows.length > 0 && one.rows.every((r) => r.category === "yatirim"));
  const ready = investView(g, { cat: "all", ready: true, sort: "default" });
  assert.ok(ready.rows.every((r) => r.block === ""));
  const byCost = investView(g, { cat: "yatirim", ready: false, sort: "cost" }).rows;
  for (let i = 1; i < byCost.length; i++) assert.ok(byCost[i - 1].cost <= byCost[i].cost);
  const byPay = investView(g, { cat: "all", ready: false, sort: "payback" }).rows.filter((r) => r.payback !== null);
  for (let i = 1; i < byPay.length; i++) assert.ok(byPay[i - 1].payback <= byPay[i].payback);
});

test("yatırım merkezi: devralma bedeli (gizli rezervasyon) gösterilmez ve doğrudan uygulanmaz", () => {
  const g = corpGame(5);
  const rows = investView(g, { cat: "stratejik", ready: false, sort: "default" }).rows;
  const take = rows.filter((r) => r.id.startsWith("takeover:"));
  assert.equal(take.length, 16);
  for (const r of take) {
    assert.equal(r.costKnown, false);
    assert.equal(r.cost, 0);
    assert.equal(r.direct, false);
    assert.equal(r.route, "/rakipler");
    assert.equal(r.block, "", "kademe 5'te devralma engeli yok");
  }
  const stake = rows.find((r) => r.id.startsWith("stake:"));
  assert.equal(stake.direct, false);
  const exp = investView(g, { cat: "yatirim", ready: false, sort: "default" }).rows.find((r) => r.id.startsWith("exp:"));
  assert.equal(exp.direct, true);
  const g1 = corpGame(2);
  assert.match(investView(g1, { cat: "stratejik", ready: false, sort: "default" }).rows.find((r) => r.id.startsWith("takeover:")).block, /kademe/i);
});

test("ticaret: teklif satırı ve risk önizlemesi çekirdek contractRisk ile aynı", () => {
  const g = corpGame();
  g.corp.offers = [offer(), offer({ id: "o2", kind: "ihale", client: 8, price: 30_000 }), offer({ id: "o3", kind: "toplu", qty: 600, periods: 8 })];
  const rows = offerRows(g);
  assert.equal(rows.length, 3);
  for (const r of rows) {
    const raw = contractRisk(g, g.corp.offers.find((o) => o.id === r.id));
    assert.equal(r.risk.verdict, raw.verdict);
    assert.equal(r.risk.raw.workingCapital, raw.workingCapital);
    assert.equal(r.risk.lines.length, 6);
    assert.ok(r.risk.text.length > 20 && r.risk.title.length > 0);
    assert.equal(r.risk.tone, raw.verdict === "guvenli" ? "good" : raw.verdict === "riskli" ? "accent" : "bad");
  }
  assert.equal(rows[0].kindLabel, "Tedarik");
  assert.equal(rows[1].tender, true);
  assert.deepEqual(KINDS.map((k) => corpGroup.trade.kind[k]), ["Tedarik", "Toplu sipariş", "Özel sipariş", "İhale", "İhracat"]);
  // Aşırı yüklü kapasite "aşırı riskli" olur ve metin kabul etmemeyi söyler.
  g.corp.offers = [offer({ qty: 1_000_000 })];
  const big = offerRows(g)[0];
  assert.equal(big.risk.verdict, "asiri");
  assert.match(big.risk.text, /kabul etmeyin/);
  assert.ok(big.risk.raw.expectedPenalty > 0);
});

test("ticaret: karşı teklif fiyatı +%8, ikinci karşı teklif ve ihale basamakları", () => {
  const g = corpGame();
  const floor0 = tenderFloor(g, offer({ kind: "ihale", client: 8 }));
  g.corp.offers = [offer({ price: 20_000 }), offer({ id: "o2", kind: "ihale", client: 8, price: Math.max(30_000, floor0 * 2), countered: true }), offer({ id: "o3", countered: true })];
  const rows = offerRows(g);
  assert.equal(rows[0].counterPrice, 21_600);
  assert.equal(rows[0].counterBlock, "");
  assert.match(rows[2].counterBlock, /yalnız bir kez/);
  const lv = tenderLevels(g, "o2");
  assert.equal(lv.floor, tenderFloor(g, g.corp.offers[1]));
  assert.ok(lv.prices[0] === lv.floor && lv.prices.length > 5);
  for (let i = 1; i < lv.prices.length; i++) assert.ok(lv.prices[i] > lv.prices[i - 1]);
  assert.ok(lv.start >= 0 && lv.start < lv.prices.length);
  assert.equal(tenderBlock(g, "o2", lv.floor - 1) === "", false, "tabanın altı engellenir");
  assert.equal(tenderBlock(g, "o2", lv.prices[lv.start]), commandBlock(g, "tenderBid", { id: "o2", price: lv.prices[lv.start] }));
  assert.equal(tenderLevels(g, "yok"), null);
  // Rakip teklifi ve karşı teklif tavanı satırlara girmez.
  const json = JSON.stringify([rows, lv]);
  assert.equal(json.includes("ceiling"), false);
  assert.equal(json.includes("rivalBid"), false);
});

test("ticaret: karşı teklif/ihale sonucu sonraki kayıttan okunur; aktif sözleşme ilerlemesi", () => {
  const g = corpGame();
  g.corp.offers = [offer()];
  const pend = { id: "o1", kind: "counter", contracts: 0 };
  assert.equal(offerOutcome(g, pend), "pending");
  g.corp.offers = [];
  assert.equal(offerOutcome(g, pend), "refused");
  g.corp.contracts = [{ id: "c1", kind: "tedarik", client: 0, branch: "furniture", qty: 50, periods: 10, price: 100, penalty: 1000, market: "", start: 1, left: 4, delivered: 100, short: 5 }];
  assert.equal(offerOutcome(g, pend), "accepted");
  const [c] = contractRows(g);
  assert.equal(c.progress, 0.6);
  assert.equal(c.short, 5);
  assert.equal(c.quota, 50);
});

test("ihracat pazarları ve sertifikalar: girişte pazar başına tesis satırı, kur etkisi", () => {
  const g = corpGame(5);
  const rows = marketRows(g, T0);
  assert.equal(rows.length, marketIds.length);
  assert.ok(rows.every((r) => !r.entered && r.branches.length === 0));
  g.corp.markets = ["balkan"];
  g.corp.certs = ["iso9001"];
  const balkan = marketRows(g, T0).find((r) => r.id === "balkan");
  assert.equal(balkan.entered, true);
  assert.equal(balkan.branches.length, Object.keys(g.corp.fac).length);
  for (const b of balkan.branches) assert.equal(b.net, b.price - b.freight - b.tariff);
  assert.equal(balkan.priceP, MARKETS.balkan.priceP);
  assert.equal(certRows(g).length, certIds.length);
  assert.equal(certRows(g).find((c) => c.id === "iso9001").owned, true);
  const fx = fxEffect(g, T0);
  assert.ok(fx.text.length > 0 && fx.note.length > 0);
});

test("rakipler: 16 kart, sektör payı çubuğu ve pay fiyatı çekirdek kotasyonla aynı; rezervasyon sızmaz", () => {
  const g = corpGame(5);
  const rows = rivalRows(g, T0, "all");
  assert.equal(rows.length, 16);
  assert.equal(new Set(rows.map((r) => r.id)).size, rivalIds.length);
  assert.equal(rivalRows(g, T0, "furniture").length, 2);
  for (const r of rows) {
    const rv = g.corp.rivals.find((x) => x.id === r.id);
    const q = quoteStake(rv);
    assert.equal(r.pps, q.pps);
    assert.equal(r.ask, q.ask);
    assert.equal(r.bid, q.bid);
    assert.ok(["up", "down", "flat"].includes(r.trend));
    assert.equal(r.name, RIVALS[r.id].name);
    assert.equal(r.counter, null);
    assert.ok(!("reservation" in r) && !("reserve" in r));
  }
  const share = sectorShare(g, "furniture");
  assert.ok(Array.isArray(share.segments));
  assert.ok(share.label.includes("Mobilya"));
  g.corp.mkt.furniture = { d: 1000, p: 200, h: 300 };
  g.corp.rivals.find((r) => r.id === "mese").sold = 400;
  const s2 = sectorShare(g, "furniture");
  assert.deepEqual(s2.segments.map((s) => s.id), ["own", "subs", "mese", "gap"]);
  assert.equal(s2.segments.find((s) => s.id === "subs").value, 100);
  assert.equal(s2.segments.find((s) => s.id === "gap").value, 300);
  assert.equal(s2.mine, 3000);
});

test("rakipler: pay alım/satım teklifi çekirdek engelle aynı; devralma fiyat basamakları ve deneme sayacı", () => {
  const g = corpGame(5);
  const mese = g.corp.rivals.find((r) => r.id === "mese");
  const buy = stakeQuoteFor(g, "mese", STAKE_QTY[0], "buy", T0);
  const q = quoteStake(mese);
  assert.equal(buy.price, q.ask);
  assert.equal(buy.total, q.ask * STAKE_QTY[0]);
  assert.equal(buy.block, commandBlock(g, "stakeBuy", { rival: "mese", qty: STAKE_QTY[0], quote: q.ask }));
  const sell = stakeQuoteFor(g, "mese", STAKE_QTY[0], "sell", T0);
  assert.notEqual(sell.block, "", "payı olmayan satamaz");
  mese.own = 50_000;
  assert.equal(stakeQuoteFor(g, "mese", STAKE_QTY[1], "sell", T0).qty, 50_000);
  const lv = takeoverLevels(g, "mese", T0);
  assert.equal(lv.prices.length, lv.pcts.length);
  assert.equal(lv.pcts[lv.start], 130);
  for (let i = 1; i < lv.prices.length; i++) assert.ok(lv.prices[i] >= lv.prices[i - 1]);
  // Seçenekler hisse fiyatına göredir; rezervasyon fiyatı seçeneklere özel olarak eklenmez.
  assert.equal(lv.prices[0], Math.ceil(q.pps));
  const info = takeoverInfo(g, T0, "mese", lv.prices[lv.start]);
  assert.equal(info.triesLeft, 3);
  assert.equal(info.counter, null);
  assert.equal(info.total, (SHARES - mese.own) * lv.prices[lv.start]);
  mese.tries = 2;
  mese.triesPd = g.corp.pd;
  assert.equal(takeoverInfo(g, T0, "mese", 1).triesLeft, 1);
  // Karşı fiyat yaşıyorsa gösterilir (kalan dönemle); süresi dolunca kalkar.
  mese.ask = 1234;
  mese.askUntil = g.corp.pd + 4;
  const withAsk = takeoverInfo(g, T0, "mese", 1);
  assert.equal(withAsk.counter.price, 1234);
  assert.ok(withAsk.counter.left >= 0 && withAsk.counter.left <= 4);
  assert.equal(rivalRows(g, T0, "furniture").find((r) => r.id === "mese").counter.price, 1234);
  mese.askUntil = 0;
  assert.equal(takeoverInfo(g, T0, "mese", 1).counter, null);
  // Sonuç: devralındı / karşı fiyat / ret.
  const pend = { rival: "mese", tries: 0 };
  mese.tries = 1;
  assert.equal(takeoverOutcome(g, T0, pend), "refused");
  mese.ask = reservation(mese);
  mese.askUntil = g.corp.pd + 6;
  assert.equal(takeoverOutcome(g, T0, pend), "counter");
  mese.status = "bagli";
  assert.equal(takeoverOutcome(g, T0, pend), "won");
});

test("holding: seviye, bağlı şirket işlemleri ve onay metinleri çekirdek engelle aynı", () => {
  const g = corpGame(6);
  let h = holdingView(g);
  assert.equal(h.hq, 0);
  assert.equal(h.nextHq, 1);
  assert.equal(h.block, commandBlock(g, "holdingFound"));
  assert.equal(subRows(g, T0).length, 0);
  const r = g.corp.rivals.find((x) => x.id === "pamukova");
  r.status = "bagli";
  r.paid = 10_000_000_00;
  r.cash = 900_000_000_00;
  const rows = subRows(g, T0);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].sweepMax, sweepMax(r));
  g.corp.hq = 1;
  h = holdingView(g);
  assert.equal(h.hq, 1);
  assert.ok(h.synergyBps > 0);
  assert.equal(h.subs, 1);
  assert.equal(SUB_ACTIONS.length, 6);
  for (const a of SUB_ACTIONS) {
    const info = subInfo(g, T0, "pamukova", a, { amount: 1_000_000, policy: "kucult", payout: 3000 });
    assert.ok(info.text.includes("Pamukova"), a);
    assert.ok(info.title && info.confirm);
    assert.equal(info.block, commandBlock(g, info.cmd, info.arg), a);
  }
  assert.equal(subInfo(g, T0, "pamukova", "sell").danger, true);
  assert.equal(subInfo(g, T0, "pamukova", "policy").danger, false);
  assert.equal(subInfo(g, T0, "yok", "sell"), null);
  assert.match(subInfo(g, T0, "pamukova", "policy", { policy: "kucult", payout: 3000 }).text, /Küçült/);
  const am = subAmounts(g, "pamukova", "sweep");
  assert.ok(am.length > 0 && am.every((v) => v <= sweepMax(r)));
  assert.ok(subAmounts(g, "pamukova", "inject").every((v) => v <= g.cash + g.bank));
  const cons = consolidatedView(g);
  assert.equal(cons.subs.length, 1);
  assert.equal(cons.total.debt, cons.parent.debt + cons.subs[0].debt);
});

test("mega projeler: 11 kart, 5 aşama bedeli toplamı ve kilit çekirdek kuralla aynı", () => {
  const g = corpGame(4);
  const rows = megaRows(g, T0);
  assert.equal(rows.length, 11);
  assert.deepEqual(rows.map((r) => r.id), megaIds);
  for (const r of rows) {
    assert.equal(r.phases.length, 5);
    assert.equal(r.phases.length, MEGA_PHASES.length);
    const sum = r.phases.reduce((s, p) => s + p.cost, 0);
    assert.ok(Math.abs(sum - MEGAS[r.id].cost) <= 5, r.id + " aşama bedelleri toplamı projeye yakın");
    assert.equal(r.next.cost, r.phases[0].cost);
    assert.equal(r.tierLocked, g.corp.tier < MEGAS[r.id].tier);
    assert.equal(r.phases[0].state, "next");
  }
  const mf = rows.find((r) => r.id === "megafabrika");
  assert.equal(mf.needsBranch, true);
  assert.equal(megaBlockFor(g, "megafabrika", ""), megaBlock(g, "megafabrika", ""));
  assert.match(megaBlockFor(g, "megafabrika", ""), /kol/);
  assert.equal(megaBlockFor(g, "megafabrika", "furniture"), "");
  assert.match(megaBlockFor(g, "kureselag", ""), /kademe/);
  // Süren aşama ve tamamlanan aşamalar.
  g.corp.mega.lojistikmerkezi = { ph: 2, book: 1, branch: "" };
  g.corp.builds = [{ id: "m1", kind: "mega", key: "lojistikmerkezi", done: g.corp.pd + 7, cost: 1 }];
  const lj = megaRows(g, T0).find((r) => r.id === "lojistikmerkezi");
  assert.deepEqual(lj.phases.map((p) => p.state), ["done", "done", "building", "future", "future"]);
  assert.ok(lj.building && lj.building.left >= 1);
  assert.equal(allBuilds(g, T0).length, 1);
});

test("raporlar: nakit akışı grafiği, maliyet analizi ve kriz görünümü", () => {
  const g = corpGame(5);
  assert.equal(cashFlowChart(g).ok, false);
  g.corp.flow = Array.from({ length: 24 }, (_, i) => ({ pd: i + 1, op: 1000 * (i + 1), capex: i % 3 === 0 ? 5000 : 0, disp: 0 }));
  const c = cashFlowChart(g);
  assert.equal(c.ok, true);
  assert.equal(c.net.length, 24);
  assert.equal(c.total.net, c.net.reduce((s, v) => s + v, 0));
  assert.match(c.label, /24 dönem/);
  const fresh = initial(T0);
  fresh.corp.on = true;
  ensureFacilities(fresh);
  const b = reports.balance(fresh);
  assert.equal(b.totalAssets, b.total, "bilanço dengede");
  assert.ok(reports.income(g).sections.length > 0);
  assert.ok(reports.valuation(g).total >= 0);
  assert.ok(reports.roi(g).length > 0);
  assert.ok(reports.workingCapital(g).current.length > 0);
  const cost = costRows(g);
  assert.equal(cost.length, reports.segments(g).length);
  for (const r of cost) assert.equal(r.unit, r.material + r.labor + r.energy);
  const v = crisisView(g);
  assert.equal(v.s.level, 0);
  assert.equal(v.tone, "good");
});

test("kriz: göstergeler, kurtarma teklifi çekirdekle aynı, satılabilir varlık ve zarar eden tesis bağlantıları", () => {
  const g = corpGame(5);
  g.cash = 0;
  g.bank = 0;
  g.corp.parcels = [{ id: "p1", region: "osb", own: "buy", paid: 50_000_000_00, since: 1, use: "", lv: 0, branch: "", bbook: 0, missed: 0 }, { id: "p2", region: "osb", own: "lease", paid: 0, since: 1, use: "", lv: 0, branch: "", bbook: 0, missed: 0 }];
  g.corp.fac.furniture.hist = [-1000, -2000];
  const v = crisisView(g);
  assert.equal(v.s.level, 2);
  assert.equal(v.tone, "bad");
  assert.ok(v.s.fixedPerPeriod > 0);
  assert.ok(v.amounts.length > 0 && v.amounts.every((a) => a <= v.s.rescue.max));
  const a = v.amounts[0];
  const offer1 = rescueOffer(g, a);
  const q = rescueQuote(g, a);
  assert.equal(offer1.interest, q.interest);
  assert.equal(offer1.total, q.total);
  assert.equal(v.sellable[0].route, "/arazi");
  assert.ok(v.sellable.every((s) => s.route.startsWith("/")));
  assert.ok(v.s.losing.some((x) => x.branch === "furniture"));
  for (let i = 1; i < v.sellable.length; i++) assert.ok(v.sellable[i - 1].proceeds >= v.sellable[i].proceeds);
});

test("gelişim: 6 Ar-Ge alanı × 10 seviye, prestij ve yapım satırları", () => {
  const g = corpGame(7);
  const r = researchRows(g, T0);
  assert.equal(r.length, researchIds.length);
  assert.ok(r.every((x) => x.max === 10 && x.lv === 0 && x.cost > 0 && x.time >= 1));
  g.corp.res.malzeme = 10;
  assert.equal(researchRows(g, T0).find((x) => x.id === "malzeme").block, corpGroup.growth.maxed);
  const p = prestigeRows(g, T0);
  assert.equal(p.length, prestigeIds.length);
  g.corp.prestige = ["kurumsalkimlik"];
  const p2 = prestigeRows(g, T0);
  assert.equal(p2.find((x) => x.id === "kurumsalkimlik").owned, true);
  assert.equal(p2.find((x) => x.id === "kurumsalkimlik").block, corpGroup.growth.owned);
});

test("kurumsal yapı kapalıyken görünüm modeli boş durumla çalışır (çökmez)", () => {
  const g = initial(T0);
  assert.equal(header(g).on, false);
  assert.equal(offerRows(g).length, 0);
  assert.equal(contractRows(g).length, 0);
  assert.equal(subRows(g, T0).length, 0);
  assert.equal(investView(g, { cat: "all", ready: false, sort: "default" }).rows.length > 0, true);
  assert.equal(megaRows(g, T0).length, 11);
  assert.equal(crisisView(g).s.level, 0);
  assert.equal(cashFlowChart(g).ok, false);
});

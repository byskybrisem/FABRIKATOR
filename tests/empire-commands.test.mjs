// Kurumsal komutlar ve finans raporları: her komut `advance` üzerinden (validate otomatik) çalışır.
// Büyük sermaye ve üst kademeler test için doğrudan alanlarla kurulur (grants ve corp.tier ratchet).
import test from "node:test";
import assert from "node:assert/strict";
import { sweepMax } from "../src/empire/commands.ts";
import {
  CAPITAL,
  MAX_LOANS,
  advance,
  assets,
  debt,
  due,
  equity,
  initial,
  profit,
  validate,
} from "../src/workshop.ts";
import { PERIOD_MS, SHARES, RIVALS, HQ_COST, MEGAS, FAC, VEHICLES } from "../src/empire/data.ts";
import {
  CORP_COMMANDS,
  MAX_OPEN_LOANS,
  balanceSheet,
  cashFlow,
  commandBlock,
  companyValue,
  consolidated,
  corpAssets,
  corpProfit,
  crisisStatus,
  expCost,
  incomeStatement,
  investmentOptions,
  parcelProceeds,
  parcelValue,
  macro,
  corpSeed,
  quoteStake,
  reservation,
  rescueMax,
  rivalBid,
  rivalOf,
  rivalValue,
  roi,
  segments,
  tenderFloor,
  tierMetrics,
  valuation,
  validateCorp,
  workingCapital,
  capOf,
  mulDiv,
} from "../src/empire/index.ts";

const T0 = 1_700_000_000_000;
const NOT_ON = "Önce kurumsal yapıya geçin.";

/** Sermaye ekler (kasa + dış kaynak; değişmez korunur). */
function bump(g, kurus) {
  g.cash += kurus;
  g.grants += kurus;
  return g;
}
/** Kademe 2 şartlarını sağlayan oyun: gerçek satın alma kuruşu + satış, çalışan, kâr (alanlar değişmezle uyumlu). */
function eligible() {
  let g = initial(T0);
  g = advance(g, "grant", T0, { id: "iap:cash_10000k" });
  bump(g, 200_000_000_000);
  g.sold = 5_000;
  g.staff = 6;
  g.income += 1_000_000_000;
  g.cash += 1_000_000_000;
  validate(g);
  return g;
}
const run = (g, cmd, arg = {}, now = g.last) => advance(g, cmd, now, arg);
const fails = (g, cmd, arg, re) => assert.throws(() => run(g, cmd, arg), re ?? /./);
/** Bir dönem ilerletir (her seferinde corpTick). */
function age(g, n) {
  for (let i = 0; i < n; i++) g = advance(g, "corpTick", g.last + PERIOD_MS);
  return g;
}
/** Kurumsal yapıdaki oyun: üst kademe ve itibar (ratchet) doğrudan kurulur. */
function corp(tier = 7, extra = 5_000_000_000_000) {
  let g = run(eligible(), "corpFound");
  bump(g, extra);
  g.corp.tier = tier;
  g.corp.rep = 1000;
  validate(g);
  return g;
}
const eq = (g) => assets(g) - debt(g);
const mkOffer = (g, o = {}) => {
  g.corp.offers.push({
    id: "t" + g.corp.offers.length + (o.id ?? ""), kind: "tedarik", client: 0, branch: "furniture", qty: 5, periods: 30, price: 240_000,
    penalty: 1500, minRep: 200, cert: "", market: "", expires: g.corp.pd + 100, ceiling: 270_000, countered: false, ...o,
  });
  return g.corp.offers.at(-1).id;
};
const withHat = (g) => {
  g = run(g, "expBuild", { branch: "furniture", exp: "hat" });
  return age(g, 3);
};

// ── Geçiş ───────────────────────────────────────────────────────────────────────

test("sabit: MAX_OPEN_LOANS workshop ile aynı; her komutun engel işlevi çağrılabilir", () => {
  assert.equal(MAX_OPEN_LOANS, MAX_LOANS);
  const g = corp();
  for (const cmd of CORP_COMMANDS) assert.equal(typeof commandBlock(g, cmd, {}), "string", cmd);
});

test("corpFound: şart yoksa red, varsa kurumsal yapı açılır; ikinci kez red", () => {
  const raw = initial(T0);
  fails(raw, "corpFound", {}, /Fabrikatör kademesi şartları eksik/);
  let g = eligible();
  assert.equal(commandBlock(g, "corpFound"), "");
  g = run(g, "corpFound", {}, T0 + 3 * PERIOD_MS);
  const c = g.corp;
  assert.equal(c.on, true);
  assert.equal(c.tier, 2);
  assert.equal(c.pd, 4);
  assert.equal(c.rep, Math.min(1000, 300 + 2 * g.rep));
  assert.ok(c.fac.furniture);
  assert.equal(c.offPd, Math.max(0, c.pd - 6));
  fails(g, "corpFound", {}, /Zaten kurumsal/);
  assert.equal(eq(g), equity(g));
});

test("kurumsal yapı yokken komutlar reddedilir (corpFound ve loanRestructure hariç)", () => {
  const g = eligible();
  for (const cmd of CORP_COMMANDS) {
    if (cmd === "corpFound" || cmd === "loanRestructure") continue;
    fails(g, cmd, { qty: 1 }, new RegExp(NOT_ON), cmd);
  }
  fails(g, "loanRestructure", {}, /Yapılandırılacak kredi yok/);
});

// ── Tesis ───────────────────────────────────────────────────────────────────────

test("expBuild: yatırım kâr değiştirmez, özkaynak = varlık − borç; bitince seviye artar; yetersiz nakit ve alan reddi", () => {
  let g = corp();
  const e0 = equity(g);
  const p0 = profit(g);
  const cost = expCost("furniture", "hat", 0);
  const cash0 = g.cash;
  g = run(g, "expBuild", { branch: "furniture", exp: "hat" });
  assert.equal(g.cash, cash0 - cost);
  assert.equal(g.corp.fac.furniture.book, cost);
  assert.equal(g.corp.builds.length, 1);
  assert.equal(profit(g), p0);
  assert.equal(equity(g), e0);
  assert.equal(eq(g), equity(g));
  fails(g, "expBuild", { branch: "furniture", exp: "hat" }, /zaten yapılıyor/);
  g = age(g, 3);
  assert.equal(g.corp.fac.furniture.lv.hat, 1);
  assert.ok(capOf(g, "furniture") > 0);
  // başka kolun fabrikası yok
  fails(g, "expBuild", { branch: "metal", exp: "hat" }, /fabrikası sizde değil/);
  const poor = corp();
  const lost = poor.cash + poor.bank - 1_000;
  poor.cash = 1_000;
  poor.bank = 0;
  poor.grants -= lost + 0;
  fails(poor, "expBuild", { branch: "furniture", exp: "hat" }, /Nakit yetersiz/);
});

test("expBuild: kademe şartı (kademe 2'de robot yok) ve alan sınırı", () => {
  let g = corp(2);
  fails(g, "expBuild", { branch: "furniture", exp: "robot" }, /3\. kademe/);
  // alan: temel 4 slot; hat (1) + kalite (1) + depo (1) + lojistik (1) dolunca bir sonraki reddedilir
  g.corp.tier = 7;
  g.corp.fac.furniture.lv.hat = 2;
  g.corp.fac.furniture.lv.kalite = 1;
  g.corp.fac.furniture.lv.depo = 1;
  validate(g);
  fails(g, "expBuild", { branch: "furniture", exp: "lojistik" }, /alan yok/);
  assert.notEqual(commandBlock(g, "expBuild", { branch: "furniture", exp: "lojistik" }), "");
});

test("expSell: sökümde bedelin %40'ı geri gelir, kalanı zarar; özkaynak yalnız zarar kadar düşer", () => {
  let g = withHat(corp());
  const cost = expCost("furniture", "hat", 0);
  const e0 = equity(g);
  const cash0 = g.cash;
  g = run(g, "expSell", { branch: "furniture", exp: "hat" });
  assert.equal(g.cash, cash0 + Math.floor((cost * 40) / 100));
  assert.equal(g.corp.pl.loss, cost - Math.floor((cost * 40) / 100));
  assert.equal(equity(g), e0 - g.corp.pl.loss);
  assert.equal(g.corp.fac.furniture.lv.hat, 0);
  assert.equal(g.corp.fac.furniture.book, 0);
  assert.equal(eq(g), equity(g));
  fails(g, "expSell", { branch: "furniture", exp: "hat" }, /Sökülecek/);
});

test("facMode, facStaff, facClose, facOpen: başarı ve ret", () => {
  let g = withHat(corp());
  fails(g, "facMode", { branch: "furniture", mode: "premium" }, /kalite kontrol/);
  fails(g, "facMode", { branch: "furniture", mode: "standart" }, /zaten/);
  fails(g, "facMode", { branch: "furniture", mode: "yok" }, /Geçersiz/);
  g = run(g, "facMode", { branch: "furniture", mode: "ekonomik" });
  assert.equal(g.corp.fac.furniture.mode, "ekonomik");
  g.corp.fac.furniture.lv.kalite = 1;
  g = run(g, "facMode", { branch: "furniture", mode: "premium" });
  assert.equal(g.corp.fac.furniture.mode, "premium");
  fails(g, "facStaff", { branch: "furniture", qty: 70 }, /Kadro düzeyi/);
  fails(g, "facStaff", { branch: "furniture", qty: 100 }, /zaten/);
  const cap100 = capOf(g, "furniture");
  g = run(g, "facStaff", { branch: "furniture", qty: 60 });
  assert.equal(g.corp.fac.furniture.staff, 60);
  assert.ok(capOf(g, "furniture") < cap100);
  fails(g, "facOpen", { branch: "furniture" }, /zaten açık/);
  g = run(g, "facClose", { branch: "furniture" });
  assert.equal(capOf(g, "furniture"), 0);
  fails(g, "facClose", { branch: "furniture" }, /zaten kapalı/);
  g = run(g, "facOpen", { branch: "furniture" });
  assert.equal(g.corp.fac.furniture.closed, false);
  fails(g, "facClose", { branch: "metal" }, /tesisi yok/);
});

// ── Arazi ───────────────────────────────────────────────────────────────────────

test("parcelBuy, parcelLease, parcelBuild, parcelSell: akış, defter ve ret", () => {
  let g = corp();
  const p0 = profit(g);
  g = run(g, "parcelBuy", { region: "osb" });
  const p = g.corp.parcels[0];
  assert.equal(p.paid, 600_000_000);
  assert.equal(profit(g), p0);
  g = run(g, "parcelLease", { region: "koridor" });
  assert.equal(g.corp.parcels[1].own, "lease");
  fails(g, "parcelBuy", { region: "yok" }, /./);
  fails(g, "parcelBuild", { parcel: p.id, use: "fabrika" }, /kol seçin/);
  fails(g, "parcelBuild", { parcel: p.id, use: "fabrika", branch: "metal" }, /fabrikası sizde değil/);
  fails(g, "parcelBuild", { parcel: g.corp.parcels[1].id, use: "gunes" }, /kiralık/);
  g = run(g, "parcelBuild", { parcel: p.id, use: "fabrika", branch: "furniture" });
  assert.equal(g.corp.parcels[0].use, "fabrika");
  assert.equal(g.corp.parcels[0].bbook, 800_000_000);
  fails(g, "parcelBuild", { parcel: p.id, use: "fabrika", branch: "furniture" }, /sürüyor/);
  fails(g, "parcelSell", { parcel: p.id }, /Yapımı süren/);
  g = age(g, 8);
  assert.equal(g.corp.parcels[0].lv, 1);
  fails(g, "parcelBuild", { parcel: p.id, use: "depo" }, /kullanımı değiştirilemez/);
  // yapı alanı: fabrika +4 alan; kullanımda değilken satış serbest
  const e0 = equity(g);
  const pr = parcelProceeds(g.corp.parcels[0], g.corp.pd, macro(corpSeed(g), g.corp.pd));
  const book = g.corp.parcels[0].paid + g.corp.parcels[0].bbook;
  const gain0 = g.corp.pl.gain;
  const loss0 = g.corp.pl.loss;
  g = run(g, "parcelSell", { parcel: p.id });
  assert.equal(g.corp.parcels.length, 1);
  assert.equal(g.corp.pl.gain - gain0 - (g.corp.pl.loss - loss0), pr - book);
  assert.equal(equity(g), e0 + pr - book);
});

test("parsel değer artışı: zamanla piyasa değeri artar ve satış kazanç yazar", () => {
  let g = corp(7, 100_000_000_000_000);
  g = run(g, "parcelBuy", { region: "serbest" });
  const id = g.corp.parcels[0].id;
  const m0 = { ...macro(corpSeed(g), 1), cycle: 0 };
  const v0 = parcelValue(g.corp.parcels[0], g.corp.pd, m0);
  assert.equal(v0, g.corp.parcels[0].paid);
  let k = 0;
  // satış getirisi defter değerini aşana kadar ilerle (en çok 700 dönem)
  while (k < 700) {
    g = age(g, 10);
    k += 10;
    const m = macro(corpSeed(g), g.corp.pd);
    if (parcelProceeds(g.corp.parcels[0], g.corp.pd, m) > g.corp.parcels[0].paid) break;
  }
  assert.ok(parcelValue(g.corp.parcels[0], g.corp.pd, m0) > v0, "değer artışı");
  const e0 = equity(g);
  const gain0 = g.corp.pl.gain;
  g = run(g, "parcelSell", { parcel: id });
  assert.ok(g.corp.pl.gain > gain0, "satış kazancı");
  assert.ok(equity(g) > e0);
  assert.equal(eq(g), equity(g));
});

// ── Filo ve enerji ──────────────────────────────────────────────────────────────

test("fleetBuy/fleetSell: yanaşma sınırı, satış zararı %50", () => {
  let g = corp();
  fails(g, "fleetBuy", { vehicle: "kamyonet", qty: 11 }, /yanaşma/);
  fails(g, "fleetBuy", { vehicle: "kamyonet", qty: 0 }, /Adet/);
  g.corp.tier = 2;
  fails(g, "fleetBuy", { vehicle: "tir", qty: 1 }, /3\. kademe/);
  g.corp.tier = 7;
  g = run(g, "fleetBuy", { vehicle: "kamyonet", qty: 4 });
  assert.equal(g.corp.fleet.kamyonet, 4);
  assert.equal(g.corp.fbook, 4 * VEHICLES.kamyonet.price);
  fails(g, "fleetSell", { vehicle: "kamyonet", qty: 5 }, /yok/);
  const e0 = equity(g);
  g = run(g, "fleetSell", { vehicle: "kamyonet", qty: 4 });
  const loss = 4 * VEHICLES.kamyonet.price - 2 * VEHICLES.kamyonet.price;
  assert.equal(g.corp.pl.loss, loss);
  assert.equal(equity(g), e0 - loss);
  assert.equal(g.corp.fbook, 0);
});

test("energyBuild/energySell: yapım süresi, satış %60, ret", () => {
  let g = corp();
  g = run(g, "energyBuild", { energy: "verim" });
  assert.equal(g.corp.energy.verim, 0);
  assert.equal(g.corp.ebook, 1_500_000_000);
  fails(g, "energySell", { energy: "verim" }, /Satılacak/);
  g = age(g, 2);
  assert.equal(g.corp.energy.verim, 1);
  g.corp.tier = 3;
  fails(g, "energyBuild", { energy: "santral" }, /4\. kademe/);
  g.corp.tier = 7;
  const e0 = equity(g);
  g = run(g, "energySell", { energy: "verim" });
  assert.equal(g.corp.energy.verim, 0);
  assert.equal(g.corp.pl.loss, 1_500_000_000 - 900_000_000);
  assert.equal(equity(g), e0 - g.corp.pl.loss);
});

// ── Sözleşmeler ─────────────────────────────────────────────────────────────────

test("offerAccept: sözleşme açılır, teklif silinir; itibar, sertifika, süre, sınır reddi", () => {
  let g = withHat(corp(2));
  const id = mkOffer(g);
  g = run(g, "offerAccept", { id });
  assert.equal(g.corp.contracts.length, 1);
  assert.equal(g.corp.offers.some((o) => o.id === id), false);
  assert.equal(g.corp.contracts[0].price, 240_000);
  const hi = mkOffer(g, { id: "h", minRep: 900 });
  g.corp.rep = 400;
  fails(g, "offerAccept", { id: hi }, /itibar/);
  g.corp.rep = 1000;
  const cert = mkOffer(g, { id: "c", cert: "iso9001" });
  fails(g, "offerAccept", { id: cert }, /sertifika/);
  const old = mkOffer(g, { id: "o", expires: g.corp.pd - 1 });
  fails(g, "offerAccept", { id: old }, /süresi doldu/);
  const a2 = run(g, "offerAccept", { id: mkOffer(g, { id: "x" }) });
  assert.equal(a2.corp.contracts.length, 2);
  fails(a2, "offerAccept", { id: mkOffer(a2, { id: "z" }) }, /sınırına/);
  fails(g, "offerAccept", { id: "yok" }, /artık geçerli değil/);
  // sözleşmeli dönem işleme tutarlı
  const after = age(a2, 10);
  assert.ok(after.corp.contracts.every((x) => x.delivered >= 0));
  validateCorp(after);
});

test("offerCounter: tavan içinde yeni fiyatla açılır, tavan aşılırsa müşteri çekilir; ikinci karşı teklif yok", () => {
  let g = withHat(corp());
  const ok = mkOffer(g, { id: "ok", price: 200_000, ceiling: 230_000 });
  g = run(g, "offerCounter", { id: ok });
  assert.equal(g.corp.contracts.length, 1);
  assert.equal(g.corp.contracts[0].price, mulDiv(200_000, 108, 100));
  const bad = mkOffer(g, { id: "bad", price: 200_000, ceiling: 205_000 });
  g = run(g, "offerCounter", { id: bad });
  assert.equal(g.corp.contracts.length, 1, "sözleşme açılmadı");
  assert.equal(g.corp.offers.some((o) => o.id === bad), false, "müşteri çekildi");
  const done = mkOffer(g, { id: "dn", countered: true });
  fails(g, "offerCounter", { id: done }, /yalnız bir kez/);
});

test("offerDecline: teklifi siler", () => {
  let g = withHat(corp());
  const id = mkOffer(g);
  g = run(g, "offerDecline", { id });
  assert.equal(g.corp.offers.some((o) => o.id === id), false);
  fails(g, "offerDecline", { id }, /artık geçerli değil/);
});

test("tenderBid: rakipten düşük teklif kazanır, yüksek teklif kaybeder, tabanın altı reddedilir", () => {
  let g = withHat(corp());
  g.corp.certs.push("iso9001", "iso14001");
  const tender = (extra = {}) => mkOffer(g, { id: "i" + g.corp.offers.length, kind: "ihale", client: 8, cert: "iso9001", price: 300_000, ceiling: 330_000, ...extra });
  const id = tender();
  const o = g.corp.offers.find((x) => x.id === id);
  const rival = rivalBid(g, o);
  const floor = tenderFloor(g, o);
  assert.ok(rival > 0 && floor > 0);
  fails(g, "tenderBid", { id, price: Math.max(1, floor - 1) }, /%70/);
  const won = run(g, "tenderBid", { id, price: Math.max(floor, Math.min(rival, 1_000_000)) });
  assert.equal(won.corp.contracts.length, 1);
  assert.equal(won.corp.contracts[0].price, Math.max(floor, Math.min(rival, 1_000_000)));
  const lost = run(g, "tenderBid", { id, price: rival + 1 });
  assert.equal(lost.corp.contracts.length, 0);
  assert.equal(lost.corp.offers.some((x) => x.id === id), false);
  const normal = mkOffer(g, { id: "norm" });
  fails(g, "tenderBid", { id: normal, price: 100 }, /yalnız ihalelerde/);
  g.corp.tier = 2;
  const t2 = tender({ id: "late" });
  fails(g, "tenderBid", { id: t2, price: rival }, /Sanayici kademesi/);
});

// ── Pazar, sertifika, Ar-Ge, prestij ────────────────────────────────────────────

test("certBuy ve marketEnter: gider, itibar, sertifika şartı", () => {
  let g = corp();
  g.corp.rep = 500;
  fails(g, "marketEnter", { market: "balkan" }, /ISO 9001/);
  const p0 = profit(g);
  g = run(g, "certBuy", { cert: "iso9001" });
  assert.equal(g.corp.certs[0], "iso9001");
  assert.equal(g.corp.rep, 540);
  assert.equal(g.corp.pl.cert, 500_000_000);
  assert.equal(profit(g), p0 - 500_000_000);
  fails(g, "certBuy", { cert: "iso9001" }, /zaten/);
  g = run(g, "marketEnter", { market: "balkan" });
  assert.deepEqual(g.corp.markets, ["balkan"]);
  assert.equal(g.corp.pl.cert, 500_000_000 + 12_000_000_000);
  assert.equal(g.corp.rep, 560);
  fails(g, "marketEnter", { market: "balkan" }, /zaten girdiniz/);
  g.corp.tier = 3;
  fails(g, "marketEnter", { market: "ortadogu" }, /4\. kademe/);
  fails(g, "certBuy", { cert: "ce" }, /4\. kademe/);
  assert.equal(eq(g), equity(g));
});

test("research: gider, süre, seviye artışı, tek yapım ve üst sınır", () => {
  let g = corp();
  const p0 = profit(g);
  g = run(g, "research", { research: "malzeme" });
  assert.equal(g.corp.pl.res, 400_000_000);
  assert.equal(profit(g), p0 - 400_000_000);
  fails(g, "research", { research: "malzeme" }, /zaten sürüyor/);
  assert.equal(g.corp.res.malzeme ?? 0, 0);
  g = age(g, 4);
  assert.equal(g.corp.res.malzeme, 1);
  const before = g.corp.pl.res;
  g = run(g, "research", { research: "malzeme" });
  assert.equal(g.corp.pl.res - before, Math.round(400_000_000 * 2.1));
  g.corp.res.enerji = 10;
  fails(g, "research", { research: "enerji" }, /en üst/);
  g.corp.tier = 2;
  fails(g, "research", { research: "urun" }, /3\. kademe/);
});

test("prestigeBuy: defter değeri, yapım sonrası kimlik ve itibar; tekrar reddi", () => {
  let g = corp();
  g.corp.rep = 400;
  const p0 = profit(g);
  g = run(g, "prestigeBuy", { prestige: "kurumsalkimlik" });
  assert.equal(g.corp.pbook, 2_000_000_000);
  assert.equal(profit(g), p0);
  fails(g, "prestigeBuy", { prestige: "kurumsalkimlik" }, /zaten yapıldı/);
  g = age(g, 12);
  assert.deepEqual(g.corp.prestige, ["kurumsalkimlik"]);
  assert.ok(g.corp.rep >= 410);
  fails(g, "prestigeBuy", { prestige: "kurumsalkimlik" }, /zaten yapıldı/);
  g.corp.tier = 4;
  fails(g, "prestigeBuy", { prestige: "imparatorluk" }, /7\. kademe/);
});

// ── Rakip payı, devralma, bağlı şirket ──────────────────────────────────────────

test("stakeBuy/stakeSell: alış-satış turu zarar eder (arbitraj yok); quote ve sınır kontrolü", () => {
  let g = corp();
  const r0 = rivalOf(g.corp, "harman");
  const m = macro(corpSeed(g), g.corp.pd);
  const q = quoteStake(r0, m);
  assert.ok(q.ask > q.bid);
  fails(g, "stakeBuy", { rival: "harman", qty: 1000, quote: q.ask + 1 }, /fiyatı değişti/);
  fails(g, "stakeBuy", { rival: "harman", qty: SHARES }, /%49/);
  fails(g, "stakeBuy", { rival: "harman", qty: 0 }, /Pay adedi/);
  const e0 = equity(g);
  g = run(g, "stakeBuy", { rival: "harman", qty: 100_000, quote: q.ask });
  const r = rivalOf(g.corp, "harman");
  assert.equal(r.own, 100_000);
  assert.equal(r.paid, q.ask * 100_000);
  assert.equal(equity(g), e0);
  const q2 = quoteStake(r, macro(corpSeed(g), g.corp.pd));
  fails(g, "stakeSell", { rival: "harman", qty: 100_001 }, /yok/);
  fails(g, "stakeSell", { rival: "harman", qty: 1, quote: q2.bid + 1 }, /fiyatı değişti/);
  g = run(g, "stakeSell", { rival: "harman", qty: 100_000, quote: q2.bid });
  assert.equal(rivalOf(g.corp, "harman").own, 0);
  assert.equal(rivalOf(g.corp, "harman").paid, 0);
  assert.ok(equity(g) < e0, "al-sat turu zarar");
  assert.equal(g.corp.pl.loss, q.ask * 100_000 - q2.bid * 100_000);
  g.corp.tier = 2;
  fails(g, "stakeBuy", { rival: "harman", qty: 10 }, /Sanayici kademesi/);
});

test("takeover: düşük teklif reddedilir ve deneme sayılır, karşı fiyat kabul edilir, 4. deneme reddedilir", () => {
  let g = corp();
  const price = () => reservation(rivalOf(g.corp, "harman"), macro(corpSeed(g), g.corp.pd));
  const res = price();
  const e0 = equity(g);
  g = run(g, "takeover", { rival: "harman", price: Math.floor(res * 0.5) });
  assert.equal(rivalOf(g.corp, "harman").status, "bagimsiz");
  assert.equal(rivalOf(g.corp, "harman").tries, 1);
  g = run(g, "takeover", { rival: "harman", price: Math.ceil(res * 0.9) });
  const r = rivalOf(g.corp, "harman");
  assert.equal(r.tries, 2);
  assert.equal(r.ask, res);
  assert.ok(r.askUntil > g.corp.pd);
  assert.equal(equity(g), e0);
  g = run(g, "takeover", { rival: "harman", price: res });
  const s = rivalOf(g.corp, "harman");
  assert.equal(s.status, "bagli");
  assert.equal(s.own, SHARES);
  // Defter toplamı devralma bedelidir; şirket kasası iade edilebilir sermaye olarak ayrılır.
  assert.equal(s.paid + s.inj, SHARES * res);
  assert.equal(s.inj, Math.min(s.cash, SHARES * res));
  assert.equal(s.payout, 5_000);
  assert.equal(equity(g), e0);
  assert.equal(eq(g), equity(g));
  fails(g, "takeover", { rival: "harman", price: res }, /zaten devralındı/);
  // deneme sınırı
  let h = corp();
  for (let i = 0; i < 3; i++) h = run(h, "takeover", { rival: "lale", price: 1 });
  fails(h, "takeover", { rival: "lale", price: 1 }, /en çok 3/);
  h.corp.tier = 3;
  fails(h, "takeover", { rival: "mese", price: 100 }, /Büyük sanayici/);
});

test("devralma → bağlı şirket: subSweep önce sermayeyi iade eder; inject+sweep döngüsü kârı artırmaz", () => {
  let g = corp();
  const res = reservation(rivalOf(g.corp, "harman"), macro(corpSeed(g), g.corp.pd));
  g = run(g, "takeover", { rival: "harman", price: res });
  fails(g, "subSweep", { rival: "harman", amount: 1 }, /genel merkez/);
  g = run(g, "holdingFound");
  assert.equal(g.corp.hq, 1);
  assert.equal(g.corp.hqbook, HQ_COST[1]);
  const p0 = profit(g);
  const e0 = equity(g);
  const inj0 = rivalOf(g.corp, "harman").inj;
  assert.ok(inj0 > 0, "devralınan kasa iade edilebilir sermaye");
  g = run(g, "subInject", { rival: "harman", amount: 50_000_000 });
  assert.equal(rivalOf(g.corp, "harman").inj, inj0 + 50_000_000);
  assert.equal(profit(g), p0);
  const div0 = g.corp.pl.div;
  g = run(g, "subSweep", { rival: "harman", amount: 50_000_000 });
  assert.equal(rivalOf(g.corp, "harman").inj, inj0, "önce sermaye iadesi");
  assert.equal(g.corp.pl.div, div0, "iade gelir değil");
  assert.equal(profit(g), p0);
  assert.equal(equity(g), e0);
  // Devralınan kasa dahil bütün sermaye iade edilmeden temettü yazılmaz; fazlası temettüdür.
  g = run(g, "subInject", { rival: "harman", amount: 30_000_000 });
  const inj1 = rivalOf(g.corp, "harman").inj;
  const r = rivalOf(g.corp, "harman");
  const room = sweepMax(r);
  assert.ok(room >= 30_000_000);
  g = run(g, "subSweep", { rival: "harman", amount: room });
  const after = rivalOf(g.corp, "harman");
  assert.equal(g.corp.pl.div - div0, Math.max(0, room - inj1));
  assert.equal(after.inj, Math.max(0, inj1 - room));
  // sınır: 24 dönemlik sabit gider kasada kalır
  fails(g, "subSweep", { rival: "harman", amount: rivalOf(g.corp, "harman").cash }, /aşıyor|fazla nakit yok/);
  assert.ok(r.cash >= 0);
  fails(g, "subInject", { rival: "harman", amount: 0 }, /Tutar/);
  fails(g, "subInject", { rival: "lale", amount: 100 }, /bağlı şirketiniz değil/);
});

test("subPolicy ve subRestructure: ayar, gider, kapasite düşüşü, 3 sınırı", () => {
  let g = corp();
  g = run(g, "takeover", { rival: "harman", price: reservation(rivalOf(g.corp, "harman"), macro(corpSeed(g), g.corp.pd)) });
  g = run(g, "subPolicy", { rival: "harman", policy: "buyu", payout: 2_000 });
  assert.equal(rivalOf(g.corp, "harman").policy, "buyu");
  assert.equal(rivalOf(g.corp, "harman").payout, 2_000);
  fails(g, "subPolicy", { rival: "harman", policy: "xx" }, /Geçersiz/);
  fails(g, "subPolicy", { rival: "harman", policy: "koru", payout: 20_000 }, /oranı/);
  for (let i = 1; i <= 3; i++) {
    const cap = rivalOf(g.corp, "harman").cap;
    const cost = mulDiv(rivalValue(rivalOf(g.corp, "harman"), macro(corpSeed(g), g.corp.pd)), 4, 100);
    const r0 = g.corp.pl.restr;
    g = run(g, "subRestructure", { rival: "harman" });
    assert.equal(rivalOf(g.corp, "harman").restr, i);
    assert.equal(g.corp.pl.restr - r0, cost);
    assert.ok(rivalOf(g.corp, "harman").cap < cap);
  }
  fails(g, "subRestructure", { rival: "harman" }, /3 kez/);
});

test("subSell: değerin %90'ı; fark zarar yazılır, şirket bağımsız döner", () => {
  let g = corp();
  g = run(g, "takeover", { rival: "harman", price: reservation(rivalOf(g.corp, "harman"), macro(corpSeed(g), g.corp.pd)) });
  g = run(g, "subInject", { rival: "harman", amount: 10_000_000 });
  const r = rivalOf(g.corp, "harman");
  const book = r.paid + r.inj;
  const proceeds = mulDiv(rivalValue(r, macro(corpSeed(g), g.corp.pd)), 90, 100);
  const cash0 = g.cash;
  const e0 = equity(g);
  g = run(g, "subSell", { rival: "harman" });
  const s = rivalOf(g.corp, "harman");
  assert.equal(g.cash - cash0, proceeds);
  assert.equal(s.status, "bagimsiz");
  assert.equal(s.own + s.paid + s.inj, 0);
  assert.equal(equity(g), e0 + proceeds - book);
  assert.ok(proceeds < book, "değerin %90'ı alış primine göre zarar");
  fails(g, "subSell", { rival: "harman" }, /bağlı şirketiniz değil/);
});

test("subMerge: kapasite tesise geçer, şirket pazardan çıkar; borç ve holding şartı", () => {
  let g = withHat(corp());
  g = run(g, "takeover", { rival: "lale", price: reservation(rivalOf(g.corp, "lale"), macro(corpSeed(g), g.corp.pd)) });
  fails(g, "subMerge", { rival: "lale" }, /genel merkez/);
  g = run(g, "holdingFound");
  fails(g, "subMerge", { rival: "lale" }, /Borcu olan/);
  g.corp.rivals.find((x) => x.id === "lale").debt = 0;
  validate(g);
  const r = rivalOf(g.corp, "lale");
  const cap0 = capOf(g, "furniture");
  const subCap = r.cap;
  const bookTotal = r.paid + r.inj;
  const e0 = equity(g);
  const cost = mulDiv(rivalValue(r, macro(corpSeed(g), g.corp.pd)), 5, 100);
  g = run(g, "subMerge", { rival: "lale" });
  const m = rivalOf(g.corp, "lale");
  assert.equal(m.status, "birlesti");
  assert.equal(m.cap, 0);
  assert.equal(g.corp.fac.furniture.acq, Math.floor(subCap * 0.8));
  assert.ok(capOf(g, "furniture") > cap0);
  assert.equal(g.corp.pl.restr, cost);
  assert.ok(g.corp.fac.furniture.book >= 0 && bookTotal > 0);
  assert.equal(eq(g), equity(g));
  assert.ok(equity(g) <= e0 + 1, "birleşme para yaratmaz");
  // pazardan çıkış: sonraki dönemlerde şirket satışı yok
  g = age(g, 3);
  assert.equal(rivalOf(g.corp, "lale").sold, 0);
  fails(g, "subMerge", { rival: "lale" }, /bağlı şirketiniz değil/);
  // tesis olmayan kolda birleşme
  let h = corp();
  h = run(h, "takeover", { rival: "harman", price: reservation(rivalOf(h.corp, "harman"), macro(corpSeed(h), h.corp.pd)) });
  h = run(h, "holdingFound");
  h.corp.rivals.find((x) => x.id === "harman").debt = 0;
  fails(h, "subMerge", { rival: "harman" }, /aynı kolda/);
});

test("holdingFound: seviye, kademe şartı ve en üst seviye", () => {
  let g = corp(4);
  fails(g, "holdingFound", {}, /5\. kademe/);
  g.corp.tier = 5;
  g = run(g, "holdingFound");
  assert.equal(g.corp.hq, 1);
  fails(g, "holdingFound", {}, /6\. kademe/);
  g.corp.tier = 7;
  g = run(g, "holdingFound");
  g = run(g, "holdingFound");
  assert.equal(g.corp.hq, 3);
  assert.equal(g.corp.hqbook, HQ_COST[1] + HQ_COST[2] + HQ_COST[3]);
  fails(g, "holdingFound", {}, /en üst/);
  assert.equal(eq(g), equity(g));
});

// ── Mega proje ──────────────────────────────────────────────────────────────────

test("megaStart: 5 aşama sırayla tamamlanır, bedeller toplamı proje bedeli", () => {
  let g = corp(7, 20_000_000_000_000);
  const id = "lojistikmerkezi";
  const rep0 = g.corp.rep;
  g.corp.rep = 400;
  const spec = MEGAS[id];
  const p0 = profit(g);
  for (let ph = 0; ph < 5; ph++) {
    assert.equal(commandBlock(g, "megaStart", { mega: id }), "");
    g = run(g, "megaStart", { mega: id });
    fails(g, "megaStart", { mega: id }, /sürüyor/);
    for (let k = 0; k < 120 && g.corp.builds.some((x) => x.kind === "mega"); k++) g = age(g, 1);
    assert.equal(g.corp.mega[id].ph, ph + 1);
  }
  assert.equal(g.corp.mega[id].book, spec.cost);
  assert.ok(p0 > 0);
  assert.equal(g.corp.rep, 400 + Math.floor(spec.prestige / 2));
  fails(g, "megaStart", { mega: id }, /tamamlandı/);
  assert.ok(rep0 > 0);
  assert.equal(eq(g), equity(g));
  assert.equal(tierMetrics(g).megas, 1);
});

test("megaStart: kol seçimi, kademe, eşzamanlı aşama sınırı", () => {
  let g = corp(7, 20_000_000_000_000);
  fails(g, "megaStart", { mega: "megafabrika" }, /kol seçin/);
  fails(g, "megaStart", { mega: "megafabrika", branch: "metal" }, /fabrikası sizde değil/);
  g = run(g, "megaStart", { mega: "megafabrika", branch: "furniture" });
  assert.equal(g.corp.mega.megafabrika.branch, "furniture");
  g = run(g, "megaStart", { mega: "arastirma" });
  fails(g, "megaStart", { mega: "lojistikmerkezi" }, /en çok 2/);
  g.corp.tier = 3;
  fails(g, "megaStart", { mega: "kampus" }, /5\. kademe|4\. kademe/);
});

// ── Kriz: borç yapılandırma ve kurtarma ─────────────────────────────────────────

test("loanRestructure: kurumsal yapı olmadan da çalışır; vade ×2, ek faiz, gecikme sıfırlanır, 24 dönemde bir", () => {
  let g = eligible();
  g = run(g, "borrow", { loan: "isletme", qty: 1_000_000 });
  g.loans[0].missed = 1;
  const l0 = { ...g.loans[0] };
  g = run(g, "loanRestructure");
  const l = g.loans[0];
  assert.equal(l.left, Math.min(60, l0.left * 2));
  assert.equal(l.interestLeft, l0.interestLeft + mulDiv(l0.balance, 8, 100));
  assert.equal(l.balance, l0.balance);
  assert.equal(l.missed, 0);
  fails(g, "loanRestructure", {}, /dönemde bir/);
  assert.equal(eq(g), equity(g));
  const found = run(g, "corpFound");
  const h = advance(found, "loanRestructure", found.last + 30 * PERIOD_MS);
  assert.equal(h.corp.restrPd, 31);
  assert.ok(h.loans.length === 0 || h.loans[0].interestLeft >= 0);
});

test("rescueLoan: teminatlı kurtarma kredisi, faiz formülü, sınırlar", () => {
  let g = corp();
  fails(g, "rescueLoan", { qty: 1_000_000 }, /Teminat yok/);
  g = run(g, "parcelBuy", { region: "osb" });
  const max = rescueMax(g);
  assert.ok(max >= 1_000_000);
  fails(g, "rescueLoan", { qty: max + 1 }, /sınırı aşıyor/);
  fails(g, "rescueLoan", { qty: 10 }, /çok düşük/);
  const m = macro(corpSeed(g), g.corp.pd);
  const rate = Math.round((2200 * m.rate) / 10_000);
  const amount = Math.floor(max / 2);
  const cash0 = g.cash;
  const e0 = equity(g);
  g = run(g, "rescueLoan", { qty: amount });
  const loan = g.loans.at(-1);
  assert.equal(loan.kind, "kurtarma");
  assert.equal(loan.id, "K" + g.rev);
  assert.equal(loan.principal, amount);
  assert.equal(loan.balance, amount);
  assert.equal(loan.interestLeft, mulDiv(amount, rate, 10_000));
  assert.equal(loan.left, 20);
  assert.equal(loan.missed, 0);
  assert.equal(g.cash, cash0 + amount);
  assert.equal(debt(g), amount);
  assert.equal(equity(g), e0);
  assert.equal(eq(g), equity(g));
  fails(g, "borrow", { loan: "kurtarma", qty: 1_000_000 }, /Geçersiz kredi türü/);
  fails(g, "rescueLoan", { qty: amount, quote: 1 }, /koşulları değişti/);
  // açık kurtarma bakiyesi sınırdan düşer
  assert.equal(rescueMax(g), max - amount);
  // kredi sayısı sınırı
  let h = g;
  while (h.loans.length < MAX_LOANS) h = run(h, "rescueLoan", { qty: 1_000_000 }, h.last);
  fails(h, "rescueLoan", { qty: 1_000_000 }, /en fazla/);
});

// ── Dönem zinciri ───────────────────────────────────────────────────────────────

test("100 saat kapalı kalma: due döngüsü corpTick zincirini tutarlı işler", () => {
  let g = withHat(corp());
  g = run(g, "expBuild", { branch: "furniture", exp: "makine" });
  g = run(g, "certBuy", { cert: "iso9001" });
  const id = mkOffer(g);
  g = run(g, "offerAccept", { id });
  g = age(g, 4);
  const now = g.last + 100 * PERIOD_MS;
  let steps = 0;
  for (let cmd = due(g, now); cmd && steps < 200; cmd = due(g, now)) {
    g = advance(g, cmd, now);
    steps++;
  }
  assert.ok(steps > 1 && steps < 200, "zincir sonlandı: " + steps);
  assert.equal(due(g, now), undefined);
  assert.equal(g.corp.pd, 1 + Math.floor((now - g.born) / PERIOD_MS));
  validateCorp(g);
  validate(g);
  assert.equal(eq(g), equity(g));
  assert.equal(g.corp.builds.length, 0);
});

// ── Finans raporları ────────────────────────────────────────────────────────────

function busy() {
  let g = withHat(corp());
  g = run(g, "certBuy", { cert: "iso9001" });
  g = run(g, "parcelBuy", { region: "osb" });
  g = run(g, "fleetBuy", { vehicle: "kamyonet", qty: 2 });
  g = run(g, "stakeBuy", { rival: "harman", qty: 20_000 });
  g = run(g, "takeover", { rival: "lale", price: reservation(rivalOf(g.corp, "lale"), macro(corpSeed(g), g.corp.pd)) });
  g = run(g, "research", { research: "malzeme" });
  g = age(g, 20);
  return run(g, "borrow", { loan: "buyume", qty: 5_000_000 });
}

test("finans: bilanço toplamı assets(g), gelir tablosu net kârı profit(g), şirket değeri tutarlı", () => {
  const g = busy();
  const b = balanceSheet(g);
  assert.equal(b.totalAssets, assets(g));
  assert.equal(b.total, b.totalAssets);
  assert.equal(b.totalLiabilities, debt(g));
  assert.equal(b.totalEquity, equity(g));
  const inc = incomeStatement(g);
  assert.equal(inc.net, profit(g));
  const lineOf = (sec, id) => inc.sections.find((s) => s.id === sec).lines.find((x) => x.id === id).amount;
  assert.equal(
    inc.sections.find((s) => s.id === "kurumsal").total + lineOf("yatirim", "div") + lineOf("yatirim", "gain") + lineOf("yatirim", "loss"),
    corpProfit(g.corp),
  );
  const cf = cashFlow(g);
  assert.ok(cf.rows.length > 0 && cf.rows.length <= 24);
  assert.equal(cf.net, cf.op - cf.capex + cf.disp);
  assert.equal(valuation(g).total, companyValue(g));
  const seg = segments(g);
  assert.ok(seg.length >= 1 && seg[0].cap > 0 && seg[0].price > 0);
  const wc = workingCapital(g);
  assert.ok(wc.currentTotal > 0 && wc.shortDebt > 0);
  assert.equal(wc.net, wc.currentTotal - wc.shortDebt);
  const r = roi(g);
  assert.ok(r.length >= 6 && r.every((x) => Number.isSafeInteger(x.book)));
  const c = consolidated(g);
  assert.equal(c.subs.length, 1);
  assert.equal(c.total.debt, c.parent.debt + c.subs[0].debt);
  assert.equal(c.parent.assets, assets(g));
  assert.equal(corpAssets(g.corp) > 0, true);
});

test("finans: ilk durumda ve kurumsal öncesi raporlar tutarlı", () => {
  const g = initial(T0);
  assert.equal(balanceSheet(g).totalAssets, assets(g));
  assert.equal(incomeStatement(g).net, profit(g));
  assert.equal(valuation(g).total, companyValue(g));
  const cs = crisisStatus(g);
  assert.equal(cs.level, 0);
  assert.equal(cs.fixedPerPeriod, 0);
  assert.ok(investmentOptions(g).every((o) => o.block === NOT_ON || o.block !== ""));
});

test("investmentOptions: kategoriler, engel metni komutla tutarlı; yapılabilir olanlar uygulanır, kilitliler reddedilir", () => {
  const g = corp(3, 3_000_000_000_000);
  const opts = investmentOptions(g);
  const cats = new Set(opts.map((o) => o.category));
  for (const k of ["yatirim", "operasyon", "stratejik", "prestij"]) assert.ok(cats.has(k), k);
  assert.ok(opts.every((o) => o.name && Number.isSafeInteger(o.cost) && typeof o.block === "string"));
  assert.ok(opts.some((o) => o.payback !== null), "geri dönüş tahmini");
  const open = opts.filter((o) => o.block === "");
  const locked = opts.filter((o) => o.block !== "");
  assert.ok(open.length > 3 && locked.length > 3);
  const seen = new Set();
  for (const o of open) {
    if (seen.has(o.cmd) || seen.size > 40) continue;
    seen.add(o.cmd);
    assert.equal(commandBlock(g, o.cmd, o.arg), "", o.id);
    const h = run(g, o.cmd, o.arg);
    assert.equal(eq(h), equity(h));
  }
  const seenL = new Set();
  for (const o of locked) {
    if (seenL.has(o.cmd)) continue;
    seenL.add(o.cmd);
    assert.notEqual(commandBlock(g, o.cmd, o.arg), "", o.id);
    assert.throws(() => run(g, o.cmd, o.arg), undefined, o.id);
  }
});

test("crisisStatus: nakit sıkışıklığı göstergeleri, öneriler ve satılabilir varlıklar", () => {
  let g = busy();
  g = run(g, "parcelLease", { region: "koridor" });
  const ok = crisisStatus(g);
  assert.ok(ok.fixedPerPeriod > 0);
  assert.equal(ok.coverPeriods, Math.floor(ok.liquid / ok.fixedPerPeriod));
  assert.ok(ok.sellable.length >= 3 && ok.sellableTotal > 0);
  assert.equal(ok.level, 0);
  // sıkışık durum: nakit tükenir, geciken taksit
  g.loans[0].missed = 2;
  const tight = JSON.parse(JSON.stringify(g));
  tight.cash = 0;
  tight.bank = 0;
  tight.grants -= g.cash + g.bank;
  const cs = crisisStatus(tight);
  assert.equal(cs.lateInstallments, 2);
  assert.equal(cs.level, 2);
  assert.ok(cs.advice.length >= 2);
  assert.ok(cs.rescue.max > 0 && cs.restructure.available === true || cs.restructure.block !== "");
  assert.ok(cs.sellable.every((s) => typeof s.proceeds === "number" && s.cmd));
  // zarar eden tesis önerisi
  g.corp.fac.furniture.hist = [-1_000_000, -2_000_000];
  assert.equal(crisisStatus(g).losing[0].branch, "furniture");
  assert.ok(crisisStatus(g).advice.some((x) => x.includes("Mobilya")));
});

test("kayıt değişmezi: komut dizisi sonrası doğrulama ve şema geçerli", () => {
  const g = busy();
  validateCorp(g);
  validate(g);
  assert.equal(assets(g), CAPITAL + profit(g) + debt(g) + g.grants);
  assert.ok(FAC.furniture.price > 0 && RIVALS.harman.name.length > 0 && capOf(g, "furniture") > 0);
});

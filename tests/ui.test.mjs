// Arayüz mantığı: biçimler, kontrast, üretim danışmanı, ilerleme, bildirim merkezi, tercihler.
// Hepsi gerçek ekonomi motoru (advance) ile kurulan durumlar üzerinde çalışır.
import test from "node:test";
import assert from "node:assert/strict";
import { advance, initial, lotsOf, products } from "../src/workshop.ts";
import { money, moneyShort, moneyDelta, count, duration, clock, percent } from "../src/design/format.ts";
import { color, contrast, splitColor, tone } from "../src/design/tokens.ts";
import { blockers, nextStep, orderNeed, plan, quote, recommend, ROUTES } from "../src/game/advisor.ts";
import { goals, levelInfo, nextUnlock, unlockOf } from "../src/game/progression.ts";
import { alerts, noticeFor, NoticeLog } from "../src/game/notifications.ts";
import { GameEventBus } from "../src/game/events.ts";
import { cleanName, DEFAULT_PREFS, found, parsePrefs } from "../src/prefsModel.ts";
import { t } from "../src/i18n/index.ts";
import { ensureFacilities } from "../src/empire/facility.ts";

const T0 = 1_700_000_000_000;
function play(steps) {
  let now = T0,
    g = initial(now);
  for (const [cmd, arg] of steps) g = advance(g, cmd, (now += 10), arg);
  return { g, now };
}

test("para kısaltma büyük tutarları okunur yapar", () => {
  assert.equal(money(15000000), "₺150.000");
  assert.equal(moneyShort(15000000), "₺150.000");
  assert.equal(moneyShort(125_000_000), "₺1,25 Mn");
  assert.equal(moneyShort(250_000_000_000), "₺2,5 Mr");
  assert.equal(moneyShort(-125_000_000), "−₺1,25 Mn");
  assert.equal(moneyShort(45050), "₺450,5");
  assert.equal(moneyDelta(50000), "+₺500");
  assert.equal(moneyDelta(-120000), "−₺1.200");
  assert.equal(count(1250), "1.250");
  assert.equal(count(12_500_000), "12,5 Mn");
  assert.equal(percent(0.456), "%46");
});

test("süre biçimleri", () => {
  assert.equal(duration(45000), "45 sn");
  assert.equal(duration(125000), "2 dk 05 sn");
  assert.equal(duration(3_840_000), "1 sa 04 dk");
  assert.equal(duration(-5), "0 sn");
  assert.equal(clock(125000), "02:05");
  assert.equal(clock(3_850_000), "1:04:10");
});

test("metin renkleri zemin üzerinde WCAG AA kontrastını sağlar", () => {
  for (const bg of [color.bg, color.surface, color.surfaceHi]) {
    for (const fg of [color.text, color.textDim, color.muted, color.accent, color.good, color.bad, color.tech, color.gold])
      assert.ok(contrast(fg, bg) >= 4.5, fg + " / " + bg + " = " + contrast(fg, bg).toFixed(2));
  }
  assert.ok(contrast(color.onAccent, color.accent) >= 7);
  for (const k of Object.keys(tone)) assert.ok(contrast(tone[k].fg, color.surface) >= 4.5, k);
});

test("danışman: yeni oyunda neden üretilemediğini ve çözüm rotasını söyler", () => {
  const { g, now } = play([]);
  const b = blockers(g, "chair").map((x) => x.status);
  assert.deepEqual(b, ["noCrew", "noMaterial"]);
  const mat = blockers(g, "chair").find((x) => x.status === "noMaterial");
  assert.equal(mat.fix.route, ROUTES.supply + "?product=chair");
  assert.match(mat.text, /20 tahta, 10 bağlantı seti/);
  assert.equal(blockers(g, "table")[0].status, "locked");
  assert.equal(blockers(g, "table")[0].fix.route, ROUTES.tasks);
  assert.equal(plan(g, "chair", now).maxLots, 0);
  assert.equal(nextStep(g, now).key, "assign");
});

test("danışman: hazır hatta parti sayısı motorun start sınırıyla aynıdır", () => {
  const { g, now } = play([["buy", { product: "chair", qty: 3 }], ["hire"], ["assign"], ["assign"]]);
  const p = plan(g, "chair", now);
  assert.equal(p.status, "ready");
  assert.equal(p.maxLots, 1); // makine seviyesi 1
  assert.equal(nextStep(g, now).key, "start");
  assert.equal(nextStep(g, now).route, ROUTES.product("chair"));
  // Danışmanın izin verdiği en büyük parti motor tarafından kabul edilir; bir fazlası reddedilir.
  assert.doesNotThrow(() => advance(g, "start", now + 10, { product: "chair", qty: p.maxLots }));
  assert.throws(() => advance(g, "start", now + 10, { product: "chair", qty: p.maxLots + 1 }));
});

test("danışman: tahmini kâr motorun gerçek satış sonucuyla örtüşür", () => {
  let { g, now } = play([["buy", { product: "chair", qty: 1 }], ["assign"]]);
  const q = quote(g, "chair", 1, now);
  const cash0 = g.cash;
  g = advance(g, "start", (now += 10), { product: "chair", qty: 1 });
  assert.equal(cash0 - g.cash, q.running);
  g = advance(g, "finish", (now = g.ready));
  const before = g.cash;
  g = advance(g, "sell", (now += 10), { product: "chair", qty: 10 });
  assert.equal(g.cash - before, q.revenue);
  assert.equal(q.profit, q.revenue - q.cost);
});

test("danışman: siparişi olan ürün önerilir, iş sürerken hat dolu görünür", () => {
  let { g, now } = play([["buy", { product: "chair", qty: 2 }], ["assign"]]);
  const offer = g.offers.find((o) => o.product === "chair");
  if (offer) {
    g = advance(g, "accept", (now += 10), { id: offer.id });
    assert.equal(orderNeed(g, "chair"), offer.qty);
    assert.equal(recommend(g, now).id, "chair");
  }
  g = advance(g, "start", (now += 10), { product: "chair", qty: 1 });
  assert.equal(blockers(g, "chair")[0].status, "busy");
  assert.equal(nextStep(g, now).key, "running");
});

test("ilerleme: sıradaki hat ve eksik koşul doğru", () => {
  const { g } = play([]);
  const u = unlockOf(g, "table");
  assert.equal(u.open, false);
  assert.equal(u.requirements[0].key, "rep");
  assert.equal(u.requirements[0].current, g.rep);
  assert.equal(u.requirements[0].target, 15);
  const shelf = unlockOf(g, "shelf");
  assert.equal(shelf.requirements[0].key, "level");
  assert.equal(shelf.requirements[0].met, false);
  assert.ok(nextUnlock(g));
  assert.equal(levelInfo(g).level, 2); // itibar 10 → seviye 2
  const allOpen = { ...g, rep: 20, level: 2 };
  assert.equal(nextUnlock(allOpen), null);
  for (const goal of goals(g)) assert.ok(goal.current <= goal.target && goal.route.startsWith("/"));
});

test("bildirim: gerçek olaylardan, tekrar etmeden, birleşerek üretilir", () => {
  let { g, now } = play([]);
  const bus = new GameEventBus();
  bus.sync(g, now);
  let log = new NoticeLog();
  bus.on("*", (e) => {
    const n = noticeFor(e);
    if (n) log = log.add(n);
  });
  g = advance(g, "buy", (now += 10), { product: "chair", qty: 1 });
  bus.sync(g, now);
  bus.sync(g, now); // aynı revizyon: tekrar yok
  assert.equal(log.items.length, 1);
  assert.equal(log.items[0].title, t.notice.materialPurchased);
  assert.deepEqual(log.items[0].parts, ["+20 tahta", "+10 bağlantı seti"]);
  assert.equal(log.unread, 1);
  g = advance(g, "assign", (now += 10));
  g = advance(g, "start", (now += 10), { product: "chair", qty: 1 });
  bus.sync(g, now);
  assert.equal(log.items[0].title, t.notice.productionStarted);
  assert.equal(log.items[0].cue, "start");
  g = advance(g, "finish", (now = g.ready));
  bus.sync(g, now);
  assert.equal(log.items[0].title, t.notice.productionCompleted);
  assert.equal(log.items.length, 3);
  log = log.read(log.items[0].id);
  assert.equal(log.unread, 2);
  log = log.readAll();
  assert.equal(log.unread, 0);
  const again = log.add(log.items[1]);
  assert.equal(again, log);
  const restored = NoticeLog.parse(JSON.stringify(log));
  assert.equal(restored.items.length, 3);
  assert.equal(NoticeLog.parse("{bozuk").items.length, 0);
  assert.equal(noticeFor({ id: "x", type: "PRODUCTION_PROGRESS", rev: 1, at: 0, data: {} }), null);
});

test("bildirim: kritik uyarılar yalnızca gerçek riskten doğar", () => {
  const { g, now } = play([]);
  assert.deepEqual(alerts(g, now), []);
  const broke = { ...g, cash: 0, bank: 0, staff: 2 };
  const a = alerts(broke, now);
  assert.equal(a.length, 1);
  assert.equal(a[0].critical, true);
  assert.equal(a[0].route, ROUTES.bank);
});

test("tercihler: bozuk kayıt güvenli varsayılana döner, şirket kurmak kaydı silmez", () => {
  assert.deepEqual(parsePrefs(null), DEFAULT_PREFS);
  assert.deepEqual(parsePrefs("{bozuk"), DEFAULT_PREFS);
  assert.deepEqual(parsePrefs("[1]"), DEFAULT_PREFS);
  const p = parsePrefs(JSON.stringify({ sound: false, emblem: "yok", emblemColor: 99, companyName: "  Demir\n  Mobilya  " }));
  assert.equal(p.sound, false);
  assert.equal(p.emblem, DEFAULT_PREFS.emblem);
  assert.equal(p.emblemColor, 0);
  assert.equal(p.companyName, "Demir Mobilya");
  assert.equal(cleanName("x".repeat(60)).length, 24);
  const f = found(DEFAULT_PREFS, "   ", "crate", 2, "Atölye A.Ş.");
  assert.equal(f.companyName, "Atölye A.Ş.");
  assert.equal(f.founded, true);
  assert.equal(Object.hasOwn(f, "cash"), false);
});

test("bütün ürünler için plan ve teklif hesaplanır", () => {
  const { g, now } = play([["buy", { product: "chair", qty: 2 }]]);
  for (const p of products) {
    const x = plan(g, p, now);
    assert.ok(Number.isFinite(x.one.profit) && x.one.units > 0);
    assert.ok(x.stockLots === lotsOf(g, p));
  }
});

test("bildirim: satış bildirimi kasaya giren gerçek tutarı gösterir", () => {
  let { g, now } = play([["buy", { product: "chair", qty: 1 }], ["assign"], ["start", { product: "chair", qty: 1 }]]);
  g = advance(g, "finish", (now = g.ready));
  const bus = new GameEventBus();
  bus.sync(g, now);
  let n = null;
  bus.on("PRODUCT_DELIVERED", (e) => (n = noticeFor(e)));
  const before = g.cash;
  g = advance(g, "sell", (now += 10), { product: "chair", qty: 10 });
  bus.sync(g, now);
  assert.equal(n.title, t.notice.sold);
  assert.equal(n.parts[1], moneyDelta(g.cash - before) + " kasaya");
});

test("SVG geçiş rengi: rgba alfası stopOpacity olarak ayrılır (iOS beyaz kutu hatası)", () => {
  assert.deepEqual(splitColor("rgba(255,255,255,0.28)"), { hex: "#ffffff", opacity: 0.28 });
  assert.deepEqual(splitColor("rgba(90, 169, 255, 0)"), { hex: "#5aa9ff", opacity: 0 });
  assert.deepEqual(splitColor("rgb(7,11,18)"), { hex: "#070b12", opacity: 1 });
  assert.deepEqual(splitColor("#F2A23A"), { hex: "#F2A23A", opacity: 1 });
  for (const k of Object.keys(tone)) assert.ok(splitColor(tone[k].bg).opacity < 1, k);
});

test("ilerleme: itibar tavanında seviye çubuğu dolu, sonraki eşik yok", () => {
  const { g } = play([]);
  const top = levelInfo({ ...g, rep: 100 });
  assert.equal(top.maxed, true);
  assert.equal(top.progress, 1);
  assert.equal(top.toNext, 0);
  assert.equal(top.nextAt, 100);
  const mid = levelInfo({ ...g, rep: 95 });
  assert.equal(mid.maxed, false);
  assert.equal(mid.nextAt, 100);
  assert.equal(mid.toNext, 5);
});

// ── Danışman: kurumsal adımlar ───────────────────────────────────────────────


test("danışman: kademe 2 şartı sağlanınca kurumsal yapıya geçiş önerilir; şart yoksa önerilmez", () => {
  const g = initial(T0);
  assert.notEqual(nextStep(g, T0).key, "corpFound");
  g.cash = 20_000_000_000;
  g.sold = 5_000;
  g.dividends = 5_000_000_000;
  g.staff = 6;
  const s = nextStep(g, T0);
  assert.equal(s.key, "corpFound");
  assert.equal(s.route, ROUTES.corp);
  assert.ok(s.title && s.text && s.action);
});

test("danışman: atıl nakit yatırım merkezine, teklif ticarete, kriz raporlara yönlendirir", () => {
  const g = initial(T0);
  g.corp.on = true;
  g.corp.tier = 2;
  g.corp.pd = 1;
  g.cash = 10_000_000_000;
  ensureFacilities(g);
  assert.equal(nextStep(g, T0).key, "corpInvest");
  assert.equal(nextStep(g, T0).route, ROUTES.invest);
  g.cash = 100_000_000; // atıl nakit eşiğinin altı
  assert.notEqual(nextStep(g, T0).key, "corpInvest");
  g.cash = 10_000_000_000;
  g.corp.offers = [{ id: "o1", kind: "tedarik", client: 0, branch: "furniture", qty: 1, periods: 5, price: 100, penalty: 1000, minRep: 0, cert: "", market: "", expires: 50, ceiling: 110, countered: false }];
  g.corp.fac.furniture.lv.hat = 1;
  const trade = nextStep(g, T0);
  assert.equal(trade.key, "corpTrade");
  assert.equal(trade.route, ROUTES.trade);
  // Kriz her şeyden önce gelir.
  g.cash = 0;
  g.bank = 0;
  g.corp.parcels = [{ id: "p1", region: "osb", own: "lease", paid: 0, since: 1, use: "", lv: 0, branch: "", bbook: 0, missed: 0 }];
  const crisis = nextStep(g, T0);
  assert.equal(crisis.key, "corpCrisis");
  assert.equal(crisis.route, ROUTES.reports);
});

test("bildirim: kademe atlama altın tonlu ve kutlama ipucu taşır; kriz kritik", () => {
  const mk = (type, data = {}) => ({ id: "1:" + type, type, rev: 1, at: 0, data });
  const tier = noticeFor(mk("TIER_UP", { tier: 3, name: "Sanayici" }));
  assert.equal(tier.tone, "gold");
  assert.equal(tier.cue, "levelUp");
  assert.equal(tier.route, ROUTES.corp);
  assert.match(tier.parts[0], /3\. kademe/);
  assert.equal(noticeFor(mk("CRISIS_WARNING", { cover: 2 })).critical, true);
  for (const type of ["BUILD_COMPLETED", "COMPANY_ACQUIRED", "CONTRACT_COMPLETED", "CONTRACT_SHORT", "TENDER_WON", "TENDER_LOST", "MEGA_PHASE_COMPLETED", "MEGA_COMPLETED", "ECONOMY_EVENT_STARTED", "CRISIS_WARNING"]) {
    const n = noticeFor(mk(type, { kind: "exp", name: "X", label: "Y", phase: 2 }));
    assert.ok(n && n.title && n.parts.length && n.route.startsWith("/"), type);
  }
});

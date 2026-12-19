import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { Recorder } from "../src/monetization/analytics/recorder.ts";
import {
  EVENTS,
  EVENT_KIND,
  MAX_VARIANTS_PER_DAY,
  MIN_DAY,
  RETENTION_DAYS,
  SCHEMA,
  dayToIso,
  utcDay,
  variantOf,
} from "../src/monetization/analytics/model.ts";
import {
  REVENUE_NOTE,
  activeDays,
  breakdown,
  dau,
  payer,
  retention,
  summarize,
  totals,
  windowCounts,
} from "../src/monetization/analytics/kpi.ts";
import { activeSink, registerSink, setConsent } from "../src/monetization/analytics/sink.ts";
import { track, attachAnalytics, analyticsRows, detachAnalytics } from "../src/monetization/analytics.ts";

const DAY = 86_400_000;
const D0 = Date.UTC(2026, 0, 10); // UTC gün sınırı
const day0 = utcDay(D0);

function mem(t) {
  const sql = new DatabaseSync(":memory:");
  t.after(() => sql.isOpen && sql.close());
  return {
    sql,
    execSync: (q) => sql.exec(q),
    getFirstSync: (q, ...a) => sql.prepare(q).get(...a),
    getAllSync: (q, ...a) => sql.prepare(q).all(...a),
    runSync: (q, ...a) => sql.prepare(q).run(...a),
  };
}
function setup(t, start = D0) {
  const db = mem(t);
  const clock = { now: start };
  const rec = new Recorder({ now: () => clock.now, schedule: () => {} });
  assert.equal(rec.attach(db), true);
  return { db, clock, rec };
}
const count = (rows, e) => rows.filter((r) => r.event === e).reduce((n, r) => n + r.count, 0);

test("tek seferlik olaylar yalnız bir kez yazılır, ilk gün korunur", (t) => {
  const { clock, rec } = setup(t);
  for (const e of ["first_open", "tutorial_complete", "first_production", "first_sale"]) {
    assert.equal(EVENT_KIND[e], "once");
    rec.track(e);
    rec.track(e);
  }
  rec.flush();
  clock.now += 3 * DAY;
  rec.track("first_open");
  rec.flush();
  const rows = rec.rows();
  assert.equal(count(rows, "first_open"), 1);
  assert.equal(rows.find((r) => r.event === "first_open").day, day0);
  assert.equal(count(rows, "first_production"), 1);
  assert.equal(count(rows, "first_sale"), 1);
  assert.equal(count(rows, "tutorial_complete"), 1);
});

test("sayaç olayları günlük artar; daily_login günde en fazla bir", (t) => {
  const { clock, rec } = setup(t);
  for (let i = 0; i < 5; i++) {
    rec.track("store_visit");
    rec.track("daily_login");
  }
  clock.now += DAY;
  rec.track("store_visit");
  rec.track("daily_login");
  const rows = rec.rows();
  assert.deepEqual(
    rows.filter((r) => r.event === "store_visit").map((r) => [r.day, r.count]),
    [[day0, 5], [day0 + 1, 1]],
  );
  assert.deepEqual(rows.filter((r) => r.event === "daily_login").map((r) => [r.day, r.count]), [[day0, 1], [day0 + 1, 1]]);
});

test("UTC gün sınırı: 23:59:59.999 ve 00:00:00.000", (t) => {
  const { clock, rec } = setup(t, D0 + DAY - 1);
  rec.track("offer_view");
  clock.now = D0 + DAY;
  rec.track("offer_view");
  const rows = rec.rows().filter((r) => r.event === "offer_view");
  assert.deepEqual(rows.map((r) => [r.day, r.count]), [[day0, 1], [day0 + 1, 1]]);
  assert.equal(dayToIso(day0), "2026-01-10");
  assert.equal(utcDay(Date.UTC(2026, 0, 10, 23, 59, 59, 999)), day0);
  assert.equal(utcDay(NaN), NaN);
});

test("olay günü track anında sabitlenir (kuyrukta gün atlasa da)", (t) => {
  const { clock, rec } = setup(t, D0 + DAY - 10);
  rec.track("store_visit");
  clock.now = D0 + DAY + 10;
  rec.flush();
  assert.deepEqual(rec.rows().map((r) => r.day), [day0]);
});

test("geçersiz olay, bozuk saat ve eski saat yok sayılır", (t) => {
  const { clock, rec } = setup(t);
  rec.track("not_an_event");
  rec.track(undefined);
  clock.now = NaN;
  rec.track("store_visit");
  clock.now = 0; // 1970
  rec.track("store_visit");
  clock.now = (MIN_DAY - 1) * DAY;
  rec.track("store_visit");
  assert.deepEqual(rec.rows(), []);
});

test("varyant: yalnız izinli anahtar ve kısa kimlik; kişisel metin atılır", () => {
  assert.equal(variantOf({ product: "Remove_Ads" }), "product:remove_ads");
  assert.equal(variantOf({ placement: "boost" }), "placement:boost");
  assert.equal(variantOf({ email: "a@b.com" }), "");
  assert.equal(variantOf({ product: "a@b.com" }), "");
  assert.equal(variantOf({ product: "x".repeat(60) }), "");
  assert.equal(variantOf({ product: 5 }), "");
  assert.equal(variantOf(undefined), "");
});

test("purchase_complete ürün kırılımı ve varyant sınırı", (t) => {
  const { rec } = setup(t);
  rec.track("purchase_complete", { product: "remove_ads" });
  rec.track("purchase_complete", { product: "remove_ads" });
  rec.track("purchase_complete", { product: "starter_pack" });
  rec.track("purchase_complete");
  const rows = rec.rows();
  assert.deepEqual(breakdown(rows, "purchase_complete"), [
    { variant: "product:remove_ads", count: 2 },
    { variant: "(belirtilmemiş)", count: 1 },
    { variant: "product:starter_pack", count: 1 },
  ]);
  for (let i = 0; i < MAX_VARIANTS_PER_DAY + 10; i++) rec.track("offer_view", { offer: "o" + i });
  const offers = rec.rows().filter((r) => r.event === "offer_view");
  assert.equal(offers.length, MAX_VARIANTS_PER_DAY + 1);
  assert.equal(offers.find((r) => r.variant === "other").count, 10);
});

test("first_loop_complete: ilk üretim + ilk satıştan türetilir; tutorial_complete yalnız rehber bitince yazılır", (t) => {
  const { clock, rec } = setup(t);
  rec.track("first_production");
  assert.equal(count(rec.rows(), "first_loop_complete"), 0);
  clock.now += 2 * DAY;
  rec.track("first_sale");
  const rows = rec.rows();
  assert.equal(count(rows, "first_loop_complete"), 1);
  assert.equal(rows.find((r) => r.event === "first_loop_complete").day, day0 + 2);
  assert.equal(count(rows, "tutorial_complete"), 0, "ilk satış rehberi bitirmiş sayılmaz");
  rec.track("first_sale");
  assert.equal(count(rec.rows(), "first_loop_complete"), 1);
  rec.track("tutorial_skip", { placement: "quests" });
  rec.track("tutorial_skip", { placement: "orders" });
  assert.equal(count(rec.rows(), "tutorial_skip"), 1);
  rec.track("tutorial_complete");
  assert.equal(count(rec.rows(), "tutorial_complete"), 1);
});

test("veri budama: 400 günden eski sayaçlar silinir, tek seferlikler korunur", (t) => {
  const { db, clock, rec } = setup(t);
  rec.track("first_open");
  rec.track("store_visit");
  rec.track("daily_login");
  rec.flush();
  clock.now = D0 + (RETENTION_DAYS + 1) * DAY;
  rec.track("store_visit");
  rec.flush();
  rec.prune();
  const rows = db.getAllSync("SELECT * FROM analytics_event");
  assert.equal(rows.filter((r) => r.event === "store_visit").length, 1);
  assert.equal(rows.filter((r) => r.event === "daily_login").length, 0);
  assert.equal(rows.filter((r) => r.event === "first_open").length, 1);
  // Tam sınır: bugünden 400 gün önceki gün kalır, 401 gün önceki silinir.
  const edge = mem(t);
  const today = day0 + 1000;
  edge.execSync(SCHEMA);
  edge.runSync("INSERT INTO analytics_event VALUES('store_visit',?, '', 1)", today - RETENTION_DAYS);
  edge.runSync("INSERT INTO analytics_event VALUES('store_visit',?, '', 1)", today - RETENTION_DAYS - 1);
  new Recorder({ now: () => today * DAY, schedule: () => {} }).attach(edge);
  assert.deepEqual(edge.getAllSync("SELECT day FROM analytics_event").map((r) => r.day), [today - RETENTION_DAYS]);
});

test("tabloda kimlik/cihaz sütunu yok", (t) => {
  const { db } = setup(t);
  const cols = db.getAllSync("PRAGMA table_info(analytics_event)").map((c) => c.name);
  assert.deepEqual(cols, ["event", "day", "variant", "count"]);
});

test("hata dayanıklılığı: DB fırlatırsa track/flush/rows asla fırlatmaz", (t) => {
  const bad = {
    execSync: () => {
      throw new Error("disk");
    },
    getFirstSync: () => {
      throw new Error("disk");
    },
    getAllSync: () => {
      throw new Error("disk");
    },
    runSync: () => {
      throw new Error("disk");
    },
  };
  const rec = new Recorder({ now: () => D0, schedule: () => {} });
  assert.equal(rec.attach(bad), false);
  assert.doesNotThrow(() => rec.track("store_visit"));
  assert.deepEqual(rec.rows(), []);

  // Şema kurulur ama yazma sırasında hata: parti atılır, sonraki partiler çalışır.
  const { db } = setup(t);
  const flaky = { ...db, runSync: (...a) => { if (flaky.fail) throw new Error("full"); return db.runSync(...a); }, fail: true };
  const r2 = new Recorder({ now: () => D0, schedule: () => {} });
  assert.equal(r2.attach(flaky), true);
  r2.track("store_visit");
  assert.equal(r2.flush(), false);
  assert.equal(r2.dropped, 1);
  flaky.fail = false;
  r2.track("store_visit");
  assert.equal(r2.flush(), true);
  assert.equal(count(r2.rows(), "store_visit"), 1);

  // Zamanlayıcı fırlatırsa track yine fırlatmaz.
  const r3 = new Recorder({ now: () => D0, schedule: () => { throw new Error("timer"); } });
  r3.attach(db);
  assert.doesNotThrow(() => r3.track("store_visit"));
});

test("DB bağlanmadan gelen olaylar kuyrukta bekler ve bağlanınca yazılır; kuyruk sınırlı", (t) => {
  const rec = new Recorder({ now: () => D0, schedule: () => {}, maxQueue: 3 });
  for (let i = 0; i < 5; i++) rec.track("store_visit");
  assert.equal(rec.pending, 3);
  assert.equal(rec.dropped, 2);
  const db = mem(t);
  rec.attach(db);
  assert.equal(rec.pending, 0);
  assert.equal(count(rec.rows(), "store_visit"), 3);
});

test("otomatik toplu yazma zamanlayıcıyla; birden çok track tek zamanlama", (t) => {
  const db = mem(t);
  const jobs = [];
  const rec = new Recorder({ now: () => D0, schedule: (f) => jobs.push(f) });
  rec.attach(db);
  rec.track("store_visit");
  rec.track("store_visit");
  assert.equal(jobs.length, 1);
  assert.equal(db.getAllSync("SELECT * FROM analytics_event").length, 0);
  jobs[0]();
  assert.equal(db.getAllSync("SELECT count FROM analytics_event")[0].count, 2);
});

test("genel track: bağlanmadan çağrı güvenli, bağlanınca satır oluşur", (t) => {
  assert.doesNotThrow(() => track("first_open"));
  assert.doesNotThrow(() => track("bogus"));
  const db = mem(t);
  assert.equal(attachAnalytics(db), true);
  track("daily_login");
  const rows = analyticsRows();
  assert.ok(rows.some((r) => r.event === "daily_login"));
  assert.ok(rows.some((r) => r.event === "first_open"));
  detachAnalytics();
  assert.deepEqual(analyticsRows(), []);
});

const R = (event, day, count = 1, variant = "") => ({ event, day, variant, count });

test("KPI: DAU 0/1", () => {
  const rows = [R("daily_login", 100)];
  assert.equal(dau(rows, 100), 1);
  assert.equal(dau(rows, 101), 0);
  assert.equal(dau([], 100), 0);
});

test("KPI: D1/D7/D30 sınır durumları", () => {
  const first = 1000;
  const base = [R("first_open", first), R("daily_login", first)];
  // Henüz erken: ilk gün.
  assert.deepEqual(retention(base, first, 1), { n: 1, eligible: false, retained: false, day: first + 1 });
  // D1 günü geldi ama aktif değil.
  assert.deepEqual(retention(base, first + 1, 1), { n: 1, eligible: true, retained: false, day: first + 1 });
  // D1 aktif.
  const d1 = [...base, R("daily_login", first + 1)];
  assert.equal(retention(d1, first + 1, 1).retained, true);
  // D1'in bir gün önce/sonra aktifliği D1 sayılmaz; D7 sınırı.
  const near = [...base, R("daily_login", first + 6), R("daily_login", first + 8)];
  assert.equal(retention(near, first + 9, 7).retained, false);
  assert.equal(retention([...near, R("daily_login", first + 7)], first + 7, 7).retained, true);
  assert.equal(retention(near, first + 6, 7).eligible, false);
  assert.equal(retention(near, first + 7, 7).eligible, true);
  // D30.
  assert.equal(retention(base, first + 29, 30).eligible, false);
  assert.equal(retention([...base, R("daily_login", first + 30)], first + 30, 30).retained, true);
  // İlk açılış yok: ölçülemez.
  assert.deepEqual(retention([R("daily_login", 5)], 100, 1), { n: 1, eligible: false, retained: false, day: null });
  // Aynı gün tekrar aktif D0'ı D1 yapmaz.
  assert.equal(retention([...base, R("daily_login", first, 3)], first + 1, 1).retained, false);
});

test("KPI: aktif günler sıralı ve tekil", () => {
  const rows = [R("daily_login", 5), R("daily_login", 3), R("daily_login", 5, 0), R("store_visit", 9)];
  assert.deepEqual(activeDays(rows), [3, 5]);
});

test("KPI: pencere toplamları (bugün dahil son N gün)", () => {
  const rows = [R("store_visit", 100, 2), R("store_visit", 94, 5), R("store_visit", 93, 7), R("store_visit", 101, 9)];
  assert.equal(windowCounts(rows, 100, 1).store_visit, 2);
  assert.equal(windowCounts(rows, 100, 7).store_visit, 7); // 94..100
  assert.equal(windowCounts(rows, 100, 30).store_visit, 14);
  assert.equal(totals(rows).store_visit, 23);
});

test("KPI: ödeme yapan 0/1; gelir alanı yok", () => {
  assert.equal(payer([]), 0);
  assert.equal(payer([R("purchase_start", 1, 4), R("purchase_fail", 1)]), 0);
  assert.equal(payer([R("purchase_complete", 1, 3, "product:a")]), 1);
  const s = summarize(
    [
      R("first_open", 10),
      R("purchase_start", 10, 4),
      R("purchase_complete", 10, 3, "product:a"),
      R("ad_offer_start", 10, 4),
      R("ad_offer_complete", 10, 3),
    ],
    10,
  );
  assert.equal(s.purchaseCompletionRate, 0.75);
  assert.equal(s.ads.completionRate, 0.75);
  assert.equal(s.ads.completes, 3);
  assert.equal(s.revenueNote, REVENUE_NOTE);
  const text = JSON.stringify(s).toLowerCase();
  for (const k of ["revenue\"", "arpu", "arppu", "price", "currency", "usd", "try\""]) assert.ok(!text.includes(k), k);
  assert.equal(summarize([], 10).purchaseCompletionRate, null);
  assert.equal(summarize([], 10).firstOpen, null);
});

test("sink: varsayılan kapalı; kayıt tek başına yetmez, izin tek başına yetmez", () => {
  assert.equal(activeSink(), null);
  const sink = { id: "x", send: async () => {} };
  registerSink(sink);
  assert.equal(activeSink(), null);
  setConsent({ shareEnabled: "yes" });
  assert.equal(activeSink(), null);
  setConsent({ shareEnabled: true });
  assert.equal(activeSink(), sink);
  registerSink(null);
  assert.equal(activeSink(), null);
  setConsent({ shareEnabled: false });
});

test("olay kataloğu: sözleşmedeki adlar var", () => {
  for (const e of [
    "first_open", "tutorial_complete", "tutorial_skip", "first_loop_complete", "first_production", "first_sale", "store_visit",
    "purchase_start", "purchase_complete", "purchase_fail", "restore_start", "restore_complete",
    "ad_offer_view", "ad_offer_start", "ad_offer_complete", "ad_offer_fail", "daily_login", "offer_view",
  ])
    assert.ok(EVENTS.includes(e), e);
});

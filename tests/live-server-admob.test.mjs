import test from "node:test";
import assert from "node:assert/strict";
import { laDate, reportDays, syncAdmob, parseReport } from "../server/live/src/admob.mjs";
import { makeLive, T0 } from "./fixtures/live-server-harness.mjs";

const ENV = { ADMOB_CLIENT_ID: "cid", ADMOB_CLIENT_SECRET: "csecret", ADMOB_REFRESH_TOKEN: "rtoken-secret", ADMOB_PUBLISHER_ID: "pub-123" };
const noSleep = async () => {};
const row = (date, micros, imp = 10) => ({ row: { dimensionValues: { DATE: { value: date } }, metricValues: { ESTIMATED_EARNINGS: { microsValue: String(micros) }, IMPRESSIONS: { integerValue: String(imp) }, AD_REQUESTS: { integerValue: "20" }, MATCHED_REQUESTS: { integerValue: "15" } } } });
const report = (rows, currency = "USD") => [{ header: { localizationSettings: { currencyCode: currency } } }, ...rows, { footer: { matchingRowCount: String(rows.length) } }];
const THREE = report([row("20261206", 1000000), row("20261207", 2000000), row("20261208", 3000000)]);

/** responses: rapor çağrıları için sırayla Response üreticileri; biterse sonuncusu tekrarlanır. */
const fetcher = (calls, responses) => async (url, opts = {}) => {
  calls.push({ url: String(url), opts });
  if (String(url).startsWith("https://oauth2.googleapis.com/token")) return new Response(JSON.stringify({ access_token: "acc-token" }), { status: 200 });
  const n = calls.filter((c) => c.url.includes("networkReport")).length - 1;
  return responses[Math.min(n, responses.length - 1)]();
};
const ok = (body) => () => new Response(JSON.stringify(body), { status: 200 });
const status = (code) => () => new Response("{}", { status: code });
const reports = (calls) => calls.filter((c) => c.url.includes("networkReport"));
const dump = (live) => live.sqlite.prepare("SELECT day,earnings_micros e,impressions i,currency c FROM admob_daily ORDER BY day").all().map((r) => ({ ...r }));

test("AdMob: rapor günü America/Los_Angeles; yaz saati sınırında doğru gün", () => {
  // ABD yaz saati başlangıcı 2026-03-08 10:00 UTC (PST UTC-8 -> PDT UTC-7)
  assert.equal(laDate(Date.UTC(2026, 2, 8, 7, 59)), "2026-03-07");
  assert.equal(laDate(Date.UTC(2026, 2, 8, 8, 0)), "2026-03-08");
  assert.equal(laDate(Date.UTC(2026, 2, 9, 6, 59)), "2026-03-08"); // PDT: 23:59
  assert.equal(laDate(Date.UTC(2026, 2, 9, 7, 0)), "2026-03-09");
  // yaz saati bitişi 2026-11-01 09:00 UTC
  assert.equal(laDate(Date.UTC(2026, 10, 2, 7, 59)), "2026-11-01"); // PST: 23:59
  assert.equal(laDate(Date.UTC(2026, 10, 2, 8, 0)), "2026-11-02");
  // UTC gününden farklı: 09.12.2026 12:00 UTC = LA 04:00 (09.12) -> dün 08.12
  assert.deepEqual(reportDays(T0), ["2026-12-06", "2026-12-07", "2026-12-08"]);
  assert.deepEqual(reportDays(Date.UTC(2026, 2, 9, 6, 59)), ["2026-03-05", "2026-03-06", "2026-03-07"]);
  assert.deepEqual(reportDays(Date.UTC(2026, 2, 9, 7, 0)), ["2026-03-06", "2026-03-07", "2026-03-08"]);
  assert.deepEqual(reportDays(Date.UTC(2026, 0, 1, 5, 0)), ["2025-12-28", "2025-12-29", "2025-12-30"], "UTC 1 Ocak 05:00 = LA 31 Aralık 21:00 -> dün 30 Aralık");
});

test("AdMob: son 3 gün çekilir, LA saat dilimi istenir ve UPSERT idempotenttir", async () => {
  const live = makeLive({ env: ENV });
  const calls = [];
  assert.equal(await syncAdmob(live.env, T0, fetcher(calls, [ok(THREE)]), noSleep), "ok");
  const spec = JSON.parse(reports(calls)[0].opts.body).reportSpec;
  assert.deepEqual(spec.dateRange, { startDate: { year: 2026, month: 12, day: 6 }, endDate: { year: 2026, month: 12, day: 8 } });
  assert.equal(spec.timeZone, "America/Los_Angeles");
  const first = dump(live);
  assert.equal(first.length, 3);
  // Aynı günün ikinci çalışması "skipped"; kv sıfırlanıp tekrar çalıştırılınca aynı satırlar kalır
  live.sqlite.exec("DELETE FROM kv WHERE key='lastAdmob'");
  assert.equal(await syncAdmob(live.env, T0 + 60_000, fetcher(calls, [ok(THREE)]), noSleep), "ok");
  assert.deepEqual(dump(live), first);
  // AdMob geçmiş günü revize eder: değer güncellenir, satır sayısı artmaz
  live.sqlite.exec("DELETE FROM kv WHERE key='lastAdmob'");
  const revised = report([row("20261206", 900000), row("20261207", 2000000), row("20261208", 3500000)]);
  assert.equal(await syncAdmob(live.env, T0 + 120_000, fetcher(calls, [ok(revised)]), noSleep), "ok");
  assert.deepEqual(dump(live).map((r) => r.e), [900000, 2000000, 3500000]);
  assert.equal(live.count("SELECT COUNT(*) n FROM admob_daily"), 3);
  // ertesi LA günü: pencere kayar, eski günler korunur
  assert.equal(await syncAdmob(live.env, T0 + 86_400_000, fetcher(calls, [ok(report([row("20261207", 2000000), row("20261209", 4000000)]))]), noSleep), "ok");
  assert.deepEqual(dump(live).map((r) => r.day), ["2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09"]);
  assert.equal(dump(live)[2].e, 0, "satırı olmayan gün 0 yazılır");
});

test("AdMob: 429 sonra başarı (en çok 2 yeniden deneme)", async () => {
  const live = makeLive({ env: ENV });
  const calls = [], waits = [];
  const out = await syncAdmob(live.env, T0, fetcher(calls, [status(429), ok(THREE)]), async (ms) => { waits.push(ms); });
  assert.equal(out, "ok");
  assert.equal(reports(calls).length, 2);
  assert.equal(waits.length, 1);
  assert.ok(waits[0] <= 2000, "kısa geri çekilme");
  assert.equal(live.count("SELECT COUNT(*) n FROM admob_daily"), 3);
});

test("AdMob: kalıcı 500 fırlatmaz, 3 denemeden sonra hata kaydı yazar", async () => {
  const live = makeLive({ env: ENV });
  const calls = [];
  const out = await syncAdmob(live.env, T0, fetcher(calls, [status(500)]), noSleep);
  assert.equal(out, "error");
  assert.equal(reports(calls).length, 3, "ilk deneme + 2 yeniden deneme");
  assert.equal(live.count("SELECT COUNT(*) n FROM admob_daily"), 0);
  assert.equal(live.count("SELECT COUNT(*) n FROM publish_runs WHERE result='admob_error'"), 1);
  assert.equal(live.count("SELECT COUNT(*) n FROM audit_log WHERE action='admob_error'"), 1);
  assert.equal(live.count("SELECT COUNT(*) n FROM kv WHERE key='lastAdmob'"), 0, "hata sonrası yeniden denenir");
  // ağ hatası (fetch fırlatır) da cron'u düşürmez
  const live2 = makeLive({ env: ENV });
  assert.equal(await syncAdmob(live2.env, T0, async () => { throw new Error("ağ yok"); }, noSleep), "error");
  const logs = JSON.stringify(live.sqlite.prepare("SELECT * FROM audit_log").all()) + JSON.stringify(live.sqlite.prepare("SELECT * FROM publish_runs").all());
  assert.ok(!logs.includes("rtoken-secret") && !logs.includes("csecret") && !logs.includes("acc-token"));
});

test("AdMob: boş rapor (yalnız header/footer) hata değil, 0 yazar", async () => {
  const live = makeLive({ env: ENV });
  assert.equal(await syncAdmob(live.env, T0, fetcher([], [ok(report([]))]), noSleep), "ok");
  assert.deepEqual(dump(live).map((r) => [r.day, r.e, r.i]), [["2026-12-06", 0, 0], ["2026-12-07", 0, 0], ["2026-12-08", 0, 0]]);
  assert.equal(parseReport(report([])).valid, true);
  assert.equal(parseReport({}).valid, false);
  const bad = makeLive({ env: ENV });
  assert.equal(await syncAdmob(bad.env, T0, fetcher([], [ok({ oops: 1 })]), noSleep), "error");
});

test("AdMob: para birimi saklanır ve stats'te gelir; mevcut anahtarlar korunur; sanal ödül ayrı", async () => {
  const live = makeLive({ env: ENV });
  assert.equal(await syncAdmob(live.env, T0, fetcher([], [ok(report([row("20261208", 3000000)], "TRY"))]), noSleep), "ok");
  assert.ok(dump(live).every((r) => r.c === "TRY"));
  // para birimi içermeyen sonraki rapor mevcut birimi silmez
  live.sqlite.exec("DELETE FROM kv WHERE key='lastAdmob'");
  assert.equal(await syncAdmob(live.env, T0, fetcher([], [ok([{ header: {} }, row("20261208", 3000000)])]), noSleep), "ok");
  assert.ok(dump(live).every((r) => r.c === "TRY"));
  const s = (await live.admin("GET", "/api/stats")).body;
  assert.equal(s.admob.connected, true);
  assert.deepEqual(Object.keys(s.admob.days[0]), ["day", "earnings_micros", "impressions", "requests", "matched", "currency"]);
  assert.equal(s.admob.days[0].currency, "TRY");
  assert.equal(s.ads.reward_virtual_kurus, 0, "oyun içi sanal ödül AdMob gelirinden ayrı");
});

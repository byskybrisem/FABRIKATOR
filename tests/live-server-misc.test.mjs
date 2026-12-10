import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildRef, OUT, OUT_MJS, asModule } from "../scripts/export-econ-ref.mjs";
import { nextSlot, offsetAt, zonedToUtc } from "../server/live/src/time.mjs";
import { admobConfigured, parseReport } from "../server/live/src/admob.mjs";
import { makeLive, T0, DAY } from "./fixtures/live-server-harness.mjs";

test("econ-ref.json oyun kataloğuyla güncel (node scripts/export-econ-ref.mjs)", () => {
  const text = JSON.stringify(buildRef(), null, 1) + "\n";
  assert.equal(readFileSync(OUT, "utf8"), text);
  assert.equal(readFileSync(OUT_MJS, "utf8"), asModule(text));
  const ref = buildRef();
  assert.ok(ref.items.length > 100 && ref.raws.length > 20 && ref.machines.length > 20 && ref.earlyHourlyProfit > 0);
  assert.ok(ref.items.every((p) => p.price > 0 && p.cost > 0));
});

test("yayın saati: Europe/Istanbul 04:00 slotu Intl ile hesaplanır (UTC+3)", () => {
  assert.equal(offsetAt(T0), 3 * 3_600_000);
  assert.equal(zonedToUtc(2026, 12, 10, 4, 0), Date.UTC(2026, 11, 10, 1, 0));
  assert.equal(nextSlot(T0), Date.UTC(2026, 11, 10, 1, 0));
  assert.equal(nextSlot(Date.UTC(2026, 11, 10, 0, 59)), Date.UTC(2026, 11, 10, 1, 0));
  assert.equal(nextSlot(Date.UTC(2026, 11, 10, 1, 0)), Date.UTC(2026, 11, 11, 1, 0));
  assert.equal(nextSlot(T0, "23:45"), Date.UTC(2026, 11, 9, 20, 45));
  assert.equal(nextSlot(T0, "geçersiz"), Date.UTC(2026, 11, 10, 1, 0), "geçersiz ayar → varsayılan 04:00");
});

const REPORT = [
  { header: { dateRange: {} } },
  { row: { dimensionValues: { DATE: { value: "20261208" } }, metricValues: { ESTIMATED_EARNINGS: { microsValue: "1234567" }, IMPRESSIONS: { integerValue: "40" }, AD_REQUESTS: { integerValue: "90" }, MATCHED_REQUESTS: { integerValue: "80" } } } },
  { footer: { matchingRowCount: "1" } },
];
const ADMOB_ENV = { ADMOB_CLIENT_ID: "cid", ADMOB_CLIENT_SECRET: "csecret", ADMOB_REFRESH_TOKEN: "rtoken-secret", ADMOB_PUBLISHER_ID: "pub-123" };
const mockFetch = (calls, { fail = false } = {}) => async (url, opts = {}) => {
  calls.push({ url: String(url), opts });
  if (String(url).startsWith("https://oauth2.googleapis.com/token")) return new Response(JSON.stringify({ access_token: "acc-token" }), { status: 200 });
  if (fail) return new Response("{}", { status: 403 });
  return new Response(JSON.stringify(REPORT), { status: 200 });
};

test("AdMob: gizli değerler yoksa hiçbir şey yapılmaz ve connected:false", async () => {
  const live = makeLive();
  const calls = [];
  const out = await live.cron({ fetch: mockFetch(calls) });
  assert.equal(out.admob, "skipped");
  assert.equal(calls.length, 0);
  assert.equal(live.count("SELECT COUNT(*) n FROM admob_daily"), 0);
  assert.equal(admobConfigured({ ADMOB_CLIENT_ID: "x" }), false);
  assert.deepEqual((await live.admin("GET", "/api/stats")).body.admob, { connected: false });
});

test("AdMob (sahte fetch): dünü admob_daily'ye yazar, günde bir kez; stats connected:true", async () => {
  const live = makeLive({ env: ADMOB_ENV });
  const calls = [];
  const out = await live.cron({ fetch: mockFetch(calls) });
  assert.equal(out.admob, "ok");
  const report = calls.find((c) => c.url.includes("networkReport:generate"));
  assert.ok(report.url.includes("/accounts/pub-123/"));
  assert.equal(report.opts.headers.authorization, "Bearer acc-token");
  const spec = JSON.parse(report.opts.body).reportSpec;
  assert.deepEqual(spec.dateRange.startDate, { year: 2026, month: 12, day: 6 });
  assert.deepEqual(spec.dateRange.endDate, { year: 2026, month: 12, day: 8 });
  assert.deepEqual(spec.metrics, ["ESTIMATED_EARNINGS", "IMPRESSIONS", "AD_REQUESTS", "MATCHED_REQUESTS"]);
  assert.deepEqual({ ...live.sqlite.prepare("SELECT day,earnings_micros e,impressions i,requests r,matched m FROM admob_daily WHERE day='2026-12-08'").get() }, { day: "2026-12-08", e: 1234567, i: 40, r: 90, m: 80 });
  assert.equal((await live.cron({ fetch: mockFetch(calls) })).admob, "skipped");
  assert.equal(calls.filter((c) => c.url.includes("networkReport")).length, 1);
  const s = (await live.admin("GET", "/api/stats")).body;
  assert.equal(s.admob.connected, true);
  assert.deepEqual(s.admob.days[0], { day: "2026-12-08", earnings_micros: 1234567, impressions: 40, requests: 90, matched: 80, currency: null });
  assert.equal(s.admob.days.length, 3);
  const logs = JSON.stringify(live.sqlite.prepare("SELECT * FROM audit_log").all()) + JSON.stringify(live.sqlite.prepare("SELECT * FROM publish_runs").all());
  assert.ok(!logs.includes("rtoken-secret") && !logs.includes("csecret") && !logs.includes("acc-token"), "gizli değer günlüğe girmez");
  assert.equal(parseReport(REPORT).impressions, 40);
});

test("AdMob hatası kayda geçer, connected:false kalır, sonraki çalıştırma yeniden dener", async () => {
  const live = makeLive({ env: ADMOB_ENV });
  assert.equal((await live.cron({ fetch: mockFetch([], { fail: true }) })).admob, "error");
  assert.equal(live.count("SELECT COUNT(*) n FROM admob_daily"), 0);
  assert.ok(live.sqlite.prepare("SELECT result FROM publish_runs").all().some((r) => r.result === "admob_error"));
  assert.equal((await live.cron({ fetch: mockFetch([]) })).admob, "ok");
  assert.equal(DAY, 86_400_000);
});

test("panel statik varlıkları ASSETS ile sunulur; bilinmeyen API yolu 404; CORS yok", async () => {
  const live = makeLive({ env: { ASSETS: { fetch: async () => new Response("<h1>panel</h1>", { headers: { "content-type": "text/html" } }) } } });
  const r = await live.req("GET", "/");
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("x-content-type-options"), "nosniff");
  assert.equal((await live.api("GET", "/api/yok")).status, 404);
  assert.equal((await live.api("GET", "/v1/yok")).status, 404);
  assert.equal((await live.req("OPTIONS", "/api/heartbeat")).headers.get("access-control-allow-origin"), null);
});

test("stats önbelleği: TTL içinde ikinci istek D1'e gitmez", async () => {
  const live = makeLive({ env: { STATS_TTL_S: 30 } });
  await live.admin("GET", "/api/stats?range=7");
  const n = live.db.stats.queries;
  await live.viewer("GET", "/api/stats?range=7");
  assert.equal(live.db.stats.queries, n);
  live.state.now += 31_000;
  await live.viewer("GET", "/api/stats?range=7");
  assert.ok(live.db.stats.queries > n);
  assert.equal((await live.api("GET", "/api/stats?range=7")).status, 401, "önbellek yetkiyi atlamaz");
});

// LIVE CONTROL CENTER maliyet düzeni: ETag/304, indeksler, yavaş önbellek, ölçüm modu, ingest yazım tabanı.
import test from "node:test";
import assert from "node:assert/strict";
import { makeLive, hbV2, T0 } from "./fixtures/live-server-harness.mjs";

const hb = (live, body) => live.api("POST", "/api/heartbeat", { body });
const dimsQueries = (live) => live.db.stats.log.filter((l) => /FROM daily_dims/.test(l.sql)).length;
const plan = (live, sql, ...args) => live.sqlite.prepare("EXPLAIN QUERY PLAN " + sql).all(...args).map((r) => r.detail).join(" | ");

test("GET panel okumaları ETag döner; If-None-Match eşleşirse 304 ve gövde yok", async () => {
  const live = makeLive();
  const token = await live.register();
  await hb(live, hbV2(token, { events: [{ seq: 1, at: T0, type: "milestone", detail: "x" }] }));
  for (const path of ["/api/events", "/api/stats?range=7", "/api/admin/liveops", "/api/admin/audit", "/api/admin/publish-runs", "/api/admin/ota"]) {
    const a = await live.req("GET", path, { key: "admin-test-secret" });
    assert.equal(a.status, 200, path);
    const etag = a.headers.get("etag");
    assert.match(etag, /^"[0-9a-f]{32}"$/, path);
    const b = await live.req("GET", path, { key: "admin-test-secret", headers: { "if-none-match": etag } });
    assert.equal(b.status, 304, path);
    assert.equal(await b.text(), "", path);
    assert.equal(b.headers.get("etag"), etag);
    const c = await live.req("GET", path, { key: "admin-test-secret", headers: { "if-none-match": '"baska"' } });
    assert.equal(c.status, 200, path);
  }
  assert.equal((await live.req("GET", "/api/events", { headers: { "if-none-match": '"x"' } })).status, 401, "yetki ETag'den önce");
});

test("ETag içerik değişince değişir (yeni olay → events yanıtı 200)", async () => {
  const live = makeLive();
  const token = await live.register();
  await hb(live, hbV2(token, { events: [{ seq: 1, at: T0, type: "milestone", detail: "a" }] }));
  const first = await live.req("GET", "/api/events", { key: "admin-test-secret" });
  live.state.now += 61_000;
  await hb(live, hbV2(token, { events: [{ seq: 2, at: T0 + 1000, type: "milestone", detail: "b" }] }));
  const again = await live.req("GET", "/api/events", { key: "admin-test-secret", headers: { "if-none-match": first.headers.get("etag") } });
  assert.equal(again.status, 200);
  assert.equal((await again.json()).events.length, 2);
});

test("indeksler: daily_dims'te fazladan indeks yok; ORDER BY at DESC,id DESC sorguları indeksle okunur", () => {
  const live = makeLive();
  const idx = live.sqlite.prepare("SELECT name FROM sqlite_master WHERE type='index'").all().map((r) => r.name);
  assert.ok(!idx.includes("idx_daily_dims_kind"), "dims indeksi her yeni satırda ek yazım harcar");
  assert.match(plan(live, "SELECT at,version,result FROM publish_runs ORDER BY at DESC,id DESC LIMIT 1"), /idx_publish_runs_at_id/);
  assert.match(plan(live, "SELECT at,role,action,target,detail FROM audit_log ORDER BY at DESC,id DESC LIMIT ?", 100), /idx_audit_at_id/);
  assert.match(plan(live, "SELECT at,channel FROM ota_releases ORDER BY at DESC,id DESC LIMIT 50"), /idx_ota_at_id/);
  assert.match(plan(live, "SELECT at,type,detail,app,platform FROM events WHERE at<? ORDER BY at DESC LIMIT ?", 1, 50), /idx_events_at/);
  assert.doesNotMatch(plan(live, "SELECT kind,key,SUM(value) AS value FROM daily_dims WHERE day IN (?) GROUP BY kind,key", 1), /idx_daily_dims_kind/);
});

test("yavaş önbellek: payload süresi dolunca sayaçlar canlı, pahalı dims taraması yeniden yapılmaz", async () => {
  const live = makeLive({ env: { STATS_TTL_S: 5, STATS_SLOW_TTL_S: 300 } });
  const token = await live.register();
  await hb(live, hbV2(token, { dims: { produce: { a: 1 } } }));
  const s1 = (await live.admin("GET", "/api/stats?range=7")).body;
  assert.deepEqual(s1.top.produce, [{ key: "a", value: 1 }]);
  const n1 = dimsQueries(live);
  assert.equal(n1, 1);
  // Yeni oyuncu + dims değişimi; payload süresi doldu ama dims 300 sn içinde.
  const t2 = await live.register();
  live.state.now += 6_000;
  await hb(live, hbV2(t2, { dims: { produce: { a: 5, b: 2 } } }));
  const s2 = (await live.admin("GET", "/api/stats?range=7")).body;
  assert.equal(s2.today.installations, 2, "sayaçlar canlı");
  assert.equal(dimsQueries(live), n1, "dims taraması önbellekten");
  assert.deepEqual(s2.top.produce, [{ key: "a", value: 1 }], "liste en çok slow TTL kadar eski");
  live.state.now += 301_000;
  const s3 = (await live.admin("GET", "/api/stats?range=7")).body;
  assert.equal(dimsQueries(live), n1 + 1);
  assert.deepEqual(s3.top.produce, [{ key: "a", value: 6 }, { key: "b", value: 2 }]);
});

test("STATS_TTL_S=0: hiçbir önbellek yok, dims her istekte canlı", async () => {
  const live = makeLive();
  const token = await live.register();
  await hb(live, hbV2(token, { dims: { produce: { a: 1 } } }));
  await live.admin("GET", "/api/stats?range=7");
  await live.admin("GET", "/api/stats?range=7");
  assert.equal(dimsQueries(live), 2);
});

test("ölçüm modu kapalıyken X-D1-Rows başlığı ve sahte saat yok; açıkken satır sayaçları döner", async () => {
  const live = makeLive();
  const off = await live.req("GET", "/api/health", { headers: { "x-measure-now": "1" } });
  assert.equal(off.headers.get("x-d1-rows"), null);
  const on = makeLive({ env: { MEASURE: "1" } });
  const token = await on.register();
  const r = await on.req("POST", "/api/heartbeat", { body: hbV2(token, { dims: { produce: { a: 1 } } }) });
  assert.equal(r.status, 200);
  assert.match(r.headers.get("x-d1-rows"), /^read=\d+;written=\d+;stmts=\d+$/);
  assert.ok(JSON.parse(r.headers.get("x-d1-detail")), "ifade başına döküm");
  // Sahte saat başlığı yalnız ölçüm modunda dikkate alınır.
  const reg = await on.req("POST", "/api/register", { headers: { "x-measure-now": String(T0 + 3 * 86_400_000) } });
  assert.equal((await reg.json()).day, Math.floor((T0 + 3 * 86_400_000) / 86_400_000));
  const off2 = await live.req("POST", "/api/register", { headers: { "x-measure-now": String(T0 + 3 * 86_400_000) } });
  assert.equal((await off2.json()).day, Math.floor(T0 / 86_400_000));
});

test("ingest yazım tabanı: değişmeyen saatlik varlık ve aynı değerli dims ek satır yazmaz", async () => {
  const live = makeLive();
  const token = await live.register();
  const body = (n) => hbV2(token, { counts: { production_started: n }, dims: { produce: { a: 3 } } });
  await hb(live, body(1));
  const base = live.changes();
  live.state.now += 70_000;
  await hb(live, body(2)); // aynı saat, aynı dims değeri
  assert.equal(live.changes() - base, 1, "yalnız daily_activity satırı güncellenir");
});

test("forget: saatlik varlık satırları silinir ve silme tüm günü taramaz (anahtar araması)", async () => {
  const live = makeLive();
  const token = await live.register();
  const other = await live.register();
  await hb(live, hbV2(token));
  await hb(live, hbV2(other));
  assert.equal(live.count("SELECT COUNT(*) n FROM hourly_presence"), 2);
  const hours = Array.from({ length: 24 }, (_, h) => h).join(",");
  const p = plan(live, "DELETE FROM hourly_presence WHERE day=? AND hour IN (" + hours + ") AND id=?", 1, "x");
  assert.match(p, /SEARCH hourly_presence/);
  assert.doesNotMatch(p, /SCAN/);
  const r = await live.api("POST", "/api/forget", { body: { token } });
  assert.equal(r.status, 200);
  assert.equal(live.count("SELECT COUNT(*) n FROM hourly_presence"), 1, "yalnız bu oyuncunun satırı silinir");
  assert.equal(live.count("SELECT COUNT(*) n FROM daily_activity"), 1);
});

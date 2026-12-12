import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { makeLive, METRICS_V1, zeroCounts, hbV2, T0, DAY, KEYS, applyMigrations, legacySchema } from "./fixtures/live-server-harness.mjs";

const day = Math.floor(T0 / DAY);
const hb = (live, body) => live.api("POST", "/api/heartbeat", { body });

test("migrations: mevcut daily_activity tablosu ve verisi bozulmadan v2 şemasına geçer", () => {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(legacySchema());
  sqlite.prepare("INSERT INTO daily_activity(day,id,last_seen,production_started) VALUES (1,'old',5,9)").run();
  applyMigrations(sqlite);
  assert.deepEqual({ ...sqlite.prepare("SELECT production_started p, ad_load a, app FROM daily_activity").get() }, { p: 9, a: 0, app: null });
  const tables = sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((r) => r.name);
  for (const t of ["daily_dims", "hourly_presence", "events", "config_versions", "config_active", "settings", "audit_log", "publish_runs", "ota_releases", "admob_daily"]) assert.ok(tables.includes(t), t);
});

test("v1 ve v2 heartbeat: ctx, dims, olaylar, saatlik varlık yazılır; stats gerçek alanları döndürür", async () => {
  const live = makeLive();
  const token = await live.register();
  const v1 = await hb(live, { token, counts: zeroCounts(METRICS_V1, { production_started: 2 }) });
  assert.equal(v1.status, 200);
  live.state.now += 61_000;
  const v2 = await hb(live, hbV2(token, {
    counts: { production_started: 5, ad_show: 3, ad_reward: 2, config_applied: 1 },
    dims: { produce: { "ahsap-kaplama": 4 }, earn: { ad: 300000 }, err: { e1: 2 } },
    events: [{ seq: 1, at: T0 + 1000, type: "milestone", detail: "ilk satis" }],
  }));
  assert.equal(v2.status, 200);
  const s = (await live.admin("GET", "/api/stats?range=1")).body;
  assert.equal(s.online, 1);
  assert.equal(s.today.installations, 1);
  assert.equal(s.today.production_started, 5);
  assert.equal(s.ads.show, 3);
  assert.deepEqual(s.top.produce, [{ key: "ahsap-kaplama", value: 4 }]);
  assert.deepEqual(s.econ.earn, [{ key: "ad", value: 300000 }]);
  assert.equal(s.ads.reward_virtual_kurus, 300000);
  assert.deepEqual(s.versions, [{ app: "1.2.1", platform: "ios", players: 1 }]);
  assert.deepEqual(s.errors, [{ code: "e1", count: 2 }]);
  assert.deepEqual(s.hourly, [{ day, hour: 12, players: 1 }]);
  assert.equal(s.progress[0].level, 3);
  assert.equal(s.cash[0].bucket, 4);
  assert.equal(s.updates[0].update, "embedded");
  const ev = (await live.admin("GET", "/api/events")).body.events;
  assert.deepEqual(ev, [{ at: T0 + 1000, type: "milestone", detail: "ilk satis", app: null, platform: "ios" }]);
  assert.ok(!JSON.stringify(ev).includes(token.split(".")[1]), "kimlik dönmez");
});

test("60 sn yazım tabanı ve değişmeyen dims yazılmaz", async () => {
  const live = makeLive();
  const token = await live.register();
  const body = (n) => hbV2(token, { counts: { production_started: n }, dims: { produce: { a: n } } });
  await hb(live, body(1));
  live.state.now += 30_000;
  await hb(live, body(2)); // 60 sn'den sık: yok sayılır
  assert.equal(live.count("SELECT value n FROM daily_dims WHERE key='a'"), 1);
  assert.equal(live.count("SELECT production_started n FROM daily_activity"), 1);
  live.state.now += 40_000;
  await hb(live, body(2));
  assert.equal(live.count("SELECT value n FROM daily_dims WHERE key='a'"), 2);
  live.state.now += 70_000;
  const before = live.changes();
  await hb(live, body(2)); // aynı değerler: dims satırı yazılmaz, yalnız etkinlik satırı güncellenir
  assert.equal(live.changes() - before, 1);
  assert.equal(live.count("SELECT COUNT(*) n FROM daily_dims"), 1);
});

test("sıkı doğrulama: geçersiz gövde, boyut, sayılar, ctx, dims, olaylar", async () => {
  const live = makeLive();
  const token = await live.register();
  const bad = async (body, status = 400) => assert.equal((await hb(live, body)).status, status, JSON.stringify(body).slice(0, 120));
  assert.equal((await live.api("POST", "/api/heartbeat", { raw: "{nope" })).status, 400);
  assert.equal((await live.api("POST", "/api/heartbeat", { raw: JSON.stringify({ token, pad: "x".repeat(9000) }) })).status, 413);
  await bad({ token, counts: zeroCounts(METRICS_V1, { played_seconds: 86401 }) });
  await bad({ token, counts: zeroCounts(METRICS_V1, { sale_completed: -1 }) });
  await bad({ token, counts: zeroCounts(METRICS_V1, { sale_completed: 1.5 }) });
  await bad({ token, counts: { production_started: 1 } });
  await bad({ ...hbV2(token), v: 3 });
  await bad({ ...hbV2(token), extra: 1 });
  await bad(hbV2(token, { counts: { ad_load: 1e6 + 1 } }));
  await bad(hbV2(token, { ctx: { platform: "web" } }));
  await bad(hbV2(token, { ctx: { cash: 16 } }));
  await bad(hbV2(token, { ctx: { update: "XYZ" } }));
  await bad(hbV2(token, { dims: { produce: { "Bad Key": 1 } } }));
  await bad(hbV2(token, { dims: { produce: { a: -1 } } }));
  await bad(hbV2(token, { dims: { unknown: { a: 1 } } }));
  await bad(hbV2(token, { dims: { produce: Object.fromEntries(Array.from({ length: 41 }, (_, i) => ["k" + i, 1])) } }));
  await bad(hbV2(token, { dims: { earn: { a: 1e13 + 1 } } }));
  await bad(hbV2(token, { events: Array.from({ length: 21 }, (_, i) => ({ seq: i + 1, at: T0, type: "error" })) }));
  await bad(hbV2(token, { events: [{ seq: 1, at: T0, type: "hack" }] }));
  await bad(hbV2(token, { events: [{ seq: 1, at: T0, type: "error", detail: "x".repeat(81) }] }));
  assert.equal((await hb(live, hbV2(token.slice(0, -1) + (token.endsWith("0") ? "1" : "0")))).status, 409);
  assert.equal((await hb(live, hbV2("kotu"))).status, 409);
  assert.equal(live.count("SELECT COUNT(*) n FROM daily_activity"), 0);
  assert.equal((await hb(live, hbV2(token))).status, 200);
});

test("yinelenen olaylar (gün,kimlik,seq) yok sayılır; geçmiş/gelecek saat kırpılır", async () => {
  const live = makeLive();
  const token = await live.register();
  const e = (seq, type, at = T0) => ({ seq, at, type, detail: "d" + seq });
  await hb(live, hbV2(token, { events: [e(1, "error"), e(2, "milestone", 5)] }));
  live.state.now += 61_000;
  await hb(live, hbV2(token, { events: [e(1, "ad_fail"), e(3, "ad_reward", T0 + 10 * DAY)] }));
  const rows = live.sqlite.prepare("SELECT seq,type,at FROM events ORDER BY seq").all();
  assert.deepEqual(rows.map((r) => [r.seq, r.type]), [[1, "error"], [2, "milestone"], [3, "ad_reward"]]);
  assert.ok(rows[1].at >= T0 - 3 * DAY && rows[2].at <= live.state.now + 5 * 60_000);
});

test("forget: bugünkü kimliğe ait bütün satırlar silinir", async () => {
  const live = makeLive();
  const a = await live.register(), b = await live.register();
  for (const t of [a, b]) await hb(live, hbV2(t, { dims: { produce: { x: 1 } }, events: [{ seq: 1, at: T0, type: "error" }] }));
  assert.equal((await live.api("POST", "/api/forget", { body: { token: a } })).status, 200);
  for (const t of ["daily_activity", "daily_dims", "hourly_presence", "events"]) assert.equal(live.count("SELECT COUNT(*) n FROM " + t), t === "daily_dims" ? 1 : 1, t);
  assert.equal((await live.api("POST", "/api/forget", { body: { token: "x" } })).status, 409);
});

test("yetki: anahtarsız 401, izleyici yazamaz 403, istemci belirteci ve yanlış anahtar geçmez", async () => {
  const live = makeLive();
  const token = await live.register();
  assert.equal((await live.api("GET", "/api/stats")).status, 401);
  assert.equal((await live.api("GET", "/api/stats", { key: token })).status, 401);
  assert.equal((await live.api("GET", "/api/stats", { key: "yanlis-anahtar-xx" })).status, 401);
  assert.equal((await live.viewer("GET", "/api/admin/me")).body.role, "viewer");
  assert.equal((await live.admin("GET", "/api/admin/me")).body.role, "admin");
  assert.equal((await live.viewer("GET", "/api/stats")).status, 200);
  for (const [m, p, b] of [["POST", "/api/admin/liveops/drafts", { config: {} }], ["POST", "/api/admin/liveops/rollback", { confirm: "GERİ AL" }], ["PUT", "/api/admin/settings", { publishTime: "05:00" }], ["POST", "/api/admin/ota", {}], ["POST", "/api/admin/liveops/drafts/1/cancel"]])
    assert.equal((await live.viewer(m, p, b)).status, 403, p);
  // Yönetici anahtarı istemci uç noktalarında özel yetki vermez; panel yolu yalnız anahtar ister.
  assert.equal((await live.api("POST", "/api/heartbeat", { key: KEYS.ADMIN_KEY, body: hbV2("kotu") })).status, 409);
  const res = await live.req("GET", "/api/stats", { key: KEYS.VIEWER_KEY });
  assert.equal(res.headers.get("access-control-allow-origin"), null, "CORS yok");
  assert.equal(res.headers.get("x-content-type-options"), "nosniff");
  assert.equal(res.headers.get("cache-control"), "no-store");
  assert.ok(res.headers.get("content-security-policy"));
});

test("hız sınırı: başarısız kimlik denemeleri ve istemci uç noktaları 429 döner", async () => {
  const live = makeLive();
  const codes = [];
  for (let i = 0; i < 7; i++) codes.push((await live.api("GET", "/api/stats", { key: "yanlis-anahtar-" + i })).status);
  assert.deepEqual(codes, [401, 401, 401, 401, 401, 429, 429]);
  assert.equal((await live.admin("GET", "/api/admin/me")).status, 200, "doğru anahtar etkilenmez");
  live.env.RATE.blocked = true;
  assert.equal((await live.api("POST", "/api/register")).status, 429);
  assert.equal((await live.api("POST", "/api/heartbeat", { body: {} })).status, 429);
});

test("stats: Türkçe tanımlar var, benzersiz MAU alanı yok, AdMob bağlı değil", async () => {
  const live = makeLive();
  const s = (await live.admin("GET", "/api/stats?range=30")).body;
  assert.match(s.definitions.online, /son 5 dakikada sinyal gönderen \(arka plana geçiş dahil\), analitiğe onay vermiş kurulum/);
  assert.match(s.definitions.totals, /kişi-gün/);
  const text = JSON.stringify(s);
  assert.ok(!/"(mau|wau|unique[A-Za-z]*|churn)"/i.test(text));
  assert.deepEqual(s.admob, { connected: false });
  assert.equal(s.range, 30);
  assert.deepEqual(s.days, []);
  assert.equal(s.totals.personDays, 0);
});

test("stats: 'şu an aktif' yalnız son 5 dakikayı sayar; kişi-gün toplamı ve ortalama", async () => {
  const live = makeLive();
  const t1 = await live.register(), t2 = await live.register();
  await hb(live, hbV2(t1));
  live.state.now += 4 * 60_000;
  await hb(live, hbV2(t2));
  assert.equal((await live.admin("GET", "/api/stats?range=1")).body.online, 2);
  live.state.now += 2 * 60_000;
  const s = (await live.admin("GET", "/api/stats?range=7")).body;
  assert.equal(s.online, 1);
  assert.equal(s.totals.personDays, 2);
  assert.equal(s.totals.dailyAverage, 2);
});

test("health kimliksiz çalışır ve gizli veri içermez", async () => {
  const live = makeLive();
  const h = await live.api("GET", "/api/health");
  assert.equal(h.status, 200);
  assert.deepEqual(Object.keys(h.body).sort(), ["activeConfig", "db", "lastCron", "lastPublishRun", "ok", "schema", "service"]);
  assert.equal((await live.api("GET", "/health")).status, 200);
});

const insights = { source: "production", purchase_cancel: 0, purchase_technical: 0 };
test("olay kaynağı ve sürümü kuyruğa aittir, son heartbeat'e veya yinelenen gönderime değil", async () => {
  const live = makeLive(), token = await live.register();
  const send = async (build, events) => {
    assert.equal((await hb(live, hbV2(token, { ctx: { build }, insights, events }))).status, 200);
    live.state.now += 61_000;
  };
  const old = { seq: 1, at: T0 - 1000, type: "sale_completed", source: "testflight", app: "1.1", build: "14", platform: "ios" };
  const current = { seq: 2, at: T0, type: "production_started", source: "production", app: "1.2", build: "16", platform: "ios" };
  await send("16", [old, current, { seq: 3, at: T0, type: "milestone" }]);
  await send("17", [{ ...old, source: "production", build: "17" }]);
  const row = live.sqlite.prepare("SELECT source,build FROM daily_activity").get();
  assert.deepEqual({ ...row }, { source: "mixed", build: "17" });
  const rows = live.sqlite.prepare("SELECT app,build,source FROM events ORDER BY seq").all();
  assert.deepEqual(rows.map((r) => [r.app, r.build, r.source]), [["1.1", "14", "testflight"], ["1.2", "16", "production"], [null, null, null]]);
  // 0006 öncesi satırlardaki app, olay anını kanıtlamaz ve API'de gizlenir.
  live.sqlite.prepare("UPDATE events SET app='1.9' WHERE seq=3").run();
  const { events } = (await live.viewer("GET", "/api/events")).body;
  const legacy = events.find((e) => e.type === "milestone");
  assert.equal(legacy.app, null);
  assert.equal(legacy.build, undefined);
  const sale = events.find((e) => e.type === "sale_completed");
  assert.deepEqual([sale.app, sale.build, sale.source], ["1.1", "14", "testflight"]);
});

test("günlük kaynağı bilinmeyen sayaçlar sonradan production olamaz; zamanlar ilk, adımlar en yüksek değerini tutar", async () => {
  const live = makeLive(), token = await live.register();
  const send = async (extra) => {
    const body = hbV2(token, { counts: { purchase_fail: 4 }, insights: extra });
    assert.equal((await hb(live, body)).status, 200);
    live.state.now += 61_000;
  };
  await send(undefined);
  const row = () => live.sqlite.prepare("SELECT source,purchase_cancel,purchase_technical,cohort_age,first_production_seconds,first_sale_seconds,tutorial_first_step,tutorial_step,tutorial_skip FROM daily_activity").get();
  assert.ok(Object.values(row()).every((v) => v === null));
  await send({ ...insights, purchase_cancel: 2, cohort_age: 0, first_production_seconds: 0, tutorial_first_step: 1, tutorial_step: 6 });
  await send({ ...insights, purchase_technical: 1, cohort_age: 1, first_production_seconds: 5, tutorial_first_step: 2, tutorial_step: 5, tutorial_skip: 5 });
  assert.deepEqual({ ...row() }, { source: "mixed", purchase_cancel: 2, purchase_technical: 1, cohort_age: 0, first_production_seconds: 0, first_sale_seconds: null, tutorial_first_step: 1, tutorial_step: 6, tutorial_skip: 5 });
});

test("geçersiz kaynak, süre, kohort ve çelişkili satın alma ölçümleri yazılmaz", async () => {
  const live = makeLive(), token = await live.register();
  for (const data of [
    { source: "mixed" }, { deviceId: "123" }, { cohort_age: 2 }, { tutorial_step: 14 }, { tutorial_skip: 13 },
    { tutorial_first_step: 3, tutorial_step: 2 }, { tutorial_skip: 4, tutorial_step: 3 },
    { first_production_seconds: -1 }, { first_sale_seconds: 0.5 }, { purchase_cancel: 1, purchase_technical: 1 },
  ]) {
    const body = hbV2(token, { counts: { purchase_fail: 1 }, insights: { ...insights, ...data } });
    assert.equal((await hb(live, body)).status, 400);
  }
  for (const extra of [{ source: "store" }, { build: 14 }, { build: "B".repeat(21) }, { app: "bad version" }, { platform: "web" }]) {
    const events = [{ seq: 1, at: T0, type: "session_start", ...extra }];
    assert.equal((await hb(live, hbV2(token, { events }))).status, 400);
  }
  assert.equal(live.count("SELECT COUNT(*) n FROM daily_activity"), 0);
  const failure = (data) => hbV2(token, { counts: { purchase_fail: 1 }, insights: { ...insights, ...data } });
  await hb(live, failure({ purchase_cancel: 1 }));
  live.state.now += 61_000;
  await hb(live, failure({ purchase_technical: 1 }));
  const row = live.sqlite.prepare("SELECT purchase_cancel,purchase_technical FROM daily_activity").get();
  assert.deepEqual({ ...row }, { purchase_cancel: 1, purchase_technical: 0 });
});

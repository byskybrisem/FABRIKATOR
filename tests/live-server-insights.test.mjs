import test from "node:test";
import assert from "node:assert/strict";
import { makeLive, T0, DAY, hbV2 } from "./fixtures/live-server-harness.mjs";
import { summarizeDay } from "../server/live/src/stats.mjs";

const today = Math.floor(T0 / DAY);
const stats = async (live, source = "all", range = 7) => {
  const r = await live.viewer("GET", "/api/stats?range=" + range + "&source=" + source);
  assert.equal(r.status, 200);
  return r.body;
};
const beat = async (live, token, source, over = {}) => {
  const insights = source ? { source, purchase_cancel: 0, purchase_technical: 0, ...over.insights } : undefined;
  const r = await live.api("POST", "/api/heartbeat", { body: hbV2(token, { ...over, insights }) });
  assert.equal(r.status, 200);
};

test("canlı pencereler oturum sayısını saymaz ve UTC sınırında çift sayım yapmaz", async () => {
  const live = makeLive({ env: { STATS_TTL_S: 30 } });
  const add = live.sqlite.prepare("INSERT INTO daily_activity(day,id,last_seen,session_start) VALUES (?,?,?,9)");
  for (const m of [0, 5, 15, 30, 60, 61]) add.run(today, String(m), T0 - m * 60_000);
  const s = await stats(live);
  assert.deepEqual(s.activity, { 5: 2, 15: 3, 30: 4, 60: 5 });
  assert.equal(s.online, 2);
  assert.equal(s.today.installations, 6);
  assert.equal(s.today.session_start, 54);
  const midnight = (today + 1) * DAY;
  live.state.now = midnight - 1000;
  add.run(today, "old", live.state.now);
  await stats(live);
  live.state.now = midnight + 1000;
  add.run(today + 1, "new", live.state.now);
  const after = await stats(live);
  assert.deepEqual(after.activity, { 5: null, 15: null, 30: null, 60: null });
  assert.equal(after.online, 1);
  assert.equal(after.today.installations, 1);
});

test("gün içinde build değişse de geçmiş olaylar yalnız kendi sürümüne yazılır, eski kayıtlar tahmin edilmez", async () => {
  const live = makeLive();
  const token = await live.register();
  const event = (seq, build, type) => ({ seq, at: live.state.now, type, app: "1.2.1", platform: "ios", build, source: "production" });
  await beat(live, token, "production", { events: [event(1, "18", "session_start")] });
  live.state.now += 61_000;
  await beat(live, token, "production", {
    ctx: { build: "19" },
    events: [event(2, "18", "sale_completed"), event(3, "19", "production_started")],
  });
  live.sqlite.prepare("INSERT INTO events(day,id,seq,at,type,app) VALUES (?,?,?,?,?,?)").run(today, "legacy", 1, T0, "milestone", "1.2.1");
  const s = await stats(live);
  assert.equal(s.builds[0].build, "19");
  assert.deepEqual(s.buildEvents.map((b) => [b.build, b.session_start, b.sale_completed, b.production_started]), [["18", 1, 1, 0], ["19", 0, 0, 1]]);
  assert.equal(s.recentEvents.find((e) => e.type === "milestone").app, null);
  const events = (await live.viewer("GET", "/api/events?source=production")).body.events;
  assert.equal(events.length, 3);
  assert.ok(events.every((e) => !("id" in e) && e.source === "production"));
  assert.equal((await stats(live, "unknown")).buildEvents.length, 0);
});

test("kaynaklar günlük ve özetli istatistiklerde ayrılır, karışık kayıtlar production değildir", async () => {
  const live = makeLive();
  const origins = ["production", "testflight", "developer", undefined];
  for (const [i, source] of origins.entries()) {
    await beat(live, await live.register(), source, {
      counts: { purchase_fail: 3, production_started: i + 1 },
      insights: { purchase_cancel: 1, purchase_technical: 1, first_production_seconds: 42, background_level: 7, tutorial_first_step: 2, tutorial_step: 4, tutorial_skip: 4 },
      dims: { produce: { item: i + 1 } },
      events: source ? [{ seq: 1, at: T0, type: "purchase_cancel", source, app: "1", build: "18" }] : [],
    });
  }
  const mixed = await live.register();
  await beat(live, mixed, "testflight");
  live.state.now += 61_000;
  await beat(live, mixed, "production");
  const prod = await stats(live, "production");
  assert.equal(prod.today.installations, 1);
  assert.equal(prod.hourly[0].players, 1);
  assert.equal(prod.top.produce[0].value, 1);
  assert.equal(prod.purchases.cancel, 1);
  assert.equal(prod.purchases.technical, 1);
  assert.equal(prod.purchases.unknown, 1);
  assert.deepEqual(prod.behavior.backgroundLevels, [{level: 7, players: 1}]);
  assert.equal(prod.behavior.firstProductionSeconds, 42);
  assert.equal(prod.behavior.firstSaleSeconds, null);
  assert.equal(prod.behavior.tutorial[0].reached, 0);
  assert.deepEqual(prod.behavior.tutorial[3], { step: 4, reached: 1, skipped: 1 });
  assert.equal((await stats(live, "mixed")).today.installations, 1);
  const legacy = await stats(live, "unknown");
  assert.equal(legacy.purchases.technical, null);
  assert.equal(legacy.purchases.unknown, 3);
  assert.equal((await stats(live)).today.installations, 5);
  live.state.now += DAY;
  const cases = ["all", "production", "testflight", "developer", "unknown", "mixed"];
  const snapshots = await Promise.all(cases.map((s) => stats(live, s)));
  await summarizeDay(live.env, today);
  for (const [i, source] of cases.entries()) assert.deepEqual(await stats(live, source), snapshots[i], source);
});

test("özet öncesi adaylar ve kaynak filtresi tutma oranı üretmez, D30 yalnız toplu sayılardan hesaplanır", async () => {
  const live = makeLive();
  const add = live.sqlite.prepare("INSERT INTO daily_activity(day,id,last_seen,cohort_age) VALUES (?,?,?,?)");
  for (const age of [1, 3, 7, 30]) {
    const day = today - 1 - age;
    for (let i = 0; i < 4; i++) add.run(day, "d0-" + day + "-" + i, day * DAY + 1, 0);
    await summarizeDay(live.env, day);
    add.run(today - 1, "dn-" + age, T0 - DAY, age);
  }
  assert.ok((await stats(live, "all", 1)).behavior.retention.every((r) => r.rate === null));
  await summarizeDay(live.env, today - 1);
  await live.cron();
  assert.equal(live.count("SELECT COUNT(*) n FROM daily_activity WHERE day < ?", today - 29), 0);
  const rates = (await stats(live, "all", 1)).behavior.retention;
  assert.deepEqual(rates.map((r) => [r.day, r.cohort, r.returned, r.rate]), [1, 3, 7, 30].map((d) => [d, 4, 1, .25]));
  assert.ok((await stats(live, "unknown", 1)).behavior.retention.every((r) => r.rate === null));
  live.state.now += 31 * DAY;
  await live.cron();
  assert.equal(live.count("SELECT COUNT(*) n FROM cohort_totals WHERE day < ?", today - 29), 0);
});

test("kaynak önbelleği ayrıdır, kapsam doğrulanır ve olay akışı dizini kullanır", async () => {
  const live = makeLive({ env: { STATS_TTL_S: 30 } });
  await beat(live, await live.register(), "developer");
  assert.equal((await stats(live, "developer")).today.installations, 1);
  assert.equal((await stats(live, "production")).today.installations, 0);
  const n = live.db.stats.queries;
  await stats(live, "developer");
  assert.equal(live.db.stats.queries, n);
  for (const path of ["/api/stats", "/api/events"]) {
    assert.equal((await live.viewer("GET", path + "?source=invalid")).status, 400);
    assert.equal((await live.api("GET", path + "?source=production")).status, 401);
  }
  const q = live.db.stats.log.find((r) => /FROM events WHERE .*at</.test(r.sql));
  const plan = live.sqlite.prepare("EXPLAIN QUERY PLAN " + q.sql).all(...q.args);
  assert.match(plan[0].detail, /idx_events_source_at/);
});

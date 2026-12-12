import { Buffer } from "node:buffer";
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { LiveAnalytics, makeCtx, cashBucket, dimKey } from "../src/monetization/analytics/live.ts";
import { installErrorHook, observeError, observeAd, observeLiveOps, observeOta, wireLiveTrack } from "../src/monetization/analytics/live-singleton.ts";
import { track } from "../src/monetization/analytics.ts";
import { observeGame } from "../src/monetization/analytics/game-observer.ts";
import { openWorkshop, apply } from "../src/store.ts";
import { makeLive, BASE } from "./fixtures/live-server-harness.mjs";

const settle = async () => { for (let i = 0; i < 30; i++) await new Promise((r) => setImmediate(r)); };
const ctxIn = { app: "1.2.1", build: "18", platform: "ios", channel: "production", runtime: "rt-1", update: null, embedded: true, config: 4, level: 7, cash: 5 };
function fixture(t, { ctx = true, fetchHook } = {}) {
  const live = makeLive();
  t.after(() => live.sqlite.close());
  const local = new DatabaseSync(":memory:");
  t.after(() => local.close());
  const adapter = { execSync: (q) => local.exec(q), getFirstSync: (q, ...a) => local.prepare(q).get(...a), runSync: (q, ...a) => local.prepare(q).run(...a), getAllSync: (q, ...a) => local.prepare(q).all(...a) };
  const calls = [];
  const pending = new Set();
  const fetcher = (url, opts = {}) => {
    calls.push({ url, body: opts.body ? JSON.parse(opts.body) : null });
    const p = (async () => {
      if (fetchHook) { const r = await fetchHook(url, calls); if (r) return r; }
      return live.req(opts.method ?? "GET", url.slice(BASE.length), { raw: opts.body });
    })();
    const done = p.finally(() => pending.delete(done)).catch(() => {});
    pending.add(done);
    return p;
  };
  // Fixed microtask turns are not enough: the server awaits crypto.subtle (thread pool). Wait for in-flight requests.
  const idle = async () => { do { await settle(); await Promise.all([...pending]); } while (pending.size); await settle(); };
  const rows = [];
  const mk = () => new LiveAnalytics({ rows: () => rows, fetcher, url: BASE, now: () => live.state.now, ctx: ctx ? () => makeCtx(ctxIn) : undefined });
  const client = mk();
  client.attach(adapter);
  client.setActive(true);
  const stats = async () => (await live.admin("GET", "/api/stats?range=1")).body;
  const tick = (ms = 120000) => { live.state.now += ms; };
  const hb = () => calls.filter((c) => c.url.endsWith("/api/heartbeat"));
  return { live, local, adapter, calls, client, rows, mk, stats, tick, hb, idle };
}

test("v2: client body passes server validation end to end; stats show product, version, ads, errors", async (t) => {
  const f = fixture(t);
  assert.equal(f.client.setConsent(true), true);
  f.client.dim("produce", "chair", 4);
  f.client.dim("sell", "chair", 2);
  f.client.dim("machine", "workshop", 1);
  f.client.dim("earn", "sell", 120000);
  f.client.dim("spend", "buy", 30000);
  f.client.count("ad_load", 3); f.client.count("ad_load_fail"); f.client.count("ad_show"); f.client.count("ad_reward");
  f.client.count("config_applied");
  f.client.dim("err", "ad_load", 2);
  f.client.event("session_start");
  f.client.event("ad_reward", "cash");
  assert.equal(await f.client.sync(), true);
  const body = f.hb()[0].body;
  assert.equal(body.v, 2);
  assert.deepEqual(body.ctx, ctxIn);
  assert.equal(Object.keys(body.counts).length, 24);
  const s = await f.stats();
  assert.deepEqual(s.top.produce[0], { key: "chair", value: 4 });
  assert.equal(s.top.machine[0].key, "workshop");
  assert.equal(s.econ.earn[0].value, 120000);
  assert.equal(s.ads.load, 3); assert.equal(s.ads.load_fail, 1); assert.equal(s.ads.show, 1); assert.equal(s.ads.reward, 1);
  assert.equal(s.versions[0].app, "1.2.1");
  assert.deepEqual(s.errors[0], { code: "ad_load", count: 2 });
  const ev = (await f.live.viewer("GET", "/api/events?limit=10")).body.events;
  assert.deepEqual(ev.map((e) => e.type).sort(), ["ad_reward", "session_start"]);
});

test("no consent: nothing accumulates or is sent; pre-consent events are not sent", async (t) => {
  const f = fixture(t);
  f.client.count("ad_load"); f.client.dim("produce", "chair"); f.client.event("error", "x");
  assert.equal(await f.client.sync(), false);
  assert.equal(f.calls.length, 0);
  assert.equal(f.local.prepare("SELECT COUNT(*) n FROM analytics_live_state").get().n, 0);
  f.client.setConsent(true);
  assert.equal(await f.client.sync(), true);
  const b = f.hb()[0].body;
  assert.deepEqual(b.events, []); assert.deepEqual(b.dims, {}); assert.equal(b.counts.ad_load, 0);
  f.client.setConsent(false);
  await f.idle();
  f.client.count("ad_load"); f.client.event("error", "y"); f.client.flush();
  const saved = JSON.parse(f.local.prepare("SELECT body FROM analytics_live_state WHERE id=1").get().body);
  assert.equal(saved.consent, false); assert.deepEqual(saved.queue, []); assert.equal(saved.extra.ad_load, 0);
});

test("only changed dims are sent; event seq is persistent and never duplicated across retries", async (t) => {
  let fail = false;
  const f = fixture(t, { fetchHook: async (url) => (fail && url.endsWith("/api/heartbeat") ? new Response("{}", { status: 500 }) : null) });
  f.client.setConsent(true);
  f.client.dim("produce", "chair", 2); f.client.dim("produce", "table", 1);
  f.client.event("milestone", "a");
  assert.equal(await f.client.sync(), true);
  assert.deepEqual(f.hb()[0].body.dims.produce, { chair: 2, table: 1 });
  assert.equal(await f.client.sync(), false, "server ignores <60 s writes: client waits");
  f.tick();
  f.client.dim("produce", "chair", 1);
  f.client.event("milestone", "b");
  fail = true;
  assert.equal(await f.client.sync(), false);
  fail = false; f.tick();
  assert.equal(await f.client.sync(), true);
  const sent = f.hb();
  assert.deepEqual(sent[1].body.dims.produce, { chair: 3 });
  assert.deepEqual(sent[1].body.events.map((e) => e.seq), [2]);
  assert.deepEqual(sent[2].body.events.map((e) => e.seq), [2]);
  assert.equal(f.live.count("SELECT COUNT(*) n FROM events"), 2);
  // Yeniden başlatma: seq kalıcıdır; gün değişince sıfırlanır.
  const again = f.mk(); again.attach(f.adapter); again.setActive(true);
  again.event("milestone", "c");
  assert.equal(await again.sync(), false, "reopening does not bypass the heartbeat interval");
  f.tick();
  assert.equal(await again.sync(), true);
  assert.deepEqual(f.hb().at(-1).body.events.map((e) => e.seq), [3]);
  f.tick(86400000);
  again.event("milestone", "d");
  assert.equal(await again.sync(), true);
  assert.deepEqual(f.hb().at(-1).body.events.map((e) => e.seq), [1]);
  assert.deepEqual(f.hb().at(-1).body.dims, {});
});

test("maps keep the 40 largest keys; invalid keys are dropped; detail is capped", async (t) => {
  const f = fixture(t);
  f.client.setConsent(true);
  for (let i = 0; i < 45; i++) f.client.dim("produce", "p" + i, i + 1);
  f.client.dim("produce", "!!!", 5); f.client.dim("produce", 42, 5);
  f.client.event("error", "é".repeat(200) + "\n");
  assert.equal(await f.client.sync(), true);
  const b = f.hb()[0].body;
  assert.equal(Object.keys(b.dims.produce).length, 40);
  assert.ok(!("p0" in b.dims.produce) && "p44" in b.dims.produce);
  assert.ok(b.events[0].detail.length <= 80);
  assert.equal(dimKey("Ürün Adı"), "r_n_ad_");
  assert.equal(dimKey("_x"), "x");
});

test("revoking consent: forget call deletes server rows and clears local state; failed forget retried once next launch", async (t) => {
  const f = fixture(t);
  f.client.setConsent(true);
  f.client.dim("produce", "chair", 1); f.client.event("session_start");
  assert.equal(await f.client.sync(), true);
  assert.equal(f.live.count("SELECT COUNT(*) n FROM daily_activity"), 1);
  f.client.setConsent(false);
  await f.idle();
  const forgot = f.calls.filter((c) => c.url.endsWith("/api/forget"));
  assert.equal(forgot.length, 1);
  assert.match(forgot[0].body.token, /^\d{5}\./);
  assert.equal(f.live.count("SELECT COUNT(*) n FROM daily_activity"), 0);
  assert.equal(f.live.count("SELECT COUNT(*) n FROM events"), 0);
  const saved = JSON.parse(f.local.prepare("SELECT body FROM analytics_live_state WHERE id=1").get().body);
  assert.equal(saved.token, ""); assert.equal(saved.forget, ""); assert.deepEqual(saved.queue, []); assert.deepEqual(saved.dims.produce, {});
});

test("failed forget is retried once on next launch, then dropped", async (t) => {
  let down = true;
  const f = fixture(t, { fetchHook: async (url) => { if (down && url.endsWith("/api/forget")) throw new Error("offline"); return null; } });
  f.client.setConsent(true);
  assert.equal(await f.client.sync(), true);
  f.client.setConsent(false);
  await f.idle();
  const n = () => f.calls.filter((c) => c.url.endsWith("/api/forget")).length;
  assert.equal(n(), 1);
  const second = f.mk(); second.attach(f.adapter);
  await f.idle();
  assert.equal(n(), 2);
  const third = f.mk(); third.attach(f.adapter);
  await f.idle();
  assert.equal(n(), 2, "dropped after the retry");
  down = false;
});

test("409 renews the token and the retry succeeds; dims are resent for the new identity", async (t) => {
  let first = true;
  const f = fixture(t, { fetchHook: async (url) => { if (first && url.endsWith("/api/heartbeat")) { first = false; return new Response("{}", { status: 409 }); } return null; } });
  f.client.setConsent(true);
  f.client.dim("produce", "chair", 2);
  assert.equal(await f.client.sync(), false);
  assert.equal(await f.client.sync(), true);
  assert.equal(f.calls.filter((c) => c.url.endsWith("/api/register")).length, 2);
  assert.deepEqual(f.hb().at(-1).body.dims.produce, { chair: 2 });
});

test("network errors never throw and do not affect the game", async (t) => {
  const f = fixture(t, { fetchHook: async () => { throw new Error("offline"); } });
  f.client.setConsent(true);
  assert.doesNotThrow(() => { f.client.count("ad_load"); f.client.dim("err", "x"); f.client.event("error", "x"); });
  assert.equal(await f.client.sync(), false);
  assert.equal(await f.client.sync({ background: true }), false);
});

test("background sync completes after the app is deactivated", async (t) => {
  const f = fixture(t);
  f.client.setConsent(true);
  f.client.dim("produce", "chair", 1);
  f.client.setActive(false);
  assert.equal(await f.client.sync({ background: true }), true);
  assert.equal(f.hb().length, 1);
  assert.equal(await f.client.sync(), false, "foreground sync needs the app to be active");
});

test("without a context provider the client falls back to the v1 body", async (t) => {
  const f = fixture(t, { ctx: false });
  f.client.setConsent(true);
  assert.equal(await f.client.sync(), true);
  assert.equal(f.hb()[0].body.v, undefined);
  assert.equal(Object.keys(f.hb()[0].body.counts).length, 15);
});

test("global error hook chains the previous handler and never reports message or stack", async (t) => {
  const f = fixture(t);
  f.client.setConsent(true);
  const calls = [];
  let handler = (e, fatal) => calls.push([e, fatal]);
  const eu = { getGlobalHandler: () => handler, setGlobalHandler: (h) => { handler = h; } };
  const prev = handler;
  const off = installErrorHook(f.client, eu);
  const err = new TypeError("boom at /Users/secret/app.js:10");
  err.stack = "TypeError: boom\n    at /Users/secret/app.js:10:5";
  handler(err, true);
  assert.deepEqual(calls, [[err, true]]);
  assert.equal(await f.client.sync(), true);
  const body = JSON.stringify(f.hb()[0].body);
  assert.ok(!body.includes("secret") && !body.includes("boom") && !body.includes("app.js"));
  const b = f.hb()[0].body;
  assert.equal(b.counts.error_count, 1);
  assert.deepEqual(b.dims.err, { fatal_typeerror: 1 });
  assert.equal(b.events[0].type, "error"); assert.equal(b.events[0].detail, "fatal TypeError");
  off();
  assert.equal(handler, prev);
  const throwing = { getGlobalHandler: () => undefined, setGlobalHandler: (h) => { throwing.h = h; } };
  installErrorHook({ count() { throw new Error("x"); }, dim() {}, event() {} }, throwing);
  assert.doesNotThrow(() => throwing.h(new Error("e"), false));
});

test("observers: track tap, ads, liveops, ota feed counts and events", async (t) => {
  const f = fixture(t);
  f.client.setConsent(true);
  const off = wireLiveTrack(f.client);
  t.after(off);
  track("ad_offer_start", { placement: "cash" }); track("ad_offer_complete", { placement: "cash" });
  track("purchase_fail", { product: "cash_s", reason: "network-error" });
  track("purchase_complete", { product: "cash_s" });
  observeAd({ kind: "load" }, f.client); observeAd({ kind: "load_fail" }, f.client); observeAd({ kind: "show_fail", code: "dismissed" }, f.client);
  observeLiveOps({ status: "applied", version: 3 }, f.client); observeLiveOps({ status: "rejected", version: 3, errors: ["bad"] }, f.client);
  observeLiveOps({ status: "offline", version: 3 }, f.client);
  const down = { kind: "downloaded" }; observeOta(down, f.client); observeOta(down, f.client);
  observeOta({ kind: "error", code: "TIMEOUT" }, f.client); observeOta({ kind: "emergency" }, f.client);
  observeError(new RangeError("x"), false, f.client);
  assert.equal(await f.client.sync(), true);
  const c = f.hb()[0].body.counts;
  assert.deepEqual([c.ad_show, c.ad_reward, c.ad_load, c.ad_load_fail, c.config_applied, c.config_rejected, c.ota_downloaded, c.ota_error, c.error_count], [1, 1, 1, 1, 1, 1, 1, 2, 1]);
  const types = f.hb()[0].body.events.map((e) => e.type);
  for (const x of ["ad_reward", "purchase_technical", "purchase_complete", "ad_fail", "config_applied", "config_rejected", "ota_downloaded", "ota_error", "error"]) assert.ok(types.includes(x), x);
});

test("game observer derives produce/sell/machine/earn/spend from state diffs without touching the game", (t) => {
  const sql = new DatabaseSync(":memory:");
  t.after(() => sql.close());
  const d = { execSync: (q) => sql.exec(q), getFirstSync: (q) => sql.prepare(q).get(), getAllSync: (q) => sql.prepare(q).all(), runSync: (q, ...a) => sql.prepare(q).run(...a) };
  const seen = { dims: [], events: [] };
  const sink = { dim: (k, key, n) => seen.dims.push([k, key, n]), event: (ty, de) => seen.events.push([ty, de]) };
  let g = openWorkshop(d, 0);
  let prev = g;
  g = apply(d, "buy", g.rev, 1); observeGame(prev, g, "buy", sink); prev = g;
  g = apply(d, "assign", g.rev, 2); observeGame(prev, g, "assign", sink); prev = g;
  g = apply(d, "start", g.rev, 3); observeGame(prev, g, "start", sink);
  assert.ok(seen.dims.some(([k, key]) => k === "produce" && key === "chair"));
  assert.ok(seen.dims.some(([k, key]) => k === "machine" && key === "workshop"));
  assert.ok(seen.dims.some(([k, key]) => k === "spend" && key === "buy"));
  const frozen = JSON.stringify(g);
  observeGame(g, g, "x", sink);
  observeGame(null, g, "x", sink);
  assert.equal(JSON.stringify(g), frozen);
});

test("context sanitation and cash bucket", () => {
  assert.equal(cashBucket(0), 0); assert.equal(cashBucket(99999), 2); assert.equal(cashBucket(100000), 3); assert.equal(cashBucket(1e30), 15);
  assert.equal(makeCtx({ ...ctxIn, platform: "web" }), null);
  assert.equal(makeCtx({ ...ctxIn, update: "xyz" }), null);
  assert.equal(makeCtx({ ...ctxIn, channel: "Production" }).channel, "production");
  assert.equal(makeCtx({ ...ctxIn, level: 500, config: -3 }).level, 100);
  assert.equal(makeCtx({ ...ctxIn, runtime: null }).runtime, "");
});

test("offline events keep their build and source through reopen, older events stay unclassified", async (t) => {
  const f = fixture(t);
  f.client.setSource("testflight");
  f.client.setConsent(true);
  f.client.event("session_start");
  f.client.detach();
  const state = JSON.parse(f.local.prepare("SELECT body FROM analytics_live_state").get().body);
  state.queue.unshift({ seq: 2, at: f.live.state.now, type: "milestone" }); // Old v2 installation
  state.seq = 2;
  f.local.prepare("UPDATE analytics_live_state SET body = ?").run(JSON.stringify(state));
  const c = f.mk();
  c.setSource("production");
  c.setContext(() => makeCtx({ ...ctxIn, build: "19" }));
  c.attach(f.adapter);
  c.setActive(true);
  c.event("purchase_start");
  assert.equal(await c.sync(), true);
  const { events, insights } = f.hb()[0].body;
  assert.equal(insights.source, "unknown");
  assert.deepEqual(events.map((e) => [e.build, e.source]), [[undefined, undefined], ["18", "testflight"], ["19", "production"]]);
  const stored = f.live.sqlite.prepare("SELECT build,source FROM events ORDER BY seq").all();
  assert.deepEqual(stored.map((e) => [e.build, e.source]), [["18", "testflight"], [null, null], ["19", "production"]]);
});

test("verified source and cancellations, technical and unclassified purchase outcomes remain separate", async (t) => {
  const { sourceFor } = await import("../src/monetization/analytics/insights.ts");
  assert.deepEqual([null, "xcode", "sandbox", "production"].map((env) => sourceFor(false, env)), ["unknown", "developer", "testflight", "production"]);
  assert.equal(sourceFor(true, "production"), "developer");
  const f = fixture(t);
  f.client.setConsent(true);
  t.after(wireLiveTrack(f.client));
  for (const reason of ["E_USER_CANCELLED", "user-cancelled", "network-error", "revoked", "pending", "weird-private-str"]) track("purchase_fail", { product: "cash_s", reason });
  f.rows.push({ day: Math.floor(f.live.state.now / 86400000), event: "purchase_fail", count: 6 });
  assert.equal(await f.client.sync(), true);
  const { insights, dims, events } = f.hb()[0].body;
  assert.deepEqual([insights.purchase_cancel, insights.purchase_technical], [2, 1]);
  assert.deepEqual(dims.err, { "iap_network-error": 1 });
  assert.deepEqual(events.map((e) => e.type), ["purchase_cancel", "purchase_cancel", "purchase_technical", "purchase_fail", "purchase_fail", "purchase_fail"]);
  assert.ok(!JSON.stringify(events).includes("weird-private-str"));
});

test("D0/1/3/7/30 are local consent days only, with no cross-day ID or backfilled first times", async (t) => {
  const f = fixture(t);
  f.rows.push({ day: Math.floor(f.live.state.now / 86400000), event: "first_sale", count: 1 });
  f.client.setConsent(true);
  t.after(wireLiveTrack(f.client));
  f.client.tutorial(1);
  f.client.tutorial(5);
  f.client.tutorial(5, true);
  f.client.background();
  f.tick(12345);
  track("production_started");
  f.tick(4000);
  track("production_started");
  track("sale_completed");
  assert.equal(await f.client.sync(), true);
  const { insights, events, token } = f.hb()[0].body;
  assert.deepEqual(insights, {
    source: "unknown", cohort_age: 0, first_production_seconds: 12, purchase_cancel: 0, purchase_technical: 0,
    tutorial_first_step: 1, tutorial_step: 5, tutorial_skip: 5, background_level: 7,
  });
  assert.equal(events.filter((e) => e.type === "first_production").length, 1);
  assert.ok(!events.some((e) => e.type === "tutorial_complete" || e.type === "first_sale"));
  let previous = 0;
  for (const day of [1, 2, 3, 7, 30, 31]) {
    f.tick((day - previous) * 86400000);
    assert.equal(await f.client.sync(), true);
    const b = f.hb().at(-1).body;
    assert.notEqual(b.token, token);
    assert.equal(b.insights.cohort_age, [2, 31].includes(day) ? undefined : day);
    assert.equal(b.insights.first_production_seconds, undefined);
    assert.equal(b.insights.tutorial_step, undefined);
    previous = day;
  }
  f.client.setConsent(false);
  await f.idle();
  assert.equal(JSON.parse(f.local.prepare("SELECT body FROM analytics_live_state").get().body).enrollment, null);
});

test("unreported opt-in does not create a returning player, multibyte events drain within byte budget", async (t) => {
  const f = fixture(t);
  f.client.setConsent(true);
  f.tick(86400000);
  for (let i = 0; i < 20; i++) f.client.event("error", "界".repeat(80));
  f.client.tutorial(13);
  for (let i = 0; i < 3; i++) {
    assert.equal(await f.client.sync(), true);
    const b = f.hb().at(-1).body;
    assert.ok(Buffer.byteLength(JSON.stringify(b)) <= 7800);
    assert.equal(b.insights.cohort_age, undefined);
    f.tick();
  }
  assert.equal(f.live.count("SELECT count(*) n FROM events"), 21);
  assert.equal(f.live.count("SELECT count(*) n FROM events WHERE type='tutorial_complete'"), 1);
});

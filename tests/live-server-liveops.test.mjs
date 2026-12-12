import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_CONFIG, TL } from "../src/liveops/schema.ts";
import { makeLive, hbV2, T0, DAY } from "./fixtures/live-server-harness.mjs";

const clone = () => structuredClone(DEFAULT_CONFIG);
const withCoin = (n) => { const c = clone(); c.econ.adCoin = n * TL; return c; };
const D = "/api/admin/liveops";

/** Taslak → onay (verilen zaman) ; sonuç: taslak kimliği. */
async function approved(live, config, scheduledFor = live.state.now) {
  const d = await live.admin("POST", D + "/drafts", { config, note: "test" });
  assert.equal(d.body.status, "validated", JSON.stringify(d.body.validation));
  const a = await live.admin("POST", D + "/drafts/" + d.body.id + "/approve", { scheduledFor, confirm: "ONAY" });
  assert.equal(a.status, 200, JSON.stringify(a.body));
  return d.body.id;
}
const cfg = async (live, app = "1.2.1") => live.api("GET", "/v1/config?app=" + app + "&p=ios&ch=production");
const runs = (live) => live.sqlite.prepare("SELECT result FROM publish_runs ORDER BY id").all().map((r) => r.result);
const actions = (live) => live.sqlite.prepare("SELECT action FROM audit_log ORDER BY id").all().map((r) => r.action);

test("taslak: geçerli → validated (fark + simülasyon); katalog dışı kimlik, sınır dışı değer, engelleyici simülasyon → invalid", async () => {
  const live = makeLive();
  const ok = await live.admin("POST", D + "/drafts", { config: withCoin(4000), note: "n" });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.status, "validated");
  assert.ok(ok.body.validation.ok);
  assert.deepEqual(ok.body.diff, [{ path: "econ.adCoin", from: 300000, to: 400000 }]);
  assert.ok(Array.isArray(ok.body.sim.branches) && ok.body.sim.branches.length === 8);
  assert.equal(ok.body.sim.lossMakers.after, 0);
  assert.equal(ok.body.sim.supplyInvariant.ok, true);
  assert.ok(ok.body.sim.adReward.ratio > 0);
  assert.ok(ok.body.sim.dailyFree.after > 0);

  const unknown = clone(); unknown.econ.price.item = { "yok-boyle-urun": 10000 };
  const u = await live.admin("POST", D + "/drafts", { config: unknown });
  assert.equal(u.body.status, "invalid");
  assert.match(u.body.validation.errors.join(" "), /bilinmeyen ürün/);

  const out = withCoin(999999);
  const o = await live.admin("POST", D + "/drafts", { config: out });
  assert.equal(o.body.status, "invalid");
  assert.match(o.body.validation.errors[0], /econ\.adCoin/);

  const loss = clone(); loss.econ.price.all = 6000;
  const l = await live.admin("POST", D + "/drafts", { config: loss });
  assert.equal(l.body.status, "invalid");
  assert.match(l.body.validation.errors[0], /zararına/);
  assert.ok(l.body.sim.lossMakers.new.length > 0);

  const arb = clone(); arb.econ.rawCost.all = 5000; arb.econ.price.all = 12000;
  const a = await live.admin("POST", D + "/drafts", { config: arb });
  assert.equal(a.body.status, "invalid");
  assert.ok(a.body.validation.errors.some((e) => /arbitraj/.test(e)));
  assert.equal(a.body.sim.supplyInvariant.ok, false);

  assert.equal((await live.admin("POST", D + "/drafts", { config: "x" })).status, 400);
  assert.equal((await live.admin("POST", D + "/drafts", { config: clone(), note: "x".repeat(281) })).status, 400);
});

test("onay: confirm 'ONAY' ve validated şart; geçersiz taslak onaylanamaz; sürüm sunucuda atanır", async () => {
  const live = makeLive();
  const bad = await live.admin("POST", D + "/drafts", { config: withCoin(999999) });
  assert.equal((await live.admin("POST", D + "/drafts/" + bad.body.id + "/approve", { confirm: "ONAY", scheduledFor: null })).status, 409);
  const good = await live.admin("POST", D + "/drafts", { config: { ...withCoin(3500), version: 77 } });
  assert.equal(good.body.status, "validated");
  assert.equal((await live.admin("POST", D + "/drafts/" + good.body.id + "/approve", { scheduledFor: null })).status, 400);
  assert.equal((await live.admin("POST", D + "/drafts/" + good.body.id + "/approve", { scheduledFor: null, confirm: "onay" })).status, 400);
  assert.equal((await live.admin("POST", D + "/drafts/999/approve", { scheduledFor: null, confirm: "ONAY" })).status, 404);
  assert.equal((await live.admin("POST", D + "/drafts/" + good.body.id + "/approve", { scheduledFor: "yarin", confirm: "ONAY" })).status, 400);
  const row = live.sqlite.prepare("SELECT config FROM config_versions WHERE id=?").get(good.body.id);
  assert.equal(JSON.parse(row.config).version, 0);
});

test("zamanlama: null → sıradaki 04:00 İstanbul; ayar değişince slot değişir; geçmişteki an hemen", async () => {
  const live = makeLive();
  const id = await approved(live, withCoin(3100), null);
  const slot = Date.UTC(2026, 11, 10, 1, 0, 0); // 04:00 İstanbul = 01:00 UTC
  assert.equal(live.sqlite.prepare("SELECT scheduled_for s FROM config_versions WHERE id=?").get(id).s, slot);
  const o = (await live.admin("GET", D)).body;
  assert.equal(o.nextSlot, slot);
  assert.deepEqual(o.settings, { publishTime: "04:00", tz: "Europe/Istanbul" });
  assert.equal(o.scheduled[0].id, id);
  const s = await live.admin("PUT", "/api/admin/settings", { publishTime: "06:30" });
  assert.equal(s.body.nextSlot, Date.UTC(2026, 11, 10, 3, 30, 0));
  assert.equal((await live.admin("PUT", "/api/admin/settings", { publishTime: "25:00" })).status, 400);
  live.state.now = Date.UTC(2026, 11, 10, 0, 30, 0); // 03:30 İstanbul: aynı gün 06:30
  assert.equal((await live.admin("GET", D)).body.nextSlot, Date.UTC(2026, 11, 10, 3, 30, 0));
  live.state.now = Date.UTC(2026, 11, 10, 3, 30, 0); // tam saat: sonraki gün
  assert.equal((await live.admin("GET", D)).body.nextSlot, Date.UTC(2026, 11, 11, 3, 30, 0));
});

test("onaysız hiçbir şey yayımlanmaz; zamanı gelmeyen yayınlanmaz; iptal edilen yayınlanmaz", async () => {
  const live = makeLive();
  const draft = await live.admin("POST", D + "/drafts", { config: withCoin(3300) }); // validated ama ONAYSIZ
  await live.cron();
  assert.equal(live.count("SELECT COUNT(*) n FROM config_active"), 0);
  const later = await approved(live, withCoin(3400), live.state.now + 3_600_000);
  await live.cron();
  assert.equal(live.count("SELECT COUNT(*) n FROM config_active"), 0, "zamanı gelmedi");
  const cancelled = await approved(live, withCoin(3600), live.state.now + 1000);
  assert.equal((await live.admin("POST", D + "/drafts/" + cancelled + "/cancel")).body.status, "cancelled");
  live.state.now += 2000;
  await live.cron();
  assert.equal(live.count("SELECT COUNT(*) n FROM config_active"), 0, "iptal edilen yayınlanmaz");
  assert.equal(live.sqlite.prepare("SELECT status FROM config_versions WHERE id=?").get(draft.body.id).status, "validated");
  assert.equal((await cfg(live)).status, 204);
  assert.ok(later);
  assert.ok(!runs(live).includes("published"));
});

test("zamanı gelen yayın atomik etkinleşir, doğrulanır; /v1/config 200 → 304; önbellek D1 okumasını azaltır", async () => {
  const live = makeLive();
  assert.equal((await cfg(live)).status, 204);
  const id = await approved(live, withCoin(4200), live.state.now + 3_600_000);
  live.state.now += 3_600_001;
  const out = await live.cron();
  assert.deepEqual(out.published, [1]);
  assert.equal(live.sqlite.prepare("SELECT status,version FROM config_versions WHERE id=?").get(id).status, "published");
  const r = await cfg(live);
  assert.equal(r.status, 200);
  assert.equal(r.body.config.version, 1);
  assert.equal(r.body.config.econ.adCoin, 4200 * TL);
  assert.match(r.body.etag, /^[0-9a-f]{32}$/);
  assert.equal(r.headers.get("etag"), '"' + r.body.etag + '"');
  assert.equal(r.headers.get("cache-control"), "public, max-age=60");
  assert.equal(r.headers.get("access-control-allow-origin"), null);
  const n = live.db.stats.queries;
  const again = await live.api("GET", "/v1/config?app=1.2.1", { headers: { "if-none-match": r.headers.get("etag") } });
  assert.equal(again.status, 304);
  assert.equal(live.db.stats.queries, n, "önbellekten");
  assert.equal((await live.api("GET", "/v1/config?app=1.2.1", { headers: { "if-none-match": '"baska"' } })).status, 200);
  live.state.now += 61_000; // 60 sn sonra önbellek süresi doldu: tek D1 okuması
  await cfg(live); await cfg(live);
  assert.equal(live.db.stats.queries, n + 1);
  assert.equal((await cfg(live, "abc")).status, 204, "geçersiz uygulama sürümü");
  assert.deepEqual(runs(live), ["published", "cleanup"]);
  assert.ok(actions(live).includes("publish_verified"));
  const history = (await live.admin("GET", D)).body;
  assert.equal(history.active.version, 1);
  assert.equal(history.previous, null);
  assert.deepEqual(history.history.map((h) => h.status), ["published"]);
  const last = (await live.api("GET", "/api/health")).body;
  assert.equal(last.activeConfig, 1);
  assert.equal(last.lastCron, live.state.now - 61_000);
});

test("uygulama sürümü uyumsuzsa 204", async () => {
  const live = makeLive();
  const c = clone(); c.minApp = "1.5.0"; c.maxApp = "2.0.0";
  await approved(live, c);
  await live.cron();
  assert.equal((await cfg(live, "1.2.1")).status, 204);
  assert.equal((await cfg(live, "1.5.0")).status, 200);
  assert.equal((await cfg(live, "2.0.1")).status, 204);
});

test("yayın sonrası doğrulama hatası → önceki sürüm geri yüklenir, failed + publish_runs + audit", async () => {
  const live = makeLive();
  await approved(live, withCoin(3500));
  await live.cron(); // v1
  const id2 = await approved(live, withCoin(3700));
  const broken = { readActive: async (env) => { const a = await env.DB.prepare("SELECT version,etag,config,published_at FROM config_active WHERE slot=1").first(); return { version: a.version, etag: "bozuk", config: JSON.parse(a.config), publishedAt: a.published_at }; } };
  const out = await live.cron(broken);
  assert.equal(out.failed, 1);
  assert.equal(live.sqlite.prepare("SELECT status FROM config_versions WHERE id=?").get(id2).status, "failed");
  const r = await cfg(live);
  assert.equal(r.body.config.version, 1);
  assert.equal(r.body.config.econ.adCoin, 3500 * TL);
  assert.ok(runs(live).includes("restored"));
  assert.ok(actions(live).includes("publish_restore"));
  assert.equal(live.sqlite.prepare("SELECT status FROM config_versions WHERE version=1").get().status, "published");
  // İlk yayında hata: gömülü varsayılana dönülür (etkin satır yok).
  const live2 = makeLive();
  await approved(live2, withCoin(3500));
  await live2.cron(broken);
  assert.equal(live2.count("SELECT COUNT(*) n FROM config_active"), 0);
  assert.equal((await cfg(live2)).status, 204);
});

test("manuel geri alma: confirm 'GERİ AL', önceki içerik yeni sürüm numarasıyla hemen", async () => {
  const live = makeLive();
  assert.equal((await live.admin("POST", D + "/rollback", { confirm: "GERİ AL" })).status, 409, "etkin yok");
  await approved(live, withCoin(3500)); await live.cron();
  await approved(live, withCoin(3900)); await live.cron();
  assert.equal((await cfg(live)).body.config.version, 2);
  assert.equal((await live.admin("POST", D + "/rollback", { confirm: "geri al" })).status, 400);
  const rb = await live.admin("POST", D + "/rollback", { confirm: "GERİ AL" });
  assert.equal(rb.status, 200);
  assert.equal(rb.body.version, 3);
  const r = await cfg(live);
  assert.equal(r.body.config.version, 3);
  assert.equal(r.body.config.econ.adCoin, 3500 * TL);
  assert.deepEqual(live.sqlite.prepare("SELECT version,status FROM config_versions ORDER BY version").all().map((x) => x.version + ":" + x.status), ["1:superseded", "2:rolled_back", "3:published"]);
  assert.ok(actions(live).includes("rollback"));
  assert.ok(runs(live).includes("rollback"));
});

test("config_rejected eşiği (≥ max(5, %20)) → otomatik geri alma; eşik altı değil", async () => {
  const live = makeLive();
  await approved(live, withCoin(3500));
  await live.cron(); // v1, T0
  const report = async (rejected) => {
    const t = await live.register();
    live.state.now += 1000;
    await live.api("POST", "/api/heartbeat", { body: hbV2(t, { counts: { config_rejected: rejected }, ctx: { config: rejected ? 0 : 1 } }) });
  };
  for (let i = 0; i < 4; i++) await report(1);
  for (let i = 0; i < 20; i++) await report(0); // 24 raporlayan → eşik max(5, 5) = 5
  await live.cron();
  assert.equal((await cfg(live)).body.config.version, 1, "4 ret eşik altı");
  await report(1);
  await live.cron();
  const r = await cfg(live);
  assert.equal(r.body.config.version, 2);
  assert.equal(r.body.config.econ.adCoin, DEFAULT_CONFIG.econ.adCoin, "önceki yoksa gömülü varsayılan içerik");
  assert.ok(runs(live).includes("auto_rollback"));
  assert.ok(actions(live).includes("auto_rollback"));
  await live.cron();
  assert.equal((await cfg(live)).body.config.version, 2, "geri almanın kendisi tekrar geri alınmaz");
  // 2 saatten sonra koruma devreye girmez
  const l3 = makeLive();
  await approved(l3, withCoin(3500)); await l3.cron();
  l3.state.now += 3 * 3_600_000;
  for (let i = 0; i < 6; i++) { const t = await l3.register(); await l3.api("POST", "/api/heartbeat", { body: hbV2(t, { counts: { config_rejected: 1 }, ctx: { config: 0 } }) }); }
  await l3.cron();
  assert.equal((await cfg(l3)).body.config.version, 1);
});

test("zamanlı yayın yeniden doğrulamada geçersiz çıkarsa yayımlanmaz (failed)", async () => {
  const live = makeLive();
  const id = await approved(live, withCoin(3500), live.state.now + 1000);
  const c = JSON.parse(live.sqlite.prepare("SELECT config FROM config_versions WHERE id=?").get(id).config);
  c.econ.adCoin = 1; // veritabanında elle bozulmuş içerik
  live.sqlite.prepare("UPDATE config_versions SET config=? WHERE id=?").run(JSON.stringify(c), id);
  live.state.now += 2000;
  const out = await live.cron();
  assert.equal(out.failed, 1);
  assert.equal(live.sqlite.prepare("SELECT status FROM config_versions WHERE id=?").get(id).status, "failed");
  assert.equal(live.count("SELECT COUNT(*) n FROM config_active"), 0);
});

test("30 gün temizliği günde bir kez çalışır", async () => {
  const live = makeLive();
  const day = Math.floor(T0 / DAY);
  for (const d of [day - 30, day - 29]) {
    live.sqlite.prepare("INSERT INTO daily_activity(day,id,last_seen) VALUES (?,?,0)").run(d, "a");
    live.sqlite.prepare("INSERT INTO daily_dims VALUES (?,?,?,?,?)").run(d, "a", "produce", "x", 1);
    live.sqlite.prepare("INSERT INTO hourly_presence VALUES (?,?,?)").run(d, 1, "a");
    live.sqlite.prepare("INSERT INTO events(day,id,seq,at,type,detail,app,platform) VALUES (?,?,?,?,?,?,?,?)").run(d, "a", 1, 1, "error", "", null, null);
  }
  const out = await live.cron();
  assert.equal(out.cleaned, true);
  for (const t of ["daily_activity", "daily_dims", "hourly_presence", "events"]) {
    assert.equal(live.count("SELECT COUNT(*) n FROM " + t + " WHERE day=?", day - 30), 0, t);
    assert.equal(live.count("SELECT COUNT(*) n FROM " + t + " WHERE day=?", day - 29), 1, t);
  }
  assert.equal((await live.cron()).cleaned, false);
  assert.equal(runs(live).filter((r) => r === "cleanup").length, 1);
});

test("audit: her yazma işlemi denetim kaydı bırakır; panel okur", async () => {
  const live = makeLive();
  const id = await approved(live, withCoin(3500), live.state.now + 5000);
  await live.admin("PUT", D + "/drafts/" + id, { config: withCoin(3600) }); // zamanlanmış: düzenlenemez
  const id2 = (await live.admin("POST", D + "/drafts", { config: withCoin(3700) })).body.id;
  assert.equal((await live.admin("PUT", D + "/drafts/" + id2, { config: withCoin(3800), note: "v2" })).status, 200);
  await live.admin("POST", D + "/drafts/" + id2 + "/cancel");
  await live.admin("PUT", "/api/admin/settings", { publishTime: "05:00" });
  await live.admin("POST", "/api/admin/ota", { channel: "production", runtime: "rt-1", platform: "ios", message: "m", rollout: 100, commit: "abc1234" });
  live.state.now += 6000; await live.cron();
  await live.admin("POST", D + "/rollback", { confirm: "GERİ AL" });
  const a = (await live.admin("GET", "/api/admin/audit?limit=100")).body.audit;
  const seen = new Set(a.map((x) => x.action));
  for (const k of ["draft_create", "draft_update", "draft_approve", "draft_cancel", "settings", "ota_record", "publish", "publish_verified", "rollback"]) assert.ok(seen.has(k), k);
  assert.ok(a.every((x) => x.at && x.role && x.action));
  assert.deepEqual(new Set(a.map((x) => x.role)), new Set(["admin", "cron"]));
  assert.equal((await live.admin("PUT", D + "/drafts/" + id, { config: withCoin(3600) })).status, 409);
  const pr = (await live.viewer("GET", "/api/admin/publish-runs")).body.runs;
  assert.equal(pr[pr.length - 1].result, "published");
  assert.ok(pr.some((x) => x.result === "rollback"));
});

test("OTA kayıtları ve istemci dağılımı (ctx.update/channel/runtime)", async () => {
  const live = makeLive();
  const t = await live.register();
  await live.api("POST", "/api/heartbeat", { body: hbV2(t, { ctx: { update: "ab12cd34", channel: "staging", runtime: "rt-9", embedded: false } }) });
  const post = (b) => live.admin("POST", "/api/admin/ota", b);
  assert.equal((await post({ channel: "staging", group: "g1", runtime: "rt-9", platform: "all", message: "ilk", rollout: 50, commit: "abcdef0" })).status, 201);
  assert.equal((await post({ channel: "Bad Channel", runtime: "rt", platform: "ios" })).status, 400);
  assert.equal((await post({ channel: "staging", runtime: "rt", platform: "web" })).status, 400);
  assert.equal((await post({ channel: "staging", runtime: "rt", platform: "ios", rollout: 101 })).status, 400);
  const g = (await live.viewer("GET", "/api/admin/ota")).body;
  assert.equal(g.releases.length, 1);
  assert.deepEqual(g.releases[0], { at: T0, channel: "staging", group: "g1", runtime: "rt-9", platform: "all", message: "ilk", rollout: 50, commit: "abcdef0" });
  assert.deepEqual(g.distribution, [{ channel: "staging", runtime: "rt-9", update: "ab12cd34", embedded: false, players: 1 }]);
});

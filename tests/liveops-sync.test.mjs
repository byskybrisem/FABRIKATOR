import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { createLiveOps, onLiveOpsResult, baseUrl, setLiveOpsChannel, PRODUCTION_URL, STAGING_URL } from "../src/liveops/sync.ts";
import { loadCached, saveCached } from "../src/liveops/store.ts";
import { activeConfig, resetActiveConfig, adCoin, activeAnnouncements } from "../src/liveops/effective.ts";
import { DEFAULT_CONFIG, TL } from "../src/liveops/schema.ts";
import { remainingText, bannerView } from "../src/liveops/ui.ts";
import { cfg, db } from "./liveops-helpers.mjs";

const APP = "1.2.1";
const good = (over = {}) => cfg({ version: 7, econ: { adCoin: 30_000 * TL }, ...over });
const reply = (status, body, headers = {}) => async () => ({
  status,
  headers: { get: (k) => headers[k] ?? null },
  text: async () => (typeof body === "string" ? body : JSON.stringify(body)),
});
function setup(t, fetch, extra = {}) {
  const sql = new DatabaseSync(":memory:");
  t.after(() => {
    resetActiveConfig();
    sql.isOpen && sql.close();
  });
  const d = db(sql);
  const client = createLiveOps({ appVersion: APP, platform: "ios", db: d, fetch, channel: () => "production", now: () => 1234, ...extra });
  return { sql, d, client };
}

test("200: doğrulanır, kalıcı yazılır, sonra etkinleşir; sonuç dinleyiciye bildirilir", async (t) => {
  const seen = [];
  const off = onLiveOpsResult((r) => seen.push(r));
  t.after(off);
  const { d, client } = setup(t, reply(200, { config: good(), etag: "abc" }));
  const r = await client.sync();
  assert.deepEqual(r, { status: "applied", version: 7 });
  assert.equal(adCoin(0), 30_000 * TL);
  assert.equal(loadCached(d, APP).etag, "abc");
  assert.deepEqual(seen, [r]);
  assert.equal(client.etag(), "abc");
});

test("ETag gönderilir; 304 değişiklik yapmaz; 204 uyumsuz sayılır ve son geçerli korunur", async (t) => {
  const calls = [];
  const queue = [reply(200, { config: good(), etag: "e1" }), reply(304, ""), reply(204, "")];
  const { client } = setup(t, async (url, init) => {
    calls.push({ url, headers: init.headers });
    return queue.shift()(url, init);
  });
  await client.sync();
  assert.equal((await client.sync()).status, "not_modified");
  assert.equal((await client.sync()).status, "incompatible");
  assert.equal(calls[0].headers["If-None-Match"], undefined);
  assert.equal(calls[1].headers["If-None-Match"], "e1");
  assert.equal(adCoin(0), 30_000 * TL);
  assert.match(calls[0].url, /^https:\/\/fabrikator-live-analytics\.deneme5dy\.workers\.dev\/v1\/config\?app=1\.2\.1&p=ios&ch=production$/);
});

test("geçersiz/bozuk/eksik/uyumsuz belge reddedilir; son geçerli yapılandırma sürer", async (t) => {
  const bad = [
    { config: good({ econ: { adCoin: 60_000 * TL } }) },
    { config: { ...good(), bilinmeyen: 1 } },
    { config: (() => { const c = good(); delete c.econ; return c; })() },
    { config: good({ orders: [{ id: "x", title: "t", item: "yok-urun", qty: 1, bonusBps: 12000, from: 1, to: 2 }] }) },
    { config: good({ econ: { price: { all: 10000, branch: {}, item: { yokurun: 12000 } } } }) },
    {},
    "{bozuk json",
    "x".repeat(300_000),
  ];
  for (const body of bad) {
    resetActiveConfig();
    const { client } = setup(t, reply(200, body));
    const r = await client.sync();
    assert.equal(r.status, "rejected", JSON.stringify(r));
    assert.equal(activeConfig(), DEFAULT_CONFIG);
  }
  // uyumsuz sürüm
  const { client } = setup(t, reply(200, { config: good({ minApp: "9.0.0" }), etag: "z" }));
  assert.equal((await client.sync()).status, "incompatible");
  assert.equal(activeConfig(), DEFAULT_CONFIG);
  // önce geçerli, sonra bozuk: son geçerli kalır
  let n = 0;
  const { client: c2 } = setup(t, async () => reply(200, n++ ? { config: { x: 1 } } : { config: good(), etag: "k" })());
  await c2.sync();
  assert.equal((await c2.sync()).status, "rejected");
  assert.equal(adCoin(0), 30_000 * TL);
});

test("çevrimdışı: fetch fırlatır/5xx/zaman aşımı → offline; önbellek açılışta yüklenir", async (t) => {
  const { d, client } = setup(t, reply(200, { config: good(), etag: "c" }));
  await client.sync();
  resetActiveConfig();
  // yeni oturum: ağ yok, yalnız önbellek
  const offline = createLiveOps({ appVersion: APP, platform: "ios", db: d, fetch: async () => { throw new Error("ağ yok"); }, channel: () => "production" });
  assert.equal(offline.load(), true);
  assert.equal(adCoin(0), 30_000 * TL);
  assert.equal((await offline.sync()).status, "offline");
  assert.equal(adCoin(0), 30_000 * TL);
  assert.equal((await createLiveOps({ appVersion: APP, platform: "ios", fetch: reply(503, "") , channel: () => "production" }).sync()).status, "offline");
  const slow = createLiveOps({ appVersion: APP, platform: "ios", timeoutMs: 20, fetch: () => new Promise(() => {}), channel: () => "production" });
  assert.equal((await slow.sync()).status, "offline");
});

test("önbellek: bozuk satır silinir, uyumsuz sürüm silinir, geçerli satır döner", (t) => {
  const sql = new DatabaseSync(":memory:");
  t.after(() => sql.close());
  const d = db(sql);
  assert.equal(loadCached(d, APP), null);
  assert.equal(saveCached(d, good(), "e", 5), true);
  assert.equal(loadCached(d, APP).config.version, 7);
  assert.equal(loadCached(d, "not-a-version"), null);
  saveCached(d, good(), "e", 5);
  sql.prepare("UPDATE liveops_cache SET fetched_at=5").run();
  saveCached(d, good(), "e", 5);
  sql.prepare("UPDATE liveops_cache SET body=?").run("{bozuk");
  assert.equal(loadCached(d, APP), null);
  assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM liveops_cache").get().n, 0);
  saveCached(d, good({ minApp: "5.0.0" }), "e", 5);
  assert.equal(loadCached(d, APP), null);
  assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM liveops_cache").get().n, 0);
  // katalog dışı kimlik
  saveCached(d, good({ econ: { price: { all: 10000, branch: {}, item: { yokurun: 12000 } } } }), "e", 5);
  assert.equal(loadCached(d, APP), null);
  // veritabanı hatası fırlatmaz
  assert.equal(loadCached({ execSync() { throw new Error("x"); }, getFirstSync() { return null; }, runSync() {} }, APP), null);
});

test("taban URL kanala göre; eşzamanlı eşitleme tek istek paylaşır; hiçbir koşulda fırlatmaz", async (t) => {
  assert.equal(baseUrl("production"), PRODUCTION_URL);
  assert.equal(baseUrl("testflight"), PRODUCTION_URL);
  assert.equal(baseUrl("staging"), STAGING_URL);
  assert.equal(baseUrl("preview"), STAGING_URL);
  let n = 0;
  const { client } = setup(t, async () => { n++; return reply(200, { config: good(), etag: "q" })(); });
  const [a, b] = await Promise.all([client.sync(), client.sync()]);
  assert.equal(n, 1);
  assert.deepEqual(a, b);
  setLiveOpsChannel(() => "staging");
  t.after(() => setLiveOpsChannel(null));
  let url = "";
  const c3 = createLiveOps({ appVersion: APP, platform: "android", fetch: async (u) => { url = u; return reply(204, "")(); } });
  await c3.sync();
  assert.ok(url.startsWith(STAGING_URL + "/v1/config?app=1.2.1&p=android&ch=staging"));
  const bad = createLiveOps({ appVersion: APP, platform: "ios", fetch: async () => ({ status: 200, headers: null, text: async () => { throw new Error("x"); } }) });
  assert.equal((await bad.sync()).status, "offline");
});

test("duyuru ve etkinlik arayüz mantığı: pencere, kalan süre metni", (t) => {
  const from = 1_000_000_000_000, to = from + 90 * 60_000;
  const c = good({ announcements: [{ id: "a", level: "info", title: "T", body: "B", from, to }] });
  const { client } = setup(t, reply(200, { config: c, etag: "u" }));
  return client.sync().then(() => {
    assert.equal(bannerView(from - 1).announcements.length, 0);
    assert.equal(bannerView(from).announcements.length, 1);
    assert.equal(activeAnnouncements(to).length, 0);
    assert.equal(remainingText(to, from), "1 sa 30 dk kaldı");
    assert.equal(remainingText(to, to - 10_000), "Az kaldı");
    assert.equal(remainingText(to, to - 5 * 60_000), "5 dk kaldı");
    assert.equal(remainingText(from + 3 * 86_400_000 + 2 * 3_600_000, from), "3 gün 2 sa kaldı");
  });
});

// LIVE CONTROL CENTER uçtan uca duman testi (smoke). Dağıtılmış STAGING Worker'a (veya yerel `wrangler dev --local`'e) karşı koşar.
//
// Kullanım (depo kökünden ya da server/live içinden):
//   SMOKE_ADMIN_KEY=… SMOKE_VIEWER_KEY=… node server/live/dev/smoke.mjs --base <url> \
//     --admin-key-env SMOKE_ADMIN_KEY --viewer-key-env SMOKE_VIEWER_KEY [--mode empty|full] [--shots <dizin>] [--cron-url <url>|none]
// Anahtarlar YALNIZ ortam değişkenlerinden okunur, hiçbir yere yazdırılmaz.
//
// --mode empty (varsayılan, salt okunur, her yerde çalışır): boş D1'de uç noktalar + panel (Playwright, 430x932, 11 sekme).
// --mode full  (oyuncu verisi YAZAR; yalnız staging/localhost/127.0.0.1): GERÇEK istemci sınıfları (LiveAnalytics, createLiveOps) HTTP üzerinden.
//   Yayın: API'de "hemen yayınla" yolu yoktur; onay `scheduledFor = şimdi` ile zamanlanır ve bir sonraki cron (*/15) yayımlar.
//   Staging'de en çok 17 dk beklenir (yoklama). Yerelde `/cdn-cgi/handler/scheduled` (wrangler dev --test-scheduled) çağrılarak cron tetiklenir.
// Çıkış kodu: 0 hepsi geçti, 1 en az bir kontrol kalktı, 2 kullanım/güvenlik reddi.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const PROD_HOST = "fabrikator-live-analytics.deneme5dy.workers.dev";
const DAY = 86_400_000;
const arg = (n, d) => { const i = process.argv.indexOf("--" + n); return i > 0 && i + 1 < process.argv.length ? process.argv[i + 1] : d; };
const usage = (msg) => { console.error((msg ? "HATA: " + msg + "\n" : "") + "Kullanım: node server/live/dev/smoke.mjs --base <url> --admin-key-env <ENV> --viewer-key-env <ENV> [--mode empty|full] [--shots <dizin>] [--cron-url <url>|none]"); process.exit(2); };

// ── bağımsız değişkenler + güvenlik ──
const MODE = arg("mode", "empty");
if (MODE !== "empty" && MODE !== "full") usage("--mode empty|full olmalı");
let BASE;
try { BASE = new URL(arg("base", "")).origin; } catch { usage("--base geçerli bir URL olmalı"); }
const HOST = new URL(BASE).hostname;
const SAFE_HOST = HOST !== PROD_HOST && ["staging", "localhost", "127.0.0.1"].some((s) => HOST.includes(s));
if (MODE === "full" && !SAFE_HOST) { console.error("REDDEDİLDİ: --mode full oyuncu verisi yazar; yalnız staging/localhost/127.0.0.1 ana makineleri için (" + HOST + " izinli değil)."); process.exit(2); }
// eslint-disable-next-line expo/no-dynamic-env-var -- Node betiği; anahtar adı bayraktan gelir, Expo paketine girmez.
const envKey = (flag) => { const name = arg(flag, ""); if (!name) usage("--" + flag + " gerekli"); const v = process.env[name]; if (!v) usage(name + " ortam değişkeni boş/yok"); return v; };
const ADMIN = envKey("admin-key-env");
const VIEWER = envKey("viewer-key-env");
const SHOTS = arg("shots", "");
const LOCAL = HOST === "localhost" || HOST === "127.0.0.1";
const cronArg = arg("cron-url", "");
const CRON_URL = cronArg === "none" ? "" : cronArg || (LOCAL ? BASE + "/cdn-cgi/handler/scheduled" : "");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const redact = (s) => String(s).replaceAll(ADMIN, "***").replaceAll(VIEWER, "***");

// ── kontrol altyapısı ──
const results = [];
const server5xx = [];
async function check(name, fn) {
  const t0 = Date.now();
  try {
    await fn();
    results.push({ name, ok: true });
    console.log("PASS  " + name + " (" + (Date.now() - t0) + " ms)");
    return true;
  } catch (e) {
    results.push({ name, ok: false });
    console.log("FAIL  " + name + " — " + redact(String(e?.message ?? e).split("\n").slice(0, 6).join(" | ")).slice(0, 400));
    return false;
  }
}
async function api(method, p, { key, body, headers = {}, raw } = {}) {
  const h = { ...headers };
  if (key) h.authorization = "Bearer " + key;
  if (body !== undefined) h["content-type"] = "application/json";
  const res = await fetch(BASE + p, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  if (res.status >= 500) server5xx.push(method + " " + p.split("?")[0] + " → " + res.status);
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* JSON değil */ }
  return { status: res.status, headers: res.headers, text, json };
}
const GET = (p, key) => api("GET", p, { key });
const isArr = Array.isArray;
const isObj = (v) => v !== null && typeof v === "object" && !isArr(v);
const expectStatus = (r, s, what) => assert.equal(r.status, s, what + ": beklenen " + s + ", gelen " + r.status + " " + r.text.slice(0, 120));
async function poll(fn, timeoutMs, everyMs = 2000) {
  const end = Date.now() + timeoutMs;
  let last;
  for (;;) {
    try { last = await fn(); if (last) return last; } catch (e) { last = e; }
    if (Date.now() > end) throw new Error("zaman aşımı: koşul sağlanmadı" + (last instanceof Error ? " (" + last.message + ")" : ""));
    await sleep(everyMs);
  }
}

// ═════════════════════════ EMPTY ═════════════════════════
async function emptyMode() {
  await check("GET /api/health 200, ok/schema/db", async () => {
    const r = await GET("/api/health");
    expectStatus(r, 200, "health");
    assert.equal(r.json.ok, true); assert.equal(typeof r.json.schema, "number"); assert.equal(r.json.db, true);
  });
  await check("/api/admin/me: admin anahtarı → admin", async () => { const r = await GET("/api/admin/me", ADMIN); expectStatus(r, 200, "me"); assert.equal(r.json.role, "admin"); });
  await check("/api/admin/me: viewer anahtarı → viewer", async () => { const r = await GET("/api/admin/me", VIEWER); expectStatus(r, 200, "me"); assert.equal(r.json.role, "viewer"); });
  await check("/api/admin/me: anahtarsız → 401", async () => expectStatus(await GET("/api/admin/me"), 401, "me"));
  await check("/api/admin/me: yanlış anahtar → 401", async () => expectStatus(await GET("/api/admin/me", "yanlis-anahtar-" + Date.now()), 401, "me"));

  for (const range of [1, 7, 30]) {
    await check("GET /api/stats?range=" + range + ": 200, şekil geçerli, değerler sıfır/boş", async () => {
      const r = await GET("/api/stats?range=" + range, VIEWER);
      expectStatus(r, 200, "stats");
      const s = r.json;
      assert.ok(isObj(s) && s.range === range, "range alanı");
      assert.equal(s.online, 0, "online");
      assert.ok(isObj(s.today) && s.today.installations === 0, "today.installations");
      for (const [k, v] of Object.entries(s.today)) if (k !== "day") assert.equal(v, 0, "today." + k);
      for (const k of ["days", "hourly", "versions", "channels", "updates", "configs", "progress", "cash", "errors"]) assert.ok(isArr(s[k]), k + " dizi olmalı");
      for (const k of ["versions", "channels", "updates", "configs", "progress", "cash", "errors"]) assert.equal(s[k].length, 0, k + " boş olmalı");
      for (const k of ["produce", "sell", "machine"]) assert.ok(isArr(s.top?.[k]) && s.top[k].length === 0, "top." + k);
      for (const k of ["earn", "spend"]) assert.ok(isArr(s.econ?.[k]) && s.econ[k].length === 0, "econ." + k);
      for (const [k, v] of Object.entries(s.ads)) assert.equal(v, 0, "ads." + k);
      for (const [k, v] of Object.entries(s.purchases)) assert.equal(v, 0, "purchases." + k);
      assert.ok(isObj(s.admob) && typeof s.admob.connected === "boolean", "admob.connected");
      assert.ok(!s.admob.connected || isArr(s.admob.days));
      assert.ok(isObj(s.totals) && s.totals.personDays === 0, "totals.personDays");
    });
  }
  await check("GET /api/events: 200, events boş", async () => {
    const r = await GET("/api/events?limit=50", VIEWER);
    expectStatus(r, 200, "events"); assert.ok(isArr(r.json.events)); assert.equal(r.json.events.length, 0);
  });
  let overview;
  await check("GET /api/admin/liveops: 200, şekil geçerli, taslak/zamanlanmış boş", async () => {
    const r = await GET("/api/admin/liveops", VIEWER);
    expectStatus(r, 200, "liveops");
    overview = r.json;
    assert.ok(overview.active === null || (isObj(overview.active) && typeof overview.active.version === "number" && isObj(overview.active.config)), "active");
    for (const k of ["drafts", "scheduled", "history"]) assert.ok(isArr(overview[k]), k);
    assert.equal(overview.drafts.length, 0, "drafts boş olmalı"); assert.equal(overview.scheduled.length, 0, "scheduled boş olmalı");
    assert.ok(isObj(overview.settings) && /^\d\d:\d\d$/.test(overview.settings.publishTime), "settings.publishTime");
    assert.ok(isObj(overview.limits) && isObj(overview.defaults), "limits/defaults");
  });
  const pristine = overview?.active === null; // önceki bir full çalıştırma etkin (varsayılan) yapılandırma bırakabilir
  for (const [p, key, name] of [["/api/admin/audit", "audit", "audit"], ["/api/admin/publish-runs", "runs", "publish-runs"], ["/api/admin/ota", "releases", "ota"]]) {
    await check("GET " + p + ": 200, " + key + " dizi" + (pristine ? " ve boş" : ""), async () => {
      const r = await GET(p, VIEWER);
      expectStatus(r, 200, name); assert.ok(isArr(r.json[key]), key);
      if (pristine) assert.equal(r.json[key].length, 0, key + " boş olmalı");
      if (name === "ota") assert.ok(isArr(r.json.distribution));
    });
  }
  await check(pristine ? "GET /v1/config: yayın yok → 204" : "GET /v1/config: etkin yapılandırma var → 200 + ETag (yayın yoksa 204 beklenirdi)", async () => {
    const r = await api("GET", "/v1/config?app=1.2.1&p=ios&ch=staging");
    if (pristine) expectStatus(r, 204, "config");
    else { expectStatus(r, 200, "config"); assert.ok(r.headers.get("etag")); assert.ok(isObj(r.json.config)); }
  });

  // viewer yazamaz (kimlik doğrulama gövde işlenmeden önce 403 verir; hiçbir şey yazılmaz)
  const writes = [["POST", "/api/admin/liveops/drafts", { config: {}, note: "" }], ["PUT", "/api/admin/liveops/drafts/1", { config: {} }], ["POST", "/api/admin/liveops/drafts/1/approve", { confirm: "ONAY" }],
    ["POST", "/api/admin/liveops/drafts/1/cancel", {}], ["POST", "/api/admin/liveops/rollback", { confirm: "GERİ AL" }], ["PUT", "/api/admin/settings", { publishTime: "05:00" }], ["POST", "/api/admin/ota", { channel: "x" }]];
  for (const [m, p, body] of writes) await check("viewer " + m + " " + p + " → 403", async () => expectStatus(await api(m, p, { key: VIEWER, body }), 403, "viewer yazma"));
  await check("anahtarsız POST /api/admin/liveops/rollback → 401", async () => expectStatus(await api("POST", "/api/admin/liveops/rollback", { body: { confirm: "GERİ AL" } }), 401, "anahtarsız yazma"));

  await panelChecks();
  await check("hiçbir istek 5xx dönmedi", async () => assert.deepEqual(server5xx, []));
}

const TABS = ["Genel Bakış", "Canlı Oyuncular", "Oyun Analizleri", "Ekonomi", "Reklamlar", "LiveOps", "OTA Güncellemeleri", "Etkinlikler", "Yayın Takvimi", "Sistem Sağlığı", "Değişiklik Geçmişi"];
async function panelChecks() {
  let chromium, browser;
  try {
    ({ chromium } = await import("playwright"));
    browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined });
  } catch (e) {
    await check("panel: Playwright/Chromium başlatılır", async () => { throw e; });
    return;
  }
  const ctx = await browser.newContext({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(redact(m.text())); });
  page.on("pageerror", (e) => errors.push(redact(String(e))));
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  const shot = async (name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name + ".png"), fullPage: false }); };
  try {
    const ok = await check("panel: viewer anahtarı ile giriş (430x932)", async () => {
      await page.goto(BASE + "/");
      await page.getByLabel("Erişim anahtarı").fill(VIEWER);
      await page.getByRole("button", { name: "Giriş yap" }).click();
      await page.getByRole("tab", { name: TABS[0] }).waitFor({ timeout: 15000 });
      assert.equal(await page.getByRole("tab").count(), 11, "sekme sayısı");
      await shot("00-login-overview");
    });
    if (ok) {
      for (const [i, name] of TABS.entries()) {
        await check("panel sekmesi '" + name + "': açılır, boş değil, yatay taşma yok", async () => {
          await page.getByRole("tab", { name }).click();
          await page.waitForTimeout(400);
          assert.equal(await page.getByRole("tab", { name }).getAttribute("aria-selected"), "true");
          assert.ok((await page.locator("#view").innerText()).trim().length > 0, "içerik boş");
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), "yatay taşma var");
          await shot(String(i + 1).padStart(2, "0") + "-" + name.replace(/[^\p{L}\p{N}]+/gu, "_"));
        });
      }
      await check("panel: boş veride 'Henüz veri yok' görünür, KPI'lar uydurma sayı göstermez", async () => {
        await page.getByRole("tab", { name: TABS[0] }).click();
        await page.waitForTimeout(400);
        await page.getByText("Henüz veri yok").first().waitFor({ timeout: 10000 });
        const kpis = await page.locator(".kpi .value").allInnerTexts();
        assert.ok(kpis.length > 0, "KPI yok");
        for (const v of kpis) assert.equal(v.trim(), "—", "KPI '" + v.trim() + "'");
      });
    }
    await check("panel: konsol/sayfa hatası yok", async () => assert.deepEqual(errors, []));
  } finally {
    await browser.close();
  }
}

// ═════════════════════════ FULL ═════════════════════════
const loaded = {};
async function fullMode() {
  // Gerçek istemci kodu (Node .ts dosyalarını doğrudan çalıştırır).
  const root = new URL("../../../", import.meta.url);
  const imp = (rel) => import(new URL(rel, root).href);
  const { LiveAnalytics, makeCtx } = await imp("src/monetization/analytics/live.ts");
  const { createLiveOps } = await imp("src/liveops/sync.ts");
  const { adCoin, resetActiveConfig } = await imp("src/liveops/effective.ts");
  const { DEFAULT_CONFIG, LIMITS, TL } = await imp("src/liveops/schema.ts");
  Object.assign(loaded, { LiveAnalytics, makeCtx, createLiveOps, adCoin, resetActiveConfig, DEFAULT_CONFIG, LIMITS, TL });

  const startedAt = Date.now();
  const APP = "9.8.7"; // ayırt edici sürüm: gerçek oyuncu verisiyle karışmaz; yapılandırma aralığı 1.0.0–9.9.9 kapsar
  const ctxIn = { app: APP, build: "smoke", platform: "ios", channel: "staging", runtime: "smoke-rt", update: null, embedded: true, config: 0, level: 3, cash: 4 };
  const clients = [];
  const draftIds = [];
  let published = false, rolledBack = false;

  const mkClient = () => {
    const sql = new DatabaseSync(":memory:");
    const adapter = { execSync: (q) => sql.exec(q), getFirstSync: (q, ...a) => sql.prepare(q).get(...a), runSync: (q, ...a) => sql.prepare(q).run(...a), getAllSync: (q, ...a) => sql.prepare(q).all(...a) };
    const calls = [];
    const fetcher = (url, opts = {}) => { calls.push({ url: String(url), method: opts.method ?? "GET" }); return fetch(url, opts); };
    const client = new LiveAnalytics({ rows: () => [], fetcher, url: BASE, ctx: () => makeCtx(ctxIn) });
    assert.equal(client.attach(adapter), true);
    client.setActive(true);
    clients.push({ client, sql });
    return { client, sql, calls };
  };
  const stats1 = async () => { const r = await GET("/api/stats?range=1", VIEWER); expectStatus(r, 200, "stats"); return r.json; };
  const events = async () => (await GET("/api/events?limit=50", VIEWER)).json.events;
  const has = (list, key) => list.some((x) => x.key === key);

  try {
    // ── analitik: onay → kayıt → heartbeat v2 ──
    const base = await stats1();
    const a = mkClient();
    await check("analitik: onay reddi (consent=false) hiçbir şey göndermez", async () => {
      const d = mkClient();
      assert.equal(d.client.setConsent(false), true);
      d.client.count("ad_load"); d.client.dim("produce", "smoke_denied"); d.client.event("error", "x");
      assert.equal(await d.client.sync(), false);
      assert.equal(d.calls.length, 0, "ağ çağrısı yapıldı: " + JSON.stringify(d.calls));
      const s = await stats1();
      assert.equal(s.today.installations, base.today.installations, "installations değişti");
      assert.ok(!has(s.top.produce, "smoke_denied"));
    });
    await check("analitik: onay açık → register → heartbeat v2 (dims + events) 200", async () => {
      assert.equal(a.client.setConsent(true), true);
      a.client.dim("produce", "smoke_chair", 4); a.client.dim("sell", "smoke_chair", 2); a.client.dim("machine", "smoke_bench", 1);
      a.client.dim("earn", "sell", 120000); a.client.dim("spend", "buy", 30000); a.client.dim("err", "smoke_err", 1);
      a.client.count("ad_load", 3); a.client.count("ad_show"); a.client.count("ad_reward");
      a.client.event("session_start"); a.client.event("ad_reward", "smoke");
      assert.equal(await a.client.sync(), true, "sync false (register/heartbeat başarısız)");
      assert.deepEqual(a.calls.map((c) => c.method + " " + c.url.replace(BASE, "")), ["POST /api/register", "POST /api/heartbeat"]);
    });
    await check("analitik: stats 1 çevrimiçi / bugün 1 aktif, ürün, sürüm, reklam, hata ve olaylar (≤60 sn, kaba önbellek ≤5 dk)", async () => {
      const s = await poll(async () => { const x = await stats1(); return x.today.installations === base.today.installations + 1 && x.online === base.online + 1 ? x : null; }, 75_000);
      assert.equal(s.today.ad_load, base.today.ad_load + 3);
      // üst/ekonomi/dağılım listeleri en çok ~5 dk eski olabilir (yavaş önbellek)
      const s2 = await poll(async () => { const x = await stats1(); return has(x.top.produce, "smoke_chair") && x.versions.some((v) => v.app === APP) && has(x.errors.map((e) => ({ key: e.code })), "smoke_err") ? x : null; }, 330_000, 5000);
      assert.equal(s2.top.produce.find((x) => x.key === "smoke_chair").value, 4);
      assert.ok(has(s2.top.sell, "smoke_chair") && has(s2.top.machine, "smoke_bench"));
      assert.ok(has(s2.econ.earn, "sell") && has(s2.econ.spend, "buy"));
      assert.equal(s2.versions.find((v) => v.app === APP).players, 1);
      const ev = (await events()).filter((e) => e.app === APP);
      assert.deepEqual(ev.map((e) => e.type).sort(), ["ad_reward", "session_start"]);
    });
    await check("analitik: onay geri çekilince /api/forget → satırlar stats'ten kaybolur", async () => {
      assert.equal(a.client.setConsent(false), true);
      const s = await poll(async () => {
        const x = await stats1();
        return x.today.installations === base.today.installations && x.online === base.online && !has(x.top.produce, "smoke_chair") && !x.versions.some((v) => v.app === APP) && !has(x.errors.map((e) => ({ key: e.code })), "smoke_err") ? x : null;
      }, 330_000, 5000);
      assert.ok(s);
      assert.equal((await events()).filter((e) => e.app === APP).length, 0, "olaylar silinmedi");
      assert.ok(a.calls.some((c) => c.url.endsWith("/api/forget")), "istemci /api/forget çağırmadı");
    });

    // ── LiveOps ──
    const before = (await GET("/api/admin/liveops", ADMIN)).json;
    const prevAdCoin = before.active?.config?.econ?.adCoin ?? DEFAULT_CONFIG.econ.adCoin;
    const target = 5000 * TL;
    assert.notEqual(prevAdCoin, target, "etkin yapılandırma zaten 5000 TL; test anlamsız");
    const goodCfg = { ...structuredClone(DEFAULT_CONFIG), minApp: "1.0.0", maxApp: "9.9.9", econ: { ...structuredClone(DEFAULT_CONFIG.econ), adCoin: target } };
    const draft = async (config, note) => { const r = await api("POST", "/api/admin/liveops/drafts", { key: ADMIN, body: { config, note } }); if (r.json?.id) draftIds.push(r.json.id); return r; };

    await check("liveops: sınır dışı taslak (adCoin > LIMITS.max) geçersiz sayılır, onaylanamaz", async () => {
      const r = await draft({ ...structuredClone(goodCfg), econ: { ...structuredClone(goodCfg.econ), adCoin: LIMITS.adCoin.max + TL } }, "smoke: invalid");
      assert.ok(r.status === 201 || r.status === 200 || r.status === 400, "durum " + r.status);
      if (r.status === 400) return; // sunucu gövdeyi baştan reddetti
      assert.equal(r.json.status, "invalid"); assert.equal(r.json.validation.ok, false); assert.ok(r.json.validation.errors.length > 0);
      const ap = await api("POST", "/api/admin/liveops/drafts/" + r.json.id + "/approve", { key: ADMIN, body: { confirm: "ONAY" } });
      assert.equal(ap.status, 409, "onay " + ap.status);
      expectStatus(await api("POST", "/api/admin/liveops/drafts/" + r.json.id + "/cancel", { key: ADMIN, body: {} }), 200, "iptal");
    });
    let id;
    await check("liveops: admin geçerli taslak (adCoin 5000 TL) oluşturur: doğrulama ok, önizleme (diff + simülasyon)", async () => {
      const r = await draft(goodCfg, "smoke: adCoin 5000 TL");
      expectStatus(r, 201, "taslak");
      id = r.json.id;
      assert.equal(r.json.status, "validated"); assert.equal(r.json.validation.ok, true);
      assert.ok(r.json.diff.some((d) => d.path === "econ.adCoin" && d.to === target), "diff econ.adCoin yok: " + JSON.stringify(r.json.diff).slice(0, 200));
      assert.ok(isObj(r.json.sim), "sim");
      const lo = (await GET("/api/admin/liveops", VIEWER)).json;
      assert.ok(lo.drafts.some((d) => d.id === id && d.status === "validated"), "taslak listede yok");
    });
    await check("liveops: onay yanlış metinle (400) ve izleyici ile (403) reddedilir", async () => {
      assert.equal((await api("POST", "/api/admin/liveops/drafts/" + id + "/approve", { key: ADMIN, body: { confirm: "onay" } })).status, 400);
      assert.equal((await api("POST", "/api/admin/liveops/drafts/" + id + "/approve", { key: VIEWER, body: { confirm: "ONAY" } })).status, 403);
    });
    await check("liveops: onay (ONAY, scheduledFor=şimdi) → scheduled", async () => {
      const r = await api("POST", "/api/admin/liveops/drafts/" + id + "/approve", { key: ADMIN, body: { confirm: "ONAY", scheduledFor: Date.now() - 1000 } });
      expectStatus(r, 200, "onay"); assert.equal(r.json.status, "scheduled");
    });
    await check("liveops: cron yayını (" + (CRON_URL ? "cron elle tetiklenir" : "bir sonraki */15 cron, ≤17 dk yoklama") + ") → etkin adCoin 5000 TL", async () => {
      let last = 0;
      const act = await poll(async () => {
        if (CRON_URL && Date.now() - last > 4000) { last = Date.now(); await fetch(CRON_URL).catch(() => {}); }
        const lo = (await GET("/api/admin/liveops", ADMIN)).json;
        return lo.active?.config?.econ?.adCoin === target ? lo : null;
      }, CRON_URL ? 60_000 : 17 * 60_000, CRON_URL ? 1500 : 15_000);
      published = true;
      assert.equal(act.active.config.econ.adCoin, target);
      assert.ok(act.previous === null ? before.active === null : act.previous.config.econ.adCoin === prevAdCoin, "previous beklenen değil");
    });

    // ── istemci sync ──
    const mkOps = (appVersion, channel) => {
      const calls = [];
      const fetch2 = (url, init) => { calls.push(url); return fetch(BASE + new URL(url).pathname + new URL(url).search, init); };
      return { calls, ops: createLiveOps({ appVersion, platform: "ios", fetch: fetch2, channel: () => channel }) };
    };
    resetActiveConfig();
    const good = mkOps(APP, "staging");
    await check("istemci sync: GET /v1/config 200 uygulanır → etkin adCoin 5000 TL", async () => {
      const r = await good.ops.sync();
      assert.equal(r.status, "applied", JSON.stringify(r));
      assert.equal(adCoin(0), target);
      assert.ok(good.ops.etag());
    });
    await check("istemci sync: ETag ile ikinci istek 304 (not_modified), yapılandırma korunur", async () => {
      assert.equal((await good.ops.sync()).status, "not_modified");
      assert.equal(adCoin(0), target);
      const raw = await api("GET", "/v1/config?app=" + APP + "&p=ios&ch=staging");
      expectStatus(raw, 200, "ham config"); assert.ok(raw.headers.get("etag"));
      expectStatus(await api("GET", "/v1/config?app=" + APP + "&p=ios&ch=staging", { headers: { "if-none-match": raw.headers.get("etag") } }), 304, "ham 304");
    });
    await check("uyumsuz uygulama sürümü (0.9.0 ve 10.0.0) uyumsuz yapılandırma almaz (204/incompatible), varsayılan sürer", async () => {
      resetActiveConfig();
      const wrong = mkOps("10.0.0", "staging");
      assert.equal((await wrong.ops.sync()).status, "incompatible");
      assert.equal(adCoin(0), DEFAULT_CONFIG.econ.adCoin);
      resetActiveConfig();
      assert.equal((await mkOps("0.9.0", "staging").ops.sync()).status, "incompatible");
      assert.equal(adCoin(0), DEFAULT_CONFIG.econ.adCoin);
      expectStatus(await api("GET", "/v1/config?app=0.9.0&p=ios&ch=staging"), 204, "eski sürüm");
      expectStatus(await api("GET", "/v1/config?app=10.0.0&p=ios&ch=staging"), 204, "yeni sürüm");
    });
    await check("kanal: sunucu kanala göre bölmez; production kanalı parametresi uyumsuz yapılandırma üretmez", async () => {
      resetActiveConfig();
      const prod = mkOps(APP, "production");
      assert.ok((await prod.ops.sync()).status === "applied");
      assert.match(prod.calls[0], /ch=production/);
      assert.equal(adCoin(0), target);
    });

    // ── geri alma ──
    await check("liveops: izleyici/yanlış metinle geri alma reddedilir (403/400)", async () => {
      assert.equal((await api("POST", "/api/admin/liveops/rollback", { key: VIEWER, body: { confirm: "GERİ AL" } })).status, 403);
      assert.equal((await api("POST", "/api/admin/liveops/rollback", { key: ADMIN, body: { confirm: "geri al" } })).status, 400);
    });
    await check("liveops: geri alma (GERİ AL) → istemci önceki yapılandırmayı alır", async () => {
      const r = await api("POST", "/api/admin/liveops/rollback", { key: ADMIN, body: { confirm: "GERİ AL" } });
      expectStatus(r, 200, "geri alma"); assert.equal(r.json.ok, true); assert.ok(r.json.version > r.json.from);
      rolledBack = true;
      resetActiveConfig();
      const c = mkOps(APP, "staging");
      assert.equal((await c.ops.sync()).status, "applied");
      assert.equal(adCoin(0), prevAdCoin, "adCoin geri alınmadı");
      const lo = (await GET("/api/admin/liveops", ADMIN)).json;
      assert.equal(lo.active.config.econ.adCoin, prevAdCoin);
    });

    // ── denetim kaydı ──
    await check("denetim kaydı: draft_create, draft_approve, publish, rollback eylemleri görünür", async () => {
      const au = (await GET("/api/admin/audit?limit=200", VIEWER)).json.audit.filter((x) => x.at >= startedAt - 5000);
      const acts = new Set(au.map((x) => x.action));
      for (const want of ["draft_create", "draft_approve", "publish", "rollback"]) assert.ok(acts.has(want), want + " yok; var: " + [...acts].join(","));
      const runs = (await GET("/api/admin/publish-runs", VIEWER)).json.runs.filter((x) => x.at >= startedAt - 5000);
      assert.ok(runs.some((x) => x.result === "published") && runs.some((x) => x.result === "rollback"), "publish-runs: " + runs.map((x) => x.result).join(","));
    });
  } finally {
    // ── temizlik: test kimliklerini unut, LiveOps'u varsayılana/önceki içeriğe geri al, açık taslakları iptal et ──
    await check("temizlik: test kimlikleri unutuldu (onay kapalı), açık taslaklar iptal", async () => {
      for (const { client } of clients) { client.setConsent(false); }
      await sleep(1500);
      for (const id of draftIds) await api("POST", "/api/admin/liveops/drafts/" + id + "/cancel", { key: ADMIN, body: {} }); // 409 (zaten iptal/yayımlanmış) zararsız
      const s = await stats1();
    });
    if (published && !rolledBack) {
      await check("temizlik: LiveOps geri alındı", async () => {
        expectStatus(await api("POST", "/api/admin/liveops/rollback", { key: ADMIN, body: { confirm: "GERİ AL" } }), 200, "geri alma");
      });
    }
    for (const { sql } of clients) try { sql.close(); } catch { /* kapalı */ }
    await check("temizlik: etkin yapılandırmada 5000 TL kalmadı, bekleyen/zamanlanmış taslak yok", async () => {
      const lo = (await GET("/api/admin/liveops", ADMIN)).json;
      assert.notEqual(lo.active?.config?.econ?.adCoin, 5000 * loaded.TL);
      assert.equal(lo.scheduled.length, 0);
      assert.ok(!lo.drafts.some((d) => (d.note || "").startsWith("smoke:")));
    });
    await check("hiçbir istek 5xx dönmedi", async () => assert.deepEqual(server5xx, []));
  }
}

// ═════════════════════════ ana ═════════════════════════
console.log("Duman testi: mod=" + MODE + " ana makine=" + HOST + (MODE === "full" ? " (yazma izinli: " + (LOCAL ? "yerel" : "staging") + ")" : " (salt okunur)"));
try {
  if (MODE === "empty") await emptyMode(); else await fullMode();
} catch (e) {
  console.log("FAIL  beklenmeyen hata — " + redact(String(e?.stack ?? e).split("\n").slice(0, 3).join(" | ")));
  results.push({ name: "beklenmeyen hata", ok: false });
}
const failed = results.filter((r) => !r.ok).length;
console.log("\nSonuç: " + (results.length - failed) + " geçti, " + failed + " kaldı (" + results.length + " kontrol)");
process.exit(failed ? 1 : 0);

import { makeLive, DAY, T0, hbV2 } from "../../../tests/fixtures/live-server-harness.mjs";
// LIVE CONTROL CENTER (yönetim paneli) uçtan uca testleri — yalnız server/live/public içindir; oyunun kendisiyle ilgisi yok.
// Çalıştırma: npm run test:e2e  (server/live içinde). Tarayıcı yolu için PLAYWRIGHT_CHROMIUM_EXECUTABLE (isteğe bağlı).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import net from "node:net";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const here = path.dirname(fileURLToPath(import.meta.url));
const preview = path.join(here, "..", "dev", "preview.mjs");
const artifacts = path.join(here, "artifacts");
const TABS = ["Genel Bakış", "Canlı Oyuncular", "Oyun Analizleri", "Ekonomi", "Reklamlar", "LiveOps", "OTA Güncellemeleri", "Etkinlikler", "Yayın Takvimi", "Sistem Sağlığı", "Değişiklik Geçmişi"];
const VIEWS = [
  { name: "iphone", opts: { viewport: { width: 440, height: 956 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true } },
  { name: "desktop", opts: { viewport: { width: 1440, height: 900 } } },
];

const freePort = () => new Promise((res, rej) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); }); s.on("error", rej); });
let server, port, browser;

before(async () => {
  port = await freePort();
  server = spawn(process.execPath, [preview, String(port)], { stdio: ["ignore", "pipe", "pipe"] });
  let log = "";
  server.stderr.on("data", (d) => (log += d));
  await new Promise((res, rej) => {
    server.stdout.on("data", (d) => { if (String(d).includes("Önizleme")) res(); });
    server.on("exit", (c) => rej(new Error("preview çıktı (" + c + "): " + log)));
    setTimeout(() => rej(new Error("preview başlamadı: " + log)), 20000);
  });
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined });
});
after(async () => { if (browser) await browser.close(); if (server) server.kill(); });

// Her senaryo için bağlam + konsol/sayfa hatası toplayıcı; hata olursa ekran görüntüsü artifacts/ altına yazılır.
async function session(view, fn, label) {
  const ctx = await browser.newContext(view.opts);
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(String(e)));
  try {
    await fn(page, errors);
  } catch (e) {
    fs.mkdirSync(artifacts, { recursive: true });
    await page.screenshot({ path: path.join(artifacts, label.replace(/[^\w]+/g, "_") + ".png"), fullPage: true }).catch(() => {});
    throw e;
  } finally { await ctx.close(); }
}
const url = (fixture) => `http://127.0.0.1:${port}/?fixture=${fixture}`;
async function login(page, fixture, key) {
  await page.goto(url(fixture));
  await page.getByLabel("Erişim anahtarı").fill(key);
  await page.getByRole("button", { name: "Giriş yap" }).click();
}
const openTab = async (page, name) => { await page.getByRole("tab", { name }).click(); await page.waitForTimeout(150); };
const noOverflow = async (page) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), "yatay taşma var");

for (const view of VIEWS) {
  const T = (n, fn) => test(`${view.name}: ${n}`, () => session(view, fn, `${view.name}_${n}`));

  T("geçersiz anahtar giriş ekranında kalır", async (page) => {
    await login(page, "filled", "bad");
    await page.getByText("Anahtar geçersiz.").waitFor();
    assert.ok(await page.locator("#login").isVisible());
    assert.ok(await page.locator("#app").isHidden());
  });

  T("viewer salt okunur", async (page) => {
    await login(page, "filled", "viewer");
    await page.getByText("İzleyici (salt okunur)").waitFor();
    await openTab(page, "LiveOps");
    await page.getByText("İzleyici rolü: yapılandırma salt okunurdur.").waitFor();
    assert.equal(await page.getByRole("button", { name: /Taslak kaydet/ }).count() ? await page.getByRole("button", { name: /Taslak kaydet/ }).isVisible() : false, false);
    assert.equal(await page.getByRole("button", { name: "Onayla ve zamanla" }).count(), 0);
    assert.equal(await page.getByRole("button", { name: "Geri al", exact: true }).count(), 0);
    assert.ok(await page.getByLabel("Reklam ödülü (Ücretsiz sermaye)").isDisabled());
    await openTab(page, "Yayın Takvimi");
    assert.ok(await page.getByLabel("Yayın saati (İstanbul)").isDisabled());
    assert.equal(await page.getByRole("button", { name: "Kaydet", exact: true }).isVisible(), false);
  });

  T("admin girişi", async (page) => {
    await login(page, "filled", "admin-key");
    await page.getByText("Yönetici", { exact: true }).waitFor();
    await openTab(page, "LiveOps");
    assert.ok(await page.getByRole("button", { name: /Taslak kaydet/ }).isVisible());
  });

  for (const fixture of ["filled", "empty"]) {
    T(`${fixture}: 11 sekme açılır, konsol hatası ve yatay taşma yok`, async (page, errors) => {
      await login(page, fixture, "admin-key");
      await page.getByRole("tab", { name: TABS[0] }).waitFor();
      assert.equal(await page.getByRole("tab").count(), 11);
      for (const name of TABS) {
        await openTab(page, name);
        assert.equal(await page.getByRole("tab", { name }).getAttribute("aria-selected"), "true", name);
        assert.ok((await page.locator("#view").innerText()).trim().length > 0, name + " boş");
        await noOverflow(page);
      }
      assert.deepEqual(errors, []);
    });
  }

  T("boş veride 'Henüz veri yok' görünür, sayı uydurulmaz", async (page) => {
    await login(page, "empty", "admin-key");
    await page.getByText("Henüz veri yok").first().waitFor();
    for (const name of ["Genel Bakış", "Oyun Analizleri", "Reklamlar"]) {
      await openTab(page, name);
      assert.ok(await page.getByText("Henüz veri yok").first().isVisible(), name);
    }
    await openTab(page, "Genel Bakış");
    const kpis = await page.locator(".kpi .value").allInnerTexts();
    assert.ok(kpis.length > 0);
    for (const v of kpis) assert.equal(v.trim(), "—");
  });

  T("reklamlar: AdMob bağlı değil ve sanal ödül ayrı", async (page) => {
    await login(page, "empty", "admin-key");
    await openTab(page, "Reklamlar");
    await page.getByText("AdMob bağlı değil — gelir gösterilmiyor").waitFor();
    const real = page.locator("section.real", { hasText: "Gerçek AdMob geliri" });
    const virt = page.locator("section", { hasText: "Oyun içi sanal para ödülü" }).filter({ hasNot: page.locator("section.real") });
    assert.ok(await real.isVisible());
    assert.ok(await virt.first().isVisible());
    assert.equal(await real.getByText("Oyun içi sanal para ödülü").count(), 0);
  });

  T("liveops: sınır dışı değer uyarı + kayıt engeli", async (page) => {
    await login(page, "filled", "admin-key");
    await openTab(page, "LiveOps");
    const input = page.getByLabel("Reklam ödülü (Ücretsiz sermaye)");
    await input.fill("60000");
    await page.getByText(/Sınır dışı/).first().waitFor();
    assert.equal(await input.getAttribute("aria-invalid"), "true");
    await page.getByRole("button", { name: /Taslak kaydet/ }).click();
    // kayıt engellenir: sonuç paneli (onay alanı) oluşmaz
    await page.waitForTimeout(400);
    assert.equal(await page.getByLabel("Onay metni", { exact: true }).count(), 0);
    assert.equal(await page.getByRole("button", { name: "Onayla ve zamanla" }).count(), 0);
  });

  T("liveops: 30000 TL taslağı, 5x uyarısı, ONAY + kutu olmadan onay devre dışı; GERİ AL", async (page) => {
    await login(page, "filled", "admin-key");
    await openTab(page, "LiveOps");
    await page.getByLabel("Reklam ödülü (Ücretsiz sermaye)").fill("30000");
    await page.getByRole("button", { name: /Taslak kaydet/ }).click();
    await page.getByText(/Reklam ödülü varsayılanın 5 katı veya üstü/).waitFor();
    const go = page.getByRole("button", { name: "Onayla ve zamanla" });
    const conf = page.getByLabel("Onay metni", { exact: true });
    const ack = page.getByRole("checkbox", { name: /uyarıyı okudum/ });
    assert.ok(await go.isDisabled());
    await conf.fill("ONAY");
    assert.ok(await go.isDisabled(), "kutu işaretsiz iken devre dışı olmalı");
    await ack.check();
    assert.ok(await go.isEnabled());
    await conf.fill("onay");
    assert.ok(await go.isDisabled(), "ONAY yazılmadan devre dışı olmalı");
    await conf.fill("ONAY");
    await ack.uncheck();
    assert.ok(await go.isDisabled());

    const rb = page.getByRole("button", { name: "Geri al", exact: true });
    const rbConf = page.getByLabel("Geri alma onay metni");
    assert.ok(await rb.isDisabled());
    await rbConf.fill("GERİ");
    assert.ok(await rb.isDisabled());
    await rbConf.fill("GERİ AL");
    assert.ok(await rb.isEnabled());
  });

  T("CSP başlığı var, satır içi script yok", async (page) => {
    const resp = await page.goto(url("filled"));
    const csp = resp.headers()["content-security-policy"];
    assert.ok(csp && csp.includes("script-src 'self'"), "CSP yok: " + csp);
    assert.equal(await page.locator("script:not([src])").count(), 0);
    assert.equal(await page.locator("[onclick], [onload], [onerror]").count(), 0);
  });
  T("yerel Worker: grafik, kaynak filtresi, ücret ve iptal ayrımı", async (page, errors) => {
    const live = makeLive();
    const signal = async (source, sessions, build) => {
      const body = hbV2(await live.register(), {
        ctx: { build },
        counts: { session_start: sessions, purchase_start: 5, purchase_complete: 2, purchase_fail: 3, played_seconds: sessions * 120 },
        insights: { source, purchase_cancel: 2, purchase_technical: 1, background_level: 4 },
        events: [{ seq: 1, at: T0, source, app: "1.2.1", build, type: "purchase_cancel", detail: "<img src=x onerror=alert(1)>" }],
      });
      assert.equal((await live.api("POST", "/api/heartbeat", { body })).status, 200);
    };
    await signal("production", 8, "18");
    await signal("testflight", 3, "19");
    live.sqlite.prepare("INSERT INTO daily_activity(day,id,last_seen,session_start) VALUES(?,?,?,?)").run(Math.floor(T0 / DAY)-1, "old", T0-DAY, 2);
    live.sqlite.exec("INSERT INTO admob_daily VALUES ('2026-12-08',1500000,250,400,300,1,'USD'),('2026-11-29',9000000,1,10,1,1,'TRY')");
    let stats, calls = 0;
    await page.route("**/api/stats?*", async (route) => {
      calls++;
      const u = new URL(route.request().url());
      const r = await live.viewer("GET", u.pathname + u.search);
      stats = r.body;
      await route.fulfill({ status: r.status, json: stats });
    });
    await login(page, "filled", "viewer");
    const online = page.locator('[data-metric="online"]');
    assert.equal(await online.textContent(), "2");
    assert.equal(stats.today.session_start, 11);
    assert.deepEqual(await page.locator(".activity b").allTextContents(), Object.values(stats.activity).map(String));
    const plot = page.locator(".plot").first();
    assert.equal(await plot.locator(".readout strong").textContent(), String(stats.today.installations));
    await plot.press("Home");
    assert.equal(await plot.locator(".readout strong").textContent(), String(stats.days[1].installations));
    await openTab(page, "Reklamlar");
    const metric = async (label) => page.getByText(label, { exact: true }).locator("..").locator("dd").textContent();
    assert.equal(await metric("Kullanıcı iptali"), String(stats.purchases.cancel));
    assert.equal(await metric("Teknik hata"), String(stats.purchases.technical));
    assert.equal(await metric("eCPM"), "6,00 USD");
    assert.equal(await metric("Fill rate"), "%75");
    assert.equal(await metric("Tahmini kazanç"), "1,50 USD");
    assert.equal(calls, 1);
    await page.selectOption("#source", "production");
    await page.getByText("Hesap geneli", { exact: true }).waitFor();
    assert.equal(stats.source, "production");
    await openTab(page, "Genel Bakış");
    assert.equal(await online.textContent(), "1");
    assert.equal(await page.locator(".feed img").count(), 0);
    assert.equal(calls, 2);
    await noOverflow(page);
    assert.deepEqual(errors, []);
    live.sqlite.close();
  });

  T("yükleme, bağlantı kesilmesi, hata ve kurtarma", async (page) => {
    let release;
    const wait = new Promise((resolve) => { release = resolve; });
    await page.route("**/api/stats?*", async (route) => {
      await wait;
      await route.fulfill({ status: 503, json: { error: "deneme" } });
    }, { times: 1 });
    await login(page, "filled", "viewer");
    await page.locator('#notice[data-state="loading"]').waitFor();
    release();
    await page.locator('#notice[data-state="error"]').waitFor();
    await page.click("#refresh");
    await page.locator(".online").waitFor();
    assert.ok(await page.locator("#notice").isHidden());
    await page.context().setOffline(true);
    await page.locator('#notice[data-state="offline"]').waitFor();
    assert.ok(await page.locator(".online").isVisible());
    await page.context().setOffline(false);
    await page.locator("#notice").waitFor({ state: "hidden" });
    await page.click("#logout");
    assert.equal(await page.locator("#view").textContent(), "");
  });
}

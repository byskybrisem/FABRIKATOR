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
  { name: "iphone", opts: { viewport: { width: 430, height: 932 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true } },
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
}

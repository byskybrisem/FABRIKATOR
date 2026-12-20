// 1.3.2 nitel oyun turu: bir oyuncu tipi (PROFILE=A..H) ~10 dk oynar; her dakika ekran görüntüsü (küçük JPEG,
// günlüğe base64) ve ekrandaki metin özeti, ayrıca eylem günlüğü yazılır. Yorumu insan/model günlükten çıkarır.
import { chromium } from "playwright";
const URL0 = "http://127.0.0.1:8081/";
const P = process.env.PROFILE || "A";
const MINUTES = Number(process.env.MINUTES || 10);
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: "tr-TR", timezoneId: "Europe/Istanbul" });
const page = await ctx.newPage();
const t0 = Date.now();
const sec = () => Math.round((Date.now() - t0) / 1000);
const log = (s) => console.log(`[${P} ${sec()}s] ${s}`);
const sel = (id) => `[data-testid="${id}"]`;
const vis = (id) => page.locator(sel(id)).first().isVisible().catch(() => false);
const tap = async (id, why = "") => { try { const l = page.locator(sel(id)).first(); await l.scrollIntoViewIfNeeded({ timeout: 3000 }); await l.tap({ timeout: 4000 }); log(`dokundu ${id}${why ? " (" + why + ")" : ""}`); await page.waitForTimeout(700); return true; } catch { return false; } };
const txt = async (id) => (await page.locator(sel(id)).first().innerText().catch(() => "")).replace(/\s+/g, " ").trim();
let shotN = 0;
async function shot(label) {
  const b = await page.screenshot({ type: "jpeg", quality: 45 }).catch(() => null);
  if (!b) return;
  shotN++;
  console.log(`SHOT ${P}-${String(shotN).padStart(2, "0")}-${label} BEGIN`);
  console.log(b.toString("base64"));
  console.log(`SHOT END`);
}
async function screenText(label) {
  const t = await page.evaluate(() => document.body.innerText).catch(() => "");
  log(`EKRAN ${label}: ` + t.replace(/\s+/g, " ").slice(0, 700));
}
page.on("pageerror", (e) => log("SAYFA HATASI " + String(e).slice(0, 160)));

// Ortak çekirdek döngü: görünen en belirgin ilerleme düğmesine basar; yoksa "Sıradaki adım" kartını izler.
/** Öğe görünür ve üstünde başka katman yok mu (arkada kalan ekranlar sayılmaz). */
async function onTop(l) {
  if (!(await l.isVisible().catch(() => false))) return false;
  await l.scrollIntoViewIfNeeded({ timeout: 2000 }).catch(() => {});
  return l.evaluate((e) => { const r = e.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2; const h = document.elementFromPoint(x, y); return !!h && (e === h || e.contains(h)); }).catch(() => false);
}
async function core(tag) {
  for (const id of ["tutorial-action", "next-batch-deliver", "next-batch-sell", "next-batch-accept", "next-batch-upgrade", "new-product-try", "next-batch-start", "next-batch-buy", "home-sell", "home-stock-step", "quest-upgrade", "quest-deposit", "home-production", "away-ok", "side-daily", "side-hire", "event-good"]) if (await vis(id) && (await tap(id, tag))) return true;
  // Ekranın kendi ana düğmesi (tedarik/ürün): oyuncu onu görür ve basar, sonra fabrikaya döner.
  for (const id of ["sell-chair", "buy-chair", "start-production"]) {
    const l = page.locator(sel(id)).first();
    if ((await onTop(l)) && (await l.getAttribute("aria-disabled").catch(() => null)) !== "true") { await tap(id, "ekrandaki düğme"); await tap("tab-index", "fabrikaya dön"); return true; }
  }
  // Görevler ekranında alınabilir günlük ödül varsa alır.
  for (const dc of await page.locator('[data-testid="daily-login"], [data-testid="daily-free"], [data-testid^="daily-claim-"]').all()) {
    if ((await dc.getAttribute("aria-disabled").catch(() => null)) === "true") continue;
    if (await onTop(dc)) { await dc.tap().catch(() => {}); log("günlük ödül aldı"); await page.waitForTimeout(700); return true; }
  }
  const claim = page.locator('[data-testid^="quest-claim-"]').first();
  if (await onTop(claim)) { await claim.tap().catch(() => {}); log("görev ödülü aldı"); await page.waitForTimeout(600); return true; }
  const guide = page.locator(sel("next-step") + ' [role="button"]').first();
  if (await guide.isVisible().catch(() => false)) {
    log("sıradaki adım kartı: " + (await txt("next-step")).slice(0, 120));
    await guide.tap().catch(() => {}); await page.waitForTimeout(1200);
    for (const id of ["sell-chair", "start-production", "buy-chair", "staff-assign", "deliver-0"]) {
      const l = page.locator(sel(id)).first();
      if (await l.isVisible().catch(() => false)) { const dis = await l.getAttribute("aria-disabled").catch(() => null); if (dis !== "true") { await tap(id, "sıradaki adım"); break; } }
    }
    await tap("tab-index", "fabrikaya dön");
    return true;
  }
  // Başka bir ekranda yapacak bir şey kalmadıysa oyuncu fabrikaya döner (betik orada takılı kalmaz).
  if (!(await onTop(page.locator(sel("screen-factory")).first())) && (await tap("tab-index", "yapacak şey yok, fabrikaya dön"))) return true;
  return false;
}
async function qcTap(n = 3) {
  let hit = 0;
  for (let k = 0; k < n; k++) {
    const l = page.locator('[data-testid^="qc-bad-"]').first();
    if (await l.isVisible().catch(() => false)) { await l.tap({ timeout: 1500 }).then(() => { hit++; }).catch(() => {}); }
    await page.waitForTimeout(400);
  }
  if (hit) log("kalite kontrol: " + hit + " kusurlu yakaladı");
}
async function tab(name) { await tap("tab-" + name, "sekme"); await page.waitForTimeout(1200); }
async function scrollDown(n = 2) { for (let i = 0; i < n; i++) { await page.mouse.move(195, 600); await page.mouse.wheel(0, 500); await page.waitForTimeout(500); } }
async function coachNext() { if (await vis("tutorial-next")) await tap("tutorial-next", "rehber İLERİ"); }

// Profil davranışları: her tur ~20-40 sn; ana döngü hep sürer, profil kendi ilgisine sapar.
const side = {
  A: async (i) => { if (i % 3 === 0) await qcTap(1); if (i % 6 === 5) await page.waitForTimeout(8000); },
  B: async (i) => { await qcTap(2); await coachNext(); if (await vis("tutorial-coach")) log("rehber: " + (await txt("tutorial-coach")).slice(0, 160)); if (i % 4 === 2) { await tab("gorevler"); await screenText("görevler"); await tab("index"); } },
  C: async (i) => { await qcTap(4); const tabs = ["uretim", "sirket", "index"]; if (i % 3 === 1) { await tab(tabs[(i / 3) % 2 | 0]); await scrollDown(2); await screenText("derinlik"); await tab("index"); } if (i === 4) { await page.goto(URL0 + "siparisler").catch(() => {}); await page.waitForTimeout(2500); await screenText("siparişler"); await page.goto(URL0).catch(() => {}); await page.waitForTimeout(2500); await tap("menu-continue"); } },
  D: async (i) => { if (i % 2 === 0 && (await vis("event-other"))) await tap("event-other", "olayda diğer seçim"); if (i % 3 === 1) { await tab("sirket"); await scrollDown(3); await screenText("şirket"); for (const id of ["company-sanayi", "company-luks", "company-kurumsal"]) if (await tap(id)) { await page.waitForTimeout(1500); await screenText(id); break; } await tab("index"); } },
  E: async (i) => { await qcTap(3); if (i % 3 === 0) { await tab("gorevler"); await screenText("görevler"); const c = page.locator('[data-testid*="claim"]').first(); if (await c.isVisible().catch(() => false)) { await c.tap().catch(() => {}); log("görevler: ödül"); } await tab("index"); } },
  F: async (i) => { if (i % 2 === 0) await qcTap(2); if (i % 4 === 1) { await tab("magaza"); await scrollDown(3); await screenText("mağaza"); await tab("index"); } },
  G: async (i) => { await qcTap(3); if (i % 5 === 3) { await page.goto(URL0 + "piyasa").catch(() => {}); await page.waitForTimeout(2500); await tap("menu-continue"); await screenText("satış"); await tap("sell-chair", "elle sat"); await tab("index"); } },
  H: async (i) => { if (i % 4 === 0) { await page.mouse.move(195, 300); await page.mouse.wheel(0, -200); await page.waitForTimeout(1500); log("3B sahneyi izliyor"); } },
};

await page.goto(URL0);
await page.waitForTimeout(6000);
if (await vis("analytics-decline")) await tap("analytics-decline");
await page.waitForSelector(sel("menu-quick-play"), { timeout: 60000 }).catch(() => {});
await shot("menu");
await tap("menu-quick-play", "Hemen oyna");
await page.waitForSelector(sel("screen-factory"), { timeout: 60000 }).catch(() => {});
await page.waitForTimeout(2000);
await shot("acilis");
await screenText("açılış");
let i = 0, nextShot = 60, idle = 0;
const until = t0 + MINUTES * 60_000;
while (Date.now() < until) {
  if (!(await core("döngü"))) { idle += 3; await page.waitForTimeout(3000); }
  try { await side[P](i); } catch (e) { log("yan eylem hatası " + String(e).slice(0, 80)); }
  if (sec() >= nextShot) { await shot(Math.round(sec() / 60) + "dk"); await screenText(Math.round(sec() / 60) + ". dakika"); nextShot += 75; }
  i++;
  await page.waitForTimeout(1500);
}
await shot("son");
await screenText("son");
const hud = await page.evaluate(() => document.body.innerText.match(/₺[\d.,]+/)?.[0] ?? "").catch(() => "");
log("SON KASA " + hud);
log("BOŞ SANİYE " + idle);
log("YILDIZ/QC " + (await page.evaluate(() => document.body.innerText).catch(() => "")).replace(/\s+/g, " ").match(/Kalite kontrol[^·]{0,40}·[^0-9]{0,30}\d\/\d/)?.[0]);
log("SON EKRAN " + (await page.evaluate(() => document.body.innerText).catch(() => "")).replace(/\s+/g, " ").match(/Rehber \d+\/\d+|Görev \d\/9[^0-9]{0,30}/g)?.join(" | "));
await browser.close();

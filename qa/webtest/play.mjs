// FABRİKATÖR 1.3.2 ilk dakika: 8 oyuncu tipi (A–H) gerçek Chromium'da, 390×844 dokunmatik, Türkçe.
// Her profil boş bir bağlamla başlar. Rapor: qa/webtest/out/report.json + ekran görüntüleri.
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
const URL0 = process.env.GAME_URL || "http://127.0.0.1:8081/";
const OUT = new URL("./out/", import.meta.url).pathname;
await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const report = {};
const sel = (id) => `[data-testid="${id}"]`;

async function newPlayer(name) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "tr-TR", timezoneId: "Europe/Istanbul" });
  const page = await ctx.newPage();
  const r = { checks: [], errors: [], times: {} };
  report[name] = r;
  page.on("pageerror", (e) => r.errors.push(String(e).slice(0, 200)));
  page.on("console", (m) => { if (m.type() === "error") r.errors.push(m.text().slice(0, 200)); });
  const t0 = Date.now();
  await page.goto(URL0);
  const p = {
    page, r, ctx,
    check: (what, ok, note = "") => r.checks.push({ what, ok: !!ok, note: String(note) }),
    mark: (k) => (r.times[k] = Math.round((Date.now() - t0) / 100) / 10),
    shot: (n) => page.screenshot({ path: OUT + name + "_" + n + ".png" }),
    has: (id) => page.locator(sel(id)).first().isVisible().catch(() => false),
    wait: (id, ms = 30000) => page.waitForSelector(sel(id), { state: "visible", timeout: ms }).then(() => true, () => false),
    // Kaydırmadan görünür mü ve üstünde başka bir şey (rehber kartı) var mı?
    exposed: (id) => page.evaluate((id) => {
      const el = [...document.querySelectorAll(`[data-testid="${id}"]`)].find((e) => e.getBoundingClientRect().height > 0);
      if (!el) return { found: false };
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2)));
      const owner = hit && hit.closest("[data-testid]");
      return { found: true, inView: r.top >= 0 && r.bottom <= innerHeight, onTop: !!hit && el.contains(hit), top: Math.round(r.top), bottom: Math.round(r.bottom),
        hitBy: hit && !el.contains(hit) ? (owner ? owner.getAttribute("data-testid") : hit.tagName) + " · " + (hit.textContent || "").trim().slice(0, 60) : undefined };
    }, id),
    tap: async (id) => { const l = page.locator(sel(id)).first(); await l.scrollIntoViewIfNeeded().catch(() => {}); await l.tap({ timeout: 8000 }); await page.waitForTimeout(400); },
    text: (id) => page.locator(sel(id)).first().innerText().catch(() => ""),
  };
  return p;
}

async function enter(p) {
  if (await p.wait("analytics-consent", 60000)) await p.tap("analytics-decline");
  await p.wait("menu-quick-play", 30000);
  p.mark("menu");
  await p.shot("0_menu");
  await p.tap("menu-quick-play");
  const ok = await p.wait("screen-factory", 30000);
  p.mark("factory");
  await p.page.waitForTimeout(1200);
  return ok;
}
async function produce(p) {
  const ex = await p.exposed("tutorial-action");
  p.check("ilk üretim düğmesi kaydırmadan görünür ve üstü açık", ex.found && ex.inView && ex.onTop, JSON.stringify(ex));
  await p.tap("tutorial-action");
  const running = await p.wait("tutorial-running", 10000);
  p.mark("firstProduction");
  p.check("üretim başladı (sayaç kartta)", running);
  return running;
}
async function sell(p) {
  const ready = await p.wait("tutorial-action", 30000);
  p.mark("readyToSell");
  const label = await p.text("tutorial-action");
  p.check("satış düğmesi kasaya giren tutarı gösteriyor", /Kasaya/i.test(label), label.replace(/\s+/g, " "));
  const ex = await p.exposed("tutorial-action");
  p.check("satış düğmesi kaydırmadan görünür ve üstü açık", ex.found && ex.inView && ex.onTop, JSON.stringify(ex));
  await p.tap("tutorial-action");
  const sold = await p.wait("first-sale", 10000);
  p.mark("firstSale");
  p.check("ilk satış yapıldı", ready && sold);
}
async function timerConsistency(p) {
  await p.page.waitForTimeout(3000);
  const t = await p.text("production-panel");
  const pct = Number((t.match(/%\s?(\d+)/) || t.match(/(\d+)\s?%/) || [])[1]);
  const mm = t.match(/(\d{2}):(\d{2})/);
  const left = mm ? Number(mm[1]) * 60 + Number(mm[2]) : NaN;
  const coach = await p.text("tutorial-running");
  const expect = Math.round(((15 - left) / 15) * 100);
  p.check("yüzde ile kalan süre aynı çevrimden (15 sn)", Number.isFinite(pct) && Number.isFinite(left) && left <= 15 && Math.abs(pct - expect) <= 15, `%${pct} · ${left} sn · kart: ${coach.replace(/\s+/g, " ")}`);
  p.check("ilk satıştan önce hızlandırma reklamı yok", !(await p.has("ad-speedup")));
}

const profiles = {
  // A: kısa mola, okumaz: en belirgin düğmeye basar.
  A: async (p) => { await enter(p); await p.shot("1"); await produce(p); await p.shot("2"); await sell(p); await p.shot("3"); },
  // B: meraklı, okur: rehber sayacını izler, İLERİ ile ilerler.
  B: async (p) => {
    await enter(p);
    const o1 = await p.text("tutorial-coach"); p.check("rehber 1/10 ile başlar", /1\s*\/\s*10/.test(o1), o1.split("\n")[0]);
    await produce(p); await sell(p);
    await p.page.waitForTimeout(800);
    const a = (await p.text("tutorial-coach")).split("\n")[0];
    await p.tap("tutorial-next"); await p.page.waitForTimeout(800);
    const b = (await p.text("tutorial-coach")).split("\n")[0];
    const n = (s) => Number((s.match(/(\d+)\s*\/\s*10/) || [])[1]);
    p.check("İLERİ sayacı bir artırır (atlamaz)", n(b) === n(a) + 1, `${a} → ${b}`);
    await p.shot("rehber");
    const h1 = await p.page.locator('[data-testid="tutorial-coach"]').first().boundingBox();
    await p.page.waitForTimeout(11000);
    const h2 = await p.page.locator('[data-testid="tutorial-coach"]').first().boundingBox();
    p.check("bilgi adımı 10 sn sonra tek satıra küçülür", h1 && h2 && h2.height < h1.height * 0.8 && !(await p.has("tutorial-next")), `${Math.round(h1?.height ?? 0)} → ${Math.round(h2?.height ?? 0)} px`);
    await p.shot("kucuk");
    await p.tap("tutorial-toggle"); await p.page.waitForTimeout(600);
    p.check("küçük rehbere dokununca yeniden açılır", await p.has("tutorial-next"));
  },
  // C: derinlik: ürün kartını okur, oradan üretir; süre tutarlılığı.
  C: async (p) => {
    await enter(p);
    await p.tap("tab-uretim"); await p.page.waitForTimeout(1000); await p.shot("uretim");
    await p.page.goto(URL0 + "urun?id=chair"); await p.wait("start-production", 20000); await p.page.waitForTimeout(800);
    const sub = await p.text("start-production");
    p.check("ürün kartı ilk parti süresini 15 sn gösterir", /15\s*sn|0:15|00:15/.test(sub) && !/1\s*dk/.test(sub), sub.replace(/\s+/g, " "));
    await p.shot("urun");
  },
  // D: tema/hikâye: Şirket sekmesi, kaydırır; sekmeler doğru koordinatla açılır.
  D: async (p) => {
    await enter(p);
    await p.tap("tab-sirket"); const ok = await p.wait("screen-company", 10000); p.check("Şirket sekmesi açılır", ok);
    await p.page.mouse.wheel(0, 600); await p.page.waitForTimeout(600); await p.shot("sirket");
    await p.tap("tab-gorevler"); p.check("Görevler sekmesi açılır", await p.wait("screen-tasks", 10000));
    // Tanı: günlük giriş ödülü web'de kasaya giriyor mu?
    const cashOf = async () => Number(((await p.page.evaluate(() => document.body.innerText)).match(/₺([\d.]+)/) || [])[1]?.replace(/\./g, "") || NaN);
    const c0 = await cashOf();
    const has = await p.has("daily-login");
    if (has) { await p.page.locator('[data-testid="daily-login"]').first().scrollIntoViewIfNeeded().catch(() => {}); await p.tap("daily-login"); await p.page.waitForTimeout(1500); }
    const c1 = await cashOf();
    const toast = (await p.page.evaluate(() => document.body.innerText)).replace(/\s+/g, " ").match(/.{0,60}(alındı|hata|Yükleniyor|sürüyor|verilemedi).{0,60}/)?.[0] ?? "";
    p.check("günlük giriş ödülü kasaya girer (tanı)", has && c1 > c0, `${c0} → ${c1} ${toast}`);
    const hasFree = await p.has("daily-free");
    if (hasFree) { await p.page.locator('[data-testid="daily-free"]').first().scrollIntoViewIfNeeded().catch(() => {}); await p.tap("daily-free"); await p.page.waitForTimeout(1500); }
    const c2 = await cashOf();
    const t2 = (await p.page.evaluate(() => document.body.innerText)).replace(/\s+/g, " ").match(/.{0,60}(alındı|hata|Yükleniyor|sürüyor|verilemedi|Reklam).{0,60}/)?.[0] ?? "";
    p.check("günlük ücretsiz paket kasaya girer (tanı)", hasFree && c2 > c1, `${c1} → ${c2} ${t2}`);
  },
  // E: tamamlama: görev şeridine dokunur.
  E: async (p) => {
    await enter(p);
    const q = await p.text("quest-bar");
    await p.tap("quest-bar"); await p.page.waitForTimeout(800);
    p.check("görev şeridi stok yokken boş Satış ekranına götürmez", !(await p.has("screen-market")) && (await p.has("screen-factory")), q.replace(/\s+/g, " "));
    await produce(p);
    const q2 = await p.text("quest-bar"); p.check("üretimde görev şeridi sayacı gösterir", /Kalan|üretiliyor/i.test(q2), q2.replace(/\s+/g, " "));
    await sell(p);
  },
  // F: satın almaya açık: Mağaza'yı açar, sonra oynar; ilk partide reklam yok.
  F: async (p) => {
    await enter(p);
    await p.tap("tab-magaza"); p.check("Mağaza sekmesi açılır", await p.wait("screen-store", 10000)); await p.shot("magaza");
    await p.tap("tab-index").catch(() => p.page.goto(URL0)); await p.wait("screen-factory", 15000);
    await produce(p); await timerConsistency(p); await p.shot("uretimde");
  },
  // G: ücretsiz: tam döngü, malzeme al, ikinci parti; tedarik düğmesi kartın altında kalmaz.
  G: async (p) => {
    await enter(p); await produce(p); await sell(p);
    if (await p.has("first-name-later")) await p.tap("first-name-later");
    await p.tap("next-batch-buy"); const st = await p.wait("next-batch-start", 8000);
    p.check("malzeme alınınca 'Sonraki partiyi başlat' çıkar (Ürün seç döngüsü yok)", st);
    await p.shot("malzeme");
    await p.tap("next-batch-start"); await p.page.waitForTimeout(800);
    const panel = (await p.text("production-panel")).replace(/\s+/g, " ");
    p.check("ikinci parti başladı", /çalışıyor|ÇALIŞIYOR/i.test(panel) && !(await p.has("next-batch-start")), panel.slice(0, 120));
    // Tedarik ekranı rehber açıkken: en alta kaydırınca alım düğmesi kartın altında kalmamalı.
    // Oyun içinden gidilir (sayfayı yeniden yüklemek ana menüyü açar ve her şeyin üstüne çıkar).
    await p.tap("quick-depo"); await p.wait("buy-chair", 15000);
    // Oyuncu düğmeyi ekranın ortasına kadar kaydırır: rehber kartı onu örtmemeli (alt boşluk kart boyu kadar).
    await p.page.locator('[data-testid="buy-chair"]').first().evaluate((e) => e.scrollIntoView({ block: "center" }));
    await p.page.waitForTimeout(600);
    const ex = await p.exposed("buy-chair");
    p.check("tedarik 'malzeme al' düğmesi rehber kartının altında kalmaz", ex.found && ex.onTop, JSON.stringify(ex));
    await p.shot("tedarik");
  },
  // H: video: en hızlı yol.
  H: async (p) => { await enter(p); await produce(p); await timerConsistency(p); await sell(p); await p.shot("son"); },
};

for (const [name, run] of Object.entries(profiles)) {
  const p = await newPlayer(name);
  try { await run(p); } catch (e) { p.check("akış hatasız tamamlandı", false, String(e).slice(0, 300)); await p.shot("hata").catch(() => {}); }
  await p.ctx.close();
}
await browser.close();
await writeFile(OUT + "report.json", JSON.stringify(report, null, 2));
let fail = 0;
for (const [n, r] of Object.entries(report)) {
  console.log(`== ${n} · süreler ${JSON.stringify(r.times)}`);
  for (const c of r.checks) { console.log(`${c.ok ? "OK  " : "HATA"} ${c.what}${c.note ? " · " + c.note : ""}`); if (!c.ok) fail++; }
  const errs = [...new Set(r.errors)].filter((e) => !/useNativeDriver|ReadPixels|GPU stall|WebGL/i.test(e));
  if (errs.length) console.log("konsol hataları: " + errs.slice(0, 5).join(" | "));
}
console.log("HATA SAYISI " + fail);

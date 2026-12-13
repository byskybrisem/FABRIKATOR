// FABRİKATÖR LIVE CONTROL CENTER — panel istemcisi. Bağımlılıksız ES modülleri; anahtar yalnız bellekte
// ("beni hatırla" seçilirse sessionStorage). Veri yoksa açıkça "Henüz veri yok"; tahmin/örnek gösterilmez.
import { h, s, clear, num, num1, tl, dt, dtFull, clock, dayLabel, duration, sum } from "./util.js";
import * as C from "./charts.js";
import { createLiveops } from "./liveops.js";

const $ = (id) => document.getElementById(id);
const SKEY = "fabLiveKey";
const REFRESH_MS = 30000;
// Ortak çizgi simgeleri ve statik ışık şeritleri. Harici font, ağ isteği veya animasyon döngüsü yok.
const paths = {
  overview: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  players: "M15 21v-2a6 5 0 0 0-12 0v2M9 3a4 4 0 1 0 .01 8A4 4 0 1 0 9 3M16 4q7 3 0 7m1 4q5 1 4 6",
  analytics: "M4 20v-6m8 6V4m8 16V9",
  economy: "M3 6h17V3L4 5q-2 0-2 3v11h19V8M21 11h-6v5h6",
  ads: "M4 4h16q2 0 2 2v12q0 2-2 2H4q-2 0-2-2V6q0-2 2-2ZM10 8l6 4-6 4z",
  liveops: "M3 7h4m4 0h10M3 17h10m4 0h4M7 4h4v6H7zM13 14h4v6h-4z",
  ota: "M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5",
  events: "M13 2 4 14h7l-1 8 10-13h-8z",
  schedule: "M3 5h18v16H3zM7 3v4m10-4v4M3 10h18",
  health: "M2 12h5l3-8 4 16 3-8h5",
  audit: "M3 10a9 9 0 1 1 1 7M3 5v5h5m4-3v6l3 2",
  production: "M3 21V10l6-4v5l6-4v5l3-2V3h3v18zM7 16h1m3 0h1m3 0h1",
  sales: "M3 4h3l3 12h10l2-8H7m3 12h.1m7.9 0h.1",
  tutorial: "M2 8l10-5 10 5-10 5zM6 11v6l6 3 6-3v-6m4-3v8",
  error: "M12 3 2 21h20zM12 10v4m0 3h.1",
};
const glyph = (id) => s("svg", { class: "glyph", viewBox: "0 0 24 24", "aria-hidden": "true" }, s("path", { d: paths[id] }));
function light() {
  for (let i = 0; i <= 48; i++) {
    const t = i / 48;
    const d = `M-5 ${195-75*t} C245 ${-210+390*t} 350 ${445-290*t} 566 ${144-48*t} S820 ${-30+400*t} 1005 ${120-100*t}`;
    $("threads").append(s("path", { d, opacity: .16 + .66 * Math.pow(Math.abs(2*t-1), 5), "stroke-width": i % 48 ? 1 : 2 }));
  }
}
const TABS = [
  ["overview", "Genel Bakış"], ["players", "Canlı Oyuncular"], ["analytics", "Oyun Analizleri"], ["economy", "Ekonomi"],
  ["ads", "Reklamlar"], ["liveops", "LiveOps"], ["ota", "OTA Güncellemeleri"], ["events", "Etkinlikler"],
  ["schedule", "Yayın Takvimi"], ["health", "Sistem Sağlığı"], ["audit", "Değişiklik Geçmişi"],
];
const NEEDS = {
  overview: ["stats"], players: ["stats"], analytics: ["stats"], economy: ["stats"], ads: ["stats"], liveops: ["liveops"],
  ota: ["ota"], events: ["events", "liveops"], schedule: ["liveops", "runs"], health: ["runs", "stats"], audit: ["audit"],
};
const scope = () => S.source === "all" ? "" : "&source=" + encodeURIComponent(S.source);
const URLS = (range) => ({
  stats: "/api/stats?range=" + range + scope(), events: "/api/events?limit=50" + scope(), liveops: "/api/admin/liveops", audit: "/api/admin/audit?limit=100",
  runs: "/api/admin/publish-runs", ota: "/api/admin/ota",
});

const FRESH_MS = 15000, HEALTH_MS = 120000;
const S = { source: "all", seq: 0, pending: new Map(), key: "", role: null, tab: "overview", range: 7, D: {}, errs: {}, lastOk: 0, busy: false, health: null, timer: null, gen: 0, tags: {}, hAt: 0 };
const compact = new Intl.NumberFormat("tr-TR", { notation: "compact", maximumFractionDigits: 1 });
const compactTl = (kurus) => compact.format(Number(kurus) / 100) + " TL";
const isAdmin = () => S.role === "admin";

// ---- ağ -----------------------------------------------------------------------------
class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
async function api(method, path, body) {
  const gen = S.gen;
  const init = { method, cache: "no-store", headers: { Accept: "application/json" } };
  if (method === "GET") init.signal = AbortSignal.timeout(15000);
  if (S.key) init.headers.Authorization = "Bearer " + S.key;
  if (body !== undefined) { init.headers["Content-Type"] = "application/json"; init.body = JSON.stringify(body); }
  // GET'lerde ETag/If-None-Match: değişmeyen yanıt 304 döner ve bellekteki gövde kullanılır (indirme + ayrıştırma yok).
  const tag = method === "GET" ? S.tags[path] : null;
  if (tag?.etag) init.headers["If-None-Match"] = tag.etag;
  const r = await fetch(path, init);
  if (gen !== S.gen) throw new Error("Oturum değişti");
  if (r.status === 304 && tag) { tag.at = Date.now(); return tag.data; }
  let j = null;
  try { j = await r.json(); } catch { /* gövde yok */ }
  if (gen !== S.gen) throw new Error("Oturum değişti");
  if (method === "GET" && r.ok && !j) throw new Error("Geçersiz yanıt");
  if (method === "GET" && r.ok && j !== null) { const et = r.headers.get("etag"); if (et || path.startsWith("/api/stats?")) S.tags[path] = { etag: et, data: j, at: Date.now() }; else delete S.tags[path]; }
  if (r.status === 401 || (r.status === 403 && method === "GET")) { lock("Oturum geçersiz veya yetkisiz. Anahtarı yeniden girin."); throw new HttpError(r.status, "yetkisiz"); }
  if (!r.ok) throw new HttpError(r.status, (j && (j.error || j.message)) || "HTTP " + r.status);
  return j;
}
const get = (p) => api("GET", p);

// ---- görünüm yardımcıları -----------------------------------------------------------
function toast(msg, kind = "ok") {
  const t = h("div", { class: "toast " + kind, role: "status" }, msg);
  $("toasts").append(t);
  setTimeout(() => t.remove(), 6000);
}
const card = (title, body, { sub, cls, note } = {}) => h("section", { class: "glass card " + (cls || "") }, h("header", null, h("h3", null, title), sub ? h("small", null, sub) : null), body, note ? h("p", { class: "note" }, note) : null);
function kpi(icon, label, value, tone, sub, format = num) {
  return h("div", { class: "glass kpi", vars: { "--tone": tone, "--wash": tone + "1b" } },
    h("div", { class: "label" }, h("div", { class: "icon" }, glyph(icon)), label),
    h("div", { class: "value" }, counter(icon, value, value == null ? num : format)), sub ? h("small", null, sub) : null);
}
const kv = (rows) => h("dl", { class: "kv" }, rows.map(([k, v]) => h("div", null, h("dt", null, k), h("dd", null, v))));
const list = (a) => (Array.isArray(a) ? a : []);
const pairs = (a, label = (x) => String(x)) => list(a).map((x) => ({ label: label(x.key), value: Number(x.value) || 0 }));
const grid = (...kids) => h("div", { class: "cols" }, kids);

function defsNotes(stats, re) {
  const d = stats && stats.definitions;
  if (!d) return null;
  const items = Array.isArray(d) ? d.map((v, i) => [String(i), v]) : Object.entries(d);
  const sel = items.filter(([k, v]) => typeof v === "string" && (!re || re.test(k)));
  if (!sel.length) return null;
  return h("div", { class: "defs" }, sel.map(([, v]) => h("p", null, v)));
}

// ---- veri hazırlama --------------------------------------------------------------------
const playersOf = (r) => Number(r && (r.installations ?? r.players)) || 0;
function seriesDays(stats, n) {
  const rows = list(stats && stats.days);
  if (!rows.length) return [];
  return rows.slice().sort((a, b) => a.day - b.day).slice(-n);
}
function totals(stats, range) {
  if (!stats) return null;
  if (range === 1) return stats.today || null;
  const t = {};
  for (const r of list(stats.days)) for (const [k, v] of Object.entries(r)) if (k !== "day" && typeof v === "number") t[k] = (t[k] || 0) + v;
  if (t.players !== undefined && t.installations === undefined) t.installations = t.players;
  if (stats.totals && Number.isFinite(stats.totals.personDays)) t.installations = stats.totals.personDays;
  return list(stats.days).length ? t : null;
}
const hasStats = (st) => !!st && (list(st.days).length > 0 || Number(st.online) > 0 || Number(st.today && playersOf(st.today)) > 0);
const noData = (text) => C.empty("Henüz veri yok", text || "Onay veren oyunculardan veri geldikçe burada görünür.");

// ---- sekmeler -----------------------------------------------------------------------------------
const rangeLabel = () => (S.range === 1 ? "bugün" : "son " + S.range + " gün");
const needStats = (st) => (st ? null : h("div", { class: "glass card" }, C.empty("Veri alınamadı", S.errs.stats || "Bağlantıyı kontrol edin.")));

const sourceName = (v) => ({ production: "Production", testflight: "TestFlight / sandbox", developer: "Geliştirici", mixed: "Karışık" })[v] || "Bilinmeyen";
const buildName = (e) => e.build ? [e.platform, e.app, "#" + e.build].filter(Boolean).join(" ") : "Build bilinmiyor";
const rate = (a, b) => Number.isFinite(a) && b > 0 && a >= 0 && a <= b ? "%" + num1(100 * a / b) : "Yetersiz veri";
const counter = (key, value, format = num) => h("span", { "data-metric": key }, format(value));
function liveHero(st) {
  const today = st.today || {};
  const active = playersOf(today) > 0 || st.online > 0;
  const short = st.activity?.[5] === null;
  return h("section", { class: "glass hero online" },
    s("svg", { class: "wave", "aria-hidden": "true" }, s("use", { href: "#ribbon" })),
    h("div", { class: "current" },
      h("div", { class: "eyebrow" }, h("i", { class: "dot" }), "Çevrimiçi oyuncular"),
      h("div", { class: "number" }, counter("online", active ? st.online : null)),
      h("small", null, short ? "UTC gün başından beri" : "Son 5 dk · benzersiz kurulum")),
    h("div", { class: "activity" }, [5,15,30,60].map((m) => h("div", null, h("small", null, m + " dk"),
      h("b", null, counter("window" + m, active ? (st.activity ? st.activity[m] : m === 5 ? st.online : null) : null))))),
    h("div", { class: "timestamp" }, glyph("audit"), "Son veri " + (st.now ? clock(st.now) : "—")),
    Object.values(st.activity || {}).includes(null) ? h("small", { class: "boundary" }, "UTC gün sınırını aşan aralıklar ölçülemiyor.") : null);
}

function eventFeed(ev, compact = false) {
  return ev.length ? h("ul", { class: "feed" }, ev.map((e) => h("li", { class: evClass(e.type) },
    h("time", null, compact ? clock(e.at) : dt(e.at)),
    h("div", null, h("b", null, EV[e.type] || e.type), h("small", null, buildName(e) + " · " + sourceName(e.source)),
      !compact && e.detail ? h("p", null, e.detail) : null)))) : noData("Henüz olay yok.");
}
function viewOverview() {
  const st = S.D.stats;
  if (!st) return [needStats(st)];
  const t = totals(st, S.range), ok = hasStats(st) && t;
  const rows = seriesDays(st, S.range);
  const today = st.today || {};
  return [
    liveHero(st),
    ok ? null : noData(),
    h("div", { class: "kpis" },
      kpi("players", "Bugün benzersiz", playersOf(today) > 0 ? playersOf(today) : null, "#5ff3bb", "UTC · kurulum"),
      kpi("audit", "Ort. oturum", ok && t.session_start && Number.isFinite(t.played_seconds) ? t.played_seconds / t.session_start : null, "#87baff", rangeLabel(), duration),
      kpi("production", "Üretim", ok ? t.production_started : null, "#c09aff", rangeLabel()),
      kpi("sales", "Satış", ok ? t.sale_completed : null, "#ffbe83", rangeLabel())),
    h("div", { class: "overview-grid" },
      card("Günlük aktif oyuncu", C.line(rows.map((r) => ({ label: dayLabel(r.day), value: playersOf(r) })), { label: "Günlük aktif oyuncu" }),
        { sub: ok ? num(t.installations) + " kişi-gün · " + num(st.totals?.daysWithData) + " gün veri" : null }),
      card("Canlı olay akışı", eventFeed(list(st.recentEvents).slice(0,4), true), { cls: "recent" })),
    h("div", { class: "kpis" },
      kpi("health", "Oturum", ok ? t.session_start : null, "#79dcff", ok && Number.isFinite(t.played_seconds) ? duration(t.played_seconds) + " toplam" : null),
      kpi("tutorial", "İlk adımlar", ok ? t.tutorial_complete : null, "#85a7ff", "İlk üretim ve satış"),
      kpi("economy", "Satın alma", ok ? t.purchase_complete : null, "#c09aff", "Uygulama olayı"),
      kpi("error", "Oyun hatası", ok ? t.error_count : null, "#ff95a9", rangeLabel())),
    grid(buildCard(st), card("Kanal dağılımı", C.donut(pairs(st.channels), { label: "Kanal dağılımı", centerLabel: "kişi-gün" }), { sub: rangeLabel() })),
    h("details", { class: "glass card" }, h("summary", null, "Veri tanımları"), defsNotes(st)),
  ];
}
function buildCard(st) {
  const rows = list(st.builds).map((r) => ({ label: buildName(r) + " · " + sourceName(r.source), value: r.players }));
  return card("Build dağılımı", C.hbars(rows, { label: "Build dağılımı" }), { sub: "Kişi-gün · günün son bildirimi" });
}

function viewPlayers() {
  const st = S.D.stats;
  if (!st) return [needStats(st)];
  const byDay = new Map();
  for (const x of list(st.hourly)) { const r = byDay.get(x.day) || new Array(24).fill(0); if (x.hour >= 0 && x.hour < 24) r[x.hour] = Number(x.players) || 0; byDay.set(x.day, r); }
  const heat = [...byDay.entries()].sort((a, b) => a[0] - b[0]).map(([day, cells]) => ({ label: dayLabel(day), cells }));
  const ver = list(st.versions);
  const plat = new Map();
  for (const x of ver) plat.set(x.platform, (plat.get(x.platform) || 0) + (Number(x.players) || 0));
  return [
    liveHero(st), grid(buildCard(st), buildPerformance(st)),
    card("Oyuncu yoğunluğu · saat (UTC) × gün", C.heatmap(heat, { label: "Saat ve gün bazında oyuncu yoğunluğu" }), { sub: "Koyu = daha çok oyuncu", note: "Saatler UTC değeridir (İstanbul = UTC+3) ve en fazla son 7 günü kapsar; yalnız ölçülen saatler renklidir." }),
    grid(
      card("Sürüm dağılımı", C.columns(ver.map((x) => x.app + " " + String(x.platform || "").slice(0, 3)), [{ name: "Oyuncu", color: C.PALETTE[1], values: ver.map((x) => Number(x.players) || 0) }], { label: "Sürüm dağılımı" })),
      card("Platform", C.donut([...plat.entries()].map(([k, v]) => ({ label: String(k), value: v })), { label: "Platform dağılımı", centerLabel: S.range === 1 ? "kurulum" : "kişi-gün" })),
      card("Kanal", C.donut(pairs(st.channels), { label: "Kanal dağılımı", centerLabel: S.range === 1 ? "kurulum" : "kişi-gün" })),
      card("Yapılandırma sürümü", C.hbars(list(st.configs).map((x) => ({ label: "v" + x.version, value: Number(x.players) || 0 })), { label: "Yapılandırma sürümü kullanan oyuncular" }), { sub: "Hangi LiveOps sürümünü uyguluyorlar" })),

    defsNotes(st, /^(online|totals|distributions|hourly)$/) ? card("Tanımlar", defsNotes(st, /^(online|totals|distributions|hourly)$/)) : null,
  ];
}

function buildPerformance(st) {
  const builds = list(st.buildEvents);
  const label = (x) => buildName(x) + " · " + sourceName(x.source);
  const metrics = [["events","Olaylar"], ["session_start","Oturum"], ["production_started","Üretim"], ["sale_completed","Satış"],
    ["tutorial_complete","Eğitim"], ["purchase_start","Satın alma girişimi"], ["purchase_complete","Satın alma"], ["error","Hata"]];
  const graph = h("div");
  const select = h("select", { "aria-label": "Build metriği", onchange: () => { S.buildMetric = select.value; draw(); } }, metrics.map(([key, name]) => h("option", { value: key }, name)));
  if (S.buildMetric) select.value = S.buildMetric;
  function draw() {
    graph.replaceChildren(C.hbars(builds.map((v) => ({ label: label(v), value: v[select.value] })), { label: "Build performansı", color: C.PALETTE[4] }));
  }
  draw();
  return card("Build performansı", builds.length ? [select, graph] : noData("Olay anında build kaydedilmemiş."),
    { note: "Yalnız sürümü bilinen olaylar. Akış sınırı nedeniyle toplam sayaçlardan farklı olabilir." });
}

const stages = ["Görevler", "Alım", "Atama", "Üretim", "Satış", "Sipariş", "Kasa", "Hatlar", "Şirket", "Görevlerim", "Mağaza", "Yükseltme", "Tamamlandı"];
function behaviorCards(st) {
  const b = st.behavior || {};
  const rows = list(b.tutorial);
  const timing = (key) => Number.isFinite(b[key + "Seconds"]) ? num1(b[key + "Seconds"]) + " sn" + " · " + num(b[key + "Samples"]) + " ölçüm" : "Yetersiz veri";
  const cohorts = list(b.retention);
  return [
    grid(
      card("Oyuncu tutma", h("div", { class: "retention" }, [1,3,7,30].map((d) => {
        const r = cohorts.find((v) => v.day === d);
        return h("div", null, h("small", null, "D" + d), h("b", null, r?.rate != null ? rate(r.returned, r.cohort) : "—"),
          h("small", null, r?.rate != null ? num(r.returned) + " / " + num(r.cohort) : "Veri yok"));
      })), { note: S.source !== "all" ? "Yalnız tüm kaynaklarda hesaplanır." : "Onay gününden tam D gün sonra dönen kurulumlar. Yalnız kapanmış, ölçülebilir günler." }),
      card("İlk harekete kadar süre", kv([["İlk üretim", timing("firstProduction")], ["İlk satış", timing("firstSale")]]), { sub: "Onaydan itibaren ortalama süre" })),
    grid(card("Eğitim hunisi", rows.length ? C.columns(rows.map((r) => String(r.step)), [
      { name: "Ulaşan", color: C.PALETTE[4], values: rows.map((r) => r.reached) },
      { name: "Atlayan", color: C.PALETTE[1], values: rows.map((r) => r.skipped) }],
      { label: "Eğitim", details: stages }) : noData("Henüz eğitim adımı bildirilmedi."),
      { sub: "Adım başına kişi-gün · 13. adım tamamlanma", note: "Atlayanlar eğitimi açıkça geçenlerdir. Uygulamayı kapatmak kalıcı ayrılma sayılmaz. Kesin oyunu bırakma aşaması bilinmiyor." }),
      card("Oyundan ayrılma aşaması", C.hbars(list(b.backgroundLevels).map((v) => ({ label: "Şirket seviyesi " + v.level, value: v.players })), { label: "Arka plana geçiş", color: C.PALETTE[1] }),
        { sub: "Günün son arka plana geçişi · kişi-gün", note: "Yalnız bildirilen geçişler. Geçici ayrılmalar dahildir. Zorla kapatma ölçülemeyebilir." })),
  ];
}

function viewAnalytics() {
  const st = S.D.stats;
  if (!st) return [needStats(st)];
  const rows = seriesDays(st, S.range);
  const lab = rows.map((r) => dayLabel(r.day));
  const t = totals(st, S.range);
  const steps = [["first_production", "İlk üretim"], ["first_sale", "İlk satış"], ["tutorial_complete", "İlk adımlar tamam"], ["store_visit", "Mağaza ziyareti"]];
  return [
    ...behaviorCards(st),
    grid(
      card("Üretim ve satış", C.columns(lab, [{ name: "Üretim", color: C.PALETTE[3], values: rows.map((r) => r.production_started || 0) }, { name: "Satış", color: C.PALETTE[2], values: rows.map((r) => r.sale_completed || 0) }], { label: "Günlük üretim ve satış" }), { sub: "Başlatılan üretim · tamamlanan satış" }),
      card("Oynama süresi (dk, günlük toplam)", C.line(rows.map((r, i) => ({ label: lab[i], value: Math.round((r.played_seconds || 0) / 60) })), { label: "Günlük toplam oynama süresi dakika", color: C.PALETTE[4] }))),
    grid(
      card("En çok üretilen ürünler", C.hbars(pairs(st.top && st.top.produce), { label: "En çok üretilen ürünler", color: C.PALETTE[3] }), { sub: rangeLabel() }),
      card("En çok satılan ürünler", C.hbars(pairs(st.top && st.top.sell), { label: "En çok satılan ürünler", color: C.PALETTE[2] }), { sub: rangeLabel() }),
      card("En çok kullanılan makineler", C.hbars(pairs(st.top && st.top.machine), { label: "En çok kullanılan makineler", color: C.PALETTE[0] }), { sub: rangeLabel() })),
    grid(
      card("Şirket seviyesi dağılımı", C.distribution(list(st.progress).slice().sort((a, b) => a.level - b.level).map((x) => ({ label: String(x.level), value: x.players })), { label: "Şirket seviyesi dağılımı" }), { sub: "Kademe 0–100 · oyuncu sayısı" }),
      card("Oyun içi hatalar", C.hbars(list(st.errors).map((e) => ({ label: "Kod " + e.code, value: e.count })), { label: "Hata kodları", color: C.PALETTE[5] }), { sub: "Hata kodu · sayı" })),
    card("İlk adımlar", hasStats(st) && t ? h("div", { class: "funnel" }, steps.map(([k, l]) => h("div", null, h("span", null, l), h("b", null, num(t[k] || 0))))) : noData()),
  ];
}

function viewEconomy() {
  const st = S.D.stats;
  if (!st) return [needStats(st)];
  const e = st.econ || {};
  const money = { fmt: compactTl };
  const cash = list(st.cash).slice().sort((a, b) => a.bucket - b.bucket).map((x) => ({ label: x.bucket === 0 ? "1–9 TL" : "10^" + x.bucket + " TL", value: x.players }));
  return [
    grid(
      card("Kazanç kaynakları", C.donut(pairs(e.earn), { label: "Kazanç kaynakları", centerLabel: "toplam", ...money }), { sub: "Oyun içi sanal para · " + rangeLabel() }),
      card("Harcama kaynakları", C.donut(pairs(e.spend), { label: "Harcama kaynakları", centerLabel: "toplam", ...money }), { sub: "Oyun içi sanal para · " + rangeLabel() })),
    grid(
      card("Kazanç ayrıntısı", C.hbars(pairs(e.earn), { label: "Kazanç kaynakları", color: C.PALETTE[4], fmt: (v) => tl(v) })),
      card("Harcama ayrıntısı", C.hbars(pairs(e.spend), { label: "Harcama kaynakları", color: C.PALETTE[5], fmt: (v) => tl(v) }))),
    card("Nakit kovası dağılımı", C.distribution(cash, { label: "Nakit kovası dağılımı", color: C.PALETTE[3] }), { sub: "Oyuncu başına ⌊log10(TL)⌋ · kimlik yok", note: "Bu değerler oyun içi sanal paradır; gerçek gelir değildir." }),
  ];
}

function admobReport(st) {
  if (S.source !== "all") return C.empty("Hesap geneli", "AdMob kaynağa göre ayrılamıyor. Tüm kaynakları seçin.");
  if (!st.admob?.connected) return C.empty("AdMob bağlı değil — gelir gösterilmiyor", "Rapor geldikçe kazanç burada görünür.");
  // AdMob rapor anahtarı Los Angeles takviminde YYYY-MM-DD, oyun günleri ise UTC tam sayıdır.
  const calendar = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Los_Angeles" });
  const end = Date.parse(calendar.format(st.now)) / 86400000;
  const days = list(st.admob.days).map((r) => ({ ...r, day: typeof r.day === "string" ? Date.parse(r.day) / 86400000 : r.day })).filter((x) => x.day <= end && x.day > end - S.range).sort((a,b) => a.day - b.day);
  if (!days.length) return noData("Seçili aralıkta rapor yok. AdMob gün kapandıktan sonra güncellenir.");
  const total = (k) => days.every((x) => Number.isFinite(x[k])) ? sum(days, (x) => x[k]) : null;
  const imp = total("impressions"), req = total("requests"), mat = total("matched"), micros = total("earnings_micros");
  const currency = days[0].currency;
  const same = days.every((x) => x.currency === currency);
  const money = (v) => v.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 4 }) + (currency ? " " + currency : "");
  const valid = micros != null && same;
  return [
    kv([["Tahmini kazanç", valid ? money(micros / 1e6) : "Birleştirilemedi"], ["eCPM", valid && imp > 0 ? money(micros / (1000 * imp)) : "Yetersiz veri"],
      ["Gösterim", num(imp)], ["Fill rate", rate(mat, req)], ["İstek", num(req)], ["Eşleşen", num(mat)]]),
    valid ? C.line(days.map((x) => ({ label: dayLabel(x.day), value: x.earnings_micros / 1e6 })), { label: "AdMob günlük gelir", color: C.PALETTE[4], fmt: (v) => v.toLocaleString("tr-TR", {maximumFractionDigits: 4}) }) : null,
    h("small", null, num(days.length) + " rapor günü · Los Angeles · " + (!same ? "Farklı para birimleri" : currency || "Hesap para birimi bildirilmedi")),
  ];
}
function viewAds() {
  const st = S.D.stats;
  if (!st) return [needStats(st)];
  const a = st.ads || {}, p = st.purchases || {};
  const any = Object.values(a).some((x) => Number(x) > 0);
  const steps = [["offer_view", "Teklif görüntülendi"], ["offer_start", "Teklif başlatıldı"], ["load", "Yüklendi"], ["load_fail", "Yükleme hatası"], ["show", "Gösterim girişimi"], ["complete", "Tamamlandı"], ["fail", "Hata"], ["reward", "Ödül verildi"]];
  return [
    grid(
      card("Gerçek AdMob geliri", admobReport(st), { cls: "real", sub: "AdMob raporu · kesinleşmemiş tutar" }),
      card("Satın alma", p.start || p.complete || p.fail || p.store_visit ? kv([
        ["Girişim", num(p.start)], ["Başarılı", num(p.complete)], ["Kullanıcı iptali", num(p.cancel)], ["Teknik hata", num(p.technical)],
        ["Sınıflandırılmamış", num(p.unknown ?? p.fail)], ["Başarı / girişim", rate(p.complete, p.start)], ["Mağaza ziyareti", num(p.store_visit)],
      ]) : noData(), { sub: "Uygulama içi olaylar", note: "Apple tarafından doğrulanmış gelir değildir. Dönüşüm olay bazlıdır. Eski, ayrıştırılamayan sonuçlar teknik hata sayılmaz." })),
    grid(
      card("Oyun içi sanal para ödülü", any ? kv([["Ödül teslimi", num(a.reward)], ["Sanal ödül", tl(a.reward_virtual_kurus)],
        ["Reklam başarısı", rate(a.reward, a.show)], ["Yükleme hatası", num(a.load_fail)], ["Başarılı yükleme", num(a.load)], ["Yükleme hata oranı", rate(a.load_fail, a.load + a.load_fail)]]) : noData(),
        { cls: "virtual", sub: "Sanal para · gelire eklenmez", note: "Başarı = ödül teslimi / gösterim girişimi. Gerçek gösterim sayısı AdMob raporundadır." }),
      card("Reklam hareketleri", any ? C.hbars(steps.map(([k, l]) => ({ label: l, value: a[k] })), { label: "Reklam hareketleri", color: C.PALETTE[1] }) : noData(), { sub: rangeLabel() })),
  ];
}

// OTA
function viewOta() {
  const o = S.D.ota;
  const dist = list(o && o.distribution), hist = list(o && o.releases);
  const sumBy = (f) => { const m = new Map(); for (const d of dist) m.set(f(d), (m.get(f(d)) || 0) + (Number(d.players) || 0)); return [...m.entries()].map(([label, value]) => ({ label: String(label), value })); };
  return [
    h("div", { class: "notice" }, h("b", null, "OTA yalnız uyumlu düzeltmeler içindir. "), "Native kod, izin veya çalışma zamanı değişikliği mağaza sürümü gerektirir."),
    grid(card("Kanal dağılımı", C.donut(sumBy((d) => d.channel), { label: "Kanal dağılımı", centerLabel: S.range === 1 ? "kurulum" : "kişi-gün" }), { sub: "Bugün" }),
      card("Kanallar", h("dl", { class: "kv" }, [["production", "Canlı OTA kanalı. Kurulum ortamını kanıtlamaz."], ["testflight", "Test sürümü kullanıcıları; production sunucusunu kullanır."], ["staging", "Geliştirme ve simülatör; ayrı staging sunucusu."]].map(([k, v]) => h("div", null, h("dt", null, k), h("dd", null, v)))))),
    grid(card("Güncelleme dağılımı", C.hbars(dist.map((x) => ({ label: (x.embedded || !x.update ? "gömülü" : x.update) + " · " + x.channel, value: Number(x.players) || 0 })), { label: "Güncelleme dağılımı", color: C.PALETTE[0] }), { sub: "Bugün" }),
      card("Runtime dağılımı", C.hbars(sumBy((d) => d.runtime), { label: "Runtime dağılımı", color: C.PALETTE[1] }), { sub: "Bugün" })),
    card("Kayıtlı yayın geçmişi", hist.length ? h("ul", { class: "feed" }, hist.map((x) => h("li", null, h("time", null, dt(x.at)), h("div", null, h("b", null, (x.channel || "") + (x.group ? " · " + x.group : "")), h("small", null, [x.platform, x.runtime, x.rollout !== undefined ? "kademe %" + x.rollout : null, x.commit ? String(x.commit).slice(0, 8) : null].filter(Boolean).join(" · ")), x.message ? h("p", null, x.message) : null)))) : noData("Kayıtlı OTA yayını yok."), { sub: "Yalnız kayıt defterine işlenenler; yayın EAS ile yapılır" }),
  ];
}

// Etkinlikler
const EV = { session_start: "Oturum", purchase_complete: "Satın alma", purchase_fail: "Satın alma sonuçlanmadı", purchase_start: "Satın alma başladı", purchase_cancel: "Kullanıcı iptali", purchase_technical: "Teknik satın alma hatası", first_production: "İlk üretim", first_sale: "İlk satış", production_started: "Üretim başladı", sale_completed: "Satış tamamlandı", tutorial_complete: "Eğitim tamamlandı", ad_reward: "Reklam ödülü", ad_fail: "Reklam hatası", error: "Hata", config_applied: "Yapılandırma uygulandı", config_rejected: "Yapılandırma reddedildi", ota_downloaded: "OTA indirildi", ota_error: "OTA hatası", milestone: "Kilometre taşı" };
const evClass = (t) => (/ad_fail|technical|error|rejected/.test(t) ? "bad" : /reward|complete|applied|milestone|downloaded/.test(t) ? "ok" : "");
function liveopsItems(lo) {
  const c = lo && lo.active && lo.active.config;
  if (!c) return [];
  const now = Date.now();
  const st = (x) => (x.to < now ? "bitti" : x.from > now ? "yaklaşan" : "şimdi");
  return [...c.events.map((x) => ({ k: x.type === "campaign" ? "Kampanya" : "Etkinlik", x })), ...c.announcements.map((x) => ({ k: "Duyuru", x })), ...c.orders.map((x) => ({ k: "Sipariş", x }))].map(({ k, x }) => ({ k, x, s: st(x) })).filter((i) => i.s !== "bitti");
}
function viewEvents() {
  const ev = list(S.D.events && S.D.events.events), items = liveopsItems(S.D.liveops);
  return [
    grid(
      card("Canlı olay akışı", eventFeed(ev), { sub: "Kimlik içermez" }),
      card("Etkin ve gelecek LiveOps", items.length ? h("div", { class: "chips" }, items.map(({ k, x, s }) => h("div", { class: "dchip " + (s === "şimdi" ? "add" : "chg") }, h("span", { class: "dp" }, k + " · " + s), h("span", { class: "dv" }, h("b", null, x.title || x.id), h("small", null, dtFull(x.from) + " → " + dtFull(x.to)))))) : noData("Etkin veya yaklaşan etkinlik/kampanya/duyuru yok."))),
  ];
}

const STATUS = { draft: "taslak", invalid: "geçersiz", validated: "doğrulandı", scheduled: "zamanlandı", published: "yayımlandı", superseded: "yerini yenisine bıraktı", rolled_back: "geri alındı", failed: "başarısız", cancelled: "iptal edildi" };
// Yayın takvimi
function viewSchedule() {
  const lo = S.D.liveops, runs = list(S.D.runs && (S.D.runs.runs || S.D.runs));
  const sched = list(lo && lo.scheduled).slice().sort((a, b) => a.scheduledFor - b.scheduledFor);
  const time = h("input", { type: "time", value: (lo && lo.settings && lo.settings.publishTime) || "04:00", disabled: !isAdmin(), "aria-label": "Yayın saati (İstanbul)" });
  const save = h("button", { type: "button", class: "primary small-btn", hidden: !isAdmin(), onclick: async () => {
    if (!/^\d{2}:\d{2}$/.test(time.value)) return toast("HH:MM biçiminde girin.", "bad");
    try { await api("PUT", "/api/admin/settings", { publishTime: time.value }); toast("Yayın saati kaydedildi.", "ok"); await refresh(); } catch (e) { toast("Kaydedilemedi: " + e.message, "bad"); }
  } }, "Kaydet");
  return [
    card("Yayın saati", h("div", null, h("div", { class: "btn-row" }, time, save), h("small", { class: "muted" }, "Europe/Istanbul · sıradaki yayın: " + (lo && lo.nextSlot ? dtFull(lo.nextSlot) : "—") + (isAdmin() ? "" : " · izleyici salt okunur"))), { note: "Zamanlanmış kayıtlar her 15 dakikada kontrol edilir; en geç ayarlı saatten sonraki ilk kontrolde yayımlanır." }),
    card("Zamanlanmış yayınlar", sched.length ? h("ol", { class: "timeline" }, sched.map((x) => h("li", null, h("time", null, dtFull(x.scheduledFor)), h("div", null, h("b", null, "Taslak #" + (x.id ?? "") + (x.version ? " · v" + x.version : "")), x.note ? h("small", null, x.note) : null)))) : noData("Zamanlanmış yayın yok."), { sub: "Hiçbir şey onaysız yayımlanmaz" }),
    card("Sürüm geçmişi", list(lo && lo.history).length ? h("ul", { class: "feed" }, lo.history.map((x) => h("li", { class: x.status === "published" || x.status === "superseded" ? "ok" : x.status === "failed" ? "bad" : "" }, h("time", null, dt(x.publishedAt || x.scheduledFor || x.createdAt)), h("div", null, h("b", null, (x.version ? "v" + x.version + " · " : "") + (STATUS[x.status] || x.status)), x.note ? h("small", null, x.note) : null)))) : noData("Henüz sürüm geçmişi yok.")),
    card("Son yayın sonuçları", runs.length ? h("ul", { class: "feed" }, runs.map((r) => h("li", { class: /ok|success|published|başar/i.test(r.result) ? "ok" : "bad" }, h("time", null, dt(r.at)), h("div", null, h("b", null, (r.version !== undefined ? "v" + r.version + " · " : "") + r.result), r.detail ? h("p", null, r.detail) : null)))) : noData("Henüz yayın çalıştırması yok.")),
  ];
}

const fmtAny = (v) => (v === null || v === undefined ? "—" : typeof v === "boolean" ? (v ? "Evet" : "Hayır") : typeof v === "number" ? (v > 1e11 ? dtFull(v) : num(v)) : typeof v === "object" ? (v.at ? dtFull(v.at) + (v.result ? " · " + v.result : "") : JSON.stringify(v).slice(0, 80)) : String(v));
function viewHealth() {
  const hl = S.health, st = S.D.stats, runs = list(S.D.runs && (S.D.runs.runs || S.D.runs));
  const cronAt = hl && (typeof hl.lastCron === "number" ? hl.lastCron : hl.lastCron && hl.lastCron.at);
  const stale = cronAt ? Date.now() - cronAt > 45 * 60000 : null;
  return [
    h("section", { class: "glass hero " + (hl && hl.ok ? "good" : "badh") }, h("div", null, h("div", { class: "eyebrow" }, "Sistem durumu"), h("div", { class: "number sm" }, hl ? (hl.ok ? "Sağlıklı" : "Sorun var") : "Bilinmiyor"), h("p", null, hl ? "/api/health yanıtı" : "Sağlık uç noktasına ulaşılamadı.")), h("div", { class: "orb", "aria-hidden": "true" }, hl && hl.ok ? "✓" : "!")),
    card("Durum ayrıntıları", hl ? kv([["Hizmet", fmtAny(hl.service)], ["Şema düzeyi", fmtAny(hl.schema)], ["D1 veritabanı", hl.db ? "Bağlı" : "Erişilemiyor"], ["Etkin yapılandırma", hl.activeConfig ? "v" + hl.activeConfig : "Gömülü varsayılan"], ["Son zamanlayıcı çalışması", cronAt ? dtFull(cronAt) + (stale ? " · 45 dk'dan eski!" : "") : "Kayıt yok"], ["Son yayın çalıştırması", hl.lastPublishRun ? dtFull(hl.lastPublishRun.at) + " · " + (hl.lastPublishRun.version ? "v" + hl.lastPublishRun.version + " · " : "") + hl.lastPublishRun.result : "Kayıt yok"]]) : noData("Sağlık verisi alınamadı.")),
    grid(card("Hata kodları", C.hbars(list(st && st.errors).map((e) => ({ label: "Kod " + e.code, value: e.count })), { label: "Hata kodları", color: C.PALETTE[5] }), { sub: rangeLabel() }),
      card("Son yayın sonuçları", runs.length ? h("ul", { class: "feed" }, runs.slice(0, 6).map((r) => h("li", { class: /ok|success|published/i.test(r.result) ? "ok" : "bad" }, h("time", null, dt(r.at)), h("div", null, h("b", null, r.result), r.detail ? h("p", null, r.detail) : null)))) : noData("Henüz yayın çalıştırması yok."))),
    card("Ücretsiz plan kullanımı", h("p", { class: "muted" }, "Kullanım ölçülmüyor. Cloudflare Workers ve D1 ücretsiz planının günlük istek/okuma/yazma kotaları Cloudflare panelinden izlenir; bu panel 30 sn'de bir yenilenir ve yalnız sekme görünürken istek atar.")),
  ];
}

function viewAudit() {
  const a = list(S.D.audit && (S.D.audit.audit || S.D.audit.entries || S.D.audit));
  return [card("Değişiklik geçmişi", a.length ? h("ul", { class: "feed" }, a.map((x) => h("li", null, h("time", null, dt(x.at)), h("div", null, h("b", null, x.action), h("small", null, (x.role === "admin" ? "yönetici" : x.role || "") + (x.target ? " · " + x.target : "")), x.detail ? h("p", null, x.detail) : null)))) : noData("Henüz kayıt yok."), { sub: "Kim, ne zaman, ne yaptı" })];
}

const newEditor = () => createLiveops({ api, isAdmin, toast, reload: () => refresh(true) });
let liveops = newEditor();
const VIEWS = { overview: viewOverview, players: viewPlayers, analytics: viewAnalytics, economy: viewEconomy, ads: viewAds, ota: viewOta, events: viewEvents, schedule: viewSchedule, health: viewHealth, audit: viewAudit };
const RANGE_TABS = new Set(["overview", "players", "analytics", "economy", "ads"]);

function render() {
  $("range").hidden = !RANGE_TABS.has(S.tab);
  $("source").hidden = $("range").hidden && S.tab !== "events" && S.tab !== "health";
  const view = $("view"), needed = NEEDS[S.tab];
  view.dataset.tab = S.tab;
  const missing = needed.some((k) => !S.D[k]);
  const failed = needed.filter((k) => S.errs[k]);
  const notice = $("notice");
  notice.hidden = true;
  if (S.busy && missing) {
    notice.dataset.state = "loading";
    notice.textContent = "Veriler yükleniyor…";
    notice.hidden = false;
    if (!view.dataset.lo || S.tab !== "liveops") { delete view.dataset.lo; clear(view); }
    return;
  }
  if (failed.length || !navigator.onLine) {
    notice.dataset.state = navigator.onLine ? "error" : "offline";
    notice.textContent = (!navigator.onLine ? "Bağlantı kesildi." : "Güncellenemedi · " + failed.map((k) => S.errs[k]).join(", ")) +
      (missing ? " Yeniden deneyin." : " Son alınan veriler gösteriliyor.");
    notice.hidden = false;
  }
  if (S.tab === "liveops") {
    if (!view.dataset.lo) { clear(view); view.dataset.lo = "1"; view.append(h("div", { id: "lo-root", class: "stack" })); }
    if (!liveops.isDirty() || !$("lo-root").firstChild) liveops.render($("lo-root"), S.D.liveops);
    return;
  }
  delete view.dataset.lo;
  const context = [S.tab, S.range, S.source].join("/");
  const changed = view.dataset.context !== context;
  const previous = new Map([...view.querySelectorAll("[data-metric]")].map((el) => [el.dataset.metric, el.textContent]));
  view.dataset.context = context;
  const nodes = VIEWS[S.tab]();
  view.replaceChildren(h("div", { class: changed ? "stack fade" : "stack" }, nodes.filter(Boolean)));
  if (!changed) for (const el of view.querySelectorAll("[data-metric]")) {
    const old = previous.get(el.dataset.metric);
    if (old && old !== el.textContent) el.classList.add("updated");
  }
}

// Aynı aralık için devam eden okuma paylaşılır. Önceki filtrenin sonucu yeni görünümü ezemez.
async function refresh(force, soft) {
  if (!S.key || (S.busy && !force)) return;
  const seq = ++S.seq, urls = URLS(S.range), now = Date.now();
  const all = NEEDS[S.tab];
  const keys = all.filter((k) => {
    const cache = S.tags[urls[k]];
    if (soft && k === "stats" && cache && Math.floor(cache.at / 86400000) === Math.floor(now / 86400000) && now - cache.at < FRESH_MS) {
      S.D[k] = cache.data;
      delete S.errs[k];
      return false;
    }
    return true;
  });
  const wantHealth = (force && !soft) || S.tab === "health" || now - S.hAt >= HEALTH_MS;
  S.busy = true;
  $("refresh").dataset.state = "loading";
  if (all.some((k) => !S.D[k]) || $("view").dataset.tab !== S.tab) render();
  const read = (url) => {
    const pending = S.pending;
    if (!pending.has(url)) pending.set(url, get(url).finally(() => pending.delete(url)));
    return pending.get(url);
  };
  const [health, ...res] = await Promise.allSettled([wantHealth ? checkHealth() : S.health, ...keys.map((k) => read(urls[k]))]);
  if (seq !== S.seq) return;
  S.busy = false;
  if (wantHealth) { S.hAt = Date.now(); S.health = health.status === "fulfilled" ? health.value : null; }
  keys.forEach((k, i) => {
    if (res[i].status === "fulfilled") { S.D[k] = res[i].value; delete S.errs[k]; }
    else S.errs[k] = res[i].reason?.message || "Veri alınamadı";
  });
  const ok = !all.some((k) => S.errs[k]);
  if (ok && keys.length) S.lastOk = Date.now();
  $("refresh").dataset.state = ok ? "ok" : "err";
  indicator(); renderHealthDot(); render();
}
async function checkHealth() {
  const r = await fetch("/api/health", { cache: "no-store", signal: AbortSignal.timeout(12000) });
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.json();
}
function indicator() {
  const el = $("live"), age = S.lastOk ? Date.now() - S.lastOk : Infinity;
  const failed = NEEDS[S.tab].some((k) => S.errs[k]);
  const st = !S.key ? "off" : !navigator.onLine || failed ? "bad" : !S.lastOk ? "off" : age < 75000 ? "ok" : age < 180000 ? "warn" : "bad";
  el.dataset.state = st;
  $("live-text").textContent = !S.key ? "Kilitli" : st === "bad" ? (!navigator.onLine || !failed ? "Bağlantı yok" : "Veri hatası") :
    S.lastOk ? (st === "ok" ? "Canlı" : "Gecikmeli") + " · " + (age < 60000 ? Math.round(age / 1000) + " sn" : Math.round(age / 60000) + " dk") + " önce" : "Bağlanıyor";
}
function renderHealthDot() {
  const el = $("sys");
  const st = !S.health ? "bad" : S.health.ok ? "ok" : "warn", tx = !S.health ? "Sistem: erişilemiyor" : S.health.ok ? "Sistem: sağlıklı" : "Sistem: sorun";
  el.dataset.state = st; $("sys-text").textContent = tx;
  $("sys-l").dataset.state = st; $("sys-l-text").textContent = tx;
}

// ---- gezinme ----------------------------------------------------------------------------------------
function buildTabs() {
  const nav = $("tabs");
  nav.replaceChildren(...TABS.map(([id, label]) => h("button", { type: "button", role: "tab", id: "tab-" + id, "aria-controls": "view", "aria-selected": String(id === S.tab), onclick: () => go(id) }, glyph(id), h("span", null, label))));
}
function setMenu(open) {
  $("tabs").classList.toggle("expanded", open);
  $("menu").setAttribute("aria-expanded", String(open));
  if (!open && matchMedia("(max-width:899px)").matches) $("tabs").scrollTop = 0;
}
function go(id, silent) {
  setMenu(false);
  S.tab = id;
  $("heading").textContent = $("tab-" + id).textContent;
  $("view").setAttribute("aria-labelledby", "tab-" + id);
  if (!silent) history.replaceState(null, "", "#" + id);
  for (const b of $("tabs").children) { const on = b.id === "tab-" + id; b.setAttribute("aria-selected", String(on)); if (on) {
    const nav = $("tabs");
    if (nav.scrollWidth > nav.clientWidth) nav.scrollLeft = b.offsetLeft + (b.offsetWidth - nav.clientWidth) / 2;
    else if (b.offsetTop < nav.scrollTop || b.offsetTop + b.offsetHeight > nav.scrollTop + nav.clientHeight) nav.scrollTop = b.offsetTop - 10;
  } }
  refresh(true, true);
  if (!silent) window.scrollTo(0, 0);
}

// ---- giriş ------------------------------------------------------------------------------------------------
function lock(msg) {
  S.seq++; S.busy = false; S.pending = new Map(); S.errs = {};
  liveops = newEditor(); clear($("toasts"));
  clear($("view")); delete $("view").dataset.lo;
  S.gen++; S.key = ""; S.role = null; S.D = {}; S.tags = {}; S.hAt = 0; S.lastOk = 0;
  sessionStorage.removeItem(SKEY);
  $("login").hidden = false; $("app").hidden = true; $("login-status").textContent = msg || "";
  clearInterval(S.timer); clearInterval(S.poll); S.timer = null; indicator();
}
async function login(key, remember) {
  S.key = key;
  try {
    const me = await get("/api/admin/me");
    S.role = me.role === "admin" ? "admin" : "viewer";
  } catch (e) { if (e.status !== 401 && e.status !== 403) $("login-status").textContent = "Bağlanılamadı: " + e.message; S.key = ""; return false; }
  if (remember) sessionStorage.setItem(SKEY, key);
  $("login").hidden = true; $("app").hidden = false; $("login-key").value = "";
  $("role").textContent = isAdmin() ? "Yönetici" : "İzleyici (salt okunur)";
  $("role").dataset.role = S.role;
  const hash = location.hash.slice(1);
  if (TABS.some((t) => t[0] === hash)) S.tab = hash;
  buildTabs(); go(S.tab, true);
  clearInterval(S.timer); clearInterval(S.poll);
  S.timer = setInterval(() => { indicator(); }, 5000);
  S.poll = setInterval(() => { if (!document.hidden) refresh(); }, REFRESH_MS);
  return true;
}

function init() {
  light();
  $("menu").addEventListener("click", () => setMenu(!$("tabs").classList.contains("expanded")));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });
  document.addEventListener("pointerdown", (e) => {
    if ($("tabs").classList.contains("expanded") && !e.target.closest("#tabs,#menu")) setMenu(false);
  });
  buildTabs();
  $("login-form").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const key = $("login-key").value.trim();
    if (!key) return;
    $("login-status").textContent = "Doğrulanıyor…";
    const ok = await login(key, $("remember").checked);
    if (!ok && !$("login-status").textContent.startsWith("Bağlanılamadı")) $("login-status").textContent = "Anahtar geçersiz.";
    else if (ok) $("login-status").textContent = "";
  });
  $("refresh").addEventListener("click", () => refresh(true));
  $("logout").addEventListener("click", () => lock(""));
  $("source").addEventListener("change", () => {
    S.source = $("source").value;
    delete S.D.stats; delete S.D.events;
    refresh(true, true);
  });
  for (const b of $("range").children) b.addEventListener("click", () => {
    if (S.range === Number(b.dataset.r)) return;
    S.range = Number(b.dataset.r);
    delete S.D.stats;
    for (const x of $("range").children) x.setAttribute("aria-pressed", String(x === b));
    refresh(true, true);
  });
  addEventListener("offline", () => { if (S.key) { indicator(); render(); } });
  addEventListener("online", () => { if (!document.hidden) refresh(true); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden && S.key && Date.now() - S.lastOk > REFRESH_MS) refresh(); });
  addEventListener("hashchange", () => { const id = location.hash.slice(1); if (S.key && TABS.some((t) => t[0] === id) && id !== S.tab) go(id, true); });
  checkHealth().then((j) => { S.health = j; S.hAt = Date.now(); renderHealthDot(); }).catch(() => renderHealthDot());
  const saved = sessionStorage.getItem(SKEY);
  if (saved) login(saved, true).then((ok) => { if (!ok) lock(""); });
  indicator();
}
init();

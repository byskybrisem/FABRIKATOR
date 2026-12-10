// FABRİKATÖR LIVE CONTROL CENTER — panel istemcisi. Bağımlılıksız ES modülleri; anahtar yalnız bellekte
// ("beni hatırla" seçilirse sessionStorage). Veri yoksa açıkça "Henüz veri yok"; tahmin/örnek gösterilmez.
import { h, clear, num, num1, tl, dt, dtFull, clock, dayLabel, duration, sum } from "./util.js";
import * as C from "./charts.js";
import { createLiveops } from "./liveops.js";

const $ = (id) => document.getElementById(id);
const SKEY = "fabLiveKey";
const REFRESH_MS = 30000;
const TABS = [
  ["overview", "Genel Bakış", "◉"], ["players", "Canlı Oyuncular", "●"], ["analytics", "Oyun Analizleri", "▤"], ["economy", "Ekonomi", "₺"],
  ["ads", "Reklamlar", "▶"], ["liveops", "LiveOps", "⚙"], ["ota", "OTA Güncellemeleri", "⇣"], ["events", "Etkinlikler", "★"],
  ["schedule", "Yayın Takvimi", "◷"], ["health", "Sistem Sağlığı", "♥"], ["audit", "Değişiklik Geçmişi", "≡"],
];
const NEEDS = {
  overview: ["stats"], players: ["stats"], analytics: ["stats"], economy: ["stats"], ads: ["stats"], liveops: ["liveops"],
  ota: ["ota", "stats"], events: ["events", "liveops"], schedule: ["liveops", "runs"], health: ["runs", "stats"], audit: ["audit"],
};
const URLS = (range) => ({
  stats: "/api/stats?range=" + range, events: "/api/events?limit=50", liveops: "/api/admin/liveops", audit: "/api/admin/audit?limit=100",
  runs: "/api/admin/publish-runs", ota: "/api/admin/ota",
});

const FRESH_MS = 15000, HEALTH_MS = 120000;
const S = { key: "", role: null, tab: "overview", range: 7, D: {}, errs: {}, lastOk: 0, busy: false, health: null, timer: null, gen: 0, tags: {}, hAt: 0 };
const compact = new Intl.NumberFormat("tr-TR", { notation: "compact", maximumFractionDigits: 1 });
const compactTl = (kurus) => compact.format(Number(kurus) / 100) + " TL";
const isAdmin = () => S.role === "admin";

// ---- ağ -----------------------------------------------------------------------------
class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
async function api(method, path, body) {
  const init = { method, cache: "no-store", headers: { Accept: "application/json" } };
  if (S.key) init.headers.Authorization = "Bearer " + S.key;
  if (body !== undefined) { init.headers["Content-Type"] = "application/json"; init.body = JSON.stringify(body); }
  // GET'lerde ETag/If-None-Match: değişmeyen yanıt 304 döner ve bellekteki gövde kullanılır (indirme + ayrıştırma yok).
  const tag = method === "GET" ? S.tags[path] : null;
  if (tag) init.headers["If-None-Match"] = tag.etag;
  const r = await fetch(path, init);
  if (r.status === 304 && tag) { tag.at = Date.now(); return tag.data; }
  let j = null;
  try { j = await r.json(); } catch { /* gövde yok */ }
  if (method === "GET" && r.ok && j !== null) { const et = r.headers.get("etag"); if (et) S.tags[path] = { etag: et, data: j, at: Date.now() }; else delete S.tags[path]; }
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
function kpi(icon, label, value, tone, sub) {
  return h("div", { class: "glass kpi", vars: { "--tone": tone, "--wash": tone + "2e" } }, h("div", { class: "icon", "aria-hidden": "true" }, icon), h("div", { class: "value" }, value), h("div", { class: "label" }, label), sub ? h("small", null, sub) : null);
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
  const end = Math.floor(stats.now / 86400000), map = new Map(rows.map((r) => [r.day, r]));
  return Array.from({ length: n }, (_, i) => map.get(end - n + 1 + i) || { day: end - n + 1 + i });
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

function viewOverview() {
  const st = S.D.stats;
  if (!st) return [needStats(st)];
  const t = totals(st, S.range), ok = hasStats(st) && t;
  const v = (k, f = num) => (ok ? f(t[k] || 0) : "—");
  const sub = ok ? null : "veri yok";
  const ads = st.ads || {};
  const rows = seriesDays(st, Math.max(7, S.range));
  return [
    h("section", { class: "glass hero" }, h("div", null, h("div", { class: "eyebrow" }, "Şu an çevrimiçi"), h("div", { class: "number" }, st.online === undefined ? "—" : num(st.online)), h("p", null, "Son 5 dakikada sinyal veren, veri paylaşımını onaylamış oyuncular.")), h("div", { class: "orb", "aria-hidden": "true" }, "◉")),
    ok ? null : card("Henüz veri yok", noData("Veri toplama yalnız onay veren oyuncular içindir. Henüz kayıt alınmadı."), { cls: "banner" }),
    h("div", { class: "kpis" },
      kpi("👥", S.range === 1 ? "Aktif oyuncu" : "Aktif oyuncu (kişi-gün)", ok ? num(playersOf(t)) : "—", "#59e9f5", ok && S.range > 1 && st.totals ? "günlük ort. " + num1(st.totals.dailyAverage) + " · " + num(st.totals.daysWithData) + " gün veri" : sub), kpi("🎮", "Oturum", v("session_start"), "#b5a0ff", sub),
      kpi("⏱", "Oynama süresi", ok ? duration(t.played_seconds) : "—", "#58f0b8", sub), kpi("🏭", "Üretim başlatıldı", v("production_started"), "#ffc879", sub),
      kpi("🛒", "Satış tamamlandı", v("sale_completed"), "#f6a1f9", sub), kpi("💳", "Satın alma tamamlandı", ok ? num(st.purchases ? st.purchases.complete : t.purchase_complete || 0) : "—", "#8fb4ff", sub),
      kpi("🎁", "Reklam ödülü (sanal)", ok ? num(ads.reward || 0) : "—", "#ff8f9d", sub), kpi("⚠", "Hata", ok ? num(sum(st.errors, (e) => e.count)) : "—", "#d3f36b", sub)),
    grid(
      card(S.range === 1 ? "Günlük aktif oyuncu (son 7 gün)" : "Günlük aktif oyuncu", C.line(rows.map((r) => ({ label: dayLabel(r.day), value: playersOf(r) })), { label: "Günlük aktif oyuncu" }), { note: "Aktif oyuncu = o gün en az bir sinyal veren benzersiz, onaylı kimlik." }),
      card("Kanal dağılımı", C.donut(pairs(st.channels), { label: "Kanal dağılımı", centerLabel: "oyuncu" }), { sub: rangeLabel() })),
    card("Veri tanımları", defsNotes(st) || h("p", { class: "muted" }, "Sunucu tanım metni göndermedi."), { cls: "defs-card", note: "Retention (elde tutma) ölçülmez; yalnız veri paylaşımını onaylayan oyuncular sayılır." }),
  ];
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
    h("section", { class: "glass hero" }, h("div", null, h("div", { class: "eyebrow" }, "Şu an çevrimiçi"), h("div", { class: "number" }, st.online === undefined ? "—" : num(st.online)), h("p", null, "Kimlik, IP veya cihaz modeli saklanmaz; sayılar günlük rastgele kimliklerden gelir.")), h("div", { class: "orb", "aria-hidden": "true" }, "●")),
    card("Oyuncu yoğunluğu · saat (UTC) × gün", C.heatmap(heat, { label: "Saat ve gün bazında oyuncu yoğunluğu" }), { sub: "Koyu = daha çok oyuncu", note: "Saatler UTC değeridir (İstanbul = UTC+3) ve en fazla son 7 günü kapsar; yalnız ölçülen saatler renklidir." }),
    grid(
      card("Sürüm dağılımı", C.columns(ver.map((x) => x.app + " " + String(x.platform || "").slice(0, 3)), [{ name: "Oyuncu", color: C.PALETTE[1], values: ver.map((x) => Number(x.players) || 0) }], { label: "Sürüm dağılımı" })),
      card("Platform", C.donut([...plat.entries()].map(([k, v]) => ({ label: String(k), value: v })), { label: "Platform dağılımı", centerLabel: "oyuncu" })),
      card("Kanal", C.donut(pairs(st.channels), { label: "Kanal dağılımı", centerLabel: "oyuncu" })),
      card("Yapılandırma sürümü", C.hbars(list(st.configs).map((x) => ({ label: "v" + x.version, value: Number(x.players) || 0 })), { label: "Yapılandırma sürümü kullanan oyuncular" }), { sub: "Hangi LiveOps sürümünü uyguluyorlar" })),
    card("Ölçülmeyenler", h("p", { class: "muted" }, "Retention (elde tutma) ölçülmez. Yalnız veri paylaşımını onaylayan oyuncular görünür; haftalık/aylık değerler benzersiz kişi değil kişi-gün toplamıdır.")),
    defsNotes(st, /^(online|totals|distributions|hourly)$/) ? card("Tanımlar", defsNotes(st, /^(online|totals|distributions|hourly)$/)) : null,
  ];
}

function viewAnalytics() {
  const st = S.D.stats;
  if (!st) return [needStats(st)];
  const rows = seriesDays(st, Math.max(7, S.range));
  const lab = rows.map((r) => dayLabel(r.day));
  const t = totals(st, S.range);
  const steps = [["first_production", "İlk üretim"], ["first_sale", "İlk satış"], ["tutorial_complete", "İlk adımlar tamam"], ["store_visit", "Mağaza ziyareti"]];
  return [
    grid(
      card("Üretim ve satış", C.columns(lab, [{ name: "Üretim", color: C.PALETTE[3], values: rows.map((r) => r.production_started || 0) }, { name: "Satış", color: C.PALETTE[2], values: rows.map((r) => r.sale_completed || 0) }], { label: "Günlük üretim ve satış" }), { sub: "Başlatılan üretim · tamamlanan satış" }),
      card("Oynama süresi (dk, günlük toplam)", C.line(rows.map((r, i) => ({ label: lab[i], value: Math.round((r.played_seconds || 0) / 60) })), { label: "Günlük toplam oynama süresi dakika", color: C.PALETTE[4] }))),
    grid(
      card("En çok üretilen ürünler", C.hbars(pairs(st.top && st.top.produce), { label: "En çok üretilen ürünler", color: C.PALETTE[3] }), { sub: rangeLabel() }),
      card("En çok satılan ürünler", C.hbars(pairs(st.top && st.top.sell), { label: "En çok satılan ürünler", color: C.PALETTE[2] }), { sub: rangeLabel() }),
      card("En çok kullanılan makineler", C.hbars(pairs(st.top && st.top.machine), { label: "En çok kullanılan makineler", color: C.PALETTE[0] }), { sub: rangeLabel() })),
    grid(
      card("İlerleme kademesi dağılımı", C.distribution(list(st.progress).slice().sort((a, b) => a.level - b.level).map((x) => ({ label: String(x.level), value: x.players })), { label: "İlerleme kademesi dağılımı" }), { sub: "Kademe 0–100 · oyuncu sayısı" }),
      card("Oyun içi hatalar", C.hbars(list(st.errors).map((e) => ({ label: "Kod " + e.code, value: e.count })), { label: "Hata kodları", color: C.PALETTE[5] }), { sub: "Hata kodu · sayı" })),
    card("İlk adımlar", t ? h("div", { class: "funnel" }, steps.map(([k, l]) => h("div", null, h("span", null, l), h("b", null, num(t[k] || 0))))) : noData()),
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

function viewAds() {
  const st = S.D.stats;
  if (!st) return [needStats(st)];
  const a = st.ads || {}, am = st.admob || { connected: false };
  const any = Object.values(a).some((x) => Number(x) > 0);
  const real = am.connected
    ? (() => {
        const d = list(am.days), micros = sum(d, (x) => x.earnings_micros), imp = sum(d, (x) => x.impressions), req = sum(d, (x) => x.requests), mat = sum(d, (x) => x.matched);
        return h("div", null, kv([["Gelir (AdMob hesap para birimi)", num1(micros / 1e6)], ["Gösterim", num(imp)], ["İstek", num(req)], ["Eşleşen", num(mat)], ["Doldurma oranı", req > 0 ? num1((mat / req) * 100) + "%" : "Ölçülmüyor"]]),
          C.line(d.map((x) => ({ label: dayLabel(x.day), value: (x.earnings_micros || 0) / 1e6 })), { label: "AdMob günlük gelir", color: C.PALETTE[4], fmt: num1 }));
      })()
    : h("div", { class: "empty warnish", role: "status" }, h("b", null, "AdMob bağlı değil — gelir gösterilmiyor"), h("small", null, "Gerçek gelir yalnız AdMob raporlama API'si bağlandığında görünür; tahmin üretilmez."));
  const steps = [["offer_view", "Teklif görüntülendi"], ["offer_start", "Teklif başlatıldı"], ["load", "Reklam yüklendi"], ["load_fail", "Yükleme hatası"], ["show", "Gösterildi"], ["complete", "Tamamlandı"], ["fail", "Hata"], ["reward", "Ödül verildi"]];
  return [
    grid(
      card("Gerçek AdMob geliri", real, { cls: "real", sub: "Gerçek para" }),
      card("Oyun içi sanal para ödülü", any ? h("div", null, kv([["Ödül verilen reklam", num(a.reward || 0)], ["Sanal para ödülü (toplam)", tl(a.reward_virtual_kurus || 0)], ["Teklif → başlatma", a.offer_view > 0 ? num1(((a.offer_start || 0) / a.offer_view) * 100) + "%" : "Ölçülmüyor"], ["Yükleme hata oranı", a.load > 0 ? num1(((a.load_fail || 0) / a.load) * 100) + "%" : "Ölçülmüyor"]])) : noData("Henüz reklam etkinliği yok."), { cls: "virtual", sub: "Sanal para", note: "Bu ödül oyun içi paradır; gerçek gelir değildir ve AdMob gelirine eklenmez." })),
    card("Reklam hunisi", any ? C.hbars(steps.map(([k, l]) => ({ label: l, value: a[k] || 0 })), { label: "Reklam hunisi", color: C.PALETTE[2], max: 8 }) : noData(), { sub: rangeLabel() }),
    card("Satın alma", st.purchases ? C.donut([{ label: "Başlatıldı", value: st.purchases.start }, { label: "Tamamlandı", value: st.purchases.complete }, { label: "Hata", value: st.purchases.fail }], { label: "Satın alma durumları", centerLabel: "adet" }) : noData(), { sub: "Mağaza ziyareti: " + num(st.purchases && st.purchases.store_visit) }),
  ];
}

// OTA
function viewOta() {
  const o = S.D.ota;
  const dist = list(o && o.distribution), hist = list(o && o.releases);
  const sumBy = (f) => { const m = new Map(); for (const d of dist) m.set(f(d), (m.get(f(d)) || 0) + (Number(d.players) || 0)); return [...m.entries()].map(([label, value]) => ({ label: String(label), value })); };
  return [
    h("div", { class: "notice" }, h("b", null, "OTA yalnız uyumlu düzeltmeler içindir. "), "Native kod, izin veya çalışma zamanı değişikliği mağaza sürümü gerektirir."),
    grid(card("Kanal dağılımı", C.donut(sumBy((d) => d.channel), { label: "Kanal dağılımı", centerLabel: "oyuncu" }), { sub: "Bugün" }),
      card("Kanallar", h("dl", { class: "kv" }, [["production", "Mağaza (App Store) sürümleri; canlı oyuncular."], ["testflight", "Test sürümü kullanıcıları; production sunucusunu kullanır."], ["staging", "Geliştirme ve simülatör; ayrı staging sunucusu."]].map(([k, v]) => h("div", null, h("dt", null, k), h("dd", null, v)))))),
    grid(card("Güncelleme dağılımı", C.hbars(dist.map((x) => ({ label: (x.embedded || !x.update ? "gömülü" : x.update) + " · " + x.channel, value: Number(x.players) || 0 })), { label: "Güncelleme dağılımı", color: C.PALETTE[0] }), { sub: "Bugün" }),
      card("Runtime dağılımı", C.hbars(sumBy((d) => d.runtime), { label: "Runtime dağılımı", color: C.PALETTE[1] }), { sub: "Bugün" })),
    card("Kayıtlı yayın geçmişi", hist.length ? h("ul", { class: "feed" }, hist.map((x) => h("li", null, h("time", null, dt(x.at)), h("div", null, h("b", null, (x.channel || "") + (x.group ? " · " + x.group : "")), h("small", null, [x.platform, x.runtime, x.rollout !== undefined ? "kademe %" + x.rollout : null, x.commit ? String(x.commit).slice(0, 8) : null].filter(Boolean).join(" · ")), x.message ? h("p", null, x.message) : null)))) : noData("Kayıtlı OTA yayını yok."), { sub: "Yalnız kayıt defterine işlenenler; yayın EAS ile yapılır" }),
  ];
}

// Etkinlikler
const EV = { session_start: "Oturum", purchase_complete: "Satın alma", purchase_fail: "Satın alma hatası", ad_reward: "Reklam ödülü", ad_fail: "Reklam hatası", error: "Hata", config_applied: "Yapılandırma uygulandı", config_rejected: "Yapılandırma reddedildi", ota_downloaded: "OTA indirildi", ota_error: "OTA hatası", milestone: "Kilometre taşı" };
const evClass = (t) => (/fail|error|rejected/.test(t) ? "bad" : /reward|complete|applied|milestone|downloaded/.test(t) ? "ok" : "");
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
      card("Canlı olay akışı", ev.length ? h("ul", { class: "feed" }, ev.map((e) => h("li", { class: evClass(e.type) }, h("time", null, dt(e.at)), h("div", null, h("b", null, EV[e.type] || e.type), h("small", null, [e.app, e.platform].filter(Boolean).join(" · ")), e.detail ? h("p", null, e.detail) : null)))) : noData("Henüz olay yok."), { sub: "Kimlik içermez" }),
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

const liveops = createLiveops({ api, isAdmin, toast, reload: () => refresh(true) });
const VIEWS = { overview: viewOverview, players: viewPlayers, analytics: viewAnalytics, economy: viewEconomy, ads: viewAds, ota: viewOta, events: viewEvents, schedule: viewSchedule, health: viewHealth, audit: viewAudit };
const RANGE_TABS = new Set(["overview", "players", "analytics", "economy", "ads"]);

function render() {
  $("range").hidden = !RANGE_TABS.has(S.tab);
  const view = $("view");
  if (S.tab === "liveops") {
    if (!view.dataset.lo) { clear(view); view.dataset.lo = "1"; view.append(h("div", { id: "lo-root", class: "stack" })); }
    if (!liveops.isDirty() || !$("lo-root").firstChild) liveops.render($("lo-root"), S.D.liveops);
    return;
  }
  delete view.dataset.lo;
  const nodes = VIEWS[S.tab]();
  view.replaceChildren(h("div", { class: "stack fade" }, nodes.filter(Boolean)));
}

// ---- yenileme ----------------------------------------------------------------------------------
// `soft` (sekme/aralık değişimi): son FRESH_MS içinde alınmış /api/stats (en pahalı uç nokta) yeniden istenmez (Genel Bakış → Oyuncular → … hep aynı yanıt); diğerleri ucuzdur, hep istenir.
// Elle yenile düğmesi ve otomatik yenileme `soft` değildir. Sağlık nokta isteği yalnız elle yenilemede, Sistem Sağlığı sekmesinde veya HEALTH_MS'de bir.
async function refresh(force, soft) {
  if (!S.key || (S.busy && !force)) return;
  S.busy = true;
  const gen = S.gen, urls = URLS(S.range), now = Date.now();
  const all = [...new Set(NEEDS[S.tab])];
  const keys = soft ? all.filter((k) => k !== "stats" || !(S.tags[urls[k]] && now - S.tags[urls[k]].at < FRESH_MS)) : all;
  const wantHealth = (force && !soft) || S.tab === "health" || now - S.hAt >= HEALTH_MS || (soft && !S.health);
  try {
    if (soft && !keys.length && !wantHealth) {
      all.forEach((k) => { if (S.tags[urls[k]]) { S.D[k] = S.tags[urls[k]].data; delete S.errs[k]; } });
      S.lastOk = now; $("refresh").dataset.state = "ok"; render();
      return;
    }
    const [health, ...res] = await Promise.allSettled([wantHealth ? fetch("/api/health", { cache: "no-store" }).then((r) => r.json()) : Promise.resolve(S.health), ...keys.map((k) => get(urls[k]))]);
    if (gen !== S.gen) return;
    if (wantHealth) { S.hAt = Date.now(); S.health = health.status === "fulfilled" ? health.value : null; }
    let okAll = true;
    all.forEach((k) => { if (!keys.includes(k) && S.tags[urls[k]]) { S.D[k] = S.tags[urls[k]].data; delete S.errs[k]; } });
    keys.forEach((k, i) => { if (res[i].status === "fulfilled") { S.D[k] = res[i].value; delete S.errs[k]; } else { okAll = false; S.errs[k] = res[i].reason && res[i].reason.message; } });
    if (res.some((r) => r.status === "fulfilled") || !keys.length) { S.lastOk = Date.now(); }
    $("refresh").dataset.state = okAll ? "ok" : "err";
    render(); renderHealthDot();
  } finally { S.busy = false; indicator(); }
}
function indicator() {
  const el = $("live"), age = S.lastOk ? Date.now() - S.lastOk : Infinity;
  const st = !S.key ? "off" : age < 75000 ? "ok" : age < 180000 ? "warn" : "bad";
  el.dataset.state = st;
  $("live-text").textContent = !S.key ? "Kilitli" : S.lastOk ? (st === "ok" ? "Canlı" : st === "warn" ? "Gecikmeli" : "Bağlantı yok") + " · " + (age < 60000 ? Math.round(age / 1000) + " sn" : Math.round(age / 60000) + " dk") + " önce" : "Bağlanıyor";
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
  nav.replaceChildren(...TABS.map(([id, label, icon]) => h("button", { type: "button", role: "tab", id: "tab-" + id, "aria-controls": "view", "aria-selected": String(id === S.tab), onclick: () => go(id) }, h("i", { "aria-hidden": "true" }, icon), h("span", null, label))));
}
function go(id, silent) {
  S.tab = id;
  if (!silent) history.replaceState(null, "", "#" + id);
  for (const b of $("tabs").children) { const on = b.id === "tab-" + id; b.setAttribute("aria-selected", String(on)); if (on) b.scrollIntoView({ inline: "center", block: "nearest" }); }
  render();
  refresh(true, true);
  if (!silent) window.scrollTo(0, 0);
}

// ---- giriş ------------------------------------------------------------------------------------------------
function lock(msg) {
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
  for (const b of $("range").children) b.addEventListener("click", () => { S.range = Number(b.dataset.r); for (const x of $("range").children) x.setAttribute("aria-pressed", String(x === b)); refresh(true, true); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden && S.key && Date.now() - S.lastOk > REFRESH_MS) refresh(); });
  addEventListener("hashchange", () => { const id = location.hash.slice(1); if (S.key && TABS.some((t) => t[0] === id) && id !== S.tab) go(id, true); });
  fetch("/api/health", { cache: "no-store" }).then((r) => r.json()).then((j) => { S.health = j; renderHealthDot(); }).catch(() => renderHealthDot());
  const saved = sessionStorage.getItem(SKEY);
  if (saved) login(saved, true).then((ok) => { if (!ok) lock(""); });
  indicator();
}
init();

const $ = (id) => document.getElementById(id);
const form = $("filters");
const nf = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1 });
const pf = new Intl.NumberFormat("tr-TR", { style: "percent", maximumFractionDigits: 1 });
const noData = "Seçilen dönemde raporlanmış veri yok.";
const labels = [
  ["analytics", "Firebase Analytics", "GA4 günlük raporları 24–48 saat içinde işlenebilir."],
  ["admob", "AdMob", "Kazançlar AdMob’un tahmini ağ raporundan gelir."],
  ["apple", "App Store Connect", "Apple günlük satış raporu yayımlar."],
  ["crashes", "Crashlytics", "Raporlar cihazdan iletilen olaylarla güncellenir."],
];
const actionLabels = {
  company_founded: "Şirket profili kuruldu", factory_built: "Sanayi fabrikası kuruldu",
  production_started: "Üretim başlatıldı", production_completed: "Üretim tamamlandı",
  sale: "Satış ve sipariş teslimi", upgrade: "Üretim yükseltmeleri",
};
const stageLabels = {
  onboarding_staff: "Çalışan işe alındı", onboarding_assigned: "Çalışan hatta atandı",
  onboarding_material: "Malzemeye ulaşıldı", onboarding_production: "İlk üretim başlatıldı",
  tutorial_complete: "İlk satış veya teslim yapıldı",
};
const categoryLabels = {
  buy: "Malzeme alımı", hire: "İşe alım", start: "Atölye üretimi", sell: "Atölye satışı",
  deliver: "Sipariş teslimi", upgrade: "Makine yükseltme", reward: "Görev ödülü",
  grant: "Dış ödül", plantBuy: "Fabrika yatırımı", plantStart: "Fabrika üretimi",
  plantSell: "Fabrika satışı", plantResearch: "Teknoloji", plantService: "Bakım",
  payroll: "Maaş", expire: "Sipariş cezası", deposit: "Mevduat yatırımı", withdraw: "Mevduat çekimi",
  borrow: "Kredi kullanımı", repay: "Kredi ödemesi", bank: "Banka hareketi",
  shareBuy: "Hisse alımı", shareSell: "Hisse satımı", salvage: "Hurda satışı",
  lineBuy: "Hat yatırımı", lineUpgrade: "Hat yükseltmesi", lineService: "Hat bakımı",
  lineQueue: "Üretim kuyruğu", supply: "Tedarik", netSell: "Ağ satışı", depotUpgrade: "Depo yatırımı",
};

const fmt = (value) => Number.isFinite(value) ? nf.format(value) : "—";
const percent = (value) => Number.isFinite(value) ? pf.format(value) : "—";
const ratio = (a, b) => Number.isFinite(a) && b > 0 ? a / b : null;
const money = (amount, currency) => Number.isFinite(amount) && /^[A-Z]{3}$/.test(currency ?? "")
  ? new Intl.NumberFormat("tr-TR", { style: "currency", currency }).format(amount) : "—";
const virtual = (amount) => Number.isFinite(amount) ? fmt(amount / 100) + " TL" : "—";
const total = (rows, name) => rows.length && rows.every((row) => Number.isFinite(row[name]))
  ? rows.reduce((sum, row) => sum + row[name], 0) : null;
const duration = (seconds) => Number.isFinite(seconds)
  ? fmt(Math.floor(Math.round(seconds) / 60)) + " dk " + fmt(Math.round(seconds) % 60) + " sn" : "—";

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}
const empty = (message = noData) => el("p", message, "empty");
const note = (message) => el("p", message, "note");
const messageFor = (source) => source?.message || noData;

function kv(entries) {
  const list = el("dl", null, "kv");
  for (const [term, value] of entries) {
    const row = el("div");
    row.append(el("dt", term), el("dd", value));
    list.append(row);
  }
  return list;
}

function table(headers, rows) {
  const wrapper = el("div", null, "table-wrap");
  wrapper.tabIndex = 0;
  const t = el("table");
  const header = t.createTHead().insertRow();
  for (const text of headers) {
    const th = el("th", text);
    th.scope = "col";
    header.append(th);
  }
  const body = t.createTBody();
  for (const cells of rows) {
    const row = body.insertRow();
    for (const text of cells) row.append(el("td", text));
  }
  wrapper.append(t);
  return wrapper;
}

function details(label, content) {
  const item = el("details", null, "details");
  item.append(el("summary", label), content);
  return item;
}

function renderSummary(analytics) {
  const values = analytics.data?.totals ?? [];
  $("summary").replaceChildren(...[
    ["Aktif oyuncular", fmt(values[0])], ["Yeni oyuncular", fmt(values[1])],
    ["Oturumlar", fmt(values[2])], ["Ortalama oturum", duration(values[3])],
  ].map(([label, value]) => {
    const tile = el("article", null, "tile");
    tile.append(el("span", label), el("strong", value), el("small", analytics.data?.zone ? "GA4 · " + analytics.data.zone : "Firebase Analytics"));
    return tile;
  }));
}

let resize;
function renderChart(source) {
  resize?.disconnect();
  const chart = $("chart");
  const rows = source.data?.daily ?? [];
  $("daily-table").replaceChildren();
  if (!rows.length) {
    chart.replaceChildren(empty(messageFor(source)));
    return;
  }
  const canvas = el("canvas");
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "Günlük aktif ve yeni oyuncular. Sayılar aşağıdaki tabloda.");
  chart.replaceChildren(canvas);
  $("daily-table").append(details("Günlük oyuncu tablosu",
    table(["Tarih", "Aktif", "Yeni"], rows.map((r) => [r.date, fmt(r.active), fmt(r.newPlayers)]))));
  const draw = () => {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    ctx.font = "11px system-ui";
    const max = Math.max(1, ...rows.flatMap((row) => [row.active ?? 0, row.newPlayers ?? 0]));
    const step = Math.max(1, Math.ceil(max / 4));
    const top = 12, bottom = height - 26, left = 44, right = width - 13;
    const time = (r) => Date.parse(r.date);
    const span = time(rows.at(-1)) - time(rows[0]);
    const x = (r) => span ? left + (right - left) * (time(r) - time(rows[0])) / span : (left + right) / 2;
    const y = (n) => bottom - (bottom - top) * n / (step * 4);
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#a6b0c2";
    ctx.strokeStyle = "#2d3545";
    for (let i = 0; i <= 4; i++) {
      ctx.beginPath(); ctx.moveTo(left, y(step * i)); ctx.lineTo(right, y(step * i)); ctx.stroke();
      ctx.fillText(fmt(step * i), left - 7, y(step * i));
    }
    const count = Math.min(rows.length, width > 480 ? 6 : 3);
    for (let i = 0; i < count; i++) {
      const row = rows[Math.round(i * (rows.length - 1) / Math.max(1, count - 1))];
      ctx.textAlign = i === 0 ? "left" : i === count - 1 ? "right" : "center";
      ctx.fillText(row.date.slice(8) + "." + row.date.slice(5, 7), x(row), height - 11);
    }
    for (const [key, color] of [["active", "#86e9c2"], ["newPlayers", "#87adff"]]) {
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = 2;
      let previous;
      ctx.beginPath();
      for (const row of rows) {
        const value = row[key];
        if (!Number.isFinite(value)) { previous = undefined; continue; }
        if (previous && time(row) - time(previous) === 86_400_000) ctx.lineTo(x(row), y(value));
        else ctx.moveTo(x(row), y(value));
        previous = row;
      }
      ctx.stroke();
      for (const row of rows) {
        if (!Number.isFinite(row[key])) continue;
        ctx.beginPath(); ctx.arc(x(row), y(row[key]), rows.length > 35 ? 2 : 3, 0, Math.PI * 2); ctx.fill();
      }
    }
  };
  resize = new ResizeObserver(draw);
  resize.observe(chart);
  draw();
}

function renderRetention(source) {
  const target = $("retention");
  const rows = source.data?.rows ?? [];
  if (!rows.length) {
    target.replaceChildren(empty(source.data ? "Bu aralıkta olgunlaşan kohort yok." : messageFor(source)));
    return;
  }
  target.replaceChildren(table(["Gün", "Dönen", "Kohort", "Son başlangıç"],
    [1, 7, 30].map((age) => {
      const row = rows.find((item) => item.age === age);
      return ["D" + age, percent(row?.rate), fmt(row?.sample), row?.end || "—"];
    })), note("İlk ölçülen oturumdan tam N gün sonra geri dönen oyuncular. Son iki gün işleme payı olarak ayrılır."));
}

function renderBehavior(source, funnel) {
  const events = source.data?.events ?? {};
  const steps = Object.entries(stageLabels);
  $("onboarding").replaceChildren(source.data
    ? table(["Aşama", "Ulaşan oyuncu", "Olay"], steps.map(([id, label]) => [label, fmt(events["fab_" + id]?.players), fmt(events["fab_" + id]?.count)]))
    : empty(messageFor(source)));
  const stages = Object.entries(funnel.data?.rows ?? {});
  if (stages.length) {
    $("onboarding").append(details("Adım atlama ve tamamlama hunisi",
      table(["Sıralı aşama", "Ulaşan", "Sonraki aşamaya geçmeyen", "Oran"],
        stages.map(([id, row]) => [stageLabels[id] || id, fmt(row.active), fmt(row.abandonments), percent(row.abandonRate)]))),
    note("Huni işe alımla başlar. Dönem içinde sonraki adıma geçmeyenler gösterilir. Bu sayı kalıcı oyuncu kaybını ölçmez."));
  } else if (source.data) {
    $("onboarding").append(note(funnel.state === "error" ? "Sıralı GA4 hunisi alınamadı. Yukarıdaki aşamalar bağımsız sayaçlardır." : "Sıralı huni için henüz veri yok."));
  }
  if (funnel.data?.sampled) $("onboarding").append(note("GA4 bu huni için örneklem kullandı."));
  $("actions").replaceChildren(source.data
    ? table(["İşlem", "Olay"], Object.entries(actionLabels).map(([id, label]) => [label, fmt(events["fab_" + id]?.count)]))
    : empty(messageFor(source)));
}

function renderRevenue(sources) {
  const { admob, analytics, revenue, apple } = sources;
  const events = analytics.data?.events ?? {};
  const counts = (id) => events["fab_" + id]?.count;
  const ads = $("ads");
  const adRows = admob.data?.rows ?? [];
  const adViews = total(adRows, "impressions");
  const adEarnings = total(adRows, "earnings");
  ads.replaceChildren(adRows.length ? kv([
    ["AdMob gösterimleri", fmt(adViews)], ["Tahmini reklam geliri", money(adEarnings, admob.data.currency)],
    ["eCPM", money(ratio(adEarnings, adViews) === null ? null : ratio(adEarnings, adViews) * 1000, admob.data.currency)],
  ]) : empty(messageFor(admob)));
  if (adRows.length) ads.append(details("Günlük reklam raporu", table(["Tarih", "Gösterim", "Tahmini gelir", "eCPM"],
    adRows.map((r) => [r.date, fmt(r.impressions), money(r.earnings, admob.data.currency), money(r.rpm, admob.data.currency)]))));
  if (admob.data?.warnings) ads.append(note("AdMob raporu uyarı içeriyor. Sayılar eksik olabilir."));
  if (analytics.data) ads.append(kv([
    ["Ödüllü reklam teklifi · GA4", fmt(counts("ad_offer_view"))],
    ["Ödüllü reklam başlatma · GA4", fmt(counts("ad_offer_start"))],
    ["Ödül kazanılan · GA4", fmt(counts("ad_offer_complete"))],
    ["Tamamlama / başlatma · GA4", percent(ratio(counts("ad_offer_complete"), counts("ad_offer_start")))],
  ]));
  const purchases = $("purchases");
  purchases.replaceChildren(analytics.data ? kv([
    ["Mağaza ziyareti · GA4", fmt(counts("store_visit"))],
    ["Başlatılan satın alma · GA4", fmt(counts("purchase_start"))],
    ["Ödülü teslim edilen · GA4", fmt(counts("purchase_complete"))],
    ["Tamamlanma / başlatma · GA4", percent(ratio(counts("purchase_complete"), counts("purchase_start")))],
    ["Ödeme yapan / ölçülen oyuncu · GA4", percent(ratio(events.fab_purchase_complete?.players, analytics.data.totals[4]))],
    ["Başarısız satın alma · GA4", fmt(counts("purchase_fail"))],
    ["GA4 satın alma geliri", money(revenue.data?.revenue, revenue.data?.currency)],
  ]) : empty(messageFor(analytics)));
  if (analytics.data) purchases.append(note("Oran, seçilen aralıktaki olay sayılarına dayanır. İşlemler farklı günlerde başlayıp tamamlanabilir."));
  if (revenue.state === "error") purchases.append(note(messageFor(revenue)));

  const rows = apple.data?.rows ?? [];
  const appleBox = $("apple");
  if (!rows.length) {
    appleBox.replaceChildren(empty(messageFor(apple)));
    return;
  }
  const byCurrency = new Map();
  for (const row of rows) {
    for (const item of row.proceeds) {
      const sum = byCurrency.get(item.currency) ?? { units: 0, amount: 0 };
      sum.units += item.netUnits;
      sum.amount += item.amount;
      byCurrency.set(item.currency, sum);
    }
  }
  appleBox.replaceChildren(kv([["İlk indirmeler", fmt(total(rows, "installs"))], ["Raporlanan gün", fmt(rows.length)]]));
  if (byCurrency.size) appleBox.append(table(["Para birimi", "Net IAP adedi", "Tahmini geliştirici payı"],
    [...byCurrency].map(([currency, sum]) => [currency, fmt(sum.units), money(sum.amount, currency)])));
  if (apple.data.unavailableDays) appleBox.append(note(apple.data.unavailableDays + " gün için Apple raporu henüz bulunamadı."));
}

function renderCash(source) {
  const rows = source.data?.rows ?? [];
  const target = $("cash");
  if (!rows.length) {
    target.replaceChildren(empty(source.state === "error" ? "Kasa raporu alınamadı. GA4 özel metriklerini ve bağlantıyı kontrol edin." : messageFor(source)));
    return;
  }
  target.replaceChildren(table(["Tür / işlem", "Hareket", "İşlem sonrası ort. bakiye"],
    rows.map((row) => [
      (row.event === "fab_cash_in" ? "Giriş · " : "Çıkış · ") + (categoryLabels[row.category] || row.category),
      virtual(row.amount), virtual(row.count > 0 && Number.isFinite(row.balance) ? row.balance / row.count : null),
    ])), note("Bakiye ortalaması kaydedilen işlemlere aittir. Oyuncu başına ortalama değildir."));
  if (source.data.thresholded) target.append(note("GA4 gizlilik eşiği nedeniyle bazı satırlar gizlenmiş olabilir."));
}

function renderCrashes(source) {
  const target = $("crashes");
  const rows = source.data?.rows ?? [];
  if (source.data?.needsReport) {
    target.replaceChildren(empty("Crashlytics’te sorun gruplarını içeren rapor seçilmeli."));
    if (source.data.reports.length) target.append(details("Kullanılabilir raporlar",
      table(["Rapor", "Kimlik"], source.data.reports.map(({ displayName, id }) => [displayName, id]))));
    return;
  }
  target.replaceChildren(rows.length ? table(["Sorun", "Tür", "Olay", "Etkilenen", "Durum"],
    rows.map(({ title, id, type, events, affected, state }) => [
      title || id || "—", type === "FATAL" ? "Çökme" : "Kritik hata", fmt(events), fmt(affected),
      { OPEN: "Açık", CLOSED: "Kapalı", MUTED: "Sessize alındı" }[state] || "—",
    ])) : empty(messageFor(source)));
  if (source.data?.clippedFrom) target.append(note("Crashlytics kapsamı " + source.data.clippedFrom + " tarihinden başlıyor."));
  if (source.data?.more) target.append(note("Her hata türünde ilk 25 sorun gösteriliyor."));
}

function renderSources(sources) {
  $("sources").replaceChildren(...labels.map(([id, name, cadence]) => {
    const source = sources[id];
    const item = el("article", null, "source");
    const connected = source.state === "ok";
    item.append(el("h3", name), el("p",
      connected ? "Bağlı" : { missing: "Kurulum bekleniyor", unsupported: "Filtre desteklenmiyor", error: "Veri alınamadı" }[source.state],
      "connection" + (connected ? " connected" : "")));
    item.append(el("p", source.minutes + " dk panel önbelleği. " + cadence));
    if (source.fetchedAt) item.append(el("p", "Son okuma " + new Date(source.fetchedAt).toLocaleString("tr-TR")));
    if (source.message) item.append(el("p", source.message));
    return item;
  }));
}

function render({ filters, sources }) {
  renderSummary(sources.analytics);
  renderChart(sources.analytics);
  renderRetention(sources.retention);
  renderBehavior(sources.analytics, sources.funnel);
  renderRevenue(sources);
  renderCash(sources.economy);
  renderCrashes(sources.crashes);
  renderSources(sources);
  $("versions").replaceChildren(...(sources.analytics.data?.versions ?? []).map((version) => {
    const option = el("option"); option.value = version; return option;
  }));
  for (const [name, value] of Object.entries(filters)) form.elements[name].value = value;
  $("request-status").textContent = sources.analytics.data?.thresholded
    ? "GA4 gizlilik eşiği nedeniyle bazı metrikler gizlenmiş olabilir."
    : labels.every(([id]) => sources[id].state === "missing")
      ? "Canlı veri kaynaklarının kurulumu bekleniyor."
      : "Rapor dönemi " + filters.start + " — " + filters.end;
}

let request;
async function load(search) {
  request?.abort();
  const current = new AbortController();
  request = current;
  $("reports").hidden = true;
  $("request-status").textContent = "Raporlar yükleniyor…";
  try {
    const response = await fetch("/api/reports?" + search, { signal: current.signal });
    if (response.status === 401) return location.replace("/login");
    const data = await response.json();
    if (!response.ok) throw new Error(data.message);
    render(data);
    $("reports").hidden = false;
  } catch (error) {
    if (!current.signal.aborted) $("request-status").textContent = error.message || "Raporlar alınamadı.";
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const params = new URLSearchParams(new FormData(form));
  history.replaceState(null, "", "?" + params + location.hash);
  void load(params);
});
$("logout").addEventListener("click", async () => {
  try {
    const response = await fetch("/api/logout", { method: "POST" });
    if (!response.ok) throw new Error();
    location.replace("/login");
  } catch {
    $("request-status").textContent = "Oturum kapatılamadı. Yeniden deneyin.";
  }
});
window.addEventListener("hashchange", () => {
  document.querySelectorAll("nav a").forEach((link) => {
    if (link.hash === location.hash) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  });
});
void load(location.search.slice(1));

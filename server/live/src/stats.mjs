// /api/stats, /api/events, /api/health. Günlük kimlikler arasında bağ kurulmaz.
import { DAY, HttpError, json } from "./http.mjs";
import { METRICS } from "./ingest.mjs";
import { SCHEMA_LEVEL, getCache } from "./liveops.mjs";

export const ONLINE_WINDOW = 5 * 60_000;
export const DEFINITIONS = {
  online: "Şu an aktif = son 5 dakikada sinyal gönderen (arka plana geçiş dahil), analitiğe onay vermiş kurulum.",
  today: "Bugün (UTC günü) en az bir sinyal gönderen, onay vermiş kurulum sayısı ve günlük kümülatif sayaç toplamları.",
  totals: "Haftalık/aylık = günlük aktif kurulumların toplamı (kişi-gün) ve günlük ortalama — günler arası kimlik eşleştirmesi olmadığından benzersiz haftalık/aylık oyuncu ölçülmez.",
  distributions: "versions, channels, updates, configs, progress, cash listelerindeki 'players' seçilen aralıktaki kişi-gün sayısıdır (aynı oyuncu farklı günlerde tekrar sayılır).",
  builds: "Günlük dağılım son raporlanan sürümü gösterir. Olay sayıları yalnız olay anında kaydedilen sürüme aittir.",
  behavior: "Tutma oranı onay gününe göre anonim toplu sayıların oranıdır. Günlük ilerleme, eğitimi terk etmeyi kanıtlamaz.",
  hourly: "Saatlik değerler UTC saatidir ve en fazla son 7 günü kapsar; players = o saatte sinyal gönderen kurulum sayısı.",
  top: "top/econ listeleri istemcinin gönderdiği günlük kümülatif sayaçların aralık toplamıdır; para değerleri kuruştur.",
  ads: "Oyun içi reklam sayaçları istemciden gelir. reward_virtual_kurus oyunun SANAL para ödülüdür; gerçek gelir değildir. Gerçek gelir yalnız AdMob bağlıysa admob alanındadır.",
  admob: "admob.connected yalnızca admob_daily tablosunda veri varsa true olur; tahmini kazanç mikro birimdir.",
};
const RANGES = [1, 7, 30];
const DEFAULT_TTL = { 1: 15, 7: 60, 30: 120 };
const TOP_N = 20;
const sums = METRICS.map((k) => "COALESCE(SUM(" + k + "),0) AS " + k).join(",");
const sorted = (map, n = TOP_N) => [...map].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]))).slice(0, n);
const keyList = (map) => sorted(map).map(([key, value]) => ({ key, value }));
const bump = (m, k, v) => m.set(k, (m.get(k) ?? 0) + v);

// Kapanmış günler özet tablolardan (rollup_*) okunur: satır okuma maliyeti oyuncu sayısından bağımsızdır (D1 ücretsiz plan: 5M satır/gün).
// Gün kapandıktan ROLLUP_GRACE sonra özetlenir: geç gelen (≤ 60 sn kuralı) heartbeat ilk özetten sonra kaybolmaz ve 'recent' (son 5 dk) o günler için kesin 0'dır.
// Özeti olmayan geçmiş gün (cron henüz çalışmadı / bekleme süresinde) canlı tablolardan hesaplanır; yanıt iki yolda birebir aynıdır.
export const ROLLUP_GRACE = 10 * 60_000;
export const ROLLUP_PER_RUN = 3;
const SOURCES = ["all", "production", "testflight", "developer", "unknown", "mixed"];
const SOURCE = "COALESCE(source,'unknown')";
const WINDOWS = [5, 15, 30, 60];
const MILESTONES = [1, 3, 7, 30];
const CAPTURED = ["session_start", "purchase_start", "purchase_complete", "purchase_cancel", "purchase_technical", "production_started", "sale_completed", "tutorial_complete", "error"];
function sourceParam(url) {
  const source = url.searchParams.get("source") ?? "all";
  if (!SOURCES.includes(source)) throw new HttpError(400, "invalid_source");
  return source;
}
const include = (source, row) => source === "all" || row.source === source;
const sum = (rows, key) => rows.reduce((n, r) => n + (r[key] ?? 0), 0);

// Aynı day,id satırı kaç oturum açılırsa açılsın yalnız bir kez sayılır.
// Gece yarısını geçen pencerelerde iki farklı günlük kimlik toplanamaz.
const INSIGHTS = [
  "COUNT(purchase_technical) AS classified",
  "SUM(purchase_technical) AS technical", "SUM(purchase_cancel) AS cancelled",
  "COUNT(first_production_seconds) AS productionSamples", "SUM(first_production_seconds) AS productionSeconds",
  "COUNT(first_sale_seconds) AS saleSamples", "SUM(first_sale_seconds) AS saleSeconds",
  "SUM(cohort_age=0) AS enrolled", ...MILESTONES.map((d) => "SUM(cohort_age=" + d + ") AS d" + d),
].join(",");
const activitySql = (days, live) =>
  "SELECT day," + SOURCE + " AS segment,COUNT(*) AS installations," + sums + "," + INSIGHTS +
  (live ? WINDOWS.map((w) => ",SUM(last_seen BETWEEN ? AND ?) AS w" + w).join("") : "") +
  " FROM daily_activity WHERE day IN (" + days + ") GROUP BY day,segment";
// Kaynak filtresiz canlı panelde ek oyuncu birleşimi gerekmez.
const hourlySql = (days, segmented = true) => !segmented
  ? "SELECT day,hour,COUNT(*) AS players FROM hourly_presence WHERE day IN (" + days + ") GROUP BY day,hour"
  : "SELECT day,hour," + SOURCE + " AS segment,COUNT(*) AS players FROM hourly_presence JOIN daily_activity USING(day,id) WHERE day IN (" + days + ") GROUP BY day,hour,segment";
const dimsSql = (days, segmented = true) => !segmented
  ? "SELECT kind,key,SUM(value) AS value FROM daily_dims WHERE day IN (" + days + ") GROUP BY kind,key"
  : "SELECT " + SOURCE + " AS source,kind,key,SUM(value) AS value FROM daily_dims JOIN daily_activity USING(day,id) WHERE day IN (" + days + ") GROUP BY 1,kind,key";
const eventSql = (days) => "SELECT " + SOURCE + " AS source,app,platform,build,type,COUNT(*) AS n FROM events WHERE day IN (" + days + ") AND build IS NOT NULL GROUP BY 1,app,platform,build,type";

// D0 ve Dn aynı kurulumları izleyen bir kimlikle eşleştirilmez. Kaynak günler
// arasında değişebileceği için yalnız tüm kaynakların kapalı günleri kullanılır.
function cohorts(rows, day, range) {
  const byDay = new Map(rows.map((r) => [r.day, r]));
  return MILESTONES.map((age) => {
    let cohort = 0, returned = 0;
    for (let d = day - range; d < day; d++) {
      const base = byDay.get(d - age)?.enrolled, end = byDay.get(d);
      if (!base || !end || end["d" + age] > base) continue;
      cohort += base;
      returned += end["d" + age];
    }
    return { day: age, cohort, returned, rate: cohort ? returned / cohort : null };
  });
}

async function latestEvents(db, before, limit, source) {
  const filtered = source !== "all";
  const sql = "SELECT at,type,detail,CASE WHEN build IS NOT NULL THEN app END AS app,platform,build,source FROM events WHERE " +
    (filtered ? SOURCE + "=? AND " : "") + "at<? ORDER BY at DESC LIMIT ?";
  const r = await db.prepare(sql).bind(...(filtered ? [source] : []), before, limit).all();
  return r.results.map(({ build, source: origin, ...event }) => build == null && origin == null ? event : { ...event, build, source: origin ?? "unknown" });
}

const ctxKeys = (r) => ({
  ctx_version: JSON.stringify([r.app, String(r.platform)]),
  ctx_channel: JSON.stringify(r.channel),
  ctx_update: JSON.stringify([r.upd ?? "embedded", r.channel ?? "", r.runtime ?? ""]),
  ctx_config: JSON.stringify(r.config_v),
  ctx_level: JSON.stringify(r.level),
  ctx_cash: JSON.stringify(r.cash),
  ctx_build: JSON.stringify([r.app, r.platform, r.build, r.source]),
  ctx_background: r.background_level == null ? undefined : String(r.background_level),
  ctx_tutorial: r.tutorial_step == null ? undefined : JSON.stringify([r.tutorial_first_step, r.tutorial_step, r.tutorial_skip]),
});
const newContext = () => Object.fromEntries(Object.keys(ctxKeys({})).map((k) => [k, new Map()]));
function collectContext(ctx, r) {
  for (const [k, key] of Object.entries(ctxKeys(r))) if (key !== undefined) bump(ctx[k], key, r.n);
}
const eventKey = (r) => JSON.stringify([r.app, r.platform, r.build, r.source, r.type]);
const CTX_SQL = "SELECT app,platform,channel,runtime,upd,config_v,level,cash,build," + SOURCE + " AS source,tutorial_first_step,tutorial_step,tutorial_skip,background_level,COUNT(*) AS n FROM daily_activity WHERE day IN (%) AND app IS NOT NULL GROUP BY app,platform,channel,runtime,upd,config_v,level,cash,build,10,tutorial_first_step,tutorial_step,tutorial_skip,background_level";
const qs = (n) => Array.from({ length: n }, () => "?").join(",");
const closedBefore = (now) => Math.floor((now - ROLLUP_GRACE) / DAY);

async function chunked(db, sql, rows, width) {
  const out = [];
  for (let i = 0; i < rows.length; i += 20) {
    const part = rows.slice(i, i + 20);
    out.push(db.prepare(sql + part.map(() => "(" + qs(width) + ")").join(",")).bind(...part.flat()));
  }
  return out;
}

/** Tek kapanmış günü özetler. Idempotent: eski özet satırları silinip yeniden yazılır. */
export async function summarizeDay(env, d) {
  const db = env.DB;
  const [act, ctx, dimRows, hours, events] = await Promise.all([
    db.prepare(activitySql("?", false)).bind(d).all(),
    db.prepare(CTX_SQL.replace("%", "?")).bind(d).all(),
    db.prepare(dimsSql("?")).bind(d).all(),
    db.prepare(hourlySql("?")).bind(d).all(),
    db.prepare(eventSql("?")).bind(d).all(),
  ]);
  // Kaynak, mevcut (day,kind,key) birincil anahtarının parçası. Eski türler
  // soneksizdir ve yalnız "unknown" olarak okunur. Özetlerde oyuncu kimliği yoktur.
  const dimOut = [];
  const emit = (source, kind, key, value) => dimOut.push([d, kind + ":" + source, key, value]);
  const context = new Map();
  for (const r of ctx.results) {
    if (!context.has(r.source)) context.set(r.source, newContext());
    collectContext(context.get(r.source), r);
  }
  for (const [source, groups] of context) {
    for (const [kind, m] of Object.entries(groups)) for (const [key, v] of m) emit(source, kind, key, v);
  }
  for (const r of dimRows.results) emit(r.source, r.kind, r.key, r.value);
  for (const r of events.results) emit(r.source, "event", eventKey(r), r.n);
  const hourMap = new Map();
  for (const r of hours.results) {
    if (!hourMap.has(r.hour)) hourMap.set(r.hour, {});
    hourMap.get(r.hour)[r.segment] = r.players;
  }
  const hourOut = [...hourMap].map(([h, parts]) => [d, h, Object.values(parts).reduce((a, b) => a + b, 0), JSON.stringify(parts)]);
  const total = (key) => sum(act.results, key);
  await db.batch([
    db.prepare("DELETE FROM rollup_dim WHERE day=?").bind(d),
    db.prepare("DELETE FROM rollup_hour WHERE day=?").bind(d),
    db.prepare("INSERT OR REPLACE INTO rollup_day(day,players,segments," + METRICS.join(",") + ") VALUES (" + qs(3 + METRICS.length) + ")").bind(d, total("installations"), JSON.stringify(act.results), ...METRICS.map(total)),
    db.prepare("INSERT OR REPLACE INTO cohort_totals(day,enrolled,d1,d3,d7,d30) VALUES (?,?,?,?,?,?)").bind(d, total("enrolled"), ...MILESTONES.map((n) => total("d" + n))),
    ...(await chunked(db, "INSERT OR REPLACE INTO rollup_dim(day,kind,key,value) VALUES ", dimOut, 4)),
    ...(await chunked(db, "INSERT OR REPLACE INTO rollup_hour(day,hour,players,segments) VALUES ", hourOut, 4)),
  ]);
}
/** Cron: özeti olmayan kapanmış günleri (en yeni önce, en fazla `limit`, `minDay`'e kadar) özetler. */
export async function rollupClosedDays(env, now, minDay, limit = ROLLUP_PER_RUN) {
  const hi = closedBefore(now) - 1;
  if (hi < minDay) return [];
  const have = new Set((await env.DB.prepare("SELECT day FROM rollup_day WHERE day BETWEEN ? AND ?").bind(minDay, hi).all()).results.map((r) => r.day));
  const done = [];
  for (let d = hi; d >= minDay && done.length < limit; d--) {
    if (have.has(d)) continue;
    await summarizeDay(env, d);
    done.push(d);
  }
  return done;
}

// Isolate içi (bellek) önbellek. Cache API workers.dev alan adında çalışmaz (işlem yapmaz) ve veri merkezi başınadır; D1 okumasını
// asıl koruyan katman budur. Anahtar D1 bağlaması (testlerde her `makeLive` ayrı), süre `now` ile (testte sahte saat) ölçülür.
const memory = new WeakMap();
const slowMem = new WeakMap();
const rawDb = (env) => env.DB?.[Symbol.for("live.rawDb")] ?? env.DB;
const bucket = (store, env) => {
  const owner = rawDb(env);
  return owner && typeof owner === "object" ? (store.get(owner) ?? store.set(owner, new Map()).get(owner)) : null;
};
export const SLOW_TTL_S = 300;
/** Yavaş değişen ama pahalı okumalar (bugünün dims taraması ≈ oyuncu başına ~40 satır; kapanmış gün özetleri): payload önbelleğinden daha uzun tutulur. */
async function slow(env, now, slowMs, key, fn) {
  const m = slowMs > 0 ? bucket(slowMem, env) : null;
  const hit = m?.get(key);
  if (hit && hit.exp > now && hit.at <= now) return hit.value;
  const value = await fn();
  if (m) {
    m.set(key, { value, at: now, exp: now + slowMs });
    if (m.size > 16) m.delete(m.keys().next().value);
  }
  return value;
}

/** `slowMs` > 0 yalnız önbellek açıkken (STATS_TTL_S ≠ 0) verilir: üst/ekonomi listeleri (dims) en çok o kadar eski olabilir; sayaçlar her hesapta canlıdır. */
export async function computeStats(env, now, range, slowMs = 0, source = "all") {
  const db = env.DB;
  const day = Math.floor(now / DAY);
  const from = day - (range - 1);
  const hfrom = Math.max(from, day - 6);
  const hi = Math.min(closedBefore(now) - 1, day - 1);

  // Özetli (kapanmış) günler.
  const rolled = new Map();
  let rDims = [], rHours = [];
  if (from <= hi) {
    const r = await slow(env, now, slowMs, "roll:" + from + ":" + hi + ":" + hfrom, async () => {
      const rd = await db.prepare("SELECT * FROM rollup_day WHERE day BETWEEN ? AND ?").bind(from, hi).all();
      if (!rd.results.length) return { days: rd.results, dm: [], hr: [] };
      const [dm, hr] = await Promise.all([
        db.prepare("SELECT kind,key,SUM(value) AS value FROM rollup_dim WHERE day BETWEEN ? AND ? GROUP BY kind,key").bind(from, hi).all(),
        hfrom <= hi ? db.prepare("SELECT day,hour,players,segments FROM rollup_hour WHERE day BETWEEN ? AND ?").bind(hfrom, hi).all() : { results: [] },
      ]);
      return { days: rd.results, dm: dm.results, hr: hr.results };
    });
    for (const x of r.days) rolled.set(x.day, x);
    rDims = r.dm;
    rHours = r.hr;
  }
  // Canlı günler: bugün + özeti olmayan geçmiş günler.
  const liveDays = [day];
  for (let d = from; d < day; d++) if (!rolled.has(d)) liveDays.push(d);
  const L = qs(liveDays.length);
  const liveHours = liveDays.filter((d) => d >= hfrom);
  const segmented = source !== "all";
  const [act, ctxRows, dimRows, hourRows, admobRows, events, recentEvents, cohortRows] = await Promise.all([
    db.prepare(activitySql(L, true)).bind(...WINDOWS.flatMap((m) => [now - m * 60_000, now]), ...liveDays).all(),
    db.prepare(CTX_SQL.replace("%", L)).bind(...liveDays).all(),
    slow(env, now, slowMs, "dims:" + segmented + ":" + liveDays.join(","), () => db.prepare(dimsSql(L, segmented)).bind(...liveDays).all()),
    db.prepare(hourlySql(qs(liveHours.length), segmented)).bind(...liveHours).all(),
    source === "all" ? db.prepare("SELECT day,earnings_micros,impressions,requests,matched,currency FROM admob_daily ORDER BY day DESC LIMIT 30").all() : { results: [] },
    slow(env, now, slowMs, "builds:" + liveDays.join(","), () => db.prepare(eventSql(L)).bind(...liveDays).all()),
    latestEvents(db, now + 1, 8, source),
    source === "all" ? slow(env, now, slowMs, "cohorts:" + day, () => db.prepare("SELECT * FROM cohort_totals WHERE day BETWEEN ? AND ?").bind(day - 60, day - 1).all()) : { results: [] },
  ]);
  const parts = [...act.results];
  for (const r of rolled.values()) {
    if (r.segments) parts.push(...JSON.parse(r.segments));
    else if (r.players) parts.push({ ...r, segment: "unknown", installations: r.players });
  }
  const selected = parts.filter((r) => source === "all" || r.segment === source);
  const byDay = new Map();
  for (const r of selected) {
    if (!byDay.has(r.day)) byDay.set(r.day, []);
    byDay.get(r.day).push(r);
  }
  const daily = (d, rows) => ({
    day: d, installations: sum(rows, "installations"), recent: sum(rows, "w5"),
    ...Object.fromEntries(METRICS.map((k) => [k, sum(rows, k)])),
  });
  const days = [...byDay].map(([d, rows]) => daily(d, rows)).sort((a, b) => b.day - a.day);
  const todayRow = days.find((r) => r.day === day) ?? daily(day, []);
  const activity = Object.fromEntries(WINDOWS.map((m) => [m, now % DAY < m * 60_000 ? null : sum(byDay.get(day) ?? [], "w" + m)]));
  const total = (k) => sum(selected, k);
  const personDays = total("installations");
  const hours = new Map();
  for (const r of hourRows.results) if (source === "all" || source === r.segment) bump(hours, r.day * 24 + r.hour, r.players);
  for (const r of rHours) {
    const n = source === "all" ? r.players : (r.segments ? JSON.parse(r.segments) : { unknown: r.players })[source];
    if (n) bump(hours, r.day * 24 + r.hour, n);
  }
  const hourly = [...hours].sort(([a], [b]) => a - b).map(([key, players]) => ({ day: Math.floor(key / 24), hour: key % 24, players }));

  const ctx = newContext();
  for (const r of ctxRows.results) if (include(source, r)) collectContext(ctx, r);
  const dims = { produce: new Map(), sell: new Map(), machine: new Map(), earn: new Map(), spend: new Map(), err: new Map(), event: new Map() };
  for (const r of events.results) if (include(source, r)) bump(dims.event, eventKey(r), r.n);
  for (const r of [...dimRows.results, ...rDims]) {
    const [kind, origin = "unknown"] = r.kind.split(":");
    if (source !== "all" && (r.source ?? origin) !== source) continue;
    if (Object.hasOwn(ctx, kind)) bump(ctx[kind], r.key, r.value);
    else if (Object.hasOwn(dims, kind)) bump(dims[kind], r.key, r.value);
  }
  const builds = sorted(ctx.ctx_build).map(([key, players]) => {
    const [app, platform, build, source] = JSON.parse(key);
    return { app, platform, build, source, players };
  });
  const buildMap = new Map();
  for (const [key, count] of dims.event) {
    const [app, platform, build, source, type] = JSON.parse(key);
    const id = JSON.stringify([app, platform, build, source]);
    if (!buildMap.has(id)) buildMap.set(id, { app, platform, build, source, events: 0, ...Object.fromEntries(CAPTURED.map((k) => [k, 0])) });
    const row = buildMap.get(id);
    row.events += count;
    if (CAPTURED.includes(type)) row[type] += count;
  }
  const buildEvents = [...buildMap].sort(([a, x], [b, y]) => y.events - x.events || a.localeCompare(b)).slice(0, TOP_N).map(([, v]) => v);
  const tutorial = ctx.ctx_tutorial.size ? Array.from({ length: 13 }, (_, i) => ({ step: i + 1, reached: 0, skipped: 0 })) : [];
  for (const [key, count] of ctx.ctx_tutorial) {
    const [first, last, skip] = JSON.parse(key);
    for (const r of tutorial) {
      if ((first ?? last) <= r.step && r.step <= last) r.reached += count;
      if (skip === r.step) r.skipped += count;
    }
  }
  const behavior = {
    backgroundLevels: sorted(ctx.ctx_background).map(([level, players]) => ({ level: Number(level), players })),
    tutorial, retention: cohorts(cohortRows.results, day, range),
    firstProductionSamples: total("productionSamples"), firstSaleSamples: total("saleSamples"),
    firstProductionSeconds: total("productionSamples") ? total("productionSeconds") / total("productionSamples") : null,
    firstSaleSeconds: total("saleSamples") ? total("saleSeconds") / total("saleSamples") : null,
  };
  const dec = (m) => new Map([...m].map(([k, v]) => [JSON.parse(k), v]));
  // NUL karakteri SQLite metninde saklanamaz: özetlerde anahtarlar JSON'dur; canlı yolla aynı \u0000 birleşimine çevrilir.
  const joined = (m) => new Map([...m].map(([k, v]) => [JSON.parse(k).join("\u0000"), v]));
  const versions = joined(ctx.ctx_version), updates = joined(ctx.ctx_update);
  const channels = dec(ctx.ctx_channel), configs = dec(ctx.ctx_config), progress = dec(ctx.ctx_level), cash = dec(ctx.ctx_cash);
  const earnAd = [...dims.earn].filter(([k]) => k.startsWith("ad")).reduce((a, [, v]) => a + v, 0);

  const admobDays = admobRows.results;
  return {
    now,
    range, source, activity, recentEvents, builds, buildEvents, behavior,
    definitions: DEFINITIONS,
    online: todayRow.recent ?? 0,
    today: todayRow,
    totals: { personDays, dailyAverage: days.length ? Math.round((personDays / days.length) * 10) / 10 : 0, daysWithData: days.length },
    days,
    hourly,
    top: { produce: keyList(dims.produce), sell: keyList(dims.sell), machine: keyList(dims.machine) },
    econ: { earn: keyList(dims.earn), spend: keyList(dims.spend) },
    ads: { load: total("ad_load"), load_fail: total("ad_load_fail"), show: total("ad_show"), complete: total("ad_offer_complete"), reward: total("ad_reward"), fail: total("ad_offer_fail"), offer_view: total("ad_offer_view"), offer_start: total("ad_offer_start"), reward_virtual_kurus: earnAd },
    purchases: { start: total("purchase_start"), complete: total("purchase_complete"), fail: total("purchase_fail"),
      cancel: total("classified") ? total("cancelled") : null, technical: total("classified") ? total("technical") : null,
      unknown: Math.max(0, total("purchase_fail") - total("cancelled") - total("technical")), store_visit: total("store_visit") },
    versions: sorted(versions).map(([k, players]) => { const [app, platform] = k.split("\u0000"); return { app, platform, players }; }),
    channels: keyList(channels),
    updates: sorted(updates).map(([k, players]) => { const [update, channel, runtime] = k.split("\u0000"); return { update, channel, runtime, players }; }),
    configs: sorted(configs, 50).map(([version, players]) => ({ version, players })),
    progress: [...progress].sort((a, b) => a[0] - b[0]).map(([level, players]) => ({ level, players })),
    cash: [...cash].sort((a, b) => a[0] - b[0]).map(([bucket, players]) => ({ bucket, players })),
    errors: sorted(dims.err).map(([code, count]) => ({ code, count })),
    admob: admobDays.length ? { connected: true, days: admobDays } : { connected: false },
  };
}

export async function statsEndpoint(req, env, now) {
  const url = new URL(req.url);
  const r = Number(url.searchParams.get("range") ?? 7);
  const range = RANGES.includes(r) ? r : 7;
  const ttl = env.STATS_TTL_S !== undefined ? Number(env.STATS_TTL_S) : DEFAULT_TTL[range];
  const cache = ttl > 0 ? getCache(env) : null;
  const mem = ttl > 0 ? bucket(memory, env) : null;
  const slowMs = ttl > 0 ? (env.STATS_SLOW_TTL_S !== undefined ? Number(env.STATS_SLOW_TTL_S) : env.STATS_TTL_S !== undefined ? ttl : SLOW_TTL_S) * 1000 : 0;
  const source = sourceParam(url);
  const scope = range + "&source=" + source;
  const day = Math.floor(now / DAY);
  const m = mem?.get(scope);
  if (m && m.exp > now && m.at <= now && Math.floor(m.at / DAY) === day) return json(m.payload);
  const key = "https://liveops.cache.internal/stats?range=" + scope + "&day=" + day;
  if (cache) {
    const hit = await cache.match(key);
    if (hit) {
      const payload = await hit.json();
      mem?.set(scope, { payload, at: payload.now, exp: payload.now + ttl * 1000 });
      return json(payload);
    }
  }
  const payload = await computeStats(env, now, range, slowMs, source);
  mem?.set(scope, { payload, at: now, exp: now + ttl * 1000 });
  if (cache) await cache.put(key, new Response(JSON.stringify(payload), { headers: { "cache-control": "max-age=" + ttl } }));
  return json(payload);
}

export async function eventsEndpoint(req, env, now) {
  const url = new URL(req.url);
  const l = Number(url.searchParams.get("limit") ?? 50);
  const limit = Number.isSafeInteger(l) && l >= 1 ? Math.min(l, 200) : 50;
  const b = Number(url.searchParams.get("before") ?? now + 1);
  const before = Number.isFinite(b) ? b : now + 1;
  const source = sourceParam(url);
  return json({ source, events: await latestEvents(env.DB, before, limit, source) });
}

export async function health(env) {
  let db = false, active = null, lastCron = null, lastRun = null;
  try {
    const [a, c, r] = await Promise.all([
      env.DB.prepare("SELECT version FROM config_active WHERE slot=1").first(),
      env.DB.prepare("SELECT value FROM kv WHERE key='lastCron'").first(),
      env.DB.prepare("SELECT at,version,result FROM publish_runs ORDER BY at DESC,id DESC LIMIT 1").first(),
    ]);
    db = true;
    active = a?.version ?? null;
    lastCron = c ? JSON.parse(c.value).at : null;
    lastRun = r ?? null;
  } catch {
    db = false;
  }
  return json({ ok: db, service: "fabrikator-live-analytics", schema: SCHEMA_LEVEL, db, activeConfig: active, lastCron, lastPublishRun: lastRun }, db ? 200 : 503);
}

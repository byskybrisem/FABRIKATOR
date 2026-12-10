// /api/stats, /api/events, /api/health. Yalnız gerçek ölçülen alanlar: retention ve benzersiz haftalık/aylık oyuncu YOKTUR.
import { DAY, json } from "./http.mjs";
import { METRICS } from "./ingest.mjs";
import { SCHEMA_LEVEL, getCache } from "./liveops.mjs";

export const ONLINE_WINDOW = 5 * 60_000;
export const DEFINITIONS = {
  online: "Şu an aktif = son 5 dakikada ön planda sinyal gönderen, analitiğe onay vermiş kurulum.",
  today: "Bugün (UTC günü) en az bir sinyal gönderen, onay vermiş kurulum sayısı ve günlük kümülatif sayaç toplamları.",
  totals: "Haftalık/aylık = günlük aktif kurulumların toplamı (kişi-gün) ve günlük ortalama — günler arası kimlik eşleştirmesi olmadığından benzersiz haftalık/aylık oyuncu ve retention ölçülmez.",
  distributions: "versions, channels, updates, configs, progress, cash listelerindeki 'players' seçilen aralıktaki kişi-gün sayısıdır (aynı oyuncu farklı günlerde tekrar sayılır).",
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
const CTX_KINDS = ["ctx_version", "ctx_channel", "ctx_update", "ctx_config", "ctx_level", "ctx_cash"];
const ctxKeys = (r) => [
  JSON.stringify([r.app, String(r.platform)]),
  JSON.stringify(r.channel),
  JSON.stringify([r.upd ?? "embedded", r.channel ?? "", r.runtime ?? ""]),
  JSON.stringify(r.config_v),
  JSON.stringify(r.level),
  JSON.stringify(r.cash),
];
const CTX_SQL = "SELECT app,platform,channel,runtime,upd,config_v,level,cash,COUNT(*) AS n FROM daily_activity WHERE day IN (%) AND app IS NOT NULL GROUP BY app,platform,channel,runtime,upd,config_v,level,cash";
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
  const [act, ctx, dimRows, hours] = await Promise.all([
    db.prepare("SELECT COUNT(*) AS players," + sums + " FROM daily_activity WHERE day=?").bind(d).first(),
    db.prepare(CTX_SQL.replace("%", "?")).bind(d).all(),
    db.prepare("SELECT kind,key,SUM(value) AS value FROM daily_dims WHERE day=? GROUP BY kind,key").bind(d).all(),
    db.prepare("SELECT hour,COUNT(*) AS players FROM hourly_presence WHERE day=? GROUP BY hour").bind(d).all(),
  ]);
  const dimOut = [];
  CTX_KINDS.forEach((kind, i) => {
    const m = new Map();
    for (const r of ctx.results) bump(m, ctxKeys(r)[i], r.n);
    for (const [key, v] of m) dimOut.push([d, kind, key, v]);
  });
  for (const r of dimRows.results) dimOut.push([d, r.kind, r.key, r.value]);
  await db.batch([
    db.prepare("DELETE FROM rollup_dim WHERE day=?").bind(d),
    db.prepare("DELETE FROM rollup_hour WHERE day=?").bind(d),
    db.prepare("INSERT OR REPLACE INTO rollup_day(day,players," + METRICS.join(",") + ") VALUES (" + qs(2 + METRICS.length) + ")").bind(d, act.players, ...METRICS.map((k) => act[k])),
    ...(await chunked(db, "INSERT OR REPLACE INTO rollup_dim(day,kind,key,value) VALUES ", dimOut, 4)),
    ...(await chunked(db, "INSERT OR REPLACE INTO rollup_hour(day,hour,players) VALUES ", hours.results.map((r) => [d, r.hour, r.players]), 3)),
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
    if (m.size > 8) m.delete(m.keys().next().value);
  }
  return value;
}

/** `slowMs` > 0 yalnız önbellek açıkken (STATS_TTL_S ≠ 0) verilir: üst/ekonomi listeleri (dims) en çok o kadar eski olabilir; sayaçlar her hesapta canlıdır. */
export async function computeStats(env, now, range, slowMs = 0) {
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
        hfrom <= hi ? db.prepare("SELECT day,hour,players FROM rollup_hour WHERE day BETWEEN ? AND ?").bind(hfrom, hi).all() : { results: [] },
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
  const [act, ctxRows, dimRows, hourRows, admobRows] = await Promise.all([
    db.prepare("SELECT day,COUNT(*) AS installations," + sums + ",SUM(CASE WHEN last_seen>=? THEN 1 ELSE 0 END) AS recent FROM daily_activity WHERE day IN (" + L + ") GROUP BY day").bind(now - ONLINE_WINDOW, ...liveDays).all(),
    db.prepare(CTX_SQL.replace("%", L)).bind(...liveDays).all(),
    slow(env, now, slowMs, "dims:" + liveDays.join(","), () => db.prepare("SELECT kind,key,SUM(value) AS value FROM daily_dims WHERE day IN (" + L + ") GROUP BY kind,key").bind(...liveDays).all()),
    db.prepare("SELECT day,hour,COUNT(*) AS players FROM hourly_presence WHERE day IN (" + qs(liveHours.length) + ") GROUP BY day,hour").bind(...liveHours).all(),
    db.prepare("SELECT day,earnings_micros,impressions,requests,matched,currency FROM admob_daily ORDER BY day DESC LIMIT 30").all(),
  ]);
  const rolledDays = [...rolled.values()].filter((r) => r.players > 0).map((r) => ({ day: r.day, installations: r.players, ...Object.fromEntries(METRICS.map((k) => [k, r[k]])), recent: 0 }));
  const days = [...act.results, ...rolledDays].sort((a, b) => b.day - a.day);
  const hourly = [...hourRows.results, ...rHours].sort((a, b) => a.day - b.day || a.hour - b.hour);
  const todayRow = days.find((r) => r.day === day) ?? { day, installations: 0, recent: 0, ...Object.fromEntries(METRICS.map((k) => [k, 0])) };
  const total = (k) => days.reduce((a, r) => a + (r[k] ?? 0), 0);
  const personDays = total("installations");

  const ctx = Object.fromEntries(CTX_KINDS.map((k) => [k, new Map()]));
  for (const r of ctxRows.results) { const ks = ctxKeys(r); CTX_KINDS.forEach((k, i) => bump(ctx[k], ks[i], r.n)); }
  const dims = { produce: new Map(), sell: new Map(), machine: new Map(), earn: new Map(), spend: new Map(), err: new Map() };
  for (const r of [...dimRows.results, ...rDims]) {
    if (r.kind.startsWith("ctx_")) bump(ctx[r.kind], r.key, r.value);
    else if (dims[r.kind]) bump(dims[r.kind], r.key, r.value);
  }
  const dec = (m) => new Map([...m].map(([k, v]) => [JSON.parse(k), v]));
  // NUL karakteri SQLite metninde saklanamaz: özetlerde anahtarlar JSON'dur; canlı yolla aynı \u0000 birleşimine çevrilir.
  const joined = (m) => new Map([...m].map(([k, v]) => [JSON.parse(k).join("\u0000"), v]));
  const versions = joined(ctx.ctx_version), updates = joined(ctx.ctx_update);
  const channels = dec(ctx.ctx_channel), configs = dec(ctx.ctx_config), progress = dec(ctx.ctx_level), cash = dec(ctx.ctx_cash);
  const earnAd = [...dims.earn].filter(([k]) => k.startsWith("ad")).reduce((a, [, v]) => a + v, 0);

  const admobDays = admobRows.results;
  return {
    now,
    range,
    definitions: DEFINITIONS,
    online: todayRow.recent ?? 0,
    today: todayRow,
    totals: { personDays, dailyAverage: days.length ? Math.round((personDays / days.length) * 10) / 10 : 0, daysWithData: days.length },
    days,
    hourly,
    top: { produce: keyList(dims.produce), sell: keyList(dims.sell), machine: keyList(dims.machine) },
    econ: { earn: keyList(dims.earn), spend: keyList(dims.spend) },
    ads: { load: total("ad_load"), load_fail: total("ad_load_fail"), show: total("ad_show"), complete: total("ad_offer_complete"), reward: total("ad_reward"), fail: total("ad_offer_fail"), offer_view: total("ad_offer_view"), offer_start: total("ad_offer_start"), reward_virtual_kurus: earnAd },
    purchases: { start: total("purchase_start"), complete: total("purchase_complete"), fail: total("purchase_fail"), store_visit: total("store_visit") },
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
  const m = mem?.get(range);
  if (m && m.exp > now && m.at <= now) return json(m.payload);
  const key = "https://liveops.cache.internal/stats?range=" + range;
  if (cache) {
    const hit = await cache.match(key);
    if (hit) {
      const payload = await hit.json();
      mem?.set(range, { payload, at: now, exp: now + ttl * 1000 });
      return json(payload);
    }
  }
  const payload = await computeStats(env, now, range, slowMs);
  mem?.set(range, { payload, at: now, exp: now + ttl * 1000 });
  if (cache) await cache.put(key, new Response(JSON.stringify(payload), { headers: { "cache-control": "max-age=" + ttl } }));
  return json(payload);
}

export async function eventsEndpoint(req, env, now) {
  const url = new URL(req.url);
  const l = Number(url.searchParams.get("limit") ?? 50);
  const limit = Number.isSafeInteger(l) && l >= 1 ? Math.min(l, 200) : 50;
  const b = Number(url.searchParams.get("before") ?? now + 1);
  const before = Number.isFinite(b) ? b : now + 1;
  const r = await env.DB.prepare("SELECT at,type,detail,app,platform FROM events WHERE at<? ORDER BY at DESC LIMIT ?").bind(before, limit).all();
  return json({ events: r.results });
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

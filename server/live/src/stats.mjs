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

export async function computeStats(env, now, range) {
  const db = env.DB;
  const day = Math.floor(now / DAY);
  const from = day - (range - 1);
  const [act, ctxRows, dimRows, hourRows, admobRows] = await Promise.all([
    db.prepare("SELECT day,COUNT(*) AS installations," + sums + ",SUM(CASE WHEN last_seen>=? THEN 1 ELSE 0 END) AS recent FROM daily_activity WHERE day BETWEEN ? AND ? GROUP BY day ORDER BY day DESC").bind(now - ONLINE_WINDOW, from, day).all(),
    db.prepare("SELECT app,platform,channel,runtime,upd,config_v,level,cash,COUNT(*) AS n FROM daily_activity WHERE day BETWEEN ? AND ? AND app IS NOT NULL GROUP BY app,platform,channel,runtime,upd,config_v,level,cash").bind(from, day).all(),
    db.prepare("SELECT kind,key,SUM(value) AS value FROM daily_dims WHERE day BETWEEN ? AND ? GROUP BY kind,key").bind(from, day).all(),
    db.prepare("SELECT day,hour,COUNT(*) AS players FROM hourly_presence WHERE day BETWEEN ? AND ? GROUP BY day,hour ORDER BY day,hour").bind(Math.max(from, day - 6), day).all(),
    db.prepare("SELECT day,earnings_micros,impressions,requests,matched FROM admob_daily ORDER BY day DESC LIMIT 30").all(),
  ]);
  const days = act.results;
  const todayRow = days.find((r) => r.day === day) ?? { day, installations: 0, recent: 0, ...Object.fromEntries(METRICS.map((k) => [k, 0])) };
  const total = (k) => days.reduce((a, r) => a + (r[k] ?? 0), 0);
  const personDays = total("installations");

  const versions = new Map(), channels = new Map(), updates = new Map(), configs = new Map(), progress = new Map(), cash = new Map();
  for (const r of ctxRows.results) {
    bump(versions, r.app + "\u0000" + r.platform, r.n);
    bump(channels, r.channel, r.n);
    bump(updates, [r.upd ?? "embedded", r.channel, r.runtime].join("\u0000"), r.n);
    bump(configs, r.config_v, r.n);
    bump(progress, r.level, r.n);
    bump(cash, r.cash, r.n);
  }
  const dims = { produce: new Map(), sell: new Map(), machine: new Map(), earn: new Map(), spend: new Map(), err: new Map() };
  for (const r of dimRows.results) dims[r.kind]?.set(r.key, r.value);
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
    hourly: hourRows.results,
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
  const key = "https://liveops.cache.internal/stats?range=" + range;
  if (cache) {
    const hit = await cache.match(key);
    if (hit) return json(await hit.json());
  }
  const payload = await computeStats(env, now, range);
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

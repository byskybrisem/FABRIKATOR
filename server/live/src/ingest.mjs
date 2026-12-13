// Oyun istemcisi uç noktaları: register, heartbeat (v1 + v2), forget. IP/cihaz/reklam kimliği saklanmaz.
import { HttpError, DAY, int, isObj, json, readJSON } from "./http.mjs";
import { clientIp, issueToken, tokenId } from "./auth.mjs";

export const METRICS_V1 = ["production_started", "sale_completed", "session_start", "first_production", "first_sale", "tutorial_complete", "store_visit", "purchase_start", "purchase_complete", "purchase_fail", "ad_offer_view", "ad_offer_start", "ad_offer_complete", "ad_offer_fail", "played_seconds"];
export const METRICS_V2_EXTRA = ["ad_load", "ad_load_fail", "ad_show", "ad_reward", "error_count", "config_applied", "config_rejected", "ota_downloaded", "ota_error"];
export const METRICS = [...METRICS_V1, ...METRICS_V2_EXTRA];
export const CTX_COLUMNS = ["app", "build", "platform", "channel", "runtime", "upd", "embedded", "config_v", "level", "cash"];
export const DIM_KINDS = ["produce", "sell", "machine", "earn", "spend", "err"];
export const EVENT_TYPES = ["session_start", "purchase_complete", "purchase_fail", "ad_reward", "ad_fail", "error", "config_applied", "config_rejected", "ota_downloaded", "ota_error", "milestone",
  "purchase_start", "purchase_cancel", "purchase_technical", "first_production", "first_sale", "production_started", "sale_completed", "tutorial_complete"];
export const LIMITS_INGEST = { body: 8192, dimKeys: 40, events: 20, seq: 1000, count: 1_000_000, money: 10_000_000_000_000, played: 86_400 };
export const MIN_INTERVAL = 60_000;

const DIM_KEY = /^[a-z0-9][a-z0-9_.-]{0,39}$/;
const bad = (code) => new HttpError(400, code);
const maxOf = (k) => (k === "played_seconds" ? LIMITS_INGEST.played : LIMITS_INGEST.count);

function parseCounts(counts, names) {
  if (!isObj(counts) || Object.keys(counts).length !== names.length) throw bad("invalid_counts");
  for (const k of names) if (!int(counts[k], 0, maxOf(k))) throw bad("invalid_counts");
  return counts;
}

const text = (v, re) => typeof v === "string" && re.test(v);
const appOk = (v) => text(v, /^[0-9A-Za-z.+-]{1,20}$/);
const buildOk = (v) => text(v, /^[0-9A-Za-z._-]{1,20}$/);
const platformOk = (v) => v === "ios" || v === "android";
const sources = ["production", "testflight", "developer", "unknown"];

function parseCtx(ctx) {
  const keys = ["app", "build", "platform", "channel", "runtime", "update", "embedded", "config", "level", "cash"];
  if (!isObj(ctx) || Object.keys(ctx).length !== keys.length || !keys.every((k) => Object.hasOwn(ctx, k))) throw bad("invalid_ctx");
  if (!appOk(ctx.app) || !buildOk(ctx.build) || !platformOk(ctx.platform)) throw bad("invalid_ctx");
  if (!text(ctx.channel, /^[a-z0-9_-]{1,32}$/) || !text(ctx.runtime, /^[0-9A-Za-z._+-]{0,64}$/)) throw bad("invalid_ctx");
  if (ctx.update !== null && !text(ctx.update, /^[0-9a-f]{8}$/)) throw bad("invalid_ctx");
  if (typeof ctx.embedded !== "boolean") throw bad("invalid_ctx");
  if (!int(ctx.config, 0, LIMITS_INGEST.count) || !int(ctx.level, 0, 100) || !int(ctx.cash, 0, 15)) throw bad("invalid_ctx");
  return { app: ctx.app, build: ctx.build, platform: ctx.platform, channel: ctx.channel, runtime: ctx.runtime, upd: ctx.update, embedded: ctx.embedded ? 1 : 0, config_v: ctx.config, level: ctx.level, cash: ctx.cash };
}

function parseDims(dims) {
  if (dims === undefined) return {};
  if (!isObj(dims)) throw bad("invalid_dims");
  const out = {};
  for (const [kind, map] of Object.entries(dims)) {
    if (!DIM_KINDS.includes(kind) || !isObj(map)) throw bad("invalid_dims");
    const keys = Object.keys(map);
    if (keys.length > LIMITS_INGEST.dimKeys) throw bad("invalid_dims");
    const max = kind === "earn" || kind === "spend" ? LIMITS_INGEST.money : LIMITS_INGEST.count;
    for (const k of keys) if (!DIM_KEY.test(k) || !int(map[k], 0, max)) throw bad("invalid_dims");
    if (keys.length) out[kind] = map;
  }
  return out;
}

// Ek alanlar eski v1/v2 gönderimlerinde NULL kalır. Günler arası eşleme yapılmaz.
const OUTCOMES = ["purchase_cancel", "purchase_technical"];
const FIRSTS = ["cohort_age", "first_production_seconds", "first_sale_seconds", "tutorial_first_step", "tutorial_skip"];
const INSIGHTS = ["source", "tutorial_step", "background_level", ...OUTCOMES, ...FIRSTS];
function parseInsights(data, counts, events) {
  if (data === undefined) return {};
  if (!isObj(data) || Object.keys(data).some((k) => !INSIGHTS.includes(k)) || !sources.includes(data.source)) throw bad("invalid_insights");
  if (!int(data.purchase_cancel, 0, counts.purchase_fail) || !int(data.purchase_technical, 0, counts.purchase_fail - data.purchase_cancel)) throw bad("invalid_insights");
  if (data.background_level !== undefined && !int(data.background_level, 1, 100)) throw bad("invalid_insights");
  if (data.cohort_age !== undefined && ![0, 1, 3, 7, 30].includes(data.cohort_age)) throw bad("invalid_insights");
  for (const k of ["first_production_seconds", "first_sale_seconds"]) {
    if (data[k] !== undefined && !int(data[k], 0, 31_536_000)) throw bad("invalid_insights");
  }
  for (const k of ["tutorial_first_step", "tutorial_step", "tutorial_skip"]) {
    if (data[k] !== undefined && !int(data[k], 1, k === "tutorial_skip" ? 12 : 13)) throw bad("invalid_insights");
  }
  if (Math.max(data.tutorial_first_step ?? 0, data.tutorial_skip ?? 0) > (data.tutorial_step ?? 0)) throw bad("invalid_insights");
  // Örneğin TestFlight'ta birikmiş olayları aynı gün mağaza sürümü yükleyebilir.
  if (events.some((e) => (e.source ?? "unknown") !== data.source)) return { ...data, source: "mixed" };
  return data;
}

function parseEvents(events, now) {
  if (events === undefined) return [];
  if (!Array.isArray(events) || events.length > LIMITS_INGEST.events) throw bad("invalid_events");
  return events.map((e) => {
    if (!isObj(e) || !int(e.seq, 1, LIMITS_INGEST.seq) || !Number.isSafeInteger(e.at) || !EVENT_TYPES.includes(e.type)) throw bad("invalid_events");
    if (Object.keys(e).some((k) => !["seq", "at", "type", "detail", "app", "build", "platform", "source"].includes(k))) throw bad("invalid_events");
    if ((e.app !== undefined && !appOk(e.app)) || (e.build !== undefined && !buildOk(e.build)) ||
        (e.platform !== undefined && !platformOk(e.platform)) || (e.source !== undefined && !sources.includes(e.source))) throw bad("invalid_events");
    if (e.detail !== undefined && (typeof e.detail !== "string" || e.detail.length > 80)) throw bad("invalid_events");
    // Yanlış cihaz saati reddedilmez, makul aralığa kırpılır (olay kaybolmasın).
    const at = Math.min(now + 5 * 60_000, Math.max(now - 3 * DAY, e.at));
    return { ...e, at, detail: (e.detail ?? "").replace(/[\u0000-\u001f\u007f]/g, " ") };
  });
}

export function parseHeartbeat(body, now) {
  if (!isObj(body)) throw bad("invalid_body");
  const v = body.v ?? 1;
  if (v === 1) {
    const counts = parseCounts(body.counts, METRICS_V1);
    return { counts: { ...Object.fromEntries(METRICS_V2_EXTRA.map((k) => [k, 0])), ...counts }, ctx: null, dims: {}, events: [] };
  }
  if (v !== 2) throw bad("unsupported_version");
  if (Object.keys(body).some((k) => !["v", "token", "counts", "ctx", "dims", "events", "insights"].includes(k))) throw bad("invalid_body");
  const counts = parseCounts(body.counts, METRICS);
  const events = parseEvents(body.events, now);
  return { counts, ctx: parseCtx(body.ctx), dims: parseDims(body.dims), events, insights: parseInsights(body.insights, counts, events) };
}

const columns = [...METRICS, ...CTX_COLUMNS, ...INSIGHTS];
// İki farklı anlık görüntünün kategori bazında MAX'ları birlikte toplamı aşabilir.
// Bu durumda son tutarlı dağılımı koru, geri kalan işlemleri sınıflandırma.
const peak = (k) => `MAX(COALESCE(daily_activity.${k},0),excluded.${k})`;
const consistent = OUTCOMES.map(peak).join("+") + "<=MAX(daily_activity.purchase_fail,excluded.purchase_fail)";
const UPSERT =
  "INSERT INTO daily_activity(day,id,last_seen," + columns.join(",") + ") VALUES (" +
  Array(3 + columns.length).fill("?").join(",") +
  ") ON CONFLICT(day,id) DO UPDATE SET last_seen=excluded.last_seen," +
  METRICS.map((k) => k + "=MAX(daily_activity." + k + ",excluded." + k + ")").join(",") + "," +
  CTX_COLUMNS.map((k) => k + "=COALESCE(excluded." + k + ",daily_activity." + k + ")").join(",") +
  ",background_level=COALESCE(excluded.background_level,daily_activity.background_level),source=CASE WHEN COALESCE(daily_activity.source,'unknown')=COALESCE(excluded.source,'unknown') " +
  "THEN COALESCE(daily_activity.source,excluded.source) ELSE 'mixed' END," +
  OUTCOMES.map((k) => `${k}=CASE WHEN ${consistent} THEN ${peak(k)} ELSE daily_activity.${k} END`).join(",") + "," +
  `tutorial_step=COALESCE(${peak("tutorial_step")},daily_activity.tutorial_step),` +
  FIRSTS.map((k) => k + "=COALESCE(daily_activity." + k + ",excluded." + k + ")").join(",") +
  " WHERE daily_activity.last_seen<=?";

// Boyut güncellemesi yalnız bu istekte `last_seen` = now yazıldıysa (60 sn tabanı geçildiyse) çalışır.
const GUARD = "(SELECT last_seen FROM daily_activity WHERE day=?1 AND id=?2)=?5";
const DIMS_SQL =
  "INSERT INTO daily_dims(day,id,kind,key,value) SELECT ?1,?2,?3,j.key,j.value FROM json_each(?4) j WHERE " + GUARD +
  " ON CONFLICT(day,id,kind,key) DO UPDATE SET value=excluded.value WHERE excluded.value>daily_dims.value";
const EVENTS_SQL =
  // Kuyrukta bekleyen olay için gönderim anındaki app, build veya kanal kullanılamaz.
  "INSERT OR IGNORE INTO events(day,id,seq,at,type,detail,app,build,source,platform) SELECT ?1,?2," +
  ["seq", "at", "type", "detail", "app", "build", "source"].map((k) => "json_extract(j.value,'$." + k + "')").join(",") +
  ",COALESCE(json_extract(j.value,'$.platform'),?4) FROM json_each(?3) j";
const HOURLY_SQL = "INSERT OR IGNORE INTO hourly_presence(day,hour,id) VALUES (?,?,?)";

/** Bütün yazımlar tek D1 batch (işlem) içindedir. */
export function heartbeatStatements(db, { day, id, now, hb }) {
  const row = { ...hb.counts, ...hb.ctx, ...hb.insights };
  const stmts = [
    db.prepare(UPSERT).bind(day, id, now, ...columns.map((k) => row[k] ?? null), now - MIN_INTERVAL),
    db.prepare(HOURLY_SQL).bind(day, Math.floor((now % DAY) / 3_600_000), id),
  ];
  for (const [kind, map] of Object.entries(hb.dims)) stmts.push(db.prepare(DIMS_SQL).bind(day, id, kind, JSON.stringify(map), now));
  if (hb.events.length) stmts.push(db.prepare(EVENTS_SQL).bind(day, id, JSON.stringify(hb.events), row.platform ?? null));
  return stmts;
}

async function guardClient(req, env) {
  if (!env.TOKEN_KEY || !env.DB || !env.RATE) throw new HttpError(503, "unavailable");
  // Kenar hız sınırlayıcı IP'yi anlık kullanır; analitik depoya yazılmaz.
  if (!(await env.RATE.limit({ key: clientIp(req) })).success) throw new HttpError(429, "rate_limited");
}

export async function register(req, env, now) {
  await guardClient(req, env);
  const day = Math.floor(now / DAY);
  return json({ day, token: await issueToken(env.TOKEN_KEY, day) });
}

export async function heartbeat(req, env, now) {
  await guardClient(req, env);
  const day = Math.floor(now / DAY);
  const body = await readJSON(req, LIMITS_INGEST.body);
  const id = await tokenId(env.TOKEN_KEY, body?.token, day);
  if (!id) throw new HttpError(409, "invalid_or_expired_token");
  const hb = parseHeartbeat(body, now);
  await env.DB.batch(heartbeatStatements(env.DB, { day, id, now, hb }));
  return json({ ok: true, day });
}

const HOURS_SQL = Array.from({ length: 24 }, (_, h) => h).join(",");
const FORGET_TABLES = ["daily_activity", "daily_dims", "hourly_presence", "events"];
export async function forget(req, env, now) {
  await guardClient(req, env);
  const day = Math.floor(now / DAY);
  const body = await readJSON(req, 1024);
  const id = await tokenId(env.TOKEN_KEY, body?.token, day);
  if (!id) throw new HttpError(409, "invalid_or_expired_token");
  // hourly_presence anahtarı (day,hour,id): id önek değildir; saatleri açıkça vermek tüm günü taramak yerine 24 nokta araması yapar.
  const where = (t) => (t === "hourly_presence" ? " WHERE day=? AND hour IN (" + HOURS_SQL + ") AND id=?" : " WHERE day=? AND id=?");
  await env.DB.batch(FORGET_TABLES.map((t) => env.DB.prepare("DELETE FROM " + t + where(t)).bind(day, id)));
  return json({ ok: true });
}

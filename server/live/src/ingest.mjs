// Oyun istemcisi uç noktaları: register, heartbeat (v1 + v2), forget. IP/cihaz/reklam kimliği saklanmaz.
import { HttpError, DAY, int, isObj, json, readJSON } from "./http.mjs";
import { clientIp, issueToken, tokenId } from "./auth.mjs";

export const METRICS_V1 = ["production_started", "sale_completed", "session_start", "first_production", "first_sale", "tutorial_complete", "store_visit", "purchase_start", "purchase_complete", "purchase_fail", "ad_offer_view", "ad_offer_start", "ad_offer_complete", "ad_offer_fail", "played_seconds"];
export const METRICS_V2_EXTRA = ["ad_load", "ad_load_fail", "ad_show", "ad_reward", "error_count", "config_applied", "config_rejected", "ota_downloaded", "ota_error"];
export const METRICS = [...METRICS_V1, ...METRICS_V2_EXTRA];
export const CTX_COLUMNS = ["app", "build", "platform", "channel", "runtime", "upd", "embedded", "config_v", "level", "cash"];
export const DIM_KINDS = ["produce", "sell", "machine", "earn", "spend", "err"];
export const EVENT_TYPES = ["session_start", "purchase_complete", "purchase_fail", "ad_reward", "ad_fail", "error", "config_applied", "config_rejected", "ota_downloaded", "ota_error", "milestone"];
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

function parseCtx(ctx) {
  const keys = ["app", "build", "platform", "channel", "runtime", "update", "embedded", "config", "level", "cash"];
  if (!isObj(ctx) || Object.keys(ctx).length !== keys.length || !keys.every((k) => Object.hasOwn(ctx, k))) throw bad("invalid_ctx");
  const text = (v, re) => typeof v === "string" && re.test(v);
  if (!text(ctx.app, /^[0-9A-Za-z.+-]{1,20}$/) || !text(ctx.build, /^[0-9A-Za-z._-]{1,20}$/)) throw bad("invalid_ctx");
  if (ctx.platform !== "ios" && ctx.platform !== "android") throw bad("invalid_ctx");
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

function parseEvents(events, now) {
  if (events === undefined) return [];
  if (!Array.isArray(events) || events.length > LIMITS_INGEST.events) throw bad("invalid_events");
  return events.map((e) => {
    if (!isObj(e) || !int(e.seq, 1, LIMITS_INGEST.seq) || !Number.isSafeInteger(e.at) || !EVENT_TYPES.includes(e.type)) throw bad("invalid_events");
    if (Object.keys(e).some((k) => !["seq", "at", "type", "detail"].includes(k))) throw bad("invalid_events");
    if (e.detail !== undefined && (typeof e.detail !== "string" || e.detail.length > 80)) throw bad("invalid_events");
    // Yanlış cihaz saati reddedilmez, makul aralığa kırpılır (olay kaybolmasın).
    const at = Math.min(now + 5 * 60_000, Math.max(now - 3 * DAY, e.at));
    return { seq: e.seq, at, type: e.type, detail: (e.detail ?? "").replace(/[\u0000-\u001f\u007f]/g, " ") };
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
  if (Object.keys(body).some((k) => !["v", "token", "counts", "ctx", "dims", "events"].includes(k))) throw bad("invalid_body");
  return { counts: parseCounts(body.counts, METRICS), ctx: parseCtx(body.ctx), dims: parseDims(body.dims), events: parseEvents(body.events, now) };
}

const UPSERT =
  "INSERT INTO daily_activity(day,id,last_seen," + METRICS.join(",") + "," + CTX_COLUMNS.join(",") + ") VALUES (" +
  Array(3 + METRICS.length + CTX_COLUMNS.length).fill("?").join(",") +
  ") ON CONFLICT(day,id) DO UPDATE SET last_seen=excluded.last_seen," +
  METRICS.map((k) => k + "=MAX(daily_activity." + k + ",excluded." + k + ")").join(",") + "," +
  CTX_COLUMNS.map((k) => k + "=COALESCE(excluded." + k + ",daily_activity." + k + ")").join(",") +
  " WHERE daily_activity.last_seen<=?";

// Aşağıdaki iki ifade yalnız bu istekte `last_seen` = now yazıldıysa (60 sn tabanı geçildiyse) çalışır.
const GUARD = "(SELECT last_seen FROM daily_activity WHERE day=?1 AND id=?2)=?5";
const DIMS_SQL =
  "INSERT INTO daily_dims(day,id,kind,key,value) SELECT ?1,?2,?3,j.key,j.value FROM json_each(?4) j WHERE " + GUARD +
  " ON CONFLICT(day,id,kind,key) DO UPDATE SET value=excluded.value WHERE excluded.value>daily_dims.value";
const EVENTS_SQL =
  "INSERT OR IGNORE INTO events(day,id,seq,at,type,detail,app,platform) SELECT ?1,?2,json_extract(j.value,'$.seq'),json_extract(j.value,'$.at'),json_extract(j.value,'$.type'),json_extract(j.value,'$.detail'),?4,?5 FROM json_each(?3) j";
const HOURLY_SQL = "INSERT OR IGNORE INTO hourly_presence(day,hour,id) VALUES (?,?,?)";

/** Bütün yazımlar tek D1 batch (işlem) içindedir. */
export function heartbeatStatements(db, { day, id, now, hb }) {
  const ctx = hb.ctx ?? {};
  const stmts = [
    db.prepare(UPSERT).bind(day, id, now, ...METRICS.map((k) => hb.counts[k]), ...CTX_COLUMNS.map((k) => ctx[k] ?? null), now - MIN_INTERVAL),
    db.prepare(HOURLY_SQL).bind(day, Math.floor((now % DAY) / 3_600_000), id),
  ];
  for (const [kind, map] of Object.entries(hb.dims)) stmts.push(db.prepare(DIMS_SQL).bind(day, id, kind, JSON.stringify(map), now));
  if (hb.events.length) stmts.push(db.prepare(EVENTS_SQL).bind(day, id, JSON.stringify(hb.events), ctx.app ?? null, ctx.platform ?? null));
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

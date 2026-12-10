// AdMob Reporting API: America/Los_Angeles gününe göre son 3 günü günde bir kez admob_daily'ye UPSERT eder (AdMob son günleri revize eder). Gizli değerler yoksa HİÇBİR ŞEY yapmaz.
// DİKKAT: gerçek AdMob hesabıyla doğrulanmadı; yalnızca sahte fetch ile test edildi.
import { DAY, isObj } from "./http.mjs";
import { auditStmt, runStmt } from "./liveops.mjs";

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const REPORT_URL = (publisher) => "https://admob.googleapis.com/v1/accounts/" + encodeURIComponent(publisher) + "/networkReport:generate";
export const admobConfigured = (env) => Boolean(env.ADMOB_CLIENT_ID && env.ADMOB_CLIENT_SECRET && env.ADMOB_REFRESH_TOKEN && env.ADMOB_PUBLISHER_ID);

const REPORT_TZ = "America/Los_Angeles";
const LA_FMT = new Intl.DateTimeFormat("en-CA", { timeZone: REPORT_TZ, year: "numeric", month: "2-digit", day: "2-digit" });
export const REFETCH_DAYS = 3;
const MAX_RETRIES = 2;
const BACKOFF_MS = [400, 1200];
const defaultSleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** `ms` anındaki America/Los_Angeles takvim günü (YYYY-MM-DD); yaz saati Intl ile hesaplanır. */
export function laDate(ms) {
  const o = {};
  for (const p of LA_FMT.formatToParts(new Date(ms))) if (p.type !== "literal") o[p.type] = p.value;
  return o.year + "-" + o.month + "-" + o.day;
}
const shiftDay = (iso, delta) => new Date(Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) + delta * DAY).toISOString().slice(0, 10);
const toDateObj = (iso) => ({ year: Number(iso.slice(0, 4)), month: Number(iso.slice(5, 7)), day: Number(iso.slice(8, 10)) });
/** Çekilecek günler (eskiden yeniye): LA "dün" dahil son 3 gün. */
export function reportDays(now) {
  const end = shiftDay(laDate(now), -1);
  return Array.from({ length: REFETCH_DAYS }, (_, i) => shiftDay(end, i - (REFETCH_DAYS - 1)));
}

/** 429/5xx ve ağ hatasında en çok 2 yeniden deneme (kısa geri çekilme). Son yanıtı döndürür; ağ hatası son denemede fırlar. */
async function withRetry(fn, sleep) {
  for (let attempt = 0; ; attempt++) {
    let res;
    try {
      res = await fn();
    } catch (e) {
      if (attempt >= MAX_RETRIES) throw e;
      await sleep(BACKOFF_MS[attempt]);
      continue;
    }
    if ((res.status === 429 || res.status >= 500) && attempt < MAX_RETRIES) { await sleep(BACKOFF_MS[attempt]); continue; }
    return res;
  }
}

async function accessToken(env, fetcher, sleep) {
  const res = await withRetry(() => fetcher(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: env.ADMOB_CLIENT_ID, client_secret: env.ADMOB_CLIENT_SECRET, refresh_token: env.ADMOB_REFRESH_TOKEN, grant_type: "refresh_token" }),
  }), sleep);
  if (!res.ok) throw new Error("AdMob OAuth " + res.status);
  const body = await res.json();
  if (!body?.access_token) throw new Error("AdMob OAuth: erişim belirteci yok");
  return body.access_token;
}

/** networkReport:generate yanıtını ({header}/{row}/{footer} dizisi) gün gün özete çevirir; `rows` toplam satır, `byDay` "YYYY-MM-DD" → toplamlar. */
export function parseReport(payload) {
  const items = Array.isArray(payload) ? payload : [];
  const rows = items.filter((x) => isObj(x) && isObj(x.row));
  const valid = rows.length > 0 || items.some((x) => isObj(x) && (isObj(x.header) || isObj(x.footer)));
  const blank = () => ({ earnings_micros: 0, impressions: 0, requests: 0, matched: 0 });
  const total = blank();
  const byDay = {};
  for (const { row } of rows) {
    const m = row.metricValues ?? {};
    const v = {
      earnings_micros: Number(m.ESTIMATED_EARNINGS?.microsValue ?? 0),
      impressions: Number(m.IMPRESSIONS?.integerValue ?? 0),
      requests: Number(m.AD_REQUESTS?.integerValue ?? 0),
      matched: Number(m.MATCHED_REQUESTS?.integerValue ?? 0),
    };
    for (const k of Object.keys(total)) total[k] += v[k];
    const raw = String(row.dimensionValues?.DATE?.value ?? "");
    const day = /^\d{8}$/.test(raw) ? raw.slice(0, 4) + "-" + raw.slice(4, 6) + "-" + raw.slice(6, 8) : /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : null;
    if (day) { const d = (byDay[day] ??= blank()); for (const k of Object.keys(v)) d[k] += v[k]; }
  }
  const header = items.find((x) => isObj(x) && isObj(x.header))?.header;
  const code = header?.localizationSettings?.currencyCode;
  const currency = typeof code === "string" && /^[A-Za-z]{3}$/.test(code) ? code.toUpperCase() : null;
  return { valid, rows: rows.length, ...total, byDay, currency };
}

const UPSERT = "INSERT INTO admob_daily(day,earnings_micros,impressions,requests,matched,fetched_at,currency) VALUES (?,?,?,?,?,?,?) ON CONFLICT(day) DO UPDATE SET earnings_micros=excluded.earnings_micros,impressions=excluded.impressions,requests=excluded.requests,matched=excluded.matched,fetched_at=excluded.fetched_at,currency=COALESCE(excluded.currency,admob_daily.currency)";

/** Asla fırlatmaz: "skipped" | "ok" | "error". Hata publish_runs/audit_log'a yazılır. */
export async function syncAdmob(env, now, fetcher = fetch, sleep = defaultSleep) {
  if (!admobConfigured(env)) return "skipped";
  const days = reportDays(now);
  const date = days[days.length - 1];
  try {
    const last = await env.DB.prepare("SELECT value FROM kv WHERE key='lastAdmob'").first();
    if (last?.value === date) return "skipped";
    const token = await accessToken(env, fetcher, sleep);
    const res = await withRetry(() => fetcher(REPORT_URL(env.ADMOB_PUBLISHER_ID), {
      method: "POST",
      headers: { authorization: "Bearer " + token, "content-type": "application/json" },
      body: JSON.stringify({ reportSpec: { dateRange: { startDate: toDateObj(days[0]), endDate: toDateObj(date) }, dimensions: ["DATE"], metrics: ["ESTIMATED_EARNINGS", "IMPRESSIONS", "AD_REQUESTS", "MATCHED_REQUESTS"], timeZone: REPORT_TZ } }),
    }), sleep);
    if (!res.ok) throw new Error("AdMob rapor " + res.status);
    const s = parseReport(await res.json());
    if (!s.valid) throw new Error("AdMob yanıtı beklenen biçimde değil");
    // Boş rapor geçerli 0'dır: satırı olmayan gün 0 yazılır.
    const upserts = days.map((d) => {
      const v = s.byDay[d] ?? { earnings_micros: 0, impressions: 0, requests: 0, matched: 0 };
      return env.DB.prepare(UPSERT).bind(d, v.earnings_micros, v.impressions, v.requests, v.matched, now, s.currency);
    });
    await env.DB.batch([
      ...upserts,
      env.DB.prepare("INSERT INTO kv(key,value,updated_at) VALUES ('lastAdmob',?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at").bind(date, now),
      runStmt(env.DB, now, null, "admob", days[0] + ".." + date + " yazıldı"),
      auditStmt(env.DB, now, "cron", "admob_sync", date, s.impressions + " gösterim"),
    ]);
    return "ok";
  } catch (e) {
    const msg = String(e?.message ?? e).slice(0, 200);
    try {
      await env.DB.batch([runStmt(env.DB, now, null, "admob_error", msg), auditStmt(env.DB, now, "cron", "admob_error", date, msg)]);
    } catch { /* kayıt da yazılamazsa cron yine düşmez */ }
    return "error";
  }
}

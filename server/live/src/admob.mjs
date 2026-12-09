// AdMob Reporting API: dünün özetini günde bir kez admob_daily'ye yazar. Gizli değerler yoksa HİÇBİR ŞEY yapmaz.
// DİKKAT: gerçek AdMob hesabıyla doğrulanmadı; yalnızca sahte fetch ile test edildi.
import { DAY, isObj } from "./http.mjs";
import { isoDate } from "./time.mjs";
import { auditStmt, runStmt } from "./liveops.mjs";

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const REPORT_URL = (publisher) => "https://admob.googleapis.com/v1/accounts/" + encodeURIComponent(publisher) + "/networkReport:generate";
export const admobConfigured = (env) => Boolean(env.ADMOB_CLIENT_ID && env.ADMOB_CLIENT_SECRET && env.ADMOB_REFRESH_TOKEN && env.ADMOB_PUBLISHER_ID);

async function accessToken(env, fetcher) {
  const res = await fetcher(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: env.ADMOB_CLIENT_ID, client_secret: env.ADMOB_CLIENT_SECRET, refresh_token: env.ADMOB_REFRESH_TOKEN, grant_type: "refresh_token" }),
  });
  if (!res.ok) throw new Error("AdMob OAuth " + res.status);
  const body = await res.json();
  if (!body?.access_token) throw new Error("AdMob OAuth: erişim belirteci yok");
  return body.access_token;
}

/** networkReport:generate yanıtını ({header}/{row}/{footer} dizisi) tek günlük özete çevirir. */
export function parseReport(payload) {
  const rows = (Array.isArray(payload) ? payload : []).filter((x) => isObj(x) && isObj(x.row));
  const total = { earnings_micros: 0, impressions: 0, requests: 0, matched: 0 };
  for (const { row } of rows) {
    const m = row.metricValues ?? {};
    total.earnings_micros += Number(m.ESTIMATED_EARNINGS?.microsValue ?? 0);
    total.impressions += Number(m.IMPRESSIONS?.integerValue ?? 0);
    total.requests += Number(m.AD_REQUESTS?.integerValue ?? 0);
    total.matched += Number(m.MATCHED_REQUESTS?.integerValue ?? 0);
  }
  return { rows: rows.length, ...total };
}

export async function syncAdmob(env, now, fetcher = fetch) {
  if (!admobConfigured(env)) return "skipped";
  const date = isoDate(now - DAY);
  const last = await env.DB.prepare("SELECT value FROM kv WHERE key='lastAdmob'").first();
  if (last?.value === date) return "skipped";
  try {
    const token = await accessToken(env, fetcher);
    const d = { year: Number(date.slice(0, 4)), month: Number(date.slice(5, 7)), day: Number(date.slice(8, 10)) };
    const res = await fetcher(REPORT_URL(env.ADMOB_PUBLISHER_ID), {
      method: "POST",
      headers: { authorization: "Bearer " + token, "content-type": "application/json" },
      body: JSON.stringify({ reportSpec: { dateRange: { startDate: d, endDate: d }, dimensions: ["DATE"], metrics: ["ESTIMATED_EARNINGS", "IMPRESSIONS", "AD_REQUESTS", "MATCHED_REQUESTS"] } }),
    });
    if (!res.ok) throw new Error("AdMob rapor " + res.status);
    const s = parseReport(await res.json());
    if (s.rows === 0) throw new Error("AdMob raporunda satır yok");
    await env.DB.batch([
      env.DB.prepare("INSERT INTO admob_daily(day,earnings_micros,impressions,requests,matched,fetched_at) VALUES (?,?,?,?,?,?) ON CONFLICT(day) DO UPDATE SET earnings_micros=excluded.earnings_micros,impressions=excluded.impressions,requests=excluded.requests,matched=excluded.matched,fetched_at=excluded.fetched_at").bind(date, s.earnings_micros, s.impressions, s.requests, s.matched, now),
      env.DB.prepare("INSERT INTO kv(key,value,updated_at) VALUES ('lastAdmob',?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at").bind(date, now),
      runStmt(env.DB, now, null, "admob", date + " yazıldı"),
      auditStmt(env.DB, now, "cron", "admob_sync", date, s.impressions + " gösterim"),
    ]);
    return "ok";
  } catch (e) {
    await env.DB.batch([runStmt(env.DB, now, null, "admob_error", String(e.message).slice(0, 200)), auditStmt(env.DB, now, "cron", "admob_error", date, String(e.message).slice(0, 200))]);
    return "error";
  }
}

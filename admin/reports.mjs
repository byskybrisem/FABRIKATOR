import { analyticsSource } from "./ga4.mjs";
import { crashSource } from "./crashlytics.mjs";
import { adsSource, appleSource } from "./monetization.mjs";
import { DAY, googleTokenProvider, isoDay, shiftDay } from "./http.mjs";

export function readFilters(search, now = Date.now()) {
  const today = isoDay(now);
  const end = search.get("end") || today;
  const version = search.get("version") || "";
  const validDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) && isoDay(Date.parse(value)) === value;
  const start = search.get("start") || (validDate(end) ? shiftDay(end, -44) : "");
  if (!validDate(start) || !validDate(end) || end > today || start > end ||
      Date.parse(end) - Date.parse(start) >= 90 * DAY || (version && !/^\d+(?:\.\d+){0,4}$/.test(version))) {
    throw new Error("En fazla 90 günlük geçerli bir tarih aralığı ve uygulama sürümü seçin.");
  }
  return { start, end, version };
}

export function reporter(env) {
  const accessToken = googleTokenProvider(env);
  const ga4 = analyticsSource(env, accessToken);
  const ads = adsSource(env, accessToken);
  const apple = appleSource(env);
  const crashes = crashSource(env, accessToken);
  const cache = new Map();
  let pending = 0;
  const configured = (source) => source.configured &&
    (!["firebase", "crashlytics"].includes(source.id) || Boolean(env.GOOGLE_APPLICATION_CREDENTIALS));

  async function collect(source, method, filters) {
    const { minutes } = source;
    if (!configured(source)) return { state: "missing", minutes, message: "Bağlantı ayarları bekleniyor." };
    const key = JSON.stringify([source.id, method, filters]);
    const cached = cache.get(key);
    if (cached?.expires > Date.now()) return cached.report;
    if (pending >= 20) return { state: "error", minutes, message: "Rapor kuyruğu dolu. Biraz sonra yeniden deneyin." };
    pending++;
    const report = (async () => {
      try {
        const data = await source[method](filters);
        return { state: "ok", minutes, fetchedAt: new Date().toISOString(), data };
      } catch (error) {
        if (error.status === "unsupported") return { state: "unsupported", minutes, message: error.message };
        const detail = Number.isInteger(error.status) ? " (HTTP " + error.status + ")" : "";
        return { state: "error", minutes, message: "Rapor alınamadı" + detail + ". Kaynak erişimini ve ayarlarını denetleyin." };
      } finally {
        pending--;
      }
    })();
    const record = { expires: Infinity, report };
    cache.set(key, record);
    if (cache.size > 200) cache.delete(cache.keys().next().value);
    const result = await report;
    record.expires = Date.now() + (result.state === "ok" ? minutes * 60_000 : 60_000);
    return result;
  }

  return async (filters) => Object.fromEntries(await Promise.all([
    ["analytics", ga4, "read"],
    ["retention", ga4, "retention"],
    ["funnel", ga4, "funnel"],
    ["economy", ga4, "economy"],
    ["revenue", ga4, "revenue"],
    ["admob", ads, "read"],
    ["apple", apple, "read"],
    ["crashes", crashes, "read"],
  ].map(async ([name, source, method]) => [name, await collect(source, method, filters)])));
}

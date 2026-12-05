import { iapProducts } from "../src/monetization/catalog.ts";
import { readFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { bearer, isoDay, number, postJson, shiftDay, signedJwt, SourceError, upstream } from "./http.mjs";

const googleDay = (date) => {
  const [year, month, day] = date.split("-").map(Number);
  return { year, month, day };
};
const admobScope = "https://www.googleapis.com/auth/admob.report";

export function adsSource(env, tokenFor) {
  return {
    id: "admob",
    minutes: 60,
    configured: /^pub-\d{16}$/.test(env.ADMOB_PUBLISHER ?? "") &&
      /^ca-app-pub-\d{16}~\d+$/.test(env.ADMOB_APP_ID ?? "") &&
      Boolean(env.ADMOB_CLIENT_ID && env.ADMOB_CLIENT_SECRET && env.ADMOB_REFRESH_TOKEN),
    async read({ start, end, version }) {
      if (version) throw new SourceError("unsupported", "AdMob ağ raporu uygulama sürümü filtresi sunmuyor.");
      const reportSpec = {
        dateRange: { startDate: googleDay(start), endDate: googleDay(end) },
        dimensions: ["DATE"],
        metrics: ["IMPRESSIONS", "ESTIMATED_EARNINGS", "IMPRESSION_RPM"],
        dimensionFilters: [{ dimension: "APP", matchesAny: { values: [env.ADMOB_APP_ID] } }],
        maxReportRows: 1000,
      };
      const url = "https://admob.googleapis.com/v1/accounts/" + env.ADMOB_PUBLISHER + "/networkReport:generate";
      const response = await (await upstream(url, postJson({ reportSpec }, await tokenFor(admobScope)))).json();
      const header = response.find((entry) => entry.header)?.header;
      const footer = response.find((entry) => entry.footer)?.footer;
      if (!header || !footer) throw new Error("Incomplete AdMob report");
      return {
        currency: header.localizationSettings?.currencyCode,
        zone: header.reportingTimeZone,
        warnings: Boolean(footer.warnings?.length),
        rows: response.flatMap(({ row }) => {
          if (!row) return [];
          const { IMPRESSIONS, ESTIMATED_EARNINGS, IMPRESSION_RPM } = row.metricValues;
          const date = row.dimensionValues.DATE.value;
          return [{
            date: date.replace(/^(\d{4})(\d{2})(\d{2})$/, "$1-$2-$3"),
            impressions: number(IMPRESSIONS?.integerValue),
            earnings: number(ESTIMATED_EARNINGS?.microsValue) === null ? null : Number(ESTIMATED_EARNINGS.microsValue) / 1e6,
            rpm: number(IMPRESSION_RPM?.microsValue) === null ? null : Number(IMPRESSION_RPM.microsValue) / 1e6,
          }];
        }).sort((a, b) => a.date.localeCompare(b.date)),
      };
    },
  };
}

const MAX_APPLE_REPORT = 12 * 1024 * 1024;

export function parseAppleSales(tsv, sku, productSkus, appId) {
  const [head, ...lines] = tsv.trimEnd().split(/\r?\n/);
  const columns = head.replace(/^\uFEFF/, "").split("\t");
  const required = ["SKU", "Parent Identifier", "Apple Identifier", "Units", "Developer Proceeds", "Currency of Proceeds"];
  const indexes = required.map((key) => columns.indexOf(key));
  if (indexes.some((index) => index < 0)) throw new Error("Unexpected Apple report columns");
  let installs = 0;
  const proceeds = new Map();
  const firstDownloadCodes = new Set(["1", "1F", "1T"]);
  const typeIndex = columns.indexOf("Product Type Identifier");
  if (typeIndex < 0) throw new Error("Apple download type missing");
  for (const line of lines) {
    const cells = line.split("\t");
    const [itemSku, parent, appleId, rawUnits, rawProceeds, currency] = indexes.map((i) => cells[i]);
    const units = number(rawUnits);
    const unitProceeds = number(rawProceeds);
    if (units === null) continue;
    if (appleId === appId && itemSku === sku && firstDownloadCodes.has(cells[typeIndex])) installs += units;
    if ((parent !== sku && parent !== appId) || !productSkus.has(itemSku) || unitProceeds === null || !/^[A-Z]{3}$/.test(currency ?? "")) continue;
    const amount = Math.sign(units) * Math.abs(units * unitProceeds);
    const prev = proceeds.get(currency) ?? { currency, netUnits: 0, amount: 0 };
    prev.netUnits += units;
    prev.amount += amount;
    proceeds.set(currency, prev);
  }
  return { installs, proceeds: [...proceeds.values()] };
}

export function appleSource(env) {
  const productSkus = new Set(env.ASC_IAP_SKUS
    ? env.ASC_IAP_SKUS.split(",").map((sku) => sku.trim()).filter(Boolean)
    : Object.values(iapProducts).map(({ sku }) => sku));
  const reports = new Map();

  async function readDay(date, token) {
    const previous = reports.get(date);
    if (previous && previous.until > Date.now()) return previous.pending;
    const pending = (async () => {
      const query = new URLSearchParams({
        "filter[frequency]": "DAILY",
        "filter[reportDate]": date,
        "filter[reportSubType]": "SUMMARY",
        "filter[reportType]": "SALES",
        "filter[vendorNumber]": env.ASC_VENDOR_NUMBER,
      });
      try {
        const response = await upstream("https://api.appstoreconnect.apple.com/v1/salesReports?" + query, { headers: bearer(token) });
        const chunks = [];
        let size = 0;
        for await (const chunk of response.body) {
          size += chunk.length;
          if (size > MAX_APPLE_REPORT) throw new Error("Apple report exceeds size limit");
          chunks.push(chunk);
        }
        const raw = Buffer.concat(chunks);
        const data = raw[0] === 0x1f && raw[1] === 0x8b ? gunzipSync(raw, { maxOutputLength: MAX_APPLE_REPORT }) : raw;
        return { date, ...parseAppleSales(data.toString("utf8"), env.ASC_APP_SKU, productSkus, env.ASC_APP_ID) };
      } catch (error) {
        if (error.status === 404) return null;
        reports.delete(date);
        throw error;
      }
    })();
    reports.set(date, { until: Date.now() + 60 * 60_000, pending });
    if (reports.size > 150) reports.delete(reports.keys().next().value);
    return pending;
  }

  return {
    id: "apple",
    minutes: 60,
    configured: Boolean(env.ASC_API_KEY_FILE && env.ASC_KEY_ID && env.ASC_ISSUER_ID && env.ASC_APP_SKU &&
      /^\d+$/.test(env.ASC_VENDOR_NUMBER ?? "") && /^\d+$/.test(env.ASC_APP_ID ?? "") && productSkus.size),
    async read({ start, end, version }) {
      if (version) throw new SourceError("unsupported", "Apple Sales and Trends raporu uygulama sürümü filtresi sunmuyor.");
      const dates = [];
      const through = shiftDay(isoDay(Date.now()), -1);
      for (let date = start; date <= end && date <= through; date = shiftDay(date, 1)) dates.push(date);
      if (!dates.length) return { rows: [], unavailableDays: 0 };
      const key = await readFile(env.ASC_API_KEY_FILE, "utf8");
      const now = Math.floor(Date.now() / 1000);
      const token = signedJwt({ alg: "ES256", kid: env.ASC_KEY_ID, typ: "JWT" }, {
        iss: env.ASC_ISSUER_ID, iat: now, exp: now + 600, aud: "appstoreconnect-v1",
      }, key, "ieee-p1363");
      const rows = [];
      for (let i = 0; i < dates.length; i += 4) {
        rows.push(...await Promise.all(dates.slice(i, i + 4).map((date) => readDay(date, token))));
      }
      return { rows: rows.filter(Boolean), unavailableDays: rows.filter((row) => row === null).length };
    },
  };
}

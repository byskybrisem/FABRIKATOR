import { isoDay, number, postJson, shiftDay, SourceError, upstream } from "./http.mjs";

const scope = "https://www.googleapis.com/auth/analytics.readonly";
const endpoint = "https://analyticsdata.googleapis.com/v1beta";
const exact = (fieldName, value) => ({ filter: { fieldName, stringFilter: { matchType: "EXACT", value } } });
const named = (names) => names.map((name) => ({ name }));
const dateOf = (date) => date.replace(/^(\d{4})(\d{2})(\d{2})$/, "$1-$2-$3");

function baseRange(env, filters) {
  const expressions = [exact("streamId", env.GA4_STREAM_ID)];
  if (filters.version) expressions.push(exact("appVersion", filters.version));
  return {
    dateRanges: [{ startDate: filters.start, endDate: filters.end }],
    dimensionFilter: { andGroup: { expressions } },
  };
}

function parse(report) {
  return (report.rows ?? []).map((row) => ({
    dimensions: row.dimensionValues?.map((item) => item.value) ?? [],
    metrics: row.metricValues?.map((item) => number(item.value)) ?? [],
  }));
}

export function analyticsSource(env, tokenFor) {
  const path = endpoint + "/properties/" + env.GA4_PROPERTY_ID;
  const configured = /^\d+$/.test(env.GA4_PROPERTY_ID ?? "") && /^\d+$/.test(env.GA4_STREAM_ID ?? "");
  async function request(method, fields) {
    return (await upstream(path + ":" + method, postJson(fields, await tokenFor(scope)))).json();
  }
  const metric = named(["activeUsers", "newUsers", "sessions", "averageSessionDuration", "totalUsers"]);
  return {
    id: "firebase",
    minutes: 30,
    configured,
    async read(filters) {
      const base = baseRange(env, filters);
      const events = { filter: { fieldName: "eventName", stringFilter: { matchType: "BEGINS_WITH", value: "fab_" } } };
      const reports = await request("batchRunReports", { requests: [
        { ...base, metrics: metric },
        { ...base, dimensions: named(["date"]), metrics: metric, orderBys: [{ dimension: { dimensionName: "date" } }] },
        { ...base, dimensions: named(["eventName"]), metrics: named(["eventCount", "totalUsers"]),
          dimensionFilter: { andGroup: { expressions: [...base.dimensionFilter.andGroup.expressions, events] } } },
        { ...base, dimensionFilter: exact("streamId", env.GA4_STREAM_ID), dimensions: named(["appVersion"]),
          metrics: named(["activeUsers"]), limit: 200 },
      ] });
      const [totals, daily, counts, versions] = reports.reports;
      const thresholded = reports.reports.some((report) => report.metadata?.subjectToThresholding);
      return {
        totals: parse(totals)[0]?.metrics ?? [],
        daily: parse(daily).map(({ dimensions: [date], metrics }) => ({ date: dateOf(date), active: metrics[0], newPlayers: metrics[1] })),
        events: Object.fromEntries(parse(counts).map(({ dimensions: [event], metrics: [count, players] }) => [event, { count, players }])),
        versions: parse(versions).map(({ dimensions: [version] }) => version).filter((version) => /^\d+(?:\.\d+){0,4}$/.test(version)),
        zone: daily.metadata?.timeZone,
        thresholded,
      };
    },
    async funnel(filters) {
      const steps = ["onboarding_staff", "onboarding_assigned", "onboarding_production", "tutorial_complete"];
      const response = await upstream(path.replace("/v1beta/", "/v1alpha/") + ":runFunnelReport", postJson({
        ...baseRange(env, filters),
        funnel: {
          isOpenFunnel: false,
          steps: steps.map((name) => ({ name, filterExpression: { funnelEventFilter: { eventName: "fab_" + name } } })),
        },
        limit: "10",
      }, await tokenFor(scope)));
      const { funnelTable } = await response.json();
      const columns = funnelTable?.metricHeaders?.map(({ name }) => name) ?? [];
      const rows = Object.fromEntries(parse(funnelTable ?? {}).flatMap(({ dimensions: [step], metrics }) => {
        const key = step?.replace(/^\d+\. /, "");
        if (!steps.includes(key)) return [];
        return [[key, {
          active: metrics[columns.indexOf("activeUsers")] ?? null,
          abandonments: metrics[columns.indexOf("funnelStepAbandonments")] ?? null,
          abandonRate: metrics[columns.indexOf("funnelStepAbandonmentRate")] ?? null,
        }]];
      }));
      return { rows, sampled: Boolean(funnelTable?.metadata?.samplingMetadatas?.length) };
    },
    async revenue(filters) {
      const report = await request("runReport", { ...baseRange(env, filters), metrics: named(["purchaseRevenue"]) });
      return { revenue: parse(report)[0]?.metrics[0] ?? null, currency: report.metadata?.currencyCode };
    },
    async economy(filters) {
      const base = baseRange(env, filters);
      const report = await request("runReport", {
        ...base,
        dimensions: named(["eventName", "customEvent:category"]),
        metrics: named(["eventCount", "customEvent:cash_minor", "customEvent:balance_minor"]),
        dimensionFilter: { andGroup: { expressions: [
          ...base.dimensionFilter.andGroup.expressions,
          { filter: { fieldName: "eventName", inListFilter: { values: ["fab_cash_in", "fab_cash_out"] } } },
        ] } },
        limit: 1000,
      });
      return {
        rows: parse(report).map(({ dimensions: [event, category], metrics: [count, amount, balance] }) => ({ event, category, count, amount, balance })),
        thresholded: report.metadata?.subjectToThresholding,
      };
    },
    async retention({ start, end, version }) {
      if (version) throw new SourceError("unsupported", "GA4 edinim kohortları için sürüm filtresi kullanılamıyor.");
      const settledThrough = shiftDay(isoDay(Date.now()), -2);
      const days = [1, 7, 30];
      const cohorts = days.map((age) => {
        const lastStart = shiftDay(settledThrough, -age);
        const cohortEnd = end < lastStart ? end : lastStart;
        return cohortEnd >= start ? { age, cohortEnd } : null;
      }).filter(Boolean);
      if (!cohorts.length) return { rows: [] };
      const result = await request("batchRunReports", { requests: cohorts.map(({ age, cohortEnd }) => ({
        dimensions: named(["cohortNthDay"]),
        metrics: named(["cohortActiveUsers", "cohortTotalUsers"]),
        dimensionFilter: exact("streamId", env.GA4_STREAM_ID),
        cohortSpec: {
          cohorts: [{ dimension: "firstSessionDate", dateRange: { startDate: start, endDate: cohortEnd } }],
          cohortsRange: { granularity: "DAILY", startOffset: age, endOffset: age },
        },
      })) });
      return {
        rows: cohorts.map(({ age, cohortEnd }, i) => {
          const report = result.reports[i];
          const day = parse(report).find(({ dimensions: [value] }) => Number(value) === age);
          return {
            age, end: cohortEnd,
            rate: day?.metrics[1] > 0 && day.metrics[0] !== null ? day.metrics[0] / day.metrics[1] : null,
            sample: day?.metrics[1] ?? null,
          };
        }),
      };
    },
  };
}

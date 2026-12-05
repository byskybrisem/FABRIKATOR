import { bearer, DAY, isoDay, number, shiftDay, SourceError, upstream } from "./http.mjs";

const scope = "https://www.googleapis.com/auth/firebase";
const endpoint = "https://firebasecrashlytics.googleapis.com/v1alpha/";

export function crashSource(env, tokenFor) {
  const project = env.FIREBASE_PROJECT ?? "";
  const app = env.FIREBASE_IOS_APP_ID ?? "";
  const path = "projects/" + project + "/apps/" + app + "/reports";
  const reportId = env.CRASHLYTICS_ISSUES_REPORT ?? "";
  return {
    id: "crashlytics",
    minutes: 30,
    configured: /^[a-z0-9-]+$/.test(project) && /^1:\d+:ios:[a-f0-9]+$/.test(app),
    async read({ start, end, version }) {
      const headers = bearer(await tokenFor(scope));
      const list = await (await upstream(endpoint + path, { headers })).json();
      const reports = (list.reports ?? []).filter((report) => report.name.startsWith(path + "/"));
      const report = reportId
        ? reports.find(({ name }) => name === path + "/" + reportId)
        : reports.find(({ displayName }) => /\b(top issues|issues by|issue summary)\b/i.test(displayName ?? ""));
      if (!report) {
        return { needsReport: true, reports: reports.map(({ name, displayName }) => ({ id: name.split("/").at(-1), displayName })) };
      }
      const now = Date.now();
      // The API accepts timestamps up to 90 days old and as recent as now.
      const minimum = now - 90 * DAY + 60_000;
      const from = Math.max(Date.parse(start), minimum);
      const to = Math.min(Date.parse(shiftDay(end, 1)), now);
      if (from >= to) throw new SourceError("unsupported", "Crashlytics en fazla son 90 günü raporlar.");
      const allVersions = JSON.parse(env.CRASHLYTICS_VERSIONS_JSON || "{}");
      const builds = version ? allVersions[version] : [];
      if (version && (!Array.isArray(builds) || !builds.length || builds.some((item) => !item.startsWith(version + " (")))) {
        throw new SourceError("unsupported", "Bu sürümün Crashlytics build eşlemesi yapılandırılmamış.");
      }
      async function byType(type) {
        const query = new URLSearchParams({
          "filter.interval.startTime": new Date(from).toISOString(),
          "filter.interval.endTime": new Date(to).toISOString(),
          "filter.issue.errorTypes": type,
          pageSize: "25",
        });
        for (const build of builds) query.append("filter.version.displayNames", build);
        const data = await (await upstream(endpoint + report.name + "?" + query, { headers })).json();
        const groups = data.groups ?? [];
        if (groups.some((group) => !group.issue)) throw new Error("Issues grouping required");
        return {
          more: Boolean(data.nextPageToken),
          rows: groups.map(({ issue, metrics }) => ({
            title: issue.title, id: issue.id, state: issue.state, type,
            events: number(metrics?.[0]?.eventsCount),
            affected: number(metrics?.[0]?.impactedUsersCount),
          })),
        };
      }
      const [fatal, nonfatal] = await Promise.all([byType("FATAL"), byType("NON_FATAL")]);
      return { clippedFrom: from > Date.parse(start) ? isoDay(from) : null, rows: [...fatal.rows, ...nonfatal.rows], more: fatal.more || nonfatal.more };
    },
  };
}

// FABRİKATÖR LIVE CONTROL CENTER Worker girişi. Dağıtım: server/live/README.md.
import { HttpError, SECURITY_HEADERS, clock, conditional, json, readJSON } from "./http.mjs";
import { authenticate, clientIp, requireAdmin } from "./auth.mjs";
import { forget, heartbeat, register } from "./ingest.mjs";
import { eventsEndpoint, health, statsEndpoint } from "./stats.mjs";
import * as liveops from "./liveops.mjs";
import { listOta, recordOta } from "./ota.mjs";
import { runScheduled } from "./scheduler.mjs";
import { instrumentEnv, measureNow, measuring, withRowsHeader } from "./measure.mjs";

const DRAFT = /^\/api\/admin\/liveops\/drafts\/([^/]+)(?:\/(approve|cancel))?$/;

async function route(req, env, now) {
  const url = new URL(req.url);
  const p = url.pathname;
  const m = req.method;
  if (m === "GET" && (p === "/health" || p === "/api/health")) {
    // Kimlik gerektirmez ama D1'i boşa yormasın diye IP başına hız sınırı uygulanır.
    if (env.RATE && !(await env.RATE.limit({ key: clientIp(req) })).success) throw new HttpError(429, "rate_limited");
    return health(env);
  }
  if (m === "POST" && p === "/api/register") return register(req, env, now);
  if (m === "POST" && p === "/api/heartbeat") return heartbeat(req, env, now);
  if (m === "POST" && p === "/api/forget") return forget(req, env, now);
  if (m === "GET" && p === "/v1/config") return liveops.configEndpoint(req, env);

  if (p.startsWith("/api/")) {
    const known = ["/api/admin/me", "/api/stats", "/api/events", "/api/admin/liveops", "/api/admin/liveops/rollback", "/api/admin/settings", "/api/admin/audit", "/api/admin/publish-runs", "/api/admin/ota"];
    if (!known.includes(p) && !DRAFT.test(p) && p !== "/api/admin/liveops/drafts") throw new HttpError(404, "not_found");
    const role = await authenticate(req, env);
    const write = async () => {
      requireAdmin(role);
      return readJSON(req, liveops.ADMIN_BODY_MAX);
    };
    if (m === "GET") {
      if (p === "/api/admin/me") return json({ role });
      if (p === "/api/stats") return conditional(req, await statsEndpoint(req, env, now));
      if (p === "/api/events") return conditional(req, await eventsEndpoint(req, env, now));
      if (p === "/api/admin/liveops") return conditional(req, json(await liveops.overview(env, now)));
      if (p === "/api/admin/audit") return conditional(req, await liveops.auditList(env, url));
      if (p === "/api/admin/publish-runs") return conditional(req, await liveops.runsList(env, url));
      if (p === "/api/admin/ota") return conditional(req, await listOta(env, now));
    }
    if (m === "POST" || m === "PUT") {
      if (p === "/api/admin/liveops/drafts" && m === "POST") return liveops.saveDraft(env, role, now, await write());
      if (p === "/api/admin/liveops/rollback" && m === "POST") return liveops.rollbackEndpoint(env, role, now, await write());
      if (p === "/api/admin/settings" && m === "PUT") return liveops.setSettings(env, role, now, await write());
      if (p === "/api/admin/ota" && m === "POST") return recordOta(env, role, now, await write());
      const d = DRAFT.exec(p);
      if (d && !d[2] && m === "PUT") return liveops.saveDraft(env, role, now, await write(), d[1]);
      if (d && d[2] === "approve" && m === "POST") return liveops.approve(env, role, now, d[1], await write());
      if (d && d[2] === "cancel" && m === "POST") {
        requireAdmin(role);
        return liveops.cancel(env, role, now, d[1]);
      }
    }
    throw new HttpError(405, "method_not_allowed");
  }
  if (p.startsWith("/v1/")) throw new HttpError(404, "not_found");
  // Panel statik varlıkları (wrangler [assets]); API yolları buraya düşmez.
  if (env.ASSETS && (m === "GET" || m === "HEAD")) {
    const res = await env.ASSETS.fetch(req);
    const headers = new Headers(res.headers);
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) if (!headers.has(k)) headers.set(k, v);
    return new Response(res.body, { status: res.status, headers });
  }
  throw new HttpError(404, "not_found");
}

async function handle(req, env, now) {
  try {
    return await route(req, env, now);
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.code }, e.status);
    console.error("live-worker", String(e?.message ?? e).slice(0, 200));
    return json({ error: "unavailable" }, 503);
  }
}

export default {
  async fetch(req, env) {
    if (!measuring(env)) return handle(req, env, clock(env));
    // Yalnız ölçüm modu: D1 satır sayaçları + isteğe bağlı sahte saat başlığı (bkz. measure.mjs).
    const acc = { read: 0, written: 0, stmts: 0 };
    return withRowsHeader(await handle(req, instrumentEnv(env, acc), measureNow(req) ?? clock(env)), acc);
  },
  async scheduled(_controller, env, ctx) {
    const job = runScheduled(env);
    if (ctx?.waitUntil) ctx.waitUntil(job);
    await job;
  },
};
export { runScheduled };

// LIVE CONTROL CENTER Worker testleri için yardımcılar: node:sqlite tabanlı küçük D1 shim'i, sahte RATE/Cache, istek yardımcıları.
// Bu dosya test değildir (adı .test.mjs ile bitmez); `npm test` yalnız tests/*.test.mjs çalıştırır.
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import worker from "../../server/live/src/index.mjs";

const LIVE = fileURLToPath(new URL("../../server/live/", import.meta.url));
export const T0 = Date.UTC(2026, 11, 9, 12, 0, 0); // 09.12.2026 12:00 UTC = 15:00 İstanbul
export const DAY = 86_400_000;
export const BASE = "https://live.test";
export const KEYS = { ADMIN_KEY: "admin-test-secret", VIEWER_KEY: "viewer-test-secret", TOKEN_KEY: "token-test-secret" };

export function applyMigrations(sqlite) {
  for (const f of readdirSync(LIVE + "migrations").filter((x) => x.endsWith(".sql")).sort()) sqlite.exec(readFileSync(LIVE + "migrations/" + f, "utf8"));
}
export const legacySchema = () => readFileSync(LIVE + "legacy-schema.sql", "utf8");

class Stmt {
  constructor(db, sql, args = []) {
    this.db = db; this.sql = sql; this.args = args;
  }
  bind(...args) { return new Stmt(this.db, this.sql, args); }
  exec() {
    this.db.stats.queries++;
    const s = this.db.sqlite.prepare(this.sql);
    if (/^\s*(SELECT|WITH)/i.test(this.sql)) {
      const results = s.all(...this.args);
      this.db.stats.log.push({ sql: this.sql, args: this.args, rows: results.length });
      return { results, meta: { changes: 0 } };
    }
    const r = s.run(...this.args);
    return { results: [], meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } };
  }
  async run() { return { success: true, ...this.exec() }; }
  async all() { return { success: true, ...this.exec() }; }
  async first() { return this.exec().results[0] ?? null; }
}
export function makeD1(sqlite) {
  const db = { sqlite, stats: { queries: 0, log: [] }, prepare: (sql) => new Stmt(db, sql) };
  db.batch = async (stmts) => {
    sqlite.exec("BEGIN");
    try {
      const out = stmts.map((s) => ({ success: true, ...s.exec() }));
      sqlite.exec("COMMIT");
      return out;
    } catch (e) {
      sqlite.exec("ROLLBACK");
      throw e;
    }
  };
  return db;
}

export function makeCache(nowFn) {
  const map = new Map();
  return {
    map,
    async match(k) {
      const e = map.get(k);
      if (!e) return undefined;
      if (e.exp <= nowFn()) { map.delete(k); return undefined; }
      return new Response(e.body, { headers: e.headers });
    },
    async put(k, res) {
      const age = Number(/max-age=(\d+)/.exec(res.headers.get("cache-control") || "")?.[1] ?? 0);
      map.set(k, { body: await res.text(), headers: [...res.headers], exp: nowFn() + age * 1000 });
    },
    async delete(k) { return map.delete(k); },
  };
}
export const makeLimiter = (max = Infinity) => {
  const counts = new Map();
  return { blocked: false, async limit({ key }) { const n = (counts.get(key) ?? 0) + 1; counts.set(key, n); return { success: !this.blocked && n <= max }; } };
};

export function makeLive({ legacy = false, env: extra = {} } = {}) {
  const sqlite = new DatabaseSync(":memory:");
  if (legacy) sqlite.exec(legacySchema());
  const state = { now: T0 };
  const live = { sqlite, state, calls: 0 };
  if (!legacy) applyMigrations(sqlite);
  live.db = makeD1(sqlite);
  live.env = { ...KEYS, DB: live.db, RATE: makeLimiter(), AUTH_RATE: makeLimiter(5), CLOCK: () => state.now, CACHE_API: makeCache(() => state.now), STATS_TTL_S: 0, ...extra };
  live.migrate = () => applyMigrations(sqlite);
  live.req = (method, path, { body, key, headers = {}, raw } = {}) => {
    const h = { ...headers };
    if (key) h.authorization = "Bearer " + key;
    return worker.fetch(new Request(BASE + path, { method, headers: h, body: raw ?? (body === undefined ? undefined : JSON.stringify(body)) }), live.env);
  };
  live.api = async (method, path, opts) => { const r = await live.req(method, path, opts); const text = await r.text(); return { status: r.status, headers: r.headers, body: text ? JSON.parse(text) : null }; };
  live.admin = (method, path, body) => live.api(method, path, { key: KEYS.ADMIN_KEY, body });
  live.viewer = (method, path, body) => live.api(method, path, { key: KEYS.VIEWER_KEY, body });
  live.register = async () => (await live.api("POST", "/api/register")).body.token;
  live.cron = (deps) => import("../../server/live/src/scheduler.mjs").then((m) => m.runScheduled(live.env, state.now, deps));
  live.count = (sql, ...a) => Number(sqlite.prepare(sql).get(...a).n);
  live.changes = () => Number(sqlite.prepare("SELECT total_changes() AS n").get().n);
  return live;
}

export const METRICS_V1 = ["production_started", "sale_completed", "session_start", "first_production", "first_sale", "tutorial_complete", "store_visit", "purchase_start", "purchase_complete", "purchase_fail", "ad_offer_view", "ad_offer_start", "ad_offer_complete", "ad_offer_fail", "played_seconds"];
export const METRICS_V2 = [...METRICS_V1, "ad_load", "ad_load_fail", "ad_show", "ad_reward", "error_count", "config_applied", "config_rejected", "ota_downloaded", "ota_error"];
export const zeroCounts = (names, over = {}) => ({ ...Object.fromEntries(names.map((k) => [k, 0])), ...over });
export const CTX = { app: "1.2.1", build: "18", platform: "ios", channel: "production", runtime: "rt-1", update: null, embedded: true, config: 0, level: 3, cash: 4 };
export const hbV2 = (token, over = {}) => ({ v: 2, token, counts: zeroCounts(METRICS_V2, over.counts), ctx: { ...CTX, ...over.ctx }, dims: over.dims ?? {}, events: over.events ?? [], insights: over.insights });

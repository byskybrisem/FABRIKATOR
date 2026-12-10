// LiveOps: /v1/config, taslak → doğrulama → onay → zamanlı yayın, geri alma, ayarlar, denetim kaydı.
import { DEFAULT_CONFIG, LIMITS, compatible, diffConfig, validateConfig } from "../../../src/liveops/schema.ts";
import { HttpError, contentEtag, int, isObj, json, noContent, readJSON } from "./http.mjs";
import { CATALOG, simulate } from "./sim.mjs";
import { DEFAULT_PUBLISH_TIME, PUBLISH_TIME_RE, TZ, nextSlot } from "./time.mjs";

const ADMIN_BODY_MAX = 131_072;
export const SCHEMA_LEVEL = 2;

// ── Etkin yapılandırma: tek D1 satırı + 60 sn Cache API önbelleği ──
const CACHE_URL = "https://liveops.cache.internal/active-config";
export const getCache = (env) => env.CACHE_API ?? (typeof caches !== "undefined" ? caches.default : null);

/** { version, etag, config, publishedAt } ya da null (gömülü varsayılan). /v1/config ve yayın doğrulaması aynı yolu kullanır. */
export async function readActive(env, { bypass = false } = {}) {
  const cache = bypass ? null : getCache(env);
  if (cache) {
    const hit = await cache.match(CACHE_URL);
    if (hit) return (await hit.json()).active;
  }
  const row = await env.DB.prepare("SELECT version, etag, config, published_at FROM config_active WHERE slot=1").first();
  const active = row ? { version: row.version, etag: row.etag, config: JSON.parse(row.config), publishedAt: row.published_at } : null;
  if (cache) await cache.put(CACHE_URL, new Response(JSON.stringify({ active }), { headers: { "cache-control": "public, max-age=60" } }));
  return active;
}
export async function invalidateActive(env) {
  const cache = getCache(env);
  if (cache) await cache.delete(CACHE_URL);
}

export async function configEndpoint(req, env) {
  const app = new URL(req.url).searchParams.get("app") || "";
  const active = await readActive(env);
  const shared = { "cache-control": "public, max-age=60" };
  if (!active || !compatible(active.config, app)) return noContent(204, shared);
  const headers = { ...shared, etag: '"' + active.etag + '"' };
  const inm = (req.headers.get("if-none-match") || "").replace(/^W\//, "").replaceAll('"', "");
  if (inm && inm === active.etag) return noContent(304, headers);
  return json({ config: active.config, etag: active.etag }, 200, headers);
}

// ── Yardımcılar ──
export const auditStmt = (db, now, role, action, target = "", detail = "") =>
  db.prepare("INSERT INTO audit_log(at,role,action,target,detail) VALUES (?,?,?,?,?)").bind(now, role, action, String(target), String(detail).slice(0, 500));
export const runStmt = (db, now, version, result, detail = "") =>
  db.prepare("INSERT INTO publish_runs(at,version,result,detail) VALUES (?,?,?,?)").bind(now, version ?? null, result, String(detail).slice(0, 500));

export async function getPublishTime(env) {
  const row = await env.DB.prepare("SELECT value FROM settings WHERE key='publishTime'").first();
  return row && PUBLISH_TIME_RE.test(row.value) ? row.value : DEFAULT_PUBLISH_TIME;
}
export async function nextVersion(db) {
  return ((await db.prepare("SELECT COALESCE(MAX(version),0) AS v FROM config_versions").first())?.v ?? 0) + 1;
}

/** Taslağı şemayla, katalogla, farkla ve simülasyonla değerlendirir (sunucu sürüm numarasını atar: taslakta 0). */
export function assess(raw, active) {
  const cfg = isObj(raw) ? { ...raw, version: 0 } : raw;
  const v = validateConfig(cfg, CATALOG);
  if (!v.ok) return { status: "invalid", config: cfg, validation: { ok: false, errors: v.errors.slice(0, 100), warnings: [] }, diff: [], sim: null };
  const base = active?.config ?? DEFAULT_CONFIG;
  const diff = diffConfig(base, v.config).slice(0, 500);
  const sim = simulate(v.config, base);
  const blocked = sim.blockers.length > 0;
  return { status: blocked ? "invalid" : "validated", config: v.config, validation: { ok: !blocked, errors: sim.blockers, warnings: [...v.warnings, ...sim.warnings] }, diff, sim };
}

const parse = (t) => (t == null ? null : JSON.parse(t));
const draftView = (r) => ({
  id: r.id, status: r.status, note: r.note, config: parse(r.config), validation: parse(r.validation), diff: parse(r.diff), sim: parse(r.sim),
  createdAt: r.created_at, updatedAt: r.updated_at, scheduledFor: r.scheduled_for, version: r.version,
});
const noteOf = (v) => {
  if (v === undefined) return "";
  if (typeof v !== "string" || v.length > 280) throw new HttpError(400, "invalid_note");
  return v;
};
const getRow = async (env, id) => {
  const n = Number(id);
  const row = Number.isSafeInteger(n) ? await env.DB.prepare("SELECT * FROM config_versions WHERE id=?").bind(n).first() : null;
  if (!row) throw new HttpError(404, "not_found");
  return row;
};

// ── Panel okuması ──
export async function overview(env, now) {
  const db = env.DB;
  const [active, drafts, scheduled, history, publishTime] = await Promise.all([
    db.prepare("SELECT a.version,a.config,a.published_at,a.previous_row,p.version AS pv,p.config AS pc,p.published_at AS pp FROM config_active a LEFT JOIN config_versions p ON p.id=a.previous_row WHERE a.slot=1").first(),
    db.prepare("SELECT * FROM config_versions WHERE status IN ('draft','invalid','validated') ORDER BY id DESC LIMIT 30").all(),
    db.prepare("SELECT * FROM config_versions WHERE status='scheduled' ORDER BY scheduled_for,id").all(),
    db.prepare("SELECT id,version,status,note,created_at,scheduled_for,published_at,rollback_of FROM config_versions WHERE status IN ('published','superseded','rolled_back','failed','cancelled') ORDER BY id DESC LIMIT 30").all(),
    getPublishTime(env),
  ]);
  return {
    active: active ? { version: active.version, config: JSON.parse(active.config), publishedAt: active.published_at } : null,
    previous: active?.pc ? { version: active.pv, config: JSON.parse(active.pc), publishedAt: active.pp } : null,
    drafts: drafts.results.map(draftView),
    scheduled: scheduled.results.map(draftView),
    history: history.results.map((r) => ({ id: r.id, version: r.version, status: r.status, note: r.note, createdAt: r.created_at, scheduledFor: r.scheduled_for, publishedAt: r.published_at, rollbackOf: r.rollback_of })),
    settings: { publishTime, tz: TZ },
    limits: LIMITS,
    defaults: DEFAULT_CONFIG,
    nextSlot: nextSlot(now, publishTime),
  };
}

// ── Taslak yazımı ──
export async function saveDraft(env, role, now, body, id) {
  if (!isObj(body) || !isObj(body.config)) throw new HttpError(400, "invalid_body");
  const note = noteOf(body.note);
  const active = await readActive(env, { bypass: true });
  const a = assess(body.config, active);
  const args = [a.status, JSON.stringify(a.config), note, JSON.stringify(a.validation), JSON.stringify(a.diff), JSON.stringify(a.sim), now];
  let rowId = id;
  if (id === undefined) {
    const r = await env.DB.prepare("INSERT INTO config_versions(status,config,note,validation,diff,sim,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)").bind(...args, now).run();
    rowId = r.meta.last_row_id;
  } else {
    const row = await getRow(env, id);
    if (!["draft", "invalid", "validated"].includes(row.status)) throw new HttpError(409, "not_editable");
    await env.DB.prepare("UPDATE config_versions SET status=?,config=?,note=?,validation=?,diff=?,sim=?,updated_at=?,scheduled_for=NULL,approved_at=NULL WHERE id=? AND status IN ('draft','invalid','validated')").bind(...args, row.id).run();
    rowId = row.id;
  }
  await auditStmt(env.DB, now, role, id === undefined ? "draft_create" : "draft_update", "draft:" + rowId, a.status).run();
  return json({ id: rowId, status: a.status, validation: a.validation, diff: a.diff, sim: a.sim }, id === undefined ? 201 : 200);
}

export async function approve(env, role, now, id, body) {
  if (!isObj(body) || body.confirm !== "ONAY") throw new HttpError(400, "confirm_required");
  const row = await getRow(env, id);
  if (row.status !== "validated") throw new HttpError(409, "not_validated");
  let at = body.scheduledFor ?? null;
  if (at === null) at = nextSlot(now, await getPublishTime(env));
  else if (!int(at, 0, now + 30 * 86_400_000)) throw new HttpError(400, "invalid_schedule");
  at = Math.max(at, now);
  // Onay anında güncel etkin yapılandırmaya göre yeniden doğrulanır; engelleyici bulgu varsa onay verilmez.
  const a = assess(parse(row.config), await readActive(env, { bypass: true }));
  if (a.status !== "validated") {
    await env.DB.prepare("UPDATE config_versions SET status='invalid',validation=?,sim=?,diff=?,updated_at=? WHERE id=?").bind(JSON.stringify(a.validation), JSON.stringify(a.sim), JSON.stringify(a.diff), now, row.id).run();
    throw new HttpError(422, "validation_failed");
  }
  const res = await env.DB.batch([
    env.DB.prepare("UPDATE config_versions SET status='scheduled',config=?,validation=?,sim=?,diff=?,approved_at=?,scheduled_for=?,updated_at=? WHERE id=? AND status='validated'").bind(JSON.stringify(a.config), JSON.stringify(a.validation), JSON.stringify(a.sim), JSON.stringify(a.diff), now, at, now, row.id),
    auditStmt(env.DB, now, role, "draft_approve", "draft:" + row.id, "scheduledFor=" + at),
  ]);
  if (res[0].meta.changes !== 1) throw new HttpError(409, "not_validated");
  return json({ id: row.id, status: "scheduled", scheduledFor: at });
}

export async function cancel(env, role, now, id) {
  const row = await getRow(env, id);
  const res = await env.DB.batch([
    env.DB.prepare("UPDATE config_versions SET status='cancelled',scheduled_for=NULL,updated_at=? WHERE id=? AND status IN ('draft','invalid','validated','scheduled')").bind(now, row.id),
    auditStmt(env.DB, now, role, "draft_cancel", "draft:" + row.id, "önceki durum " + row.status),
  ]);
  if (res[0].meta.changes !== 1) throw new HttpError(409, "not_cancellable");
  return json({ id: row.id, status: "cancelled" });
}

// ── Etkinleştirme çekirdeği (zamanlı yayın, geri alma, hata geri dönüşü) ──
const ACTIVE_FROM_ROW =
  "INSERT INTO config_active(slot,version_row,version,etag,config,published_at,previous_row) SELECT 1,id,version,etag,config,published_at,? FROM config_versions WHERE id=? AND status='published' " +
  "ON CONFLICT(slot) DO UPDATE SET version_row=excluded.version_row,version=excluded.version,etag=excluded.etag,config=excluded.config,published_at=excluded.published_at,previous_row=excluded.previous_row";

export const currentActive = (env) => env.DB.prepare("SELECT slot,version_row,version,etag,config,published_at,previous_row FROM config_active WHERE slot=1").first();

/** Zamanı gelmiş `scheduled` satırı atomik etkinleştirir. Dönüş: { version, etag, prev }. */
export async function activateScheduled(env, row, config, now, actor) {
  const db = env.DB;
  const prev = await currentActive(env);
  const version = await nextVersion(db);
  const content = { ...config, version };
  const etag = await contentEtag(content);
  const res = await db.batch([
    db.prepare("UPDATE config_versions SET status='published',version=?,config=?,etag=?,published_at=?,updated_at=? WHERE id=? AND status='scheduled'").bind(version, JSON.stringify(content), etag, now, now, row.id),
    db.prepare("UPDATE config_versions SET status='superseded',updated_at=? WHERE status='published' AND id<>?").bind(now, row.id),
    db.prepare(ACTIVE_FROM_ROW).bind(prev?.version_row ?? null, row.id),
    auditStmt(db, now, actor, "publish", "draft:" + row.id, "v" + version),
  ]);
  if (res[0].meta.changes !== 1) throw new Error("scheduled_row_changed");
  await invalidateActive(env);
  return { version, etag, prev };
}

/** Etkinleştirme geri alınır: önceki etkin satır aynen geri yazılır (yoksa gömülü varsayılana dönülür). */
export async function restoreActive(env, failedRow, prev, now, actor, detail) {
  const db = env.DB;
  const stmts = [db.prepare("UPDATE config_versions SET status='failed',updated_at=? WHERE id=?").bind(now, failedRow.id)];
  if (prev) {
    stmts.push(db.prepare("UPDATE config_versions SET status='published',updated_at=? WHERE id=?").bind(now, prev.version_row));
    stmts.push(db.prepare("INSERT OR REPLACE INTO config_active(slot,version_row,version,etag,config,published_at,previous_row) VALUES (1,?,?,?,?,?,?)").bind(prev.version_row, prev.version, prev.etag, prev.config, prev.published_at, prev.previous_row));
  } else stmts.push(db.prepare("DELETE FROM config_active WHERE slot=1"));
  stmts.push(auditStmt(db, now, actor, "publish_restore", "draft:" + failedRow.id, detail), runStmt(db, now, null, "restored", detail));
  await db.batch(stmts);
  await invalidateActive(env);
}

/** Önceki yayımlanmış içeriği (yoksa gömülü varsayılanı) YENİ sürüm numarasıyla hemen etkinleştirir. */
export async function rollback(env, actor, now, reason = "manual") {
  const db = env.DB;
  const cur = await currentActive(env);
  if (!cur) throw new HttpError(409, "nothing_active");
  const prevRow = cur.previous_row ? await db.prepare("SELECT config FROM config_versions WHERE id=?").bind(cur.previous_row).first() : null;
  const target = prevRow ? JSON.parse(prevRow.config) : { ...DEFAULT_CONFIG };
  const check = validateConfig({ ...target, version: 0 }, CATALOG);
  if (!check.ok) throw new HttpError(409, "rollback_target_invalid");
  const version = await nextVersion(db);
  const content = { ...check.config, version };
  const etag = await contentEtag(content);
  const note = (reason === "manual" ? "Geri alma" : "Otomatik geri alma") + " (v" + cur.version + " → içerik " + (prevRow ? "önceki sürüm" : "varsayılan") + ")";
  await db.batch([
    db.prepare("UPDATE config_versions SET status='rolled_back',updated_at=? WHERE id=?").bind(now, cur.version_row),
    db.prepare("INSERT INTO config_versions(version,status,config,etag,note,created_at,updated_at,approved_at,published_at,rollback_of) VALUES (?,'published',?,?,?,?,?,?,?,?)").bind(version, JSON.stringify(content), etag, note, now, now, now, now, cur.version_row),
    db.prepare(ACTIVE_FROM_ROW.replace("id=? AND status", "version=? AND status")).bind(cur.version_row, version),
    auditStmt(db, now, actor, reason === "manual" ? "rollback" : "auto_rollback", "v" + cur.version, "yeni sürüm v" + version),
    runStmt(db, now, version, reason === "manual" ? "rollback" : "auto_rollback", note),
  ]);
  await invalidateActive(env);
  return { version, etag, from: cur.version };
}

export async function rollbackEndpoint(env, role, now, body) {
  if (!isObj(body) || body.confirm !== "GERİ AL") throw new HttpError(400, "confirm_required");
  const r = await rollback(env, role, now, "manual");
  return json({ ok: true, version: r.version, from: r.from });
}

export async function setSettings(env, role, now, body) {
  if (!isObj(body) || typeof body.publishTime !== "string" || !PUBLISH_TIME_RE.test(body.publishTime)) throw new HttpError(400, "invalid_publish_time");
  await env.DB.batch([
    env.DB.prepare("INSERT INTO settings(key,value,updated_at) VALUES ('publishTime',?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at").bind(body.publishTime, now),
    auditStmt(env.DB, now, role, "settings", "publishTime", body.publishTime),
  ]);
  return json({ settings: { publishTime: body.publishTime, tz: TZ }, nextSlot: nextSlot(now, body.publishTime) });
}

const limitOf = (url, def, max) => {
  const n = Number(url.searchParams.get("limit") ?? def);
  return Number.isSafeInteger(n) && n >= 1 ? Math.min(n, max) : def;
};
export async function auditList(env, url) {
  const r = await env.DB.prepare("SELECT at,role,action,target,detail FROM audit_log ORDER BY at DESC,id DESC LIMIT ?").bind(limitOf(url, 100, 500)).all();
  return json({ audit: r.results });
}
export async function runsList(env, url) {
  const r = await env.DB.prepare("SELECT at,version,result,detail FROM publish_runs ORDER BY at DESC,id DESC LIMIT ?").bind(limitOf(url, 100, 500)).all();
  return json({ runs: r.results });
}
export { readJSON, ADMIN_BODY_MAX };

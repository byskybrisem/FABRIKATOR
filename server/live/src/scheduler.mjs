// Cron (*/15 dk): zamanlı yayın → doğrulama → geri dönüş → koruma → kapanmış gün özetleri → 30 gün temizliği → AdMob. Onaysız hiçbir şey yayımlanmaz.
import { DAY, clock, contentEtag } from "./http.mjs";
import { validateConfig } from "../../../src/liveops/schema.ts";
import { CATALOG } from "./sim.mjs";
import { activateScheduled, assess, auditStmt, currentActive, readActive, restoreActive, rollback, runStmt } from "./liveops.mjs";
import { syncAdmob } from "./admob.mjs";
import { rollupClosedDays } from "./stats.mjs";

export const RETENTION_DAYS = 30;
const GUARD_WINDOW = 2 * 3_600_000;
const kvGet = async (db, key) => (await db.prepare("SELECT value FROM kv WHERE key=?").bind(key).first())?.value ?? null;
const kvSet = (db, key, value, now) => db.prepare("INSERT INTO kv(key,value,updated_at) VALUES (?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at").bind(key, value, now);
const msg = (e) => String(e?.message ?? e).slice(0, 300);

/** Yayın sonrası doğrulama: /v1/config ile aynı okuma yolu (önbelleksiz), şema, sürüm ve içerik özeti. */
export async function verifyActive(env, expected, deps = {}) {
  const active = await (deps.readActive ?? ((e) => readActive(e, { bypass: true })))(env);
  if (!active) return "etkin yapılandırma okunamadı";
  if (active.version !== expected.version || active.etag !== expected.etag) return "sürüm/özet eşleşmiyor";
  const v = validateConfig(active.config, CATALOG);
  if (!v.ok) return "şema doğrulaması başarısız: " + v.errors[0];
  if (active.config.version !== expected.version) return "içerikteki sürüm numarası eşleşmiyor";
  if ((await contentEtag(active.config)) !== expected.etag) return "içerik özeti eşleşmiyor";
  return null;
}

async function publishDue(env, now, deps, out) {
  const db = env.DB;
  const due = (await db.prepare("SELECT * FROM config_versions WHERE status='scheduled' AND scheduled_for<=? ORDER BY scheduled_for,id").bind(now).all()).results;
  for (const row of due) {
    let prev = null;
    try {
      // 1) Şemayla yeniden doğrula (+ simülasyon engelleyici bulguları).
      const a = assess(JSON.parse(row.config), await readActive(env, { bypass: true }));
      if (a.status !== "validated") {
        await db.batch([
          db.prepare("UPDATE config_versions SET status='failed',validation=?,updated_at=? WHERE id=?").bind(JSON.stringify(a.validation), now, row.id),
          runStmt(db, now, null, "failed", "yeniden doğrulama: " + (a.validation.errors[0] ?? "geçersiz")),
          auditStmt(db, now, "cron", "publish_failed", "draft:" + row.id, "yeniden doğrulama başarısız"),
        ]);
        out.failed++;
        continue;
      }
      // 2) Atomik etkinleştirme.
      const act = await activateScheduled(env, row, a.config, now, "cron");
      prev = act.prev;
      // 3) Yayın sonrası doğrulama; hata → önceki sürüm geri yüklenir.
      const problem = await verifyActive(env, act, deps);
      if (problem) {
        await restoreActive(env, row, prev, now, "cron", problem);
        out.failed++;
        continue;
      }
      await db.batch([runStmt(db, now, act.version, "published", "taslak #" + row.id), auditStmt(db, now, "cron", "publish_verified", "v" + act.version, "doğrulandı")]);
      out.published.push(act.version);
    } catch (e) {
      out.failed++;
      try {
        await db.batch([
          db.prepare("UPDATE config_versions SET status='failed',updated_at=? WHERE id=? AND status IN ('scheduled','published')").bind(now, row.id),
          runStmt(db, now, null, "failed", msg(e)),
          auditStmt(db, now, "cron", "publish_failed", "draft:" + row.id, msg(e)),
        ]);
        if (prev !== null || (await currentActive(env))?.version_row === row.id) await restoreActive(env, row, prev, now, "cron", msg(e));
      } catch {
        /* kayıt yazılamadıysa bir sonraki çalıştırma yeniden dener */
      }
    }
  }
}

/** Koruma: yayından sonraki 2 saatte config_rejected ≥ max(5, raporlayanların %20'si) ise otomatik geri alma. */
async function guard(env, now, out) {
  const cur = await env.DB.prepare("SELECT a.version,a.published_at,v.rollback_of FROM config_active a JOIN config_versions v ON v.id=a.version_row WHERE a.slot=1").first();
  if (!cur || cur.rollback_of !== null || now - cur.published_at > GUARD_WINDOW) return;
  const r = await env.DB.prepare("SELECT COUNT(*) AS reporters, COALESCE(SUM(CASE WHEN config_rejected>0 AND (config_v IS NULL OR config_v<>?) THEN 1 ELSE 0 END),0) AS rejected FROM daily_activity WHERE day>=? AND last_seen>=?")
    .bind(cur.version, Math.floor(cur.published_at / DAY), cur.published_at).first();
  if (r.rejected >= Math.max(5, Math.ceil(r.reporters * 0.2))) {
    const res = await rollback(env, "cron", now, "auto");
    out.autoRollback = res.version;
    await env.DB.batch([runStmt(env.DB, now, res.version, "guard", "config_rejected " + r.rejected + "/" + r.reporters + " ≥ eşik; v" + cur.version + " geri alındı")]);
  }
}

async function cleanup(env, now, out) {
  const day = Math.floor(now / DAY);
  if ((await kvGet(env.DB, "lastCleanup")) === String(day)) return;
  const cutoff = day - (RETENTION_DAYS - 1);
  await env.DB.prepare("DELETE FROM cohort_totals WHERE day < ?").bind(day - 60).run();
  await env.DB.batch(["daily_activity", "daily_dims", "hourly_presence", "events", "rollup_day", "rollup_dim", "rollup_hour"].map((t) => env.DB.prepare("DELETE FROM " + t + " WHERE day < ?").bind(cutoff)));
  await env.DB.batch([kvSet(env.DB, "lastCleanup", String(day), now), runStmt(env.DB, now, null, "cleanup", "gün < " + cutoff + " silindi"), auditStmt(env.DB, now, "cron", "cleanup", "analytics", "gün < " + cutoff)]);
  out.cleaned = true;
}

/** `deps`: test enjeksiyonu (readActive, fetch). Üretimde boş. */
export async function runScheduled(env, now = clock(env), deps = {}) {
  const out = { at: now, published: [], failed: 0, autoRollback: null, cleaned: false, rolledUp: [], admob: "skipped" };
  const step = async (name, fn) => {
    try {
      await fn();
    } catch (e) {
      out[name + "Error"] = msg(e);
      try {
        await env.DB.batch([runStmt(env.DB, now, null, "error", name + ": " + msg(e)), auditStmt(env.DB, now, "cron", "error", name, msg(e))]);
      } catch {
        /* D1 erişilemiyor */
      }
    }
  };
  await step("publish", () => publishDue(env, now, deps, out));
  await step("guard", () => guard(env, now, out));
  await step("rollup", async () => {
    out.rolledUp = await rollupClosedDays(env, now, Math.floor(now / DAY) - (RETENTION_DAYS - 1));
  });
  await step("cleanup", () => cleanup(env, now, out));
  await step("admob", async () => {
    out.admob = await syncAdmob(env, now, deps.fetch ?? fetch);
  });
  try {
    await kvSet(env.DB, "lastCron", JSON.stringify({ at: now, published: out.published, failed: out.failed, autoRollback: out.autoRollback, admob: out.admob }), now).run();
  } catch {
    /* ignore */
  }
  return out;
}

export const kv = { get: kvGet };

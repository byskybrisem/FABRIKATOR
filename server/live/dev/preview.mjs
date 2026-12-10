// YEREL ÖNİZLEME SUNUCUSU — yalnız geliştirme. public/ dosyalarını ve fixtures/*.json verisini API yollarında sunar.
// Kullanım: node server/live/dev/preview.mjs [port]   →   http://localhost:8788/?fixture=filled|empty
// Anahtar: "viewer" → izleyici; "bad" → 401; diğer dolu metin → yönetici. Panel üretiminde bu dosya ve fixture'lar KULLANILMAZ.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateConfig, diffConfig } from "../../../src/liveops/schema.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const pub = path.join(here, "..", "public");
const PORT = Number(process.argv[2] || process.env.PORT || 8788);
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8" };
const fixtures = {};
for (const n of ["empty", "filled"]) fixtures[n] = JSON.parse(fs.readFileSync(path.join(here, "fixtures", "fixture-" + n + ".json"), "utf8"));

// _headers dosyasını gerçek yanıt başlıklarına çevir (CSP'yi önizlemede de uygula).
const headers = {};
for (const line of fs.readFileSync(path.join(pub, "_headers"), "utf8").split("\n").slice(1)) {
  const m = /^\s+([\w-]+):\s*(.+)$/.exec(line);
  if (m) headers[m[1]] = m[2];
}
const DAY = 86400000;
const next4 = (now) => { const t = now + 3 * 3600000, d = Math.floor(t / DAY) * DAY + 4 * 3600000 - 3 * 3600000; return d > now ? d : d + DAY; };
function resolve(v, now) {
  if (Array.isArray(v)) return v.map((x) => resolve(x, now));
  if (v && typeof v === "object") {
    if ("$now" in v) return now + v.$now;
    if ("$day" in v) return Math.floor(now / DAY) + v.$day;
    if ("$next4" in v) return next4(now);
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, resolve(x, now)]));
  }
  return v;
}
const drafts = new Map();
let seq = 100;
const send = (res, status, body, extra = {}) => { res.writeHead(status, { ...headers, "content-type": "application/json; charset=utf-8", ...extra }); res.end(JSON.stringify(body)); };
const readBody = (req) => new Promise((ok) => { let s = ""; req.on("data", (c) => (s += c)); req.on("end", () => { try { ok(JSON.parse(s || "null")); } catch { ok(null); } }); });

function draftResult(id, cfg, note, fx, now) {
  const base = (resolve(fx.liveops, now).active || {}).config || fx.liveops.defaults;
  const v = validateConfig(cfg);
  const diff = diffConfig(base, cfg);
  const res = { id, status: v.ok ? "validated" : "invalid", validation: { ok: v.ok, errors: v.ok ? [] : v.errors, warnings: v.ok ? v.warnings : [] }, diff, sim: v.ok ? { blockers: [], warnings: [], branches: [{ branch: "food", items: 12, before: 31, after: 33 }, { branch: "metal", items: 9, before: 28, after: 14 }], lossMakers: { before: 0, after: 0, new: [], withEvents: null }, supplyInvariant: { ok: true, violations: [] }, adReward: { adCoin: cfg.econ.adCoin, earlyHourlyProfit: 90000, ratio: cfg.econ.adCoin / 90000, ratioBefore: base.econ.adCoin / 90000 }, dailyFree: { before: 2000000, after: 2100000 } } : null };
  drafts.set(id, { cfg, note, res });
  return res;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const now = Date.now();
  const q = url.searchParams.get("fixture");
  const cookie = /fixture=(empty|filled)/.exec(req.headers.cookie || "");
  const name = q === "empty" || q === "filled" ? q : cookie ? cookie[1] : "filled";
  const fx = fixtures[name];
  const p = url.pathname;
  if (p.startsWith("/api/") || p === "/v1/config") {
    if (p === "/api/health") return send(res, 200, resolve(fx.health, now));
    const auth = /^Bearer (.+)$/.exec(req.headers.authorization || "");
    if (!auth || auth[1] === "bad") return send(res, 401, { error: "unauthorized" });
    const admin = auth[1] !== "viewer";
    if (req.method !== "GET" && !admin) return send(res, 403, { error: "forbidden" });
    const m = req.method;
    if (p === "/api/admin/me") return send(res, 200, { role: admin ? "admin" : "viewer" });
    if (m === "GET") {
      if (p === "/api/stats") {
        const range = [1, 7, 30].includes(Number(url.searchParams.get("range"))) ? Number(url.searchParams.get("range")) : 7;
        const s = resolve(fx.stats, now);
        const today = Math.floor(now / DAY);
        const days = s.days.slice().sort((x, y) => y.day - x.day).filter((d) => d.day > today - range);
        const pd = days.reduce((n, d) => n + d.installations, 0);
        const todayRow = days.find((d) => d.day === today) || { day: today, installations: 0, recent: 0 };
        if (days.length && todayRow.installations) todayRow.recent = s.online;
        return send(res, 200, { ...s, range, days, hourly: s.hourly.filter((x) => x.day > today - Math.min(range, 7)), today: todayRow, totals: { personDays: pd, dailyAverage: days.length ? Math.round((pd / days.length) * 10) / 10 : 0, daysWithData: days.length } });
      }
      if (p === "/api/events") return send(res, 200, resolve(fx.events, now));
      if (p === "/api/admin/liveops") return send(res, 200, resolve(fx.liveops, now));
      if (p === "/api/admin/audit") return send(res, 200, resolve(fx.audit, now));
      if (p === "/api/admin/publish-runs") return send(res, 200, resolve(fx.runs, now));
      if (p === "/api/admin/ota") return send(res, 200, resolve(fx.ota, now));
    }
    let m2;
    if (m === "POST" && p === "/api/admin/liveops/drafts") { const b = await readBody(req); return send(res, 201, draftResult(++seq, b.config, b.note, fx, now)); }
    if (m === "PUT" && (m2 = /^\/api\/admin\/liveops\/drafts\/(\d+)$/.exec(p))) { const b = await readBody(req); return send(res, 200, draftResult(Number(m2[1]), b.config, b.note, fx, now)); }
    if (m === "POST" && (m2 = /^\/api\/admin\/liveops\/drafts\/(\d+)\/approve$/.exec(p))) { const b = await readBody(req); if (!b || b.confirm !== "ONAY") return send(res, 400, { error: "confirm_required" }); return send(res, 200, { id: Number(m2[1]), status: "scheduled", scheduledFor: b.scheduledFor ?? next4(now) }); }
    if (m === "POST" && /^\/api\/admin\/liveops\/drafts\/\d+\/cancel$/.test(p)) return send(res, 200, { status: "cancelled" });
    if (m === "POST" && p === "/api/admin/liveops/rollback") { const b = await readBody(req); return b && b.confirm === "GERİ AL" ? send(res, 200, { status: "rolled_back" }) : send(res, 400, { error: "confirm_required" }); }
    if (m === "PUT" && p === "/api/admin/settings") return send(res, 200, { ok: true });
    return send(res, 404, { error: "not_found" });
  }
  const file = p === "/" ? "index.html" : p.replace(/^\/+/, "");
  const full = path.join(pub, file);
  if (!full.startsWith(pub + path.sep) || file === "_headers" || !fs.existsSync(full) || fs.statSync(full).isDirectory()) { res.writeHead(404, headers); return res.end("not found"); }
  const extra = q ? { "set-cookie": "fixture=" + name + "; Path=/; SameSite=Strict" } : {};
  res.writeHead(200, { ...headers, "content-type": TYPES[path.extname(full)] || "application/octet-stream", ...extra });
  fs.createReadStream(full).pipe(res);
});
server.listen(PORT, "127.0.0.1", () => console.log("Önizleme: http://127.0.0.1:" + PORT + "/?fixture=filled  (fixture=empty için boş veri)"));

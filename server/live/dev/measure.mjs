// LIVE CONTROL CENTER maliyet ölçümü. YEREL workerd + yerel D1 (`wrangler dev --local`); Cloudflare hesabına DOKUNMAZ ve gerçek Cloudflare
// ölçümü DEĞİLDİR: satır sayıları D1'in `meta.rows_read/rows_written` değerleridir (faturalama sayacıyla aynı kural), süreler yerel makine ölçümüdür (kesin değil).
//
// Kullanım (server/live içinden):
//   node dev/measure.mjs [--label after] [--sizes 50,300,1000] [--port 8798] [--out dev/measure-report.json]
// Rapor `measure-report.json` içinde `runs[label]` altına yazılır (aynı etiket üzerine yazılır; diğer etiketler korunur).
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { METRICS } from "../src/ingest.mjs";
import { contentEtag } from "../src/http.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const arg = (name, def) => {
  const i = process.argv.indexOf("--" + name);
  return i > 0 ? process.argv[i + 1] : def;
};
const LABEL = arg("label", "after");
const HB = Number(arg("hb", "120")) * 1000; // heartbeat aralığı (sn); duyarlılık için
const CHURN = Number(arg("churn", "1")); // dims değişim oranı çarpanı (duyarlılık: 1 = varsayılan model)
const SIZES = arg("sizes", "50,300,1000").split(",").map(Number);
const PORT = Number(arg("port", "8798"));
const OUT = join(ROOT, arg("out", "dev/measure-report.json"));
const BASE = "http://127.0.0.1:" + PORT;
const DAY = 86_400_000;
const KEYS = { TOKEN_KEY: "measure-token-key-0123456789", ADMIN_KEY: "measure-admin-key", VIEWER_KEY: "measure-viewer-key" };
const STATE = join(ROOT, ".wrangler/measure-state");
const WRANGLER = join(ROOT, "node_modules/.bin/wrangler");
const D0 = Math.floor(Date.now() / DAY);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── panel: app.js ile aynı sekme → uç nokta eşlemesi (NEEDS) ve otomatik yenileme aralığı ──
const TABS = {
  overview: ["stats"], players: ["stats"], analytics: ["stats"], economy: ["stats"], ads: ["stats"], liveops: ["liveops"],
  ota: ["ota", "stats"], events: ["events", "liveops"], schedule: ["liveops", "runs"], health: ["runs", "stats"], audit: ["audit"],
};
const URLS = (range) => ({ stats: "/api/stats?range=" + range, events: "/api/events?limit=50", liveops: "/api/admin/liveops", audit: "/api/admin/audit?limit=100", runs: "/api/admin/publish-runs", ota: "/api/admin/ota" });
const REFRESH_S = 30;
const TTL = { 1: 15, 7: 60, 30: 120 }; // stats.mjs DEFAULT_TTL
const HOURS = 1;

// ── deterministik rastgele ──
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0), (s & 0xfffffff) / 0x10000000);
}
const pick = (r, a) => a[Math.floor(r() * a.length)];

// ── yerel wrangler ──
function wrangler(args, opts = {}) {
  const r = spawnSync(WRANGLER, args, { cwd: ROOT, encoding: "utf8", ...opts });
  if (r.status !== 0) throw new Error("wrangler " + args.join(" ") + "\n" + (r.stdout || "") + (r.stderr || ""));
  return r.stdout;
}
const sqlStr = (v) => (typeof v === "number" ? String(v) : "'" + String(v).replaceAll("'", "''") + "'");

async function seedSql() {
  const out = [];
  const ins = (t, cols, rows) => { for (const r of rows) out.push("INSERT OR REPLACE INTO " + t + "(" + cols.join(",") + ") VALUES (" + r.map(sqlStr).join(",") + ");"); };
  // 29 kapanmış gün özeti (oyuncu sayısından bağımsız şekil: sabit anahtar kümesi). Bugün canlı tablolardan gelir.
  const r = rng(7);
  const ctxKey = { v: (app, pl) => JSON.stringify([app, pl]), ch: (c) => JSON.stringify(c), up: (u) => JSON.stringify([u, "production", "rt-1"]) };
  for (let d = D0 - 29; d < D0; d++) {
    const players = 300 + Math.floor(r() * 200);
    ins("rollup_day", ["day", "players", ...METRICS], [[d, players, ...METRICS.map((m) => Math.floor(players * (m === "played_seconds" ? 1800 : 20) * (0.5 + r())))]]);
    const dims = [];
    for (const [kind, n] of [["produce", 24], ["sell", 24], ["machine", 16], ["earn", 6], ["spend", 8], ["err", 3]]) for (let i = 0; i < n; i++) dims.push([d, kind, kind.slice(0, 2) + "_" + i, Math.floor(players * 50 * r()) + 1]);
    for (const app of ["1.2.0", "1.2.1", "1.3.0"]) for (const pl of ["ios", "android"]) dims.push([d, "ctx_version", ctxKey.v(app, pl), Math.floor(players * r() / 3) + 1]);
    for (const c of ["production", "preview"]) dims.push([d, "ctx_channel", ctxKey.ch(c), Math.floor(players * r()) + 1]);
    for (const u of ["embedded", "ab12cd34", "ef56ab78"]) dims.push([d, "ctx_update", ctxKey.up(u), Math.floor(players * r()) + 1]);
    for (let c = 0; c < 4; c++) dims.push([d, "ctx_config", JSON.stringify(c), Math.floor(players * r()) + 1]);
    for (let l = 1; l <= 40; l++) dims.push([d, "ctx_level", JSON.stringify(l), Math.floor(players * r() / 8) + 1]);
    for (let c = 0; c <= 15; c++) dims.push([d, "ctx_cash", JSON.stringify(c), Math.floor(players * r() / 6) + 1]);
    ins("rollup_dim", ["day", "kind", "key", "value"], dims);
    ins("rollup_hour", ["day", "hour", "players"], Array.from({ length: 24 }, (_, h) => [d, h, Math.floor(players * (0.2 + r() * 0.5))]));
  }
  // Yapılandırma, denetim, yayın geçmişi, OTA, AdMob: panelin okuduğu küçük tablolar.
  let cfg = { minApp: "0.0.0", maxApp: "99.0.0" };
  try { cfg = (await import("../../../src/liveops/schema.ts")).DEFAULT_CONFIG; } catch { /* varsayılan */ }
  const etag = await contentEtag(cfg);
  const now = D0 * DAY;
  ins("config_versions", ["id", "version", "status", "config", "etag", "note", "created_at", "updated_at", "published_at"], [[1, 1, "published", JSON.stringify(cfg), etag, "ölçüm", now, now, now]]);
  for (let i = 2; i < 40; i++) ins("config_versions", ["id", "version", "status", "config", "etag", "note", "created_at", "updated_at"], [[i, i, i % 3 ? "superseded" : "cancelled", JSON.stringify(cfg), etag, "eski", now - i * 3600_000, now - i * 3600_000]]);
  ins("config_active", ["slot", "version_row", "version", "etag", "config", "published_at"], [[1, 1, 1, etag, JSON.stringify(cfg), now]]);
  for (let i = 0; i < 200; i++) ins("audit_log", ["at", "role", "action", "target", "detail"], [[now - i * 60_000, "admin", "settings", "publishTime", "04:00"]]);
  for (let i = 0; i < 150; i++) ins("publish_runs", ["at", "version", "result", "detail"], [[now - i * 900_000, 1, "ok", "cron"]]);
  for (let i = 0; i < 20; i++) ins("ota_releases", ["at", "channel", "grp", "runtime", "platform", "message", "rollout"], [[now - i * 86_400_000, "production", "", "rt-1", "ios", "güncelleme " + i, 100]]);
  for (let i = 0; i < 30; i++) ins("admob_daily", ["day", "earnings_micros", "impressions", "requests", "matched", "fetched_at"], [[new Date((D0 - i) * DAY).toISOString().slice(0, 10), 1000000 * i, 100, 120, 110, now]]);
  return { sql: out.join("\n"), etag };
}

// ── sunucu ──
function workerdPids() {
  const pids = [];
  for (const p of readdirSync("/proc").filter((x) => /^\d+$/.test(x))) {
    try {
      const cmd = readFileSync("/proc/" + p + "/cmdline", "utf8");
      if (/workerd/.test(cmd.split("\0")[0] || "")) pids.push(Number(p));
    } catch { /* süreç kapandı */ }
  }
  return pids;
}
const cpuTicks = () => {
  let t = 0;
  for (const p of workerdPids()) {
    try {
      const f = readFileSync("/proc/" + p + "/stat", "utf8").replace(/^.*\) /, "").split(" ");
      t += Number(f[11]) + Number(f[12]);
    } catch { /* yok */ }
  }
  return t * 10; // ms (100 Hz)
};
async function startServer(extra = []) {
  const args = ["dev", "--local", "--port", String(PORT), "--persist-to", STATE, "--log-level", "error", "--show-interactive-dev-session=false"];
  for (const [k, v] of Object.entries({ ...KEYS, MEASURE: "1" })) args.push("--var", k + ":" + v);
  for (const e of extra) args.push("--var", e);
  const child = spawn(WRANGLER, args, { cwd: ROOT, stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" } });
  let log = "";
  child.stdout.on("data", (d) => (log += d));
  child.stderr.on("data", (d) => (log += d));
  for (let i = 0; i < 120; i++) {
    try { if ((await fetch(BASE + "/health", { headers: { "CF-Connecting-IP": "10.9.9.9" } })).status) return { child, log: () => log }; } catch { /* henüz yok */ }
    await sleep(500);
  }
  child.kill();
  throw new Error("wrangler dev başlamadı\n" + log);
}
const stopServer = async (s) => { s.child.kill("SIGTERM"); await sleep(1000); for (const p of workerdPids()) try { process.kill(p, "SIGKILL"); } catch { /* yok */ } await sleep(300); };

// ── istek + kayıt ──
const rec = {}; // grup → {n, read, written, ms[]}
const hdrRows = (r) => {
  const m = /read=(\d+);written=(\d+);stmts=(\d+)/.exec(r.headers.get("x-d1-rows") || "");
  return m ? { read: Number(m[1]), written: Number(m[2]), stmts: Number(m[3]) } : { read: 0, written: 0, stmts: 0 };
};
async function call(group, method, path, { body, key, now, ip, inm } = {}) {
  const headers = { "CF-Connecting-IP": ip || "10.0.0.1" };
  if (now) headers["x-measure-now"] = String(now);
  if (key) headers.authorization = "Bearer " + key;
  if (inm) headers["if-none-match"] = inm;
  if (body !== undefined) headers["content-type"] = "application/json";
  const t0 = performance.now();
  const r = await fetch(BASE + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text();
  const ms = performance.now() - t0;
  const rows = hdrRows(r);
  const g = (rec[group] ??= { name: group, n: 0, read: 0, written: 0, ms: [], status: {}, by: {} });
  try {
    for (const [k, v] of Object.entries(JSON.parse(r.headers.get("x-d1-detail") || "{}"))) {
      const b = (g.by[k] ??= [0, 0, 0]);
      v.forEach((x, i) => (b[i] += x));
    }
  } catch { /* başlık yok */ }
  g.n++; g.read += rows.read; g.written += rows.written; g.ms.push(ms);
  g.status[r.status] = (g.status[r.status] ?? 0) + 1;
  return { status: r.status, rows, headers: r.headers, text, ms };
}
// Rapor boyutu: ifade dökümü yalnız ingest uç noktalarında ve soğuk bugün yüklemesinde tutulur.
export const keepDetail = (name) => !name.startsWith("panel:") || name.endsWith(":eod:cold:1st");
const summarize = (g) => {
  const ms = [...g.ms].sort((a, b) => a - b);
  return { n: g.n, rowsRead: g.read, rowsWritten: g.written, avgRead: g.n ? +(g.read / g.n).toFixed(2) : 0, avgWritten: g.n ? +(g.written / g.n).toFixed(2) : 0, wallMsAvg: +(ms.reduce((a, b) => a + b, 0) / (ms.length || 1)).toFixed(2), wallMsP95: +(ms[Math.floor(ms.length * 0.95)] ?? 0).toFixed(2), status: g.status, byStatement: !keepDetail(g.name ?? "") ? undefined : Object.fromEntries(Object.entries(g.by).map(([k, [r, w, c]]) => [k, { n: c, avgRead: +(r / c).toFixed(2), avgWritten: +(w / c).toFixed(2) }])) };
};

// ── sanal oyuncu günü ──
const COUNT_KEYS = METRICS;
const KINDS = { produce: 24, sell: 24, machine: 16, earn: 6, spend: 8, err: 3 };
function buildEvents(N) {
  const events = []; // {t, p, type}
  for (let p = 0; p < N; p++) {
    const r = rng(1000 + p);
    const sessions = r() < 0.55 ? 1 : 2;
    const total = Math.round(1_800_000 / HB); // ~30 dk ön plan / heartbeat aralığı (120 sn → 15)
    let left = total;
    const peak = [19, 20, 21, 22, 12, 13, 8, 17, 18, 23];
    for (let s = 0; s < sessions; s++) {
      const beats = s === sessions - 1 ? left : Math.ceil(left / 2);
      left -= beats;
      const start = D0 * DAY + pick(r, peak) * 3_600_000 + Math.floor(r() * 3_000_000) + s * 4 * 3_600_000;
      const t0 = Math.min(start, D0 * DAY + DAY - 40 * 60_000);
      if (s === 0) events.push({ t: t0 - 3000, p, type: "register" });
      events.push({ t: t0 - 1000, p, type: "config" });
      for (let b = 0; b < beats; b++) events.push({ t: t0 + b * HB, p, type: "hb", session: s });
    }
    if (r() < 0.04) events.push({ t: D0 * DAY + DAY - 60_000 + p, p, type: "forget" });
  }
  return events.sort((a, b) => a.t - b.t);
}
function makePlayer(p) {
  const r = rng(5000 + p);
  const app = pick(r, ["1.2.0", "1.2.1", "1.2.1", "1.3.0"]);
  return {
    r, ip: "10." + (p >> 16 & 255) + "." + (p >> 8 & 255) + "." + (p & 255), token: null, seq: 0, etag: null,
    ctx: { app, build: "18", platform: r() < 0.6 ? "ios" : "android", channel: r() < 0.9 ? "production" : "preview", runtime: "rt-1", update: r() < 0.5 ? null : pick(r, ["ab12cd34", "ef56ab78"]), embedded: r() < 0.5, config: pick(r, [0, 1, 1, 2]), level: 1 + Math.floor(r() * 5), cash: Math.floor(r() * 8) },
    counts: Object.fromEntries(COUNT_KEYS.map((k) => [k, 0])), dims: Object.fromEntries(Object.keys(KINDS).map((k) => [k, {}])), sent: Object.fromEntries(Object.keys(KINDS).map((k) => [k, {}])),
  };
}
function nextBeat(pl, first, sessionIdx) {
  const r = pl.r, c = pl.counts;
  c.session_start = Math.max(c.session_start, sessionIdx + 1);
  c.played_seconds += HB / 1000;
  c.production_started += 20 + Math.floor(r() * 60);
  c.sale_completed += 10 + Math.floor(r() * 30);
  if (first) { c.first_production = 1; c.first_sale = 1; c.tutorial_complete = 1; }
  if (r() < 0.15) { c.store_visit++; if (r() < 0.2) { c.purchase_start++; if (r() < 0.6) c.purchase_complete++; else c.purchase_fail++; } }
  if (r() < 0.35) { c.ad_offer_view++; c.ad_load++; if (r() < 0.6) { c.ad_offer_start++; c.ad_show++; if (r() < 0.9) { c.ad_offer_complete++; c.ad_reward++; } else c.ad_offer_fail++; } else if (r() < 0.2) c.ad_load_fail++; }
  if (r() < 0.04) c.error_count++;
  if (first && r() < 0.5) c.config_applied++;
  if (r() < 0.02) pl.ctx.level++;
  if (r() < 0.1) pl.ctx.cash = Math.min(15, pl.ctx.cash + 1);
  // dims: yalnız değişenler gönderilir (istemci `sent` ile karşılaştırır); anahtar kümesi zamanla büyür.
  const dimsOut = {};
  for (const [kind, n] of Object.entries(KINDS)) {
    const known = pl.dims[kind];
    const rate = (kind === "err" ? 0.02 : kind === "earn" || kind === "spend" ? 0.5 : 0.3) * CHURN;
    const keys = Object.keys(known);
    for (const k of keys) if (r() < rate) known[k] += 1 + Math.floor(r() * 40);
    const cap = kind === "produce" || kind === "sell" ? 12 : kind === "machine" ? 8 : 4;
    if (kind !== "err" && keys.length < Math.min(n, cap) && r() < (first ? 0.9 : 0.35)) {
      const nk = kind.slice(0, 2) + "_" + Math.floor(r() * n);
      known[nk] = (known[nk] ?? 0) + 1;
    }
    const out = {};
    for (const [k, v] of Object.entries(known)) if (pl.sent[kind][k] !== v) { out[k] = v; pl.sent[kind][k] = v; }
    if (Object.keys(out).length) dimsOut[kind] = out;
  }
  const events = [];
  if (first) events.push({ seq: ++pl.seq, at: 0, type: "session_start", detail: "" });
  if (r() < 0.25) events.push({ seq: ++pl.seq, at: 0, type: "ad_reward", detail: "bonus" });
  if (r() < 0.05) events.push({ seq: ++pl.seq, at: 0, type: "milestone", detail: "level " + pl.ctx.level });
  if (r() < 0.03) events.push({ seq: ++pl.seq, at: 0, type: "error", detail: "E" + Math.floor(r() * 9) });
  return { counts: { ...c }, dims: dimsOut, events };
}

async function pool(items, conc, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: conc }, async () => { for (;;) { const k = i++; if (k >= items.length) return; await fn(items[k], k); } }));
}

// Günü kronolojik işler; `checkpoints` (sim ms) geldiğinde uçuştakileri bitirip panel ölçümü yapar.
async function runDay(N, checkpoints, onCheckpoint) {
  const players = Array.from({ length: N }, (_, p) => makePlayer(p));
  const events = buildEvents(N);
  const cp = [...checkpoints].sort((a, b) => a - b);
  let idx = 0;
  const firstBeatDone = new Set();
  const nextBeatIdx = new Map();
  for (const e of events) if (e.type === "hb") e.first = !nextBeatIdx.has(e.p + ":" + e.session) && (nextBeatIdx.set(e.p + ":" + e.session, 1), true);
  const run = async (e) => {
    const pl = players[e.p];
    if (e.type === "register") {
      const r = await call("register", "POST", "/api/register", { now: e.t, ip: pl.ip });
      pl.token = JSON.parse(r.text).token;
    } else if (e.type === "config") {
      const r = await call("config", "GET", "/v1/config?app=" + pl.ctx.app, { now: e.t, ip: pl.ip, inm: pl.etag ? '"' + pl.etag + '"' : undefined });
      if (r.status === 200) pl.etag = JSON.parse(r.text).etag;
    } else if (e.type === "hb") {
      if (!pl.token) return;
      const b = nextBeat(pl, e.first && !firstBeatDone.has(e.p), e.session);
      firstBeatDone.add(e.p);
      b.events.forEach((x) => (x.at = e.t));
      await call("heartbeat", "POST", "/api/heartbeat", { now: e.t, ip: pl.ip, body: { v: 2, token: pl.token, counts: b.counts, ctx: { ...pl.ctx, update: pl.ctx.update, config: pl.ctx.config }, dims: b.dims, events: b.events } });
    } else if (e.type === "forget") {
      if (pl.token) await call("forget", "POST", "/api/forget", { now: e.t, ip: pl.ip, body: { token: pl.token } });
    }
  };
  const cpuStart = cpuTicks(), t0 = performance.now();
  let ingestCpu = 0, ingestWall = 0;
  const flush = async (upto) => {
    const batch = [];
    while (idx < events.length && events[idx].t <= upto) batch.push(events[idx++]);
    // Aynı oyuncunun olayları sıralı kalsın: oyuncuya göre grupla, gruplar paralel.
    const by = new Map();
    for (const e of batch) (by.get(e.p) ?? by.set(e.p, []).get(e.p)).push(e);
    await pool([...by.values()], 8, async (list) => { for (const e of list) await run(e); });
  };
  for (const c of cp) { await flush(c); ingestCpu += cpuTicks() - cpuStart; await onCheckpoint(c); }
  await flush(Infinity);
  ingestWall = performance.now() - t0;
  return { events: events.length, cpuMs: cpuTicks() - cpuStart, wallMs: ingestWall, ingestCpu };
}

// ── panel ──
async function panelTabLoads(now, tag) {
  // Her sekme bir kez (varsayılan aralık 7): /api/health + sekmenin uç noktaları (app.js refresh() ile aynı).
  const rowsRead = {};
  let total = { read: 0, written: 0, reqs: 0 };
  for (const [tab, needs] of Object.entries(TABS)) {
    let tr = 0, reqs = 0;
    const h = await call("panel:health", "GET", "/api/health", { now, ip: "10.250.0." + (reqs + 1) });
    tr += h.rows.read; reqs++;
    for (const k of needs) {
      const r = await call("panel:" + k + ":" + tag, "GET", URLS(7)[k], { now, key: KEYS.ADMIN_KEY });
      tr += r.rows.read; reqs++;
    }
    rowsRead[tab] = { reqs, read: tr };
    total.read += tr; total.reqs += reqs;
  }
  return { perTab: rowsRead, total };
}
async function statsUnit(now, tag) {
  const out = {};
  for (const range of [1, 7, 30]) {
    const a = await call("panel:stats-r" + range + ":" + tag + ":1st", "GET", "/api/stats?range=" + range, { now, key: KEYS.ADMIN_KEY });
    const b = await call("panel:stats-r" + range + ":" + tag + ":2nd", "GET", "/api/stats?range=" + range, { now, key: KEYS.ADMIN_KEY });
    const inm = a.headers.get("etag");
    const c = inm ? await call("panel:stats-r" + range + ":" + tag + ":inm", "GET", "/api/stats?range=" + range, { now, key: KEYS.ADMIN_KEY, inm }) : null;
    out[range] = { first: a.rows.read, second: b.rows.read, firstMs: +a.ms.toFixed(1), secondMs: +b.ms.toFixed(1), bytes: a.text.length, etag: !!inm, conditional: c ? { status: c.status, read: c.rows.read, bytes: c.text.length } : null };
  }
  const ev = await call("panel:events:" + tag, "GET", "/api/events?limit=50", { now, key: KEYS.ADMIN_KEY });
  const ev2 = ev.headers.get("etag") ? await call("panel:events:" + tag + ":inm", "GET", "/api/events?limit=50", { now, key: KEYS.ADMIN_KEY, inm: ev.headers.get("etag") }) : null;
  out.events = { read: ev.rows.read, conditional: ev2 ? { status: ev2.status, read: ev2.rows.read } : null };
  return out;
}


// ── türetilmiş senaryolar (ölçülen birim maliyetlerden; saatlik otomatik yenileme gerçek zamanda koşturulmaz) ──
// İstemci davranışı: before = her yenilemede /api/health + sekme başına tam istek; after = health 4 yenilemede bir, sekme geçişinde 15 sn taze veri yeniden istenmez.
export const CLIENT = { before: { healthEvery: 1, tabDedup: false, slowS: 0 }, after: { healthEvery: 4, tabDedup: true, slowS: 300 } };
export function derive(size, cfg) {
  const R = size.requests, g = (k) => R[k]?.avgRead ?? 0;
  const out = {};
  for (const tag of ["noon", "eod"]) {
    const u = { health: g("panel:health"), events: g("panel:events:" + tag + ":cold"), liveops: g("panel:liveops:" + tag + ":cold"), audit: g("panel:audit:" + tag + ":cold"), runs: g("panel:runs:" + tag + ":cold"), ota: g("panel:ota:" + tag + ":cold") };
    for (const r of [1, 7, 30]) u["stats" + r] = g("panel:stats-r" + r + ":" + tag + ":cold:1st");
    // Her sekme bir kez (aralık 7): naif = sekme başına tüm istekler + health; dedup = /api/stats bir kez, sağlık bir kez.
    let naive = 0;
    for (const [, needs] of Object.entries(TABS)) naive += u.health + needs.reduce((a, k) => a + (k === "stats" ? u.stats7 : u[k]), 0);
    let dedup = u.health, statsSeen = false; // app.js: yalnız /api/stats 15 sn taze ise yeniden istenmez; sağlık noktası 2 dk'da bir
    for (const needs of Object.values(TABS)) for (const k of needs) { if (k !== "stats") dedup += u[k]; else if (!statsSeen) { dedup += u.stats7; statsSeen = true; } }
    const hour = {};
    for (const r of tag === "eod" ? [1, 7, 30] : []) {
      const refreshes = (3600 / REFRESH_S) * HOURS, ttl = TTL[r];
      const cold = Math.min(refreshes, Math.ceil((refreshes * REFRESH_S) / Math.max(ttl, REFRESH_S)));
      const hit = size.panelCached[r].second, first = size.panelCached[r].first;
      const steady = cfg.slowS ? (size.panelSteady?.[r] ?? first) : first;
      const full = cfg.slowS ? Math.min(cold, Math.ceil(3600 / cfg.slowS)) : cold; // yavaş önbellek süresi dolunca tam hesap
      const healthTotal = (refreshes / cfg.healthEvery) * u.health;
      const withCache = full * first + (cold - full) * steady + (refreshes - cold) * hit;
      hour[r] = { refreshes, payloadComputes: cold, fullComputes: full, perRefreshCold: u["stats" + r], steadyCompute: steady, perRefreshHit: hit, noCacheReads: Math.round(refreshes * u["stats" + r] + healthTotal), withCacheReads: Math.round(withCache + healthTotal), avgReadsPerRefresh: Math.round((withCache + healthTotal) / refreshes), healthReads: Math.round(healthTotal) };
    }
    out[tag] = { unitReads: u, allTabsOnce: { naive, dedup, used: cfg.tabDedup ? dedup : naive }, autoRefreshHour: hour, todayColdReadsPerActive: +(u.stats1 / size.players).toFixed(2), todayRefreshReadsPerActive: hour[1] ? +((hour[1].withCacheReads - hour[1].healthReads) / hour[1].refreshes / size.players).toFixed(2) : null };
  }
  return out;
}

// ── tek N ──
async function measureN(N) {
  console.log("\n=== N=" + N + " ===");
  for (const k of Object.keys(rec)) delete rec[k];
  rmSync(STATE, { recursive: true, force: true });
  mkdirSync(STATE, { recursive: true });
  wrangler(["d1", "migrations", "apply", "DB", "--local", "--persist-to", STATE]);
  const { sql } = await seedSql();
  const seedFile = join(STATE, "seed.sql");
  writeFileSync(seedFile, sql);
  wrangler(["d1", "execute", "DB", "--local", "--persist-to", STATE, "--file", seedFile]);

  // Aşama 1: önbellek KAPALI (STATS_TTL_S=0: en kötü durum / workers.dev'de Cache API'nin çalışmadığı durum) — ingest + soğuk panel.
  let srv = await startServer(["STATS_TTL_S:0"]);
  const cp = [D0 * DAY + 12 * 3_600_000, D0 * DAY + 23 * 3_600_000 + 50 * 60_000];
  const panel = {};
  const day = await runDay(N, cp, async (c) => {
    const tag = c === cp[0] ? "noon" : "eod";
    panel[tag] = { tabs: await panelTabLoads(c, tag + ":cold"), stats: await statsUnit(c + 3000, tag + ":cold") };
    console.log("  checkpoint", tag, JSON.stringify(panel[tag].tabs.total), "stats r1/r7/r30 cold read:", [1, 7, 30].map((r) => panel[tag].stats[r].first).join("/"));
  });
  await stopServer(srv);

  // Aşama 2: varsayılan önbellek süreleri — isabet maliyeti ve (varsa) koşullu istek.
  srv = await startServer([]);
  const eodNow = cp[1];
  const cached = await statsUnit(eodNow + 5000, "ttl");
  await stopServer(srv);

  // Aşama 3: yük payload önbelleği 2 sn, yavaş önbellek 300 sn: "payload süresi doldu ama pahalı okumalar sıcak" kararlı durum maliyeti (yalnız yavaş önbellekli kodda anlamlı).
  rmSync(join(STATE, "v3/cache"), { recursive: true, force: true }); // aşama 2'nin kalıcı Cache API girdileri bu ölçümü bozmasın
  srv = await startServer(["STATS_TTL_S:2", "STATS_SLOW_TTL_S:300"]);
  const steady = {};
  for (const range of [1, 7, 30]) {
    await call("panel:warm", "GET", "/api/stats?range=" + range, { now: eodNow + 9000, key: KEYS.ADMIN_KEY });
    await sleep(3500);
    const r = await call("panel:stats-r" + range + ":steady", "GET", "/api/stats?range=" + range, { now: eodNow + 12000, key: KEYS.ADMIN_KEY });
    steady[range] = r.rows.read;
  }
  await stopServer(srv);

  const groups = Object.fromEntries(Object.entries(rec).map(([k, g]) => [k, summarize(g)]));
  const ingest = ["register", "heartbeat", "forget", "config"].reduce((a, k) => ({ read: a.read + (rec[k]?.read ?? 0), written: a.written + (rec[k]?.written ?? 0), n: a.n + (rec[k]?.n ?? 0) }), { read: 0, written: 0, n: 0 });
  const perPlayer = { requests: +(ingest.n / N).toFixed(2), rowsWritten: +(ingest.written / N).toFixed(2), rowsRead: +(ingest.read / N).toFixed(3) };
  const active = day.events && N; // her oyuncu o gün aktif
  const cpu = { ingestRequests: ingest.n, ingestCpuMsPerRequest: ingest.n ? +(day.cpuMs / ingest.n).toFixed(3) : null, note: "workerd işleminin /proc CPU süresi / istek sayısı (panel kontrol noktaları dahil, yerel, kesin değil)" };
  return { players: N, events: day.events, perPlayerPerDay: perPlayer, active, requests: groups, panel, panelCached: cached, panelSteady: steady, cpu, wallMs: Math.round(day.wallMs) };
}

const main = async () => {
  if (process.argv.includes("--derive")) {
    const rep = JSON.parse(readFileSync(OUT, "utf8"));
    for (const run of Object.values(rep.runs)) for (const sz of Object.values(run.sizes)) for (const [k, v] of Object.entries(sz.requests)) if (!keepDetail(k)) delete v.byStatement;
    for (const [label, run] of Object.entries(rep.runs)) for (const sz of Object.values(run.sizes)) sz.derived = derive(sz, CLIENT[label.split("@")[0]] ?? CLIENT.after);
    writeFileSync(OUT, JSON.stringify(rep, null, 1) + "\n");
    return;
  }
  if (!existsSync(WRANGLER)) throw new Error("wrangler yok: server/live içinde `npm install` çalıştırın.");
  const report = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : {};
  report.meta = { note: "YEREL workerd + yerel D1 ölçümü; gerçek Cloudflare değildir. Satır sayıları D1 meta.rows_read/rows_written; süreler yerel makine (kesin değil).", refreshSeconds: REFRESH_S, generatedAt: new Date().toISOString() };
  report.runs ??= {};
  const run = (report.runs[LABEL] = { sizes: {} });
  for (const N of SIZES) {
    run.sizes[N] = await measureN(N);
    run.sizes[N].derived = derive(run.sizes[N], CLIENT[LABEL.split("@")[0]] ?? CLIENT.after);
    writeFileSync(OUT, JSON.stringify(report, null, 1) + "\n");
  }
  console.log("\nrapor:", OUT);
};
main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });

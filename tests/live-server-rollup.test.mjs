import test from "node:test";
import assert from "node:assert/strict";
import { makeLive, T0, DAY, METRICS_V2 } from "./fixtures/live-server-harness.mjs";
import { ROLLUP_GRACE, rollupClosedDays } from "../server/live/src/stats.mjs";

const TODAY = Math.floor(T0 / DAY);
const APPS = [["1.2.1", "ios", "production", "rt-1", null], ["1.2.0", "android", "production", "rt-1", "u-9"], ["1.3.0", "ios", "beta", "rt-2", null]];

/** Belirleyici sahte veri: `back` gün geriye, her gün `perDay` kurulum; bazı satırlarda ctx NULL (v1). */
function seed(live, { back = 14, perDay = 12, todayPlayers = 5 } = {}) {
  const db = live.sqlite;
  const act = db.prepare("INSERT INTO daily_activity(day,id,last_seen," + METRICS_V2.join(",") + ",app,build,platform,channel,runtime,upd,embedded,config_v,level,cash) VALUES (" + Array(3 + METRICS_V2.length + 10).fill("?").join(",") + ")");
  const dim = db.prepare("INSERT INTO daily_dims(day,id,kind,key,value) VALUES (?,?,?,?,?)");
  const hr = db.prepare("INSERT OR IGNORE INTO hourly_presence(day,hour,id) VALUES (?,?,?)");
  for (let d = TODAY - back; d <= TODAY; d++) {
    const n = d === TODAY ? todayPlayers : d === TODAY - 3 ? 0 : perDay;
    for (let i = 0; i < n; i++) {
      const id = "p" + d + "_" + i;
      const last = d === TODAY ? T0 - (i % 2 ? 60_000 : 3_600_000) : d * DAY + 40_000_000;
      const m = METRICS_V2.map((_, k) => (i * 3 + k + (d % 5)) % 7);
      const a = i % 4 === 3 ? ["0.9", "18", "android", null, null, null, 0, null, null, null] : [...APPS[i % 3].slice(0, 2), "ios", APPS[i % 3][2], APPS[i % 3][3], APPS[i % 3][4], 1, i % 3, 1 + (i % 5), i % 6].map((v, k) => (k === 1 ? "18" : v));
      act.run(d, id, last, ...m, ...a);
      dim.run(d, id, "produce", "item" + (i % 5), 3 + i);
      dim.run(d, id, "sell", "item" + (i % 4), 2 + i);
      dim.run(d, id, "earn", i % 2 ? "ad_reward" : "sale", 100 + i);
      dim.run(d, id, "spend", "machine", 40);
      if (i % 5 === 0) dim.run(d, id, "err", "E" + (i % 3), 1);
      hr.run(d, (i + d) % 24, id);
      hr.run(d, (i * 5) % 24, id);
    }
  }
}
const stats = async (live, range) => (await live.admin("GET", "/api/stats?range=" + range)).body;
const tablesRolled = (live) => live.count("SELECT COUNT(*) n FROM rollup_day");

test("özetli ve özetsiz yol: range 1/7/30 yanıtları derinlemesine eşit", async () => {
  const live = makeLive();
  seed(live);
  const before = {};
  for (const r of [1, 7, 30]) before[r] = await stats(live, r);
  assert.equal(tablesRolled(live), 0);
  assert.ok(before[30].days.length > 10 && before[30].hourly.length > 0 && before[30].versions.length > 0);
  assert.ok(before[30].channels.some((c) => c.key === null), "NULL ctx anahtarları korunur");
  for (let i = 0; i < 12; i++) await live.cron();
  assert.equal(tablesRolled(live), 29, "bugün hariç, 30 gün içindeki tüm kapanmış günler (veri olmayanlar 0 oyunculu işaret)");
  assert.ok(live.count("SELECT COUNT(*) n FROM rollup_dim") > 0 && live.count("SELECT COUNT(*) n FROM rollup_hour") > 0);
  for (const r of [1, 7, 30]) assert.deepEqual(await stats(live, r), before[r], "range=" + r);
});

test("özetleme idempotent; cron çalışma başına en fazla 3 gün özetler", async () => {
  const live = makeLive();
  seed(live);
  const out = await live.cron();
  assert.equal(out.rolledUp.length, 3);
  assert.deepEqual(out.rolledUp, [TODAY - 1, TODAY - 2, TODAY - 3], "en yeni önce");
  const snap = () => JSON.stringify(["rollup_day", "rollup_dim", "rollup_hour"].map((t) => live.sqlite.prepare("SELECT * FROM " + t + " ORDER BY 1,2,3").all()));
  for (let i = 0; i < 12; i++) await live.cron();
  const s1 = snap();
  assert.equal((await live.cron()).rolledUp.length, 0);
  assert.equal(snap(), s1);
  // Elle yeniden özetleme de aynı sonucu verir.
  const { summarizeDay } = await import("../server/live/src/stats.mjs");
  await summarizeDay(live.env, TODAY - 2);
  assert.equal(snap(), s1);
  assert.deepEqual(await rollupClosedDays(live.env, T0, TODAY - 29), []);
});

test("gün kapandıktan 10 dk sonra özetlenir; bekleme süresinde dün canlı sorguyla (geç heartbeat kaybolmaz)", async () => {
  const live = makeLive();
  seed(live, { back: 3 });
  const midnight = (TODAY + 1) * DAY;
  live.state.now = midnight + 2 * 60_000; // dün kapandı, yalnız 2 dk geçti
  await live.cron();
  assert.equal(live.count("SELECT COUNT(*) n FROM rollup_day WHERE day=?", TODAY), 0, "bekleme süresinde özetlenmez");
  const yesterdayRecent = (await stats(live, 7)).days.find((d) => d.day === TODAY);
  // Geç gelen son sinyal (60 sn kuralı): dün satırı 00:01'de güncellenir ve 'recent' sayılır.
  live.sqlite.prepare("UPDATE daily_activity SET last_seen=?, session_start=session_start+5 WHERE day=? AND id=?").run(midnight + 60_000, TODAY, "p" + TODAY + "_0");
  const s = await stats(live, 7);
  assert.equal(s.days.find((d) => d.day === TODAY).session_start, yesterdayRecent.session_start + 5, "canlı yol geç veriyi görür");
  assert.equal(s.days.find((d) => d.day === TODAY).recent, 1);
  live.state.now = midnight + ROLLUP_GRACE + 1;
  await live.cron();
  assert.equal(live.count("SELECT COUNT(*) n FROM rollup_day WHERE day=?", TODAY), 1);
  const after = await stats(live, 7);
  assert.equal(after.days.find((d) => d.day === TODAY).session_start, yesterdayRecent.session_start + 5, "özet geç veriyi içerir");
  assert.equal(after.days.find((d) => d.day === TODAY).recent, 0);
});

test("30 gün temizliği özet satırlarını da siler", async () => {
  const live = makeLive();
  seed(live, { back: 20 });
  for (let i = 0; i < 8; i++) await live.cron();
  const old = TODAY - 20;
  assert.equal(live.count("SELECT COUNT(*) n FROM rollup_day WHERE day=?", old), 1);
  live.state.now = T0 + 25 * DAY; // old < bugün-29
  await live.cron();
  assert.equal(live.count("SELECT COUNT(*) n FROM rollup_day WHERE day<?", TODAY + 25 - 29), 0);
  assert.equal(live.count("SELECT COUNT(*) n FROM rollup_dim WHERE day<?", TODAY + 25 - 29), 0);
  assert.equal(live.count("SELECT COUNT(*) n FROM rollup_hour WHERE day<?", TODAY + 25 - 29), 0);
});

test("okuma maliyeti: range=30'da kapanmış günler için canlı tablolara dokunulmaz, okunan satır sayısı oyuncu sayısından bağımsız", async () => {
  const measure = async (perDay) => {
    const live = makeLive();
    seed(live, { back: 29, perDay, todayPlayers: 5 });
    for (let i = 0; i < 12; i++) await live.cron();
    live.db.stats.log.length = 0;
    await stats(live, 30);
    const log = live.db.stats.log;
    for (const q of log.filter((x) => /FROM (daily_activity|daily_dims|hourly_presence)/.test(x.sql))) {
      assert.ok(q.args.every((a) => a === TODAY || a > 1e9), "canlı tablo yalnız bugün için sorgulanır: " + q.sql);
    }
    return log.reduce((a, x) => a + x.rows, 0);
  };
  const small = await measure(30);
  const large = await measure(300);
  assert.equal(large, small);
  assert.ok(large < 500, "satır okuma küçük: " + large);
});

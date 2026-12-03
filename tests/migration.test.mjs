// P0 regresyonu: eski sürüm (Build 11, gelir paketi öncesi) kaydı yeni sürümde açılmalı;
// oyuncunun parası, ilerlemesi ve defteri korunmalı; temiz kurulum çalışmalı; hata gizlenmemeli.
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { safeReason } from "../src/safeReason.ts";
import { openWorkshop, read, recoverWorkshop, grantReward, hasLedger } from "../src/store.ts";

const fixtures = JSON.parse(readFileSync(new URL("./fixtures/build11-saves.json", import.meta.url), "utf8")).saves;

function db(t) {
  const sql = new DatabaseSync(":memory:");
  t.after(() => sql.isOpen && sql.close());
  return {
    sql,
    execSync: (q) => sql.exec(q),
    getFirstSync: (q, ...a) => sql.prepare(q).get(...a),
    runSync: (q, ...a) => sql.prepare(q).run(...a),
  };
}
/** Build 11 şeması: factory_save + factory_log + factory_checkpoint; reward_ledger YOK. */
function build11(t, fx, mutate) {
  const d = db(t);
  d.execSync(`CREATE TABLE factory_save(id INTEGER PRIMARY KEY CHECK(id=1),revision INTEGER NOT NULL,data TEXT NOT NULL);
    CREATE TABLE factory_log(revision INTEGER PRIMARY KEY,kind TEXT NOT NULL,movement INTEGER NOT NULL,balance INTEGER NOT NULL,at INTEGER NOT NULL);
    CREATE TABLE factory_checkpoint(id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL, data TEXT NOT NULL)`);
  const data = mutate ? JSON.stringify(mutate(JSON.parse(fx.data))) : fx.data;
  d.runSync("INSERT INTO factory_save VALUES(1,?,?)", fx.revision, data);
  const l = fx.log;
  d.runSync("INSERT INTO factory_log VALUES(?,?,?,?,?)", l.revision, l.kind, l.movement, l.balance, l.at);
  d.runSync("INSERT INTO factory_checkpoint VALUES(1,?,?)", fx.revision, data);
  return d;
}
const MIN = 60_000, DAYMS = 86_400_000;

for (const [name, fx] of Object.entries(fixtures)) {
  const before = JSON.parse(fx.data);
  test(`güncelleme (${name}): Build 11 kaydı açılır, para ve ilerleme aynen korunur`, (t) => {
    assert.equal("grants" in before, false, "fixture gerçekten eski biçimde olmalı");
    const d = build11(t, fx);
    const g = openWorkshop(d, before.last + 1000);
    for (const k of ["cash", "bank", "sold", "delivered", "income", "rep", "level", "staff", "workers", "born", "investment"])
      assert.equal(g[k], before[k], k);
    assert.deepEqual(g.claimed, before.claimed);
    assert.deepEqual(g.plants, before.plants);
    assert.deepEqual(g.portfolio, before.portfolio);
    assert.deepEqual(g.loans, before.loans);
    assert.deepEqual(g.orders, before.orders);
    assert.equal(g.grants, 0);
    assert.deepEqual(g.owned, []);
    assert.deepEqual(g.pace, {});
    assert.equal(g.rewards.tz, 0);
    // Defter kayıtları silinmedi; ödül defteri tablosu eklendi.
    assert.equal(d.getFirstSync("SELECT COUNT(*) n FROM factory_log WHERE revision=?", before.rev).n, 1);
    assert.ok(d.getFirstSync("SELECT name FROM sqlite_master WHERE name='reward_ledger'"));
  });
  test(`güncelleme (${name}): uzun süre sonra (1 sn / 3 gün / 60 gün) açılış ve ikinci açılış`, (t) => {
    for (const gap of [1000, 3 * DAYMS, 60 * DAYMS]) {
      const d = build11(t, fx);
      const g = openWorkshop(d, before.last + gap);
      assert.ok(g.rev >= before.rev);
      assert.equal(read(d).rev, g.rev);
      const again = openWorkshop(d, before.last + gap + MIN);
      assert.ok(again.rev >= g.rev);
      assert.equal(again.grants, 0);
    }
  });
  test(`güncelleme (${name}): ilk açılıştan sonra ödül verilebilir; para eklenir, çift işlem yok`, (t) => {
    const d = build11(t, fx);
    const g = openWorkshop(d, before.last + 1000);
    const r = grantReward(d, "ad", "nonce-1", "ad:coin", g.last + 1000, 0);
    assert.equal(r.duplicate, false);
    assert.ok(r.amount > 0);
    assert.equal(r.game.cash, g.cash + r.amount);
    assert.equal(read(d).grants, r.amount);
    const dup = grantReward(d, "ad", "nonce-1", "ad:coin", g.last + 2000, 0);
    assert.equal(dup.duplicate, true);
    assert.equal(read(d).cash, r.game.cash);
    assert.ok(hasLedger(d, "nonce-1"));
  });
  test(`güncelleme (${name}): yedekten kurtarma eski yedekle de çalışır`, (t) => {
    const d = build11(t, fx);
    assert.doesNotThrow(() => openWorkshop(d, before.last + 1000));
    assert.doesNotThrow(() => recoverWorkshop(d));
  });
}

test("yarım yazılmış geçiş: grants var, owned/rewards/pace yok — alanlar tek tek tamamlanır", (t) => {
  const fx = fixtures.basic;
  const d = build11(t, fx, (g) => ({ ...g, grants: 0 }));
  const g = openWorkshop(d, JSON.parse(fx.data).last + 1000);
  assert.deepEqual(g.owned, []);
  assert.ok(g.rewards && g.pace);
});

test("satın alınmış avantaj ve ödül sayaçları olan Build 12 kaydı yeniden açılır", (t) => {
  const d = db(t);
  let g = openWorkshop(d, 1_700_000_000_000);
  g = grantReward(d, "iap", "tx-premium", "iap:premium_production", g.last + 1000, 180).game;
  g = grantReward(d, "daily", "daily-1", "login", g.last + 1000, 180).game;
  assert.deepEqual(g.owned.includes("production"), true);
  const again = openWorkshop(d, g.last + 5 * MIN);
  assert.ok(again.owned.includes("production"));
  assert.ok(again.grants > 0);
});

test("temiz kurulum: boş veritabanı açılır, sermaye tam, ödül defteri hazır", (t) => {
  const d = db(t);
  const g = openWorkshop(d, 1_700_000_000_000);
  assert.equal(g.grants, 0);
  assert.deepEqual(g.owned, []);
  assert.ok(d.getFirstSync("SELECT name FROM sqlite_master WHERE name='reward_ledger'"));
  assert.equal(read(d).rev, g.rev);
  assert.equal(openWorkshop(d, 1_700_000_000_000 + MIN).cash, g.cash);
});

test("bozuk kayıt gizlenmez ve silinmez: açılış açık ileti ile hata verir, satır yerinde kalır", (t) => {
  const fx = fixtures.basic;
  const d = build11(t, fx, (g) => ({ ...g, cash: g.cash + 1 }));
  assert.throws(() => openWorkshop(d, 1), /doğrulanamadı|tutarsız|eşleşmiyor/);
  assert.equal(d.getFirstSync("SELECT COUNT(*) n FROM factory_save").n, 1);
  assert.equal(d.getFirstSync("SELECT COUNT(*) n FROM factory_log").n, 1);
});

test("açılış hatası arayüzde sessizce yutulmaz: session.tsx nedeni kaydeder ve gösterir", () => {
  const src = readFileSync(new URL("../src/session.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(src, /catch\s*\{\s*(\/\/[^\n]*\n\s*)?setFatal\(true\)/);
  assert.match(src, /fail\("açılış", e\)/);
  assert.match(src, /safeReason\(stage, e\)/);
  assert.match(src, /fatalDetail/);
});

test("hata ayrıntısı kişisel bilgi, yol ve anahtar göstermez; uzunluk sınırlıdır", () => {
  const leaks = new Error(
    "open /var/mobile/Containers/Data/Application/ABCDEF/Documents/SQLite/fabrikator.db ali@example.com token=" + "Q".repeat(30) + " id 1234567890",
  );
  const s = safeReason("açılış", leaks);
  assert.doesNotMatch(s, /\/var\/|ali@|example\.com|QQQQQQ|1234567890/);
  assert.ok(s.startsWith("açılış: "));
  assert.ok(safeReason("açılış", new Error("x".repeat(500))).length <= 120);
  assert.equal(safeReason("açılış", new Error("Atölye kaydındaki bakiye veya stok doğrulanamadı.")), "açılış: Atölye kaydındaki bakiye veya stok doğrulanamadı.");
  assert.match(safeReason("açılış", 42), /bilinmeyen hata/);
});

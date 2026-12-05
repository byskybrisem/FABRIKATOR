// Kurumsal katman güncellemesi: v1.2 (üretim ağı) ve v1.1.0 gerçek oyun kayıtları yeni sürümde aynen
// açılmalı; para, fabrikalar, stoklar, üretim, satın alma hakları ve ilerleme kaybolmamalı.
// v1.2 fixture'ları eski kodla (main aef476e) gerçek komutlarla üretildi: scripts/sim/gen-v120-fixtures.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { openWorkshop, read, recoverWorkshop, resume } from "../src/store.ts";
import { assets, debt, equity, profit, validate, due, upgradeGame } from "../src/workshop.ts";
import { emptyCorp } from "../src/empire/state.ts";

const load = (f) => JSON.parse(readFileSync(new URL("./fixtures/" + f, import.meta.url), "utf8")).saves;
const sets = { v120: load("v120-saves.json"), v110: load("v110-saves.json") };
const HOUR = 3_600_000;

function db(t) {
  const sql = new DatabaseSync(":memory:");
  t.after(() => sql.isOpen && sql.close());
  return {
    execSync: (q) => sql.exec(q),
    getFirstSync: (q, ...a) => sql.prepare(q).get(...a),
    runSync: (q, ...a) => sql.prepare(q).run(...a),
  };
}
function saved(t, fx, data = fx.data) {
  const d = db(t);
  d.execSync(`CREATE TABLE factory_save(id INTEGER PRIMARY KEY CHECK(id=1),revision INTEGER NOT NULL,data TEXT NOT NULL);
    CREATE TABLE factory_log(revision INTEGER PRIMARY KEY,kind TEXT NOT NULL,movement INTEGER NOT NULL,balance INTEGER NOT NULL,at INTEGER NOT NULL);
    CREATE TABLE factory_checkpoint(id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL, data TEXT NOT NULL);
    CREATE TABLE reward_ledger(tx_id TEXT PRIMARY KEY, source TEXT NOT NULL, grant_id TEXT NOT NULL, amount INTEGER NOT NULL, revision INTEGER NOT NULL, at INTEGER NOT NULL)`);
  d.runSync("INSERT INTO factory_save VALUES(1,?,?)", fx.revision, data);
  const l = fx.log;
  d.runSync("INSERT INTO factory_log VALUES(?,?,?,?,?)", l.revision, l.kind, l.movement, l.balance, l.at);
  d.runSync("INSERT INTO factory_checkpoint VALUES(1,?,?)", fx.revision, fx.checkpoint);
  return d;
}
const KEEP = ["cash", "bank", "sold", "delivered", "income", "cogs", "tax", "freight", "investment", "wages", "rep", "level", "staff", "workers",
  "born", "job", "jobProduct", "wip", "ready", "grants", "maintenance", "interest", "dividends", "rev",
  "plants", "orders", "loans", "portfolio", "goods", "materials", "claimed", "owned", "rewards", "offers", "pace", "net"];

for (const [set, fixtures] of Object.entries(sets))
  for (const [name, fx] of Object.entries(fixtures)) {
    const before = JSON.parse(fx.data);
    test(`kurumsal güncelleme (${set}/${name}): kayıt aynen açılır, kurumsal yapı kapalı eklenir, özkaynak değişmez`, (t) => {
      assert.equal("corp" in before, false, "fixture kurumsal katman öncesi biçimde olmalı");
      const d = saved(t, fx);
      const g = openWorkshop(d, before.last);
      for (const k of KEEP) if (k in before) assert.deepEqual(g[k], before[k], k);
      assert.deepEqual(g.corp, emptyCorp());
      validate(g);
      assert.equal(assets(g) - debt(g), equity(g));
      // Kurumsal kalemler sıfır: eski kayıtta kâr ve varlık bit bit aynı.
      const old = upgradeGame(before);
      delete old.corp;
      assert.equal(profit(g), profit(old));
      assert.equal(read(d).corp.on, false);
    });

    test(`kurumsal güncelleme (${set}/${name}): 1 sn / 3 gün / 60 gün sonra açılış dönem işlemez`, (t) => {
      for (const gap of [1000, 72 * HOUR, 60 * 24 * HOUR]) {
        const d = saved(t, fx);
        const g = openWorkshop(d, before.last + gap);
        assert.equal(due(g, before.last + gap), undefined);
        assert.equal(g.corp.on, false);
        assert.equal(g.corp.pd, 0);
        validate(g);
        const again = resume(d, before.last + gap + 60_000);
        assert.ok(again.rev >= g.rev);
        assert.deepEqual(again.corp, emptyCorp());
      }
    });

    test(`kurumsal güncelleme (${set}/${name}): eski biçimli kurtarma kopyasından kurtarma`, (t) => {
      const d = saved(t, fx);
      d.runSync("UPDATE factory_save SET data=? WHERE id=1", "{bozuk");
      const g = recoverWorkshop(d);
      assert.deepEqual(g.corp, emptyCorp());
      assert.equal(g.cash, before.cash);
      assert.deepEqual(g.owned, before.owned);
      validate(read(d));
    });
  }

test("kurumsal güncelleme: premium haklar ve dış kaynaklı para korunur (v1.2 ağ kaydı)", (t) => {
  const fx = sets.v120.network;
  const before = JSON.parse(fx.data);
  assert.ok(before.owned.length >= 3 && before.grants > 0 && before.loans.length >= 1, "fixture premium + paket + kredi içermeli");
  const g = openWorkshop(saved(t, fx), before.last);
  assert.deepEqual(g.owned, before.owned);
  assert.equal(g.grants, before.grants);
  assert.deepEqual(g.loans, before.loans);
});

test("kurumsal güncelleme: kurumsal kayıt bozuksa açılış hatası gizlenmez ve kayıt silinmez", (t) => {
  const fx = sets.v120.lategame;
  const g = JSON.parse(fx.data);
  g.corp = { ...emptyCorp(), on: true, pd: 3, tier: 9 };
  const d = saved(t, fx, JSON.stringify(g));
  assert.throws(() => openWorkshop(d, g.last), /tutarsız|doğrulanamadı/);
  assert.ok(d.getFirstSync("SELECT data FROM factory_save WHERE id=1").data.includes('"tier":9'));
});

test("kurumsal güncelleme: eksik alanlı kurumsal kayıt (yarım yazılmış) eksik alanlar doldurularak açılır", (t) => {
  const fx = sets.v120.lategame;
  const g = JSON.parse(fx.data);
  const c = emptyCorp();
  delete c.prestige;
  delete c.flow;
  g.corp = c;
  const opened = openWorkshop(saved(t, fx, JSON.stringify(g)), g.last);
  assert.deepEqual(opened.corp, emptyCorp());
});

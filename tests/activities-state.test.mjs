// Etkinlik durumu (act): eski kayıt geçişi, sınırlar, doğrulama, kâr ve komut yönlendirme.
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { upgradeGame, validate, operatingProfit, initial } from "../src/workshop.ts";
import { emptyAct, upgradeAct, validateAct } from "../src/activities/state.ts";
import { openWorkshop, apply } from "../src/store.ts";

const load = (f) => JSON.parse(readFileSync(new URL(`./fixtures/${f}`, import.meta.url), "utf8")).saves;
const sets = { build11: load("build11-saves.json"), v110: load("v110-saves.json"), v120: load("v120-saves.json") };

for (const [set, saves] of Object.entries(sets))
  for (const [name, fx] of Object.entries(saves)) {
    test(`act geçişi (${set}/${name}): para ve ilerleme korunur, act boş`, () => {
      const before = JSON.parse(fx.data);
      delete before.act;
      const g = upgradeGame(structuredClone(before));
      validate(g);
      assert.deepEqual(g.act, emptyAct());
      for (const k of ["cash", "bank", "sold", "delivered", "income", "rep", "level"]) assert.equal(g[k], before[k], k);
    });
  }

test("upgradeAct listeleri sınırlar", () => {
  const raw = {
    market: { inspected: Array.from({ length: 100 }, (_, i) => "m" + i), bought: Array.from({ length: 100 }, (_, i) => "b" + i) },
    fair: { entries: Array.from({ length: 30 }, (_, i) => ({ id: "f" + i })) },
    audit: { history: Array.from({ length: 30 }, (_, i) => ({ day: i })) },
  };
  const a = upgradeAct(raw);
  assert.equal(a.market.inspected.length, 40);
  assert.equal(a.market.bought.length, 40);
  assert.equal(a.fair.entries.length, 12);
  assert.equal(a.audit.history.length, 10);
  assert.deepEqual(upgradeAct(undefined), emptyAct());
});

test("validateAct negatif veya sonsuz parayı reddeder", () => {
  validateAct(emptyAct());
  assert.throws(() => validateAct({ ...emptyAct(), costs: -1 }));
  assert.throws(() => validateAct({ ...emptyAct(), prizes: Infinity }));
  assert.throws(() => validateAct({ ...emptyAct(), market: null }));
});

test("operatingProfit act giderini düşer, ödülü ekler", () => {
  const g = initial(1_000_000);
  const base = operatingProfit(g);
  g.act = { ...g.act, costs: 500, prizes: 200 };
  assert.equal(operatingProfit(g), base - 300);
});

test("act komutu henüz hazır değil hatası verir, para değişmez", (t) => {
  const sql = new DatabaseSync(":memory:");
  t.after(() => sql.isOpen && sql.close());
  const db = {
    execSync: (q) => sql.exec(q),
    getFirstSync: (q, ...a) => sql.prepare(q).get(...a),
    runSync: (q, ...a) => sql.prepare(q).run(...a),
  };
  const now = 1_700_000_000_000;
  const g = openWorkshop(db, now);
  assert.throws(() => apply(db, "actFairEnter", g.rev, now + 1000, { act: { id: "x" } }), /Henüz hazır değil/);
  const g2 = openWorkshop(db, now + 1000);
  assert.equal(g2.cash, g.cash);
});

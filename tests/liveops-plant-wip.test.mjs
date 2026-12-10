import test from "node:test";
import assert from "node:assert/strict";
import { advance, initial, upgradeGame, validate } from "../src/workshop.ts";
import { batchCost, shiftCost } from "../src/industry.ts";
import { LIMITS } from "../src/liveops/schema.ts";
import { activate, resetActiveConfig } from "./liveops-helpers.mjs";

const raw = (all) => ({ econ: { rawCost: { all, byKey: {} } } });
function base() {
  let g = initial(0);
  for (const cmd of ["buy", "assign", "start"]) g = advance(g, cmd, 0);
  g = advance(g, "finish", g.ready);
  g = advance(g, "sell", g.last, 10);
  g = advance(g, "plantBuy", g.last, { sector: "textile" });
  return advance(g, "plantResearch", g.last, { sector: "textile" });
}
const clone = (g) => JSON.parse(JSON.stringify(g));
const withPlant = (g, patch) => ({ ...g, plants: { ...g.plants, textile: { ...g.plants.textile, ...patch } } });
const start = (g, qty = 2) => advance(g, "plantStart", g.last, { sector: "textile", qty });

test("eski kayıt (wipBps yok) açılır, doğrulanır ve tam eşitlik uygulanır", () => {
  resetActiveConfig();
  const g = start(base());
  assert.equal(g.plants.textile.wipBps, undefined);
  assert.equal(g.plants.textile.wip, 2 * batchCost("textile", 10_000));
  assert.deepEqual(upgradeGame(clone(g)), g);
  validate(g);
  for (const d of [-1, 1]) assert.throws(() => validate(withPlant(g, { wip: g.plants.textile.wip + d })));
});

for (const bps of [5000, 20000]) {
  test(`${bps} bps ile başlayan kuyruk çarpan değişse de geçerli kalır ve aynı bedelle tamamlanır`, (t) => {
    const g0 = base();
    activate(t, raw(bps));
    const g = start(g0);
    const p = g.plants.textile;
    assert.equal(p.wipBps, bps);
    assert.equal(p.wip, 2 * batchCost("textile", bps));
    assert.equal(g0.cash - g.cash, p.wip);
    for (const next of [10000, 5000, 20000]) {
      activate(t, raw(next));
      validate(g);
      assert.deepEqual(upgradeGame(clone(g)), g);
    }
    // kuyruğu bitir: kayıtlı bedel stok maliyetine geçer, güncel çarpan kullanılmaz
    let f = advance(g, "plantFinish", p.ready);
    assert.equal(f.plants.textile.cost, p.wip / 2);
    assert.equal(f.plants.textile.wip, p.wip / 2);
    assert.equal(f.plants.textile.wipBps, bps);
    validate(f);
    const t2 = f.plants.textile.ready;
    f = advance(f, "plantFinish", t2);
    assert.equal(f.plants.textile.cost, p.wip);
    assert.equal(f.plants.textile.wip, 0);
    assert.equal(f.plants.textile.wipBps, undefined);
    validate(f);
    // arbitraj yok: kuyruk + kasa toplamı çarpan değişiminden etkilenmez
    assert.equal(f.cash, g.cash);
  });
}

test("wip 1 kuruş fazla/eksik, sınır dışı veya kesirli wipBps reddedilir", (t) => {
  activate(t, raw(5000));
  const g = start(base());
  const w = g.plants.textile.wip;
  validate(g);
  for (const d of [-1, 1]) assert.throws(() => validate(withPlant(g, { wip: w + d })));
  // 0,5× kuyruğu 1× olarak şişirme (tolerans açığı)
  assert.throws(() => validate(withPlant(g, { wip: 2 * batchCost("textile", 10_000) })));
  assert.throws(() => validate(withPlant(g, { wipBps: undefined })));
  for (const bad of [LIMITS.bps.min - 1, LIMITS.bps.max + 1, 5000.5, -5000, NaN, "5000", null])
    assert.throws(() => validate(withPlant(g, { wipBps: bad })), String(bad));
});

test("kuyruk boşken wipBps kalıntısı reddedilir (kimlik çarpanda alan hiç yazılmaz)", (t) => {
  const g = base();
  assert.throws(() => validate(withPlant(g, { wipBps: 5000 })));
  assert.throws(() => validate(withPlant(g, { wipBps: 10000 })));
  resetActiveConfig();
  assert.equal("wipBps" in start(g).plants.textile, false);
  activate(t, raw(5000));
  assert.equal(shiftCost("textile") < batchCost("textile", 10_000), true);
});

test("çarpan değişimiyle kuyruktan para çıkmaz (düşük başlat, yüksek çarpanda bitir)", (t) => {
  const g0 = base();
  activate(t, raw(5000));
  const g = start(g0, 1);
  activate(t, raw(20000));
  const f = advance(g, "plantFinish", g.plants.textile.ready);
  assert.equal(f.plants.textile.cost, batchCost("textile", 5000));
  assert.equal(f.cash, g.cash);
});

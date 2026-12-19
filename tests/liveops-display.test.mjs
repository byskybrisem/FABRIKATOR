import test from "node:test";
import assert from "node:assert/strict";
import { advance, initial, market, catalog, materials, materialBuyCost, materialListCost, startCycle, FIRST_CYCLE_MS, unitCost, offerGain } from "../src/workshop.ts";
import { quote } from "../src/game/advisor.ts";
import { plantPrice } from "../src/industry.ts";
import { activate, DAY_MS, resetActiveConfig } from "./liveops-helpers.mjs";

const T0 = 10 * DAY_MS + 3 * 3600_000;
const rich = () => initial(T0);

test("varsayılan: gösterim yardımcıları taban değerlere eşit", () => {
  resetActiveConfig();
  const g = rich();
  for (const p of ["chair", "table", "shelf"]) {
    const r = catalog[p];
    assert.equal(materialBuyCost(r, 3, T0), 3 * r.materials);
    assert.equal(unitCost(r, T0), Math.round((r.materials + r.energy + r.packaging) / r.batch));
    assert.equal(startCycle(2, 2, 2, p, T0), Math.ceil((r.duration * 2) / (2 * 2)));
    assert.equal(quote(g, p, 1, T0).material, r.materials);
  }
  assert.equal(materialListCost("board", 2, T0), 2 * materials.board.price);
});

test("fiyat %120, hammadde %80, süre %150: gösterim motorun tahsil ettiğiyle eşit", (t) => {
  activate(t, { econ: { price: { all: 12000, branch: {}, item: {} }, rawCost: { all: 8000, byKey: {} }, time: { all: 15000, branch: {} } } });
  let g = rich();
  const r = catalog.chair;
  const cash0 = g.cash;
  const bought0 = advance(g, "buy", T0, { product: "chair" });
  const bought = advance(bought0, "assign", T0);
  assert.equal(cash0 - bought0.cash, materialBuyCost(r, 1, T0));
  assert.notEqual(materialBuyCost(r, 1, T0), r.materials);
  assert.equal(quote(g, "chair", 1, T0).material, materialBuyCost(r, 1, T0));
  const q = quote(bought, "chair", 1, T0);
  // Ürün ekranı başlatmayı `first` bayrağıyla gönderir: taze kayıtta kısa ilk parti, gösterim aynı süre.
  const started = advance(bought, "start", T0, { product: "chair", qty: 1, first: true });
  assert.equal(started.ready - T0, q.time);
  assert.equal(q.time, Math.min(FIRST_CYCLE_MS, startCycle(bought.level, 1, Math.max(1, bought.workers), "chair", T0)));
  // Bayraksız başlatma (eski yol) tam çevrim sürer.
  const plain = advance(bought, "start", T0, { product: "chair", qty: 1 });
  assert.equal(plain.ready - T0, startCycle(plain.level, 1, plain.workers, "chair", T0));
  assert.equal(quote(bought, "chair", 2, T0).time, startCycle(bought.level, 2, Math.max(1, bought.workers), "chair", T0));
  assert.equal(q.price, market(g, T0, "chair").price);
  assert.equal(unitCost(r, T0), Math.round((materialBuyCost(r, 1, T0) + r.energy + r.packaging) / r.batch));
  const gain = offerGain({ ...g, last: T0 }, { product: "chair", qty: r.batch, price: 0, shipping: 0 });
  assert.equal(gain, -Math.round(unitCost(r, T0) * r.batch));
  assert.equal(plantPrice("metal") >= 0, true);
});

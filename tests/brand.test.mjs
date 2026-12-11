import test from "node:test";
import assert from "node:assert/strict";
import { advance, available, catalog, generateOffers, initial, market, profit, upgradeGame, validate, DAY } from "../src/workshop.ts";
import {
  BM_MAX_LOTS,
  BM_SAFE_HEAT,
  GAME_DAY,
  RAID_CASH_PERCENT,
  avgStars,
  batchStars,
  brandTier,
  heatNow,
  qualityPrice,
  raidChance,
  raidRoll,
  heatAdd,
  raidLoss,
} from "../src/brand.ts";

const run = (g, cmd, now, arg) => advance(g, cmd, now, arg);
/** `lots` parti sandalye üretir; `premium` kaliteli malzeme. */
function chairs(g, lots = 1, premium = false, now = g.last) {
  for (let i = 0; i < lots; i++) g = run(g, "buy", now, { product: "chair" });
  if (!g.workers) g = run(g, "assign", now);
  while (g.workers < lots) {
    g = run(g, "hire", now);
    g = run(g, "assign", now);
  }
  g = run(g, "start", now, { product: "chair", qty: lots, premium });
  return run(g, "finish", g.ready);
}

test("oyun günü sabiti atölyeyle aynı", () => {
  assert.equal(GAME_DAY, DAY);
});

test("yıldız: makine, tam kadro ve kaliteli malzeme; 1–5 arası", () => {
  assert.equal(batchStars(1, 1, false), 1);
  assert.equal(batchStars(1, 2, false), 2);
  assert.equal(batchStars(1, 2, true), 3);
  assert.equal(batchStars(3, 4, true), 5);
  assert.equal(batchStars(3, 1, false), 3);
  assert.equal(qualityPrice(100000, 1), 100000);
  assert.equal(qualityPrice(100000, 5), 124000);
});

test("kaliteli malzeme ek nakit alır, yıldızı artırır ve toptan satış daha pahalıya gider", () => {
  let a = chairs(initial(0));
  let b = chairs(initial(0), 1, true);
  assert.equal(avgStars(a.goods.chair), 1);
  assert.equal(avgStars(b.goods.chair), 2);
  assert.ok(b.goods.chair.cost > a.goods.chair.cost, "ek malzeme bedeli stok maliyetine girer");
  const price = market(a, a.last).price;
  a = run(a, "sell", a.last, { product: "chair", qty: 10 });
  b = run(b, "sell", b.last, { product: "chair", qty: 10 });
  assert.equal(a.income, 10 * price);
  assert.equal(b.income, 10 * qualityPrice(price, 2));
  assert.ok(b.brand > a.brand && a.brand > 0, "satış marka kazandırır, kalite daha çok");
  validate(a);
  validate(b);
});

test("marka kademesi daha çok, daha büyük ve daha kârlı teklif açar; kademe 0'da teklifler aynı", () => {
  const g = initial(0);
  assert.deepEqual(generateOffers({ ...g, brand: 0 }, 3), generateOffers(g, 3));
  const hi = { ...g, brand: 800 };
  assert.equal(brandTier(hi), 3);
  const base = generateOffers(g, 3),
    up = generateOffers(hi, 3);
  assert.equal(up.length, base.length + 1);
  for (let i = 0; i < base.length; i++) assert.ok(up[i].qty > base[i].qty && up[i].price > base[i].price);
});

test("karaborsa: 2× fiyat, vergisiz; risk artar ve zamanla düşer", () => {
  let g = chairs(initial(0));
  const price = market(g, g.last).price;
  const cash = g.cash;
  g = run(g, "blackSell", g.last, { product: "chair", qty: 10 });
  assert.equal(g.tax, 0);
  assert.equal(g.income, 20 * price);
  assert.equal(g.bm.heat, heatAdd(1));
  assert.equal(g.bm.seq, 1);
  if (!g.bm.raids) assert.equal(g.cash, cash + 20 * price - 10 * catalog.chair.shippingPerUnit);
  assert.equal(heatNow(g.bm, g.last + GAME_DAY), Math.max(0, g.bm.heat - 20));
  assert.equal(heatNow(g.bm, g.last + 10 * GAME_DAY), 0);
  assert.throws(() => run(g, "blackSell", g.last, { product: "chair", qty: 1 }), /.+/);
  validate(g);
});

test("karaborsa en çok 3 parti alır", () => {
  let g = initial(0);
  for (let i = 0; i < 4; i++) g = chairs(g);
  assert.equal(available(g, "chair"), 40);
  assert.throws(() => run(g, "blackSell", g.last, { product: "chair", qty: 10 * BM_MAX_LOTS + 1 }));
  g = run(g, "blackSell", g.last, { product: "chair", qty: 10 * BM_MAX_LOTS });
  validate(g);
});

test("baskın kasanın %40'ını alır, markayı düşürür ve muhasebe tutarlı kalır", () => {
  let g = initial(0);
  for (let i = 0; i < 4; i++) g = chairs(g);
  g = { ...g, brand: 500 };
  // Riski yüksek tut: zar tutana kadar sat (deterministik tohum).
  let t = g.last;
  for (let i = 0; i < 8 && !(g.bm?.raids); i++) {
    if (!available(g, "chair")) {
      g = chairs(g, 1, false, t);
      t = g.last;
    }
    const before = g.cash;
    g = run(g, "blackSell", t, { product: "chair", qty: 10 });
    if (g.bm.raids) {
      const after = before + 20 * market(g, t).price - 10 * catalog.chair.shippingPerUnit;
      assert.equal(g.bm.raid.amount, raidLoss(after));
      assert.equal(g.cash, after - raidLoss(after));
      assert.ok(g.brand < 500);
      assert.equal(g.bm.lost, g.bm.raid.amount);
    }
    t = g.last;
  }
  assert.ok(g.bm.raids >= 1, "yüksek riskte baskın gelir");
  assert.equal(RAID_CASH_PERCENT, 40);
  validate(g);
  const p = profit(g);
  assert.ok(Number.isInteger(p));
});

test("baskın ihtimali riskle artar; dozunda kullanan kazançlı çıkar", () => {
  assert.ok(raidChance(BM_SAFE_HEAT) < 0.05);
  assert.ok(raidChance(90) > 0.4);
  // Beklenen değer: bir parti sandalye, kasa 300.000 TL. Ek kazanç ~ 2× − 0,95× fiyat.
  const price = 85000,
    cash = 30_000_000,
    extra = 10 * price * (2 - 0.95);
  const ev = (heat) => extra - raidChance(heat) * raidLoss(cash);
  assert.ok(ev(heatAdd(1)) > 0, "düşük riskte karaborsa kârlı");
  assert.ok(ev(80) < 0, "yüksek riskte karaborsa zararlı");
  // Zar tohumlu ve [0,1) aralığında.
  for (let s = 0; s < 50; s++) {
    const r = raidRoll(12345, s);
    assert.ok(r >= 0 && r < 1);
    assert.equal(r, raidRoll(12345, s));
  }
});

test("eski kayıt (yıldız, marka, karaborsa alanı yok) yüklenir ve satılır", () => {
  let g = chairs(initial(0));
  const old = JSON.parse(JSON.stringify(g));
  delete old.goods.chair.qs;
  delete old.brand;
  delete old.bm;
  const up = upgradeGame(old);
  validate(up);
  assert.equal(avgStars(up.goods.chair), 1);
  const s = run(up, "sell", up.last, { product: "chair", qty: 5 });
  validate(s);
  const b = run(up, "blackSell", up.last, { product: "chair", qty: 5 });
  validate(b);
});

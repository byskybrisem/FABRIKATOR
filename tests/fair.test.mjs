// Fuar: takvim, giriş hataları, tema/tasarım puanı, kapanışta tek seferlik sonuç ve beklenen getiri.
import test from "node:test";
import assert from "node:assert/strict";
import { advance, initial, DAY, validate } from "../src/workshop.ts";
import { fairCommand, fairInfo, fairCategories, scoreDesign, designCheck, bestDesign, fairLevel } from "../src/activities/fair.ts";
import { makeLine } from "../src/production/engine.ts";
import { FAIR_THEMES, FAIR_WEIGHTS } from "../src/activities/data.ts";

const T0 = 1_700_000_000_000;
const rich = (born = T0) => {
  const g = initial(born);
  g.cash += 1e12;
  g.grants += 1e12;
  g.sold = 5;
  g.last = born;
  return g;
};
const enter = (g, now, a) => advance(g, "actFairEnter", now, { act: a });
const D = { cat: "chair", q: 4, d: 4, i: 2, tier: 2 };

test("takvim deterministik: F0 gün 1-3, F1 gün 4; tema ağırlıkları toplamı 100", () => {
  const g = rich();
  const a = fairInfo(g, T0);
  assert.deepEqual(a, fairInfo(structuredClone(g), T0 + DAY));
  assert.equal(a.current.id, "F0");
  assert.equal(a.current.closes, T0 + 3 * DAY);
  assert.equal(a.next.id, "F1");
  assert.equal(a.next.closes, T0 + 6 * DAY);
  assert.equal(fairInfo(g, T0 + 3 * DAY).current.id, "F1");
  assert.equal(a.current.level, 1);
  assert.deepEqual(a.current.budgets, [1_500_000, 3_000_000, 6_000_000, 10_000_000]);
  assert.deepEqual(a.current.prizes, [9_000_000, 3_000_000, 1_500_000]);
  for (const t of FAIR_THEMES) assert.equal(Object.values(FAIR_WEIGHTS[t]).reduce((s, v) => s + v, 0), 100);
  const themes = new Set();
  for (let s = 0; s < 40; s++) themes.add(fairInfo(rich(T0 + s * 977), T0 + s * 977).current.theme);
  assert.equal(themes.size, 5);
});

test("seviye: hat sayısı, kurumsal katman; yalnız sahip olunan kategoriler", () => {
  const g = rich();
  assert.equal(fairLevel(g), 1);
  for (let i = 0; i < 3; i++) makeLine(g.net, "hizar");
  assert.equal(fairLevel(g), 2);
  assert.equal(fairInfo(g, T0).current.budgets[0], 1_500_000 * 5);
  g.corp.on = true;
  assert.equal(fairLevel(g), 3);
  assert.deepEqual(fairCategories(rich()), ["chair", "table", "shelf"]);
  const e = initial(T0);
  assert.deepEqual(fairCategories(e), []);
});

test("giriş hataları: iki kez, kapalı, sahip olunmayan, geçersiz, kasa", () => {
  const g = rich();
  const ok = enter(g, T0 + 1000, D);
  assert.equal(ok.act.fair.entries.length, 1);
  assert.equal(ok.cash, g.cash - 3_000_000);
  assert.equal(ok.act.costs, 3_000_000);
  assert.throws(() => enter(ok, T0 + 2000, D), /zaten katıldınız/);
  assert.throws(() => enter(g, T0 + 1000, { ...D, id: "F9" }), /kapandı/);
  assert.throws(() => enter(g, T0 + 1000, { ...D, cat: "board" }), /kategoriye/);
  assert.throws(() => enter(g, T0 + 1000, { ...D, q: 5, d: 5, i: 5 }), /geçersiz|sınırı/);
  assert.throws(() => enter(g, T0 + 1000, { ...D, q: 1, d: 3, i: 1 }), /Dayanıklılık/);
  assert.throws(() => enter(g, T0 + 1000, { ...D, tier: 0 }), /geçersiz/);
  const poor = rich();
  poor.cash = 100;
  assert.match(fairCommand(poor, "actFairEnter", T0 + 1000, { act: D }), /kasa yetersiz/);
  assert.equal(poor.act.fair.entries.length, 0);
});

test("tema uyumlu tasarım genel tasarımı yener; puanlar saf ve sınırlı", () => {
  const g = rich();
  const gen = { cat: "chair", q: 3, d: 3, i: 3, tier: 4 };
  for (const t of FAIR_THEMES) {
    const m = bestDesign(g, "chair", t, 2);
    assert.equal(designCheck(g, m), "");
    const a = scoreDesign(g, m, t), b = scoreDesign(g, { cat: "chair", q: 2, d: 3, i: 5, tier: 2 }, t);
    assert.ok(a.total >= b.total, t);
    assert.deepEqual(a, scoreDesign(g, m, t));
    for (const v of Object.values(a.scores)) assert.ok(v >= 0 && v <= 100);
  }
  const dur = bestDesign(g, "chair", "dayaniklilik", 2), inn = bestDesign(g, "chair", "inovasyon", 2);
  assert.ok(scoreDesign(g, dur, "dayaniklilik").total > scoreDesign(g, inn, "dayaniklilik").total);
  assert.ok(scoreDesign(g, inn, "inovasyon").total > scoreDesign(g, dur, "inovasyon").total);
  assert.ok(scoreDesign(g, bestDesign(g, "chair", "ekonomik", 2), "ekonomik").total >= scoreDesign(g, gen, "ekonomik").total);
});

test("yalnız kapanıştan sonra ve bir kez sonuçlanır; ödül ve itibar işlenir", () => {
  let g = enter(rich(), T0 + 1000, D);
  g = advance(g, "actTick", T0 + 3 * DAY - 1);
  assert.equal(g.act.fair.entries[0].result, null);
  g = advance(g, "actTick", T0 + 3 * DAY);
  const r = g.act.fair.entries[0].result;
  assert.ok(r && r.rank >= 1 && r.rank <= 5 && r.field === 5);
  for (const k of ["p_total", "w_total", "p_quality", "w_cost"]) assert.ok(k in r.scores);
  assert.ok(r.prize > 0 && r.prize <= 9_000_000);
  assert.equal(g.act.prizes, r.prize);
  const once = structuredClone(g);
  g = advance(g, "actTick", T0 + 9 * DAY);
  assert.equal(g.act.prizes, once.act.prizes);
  assert.deepEqual(g.act.fair.entries, once.act.fair.entries);
  validate(g);
});

test("beklenen getiri: genel tam bütçe zararlı; tema uyumlu 2. kademe kârlı; ödül sınırı", () => {
  const sum = (tier, matched) => {
    let total = 0;
    const N = 320;
    for (let s = 0; s < N; s++) {
      let g = rich(T0 + s * 7919);
      const th = fairInfo(g, g.born).current.theme;
      const d = matched ? bestDesign(g, "chair", th, tier) : { cat: "chair", q: 5, d: 5, i: 4, tier };
      const before = g.cash;
      g = enter(g, g.born + 1000, d);
      g = advance(g, "actTick", g.born + 3 * DAY);
      const r = g.act.fair.entries[0].result;
      assert.ok(r.prize <= 9_000_000);
      total += g.cash - before;
    }
    return total / N;
  };
  assert.ok(sum(4, false) < 0);
  assert.ok(sum(2, true) > 0);
  assert.ok(sum(3, true) > 0, "tema uyumlu 3. kademe kârlı");
});

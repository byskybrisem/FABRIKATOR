// LiveOps sınır simülasyonu: deterministik ve varsayılan senaryo üretim ağı dengesiyle (test:balance) tutarlı.
import test from "node:test";
import assert from "node:assert/strict";
import { LiveBot, SCENARIOS, playOne, searchMax, buildConfig } from "../scripts/liveops-limits.mjs";
import { playSeed } from "../scripts/sim/network.mjs";
import { strategies } from "../scripts/sim/strategies.mjs";
import { resetActiveConfig } from "../src/liveops/effective.ts";

test("simülasyon deterministik: aynı tohum aynı çıktı", () => {
  const sc = SCENARIOS.find((s) => s.name === "siparis-tipik");
  const a = playOne(sc, 10001, 3);
  const b = playOne(sc, 10001, 3);
  assert.deepEqual(a, b);
  const ad = SCENARIOS.find((s) => s.name === "reklam-10000");
  assert.deepEqual(playOne(ad, 10008, 3), playOne(ad, 10008, 3));
});

test("varsayılan davranışsız bot test:balance oyuncusuyla aynı sonucu verir", () => {
  resetActiveConfig();
  const seed = 10001 + 6; // expansion
  const ref = playSeed(seed, "expansion");
  const bot = new LiveBot(seed, strategies.expansion, { days: 3 }, {});
  for (let d = 1; d <= 3; d++) {
    bot.runTo(bot.born + d * 24 * 3600 * 1000);
    assert.equal(bot.snapshot().equity, ref.rows[d - 1].equity, "gün " + d);
    assert.equal(bot.snapshot().cash, ref.rows[d - 1].cash, "gün " + d);
  }
});

test("reklam ve sipariş davranışları kasa değişmezini bozmaz ve gelir üretir", () => {
  const ad = playOne(SCENARIOS.find((s) => s.name === "reklam-3000"), 10001, 2);
  assert.ok(ad.log.at(-1).adGrant > 0);
  assert.ok(ad.log.at(-1).adGrant <= 2 * 2 * 3000 * 100 * 20 * 1.01, "günde en çok 2 coin reklamı");
  const ord = playOne(SCENARIOS.find((s) => s.name === "siparis-tipik"), 10001, 3);
  assert.ok(ord.specials.length > 0);
  assert.ok(ord.specials.every((s) => s.profit > 0));
});

test("senaryolar şemaya uyar; ikili arama en büyük geçeni bulur", () => {
  for (const sc of SCENARIOS) buildConfig(sc);
  assert.equal(searchMax(1, 100, (x) => x <= 37), 37);
  assert.equal(searchMax(1, 100, (x) => x <= 1000), 100);
  assert.equal(searchMax(5, 100, () => false), null);
});

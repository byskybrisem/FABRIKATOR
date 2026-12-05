// Fast, deterministic sample of the corporate-layer balance simulation (the full run is `npm run test:empire-balance`).
// Not a render or browser test: pure engine, bots through the real command API.
import test from "node:test";
import assert from "node:assert/strict";
import { playEmpire, EMPIRE_NAMES } from "../scripts/sim/empire.mjs";
import { runEmpireExploits } from "../scripts/sim/empire-exploits.mjs";

const DAYS = 21;
const SEEDS = [91001, 91002];

test("every strategy plays 2 seeds with all invariants, clean command API and a save round trip", () => {
  assert.equal(EMPIRE_NAMES.length, 10);
  for (const strat of EMPIRE_NAMES) {
    for (const seed of SEEDS) {
      const r = playEmpire(seed, strat, DAYS);
      assert.equal(r.error, "", `${strat}/${seed}: ${r.error}`);
      assert.equal(r.saveOk, 1, `${strat}/${seed} save`);
      assert.deepEqual(r.reject, {}, `${strat}/${seed} engine rejected a command its block function allowed`);
      assert.ok(r.equity > 0 && Number.isSafeInteger(r.equity));
      assert.ok(r.tier >= 1 && r.tier <= 7);
      assert.equal(r.locked, 0);
    }
  }
});

test("whale: corporate layer runs, invests, never locks up; offline 8 h equals 30 d; hourly tail is bounded", () => {
  const r = playEmpire(91003, "yuksek-sermaye", 30, { tail: 96, offline: 1 });
  assert.equal(r.error, "");
  assert.equal(r.on, 1);
  assert.ok(r.tier >= 2, "whale founds the corporate structure within 30 days, got " + r.tier);
  assert.ok(r.invested > 0 && r.grants > 0);
  assert.deepEqual(r.reject, {});
  assert.equal(r.offline.h8.periods, 8);
  assert.equal(r.offline.d30.periods, 8, "30 days offline processes the same 8 periods");
  assert.ok(r.offline.h8.chain < 100 && r.offline.d30.chain < 100, "due chain is finite");
  assert.ok(r.tail.maxDrop < 0.25, "single-period equity drop " + r.tail.maxDrop);
  // Determinism: the same seed gives the same result.
  const again = playEmpire(91003, "yuksek-sermaye", 30);
  assert.equal(again.equity, r.equity);
  assert.equal(again.invested, r.invested);
});

test("exploit search sample: round trips are bounded and repeats are refused", () => {
  const res = runEmpireExploits({ quick: true, only: ["expansionLoop", "repeats", "fleetLoop"] });
  assert.equal(res.length, 3);
  for (const e of res) assert.equal(e.verdict, "sınırlı", e.id + ": " + e.bestNet + " " + e.note);
});

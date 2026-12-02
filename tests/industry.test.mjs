import test from "node:test";
import assert from "node:assert/strict";
import { advance, assets, debt, due, equity, initial, upgradeGame, validate, DAY } from "../src/workshop.ts";
import { sectors, sectorIds, shiftCost, shiftTime } from "../src/industry.ts";

function operator() {
  let g = initial(0);
  for (const cmd of ["buy", "assign", "start"]) g = advance(g, cmd, 0);
  g = advance(g, "finish", g.ready);
  return advance(g, "sell", g.last, 10);
}
function settle(g, now) {
  while (due(g, now)) g = advance(g, due(g, now), now);
  return g;
}
test("older multi-product saves migrate without changing balances or active orders", () => {
  const old = operator(), { plants, maintenance, ...raw } = old;
  assert.deepEqual(upgradeGame(raw), old);
  assert.throws(() => validate(upgradeGame({...raw, plants: null})));
});
test("a prepaid production queue survives closing the app and settles exactly once", () => {
  const arg = {sector:"textile"};
  let g = operator();
  assert.throws(() => advance(initial(0), "plantBuy", 0, arg));
  g = advance(g, "plantBuy", g.last, arg);
  assert.throws(() => advance(g, "plantBuy", g.last, arg));
  g = advance(g, "plantResearch", g.last, arg);
  const before = g.cash;
  g = advance(g, "plantStart", g.last, {...arg,qty:2});
  assert.equal(before - g.cash, 2 * shiftCost("textile"));
  assert.throws(() => advance(g, "plantStart", g.last, arg));
  assert.throws(() => advance(g, "plantSell", g.last, arg));
  const ready = g.plants.textile.ready;
  const after = settle(g, ready);
  assert.equal(after.plants.textile.qty, sectors.textile.batch);
  assert.equal(after.plants.textile.queue, 1);
  const time = ready + shiftTime("textile", after.plants.textile);
  g = settle(upgradeGame(JSON.parse(JSON.stringify(after))), time);
  assert.deepEqual(settle(g, time), g);
  assert.equal(g.plants.textile.qty, 2 * sectors.textile.batch);
  assert.equal(g.plants.textile.wip, 0);
  assert.equal(g.cash, after.cash);
  assert.throws(() => advance(g, "plantSell", time, {...arg,qty:999}));
  const sold = advance(g, "plantSell", time, {...arg,qty:g.plants.textile.qty});
  assert.equal(sold.plants.textile.cost, 0);
  assert.throws(() => advance(sold, "plantSell", time, arg));
  assert.equal(assets(sold) - debt(sold), equity(sold));
});
test("thirty-day balance checkpoints for a returning operator, without ads or purchases", t => {
  let g = operator();
  const arg = {sector:"textile"};
  g = advance(g, "plantBuy", g.last, arg);
  const checkpoints = new Set([5,30,1440,10080,43200]);
  const sessions = [5,30,...Array.from({length:30},(_,i) => (i+1)*1440)];
  for(const minute of sessions) {
    const now = minute * 60000;
    g = settle(g, now);
    if(g.plants.textile.wear === 10) g = advance(g,"plantService",now,arg);
    g = advance(g,"plantStart",now,arg);
    g = settle(g,g.plants.textile.ready);
    g = advance(g,"plantSell",g.last,{...arg,qty:g.plants.textile.qty});
    if(checkpoints.has(minute)) {
      t.diagnostic(JSON.stringify({minute, cashAtEndOfVisit:g.cash,sold:g.sold, equity:equity(g)}));
      assert.ok(g.cash > 0 && g.sold >= 18);
      assert.equal(assets(g) - debt(g), equity(g));
    }
  }
  assert.ok(g.maintenance > 0 && g.plants.textile.cycles === sessions.length);
});
test("seven industrial lines coexist with the furniture workshop; capacity and wear are enforced", () => {
  // Reach the gates through wholesale sales over successive market days.
  let g = operator();
  for(let d=1; d<=330; d++) {
    const time=d*DAY;
    g=settle(g,time);
    g=advance(g,"buy",time);
    g=advance(g,"start",time);
    g=settle(g,g.ready);
    g=advance(g,"sell",g.last,10);
  }
  for(const sector of sectorIds) {
    g=advance(g,"plantBuy",g.last,{sector});
    g=advance(g,"plantStart",g.last,{sector});
  }
  g=settle(g,g.last+DAY);
  for(const sector of sectorIds) assert.equal(g.plants[sector].qty,sectors[sector].batch);
  for(let i=0;i<3;i++){
    g=advance(g,"plantStart",g.last,{sector:"textile"});
    g=settle(g,g.plants.textile.ready);
  }
  assert.throws(()=>advance(g,"plantStart",g.last,{sector:"textile"}),/Depoda/);
});

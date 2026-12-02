import test from "node:test";
import assert from "node:assert/strict";
import { initial, advance, due, DAY, validate, equity, assets, debt, upgradeGame } from "../src/workshop.ts";
import { shareQuote } from "../src/exchange.ts";
test("settled share trades reconcile and a round trip costs the spread", () => {
  const opening=initial(0), p=shareQuote("pine",1);
  let g=advance(opening,"shareBuy",0,{symbol:"pine",qty:3,quote:p.ask});
  assert.throws(()=>advance(g,"shareSell",0,{symbol:"pine",qty:4,quote:p.bid}));
  assert.throws(()=>advance(g,"shareBuy",DAY,{symbol:"pine",qty:1,quote:p.ask}));
  for(const qty of [1,2]) g=advance(g,"shareSell",0,{symbol:"pine",qty,quote:p.bid});
  assert.equal(g.cash,opening.cash-3*(p.ask-p.bid)); assert.deepEqual(g.portfolio,{});
  assert.equal(equity(g),assets(g)-debt(g));
});
test("dividends belong to shares held before settlement and cannot be replayed", () => {
  let g=initial(0);
  g=advance(g,"shareBuy",0,{symbol:"pine",qty:2,quote:shareQuote("pine",1).ask});
  const now=6*DAY;
  while(due(g,now)) g=advance(g,due(g,now),now);
  assert.ok(g.dividends>0); assert.equal(due(g,now),undefined);
  const restored=upgradeGame(JSON.parse(JSON.stringify(g)));validate(restored);
  assert.equal(due(restored,now-DAY),undefined);
});

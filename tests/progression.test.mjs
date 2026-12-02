import test from "node:test";
import assert from "node:assert/strict";
import { initial, advance, assets, equity } from "../src/workshop.ts";
test("milestone eligibility, single grant and accounting survive save restoration",()=>{
  let g=initial(0);
  const claim=()=>advance(g,"reward",g.last,{id:"firstSale"});
  assert.throws(claim);
  for(const cmd of ["buy","assign","start"]) g=advance(g,cmd,0);
  g=advance(g,"finish",g.ready);
  g=advance(g,"sell",g.last,10);
  const before=g.cash;
  g=JSON.parse(JSON.stringify(claim()));
  assert.equal(g.cash-before,25000);
  assert.equal(assets(g),equity(g));
  assert.throws(claim);
});

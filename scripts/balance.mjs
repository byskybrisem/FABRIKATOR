// Each seed is a distinct returning player's schedule and trading policy.
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { advance, assets, debt, due, equity, initial, validate, market, day } from "../src/workshop.ts";
import { shareQuote } from "../src/exchange.ts";

const checkpoints = [5, 30, 60, 600, 6000];
const names = ["manufacturer", "saver", "investor", "borrower"];
const result = Object.fromEntries(names.map(name => [name, checkpoints.map(() => ({minCash: Infinity, maxCash: 0, equity: 0, players: 0}))]));
const started = performance.now();
let transitions = 0;
for (let seed = 1; seed <= 10000; seed++) {
  let state = seed;
  function random() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  }
  const born = seed * 997;
  let g = initial(born);
  const role = names[(seed - 1) % names.length];
  function run(cmd, at, arg) {
    g = advance(g, cmd, at, arg);
    transitions++;
  }
  function settle(at) {
    for(let cmd = due(g, at); cmd; cmd = due(g, at)) run(cmd, at);
  }
  run("assign",born); run("buy",born); run("start",born);
  let t = born;
  let check = 0;
  while (check < checkpoints.length) {
    const limit = born + checkpoints[check] * 60000;
    // Frequent early visits, then a few sessions per day.
    t = Math.min(limit, t + Math.ceil((0.2 + random()) * (check < 3 ? 3 : 220) * 60000));
    settle(t);
    const offer = market(g,t);
    const sell = Math.min(g.goods.chair.qty,offer.demand);
    if (sell) run("sell",t,sell);
    if (!g.job && g.workers && g.cash >= 450000 && g.goods.chair.qty < 20) {run("buy",t); run("start",t);}
    if (role === "saver" && g.cash > 2000000 && random() < 0.3) run("deposit",t,500000);
    if (role === "borrower" && g.rev < 10 && !g.loans.length) run("borrow",t,{loan:"isletme",qty:500000});
    if (role === "investor") {
      const prices = shareQuote("pine",day(g,t));
      if ((g.portfolio.pine?.shares ?? 0) >= 5 && random() < 0.35) run("shareSell",t,{symbol:"pine",qty:5,quote:prices.bid});
      else if(g.cash > 2000000 && (g.portfolio.pine?.shares ?? 0)<995) run("shareBuy",t,{symbol:"pine",qty:5,quote:prices.ask});
    }
    assert.equal(assets(g)-debt(g),equity(g));
    validate(g);
    if(t === limit) {
      assert.ok(g.sold >= 10 && g.cash >= 0);
      const row = result[role][check++];
      row.minCash=Math.min(row.minCash,g.cash);
      row.maxCash=Math.max(row.maxCash,g.cash);
      row.equity+=equity(g); row.players++;
    }
  }
}
for (const rows of Object.values(result)) for(const row of rows) {
  row.averageEquity = Math.round(row.equity/row.players);
  delete row.equity;
}
console.log(JSON.stringify({seeds:10000, checkpointsMinutes:checkpoints, transitions, unit:"kuruş", strategies:result,
  elapsedSeconds: Math.round((performance.now()-started)/100)/10, maxRssKiB:process.resourceUsage().maxRSS},null,2));

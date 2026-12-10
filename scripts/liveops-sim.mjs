// LiveOps yapılandırma etkisi simülasyonu: `node scripts/liveops-sim.mjs <config.json> [--seeds=N]`.
// scripts/balance.mjs'in bot oyuncularını (atölye botları + üretim ağı stratejileri) aynı tohumlarla önce
// varsayılan ekonomiyle, sonra verilen yapılandırmayla oynatır ve karşılaştırmalı özet basar. Hızlı bir ön
// kontroldür (tam denge testi `npm run test:balance`); yayın öncesi işaretleri gösterir.
// Etkinlik pencereleri simülasyon süresini kapsayacak şekilde [0, 14 gün] aralığına alınır (özel siparişler yok sayılır).
// `--behaviors`: ek olarak reklam izleyen / özel sipariş teslim eden bot ile 14 günlük karşılaştırma (özel siparişler dahil).
import fs from "node:fs";
import assert from "node:assert/strict";
import { advance, assets, debt, due, equity, initial, validate, market, CAPITAL } from "../src/workshop.ts";
import { validateConfig, DEFAULT_CONFIG, diffConfig, TL } from "../src/liveops/schema.ts";
import { gameCatalog } from "../src/liveops/catalog.ts";
import { setActiveConfig, resetActiveConfig } from "../src/liveops/effective.ts";
import { strategyNames, progressStrategies } from "./sim/strategies.mjs";
import { playSeed, NETWORK_FIRST_SEED, CHECKPOINT_DAYS } from "./sim/network.mjs";
import { LiveBot } from "./liveops-limits.mjs";

const file = process.argv.find((a, i) => i >= 2 && !a.startsWith("--"));
if (!file) {
  console.error("Kullanım: node scripts/liveops-sim.mjs <config.json> [--seeds=N]");
  process.exit(2);
}
const seedsArg = process.argv.find((a) => a.startsWith("--seeds="));
const perRole = seedsArg ? Math.max(1, Number(seedsArg.slice(8))) : 40;
const raw = JSON.parse(fs.readFileSync(file, "utf8"));
const parsed = validateConfig(raw.config ?? raw, gameCatalog());
if (!parsed.ok) {
  console.error("Yapılandırma geçersiz:\n" + parsed.errors.join("\n"));
  process.exit(1);
}
const config = structuredClone(parsed.config);
const DAY14 = 14 * 86_400_000;
for (const e of config.events) {
  e.from = 0;
  e.to = DAY14;
}
const behaviors = process.argv.includes("--behaviors");
const specialOrders = behaviors ? structuredClone(config.orders) : [];
config.orders = [];

const checkpoints = [5, 30, 60, 600, 6000];
const roles = ["manufacturer", "saver", "investor", "borrower"];

/** balance.mjs'in atölye botları (aynı politika), `perRole` tohum/rol. */
function legacy() {
  const rows = roles.map(() => checkpoints.map(() => ({ equity: 0, cash: 0, sold: 0, n: 0 })));
  for (let i = 0; i < perRole * roles.length; i++) {
    const seed = i + 1;
    let state = seed;
    const random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
    const born = seed * 997;
    let g = initial(born);
    const role = (seed - 1) % roles.length;
    const run = (cmd, at, arg) => (g = advance(g, cmd, at, arg));
    const settle = (at) => { for (let c = due(g, at); c; c = due(g, at)) run(c, at); };
    run("assign", born); run("buy", born); run("start", born);
    let t = born, check = 0;
    while (check < checkpoints.length) {
      const limit = born + checkpoints[check] * 60000;
      t = Math.min(limit, t + Math.ceil((0.2 + random()) * (check < 3 ? 3 : 220) * 60000));
      settle(t);
      const offer = market(g, t);
      const sell = Math.min(g.goods.chair.qty, offer.demand);
      if (sell) run("sell", t, sell);
      if (!g.job && g.workers && g.cash >= 450000 && g.goods.chair.qty < 20) { run("buy", t); run("start", t); }
      if (roles[role] === "saver" && g.cash > 2000000 && random() < 0.3) run("deposit", t, 500000);
      assert.equal(assets(g) - debt(g), equity(g));
      validate(g);
      if (t === limit) {
        const r = rows[role][check++];
        r.equity += equity(g); r.cash += g.cash; r.sold += g.sold; r.n++;
      }
    }
  }
  return rows;
}
/** Üretim ağı stratejileri: 3 günlük checkpoint'ler. */
function network() {
  const out = {};
  for (const name of strategyNames) {
    const snaps = [];
    for (let i = 0; i < perRole; i++) {
      const seed = NETWORK_FIRST_SEED + strategyNames.indexOf(name) + i * strategyNames.length;
      snaps.push(playSeed(seed, name).rows);
    }
    out[name] = CHECKPOINT_DAYS.map((d, k) => {
      const mean = (f) => Math.round(snaps.reduce((s, r) => s + f(r[k]), 0) / snaps.length);
      return { day: d, equity: mean((s) => s.equity), cash: mean((s) => s.cash), unlocked: mean((s) => s.unlocked), delivered: mean((s) => s.delivered), lines: mean((s) => s.lines) };
    });
  }
  return out;
}

const play = () => ({ legacy: legacy(), network: network() });
resetActiveConfig();
const base = play();
setActiveConfig(config);
const live = play();
resetActiveConfig();

const tl = (k) => Math.round(k / TL).toLocaleString("tr-TR");
const pct = (a, b) => (a ? (((b - a) / Math.abs(a)) * 100).toFixed(1).replace(/^(\d)/, "+$1") + "%" : "-");
console.log("LiveOps simülasyonu · yapılandırma sürümü " + config.version + " · " + perRole + " tohum/rol\n");
console.log("Değişen alanlar:");
for (const c of diffConfig(DEFAULT_CONFIG, config)) console.log("  " + c.path + ": " + JSON.stringify(c.from) + " -> " + JSON.stringify(c.to));
if (parsed.warnings.length) console.log("Uyarılar:\n  " + parsed.warnings.join("\n  "));
console.log("\nAtölye botları (ortalama özkaynak TL, satış adedi) varsayılan -> yapılandırma:");
roles.forEach((role, ri) =>
  checkpoints.forEach((m, ci) => {
    const a = base.legacy[ri][ci], b = live.legacy[ri][ci];
    console.log("  " + role.padEnd(13) + String(m).padStart(5) + " dk  özkaynak " + tl(a.equity / a.n) + " -> " + tl(b.equity / b.n) + " (" + pct(a.equity, b.equity) + ")  nakit " + pct(a.cash, b.cash) + "  satış " + pct(a.sold, b.sold));
  }),
);
console.log("\nÜretim ağı stratejileri (gün 3): özkaynak TL, kâr TL, açılan tarif, teslim edilen sipariş:");
for (const name of strategyNames) {
  const a = base.network[name].at(-1), b = live.network[name].at(-1);
  console.log("  " + name.padEnd(12) + " özkaynak " + tl(a.equity) + " -> " + tl(b.equity) + " (" + pct(a.equity, b.equity) + ")  kâr " + tl(a.equity - CAPITAL) + " -> " + tl(b.equity - CAPITAL) +
    "  tarif " + a.unlocked + " -> " + b.unlocked + "  teslim " + a.delivered + " -> " + b.delivered + "  nakit " + pct(a.cash, b.cash));
}

if (behaviors) {
  const DAY = 86_400_000;
  const play = (cfg, seed, ads, orders) => {
    const born = seed * 997;
    const c = structuredClone(cfg);
    for (const o of c.orders) { o.from = born; o.to = born + 14 * DAY; }
    setActiveConfig(c);
    const bot = new LiveBot(seed, progressStrategies.expansion, { days: 14, stepMin: 45_000, stepSpan: 30_000 }, { ads, orders });
    bot.runTo(born + 14 * DAY);
    resetActiveConfig();
    return { equity: equity(bot.g), ad: bot.adGrant, orders: bot.specials.length, profit: bot.specials.reduce((a, x) => a + x.profit, 0) };
  };
  const n = Math.min(perRole, 10);
  const sum = (cfg, ads, orders) => { const r = { equity: 0, ad: 0, orders: 0, profit: 0 }; for (let i = 0; i < n; i++) { const x = play(cfg, NETWORK_FIRST_SEED + i, ads, orders); for (const k in r) r[k] += x[k] / n; } return r; };
  const a = sum({ ...DEFAULT_CONFIG, orders: [] }, false, false);
  const b = sum({ ...config, orders: specialOrders }, true, specialOrders.length > 0);
  console.log("\nDavranışlı bot (reklam izler, özel sipariş teslim eder), 14. gün, " + n + " tohum: özkaynak " + tl(a.equity) + " -> " + tl(b.equity) + " (" + pct(a.equity, b.equity) + ")  reklam geliri " + tl(b.ad) + " TL  özel sipariş " + b.orders.toFixed(1) + " adet, net kâr " + tl(b.profit) + " TL");
}

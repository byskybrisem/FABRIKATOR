// v1.2 (main aef476e, kurumsal katman öncesi) kayıtlarını eski kodla gerçek komutlarla üretir.
import { writeFileSync } from "node:fs";
const WT = process.argv[2];
const { advance, due, validate } = await import(WT + "/src/workshop.ts");
const { Player } = await import(WT + "/scripts/sim/player.mjs");
const { progressStrategies } = await import(WT + "/scripts/sim/strategies.mjs").catch(() => ({}));
const strat = await import(WT + "/scripts/sim/strategies.mjs");
const REAL_DAY = 86_400_000;
function dump(g, kind) {
  validate(g);
  const data = JSON.stringify(g);
  return { revision: g.rev, data, log: { revision: g.rev, kind, movement: 0, balance: g.cash, at: g.last }, checkpoint: data };
}
const out = {};
// 1) Ağ oyuncusu: entegre strateji, 12. gün, kalıcı premium + tüketilebilir paket + açık kredi.
{
  const cfg = (strat.progressStrategies ?? strat.strategies).integrated ?? strat.strategies.integrated;
  const p = new Player(40001, cfg, { days: 14 });
  p.runTo(p.born + 12 * REAL_DAY + 3_600_000);
  let g = p.g, t = p.t;
  g = advance(g, "grant", t, { id: "iap:premium_empire", tz: 180 });
  g = advance(g, "grant", t, { id: "iap:cash_750k", tz: 180 });
  try { g = advance(g, "borrow", t, { loan: "isletme", qty: 500000 }); } catch (e) { console.error("borrow", e.message); }
  out.network = dump(g, "borrow");
  console.log("network", g.net.lines.length, "lines", g.cash, Object.keys(g.plants), g.owned, g.loans.length);
}
// 2) Geç oyun: genişleme stratejisi 40. gün; süren ağ işleri ve rezerveli siparişlerle.
{
  const cfg = strat.strategies.expansion;
  const p = new Player(40002, { ...cfg, orders: true }, { days: 42 });
  p.runTo(p.born + 40 * REAL_DAY + 1_800_000);
  const g = p.g;
  out.lategame = dump(g, "netTick");
  console.log("lategame", g.net.lines.length, "lines", g.cash, g.bank, Object.keys(g.plants), g.orders.length, g.net.lines.reduce((s,l)=>s+l.jobs.length,0), "jobs");
}
writeFileSync(process.argv[3], JSON.stringify({ note: "v1.2 (main aef476e, kurumsal katman öncesi) oyun kayıtları; eski kodla gerçek komutlarla (denge botu Player + grant/borrow) üretildi.", saves: out }));

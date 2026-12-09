// Oyun kataloğundan LIVE CONTROL CENTER simülasyon referansını üretir (salt okunur içe aktarım):
//   node scripts/export-econ-ref.mjs            → server/live/src/econ-ref.json yazar
//   node scripts/export-econ-ref.mjs --check    → dosya güncel değilse 1 ile çıkar (yazmaz)
// Çıktı deterministiktir (zaman damgası yok). Tutarlar kuruş, süreler ms.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { items, machines, branchIds } from "../src/production/catalog.ts";
import { materials } from "../src/catalog.ts";

export const OUT = fileURLToPath(new URL("../server/live/src/econ-ref.json", import.meta.url));
// Worker `econ-ref.mjs` içe aktarır (ESLint, JSON içe aktarma özniteliğini ayrıştıramıyor); iki dosya aynı veridir.
export const OUT_MJS = fileURLToPath(new URL("../server/live/src/econ-ref.mjs", import.meta.url));
export const asModule = (text) => "// OTOMATİK ÜRETİLİR: node scripts/export-econ-ref.mjs (econ-ref.json ile aynı veri). Elle düzenlemeyin.\nexport default " + text.trim() + ";\n";

/** Birim maliyeti ham madde kırılımına ayırır: { raws: {hammadde: kuruş}, other: enerji+işçilik+diğer }. */
function costBreakdown(id, memo = new Map()) {
  if (memo.has(id)) return memo.get(id);
  const it = items[id];
  let out;
  if (it.kind === "raw" || !it.recipe) out = it.kind === "raw" ? { raws: { [id]: it.ref }, other: 0 } : { raws: {}, other: it.ref };
  else {
    const r = it.recipe;
    const raws = {};
    let other = (r.energy + r.labor) / r.out;
    for (const input of r.inputs) {
      const b = costBreakdown(input.item, memo);
      for (const [k, v] of Object.entries(b.raws)) raws[k] = (raws[k] ?? 0) + (v * input.qty) / r.out;
      other += (b.other * input.qty) / r.out;
    }
    out = { raws, other };
  }
  memo.set(id, out);
  return out;
}
const r2 = (n) => Math.round(n * 100) / 100;
const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : 0;
};

export function buildRef() {
  const raws = [];
  const products = [];
  const machineList = [];
  for (const it of Object.values(items)) {
    if (it.kind === "raw") {
      raws.push({ id: it.id, branch: it.branch, price: it.ref });
      continue;
    }
    if (it.store === "material") raws.push({ id: it.id, branch: it.branch, price: materials[it.id].price, material: true });
    if (!(it.price > 0)) continue;
    const b = costBreakdown(it.id);
    const rawTotal = Object.values(b.raws).reduce((a, v) => a + v, 0);
    products.push({
      id: it.id,
      branch: it.branch,
      kind: it.kind,
      store: it.store,
      price: it.price,
      freight: it.freight,
      cost: Math.round(rawTotal + b.other),
      costRaws: Object.fromEntries(Object.entries(b.raws).map(([k, v]) => [k, r2(v)])),
      costOther: r2(b.other),
      timeMs: it.recipe ? it.recipe.time : 0,
      out: it.recipe ? it.recipe.out : 1,
      tier: it.recipe ? it.recipe.tier : 0,
      buyable: it.buyable,
      sellable: it.sellable,
      // Tedarik tabanı: ara mamulde engine.partBase, eski atölye malzemesinde liste fiyatı.
      supplyBase: it.buyable ? (it.store === "material" ? materials[it.id].price : Math.max(Math.ceil((it.ref * 115) / 100), Math.ceil((it.price * 105) / 100))) : 0,
    });
  }
  for (const m of Object.values(machines)) machineList.push({ id: m.id, branch: m.branch, price: m.price });
  // Erken oyun saatlik kâr referansı: seviye-1 tarifli, satılabilir ürünlerin tek hatta saatlik kârının medyanı.
  const early = products.filter((p) => p.tier === 1 && p.sellable && p.timeMs > 0).map((p) => ((p.price - p.cost) * p.out * 3_600_000) / p.timeMs);
  return {
    schema: 1,
    branches: branchIds,
    earlyHourlyProfit: Math.round(median(early)),
    items: products,
    raws,
    machines: machineList,
  };
}

if (import.meta.url === "file://" + process.argv[1] || process.argv[1]?.endsWith("export-econ-ref.mjs")) {
  const text = JSON.stringify(buildRef(), null, 1) + "\n";
  if (process.argv.includes("--check")) {
    let cur = "";
    try { cur = readFileSync(OUT, "utf8") + readFileSync(OUT_MJS, "utf8"); } catch { /* yok */ }
    if (cur !== text + asModule(text)) { console.error("econ-ref.json güncel değil: node scripts/export-econ-ref.mjs"); process.exit(1); }
    console.log("econ-ref.json güncel.");
  } else {
    writeFileSync(OUT, text);
    writeFileSync(OUT_MJS, asModule(text));
    console.log("yazıldı:", OUT);
  }
}

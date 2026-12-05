// Üretim ağı ekran mantığı: katalog satırları, arama, süzgeç, sıralama, sayfalama, zincir ve stok listeleri.
import test from "node:test";
import assert from "node:assert/strict";
import { initial } from "../src/workshop.ts";
import { chainOf, items, producibleIds, rawIds, recipeIds, usedBy } from "../src/production/catalog.ts";
import {
  applyFilter,
  buildRows,
  catalogIds,
  CATEGORIES,
  DEFAULT_FILTER,
  flattenChain,
  fold,
  paginate,
  PAGE_SIZE,
  rawList,
  sellChips,
  shortfallFor,
  stockRows,
  supplyBlock,
} from "../src/screens/network.ts";
import { supplyQuote } from "../src/production/engine.ts";

const T0 = 1_700_000_000_000;
const g = initial(T0);
const rows = buildRows(g, T0, 1);
const f = (patch) => applyFilter(rows, { ...DEFAULT_FILTER, ...patch });

test("katalog tüm üretilebilir ürünleri (ağ + atölye + sanayi) ve ham maddeleri listeler", () => {
  assert.equal(rows.length, producibleIds.length + rawIds.length);
  assert.ok(rows.length - rawIds.length >= 100);
  for (const id of ["chair", "table", "shelf", "kumas-topu", "mil-yatagi"]) assert.ok(rows.some((r) => r.id === id), id);
  assert.equal(catalogIds.length, rows.length);
  assert.equal(new Set(rows.map((r) => r.id)).size, rows.length);
});

test("arama Türkçe harfleri katlar ve girdiyi değiştirmez", () => {
  assert.equal(fold("İPLİK Ağı"), "iplik agi");
  assert.equal(fold("Çelik sac"), "celik sac");
  const hits = f({ query: "celik" });
  assert.ok(hits.length > 0);
  assert.ok(hits.every((r) => fold(r.name).includes("celik")));
  assert.equal(f({ query: "zzzz-yok" }).length, 0);
  assert.equal(rows.length, catalogIds.length);
});

test("kol ve kategori süzgeçleri", () => {
  assert.ok(f({ branch: "textile" }).every((r) => r.branch === "textile"));
  assert.ok(f({ category: "raw" }).every((r) => r.kind === "raw"));
  assert.equal(f({ category: "raw" }).length, rawIds.length);
  assert.ok(f({ category: "part" }).every((r) => r.kind === "part"));
  assert.ok(f({ category: "product" }).every((r) => r.kind === "product"));
  assert.ok(f({ category: "ready" }).every((r) => r.status === "ready"));
  assert.ok(f({ category: "locked" }).every((r) => r.status === "locked"));
  assert.ok(f({ category: "ordered" }).every((r) => r.ordered));
  assert.ok(f({ category: "materials" }).every((r) => r.materialsOk));
  assert.equal(f({ category: "all" }).length, rows.length);
  assert.equal(CATEGORIES.length, 8);
  // Başlangıçta yalnız mobilya kolu açıktır: diğer kollar kilitli görünür.
  assert.ok(f({ branch: "automotive", category: "locked" }).length > 0);
});

test("sıralama: ad, kâr/dk, zincir derinliği; ham madde kâr sırasında sonda", () => {
  const byName = f({ sort: "name" }).map((r) => r.name);
  assert.deepEqual(byName, [...byName].sort((a, b) => a.localeCompare(b, "tr-TR")));
  const rate = f({ sort: "perMinute" });
  const firstRaw = rate.findIndex((r) => r.kind === "raw");
  assert.ok(rate.slice(firstRaw).every((r) => r.kind === "raw"));
  const made = rate.slice(0, firstRaw);
  // Erişilebilir ürünler kilitlilerden önce; her grup kendi içinde azalan kâr/dk.
  const firstLocked = made.findIndex((r) => r.status === "locked");
  assert.ok(firstLocked > 0, "başlangıçta mobilya ürünleri üstte");
  assert.ok(made.slice(firstLocked).every((r) => r.status === "locked"));
  for (const group of [made.slice(0, firstLocked), made.slice(firstLocked)])
    for (let i = 1; i < group.length; i++) assert.ok(group[i - 1].perMinute >= group[i].perMinute);
  const profit = f({ sort: "profit" }).filter((r) => r.kind !== "raw" && r.status !== "locked");
  for (let i = 1; i < profit.length; i++) assert.ok(profit[i - 1].profit >= profit[i].profit);
  const depth = f({ sort: "depth" });
  for (let i = 1; i < depth.length; i++) assert.ok(depth[i - 1].depth >= depth[i].depth);
  assert.ok(depth[0].depth > 1);
});

test("sayfalama ilk 25'i verir, kalanı sayar, sınırda taşmaz", () => {
  const list = f({});
  const p0 = paginate(list, 0);
  assert.equal(p0.shown.length, PAGE_SIZE);
  assert.equal(p0.more, list.length - PAGE_SIZE);
  const p1 = paginate(list, 1);
  assert.equal(p1.shown.length, PAGE_SIZE * 2);
  const last = paginate(list, 99);
  assert.equal(last.shown.length, list.length);
  assert.equal(last.more, 0);
  assert.deepEqual(paginate([], 0), { shown: [], more: 0 });
});

test("zincir düzleştirme derinliği keser", () => {
  const deepest = recipeIds.reduce((a, b) => (flattenChain(chainOf(b), 9).length > flattenChain(chainOf(a), 9).length ? b : a));
  const flat = flattenChain(chainOf(deepest), 3);
  assert.ok(flat.length > 0);
  assert.ok(flat.every((r) => r.depth >= 1 && r.depth <= 3));
  assert.ok(flat.filter((r) => r.depth === 1).length === items[deepest].recipe.inputs.length);
  assert.deepEqual(flattenChain(chainOf(rawIds[0])), []);
  assert.ok(usedBy(rawIds[0]).length >= 0);
});

test("satış çipleri: 1, parti ve azami; stok ve talebin küçüğüne kısılır", () => {
  assert.deepEqual(sellChips(100, 40, 8), [1, 8, 40]);
  assert.deepEqual(sellChips(5, 40, 8), [1, 5]);
  assert.deepEqual(sellChips(1, 40, 8), [1]);
  assert.deepEqual(sellChips(0, 40, 8), []);
  assert.deepEqual(sellChips(10, 0, 8), []);
  assert.deepEqual(sellChips(8, 8, 8), [1, 8]);
});

test("tedarik: eksik hesabı, ham madde listesi, depo ve kasa engeli", () => {
  assert.ok(rawList("all").length === rawIds.length);
  assert.ok(rawList("textile").every((id) => items[id].branch === "textile"));
  assert.ok(shortfallFor(g, "tomruk") >= 0);
  const q = supplyQuote("tomruk", "bolge", 10);
  assert.equal(supplyBlock(g, "tomruk", q, 10), null);
  assert.equal(supplyBlock(g, "tomruk", supplyQuote("tomruk", "ithal", 10), 10), "reason");
  assert.equal(supplyBlock({ ...g, cash: 0 }, "tomruk", q, 10), "cash");
  assert.equal(supplyBlock(g, "tomruk", supplyQuote("tomruk", "bolge", 5000), 5000), "space");
});

test("stok listesi değere göre azalır ve boş stok girmez", () => {
  assert.deepEqual(stockRows(g), []);
  const withStock = { ...g, net: { ...g.net, stock: { tomruk: { qty: 10, cost: 1000, reserved: 2, qp: 700 }, tutkal: { qty: 5, cost: 5000, reserved: 0, qp: 350 }, vernik: { qty: 0, cost: 0, reserved: 0, qp: 0 } } } };
  const s = stockRows(withStock);
  assert.deepEqual(s.map((r) => r.id), ["tutkal", "tomruk"]);
  assert.equal(s[1].quality, 70);
  assert.equal(s[1].reserved, 2);
});

test("danışman: boştaki ağ hattı ve satışa hazır nihai ağ ürünü bir sonraki adım olur", async () => {
  const { nextStep } = await import("../src/game/advisor.ts");
  const { advance } = await import("../src/workshop.ts");
  const withLine = advance(g, "lineBuy", T0, { machine: "hizar" });
  assert.equal(nextStep(withLine, T0).key, "netIdle");
  assert.equal(nextStep(withLine, T0).route, "/hatlar");
  // Ara mamul stoğu satış önerisi doğurmaz; nihai ürün doğurur.
  const final = Object.keys(items).find((id) => items[id].store === "net" && items[id].kind === "product");
  const part = Object.keys(items).find((id) => items[id].store === "net" && items[id].kind === "part");
  const stock = (id) => ({ ...g, net: { ...g.net, stock: { [id]: { qty: 3, cost: 300, reserved: 0, qp: 210 } } } });
  assert.notEqual(nextStep(stock(part), T0).key, "netSell");
  assert.equal(nextStep(stock(final), T0).key, "netSell");
  assert.equal(nextStep(stock(final), T0).route, "/kalem?id=" + final);
});

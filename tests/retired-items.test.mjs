// Oyundan kaldırılan ürünler (Suay toka): eski kayıttaki izleri okunurken temizlenir, para kaybolmaz.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { upgradeGame, validate, RETIRED_ITEMS } from "../src/workshop.ts";
import { items } from "../src/production/catalog.ts";

const saves = JSON.parse(readFileSync(new URL("./fixtures/v120-saves.json", import.meta.url), "utf8")).saves;

test("kaldırılan ürünler katalogda yok", () => {
  for (const id of RETIRED_ITEMS) assert.equal(Object.hasOwn(items, id), false, id);
});

for (const [name, fx] of Object.entries(saves))
  test(`Suay toka izi olan eski kayıt okunur (${name})`, () => {
    const base = upgradeGame(JSON.parse(fx.data));
    validate(base);
    const raw = JSON.parse(fx.data);
    raw.net ??= structuredClone(base.net);
    const stockCost = 1745 * 12, wip = 3490, transit = 4200;
    raw.cash -= stockCost + wip + transit;
    raw.net.stock["suay-toka"] = { qty: 12, cost: stockCost, reserved: 0, qp: 12 * 70 };
    raw.net.sales["suay-toka"] = 7;
    raw.net.deliveries.push({ id: "d-suay", item: "suay-toka", supplier: Object.keys({})[0] ?? "x", qty: 12, cost: transit, at: 1 });
    raw.net.lines.push({ id: "l-suay", machine: "metal-pres", tier: 1, mods: {}, wear: 0, frac: 0, runs: 0, item: "suay-toka",
      jobs: [{ item: "suay-toka", lots: 1, start: 1, ready: 2, wip, paid: wip, q: 70, parts: [] }] });
    raw.orders.push({ ...(raw.orders[0] ?? { id: "o", qty: 1, price: 1, shipping: 0, rep: 0, dueDay: 1, reserved: 0, customer: 0 }), id: "o-suay", product: "suay-toka", reserved: 0 });
    raw.offers.push({ ...(raw.offers[0] ?? { qty: 1, price: 1, ceiling: 1, customer: 0 }), product: "suay-toka" });

    const g = upgradeGame(raw);
    assert.equal(g.cash, base.cash, "bağlı para nakde döner");
    assert.equal(JSON.stringify([g.net.stock, g.net.sales, g.net.deliveries, g.orders, g.offers]).includes("suay-toka"), false);
    const line = g.net.lines.find((l) => l.id === "l-suay");
    assert.equal(line.item, "");
    assert.equal(line.jobs.length, 0);
    // Deneme hattını çıkarınca kayıt eskisiyle aynı ve geçerli olmalı.
    g.net.lines = g.net.lines.filter((l) => l.id !== "l-suay");
    validate(g);
    assert.deepEqual(JSON.parse(JSON.stringify(g)), JSON.parse(JSON.stringify(base)));
  });

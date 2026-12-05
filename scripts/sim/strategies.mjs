// Strategy definitions for the production-network balance bots. A strategy is a data object:
// what to buy and in which order (steps), which recipes are eligible and how they rank, where
// inputs come from, and a few behaviour switches. The decision engine lives in player.mjs.
import { machines } from "./model.mjs";

const L = (m) => ({ k: "line", m });
const P = (s) => ({ k: "plant", s });
const T = (m) => ({ k: "tier", m });
const D = () => ({ k: "depot" });

const base = {
  mode: "hybrid", // hybrid: build/buy whichever input route exists; buy: never make parts; make: never buy parts
  rawSupplier: "bolge",
  partSupplier: "bolge",
  rawQty: 100,
  cover: 3, // finished stock target, in days of daily demand
  coverBuy: 3, // raw input purchases, in lots
  minBuy: 0,
  spendFrac: 0.5,
  plants: false,
  orders: false,
  hold: false,
  upgrades: false,
  complete: false,
  maxCopies: 2,
  filter: () => true,
  rank: (r, c) => c.perMin,
  consumes: () => true,
  machineOK: () => true,
  supplierFor(it) {
    return it.kind === "raw" ? this.rawSupplier : this.partSupplier;
  },
};
const make = (o) => ({ ...base, ...o });

export const strategies = {
  // Short cycle, low profit per lot, tier-1 only, fast local supply.
  fast: make({
    name: "fast",
    rawSupplier: "yerel",
    partSupplier: "yerel",
    filter: (r) => r.tier === 1 && r.time <= 60000,
    rank: (r) => -r.time,
    machineOK: (m) => machines[m].branch === "furniture" && machines[m].price <= 11_000_000,
    steps: [L("hizar"), L("panel-presi"), L("ahsap-cnc"), L("hizar")],
  }),
  // Long cycles, high profit per lot, upgrades the line tier early.
  slow: make({
    name: "slow",
    cover: 2,
    filter: (r) => r.time >= 55000 && (r.tier >= 2 || r.time >= 60000),
    rank: (r, c) => c.margin,
    machineOK: (m) => machines[m].branch === "furniture",
    steps: [L("ahsap-cnc"), L("panel-presi"), T("panel-presi"), T("ahsap-cnc"), T("ahsap-cnc"), L("hizar"), L("doseme"), T("doseme"), T("doseme")],
  }),
  // Buys intermediates from suppliers and only builds final assembly lines.
  outsource: make({
    name: "outsource",
    mode: "buy",
    maxCopies: 1,
    machineOK: (m) => ["ahsap-cnc", "doseme", "konfeksiyon", "plastik-montaj", "gida-paket", "kaynak", "elektronik-montaj", "oto-montaj"].includes(m),
    steps: [L("ahsap-cnc"), L("doseme"), P("textile"), L("konfeksiyon"), P("plastics"), L("plastik-montaj"), P("food"), L("gida-paket"), P("metal"), L("kaynak"), P("electronics"), L("elektronik-montaj")],
  }),
  // Makes its own intermediates on its own lines (only material kits may be bought).
  integrated: make({
    name: "integrated",
    mode: "make",
    plants: true,
    steps: [L("hizar"), L("panel-presi"), L("ahsap-cnc"), T("panel-presi"), P("textile"), L("iplik"), L("dokuma"), P("plastics"), L("ekstruder"), L("enjeksiyon"), L("doseme"), P("metal"), L("hadde"), L("metal-pres"), L("torna")],
  }),
  // First goal: speed, capacity and quality upgrades with the shortest payback.
  machine: make({
    name: "machine",
    upgrades: true,
    maxCopies: 1,
    steps: [L("hizar"), L("panel-presi"), L("ahsap-cnc")],
  }),
  // New sector factories and their lines first (a furniture line first: other branches need production experience).
  expansion: make({
    name: "expansion",
    plants: true,
    steps: [L("hizar"), P("textile"), L("iplik"), L("dokuma"), P("plastics"), L("ekstruder"), L("enjeksiyon"), P("food"), L("degirmen"), L("firin"), P("metal"), L("hadde"), L("metal-pres"), P("building"), L("seramik"), L("blok-presi"), P("electronics"), L("pcb"), L("smt"), P("automotive"), L("dokum")],
  }),
  // Takes customer orders: reserve, deliver, produce on demand.
  orders: make({
    name: "orders",
    orders: true,
    cover: 2,
    steps: [L("hizar"), L("panel-presi"), L("ahsap-cnc"), L("doseme")],
  }),
  // Bulk imported raw stock and held finished goods.
  stock: make({
    name: "stock",
    rawSupplier: "ithal",
    rawQty: 500,
    coverBuy: 12,
    minBuy: 300,
    spendFrac: 0.7,
    hold: true,
    cover: 5,
    steps: [L("hizar"), L("panel-presi"), D(), L("ahsap-cnc"), D()],
  }),
};
export const strategyNames = Object.keys(strategies);

/** Progression runs: expansion and integrated, both continuing into the full build-out. */
export const progressStrategies = {
  expansion: { ...strategies.expansion, name: "expansion", complete: true },
  integrated: { ...strategies.integrated, name: "integrated", complete: true },
};

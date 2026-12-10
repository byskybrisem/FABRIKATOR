// Üretim ağı kataloğu: data.ts tablolarından ürün, ham madde ve makine kayıtlarını kurar,
// referans maliyetleri ve fiyatları tariflerden türetir, zincir grafiğini sunar.
// Saf modüldür (React/Expo yok); motor, arayüz, denge simülasyonu ve testler aynı tabloyu okur.
import { catalog as legacyCatalog, materials as legacyMaterials } from "../catalog.ts";
import { sectors } from "../industry.ts";
import { localized } from "../i18n/lazy.ts";
import {
  branchIds,
  branchNames,
  branchRate,
  LEGACY_PLANT_ITEMS,
  MACHINES,
  RAW,
  RECIPES,
  type Branch,
} from "./data.ts";

export { branchIds, branchNames, type Branch } from "./data.ts";

/** Ürünün tutulduğu depo: ağ deposu, eski atölye malzeme/mamul deposu veya sanayi fabrikası. */
export type Store = "net" | "material" | "goods" | "plant";
/** raw: yalnız tedarikçiden alınır · part: ara mamul · product: nihai ürün. */
export type Kind = "raw" | "part" | "product";

export type Machine = {
  id: string;
  branch: Branch;
  name: string;
  /** Satın alma bedeli (kuruş). */
  price: number;
  /** Enerji (kuruş / çalışma saniyesi). */
  power: number;
  /** Vardiya ekibi (kişi). */
  crew: number;
};

export type Input = { item: string; qty: number };
export type Recipe = {
  item: string;
  machine: string;
  /** Gereken hat seviyesi (1–3). */
  tier: number;
  /** Bir partinin çıktısı (adet). */
  out: number;
  /** Seviye-1, geliştirmesiz hatta bir partinin süresi (ms). */
  time: number;
  inputs: Input[];
  /** Bir partinin enerji ve işçilik gideri (kuruş, geliştirmesiz). */
  energy: number;
  labor: number;
};

export type Item = {
  id: string;
  name: string;
  unit: string;
  branch: Branch;
  kind: Kind;
  store: Store;
  /** Depoda kapladığı hacim (birim başına). */
  vol: number;
  /** Görsel ailesi (src/engine/prefabs.ts arketipi) ve ana renk. */
  family: string;
  color: string;
  /** Ağda üretilebiliyorsa tarifi. */
  recipe?: Recipe;
  /**
   * Kendi üretimiyle birim maliyeti (kuruş): girdilerin referans maliyeti + enerji + işçilik.
   * Ham maddede liste fiyatıdır.
   */
  ref: number;
  /** Ortalama toptan satış fiyatı (kuruş/birim, kalite 100). Ham maddede 0. */
  price: number;
  /** Günlük toptancı talebi (birim, gün çarpanından önce). */
  demand: number;
  /** Satış nakliyesi (kuruş/birim). */
  freight: number;
  /** Ağ satış ekranından satılabilir mi (eski ürünler kendi ekranlarında satılır). */
  sellable: boolean;
  /** Tedarikçiden alınabilir mi (eski sanayi ürünleri ve mobilya mamulleri alınamaz). */
  buyable: boolean;
};

const hash = (s: string) => {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h;
};
/** Satış vergisi ve nakliye düşülünce brüt bedelin kalan payı (fiyat türetmede). */
const NET_SHARE = 0.93;
/** Hat seviyesi gerektiren tariflerin kâr hızı çarpanı. */
const TIER_RATE = [0, 1, 1.22, 1.48];
/** İşçi başına işçilik (kuruş/sn): atölye maaşıyla aynı ölçek (450 TL / 300 sn). */
export const LABOR_RATE = 150;

export const machines: Record<string, Machine> = Object.fromEntries(
  MACHINES.map(([id, branch, name, price, power, crew]) => [
    id,
    localized({ id, branch, name, price: price * 100, power, crew }, "name", `names:machine.${id}.name`),
  ]),
);
export const machineIds = MACHINES.map((m) => m[0]);

const parseInputs = (s: string): Input[] =>
  s.split(",").map((pair) => {
    const [item, qty] = pair.split(":");
    return { item, qty: Number(qty) };
  });

function build(): Record<string, Item> {
  const items: Record<string, Item> = {};
  for (const [id, name, unit, branch, price, vol, family, color] of RAW)
    items[id] = {
      id, name, unit, branch, kind: "raw", store: "net", vol, family, color,
      ref: price * 100, price: 0, demand: 0, freight: 0, sellable: false, buyable: true,
    };
  // Eski atölye malzemeleri: liste fiyatıyla tedarik edilir; ağda da üretilebilir (tarif aşağıda).
  for (const id of ["board", "kit"] as const)
    items[id] = {
      id, name: legacyMaterials[id].name, unit: legacyMaterials[id].unit, branch: id === "board" ? "furniture" : "metal",
      kind: "part", store: "material", vol: 1, family: id === "board" ? "plank" : "kitBox", color: id === "board" ? "#c8925a" : "#a98658",
      ref: legacyMaterials[id].price, price: 0, demand: 0, freight: 0, sellable: true, buyable: true,
    };
  for (const [id, info] of Object.entries(LEGACY_PLANT_ITEMS)) {
    const s = sectors[info.sector];
    items[id] = {
      id, name: info.name, unit: info.unit, branch: info.sector, kind: "product", store: "plant", vol: 1,
      family: "", color: "", ref: Math.round((s.inputs + s.energy + s.crew * 18000) / s.batch), price: s.price,
      demand: s.batch * 2, freight: 1500, sellable: false, buyable: false,
    };
  }
  for (const id of ["chair", "table", "shelf"] as const) {
    const r = legacyCatalog[id];
    items[id] = {
      id, name: r.name, unit: "adet", branch: "furniture", kind: "product", store: "goods", vol: 1, family: id, color: "",
      ref: Math.round((r.materials + r.energy + r.packaging) / r.batch), price: r.basePrice,
      demand: Math.round(r.limits.reduce((a, b) => a + b, 0) / r.limits.length), freight: r.shippingPerUnit,
      sellable: false, buyable: false,
    };
  }
  // Tarifli ürünler: önce kayıt, sonra bağımlılık sırasıyla maliyet/fiyat.
  const rows = new Map(RECIPES.map((row) => [row[0], row]));
  for (const [id, name, unit, machine, tier, out, sec, inputs, vol, family, color] of RECIPES) {
    const m = machines[machine];
    if (!m) throw new Error("Tarifte bilinmeyen makine: " + id);
    const recipe: Recipe = {
      item: id, machine, tier, out, time: sec * 1000, inputs: parseInputs(inputs),
      energy: m.power * sec, labor: m.crew * LABOR_RATE * sec,
    };
    const old = items[id];
    if (old && old.store !== "material") throw new Error("Kimlik iki kez tanımlı: " + id);
    items[id] = old
      ? { ...old, recipe }
      : {
          id, name, unit, branch: m.branch, kind: "product", store: "net", vol, family, color, recipe,
          ref: 0, price: 0, demand: 0, freight: 0, sellable: true, buyable: true,
        };
  }
  // Başka bir tarifin girdisi olan tarifli ürün "ara mamul"dür.
  const usedAsInput = new Set(RECIPES.flatMap((row) => parseInputs(row[7]).map((i) => i.item)));
  const state: Record<string, 0 | 1 | 2> = {};
  const visit = (id: string): number => {
    const item = items[id];
    if (!item) throw new Error("Tarif girdisi tanımsız: " + id);
    if (!item.recipe) return item.ref;
    if (state[id] === 2) return item.ref;
    if (state[id] === 1) throw new Error("Üretim zincirinde döngü: " + id);
    state[id] = 1;
    const r = item.recipe;
    const inputCost = r.inputs.reduce((s, i) => s + visit(i.item) * i.qty, 0);
    const batchCost = inputCost + r.energy + r.labor;
    const jitter = 0.86 + ((hash(id) % 1000) / 1000) * 0.28;
    const profit = branchRate[item.branch] * (r.time / 1000) * TIER_RATE[r.tier] * jitter;
    const price = Math.round((batchCost + profit) / NET_SHARE / r.out / 10) * 10;
    const ref = Math.round(batchCost / r.out);
    // Eski atölye malzemesinin liste fiyatı korunur; ağ üretimi bundan ucuzdur (kendi tedarik avantajı).
    const legacy = item.store === "material";
    items[id] = {
      ...item,
      kind: legacy || usedAsInput.has(id) ? "part" : "product",
      ref: legacy ? Math.min(item.ref, ref) : ref,
      price: legacy ? Math.min(price, Math.round(item.ref * 0.8)) : price,
      demand: r.out * (2 + (hash(id + ":d") % 3)),
      freight: Math.max(100, Math.round((price * 2) / 100)),
    };
    state[id] = 2;
    if (!rows.has(id)) throw new Error("Tarif satırı eksik: " + id);
    return items[id].ref;
  };
  for (const id of Object.keys(items)) visit(id);
  // Görünen ad/birim okunduğunda çevrilir (visit içindeki yayılım getter'ı dondurduğundan sonda uygulanır).
  const rawIds = new Set(RAW.map((row) => row[0]));
  const recipeKeys = new Set(RECIPES.map((row) => row[0]));
  for (const id of Object.keys(items)) {
    const it = items[id];
    const ns = rawIds.has(id) ? "raw" : id in LEGACY_PLANT_ITEMS ? "legacy" : recipeKeys.has(id) && it.store === "net" ? "recipe" : "";
    if (ns) {
      localized(it, "name", `names:${ns}.${id}.name`);
      localized(it, "unit", `names:${ns}.${id}.unit`);
    } else if (it.store === "material") {
      // Eski atölye malzemesi: ad/birim eski katalogdan (kendi çevirisi orada) okunur.
      Object.defineProperty(it, "name", { get: () => legacyMaterials[id as "board" | "kit"].name, enumerable: true, configurable: true });
      Object.defineProperty(it, "unit", { get: () => legacyMaterials[id as "board" | "kit"].unit, enumerable: true, configurable: true });
    } else if (it.store === "goods") {
      Object.defineProperty(it, "name", { get: () => legacyCatalog[id as "chair"].name, enumerable: true, configurable: true });
    }
  }
  return items;
}

export const items: Record<string, Item> = build();
export const itemIds = Object.keys(items);
/** Ağ hatlarında üretilebilen ürünler (tarif sırasıyla). */
export const recipeIds = RECIPES.map((row) => row[0]);
/** Üretilebilir ve satılabilir ürünler: ağ tarifleri + atölye mobilyaları + sanayi ürünleri. */
export const producibleIds = [...recipeIds, ...Object.keys(legacyCatalog), ...Object.keys(LEGACY_PLANT_ITEMS)];
export const rawIds = RAW.map((row) => row[0]);
export const isItem = (id: unknown): id is string => typeof id === "string" && Object.hasOwn(items, id);

/** Makinede üretilebilen tarifler. */
export const recipesFor = (machine: string) => recipeIds.filter((id) => items[id].recipe!.machine === machine);
/** Bir ürünü girdi olarak kullanan tarifler (aşağı akış). */
export const usedBy = (id: string) => recipeIds.filter((r) => items[r].recipe!.inputs.some((i) => i.item === id));
/** Kolun makineleri. */
export const machinesOf = (branch: Branch) => machineIds.filter((m) => machines[m].branch === branch);

/** Yukarı akış zinciri: ürün → girdileri → onların girdileri (ağaç, tekrar eden dal kısaltılmaz). */
export type ChainNode = { item: string; qty: number; children: ChainNode[] };
export function chainOf(id: string, qty = 1, depth = 0): ChainNode {
  const r = items[id]?.recipe;
  return {
    item: id,
    qty,
    children: r && depth < 6 ? r.inputs.map((i) => chainOf(i.item, (i.qty * qty) / r.out, depth + 1)) : [],
  };
}
/** Zincirin derinliği (ham madde = 0). */
export function depthOf(id: string): number {
  const r = items[id]?.recipe;
  return r ? 1 + Math.max(...r.inputs.map((i) => depthOf(i.item))) : 0;
}
/** Zincirde gerekli sektörler (kendi kolu dahil). */
export function branchesIn(id: string, acc = new Set<Branch>()): Set<Branch> {
  const it = items[id];
  if (!it) return acc;
  acc.add(it.branch);
  for (const i of it.recipe?.inputs ?? []) if (items[i.item].recipe) branchesIn(i.item, acc);
  return acc;
}

export const branchName = (b: Branch) => branchNames[b];
export const branchOrder = (b: Branch) => branchIds.indexOf(b);

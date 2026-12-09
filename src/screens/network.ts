// Üretim ağı ekranlarının saf mantığı (React yok): katalog satırları, arama, süzme, sıralama,
// sayfalama, zincir düzleştirme ve depo listeleri. Ekranlar yalnız bunu çizer; testler doğrudan okur.
import type { Game } from "../workshop.ts";
import { branchIds, chainOf, depthOf, items, producibleIds, rawIds, usedBy, type Branch, type ChainNode, type Kind } from "../production/catalog.ts";
import {
  BASE_QUALITY,
  depotCapacity,
  depotUsed,
  estimate,
  haveOf,
  itemStatus,
  MAX_DELIVERIES,
  netMarket,
  netOf,
  qualityBps,
  TAX_PERCENT,
  type ItemStatus,
  type SupplierId,
} from "../production/engine.ts";
import type { Tone } from "../design/tokens.ts";
import { intlLocale } from "../i18n/core.ts";

export const PAGE_SIZE = 25;
export const CATEGORIES = ["all", "ready", "part", "product", "raw", "locked", "ordered", "materials"] as const;
export type Category = (typeof CATEGORIES)[number];
export const SORTS = ["perMinute", "profit", "name", "depth"] as const;
export type SortKey = (typeof SORTS)[number];

export type CatalogFilter = { query: string; branch: Branch | "all"; category: Category; sort: SortKey };
export const DEFAULT_FILTER: CatalogFilter = { query: "", branch: "all", category: "all", sort: "perMinute" };

export type CatalogRow = {
  id: string;
  name: string;
  unit: string;
  branch: Branch;
  kind: Kind;
  status: ItemStatus;
  /** Bir partinin tahmini kârı ve dakikalık kârı (kuruş); ham maddede 0. */
  profit: number;
  perMinute: number;
  stock: number;
  depth: number;
  ordered: boolean;
  /** Bir partilik girdiler eldeki stokla tam mı. */
  materialsOk: boolean;
  /** Arama için katlanmış ad. */
  key: string;
};

/** Türkçe harfleri katlar (İ/ı/ş/ğ/ü/ö/ç → i/i/s/g/u/o/c) ve küçültür: "ışık" aramasında "isik" da bulunur. */
export function fold(s: string): string {
  return s
    .replace(/İ/g, "i")
    .replace(/I/g, "i")
    .toLowerCase()
    .replace(/ı/g, "i")
    .replace(/ş/g, "s")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/â/g, "a")
    .replace(/î/g, "i")
    .replace(/û/g, "u")
    .replace(/²/g, "2")
    .trim();
}

/** Katalogda listelenen ürünler: ağ tarifleri, atölye ve sanayi hattı ürünleri, ham maddeler. */
export const catalogIds: string[] = [...producibleIds, ...rawIds];

export function buildRows(g: Game, now: number, today: number): CatalogRow[] {
  const orderedIds = new Set(g.orders.map((o) => o.product));
  const lines = netOf(g).lines;
  return catalogIds.map((id) => {
    const it = items[id];
    const st = itemStatus(g, id, now);
    let profit = 0,
      perMinute = 0;
    if (it.recipe) {
      const line = st.line ? (lines.find((l) => l.id === st.line) ?? null) : null;
      const e = estimate(g, id, today, line);
      profit = e.profit;
      perMinute = e.perMinute;
    }
    return {
      id,
      name: it.name,
      unit: it.unit,
      branch: it.branch,
      kind: it.kind,
      status: st.status,
      profit,
      perMinute,
      stock: haveOf(g, id),
      depth: depthOf(id),
      ordered: orderedIds.has(id),
      materialsOk: !!it.recipe && it.recipe.inputs.every((i) => haveOf(g, i.item) >= i.qty),
      key: fold(it.name),
    };
  });
}

const inCategory = (r: CatalogRow, c: Category) => {
  switch (c) {
    case "all":
      return true;
    case "ready":
      return r.status === "ready";
    case "part":
      return r.kind === "part";
    case "product":
      return r.kind === "product";
    case "raw":
      return r.kind === "raw";
    case "locked":
      return r.status === "locked";
    case "ordered":
      return r.ordered;
    case "materials":
      return r.materialsOk;
  }
};

const byName = (a: CatalogRow, b: CatalogRow) => a.name.localeCompare(b.name, intlLocale());
/** Kâr sıralaması: önce erişilebilir ürünler, sonra kilitliler, en sonda ham maddeler (kâr yok). */
const rateGroup = (r: CatalogRow) => (r.kind === "raw" ? 2 : r.status === "locked" ? 1 : 0);
const byRate = (key: "perMinute" | "profit") => (a: CatalogRow, b: CatalogRow) => rateGroup(a) - rateGroup(b) || b[key] - a[key] || byName(a, b);
const SORTERS: Record<SortKey, (a: CatalogRow, b: CatalogRow) => number> = {
  perMinute: byRate("perMinute"),
  profit: byRate("profit"),
  name: byName,
  depth: (a, b) => b.depth - a.depth || byName(a, b),
};

/** Arama + kol + kategori süzgeci ve sıralama. Girdi dizisini değiştirmez. */
export function applyFilter(rows: CatalogRow[], f: CatalogFilter): CatalogRow[] {
  const q = fold(f.query);
  const out = rows.filter((r) => (f.branch === "all" || r.branch === f.branch) && inCategory(r, f.category) && (!q || r.key.includes(q)));
  return out.sort(SORTERS[f.sort]);
}

/** İlk `(page+1) × size` kayıt ve kalan sayısı. */
export function paginate<T>(rows: T[], page: number, size = PAGE_SIZE): { shown: T[]; more: number } {
  const end = Math.max(1, page + 1) * size;
  return { shown: rows.slice(0, end), more: Math.max(0, rows.length - end) };
}

export const STATUS_TONE: Record<ItemStatus, Tone> = {
  ready: "good",
  raw: "neutral",
  legacy: "neutral",
  locked: "neutral",
  noLine: "accent",
  tier: "accent",
  busy: "tech",
  noMaterial: "bad",
  noCash: "bad",
  noSpace: "bad",
};

export const branchList: Branch[] = branchIds;

/** Zinciri düz listeye çevirir: {item, qty, depth}; `maxDepth` seviyesinden derini keser. */
export function flattenChain(node: ChainNode, maxDepth = 3): { item: string; qty: number; depth: number; cut: boolean }[] {
  const out: { item: string; qty: number; depth: number; cut: boolean }[] = [];
  const walk = (n: ChainNode, depth: number) => {
    for (const c of n.children) {
      out.push({ item: c.item, qty: c.qty, depth, cut: depth >= maxDepth && c.children.length > 0 });
      if (depth < maxDepth) walk(c, depth + 1);
    }
  };
  walk(node, 1);
  return out;
}
export const chainRows = (id: string, maxDepth = 3) => flattenChain(chainOf(id), maxDepth);

/** Satış miktarı çipleri: 1, parti çıktısı ve azami (stok ve günlük talebin küçüğü). Tekrarsız, artan. */
export function sellChips(have: number, demand: number, batch: number): number[] {
  const max = Math.max(0, Math.min(have, demand));
  if (max < 1) return [];
  return [...new Set([1, batch, max].map((v) => Math.min(max, Math.max(1, Math.floor(v)))))].sort((a, b) => a - b);
}

/** Satış tahmini (motorun netSell hesabı: vergi %5, birim nakliye). */
export function sellQuote(g: Game, id: string, qty: number, today: number) {
  const it = items[id];
  const m = netMarket(g, id, today);
  const unit = it.store === "net" ? m.price : Math.round((m.base * qualityBps(BASE_QUALITY)) / 10_000);
  const gross = unit * qty;
  const tax = Math.round((gross * TAX_PERCENT) / 100);
  const freight = it.freight * qty;
  return { unit, gross, tax, freight, net: gross - tax - freight, demand: m.demand, have: haveOf(g, id) };
}

/** Bir ürünün tüketicileri için bir partilik en büyük eksik (tedarik ekranı "ihtiyaç" çipi). */
export function shortfallFor(g: Game, id: string): number {
  let need = 0;
  for (const r of usedBy(id)) {
    const i = items[r].recipe!.inputs.find((x) => x.item === id)!;
    need = Math.max(need, i.qty - haveOf(g, id));
  }
  return Math.max(0, Math.ceil(need));
}

export type StockRow = { id: string; name: string; qty: number; reserved: number; quality: number; value: number };
/** Ağ deposu stok listesi (değere göre azalan). */
export function stockRows(g: Game): StockRow[] {
  return Object.entries(netOf(g).stock)
    .filter(([id, s]) => items[id] && (s.qty > 0 || s.reserved > 0))
    .map(([id, s]) => ({
      id,
      name: items[id].name,
      qty: s.qty,
      reserved: s.reserved,
      quality: s.qty ? Math.round(s.qp / s.qty) : BASE_QUALITY,
      value: s.cost,
    }))
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name, intlLocale()));
}

/** Ham madde listesi (tedarik ekranı), isteğe bağlı kolla süzülür. */
export const rawList = (branch: Branch | "all") => rawIds.filter((id) => branch === "all" || items[id].branch === branch);

/** Tedarik satın alma engeli: "reason" (tedarikçi nedeni), "transit" (yol dolu), "space", "cash"; yoksa null. */
export type SupplyBlock = "reason" | "transit" | "space" | "cash";
export function supplyBlock(g: Game, id: string, quote: { total: number; reason: string }, qty: number): SupplyBlock | null {
  const n = netOf(g);
  if (quote.reason) return "reason";
  if (n.deliveries.length >= MAX_DELIVERIES) return "transit";
  const vol = items[id].store === "net" ? items[id].vol * qty : 0;
  if (depotUsed(n) + vol > depotCapacity(n)) return "space";
  if (g.cash < quote.total) return "cash";
  return null;
}

export type { SupplierId };

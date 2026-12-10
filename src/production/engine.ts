// Üretim ağı motoru: hatlar, kuyruklar, tedarik, depo ve satış. Saf ve deterministik: aynı kayıt
// ve aynı zaman aynı sonucu verir. Tutarlar kuruş, süreler milisaniyedir.
// Muhasebe kuralı: malzeme, enerji ve işçilik kuyruğa alınınca yarı mamul (iş) değerine geçer,
// iş bitince stok maliyetine, satılınca satılan malın maliyetine yazılır. Yoldaki tedarik peşin
// ödenmiş varlıktır. Hat, geliştirme ve depo bedeli makine yatırımıdır. Böylece
// varlıklar − borçlar = özkaynak eşitliği her adımda korunur (workshop.ts validate).
import type { Game } from "../workshop.ts";
import type { UsedInfo } from "../activities/types.ts";
import { USED_SERVICE_DIV, BOOST_WEAR_PCT } from "../activities/data.ts";
import { hash32, unit } from "../empire/macro.ts";
import type { Plant, Sector } from "../industry.ts";
import { machineBps, priceBps, rawCostBps, rawCostNeutral, scaleMoney, scaleTime, timeBps, upkeepBps } from "../liveops/effective.ts";
import { items, machines, machineIds, branchIds, branchNames, type Branch, type Item, type Recipe } from "./catalog.ts";

export const MODULES = ["speed", "size", "power", "yield", "quality", "care"] as const;
export type ModuleId = (typeof MODULES)[number];
export const MODULE_INFO: Record<ModuleId, { name: string; effect: string }> = {
  speed: { name: "Hız", effect: "Parti süresi kısalır (seviye başına %20 daha hızlı)." },
  size: { name: "Kapasite", effect: "Aynı anda işlenen parti sayısı artar." },
  power: { name: "Enerji verimi", effect: "Enerji gideri seviye başına %15 düşer." },
  yield: { name: "Fire kontrolü", effect: "Hatalı ürün oranı düşer." },
  quality: { name: "Kalite", effect: "Ürün kalitesi ve satış fiyatı artar." },
  care: { name: "Bakım sistemi", effect: "Aşınma ve bakım gideri azalır." },
};
/** Geliştirme bedeli: makine fiyatının bu payı (seviye 1, 2, 3). */
const MODULE_COST = [25, 50, 100];
/** Hat seviyesi bedeli: makine fiyatının yüzdesi (seviye 2, 3). */
const TIER_COST = [0, 0, 150, 300];
/**
 * İlerleme: bir kolda ilk ağ hattı, sanayi fabrikasına ek olarak bu kadar toplam üretim
 * deneyimi (bütün hatlarda tamamlanan parti) ister. Kollar sırayla açılır; ücretsiz oyuncu
 * bütün kollara yaklaşık 3–6 ayda ulaşır (qa/progression.json).
 */
export const BRANCH_EXP: Record<Branch, number> = {
  furniture: 0, textile: 600, plastics: 2_000, food: 4_500, metal: 9_000, building: 18_000, electronics: 32_000, automotive: 55_000,
};
/** Hat seviyesi için o hatta tamamlanmış parti (makine öğrenme eğrisi): seviye 2, 3. */
export const TIER_RUNS = [0, 0, 120, 400];
/** Aynı koldaki her ek hat makine fiyatını bu yüzde kadar artırır (1. hat %100, 6. hat %400). */
export const LINE_STEP = 60;
export const MAX_MODULE = 3;
export const MAX_TIER = 3;
export const MAX_LINES_PER_BRANCH = 6;
export const MAX_LINES = 32;
export const QUEUE_MAX = 4;
export const MAX_DELIVERIES = 8;
/** Aşınma (binde): 900 üstünde yeni iş alınmaz, 1000 tavandır. */
export const WEAR_STOP = 900;
export const WEAR_MAX = 1000;
/** Çevrimdışı ilerleme sınırı: kapalı geçen süreden en çok bu kadarı üretime sayılır. */
export const OFFLINE_CAP = 8 * 60 * 60 * 1000;
/** Depo kapasitesi (hacim) ve seviye bedelleri (kuruş). */
export const DEPOT_CAPACITY = [2000, 4000, 7000, 11000, 16000, 24000];
export const DEPOT_PRICE = [0, 4_000_000, 12_000_000, 30_000_000, 70_000_000, 150_000_000];
/** Tedarikçiden gelen ve eski depolardan çekilen malın varsayılan kalitesi. */
export const BASE_QUALITY = 70;
export const TAX_PERCENT = 5;
/** Toptancı günlük fiyat ve talep döngüsü (yüzde). */
const PRICE_CYCLE = [100, 105, 96, 110, 99];
const DEMAND_CYCLE = [80, 120, 100, 140, 90];

export type SupplierId = "yerel" | "bolge" | "ithal";
export type Supplier = {
  name: string;
  note: string;
  /** Teslim süresi (ms). */
  lead: number;
  /** Ham madde fiyat çarpanı (yüzde); ara mamulde null = satmaz. */
  raw: number;
  part: number | null;
  /** En az sipariş (birim). */
  min: number;
  /** Gecikme olasılığı (yüzde) ve gecikme süresi. */
  risk: number;
  delay: number;
};
export const SUPPLIERS: Record<SupplierId, Supplier> = {
  yerel: { name: "Yerel toptancı", note: "Hızlı teslim, yüksek fiyat.", lead: 20_000, raw: 115, part: 115, min: 1, risk: 0, delay: 0 },
  bolge: { name: "Bölge distribütörü", note: "Liste fiyatı, orta teslim süresi.", lead: 150_000, raw: 100, part: 100, min: 1, risk: 0, delay: 0 },
  ithal: { name: "Toplu ithalat", note: "En ucuz, uzun ve bazen gecikmeli teslim; yalnız ham madde.", lead: 600_000, raw: 85, part: null, min: 100, risk: 15, delay: 300_000 },
};
export const supplierIds = Object.keys(SUPPLIERS) as SupplierId[];
/** Bu adetten itibaren ham maddede %5 toplu alım indirimi. */
export const BULK_QTY = 500;

export type NetGoods = { qty: number; cost: number; reserved: number; qp: number };
/** Kuyruktaki iş. `parts`: [kimlik, adet, maliyet, kalite puanı] (iptalde aynen iade). */
export type Job = { item: string; lots: number; start: number; ready: number; wip: number; paid: number; q: number; parts: [string, number, number, number][] };
export type Line = {
  id: string;
  machine: string;
  tier: number;
  mods: Record<ModuleId, number>;
  /** Aşınma (binde). */
  wear: number;
  /** Fire birikimi (onbinde): kesirli fire kaybolmaz, deterministik birikir. */
  frac: number;
  /** Tamamlanan parti sayısı. */
  runs: number;
  /** Son üretilen ürün (görsel ve geri dönüş tahmini). */
  item: string;
  jobs: Job[];
  /** İkinci el hat bilgisi (yeni hatlarda yok). */
  used?: UsedInfo;
};
export type Delivery = { id: string; item: string; qty: number; cost: number; at: number; supplier: SupplierId };
export type Net = {
  stock: Record<string, NetGoods>;
  lines: Line[];
  deliveries: Delivery[];
  depot: number;
  /** Bugün toptancıya satılan (ürün bazında); `saleDay` değişince sıfırlanır. */
  sales: Record<string, number>;
  saleDay: number;
  seq: number;
  /** Üretilen sağlam ürün ve fire toplamı (istatistik). */
  made: number;
  scrap: number;
};

export const emptyNet = (): Net => ({ stock: {}, lines: [], deliveries: [], depot: 0, sales: {}, saleDay: 1, seq: 0, made: 0, scrap: 0 });
export function cloneNet(n: Net): Net {
  return {
    ...n,
    stock: Object.fromEntries(Object.entries(n.stock).map(([k, v]) => [k, { ...v }])),
    lines: n.lines.map((l) => ({ ...l, ...(l.used ? { used: { ...l.used } } : {}), mods: { ...l.mods }, jobs: l.jobs.map((j) => ({ ...j, parts: j.parts.map((p) => [...p] as Job["parts"][number]) })) })),
    deliveries: n.deliveries.map((d) => ({ ...d })),
    sales: { ...n.sales },
  };
}
const noMods = (): Record<ModuleId, number> => ({ speed: 0, size: 0, power: 0, yield: 0, quality: 0, care: 0 });
export type LineOpts = { wear?: number; tier?: number; mods?: Partial<Record<ModuleId, number>>; used?: UsedInfo };
/** Yeni hat kurar (`lineBuy` ve ikinci el pazarı aynı yolu kullanır); `n.seq` artar ve hat eklenir. */
export function makeLine(n: Net, machine: string, opts: LineOpts = {}): Line {
  n.seq++;
  const l: Line = { id: "L" + n.seq, machine, tier: opts.tier ?? 1, mods: { ...noMods(), ...opts.mods }, wear: opts.wear ?? 0, frac: 0, runs: 0, item: "", jobs: [] };
  if (opts.used) l.used = { ...opts.used };
  n.lines.push(l);
  return l;
}

// ── Durum yardımcıları ───────────────────────────────────────────────────────────

export const netOf = (g: Game): Net => (g as Game & { net?: Net }).net ?? emptyNet();
/** Ağın varlık değeri: depo maliyeti + yarı mamul + yoldaki peşin ödenmiş tedarik. */
export function netValue(n: Net) {
  let v = 0;
  for (const s of Object.values(n.stock)) v += s.cost;
  for (const l of n.lines) for (const j of l.jobs) v += j.wip;
  for (const d of n.deliveries) v += d.cost;
  return v;
}
export const netWip = (n: Net) => n.lines.reduce((s, l) => s + l.jobs.reduce((a, j) => a + j.wip, 0), 0);
export const transitValue = (n: Net) => n.deliveries.reduce((s, d) => s + d.cost, 0);
export const depotCapacity = (n: Net) => DEPOT_CAPACITY[n.depot] ?? DEPOT_CAPACITY[0];
const volOf = (id: string, qty: number) => (items[id]?.store === "net" ? items[id].vol * qty : 0);
/** Kullanılan depo hacmi: stok + yoldaki tedarik + kuyruktaki işlerin çıktısı (yer ayrılır). */
export function depotUsed(n: Net) {
  let v = 0;
  for (const [id, s] of Object.entries(n.stock)) v += volOf(id, s.qty);
  for (const d of n.deliveries) v += volOf(d.item, d.qty);
  for (const l of n.lines) for (const j of l.jobs) v += volOf(j.item, items[j.item].recipe!.out * j.lots);
  return v;
}
export const branchOwned = (g: Game, b: Branch) => b === "furniture" || !!g.plants?.[b as Sector];
export const branchLines = (n: Net, b: Branch) => n.lines.filter((l) => machines[l.machine].branch === b);

/** Hat performansı (geliştirme, seviye ve aşınmaya göre). */
export function lineStats(l: Pick<Line, "tier" | "mods" | "wear">) {
  const wearSlow = l.wear > 500 ? (l.wear - 500) / 2000 : 0;
  const speed = (1 + 0.2 * l.mods.speed + 0.1 * (l.tier - 1)) * (1 - wearSlow);
  const parallel = 1 + l.mods.size;
  return {
    speed,
    parallel,
    maxLots: parallel * 2,
    /** Enerji çarpanı (onbinde). */
    energyBps: 10_000 - 1500 * l.mods.power,
    quality: Math.max(40, Math.min(100, 58 + 8 * l.tier + 6 * l.mods.quality - Math.floor(l.wear / 50))),
    care: l.mods.care,
  };
}
export const scrapBps = (l: Pick<Line, "tier" | "mods" | "wear">, r: Recipe) =>
  Math.max(50, 300 + 100 * (r.tier - 1) - 80 * l.mods.yield + Math.floor(l.wear / 4));
export const wearPerLot = (l: Pick<Line, "mods">, r: Recipe) => Math.round(((20 + 10 * (r.tier - 1)) * (4 - l.mods.care)) / 4);
/** Parti süresi; etkin süre çarpanı yalnız bu çağrının zamanında planlanan işe uygulanır (kayıtlı işler değişmez). */
export const jobTime = (l: Pick<Line, "tier" | "mods" | "wear">, r: Recipe, lots: number, now: number = Date.now()) => {
  const s = lineStats(l);
  return scaleTime(Math.ceil((r.time * Math.ceil(lots / s.parallel)) / s.speed), timeBps(machines[r.machine].branch, now));
};
export const jobEnergy = (l: Pick<Line, "tier" | "mods" | "wear">, r: Recipe, lots: number) =>
  Math.round((r.energy * lots * lineStats(l).energyBps) / 10_000);
/** Denetim takviyesi (energyUntil) etkinken enerji gideri %10 düşer. */
export const boostEnergy = (g: Game, energy: number, now: number) =>
  now < g.act.boosts.energyUntil ? Math.round((energy * 90) / 100) : energy;
export const jobLabor = (r: Recipe, lots: number) => r.labor * lots;
/** Bakım bedeli: aşınma × makine enerjisi; bakım sistemi seviye başına %20 indirir. */
export const serviceCost = (l: Line) => {
  const base = Math.round((l.wear * machines[l.machine].power * 2 * (5 - l.mods.care)) / 5);
  if (!l.used) return scaleMoney(base, upkeepBps());
  const extra = l.used.defect === "hydraulic" ? 150 : 100;
  return scaleMoney(Math.round((base * (1 + l.used.risk / USED_SERVICE_DIV) * extra) / 100), upkeepBps());
};
/** Üretim deneyimi: bütün hatlarda tamamlanan parti sayısı (azalmaz; hat satılamaz). */
export const experience = (n: Net) => n.lines.reduce((s, l) => s + l.runs, 0);
/** Bu koldaki sıradaki hattın bedeli. */
export const linePrice = (n: Net, machine: string) =>
  scaleMoney(Math.round((machines[machine].price * (100 + LINE_STEP * branchLines(n, machines[machine].branch).length)) / 100), machineBps(machine));
/** Kol ağ üretimine açık mı: fabrika (mobilya hariç) ve deneyim eşiği. */
export const branchOpen = (g: Game, b: Branch) => branchOwned(g, b) && experience(netOf(g)) >= BRANCH_EXP[b];
/** Kol kilidinin nedeni; açıksa "". */
export function branchBlock(g: Game, b: Branch): string {
  if (!branchOwned(g, b)) return branchNames[b] + " fabrikasını önce sanayi bölgesinden alın.";
  const have = experience(netOf(g));
  if (have < BRANCH_EXP[b]) return branchNames[b] + " hatları için " + BRANCH_EXP[b] + " parti üretim deneyimi gerekir (şu an " + have + ").";
  return "";
}
/** Hat kurma engeli; yoksa "". Motor (`lineBuy`), arayüz ve denge botları aynı kuralı kullanır. */
export function lineBuyBlock(g: Game, machine: string): string {
  const m = machines[machine];
  if (!m) return "Makine seçin.";
  const n = netOf(g);
  const b = branchBlock(g, m.branch);
  if (b) return b;
  if (branchLines(n, m.branch).length >= MAX_LINES_PER_BRANCH || n.lines.length >= MAX_LINES) return "Bu fabrikada yeni hat için yer yok.";
  if (g.cash < linePrice(n, machine)) return "Makine yatırımı için kasa yetersiz.";
  return "";
}
/** Hat seviyesi engeli (deneyim); yoksa "". Kasa ayrıca denetlenir. */
export const tierBlock = (l: Line) =>
  l.tier >= MAX_TIER ? "Hat en yüksek seviyede." : l.runs < TIER_RUNS[l.tier + 1] ? "Seviye " + (l.tier + 1) + " için bu hatta " + TIER_RUNS[l.tier + 1] + " parti deneyimi gerekir (şu an " + l.runs + ")." : "";
export const tierCost = (l: Line) => (l.tier >= MAX_TIER ? 0 : Math.round((machines[l.machine].price * TIER_COST[l.tier + 1]) / 100));
export const moduleCost = (l: Line, m: ModuleId) =>
  l.mods[m] >= MAX_MODULE ? 0 : Math.round((machines[l.machine].price * MODULE_COST[l.mods[m]]) / 100);
/** Kuyruktaki işler bitince ulaşılacak aşınma. */
export const projectedWear = (l: Line) => l.jobs.reduce((w, j) => w + wearPerLot(l, items[j.item].recipe!) * j.lots, l.wear);
/** Hattın sıradaki boş anı (kuyruk sonu). */
export const lineFreeAt = (l: Line, now: number) => Math.max(now, l.jobs.length ? l.jobs[l.jobs.length - 1].ready : 0);
export const activeJob = (l: Line, now: number) => l.jobs.find((j) => j.start <= now && j.ready > now) ?? null;

// ── Depolar ──────────────────────────────────────────────────────────────────

/** Kullanılabilir (siparişe ayrılmamış, iş için çekilebilir) miktar. */
export function haveOf(g: Game, id: string): number {
  const it = items[id];
  if (!it) return 0;
  switch (it.store) {
    case "net": {
      const s = netOf(g).stock[id];
      return s ? s.qty - s.reserved : 0;
    }
    case "material":
      return g.materials[id as "board" | "kit"].qty;
    case "goods":
      return g.goods[id as "chair"].qty - g.goods[id as "chair"].reserved;
    case "plant":
      return g.plants[it.branch as Sector]?.qty ?? 0;
  }
}
/** Ortalama birim maliyet (stok yoksa referans maliyet). */
export function unitCostOf(g: Game, id: string): number {
  const it = items[id];
  const s = it.store === "net" ? netOf(g).stock[id] : it.store === "material" ? g.materials[id as "board"] : it.store === "goods" ? g.goods[id as "chair"] : g.plants[it.branch as Sector];
  return s && s.qty ? s.cost / s.qty : it.ref;
}
/** Ortalama kalite (0–100). */
export const qualityOf = (g: Game, id: string) => {
  const s = netOf(g).stock[id];
  return s && s.qty ? Math.round(s.qp / s.qty) : BASE_QUALITY;
};
/** Stoktan düşer; maliyet ve kalite puanı orantılı ayrılır. Ayrılmış stok çekilemez. */
function take(g: Game & { net: Net }, id: string, qty: number): { cost: number; qp: number } {
  const it = items[id];
  if (haveOf(g, id) < qty) throw new Error(it.name + " stoğu yetersiz.");
  if (it.store === "net") {
    const s = g.net.stock[id];
    const cost = Math.round((s.cost * qty) / s.qty);
    const qp = Math.round((s.qp * qty) / s.qty);
    s.qty -= qty;
    s.cost -= cost;
    s.qp -= qp;
    if (!s.qty && !s.reserved) delete g.net.stock[id];
    return { cost, qp };
  }
  if (it.store === "plant") {
    const key = it.branch as Sector;
    const p: Plant = { ...g.plants[key]! };
    const cost = Math.round((p.cost * qty) / p.qty);
    p.qty -= qty;
    p.cost -= cost;
    g.plants[key] = p;
    return { cost, qp: BASE_QUALITY * qty };
  }
  const s = it.store === "material" ? g.materials[id as "board"] : g.goods[id as "chair"];
  const cost = Math.round((s.cost * qty) / s.qty);
  s.qty -= qty;
  s.cost -= cost;
  return { cost, qp: BASE_QUALITY * qty };
}
function put(g: Game & { net: Net }, id: string, qty: number, cost: number, qp: number) {
  const it = items[id];
  if (it.store === "net") {
    const s = (g.net.stock[id] ??= { qty: 0, cost: 0, reserved: 0, qp: 0 });
    s.qty += qty;
    s.cost += cost;
    s.qp += qp;
  } else if (it.store === "material") {
    const s = g.materials[id as "board"];
    s.qty += qty;
    s.cost += cost;
  } else throw new Error("Bu ürün ağ deposuna alınamaz.");
}
/**
 * Sipariş için ayrılabilir mal kaydı (atölye mamulü veya ağ stoğu). Ağ kaydı yoksa boş kayıt
 * döner (yazılabilir). Eski mobilya ürünlerinde atölye mamul deposu kullanılır.
 */
export function goodsRef(g: Game, id: string): NetGoods | Game["goods"]["chair"] {
  if (items[id]?.store === "goods") return g.goods[id as "chair"];
  const n = (g as Game & { net: Net }).net;
  return (n.stock[id] ??= { qty: 0, cost: 0, reserved: 0, qp: 0 });
}
/** Sipariş teslimiyle stoktan çıkış: ayrılmış miktar ve kalite puanı birlikte düşer. */
export function shipGoods(g: Game, id: string, qty: number) {
  const s = goodsRef(g, id);
  const basis = Math.round((s.cost * qty) / s.qty);
  if ("qp" in s) s.qp -= Math.round((s.qp * qty) / s.qty);
  s.cost -= basis;
  s.qty -= qty;
  s.reserved -= qty;
  if (items[id]?.store === "net" && !s.qty && !s.reserved) delete (g as Game & { net: Net }).net.stock[id];
  return basis;
}
/** Siparişlik ürün mü (atölye mobilyası veya ağ deposundaki satılabilir ürün). */
export const orderable = (id: unknown) =>
  typeof id === "string" && Object.hasOwn(items, id) && (items[id].store === "goods" || (items[id].store === "net" && items[id].sellable));

// ── Piyasa ───────────────────────────────────────────────────────────────────

const hash = (s: string) => {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h;
};
/** Kalite fiyat çarpanı (onbinde): kalite 100 → tam fiyat, 60 → %90. */
export const qualityBps = (q: number) => Math.round(((300 + q) * 10_000) / 400);
export function netMarket(g: Game, id: string, today: number, now: number = Date.now()) {
  const it = items[id];
  const slot = (today + (hash(id) % 5)) % 5;
  const n = netOf(g);
  const taken = n.saleDay === today ? (n.sales[id] ?? 0) : 0;
  const base = Math.round((scaleMoney(it.price, priceBps(id, it.branch, now)) * PRICE_CYCLE[slot]) / 100);
  const quality = qualityOf(g, id);
  return {
    base,
    quality,
    price: Math.round((base * qualityBps(quality)) / 10_000),
    demand: Math.max(0, Math.round((it.demand * DEMAND_CYCLE[slot]) / 100) - taken),
    trend: PRICE_CYCLE[slot] - 100,
  };
}

// ── Tedarik ──────────────────────────────────────────────────────────────────

/** Ara mamulün tedarik baz fiyatı: kendi üretim maliyetinin ve satış fiyatının belirgin üstünde. */
/** Ara mamul tedarik tabanı: kendi maliyetinin ve satış fiyatının üstünde (tedarik malı kalite 70: al-sat zarar). */
export const partBase = (it: Item, now: number = Date.now()) =>
  Math.max(Math.ceil((refAt(it.id, now) * 115) / 100), Math.ceil((scaleMoney(it.price, priceBps(it.id, it.branch, now)) * 105) / 100));
/**
 * Etkin hammadde çarpanlarıyla kendi üretim maliyeti: tedarik tabanı bu değerin ve etkin satış fiyatının
 * üstünde kalır (al-sat arbitrajı yok). Çarpan yoksa tablodaki `ref` aynen döner.
 */
export function refAt(id: string, now: number, depth = 0): number {
  const it = items[id];
  if (rawCostNeutral(now) || depth > 8) return it.ref;
  if (it.kind === "raw") return scaleMoney(it.ref, rawCostBps(id, now, it.branch));
  if (!it.recipe || it.store === "material") return scaleMoney(it.ref, rawCostBps(id, now, it.branch));
  const r = it.recipe;
  return Math.round((r.inputs.reduce((s, i) => s + refAt(i.item, now, depth + 1) * i.qty, 0) + r.energy + r.labor) / r.out);
}
export function supplyQuote(id: string, supplier: SupplierId, qty: number, now: number = Date.now()) {
  const it = items[id],
    s = SUPPLIERS[supplier];
  const legacy = it?.store === "material";
  const mul = !it || !it.buyable ? null : it.kind === "raw" || legacy ? s.raw : s.part;
  const base = !it
    ? 0
    : it.kind === "raw"
      ? scaleMoney(it.ref, rawCostBps(id, now, it.branch))
      : legacy
        ? scaleMoney(legacyList(id), rawCostBps(id, now, "furniture"))
        : partBase(it, now);
  const bulk = it?.kind === "raw" && qty >= BULK_QTY ? 95 : 100;
  const unit = mul === null ? 0 : Math.ceil((base * mul * bulk) / 10_000);
  const reason =
    mul === null
      ? s.name + " bu ürünü satmıyor."
      : !Number.isSafeInteger(qty) || qty < s.min
        ? s.name + " en az " + s.min + " birim satar."
        : qty > 5000
          ? "Tek siparişte en çok 5000 birim."
          : "";
  return { unit, total: unit * (Number.isSafeInteger(qty) ? qty : 0), lead: s.lead, bulk: bulk < 100, reason };
}
const legacyList = (id: string) => (id === "board" ? 15000 : 10000);
/** En ucuz uygun tedarikçi (arayüz önerisi). */
export function bestSupplier(id: string, qty: number): SupplierId | null {
  let best: SupplierId | null = null;
  for (const s of supplierIds) {
    const q = supplyQuote(id, s, qty);
    if (!q.reason && (!best || q.unit < supplyQuote(id, best, qty).unit)) best = s;
  }
  return best;
}
/** Deterministik gecikme: sipariş kimliği ve tedarikçi riskinden. */
const delayed = (id: string, s: Supplier) => s.risk > 0 && hash(id) % 100 < s.risk;

// ── İş planı (motor ve arayüz aynı kuralları kullanır) ─────────────────────────

export type Fix = { label: string; route: string };
export type Plan = {
  ok: boolean;
  reason: string;
  fix?: Fix;
  time: number;
  energy: number;
  labor: number;
  material: number;
  units: number;
  start: number;
  ready: number;
  inputs: { item: string; need: number; have: number }[];
};
export const ROUTE = {
  industry: "/sanayi",
  lines: "/hatlar",
  supply: (id: string) => "/tedarik?item=" + id,
  item: (id: string) => "/kalem?id=" + id,
  depot: "/tedarik",
};
export function planJob(g: Game, lineId: string | undefined, id: string, lots: number, now: number): Plan {
  const n = netOf(g);
  const it = items[id];
  const r = it?.recipe;
  const empty: Plan = { ok: false, reason: "", time: 0, energy: 0, labor: 0, material: 0, units: 0, start: now, ready: now, inputs: [] };
  if (!r) return { ...empty, reason: "Bu ürün üretim hattında üretilmez." };
  const inputs = r.inputs.map((i) => ({ item: i.item, need: i.qty * Math.max(1, lots), have: haveOf(g, i.item) }));
  const l = n.lines.find((x) => x.id === lineId);
  if (!l || l.machine !== r.machine) return { ...empty, inputs, reason: machines[r.machine].name + " hattı seçin." };
  const s = lineStats(l);
  const material = inputs.reduce((sum, i) => sum + Math.round(unitCostOf(g, i.item) * i.need), 0);
  const time = jobTime(l, r, lots, Math.max(now, g.last)),
    energy = boostEnergy(g, jobEnergy(l, r, lots), Math.max(now, g.last)),
    labor = jobLabor(r, lots);
  const start = lineFreeAt(l, Math.max(now, g.last));
  const plan: Plan = { ...empty, time, energy, labor, material, units: r.out * lots, start, ready: start + time, inputs };
  const missing = inputs.find((i) => i.have < i.need);
  const fail = (reason: string, fix?: Fix): Plan => ({ ...plan, ok: false, reason, fix });
  if (l.tier < r.tier) return fail("Hat seviyesi " + r.tier + " gerekli.", { label: "Hattı geliştir", route: ROUTE.lines });
  if (!Number.isSafeInteger(lots) || lots < 1 || lots > s.maxLots) return fail("Bu hat bir işte en çok " + s.maxLots + " parti alır.");
  if (l.jobs.length >= QUEUE_MAX) return fail("Kuyruk dolu (" + QUEUE_MAX + " iş).", { label: "Hatları gör", route: ROUTE.lines });
  if (projectedWear(l) >= WEAR_STOP) return fail("Makine bakım bekliyor.", { label: "Bakım yap", route: ROUTE.lines });
  if (missing)
    return fail(items[missing.item].name + " eksik: " + (missing.need - missing.have) + " " + items[missing.item].unit, {
      label: items[missing.item].recipe ? "Üret veya satın al" : "Satın al",
      route: ROUTE.supply(missing.item),
    });
  if (depotUsed(n) - inputs.reduce((v, i) => v + volOf(i.item, i.need), 0) + volOf(id, r.out * lots) > depotCapacity(n))
    return fail("Depoda yer yok.", { label: "Depoyu büyüt", route: ROUTE.depot });
  if (g.cash < energy + labor) return fail("Enerji ve işçilik için kasa yetersiz.", { label: "Satış yap", route: ROUTE.item(id) });
  return { ...plan, ok: true };
}

/** Ürünü üretebilecek en uygun hat (boş/kısa kuyruklu, yeterli seviyeli). */
export function bestLine(g: Game, id: string, now: number): Line | null {
  const r = items[id]?.recipe;
  if (!r) return null;
  const fit = netOf(g).lines.filter((l) => l.machine === r.machine && l.tier >= r.tier && l.jobs.length < QUEUE_MAX && projectedWear(l) < WEAR_STOP);
  fit.sort((a, b) => lineFreeAt(a, now) - lineFreeAt(b, now));
  return fit[0] ?? null;
}

export type ItemStatus = "locked" | "noLine" | "tier" | "ready" | "noMaterial" | "noCash" | "noSpace" | "busy" | "legacy" | "raw";
/** Ürünün üretilebilirlik durumu ve çözümü (arayüz ve danışman). */
export function itemStatus(g: Game, id: string, now: number): { status: ItemStatus; reason: string; fix?: Fix; line?: string } {
  const it = items[id];
  if (!it.recipe) return it.kind === "raw" ? { status: "raw", reason: "Ham madde: tedarikçiden alınır.", fix: { label: "Satın al", route: ROUTE.supply(id) } } : { status: "legacy", reason: "Kendi hattında üretilir." };
  const r = it.recipe;
  const m = machines[r.machine];
  if (!branchOwned(g, m.branch))
    return { status: "locked", reason: branchNames[m.branch] + " fabrikası gerekli.", fix: { label: "Sanayi bölgesi", route: ROUTE.industry } };
  const own0 = netOf(g).lines.some((l) => l.machine === r.machine);
  if (!own0 && !branchOpen(g, m.branch)) return { status: "locked", reason: branchBlock(g, m.branch), fix: { label: "Hatları gör", route: ROUTE.lines } };
  const own = netOf(g).lines.filter((l) => l.machine === r.machine);
  if (!own.length) return { status: "noLine", reason: m.name + " hattı kurun.", fix: { label: "Hat kur", route: ROUTE.lines } };
  if (!own.some((l) => l.tier >= r.tier))
    return { status: "tier", reason: m.name + " hattı seviye " + r.tier + " olmalı.", fix: { label: "Hattı geliştir", route: ROUTE.lines } };
  const l = bestLine(g, id, now);
  if (!l) return { status: "busy", reason: "Uygun hatların kuyruğu dolu veya bakım bekliyor.", fix: { label: "Hatları gör", route: ROUTE.lines } };
  const p = planJob(g, l.id, id, 1, now);
  if (p.ok) return { status: "ready", reason: "Üretime hazır.", line: l.id };
  const status: ItemStatus = p.reason.includes("eksik") ? "noMaterial" : p.reason.includes("kasa") ? "noCash" : p.reason.includes("Depo") ? "noSpace" : "busy";
  return { status, reason: p.reason, fix: p.fix, line: l.id };
}

/**
 * Bir partinin tahmini ekonomisi: girdiler eldeki stok maliyetiyle (yoksa kendi üretim
 * maliyetiyle), gelir bugünkü fiyat ve hat kalitesiyle.
 */
export function estimate(g: Game, id: string, today: number, line?: Line | null) {
  const it = items[id],
    r = it.recipe!;
  const l = line ?? { tier: r.tier, mods: noMods(), wear: 0 };
  const lots = 1;
  const material = r.inputs.reduce((s, i) => s + Math.round(unitCostOf(g, i.item) * i.qty), 0);
  const energy = boostEnergy(g, jobEnergy(l, r, lots), g.last),
    labor = jobLabor(r, lots),
    time = jobTime(l, r, lots, g.last);
  const m = netMarket(g, id, today, g.last);
  const units = r.out - Math.floor((r.out * scrapBps(l, r)) / 10_000);
  const quality = Math.round(lineStats(l).quality * 0.7 + BASE_QUALITY * 0.3);
  const unit = Math.round((m.base * qualityBps(quality)) / 10_000);
  const gross = unit * units;
  const net = gross - Math.round((gross * TAX_PERCENT) / 100) - it.freight * units;
  const cost = material + energy + labor;
  const profit = net - cost;
  return { material, energy, labor, cost, time, units, unit, gross, net, profit, perMinute: Math.round((profit * 60_000) / time), quality };
}

// ── Komutlar ─────────────────────────────────────────────────────────────────

function need(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error(message);
}
type G = Game & { net: Net };
const findLine = (g: G, id?: string) => {
  const l = g.net.lines.find((x) => x.id === id);
  need(l, "Hat bulunamadı.");
  return l;
};

/** Kapalı geçen süre çevrimdışı sınırını aşınca kalan işler o kadar ertelenir (üretim durmuş sayılır). */
export function shiftOffline(n: Net, last: number, now: number) {
  const gap = now - last - OFFLINE_CAP;
  if (gap <= 0) return;
  const edge = last + OFFLINE_CAP;
  for (const l of n.lines)
    for (const j of l.jobs)
      if (j.ready > edge) {
        j.start += gap;
        j.ready += gap;
      }
}
/** Bekleyen otomatik ağ işi var mı (biten iş veya gelen tedarik)? */
export function netDue(g: Game, now: number) {
  const n = netOf(g);
  const t = Math.min(Math.max(now, g.last), g.last + OFFLINE_CAP);
  return n.lines.some((l) => l.jobs.some((j) => j.ready <= t)) || n.deliveries.some((d) => d.at <= Math.max(now, g.last));
}

/** Biten işleri depoya, gelen tedariği depoya alır. Hiçbir şey bitmediyse sessizce döner. */
export function netTick(g: G) {
  const now = g.last;
  const n = g.net;
  for (const l of n.lines) {
    while (l.jobs.length && l.jobs[0].ready <= now) {
      const j = l.jobs.shift()!;
      const r = items[j.item].recipe!;
      const units = r.out * j.lots;
      const total = units * scrapBps(l, r) + l.frac;
      const lost = Math.min(units, Math.floor(total / 10_000));
      l.frac = total % 10_000;
      const good = units - lost;
      let quality = Math.round(lineStats(l).quality * 0.7 + j.q * 0.3);
      if (now < g.act.boosts.qualityUntil) quality = Math.max(quality, Math.min(100, quality + 3));
      if (good > 0) put(g, j.item, good, j.wip, good * quality);
      else g.writeoffs += j.wip;
      const u = l.used;
      const boost = now < g.act.boosts.wearUntil;
      let add = 0, fault = false;
      if (!u && !boost) add = wearPerLot(l, r) * j.lots;
      else {
        const lotId = hash32(...[...l.id].map((c) => c.charCodeAt(0)));
        const risk = u ? Math.min(10_000, u.risk + (u.defect === "electric" ? 150 : 0)) : 0;
        for (let i = 0; i < j.lots; i++) {
          let w = wearPerLot(l, r);
          if (u) {
            if (u.life <= 0) w *= 2;
            if (u.defect === "bearing") w = Math.round(w * 1.5);
            u.life = Math.max(0, u.life - 1);
          }
          if (boost) w = Math.round((w * BOOST_WEAR_PCT) / 100);
          add += w;
          if (u && unit(g.born, lotId, l.runs + i) * 10_000 < risk) fault = true;
        }
      }
      l.wear = Math.min(WEAR_MAX, l.wear + add);
      if (fault) l.wear = Math.max(l.wear, WEAR_STOP);
      l.runs += j.lots;
      l.item = j.item;
      n.made += good;
      n.scrap += lost;
    }
  }
  const keep: Delivery[] = [];
  for (const d of n.deliveries) {
    if (d.at > now) {
      keep.push(d);
      continue;
    }
    put(g, d.item, d.qty, d.cost, d.qty * BASE_QUALITY);
  }
  n.deliveries = keep;
}

export type NetArg = { item?: string; line?: string; machine?: string; module?: ModuleId | "tier"; supplier?: SupplierId; qty?: number };
export type NetCommand = "lineBuy" | "lineUpgrade" | "lineService" | "lineQueue" | "lineCancel" | "supply" | "netSell" | "depotUpgrade" | "netTick";
export const NET_COMMANDS: NetCommand[] = ["lineBuy", "lineUpgrade", "lineService", "lineQueue", "lineCancel", "supply", "netSell", "depotUpgrade", "netTick"];

export function netCommand(g: G, cmd: NetCommand, a: NetArg, today: number) {
  const now = g.last;
  const n = g.net;
  const { qty = 1 } = a;
  switch (cmd) {
    case "netTick":
      netTick(g);
      return;
    case "lineBuy": {
      const m = machines[a.machine ?? ""];
      const block = lineBuyBlock(g, a.machine ?? "");
      need(!block, block);
      const price = linePrice(n, m.id);
      g.cash -= price;
      g.investment += price;
      makeLine(n, m.id);
      return;
    }
    case "lineUpgrade": {
      const l = findLine(g, a.line);
      need(!l.jobs.length, "Geliştirme için hattın kuyruğu boş olmalı.");
      if (a.module === "tier") need(!tierBlock(l), tierBlock(l));
      const cost = a.module === "tier" ? tierCost(l) : a.module && Object.hasOwn(MODULE_INFO, a.module) ? moduleCost(l, a.module) : 0;
      need(cost > 0, "Bu geliştirme yapılamıyor.");
      need(g.cash >= cost, "Geliştirme için kasa yetersiz.");
      g.cash -= cost;
      g.investment += cost;
      if (a.module === "tier") l.tier++;
      else l.mods[a.module as ModuleId]++;
      return;
    }
    case "lineService": {
      const l = findLine(g, a.line);
      const cost = serviceCost(l);
      need(!l.jobs.length && l.wear > 0, "Bakım için hat boş ve aşınmış olmalı.");
      need(g.cash >= cost, "Bakım için kasa yetersiz.");
      g.cash -= cost;
      g.maintenance += cost;
      l.wear = 0;
      return;
    }
    case "lineQueue": {
      const id = a.item ?? "";
      need(items[id]?.recipe, "Ürün seçin.");
      const p = planJob(g, a.line, id, qty, now);
      need(p.ok, p.reason || "Üretim başlatılamıyor.");
      const l = findLine(g, a.line);
      const parts: Job["parts"] = [];
      let material = 0,
        qp = 0,
        units = 0;
      for (const i of p.inputs) {
        const got = take(g, i.item, i.need);
        parts.push([i.item, i.need, got.cost, got.qp]);
        material += got.cost;
        qp += got.qp;
        units += i.need;
      }
      const paid = p.energy + p.labor;
      g.cash -= paid;
      l.jobs.push({ item: id, lots: qty, start: p.start, ready: p.ready, wip: material + paid, paid, q: units ? Math.round(qp / units) : BASE_QUALITY, parts });
      return;
    }
    case "lineCancel": {
      // Yalnız başlamamış son iş iptal edilir: malzeme kalitesi ve maliyetiyle depoya, gider kasaya döner.
      const l = findLine(g, a.line);
      const j = l.jobs[l.jobs.length - 1];
      need(j && j.start > now, "Başlamış iş iptal edilemez.");
      l.jobs.pop();
      for (const [item, q, cost, points] of j.parts) {
        if (items[item].store === "plant") {
          const key = items[item].branch as Sector;
          g.plants[key] = { ...g.plants[key]!, qty: g.plants[key]!.qty + q, cost: g.plants[key]!.cost + cost };
        } else if (items[item].store === "goods") {
          const s = g.goods[item as "chair"];
          s.qty += q;
          s.cost += cost;
        } else put(g, item, q, cost, points);
      }
      g.cash += j.paid;
      return;
    }
    case "supply": {
      const id = a.item ?? "";
      need(isKnown(id), "Ürün seçin.");
      const supplier = a.supplier ?? "bolge";
      need(Object.hasOwn(SUPPLIERS, supplier), "Tedarikçi seçin.");
      const q = supplyQuote(id, supplier, qty, now);
      need(!q.reason, q.reason);
      need(n.deliveries.length < MAX_DELIVERIES, "Aynı anda en çok " + MAX_DELIVERIES + " tedarik yolda olabilir.");
      need(depotUsed(n) + volOf(id, qty) <= depotCapacity(n), "Depoda yer yok. Depoyu büyütün veya stok satın.");
      need(g.cash >= q.total, "Tedarik için kasa yetersiz.");
      n.seq++;
      const did = "T" + n.seq;
      const s = SUPPLIERS[supplier];
      g.cash -= q.total;
      n.deliveries.push({ id: did, item: id, qty, cost: q.total, supplier, at: now + s.lead + (delayed(did + ":" + g.born, s) ? s.delay : 0) });
      return;
    }
    case "netSell": {
      const id = a.item ?? "";
      need(isKnown(id) && items[id].sellable, "Bu ürün buradan satılmaz.");
      if (n.saleDay !== today) {
        n.saleDay = today;
        n.sales = {};
      }
      const m = netMarket(g, id, today, now);
      need(Number.isSafeInteger(qty) && qty >= 1 && qty <= haveOf(g, id) && qty <= m.demand, "Satış için stok veya günlük talep yetersiz.");
      const unit = items[id].store === "net" ? m.price : Math.round((m.base * qualityBps(BASE_QUALITY)) / 10_000);
      const { cost } = take(g, id, qty);
      const gross = unit * qty,
        tax = Math.round((gross * TAX_PERCENT) / 100),
        freight = items[id].freight * qty;
      g.cash += gross - tax - freight;
      g.income += gross;
      g.tax += tax;
      g.freight += freight;
      g.cogs += cost;
      g.sold += qty;
      n.sales[id] = (n.sales[id] ?? 0) + qty;
      return;
    }
    case "depotUpgrade": {
      const next = n.depot + 1;
      need(next < DEPOT_CAPACITY.length, "Depo en büyük seviyede.");
      need(g.cash >= DEPOT_PRICE[next], "Depo genişletmesi için kasa yetersiz.");
      g.cash -= DEPOT_PRICE[next];
      g.investment += DEPOT_PRICE[next];
      n.depot = next;
      return;
    }
  }
}
const isKnown = (id: string) => Object.hasOwn(items, id);

/** Teklif üretimi için: oyuncunun şu an üretebildiği satılabilir ağ ürünleri. */
export function makeable(g: Game): string[] {
  const n = (g as Game & { net?: Net }).net;
  if (!n?.lines.length) return [];
  const best = new Map<string, number>();
  for (const l of n.lines) best.set(l.machine, Math.max(best.get(l.machine) ?? 0, l.tier));
  return Object.keys(items).filter((id) => {
    const it = items[id];
    return it.recipe && it.store === "net" && it.sellable && (best.get(it.recipe.machine) ?? 0) >= it.recipe.tier;
  });
}

// ── Kayıt doğrulaması ─────────────────────────────────────────────────────────

const int = (v: unknown) => Number.isSafeInteger(v) && (v as number) >= 0;
/** `reserved`: siparişlerin ürün bazında ayırdığı toplam (yalnız ağ ürünleri). */
export function validateNet(g: Game, reserved: Record<string, number>) {
  const n = (g as Game & { net?: Net }).net;
  const bad = (): never => {
    throw new Error("Üretim ağı kaydı tutarsız.");
  };
  if (!n || typeof n !== "object" || Array.isArray(n)) bad();
  const nn = n as Net;
  for (const k of ["depot", "saleDay", "seq", "made", "scrap"] as const) if (!int(nn[k])) bad();
  if (nn.depot >= DEPOT_CAPACITY.length || !nn.stock || typeof nn.stock !== "object" || !nn.sales || typeof nn.sales !== "object") bad();
  if (!Array.isArray(nn.lines) || !Array.isArray(nn.deliveries) || nn.lines.length > MAX_LINES || nn.deliveries.length > MAX_DELIVERIES) bad();
  for (const [id, s] of Object.entries(nn.stock)) {
    if (!isKnown(id) || items[id].store !== "net" || !s || ![s.qty, s.cost, s.reserved, s.qp].every(int)) bad();
    if (!!s.qty !== !!s.cost || s.reserved > s.qty || s.qp < 40 * s.qty || s.qp > 100 * s.qty || (reserved[id] ?? 0) !== s.reserved) bad();
  }
  for (const [id, r] of Object.entries(reserved)) if (r && (nn.stock[id]?.reserved ?? 0) !== r) bad();
  for (const [id, v] of Object.entries(nn.sales)) if (!isKnown(id) || !int(v)) bad();
  const ids = new Set<string>();
  const perBranch: Record<string, number> = {};
  for (const l of nn.lines) {
    if (!l || typeof l.id !== "string" || ids.has(l.id) || !Object.hasOwn(machines, l.machine)) bad();
    ids.add(l.id);
    const b = machines[l.machine].branch;
    perBranch[b] = (perBranch[b] ?? 0) + 1;
    if (!branchOwned(g, b) || perBranch[b] > MAX_LINES_PER_BRANCH) bad();
    if (![l.tier, l.wear, l.frac, l.runs].every(int) || l.tier < 1 || l.tier > MAX_TIER || l.wear > WEAR_MAX || l.frac >= 10_000) bad();
    if (!l.mods || MODULES.some((m) => !int(l.mods[m]) || l.mods[m] > MAX_MODULE)) bad();
    if (l.used !== undefined && (!l.used || !["A", "B", "C", "D"].includes(l.used.grade) || ![l.used.risk, l.used.life].every(int) || l.used.risk > 10_000 || (l.used.defect !== undefined && !["bearing", "hydraulic", "electric"].includes(l.used.defect)))) bad();
    if (typeof l.item !== "string" || (l.item && !items[l.item]?.recipe)) bad();
    if (!Array.isArray(l.jobs) || l.jobs.length > QUEUE_MAX) bad();
    let prev = 0;
    for (const j of l.jobs) {
      const r = items[j?.item]?.recipe;
      if (!r || r.machine !== l.machine || r.tier > l.tier) bad();
      if (![j.lots, j.start, j.ready, j.wip, j.paid, j.q].every(int) || j.lots < 1 || j.lots > 2 * (1 + l.mods.size) || j.ready <= j.start || j.start < prev) bad();
      if (j.q > 100 || !Array.isArray(j.parts) || j.parts.length !== r!.inputs.length) bad();
      let sum = j.paid;
      j.parts.forEach((p, i) => {
        if (!Array.isArray(p) || p[0] !== r!.inputs[i].item || p[1] !== r!.inputs[i].qty * j.lots || !int(p[2]) || !int(p[3])) bad();
        sum += p[2];
      });
      if (sum !== j.wip) bad();
      prev = j.ready;
    }
  }
  for (const d of nn.deliveries) {
    if (!d || typeof d.id !== "string" || !isKnown(d.item) || !items[d.item].buyable || !Object.hasOwn(SUPPLIERS, d.supplier)) bad();
    if (![d.qty, d.cost, d.at].every(int) || d.qty < 1 || d.cost < 1) bad();
  }
  if (depotUsed(nn) > depotCapacity(nn)) bad();
}

// ── Arayüz için özet ─────────────────────────────────────────────────────────

/** Makine geliştirmesinin etkisi ve tahmini geri dönüşü (son üretilen ürün üzerinden). */
export function upgradeQuote(g: Game, lineId: string, module: ModuleId | "tier", today: number) {
  const l = netOf(g).lines.find((x) => x.id === lineId);
  if (!l) return null;
  const cost = module === "tier" ? tierCost(l) : moduleCost(l, module);
  const after: Line = { ...l, mods: { ...l.mods }, tier: l.tier };
  if (module === "tier") after.tier = Math.min(MAX_TIER, l.tier + 1);
  else after.mods[module] = Math.min(MAX_MODULE, l.mods[module] + 1);
  const id = l.item || Object.keys(items).find((k) => items[k].recipe?.machine === l.machine && items[k].recipe!.tier <= l.tier) || "";
  if (!id) return { cost, gainPerHour: 0, payback: 0, before: lineStats(l), after: lineStats(after), item: "" };
  const rate = (x: Line) => {
    const s = lineStats(x);
    const e = estimate(g, id, today, x);
    // Tam kapasite: paralel partiler aynı sürede biter.
    return (e.profit * s.parallel * 3_600_000) / jobTime(x, items[id].recipe!, s.parallel);
  };
  const gainPerHour = Math.max(0, Math.round(rate(after) - rate(l)));
  return {
    cost,
    gainPerHour,
    /** Geri dönüş süresi (dakika, sürekli çalışırsa); 0 = hesaplanamaz/kazanç yok. */
    payback: gainPerHour > 0 ? Math.ceil((cost / gainPerHour) * 60) : 0,
    before: lineStats(l),
    after: lineStats(after),
    item: id,
  };
}

/** Sektör özetleri (sanayi ve hat ekranları). */
export function branchSummary(g: Game) {
  const n = netOf(g);
  return branchIds.map((b) => ({
    branch: b,
    name: branchNames[b],
    owned: branchOwned(g, b),
    open: branchOpen(g, b),
    block: branchBlock(g, b),
    exp: BRANCH_EXP[b],
    lines: branchLines(n, b).length,
    machines: machineIds.filter((m) => machines[m].branch === b),
  }));
}

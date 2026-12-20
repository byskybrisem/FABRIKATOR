import { milestones, rewardTotal, type Milestone } from "./milestones.ts";
import { applyGrant, rollRewards, scaleSpan, speedBps, validateRewards } from "./monetization/grant.ts";
import { initialRewards, type Rewards } from "./monetization/rewards.ts";
import type { Entitlement } from "./monetization/catalog.ts";
import { intlLocale } from "./i18n/core.ts";
import { namesCorp as nc } from "./i18n/namesCorp.ts";
import { issuers, symbols, shareQuote, bookValue, floatShares, validateHoldings, type Portfolio, type SymbolId } from "./exchange.ts";
import { sectors, sectorIds, emptyPlant, capacity, industryMarket, batchCost, shiftTime, plantPrice, researchCost, serviceCost, industrialValue, validatePlants, type Industries, type Sector } from "./industry.ts";
import { activeOrders, priceBps, rawCostBps, scaleMoney, scaleTime, timeBps } from "./liveops/effective.ts";
import {
  cloneNet,
  emptyNet,
  goodsRef,
  haveOf,
  makeable,
  NET_COMMANDS,
  netCommand,
  netDue,
  netMarket,
  netOf,
  netValue,
  orderable,
  shiftOffline,
  shipGoods,
  validateNet,
  type Net,
  type NetArg,
  type NetCommand,
} from "./production/engine.ts";
import { items } from "./production/catalog.ts";
import { CORP_COMMANDS, type Corp, type CorpArg, type CorpCommand } from "./empire/types.ts";
import { cloneCorp, corpAssets, corpOf, corpProfit, corpSeed, emptyCorp, setLedger, upgradeCorp, validateCorp } from "./empire/state.ts";
import { corpDue } from "./empire/tick.ts";
import { corpCommand } from "./empire/commands.ts";
import { macro } from "./empire/macro.ts";
import type { Act } from "./activities/types.ts";
import { cloneAct, emptyAct, upgradeAct, validateAct } from "./activities/state.ts";
import { ACT_COMMANDS, actCommand, actDue, type ActCommand } from "./activities/commands.ts";
import { mulDiv } from "./empire/money.ts";
import { cloneLux, emptyLux, luxBuy, luxProfit, luxRentDays, luxSell, luxValue, offerPerk, validLux, type Lux } from "./lifestyle.ts";
import { lifestyle as lx } from "./i18n/lifestyle.ts";
import {
  BM_MAX_LOTS, BM_PRICE_MULT, PREMIUM_PERCENT, RAID_HEAT_AFTER, addBrand, avgStars, batchStars, brandGain, brandOf, brandOfferBoost,
  brandTier, clampStars, emptyBm, heatAdd, heatNow, qualityPrice, raidBrandLoss, raidChance, raidLoss, raidRoll, starPoints, starsOut,
  validBrand, validStars, type BlackMarket,
} from "./brand.ts";
import {
  catalog,
  customers,
  loanProducts,
  materials,
  products,
  type LoanKind,
  type MaterialId,
  type ProductId,
  type Recipe,
} from "./catalog.ts";
export type { ProductId, MaterialId, Recipe, LoanKind } from "./catalog.ts";
export {
  catalog,
  customers,
  loanProducts,
  materials,
  products,
} from "./catalog.ts";

export const r = catalog.chair;
export const CAPITAL = 15000000;
export const DAY = 300000;
/** Günlük maaş (kuruş). İşe alımda o günün maaşı peşin ödenir. */
export const WAGE = 45000;
/** Atölyenin barındırabileceği en fazla çalışan. */
export const MAX_STAFF = 6;
/** Uzun süre kapalı kalınca en fazla bu kadar günün maaşı kesilir. */
export const PAYROLL_CATCHUP = 3;
/** Aynı anda yürütülebilecek en fazla müşteri siparişi. */
export const MAX_ORDERS = 4;
/** Parti başına kalite kontrol hedefi: bu kadar kusurlu yakalanınca partinin yıldızı bir artar (en çok 5). */
export const QC_GOAL = 5;
/** Sürpriz olayda doğru seçimin küçük nakit ödülü (kuruş; ₺200) ve tamirin kısalttığı süre (ms). */
export const EVENT_CASH = 20000;
export const JAM_MS = 5000;
export const BATCH_EVENTS = ["rush", "jam", "rival"] as const;
/** Teslim edilmeyen siparişte sözleşme bedelinin bu yüzdesi ceza olarak ödenir. */
export const PENALTY_PERCENT = 10;
/** Karşı teklif fiyatı yüzde kaç artırır. */
export const COUNTER_PERCENT = 10;
export const START_REP = 10;
/** Fazla malzeme kayıtlı maliyetinin bu yüzdesine elden çıkarılır. */
export const SALVAGE_PERCENT = 60;
/** Aynı anda açık olabilecek en fazla kredi. */
export const MAX_LOANS = 3;
/** Bu notun altında yeni kredi verilmez. */
export const MIN_SCORE = 400;
/** Banka mevduatına günlük faiz (baz puan). Kredi faizinin her zaman altındadır. */
export const DEPOSIT_BPS = 20;
/** Ödenemeyen taksitte taksit tutarının bu yüzdesi gecikme bedeli olarak borca eklenir. */
export const LATE_FEE_PERCENT = 5;

export type Command =
  | "buy"
  | "hire"
  | "fire"
  | "assign"
  | "unassign"
  | "start"
  | "sell"
  | "upgrade"
  | "salvage"
  | "accept"
  | "decline"
  | "counter"
  | "reserve"
  | "deliver"
  | "finish"
  | "reward"
  | "grant"
  /** Karaborsa satışı: 2× fiyat, vergisiz; risk çubuğu dolar, baskın kasanın %40'ını alır. */
  | "blackSell"
  | "shareBuy" | "shareSell"
  | "plantBuy" | "plantStart" | "plantFinish" | "plantSell" | "plantResearch" | "plantService"
  | "payroll"
  | "expire"
  /** Etkin özel LiveOps siparişlerini teklif listesine işler (parasal etkisi yok). */
  | "liveSync"
  | "deposit"
  | "withdraw"
  | "borrow"
  | "repay"
  | "bank"
  /** Lüks Yaşam: araba, saat veya ev satın alma / geri satma (src/lifestyle.ts). */
  | "luxBuy" | "luxSell"
  /** Parti sürerken: kalite kontrolde yakalanan kusurlu ürün (adet) ve sürpriz olay seçimi (src/game/batchPlay.ts). */
  | "qc" | "jobEvent"
  | NetCommand
  | CorpCommand
  | ActCommand;
/** İşlem bağımsız değişkeni: miktar (parti veya adet), ürün ve teklif/sipariş kimliği. */
export type Arg = NetArg & CorpArg & {
  symbol?: SymbolId;
  sector?: Sector;
  qty?: number;
  product?: ProductId;
  id?: string;
  /** Kredi türü (kredi kullanımı veya finansmanlı makine geliştirme). */
  loan?: LoanKind;
  /** Oyuncunun onayladığı toplam geri ödeme; koşullar değiştiyse işlem reddedilir. */
  quote?: number;
  /** "grant" komutu: cihazın saat dilimi (dakika). Yerel gün sınırı için. */
  tz?: number;
  /** Etkinlik komutları (src/activities) bağımsız değişkenleri. */
  act?: Record<string, string | number>;
  /** "start": kaliteli malzeme (+1 yıldız, ek nakit). */
  premium?: boolean;
  /** Hızlı başlangıç: yeni oyuncunun ilk tek partisi kısa sürer (yalnız `firstRun` iken geçerli). */
  first?: boolean;
};
export type Loan = {
  id: string;
  kind: LoanKind;
  /** Kullandırılan anapara. */
  principal: number;
  /** Kalan anapara (borç); gecikme bedelleri buraya eklenir. */
  balance: number;
  /** Kalan planlı faiz (henüz gider yazılmadı, borç değildir). */
  interestLeft: number;
  /** Kalan taksit sayısı (işlenen oyun günü). */
  left: number;
  /** Üst üste ödenemeyen taksit. */
  missed: number;
};

export type Stock = { qty: number; cost: number };
/** Mamul stoğu. `qs`: yıldız puanı (adet × yıldız); eski kayıtta yoktur (1 yıldız sayılır). */
export type Goods = Stock & { reserved: number; qs?: number };
export type Offer = {
  id: string;
  customer: number;
  /** Atölye mobilyası (ProductId) veya üretim ağı ürünü (production/catalog.ts kimliği). */
  product: string;
  qty: number;
  /** Sözleşme bedeli (kuruş, vergi öncesi). */
  price: number;
  /** Müşteriye teslim nakliyesi (kuruş). */
  shipping: number;
  rep: number;
  /** Bu oyun gününün sonuna kadar teslim edilmeli. */
  dueDay: number;
  /** Müşterinin karşı teklifte kabul edeceği en yüksek bedel. */
  ceiling: number;
  /** LiveOps özel siparişi: yapılandırmadaki sipariş kimliği (yoksa sıradan teklif). */
  special?: string;
};
export type Order = Omit<Offer, "ceiling"> & { reserved: number };

/** Özel LiveOps siparişlerinden kabul/ret edilenlerin kimlikleri (≤ LO_DONE_MAX): her kimlik bir kez. Yapılandırma KENDİSİ kayda yazılmaz. */
export type LiveOrders = { done: string[] };
export const LO_DONE_MAX = 50;
export type Game = {
  /** Marka puanı (onda bir; 0–1000). Eski kayıtta yoktur (0). */
  brand?: number;
  /** Karaborsa durumu (risk, baskınlar). Eski kayıtta yoktur. */
  bm?: BlackMarket;
  /** Süren atölye partisinin yıldızı. Eski kayıtta yoktur (1 yıldız). */
  jobStars?: number;
  /** Süren atölye partisinin başladığı an (ms); ilerleme ve kalan süre aynı çevrimden hesaplanır. Eski kayıtta yoktur. */
  jobAt?: number;
  /** Süren partide kalite kontrolde yakalanan kusurlu ürün (0..QC_GOAL). Eski kayıtta yoktur. */
  jobQc?: number;
  /** Süren partinin sürpriz olayı sonuçlandı (1). Eski kayıtta yoktur. */
  jobEv?: number;
  /** Özel LiveOps siparişi ilerlemesi; eski kayıtlarda yoktur (boş sayılır). */
  lo?: LiveOrders;
  /** Lüks Yaşam koleksiyonu (araba, saat, ev). Eski kayıtta yoktur (boş sayılır). */
  lux?: Lux;
  /** Üretim ağı: hatlar, kuyruklar, ağ deposu, tedarik (src/production/engine.ts). */
  net: Net;
  /** Kurumsal katman (src/empire): tesisler, arazi, rakipler, holding. `on` olmadan dönem işlemez. */
  corp: Corp;
  /** Etkinlikler: ikinci el pazar, fuar, denetim (src/activities). */
  act: Act;
  /** Satın alma, günlük ve reklam ödülleriyle eklenen toplam sanal para (kuruş). Kâr sayılmaz. */
  grants: number;
  /** Kalıcı satın alma avantajları (premium üretim, lüks fabrika, imparatorluk). */
  owned: Entitlement[];
  /** Günlük ödül, görev ve reklam sınırı durumu. */
  rewards: Rewards;
  /** Süren iş/partinin hız çarpanı (baz puan); "main" = atölye hattı, diğerleri sektör kimliği. */
  pace: Record<string, number>;
  claimed: Milestone[];
  portfolio: Portfolio;
  tradingIncome: number;
  tradingCost: number;
  dividends: number;
  plants: Industries;
  maintenance: number;
  cash: number;
  /** Bordrodaki toplam çalışan. */
  staff: number;
  /** Montaj hattına atanmış çalışan (staff içinden). */
  workers: number;
  level: number;
  materials: Record<MaterialId, Stock>;
  goods: Record<ProductId, Goods>;
  /** Hatta üretilen adet ve ürün. */
  job: number;
  jobProduct: ProductId | "";
  wip: number;
  ready: number;
  born: number;
  last: number;
  marketDay: number;
  /** Toptancının bugün aldığı adet (ürün bazında). */
  taken: Record<ProductId, number>;
  sold: number;
  income: number;
  cogs: number;
  tax: number;
  freight: number;
  investment: number;
  /** Ödenen toplam maaş. */
  wages: number;
  /** Teslim edilmeyen siparişlerin ödenen cezaları. */
  penalties: number;
  /** Elden çıkarılan malzemenin kayıtlı maliyetiyle satış bedeli arasındaki zarar. */
  writeoffs: number;
  /** Maaşı ödenmiş son oyun günü. */
  paidDay: number;
  /** Müşteri itibarı (0–100). */
  rep: number;
  /** Teklif listesinin üretildiği oyun günü. */
  offerDay: number;
  offers: Offer[];
  orders: Order[];
  delivered: number;
  /** Banka mevduatı (kasa ile transfer gelir/gider değildir). */
  bank: number;
  loans: Loan[];
  /** Ödenen kredi faizi (gider). */
  interest: number;
  /** Borca eklenen gecikme bedelleri (gider). */
  lateFees: number;
  /** Mevduat faizi geliri. */
  interestIncome: number;
  /** Zamanında ödenen ve ödenemeyen taksit sayıları (kredi notu geçmişi). */
  onTime: number;
  late: number;
  /** Banka gününün (mevduat faizi, taksit) işlendiği son oyun günü. */
  bankDay: number;
  rev: number;
};

const record = <K extends string, V>(keys: readonly K[], value: () => V) =>
  Object.fromEntries(keys.map((k) => [k, value()])) as Record<K, V>;
const materialIds = Object.keys(materials) as MaterialId[];

export function initial(now: number): Game {
  const g: Game = {
    net: emptyNet(),
    corp: emptyCorp(),
    act: emptyAct(),
    grants: 0,
    owned: [],
    rewards: initialRewards(),
    pace: {},
    claimed: [],
    portfolio: {},
    tradingIncome: 0,
    tradingCost: 0,
    dividends: 0,
    plants: {},
    maintenance: 0,
    cash: CAPITAL,
    staff: 1,
    workers: 0,
    level: 1,
    materials: record(materialIds, () => ({ qty: 0, cost: 0 })),
    goods: record(products, () => ({ qty: 0, cost: 0, reserved: 0 })),
    job: 0,
    jobProduct: "",
    wip: 0,
    ready: 0,
    born: now,
    last: now,
    marketDay: 1,
    taken: record(products, () => 0),
    sold: 0,
    income: 0,
    cogs: 0,
    tax: 0,
    freight: 0,
    investment: 0,
    wages: 0,
    penalties: 0,
    writeoffs: 0,
    paidDay: 1,
    rep: START_REP,
    offerDay: 1,
    offers: [],
    orders: [],
    delivered: 0,
    bank: 0,
    loans: [],
    interest: 0,
    lateFees: 0,
    interestIncome: 0,
    onTime: 0,
    late: 0,
    bankDay: 1,
    rev: 0,
  };
  g.offers = generateOffers(g, 1);
  return g;
}

/** Satıştan kalan: gelir − satılan malın maliyeti − vergi − nakliye. */
export const salesProfit = (g: Game) => g.income - g.cogs - g.tax - g.freight;
/** Faaliyet kârı: işçilik, sözleşme cezaları ve stok değer kaybı düşülür. */
export const operatingProfit = (g: Game) =>
  salesProfit(g) - g.wages - g.penalties - g.writeoffs - g.maintenance - g.act.costs + g.act.prizes - (g.bm?.lost ?? 0);
/**
 * Net kâr: faaliyet kârı − faiz − gecikme bedeli + mevduat faizi. Kredi anaparası ve
 * kasa–banka transferi kâr değildir; makine yatırımı gider değildir.
 */
export const profit = (g: Game) =>
  operatingProfit(g) - g.interest - g.lateFees + g.interestIncome + g.tradingIncome - g.tradingCost + g.dividends + rewardTotal(g.claimed) + corpProfit(corpOf(g)) + luxProfit(g.lux);
/** Toplam kredi borcu (kalan anapara + eklenen gecikme bedelleri). */
export const debt = (g: Game) => g.loans.reduce((s, l) => s + l.balance, 0);
/** Özkaynak: başlangıç sermayesi + birikmiş net kâr. */
export const equity = (g: Game) => CAPITAL + profit(g) + g.grants;
export const day = (g: Game, now: number) =>
  1 + Math.floor((Math.max(g.last, now) - g.born) / DAY);

export function market(g: Game, now: number, product: string = "chair") {
  const d = day(g, now);
  if (!Object.hasOwn(catalog, product)) {
    const m = netMarket(g, product, d, now);
    return { day: d, price: m.price, demand: m.demand };
  }
  const p = catalog[product as ProductId];
  const prices = [100, 105, 96, 110, 99];
  const i = (d - 1) % prices.length;
  return {
    day: d,
    price: scaleMoney((p.basePrice * prices[i]) / 100, priceBps(product, "furniture", now)),
    demand: p.limits[i] - (g.marketDay === d ? g.taken[product as ProductId] : 0),
  };
}
export const workshopUpgradeFunds = (g: Game) => profit(g) - (g.level - 1) * g.level / 2 * 300000;
export const upgradePrice = (g: Game) => g.level * 300000;
/** Hattaki koltuk sayısı: makine seviyesinin bir fazlası. */
export const seats = (level: number) => level + 1;
/**
 * Çevrim süresi: bir çalışan seviye-1 makinede bir partiyi ürünün süresinde monte eder.
 * Makine seviyesi kişi başı hızı artırır, çalışanlar işi paylaşır.
 */
export const cycle = (
  level: number,
  lots: number,
  crew: number,
  product: ProductId = "chair",
) =>
  Math.ceil((catalog[product].duration * lots) / (level * Math.max(1, crew)));
/** Mevcut ekiple `lots` partinin süresi (varsayılan: süren iş ya da tek parti). */
export const duration = (
  g: Game,
  lots?: number,
  product: ProductId = g.jobProduct || "chair",
) =>
  cycle(
    g.level,
    lots ?? (g.job ? g.job / catalog[product].batch : 1),
    g.workers,
    product,
  );
/** Bir çevrimde işlenebilecek en fazla parti: makine ve hattaki çalışan sınırı. */
export const maxLots = (g: Game) => Math.min(g.level, g.workers);
/** Depodaki malzemeyle kaç parti üretilebilir. */
export const lotsOf = (g: Game, product: ProductId = "chair") =>
  Math.min(
    Math.floor(g.materials.board.qty / catalog[product].boards),
    Math.floor(g.materials.kit.qty / catalog[product].kits),
  );
/** Siparişe ayrılmamış, satılabilir mamul (atölye mobilyası veya ağ ürünü). */
export const available = (g: Game, product: string) =>
  Object.hasOwn(catalog, product)
    ? g.goods[product as ProductId].qty - g.goods[product as ProductId].reserved
    : haveOf(g, product);
/** Sipariş ve satış ekranları için ortak ürün bilgisi (atölye kataloğu veya ağ kataloğu). */
export function itemInfo(id: string) {
  if (Object.hasOwn(catalog, id)) {
    const r = catalog[id as ProductId];
    return { name: r.name, short: r.short, acc: r.acc, batch: r.batch, basePrice: r.basePrice, shippingPerUnit: r.shippingPerUnit, unit: nc.workshop.unitPiece };
  }
  const it = items[id];
  const lower = (it?.name ?? id).toLocaleLowerCase(intlLocale());
  return {
    name: it?.name ?? id,
    short: lower,
    acc: lower,
    batch: it?.recipe?.out ?? 1,
    basePrice: it?.price ?? 0,
    shippingPerUnit: it?.freight ?? 0,
    unit: it?.unit ?? nc.workshop.unitPiece,
  };
}
export const stockValue = (g: Game) =>
  materialIds.reduce((s, m) => s + g.materials[m].cost, 0) +
  products.reduce((s, p) => s + g.goods[p].cost, 0);
export function lockReason(g: Game, product: ProductId) {
  const u = catalog[product].unlock;
  if (u?.rep && g.rep < u.rep) return nc.workshop.lockRep(u.rep);
  if (u?.level && g.level < u.level)
    return nc.workshop.lockLevel(u.level);
  return "";
}
export const unlocked = (g: Game, product: ProductId) =>
  !lockReason(g, product);
/** Liste fiyatlarıyla birim üretim maliyeti (malzeme + enerji + paketleme). */
export const unitCost = (p: Recipe, now: number = Date.now()) =>
  Math.round((materialBuyCost(p, 1, now) + p.energy + p.packaging) / p.batch);
/**
 * `qty` partilik ham maddenin liste fiyatıyla alış bedeli; etkin LiveOps çarpanı dahil. "buy" komutuyla
 * aynı hesap (görüntüleme yardımcısı): arayüz tahmini ile tahsil edilen tutar aynıdır.
 */
export const materialBuyCost = (p: Pick<Recipe, "boards" | "kits">, qty: number = 1, now: number = Date.now()) =>
  scaleMoney(qty * p.boards * materials.board.price, rawCostBps("board", now, "furniture")) +
  scaleMoney(qty * p.kits * materials.kit.price, rawCostBps("kit", now, "furniture"));
/** Bir ham maddenin `n` birimlik liste bedeli (etkin çarpanlı). */
export const materialListCost = (m: MaterialId, n: number, now: number = Date.now()) =>
  scaleMoney(n * materials[m].price, rawCostBps(m, now, "furniture"));
/** Yeni oyuncunun ilk partisi bu kadar sürer (ms): ilk satış ilk dakikaya sığsın. */
export const FIRST_CYCLE_MS = 15000;
/** Hiç üretim/satış yapılmamış taze kayıt (hızlı başlangıç ve kısa ilk parti yalnız bu durumda). */
export const firstRun = (g: Game) =>
  !g.job && g.sold === 0 && g.delivered === 0 && g.level === 1 && products.every((p) => g.goods[p].qty === 0);
/** "start" komutunun uyguladığı süre (ms, hız ödülü hariç): etkin süre çarpanı dahil çevrim. */
export const startCycle = (level: number, lots: number, crew: number, product: ProductId = "chair", now: number = Date.now()) =>
  scaleTime(cycle(level, lots, crew, product), timeBps("furniture", now));
/**
 * "start" komutunun uyguladığı süre (ms, hız ödülü hariç). `quick`: taze kayıtta tek partilik ilk üretim
 * (FIRST_CYCLE_MS ile sınırlı). Ekranlar aynı fonksiyonu kullanır; rehber, kart ve sayaç tek süreyi gösterir.
 */
export const startSpan = (level: number, lots: number, crew: number, product: ProductId, now: number, quick: boolean) => {
  const span = startCycle(level, lots, crew, product, now);
  return quick ? Math.min(FIRST_CYCLE_MS, span) : span;
};
/** Taze kayıtta bu başlatma kısa ilk partiyi alır mı (workshop "start" ile aynı koşul). */
export const quickStartEligible = (g: Game, lots: number) => lots === 1 && firstRun(g);

/** Satış hesabı (sell komutu ve ekranlar aynı formülü kullanır): brüt, %5 vergi, nakliye, maliyet. */
function saleMath(qty: number, price: number, stars: number, shippingPerUnit: number, s: { qty: number; cost: number }) {
  const gross = qty * qualityPrice(price, stars),
    tax = Math.round((gross * 5) / 100),
    freight = qty * shippingPerUnit;
  const basis = s.qty ? Math.round((s.cost * qty) / s.qty) : 0;
  return { gross, tax, freight, basis };
}
/** Toptancıya satışın önizlemesi: kasaya giren (vergi ve nakliye sonrası) ve parti kârı. */
export function saleQuote(g: Game, now: number, product: ProductId, qty: number) {
  const s = g.goods[product];
  const m = saleMath(qty, market(g, now, product).price, avgStars(s), catalog[product].shippingPerUnit, s);
  const net = m.gross - m.tax - m.freight;
  return { ...m, net, profit: net - m.basis };
}
/** Bir teklifin vergi, nakliye ve üretim maliyeti sonrası tahmini net kazancı. */
export function offerGain(
  g: Game,
  o: Pick<Offer, "product" | "qty" | "price" | "shipping">,
) {
  const stock = Object.hasOwn(catalog, o.product) ? g.goods[o.product as ProductId] : netOf(g).stock[o.product];
  const unit = stock?.qty
    ? stock.cost / stock.qty
    : Object.hasOwn(catalog, o.product)
      ? unitCost(catalog[o.product as ProductId], g.last)
      : (items[o.product]?.ref ?? 0);
  const tax = Math.round((o.price * 5) / 100);
  return o.price - tax - o.shipping - Math.round(unit * o.qty);
}
export const counterPrice = (o: Pick<Offer, "price">) =>
  Math.round((o.price * (100 + COUNTER_PERCENT)) / 100 / 100) * 100;

// Tohumlu, tekrar üretilebilir rastgelelik (mulberry32).
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const roundTL = (k: number, step = 10000) =>
  Math.max(step, Math.round(k / step) * step);
/**
 * O günün müşteri teklifleri: oyunun doğum zamanı ve günle tohumlanır; aynı gün aynı
 * teklifleri üretir. İtibar teklif sayısını ve fiyat düzeyini artırır.
 */
export function generateOffers(g: Game, d: number): Offer[] {
  const rand = rng((g.born % 2147483647) ^ Math.imul(d, 2654435761));
  // Üretim ağı ürünleri yalnız oyuncu onları üretebiliyorsa teklif edilir; ağ yoksa liste
  // ve rastgele dizi eskisiyle aynıdır (eski kayıtlarda aynı gün aynı teklifler).
  const open: string[] = [...products.filter((p) => unlocked(g, p)), ...makeable(g)];
  // Marka kademesi: ek teklif, daha büyük parti ve daha iyi fiyat. Kademe 0'da liste eskisiyle aynı.
  const boost = brandOfferBoost(brandTier(g));
  const count = 2 + (g.rep >= 40 ? 1 : 0) + (g.rep >= 75 ? 1 : 0) + boost.extra;
  const out: Offer[] = [];
  for (let i = 0; i < count; i++) {
    const c = Math.floor(rand() * customers.length),
      who = customers[c];
    const product = open[Math.floor(rand() * open.length)],
      p = itemInfo(product);
    const lots = 1 + Math.floor(rand() * (1 + g.level + who.size)) + boost.lots;
    const qty = p.batch * lots;
    // Bazı teklifler zararlı, bazıları çok kârlı: 0,50 – 1,20 bandı + itibar ve müşteri eğilimi.
    const factor = 0.5 + rand() * 0.7 + who.bias + g.rep / 2000 + boost.factor + offerPerk(g.lux);
    const price = roundTL(qty * scaleMoney(p.basePrice, priceBps(product, branchOf(product), g.last)) * factor);
    const shipping = roundTL(
      qty * p.shippingPerUnit * (0.8 + rand() * 0.8),
      p.shippingPerUnit < 1000 ? 100 : 1000,
    );
    const days = 1 + Math.floor(rand() * 3);
    const rep = 1 + (lots >= 3 || rand() < 0.3 ? 1 : 0);
    const ceiling = Math.round(price * (1.02 + rand() * 0.16));
    out.push({
      id: d + "-" + i,
      customer: c,
      product,
      qty,
      price,
      shipping,
      rep,
      dueDay: d + days,
      ceiling,
    });
  }
  return out;
}

const branchOf = (product: string): string => (Object.hasOwn(catalog, product) ? "furniture" : (items[product]?.branch ?? "furniture"));

/**
 * Etkin özel siparişlerin teklif listesine yansıması: pencere içinde, ürünü üretilebilen ve daha önce
 * kabul/ret edilmemiş her sipariş tek bir teklif olur; penceresi biten kabul edilmemiş teklifler kalkar.
 * Değişiklik yoksa null döner (kayıt değişmez). Yapılandırmanın kendisi kayda yazılmaz.
 */
export function specialOffers(g: Game, now: number, today: number): Offer[] | null {
  const live = activeOrders(now);
  if (!live.length && !g.offers.some((o) => o.special)) return null;
  const ids = new Set(live.map((o) => o.id));
  const done = new Set(g.lo?.done ?? []);
  let offers = g.offers.filter((o) => !o.special || ids.has(o.special));
  let changed = offers.length !== g.offers.length;
  const open: string[] = [...products.filter((p) => unlocked(g, p)), ...makeable(g)];
  for (const so of live) {
    if (done.has(so.id) || offers.some((o) => o.special === so.id) || g.orders.some((o) => o.special === so.id)) continue;
    if (!open.includes(so.item)) continue;
    const p = itemInfo(so.item);
    const unit = scaleMoney(p.basePrice, priceBps(so.item, branchOf(so.item), now));
    const price = roundTL(scaleMoney(so.qty * unit, so.bonusBps));
    let h = 0;
    for (const ch of so.id) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0;
    offers = [...offers, {
      id: "lo-" + so.id,
      customer: h % customers.length,
      product: so.item,
      qty: so.qty,
      price,
      shipping: roundTL(so.qty * p.shippingPerUnit, p.shippingPerUnit < 1000 ? 100 : 1000),
      rep: 2,
      dueDay: today + 3,
      ceiling: price,
      special: so.id,
    }];
    changed = true;
  }
  return changed ? offers : null;
}
/** Özel sipariş kimliğini kalıcı olarak "işlendi" yapar (kabul veya ret): aynı kimlik bir daha teklif edilmez. */
const markSpecial = (g: Game, o: Pick<Offer, "special">) => {
  if (!o.special) return;
  g.lo = { done: [...(g.lo?.done ?? []).filter((x) => x !== o.special), o.special].slice(-LO_DONE_MAX) };
};

/** Eski kayıtları (çalışan ve çok ürün sistemi öncesi) güncel biçime taşır. */
/** Oyundan kaldırılan ağ ürünleri. Eski kayıtta kalan izleri okunurken temizlenir. */
export const RETIRED_ITEMS: readonly string[] = ["suay-toka"];

/**
 * Kaldırılan ürünlerin kayıttaki izlerini siler; bağlı para nakde döner, varlık toplamı değişmez.
 * Depo stoku ve yarı mamul maliyetle, yoldaki tedarik ödenen tutarla nakde eklenir; sipariş, teklif,
 * satış sayacı ve hat seçimi düşer. Böylece kayıt doğrulaması kaldırılan kimlik yüzünden reddetmez.
 */
function dropRetiredItems(g: Record<string, any>) {
  const gone = new Set(RETIRED_ITEMS);
  const n = g.net;
  if (!n || typeof n !== "object") return;
  let refund = 0;
  if (n.stock && typeof n.stock === "object")
    for (const id of Object.keys(n.stock))
      if (gone.has(id)) {
        refund += Number.isSafeInteger(n.stock[id]?.cost) ? n.stock[id].cost : 0;
        delete n.stock[id];
      }
  if (n.sales && typeof n.sales === "object") for (const id of Object.keys(n.sales)) if (gone.has(id)) delete n.sales[id];
  if (Array.isArray(n.lines))
    for (const l of n.lines) {
      if (!l || typeof l !== "object") continue;
      if (gone.has(l.item)) l.item = "";
      if (Array.isArray(l.jobs))
        l.jobs = l.jobs.filter((j: any) => {
          if (!gone.has(j?.item)) return true;
          refund += Number.isSafeInteger(j.wip) ? j.wip : 0;
          return false;
        });
    }
  if (Array.isArray(n.deliveries))
    n.deliveries = n.deliveries.filter((d: any) => {
      if (!gone.has(d?.item)) return true;
      refund += Number.isSafeInteger(d.cost) ? d.cost : 0;
      return false;
    });
  if (Array.isArray(g.orders)) g.orders = g.orders.filter((o: any) => !gone.has(o?.product));
  if (Array.isArray(g.offers)) g.offers = g.offers.filter((o: any) => !gone.has(o?.product));
  if (refund > 0 && Number.isSafeInteger(g.cash)) g.cash += refund;
}

export function upgradeGame(raw: unknown): Game {
  if (typeof raw !== "object" || raw === null)
    throw new Error("Atölye kaydı okunamadı.");
  const g = { ...(raw as Record<string, any>) };
  const dayOf = () =>
    Number.isSafeInteger(g.last) && Number.isSafeInteger(g.born)
      ? day(g as Game, g.last)
      : 1;
  if (g.staff === undefined) {
    // Çalışan sistemi öncesi: atölyede tek bir montaj ustası vardı.
    g.staff = 1;
    g.wages = 0;
    g.paidDay = dayOf();
  }
  if (g.materials === undefined) {
    // Tek ürün dönemi: "parti" sandalye malzemesiydi (20 tahta + 10 bağlantı seti).
    // Malzeme maliyeti kuruşu kuruşuna korunur, liste fiyatı oranında paylaştırılır.
    const lots = g.lots,
      rawCost = g.rawCost;
    const boardCost = Math.round((rawCost * 3) / 4);
    g.materials = {
      board: { qty: lots * r.boards, cost: boardCost },
      kit: { qty: lots * r.kits, cost: rawCost - boardCost },
    };
    g.goods = record(products, () => ({ qty: 0, cost: 0, reserved: 0 }));
    g.goods.chair = { qty: g.chairs, cost: g.goodsCost, reserved: 0 };
    g.jobProduct = g.job ? "chair" : "";
    g.taken = { ...record(products, () => 0), chair: g.taken };
    g.penalties = 0;
    g.writeoffs = 0;
    g.rep = START_REP;
    g.delivered = 0;
    g.orders = [];
    for (const k of ["lots", "rawCost", "chairs", "goodsCost"]) delete g[k];
    // Yalnız bugünün teklifleri üretilir; geçmiş günler için teklif birikmez.
    g.offerDay = dayOf();
    g.offers = Number.isSafeInteger(g.born)
      ? generateOffers(g as Game, g.offerDay)
      : [];
  }
  if (g.bank === undefined) {
    // Banka öncesi kayıt: hesap boş, kredi yok; banka günü maaş günüyle başlar.
    g.bank = 0;
    g.loans = [];
    g.interest = 0;
    g.lateFees = 0;
    g.interestIncome = 0;
    g.onTime = 0;
    g.late = 0;
    g.bankDay = g.paidDay;
  }
  if (g.plants === undefined && g.maintenance === undefined) {
    g.plants = {};
    g.maintenance = 0;
  }
  if (["portfolio", "tradingIncome", "tradingCost", "dividends"].every(k => g[k] === undefined)) {
    g.portfolio = {};
    g.tradingIncome = 0;
    g.tradingCost = 0;
    g.dividends = 0;
  }
  if (g.claimed === undefined) g.claimed = [];
  // Gelir paketi öncesi kayıt: dış kaynaklı para yok, avantaj yok, ödül sayaçları sıfır.
  // Alanlar tek tek tamamlanır: yarım yazılmış bir geçişte de eksik alan kayıt kaybettirmeden doldurulur.
  if (g.grants === undefined) g.grants = 0;
  if (g.owned === undefined) g.owned = [];
  if (g.rewards === undefined) g.rewards = initialRewards();
  if (g.pace === undefined) g.pace = {};
  // Üretim ağı öncesi kayıt: ağ boş başlar; atölye, sanayi hatları ve stoklar olduğu gibi kalır.
  if (g.net === undefined) g.net = emptyNet();
  else dropRetiredItems(g);
  // Kurumsal katman öncesi kayıt: kurumsal yapı kapalı başlar; eski ekonomi aynen sürer.
  g.corp = g.corp === undefined ? emptyCorp() : upgradeCorp(g.corp);
  g.act = upgradeAct(g.act);
  // LiveOps özel sipariş alanı sonradan eklendi: yoksa boş kalır; varsa yalnız geçerli kimlikler tutulur (≤ 50).
  // Bozuk Lüks Yaşam kaydı yükleme hatası vermez; koleksiyon boş sayılır.
  if (g.lux !== undefined && !validLux(g.lux)) delete g.lux;
  if (g.jobAt !== undefined && !(Number.isSafeInteger(g.jobAt) && g.jobAt >= 0 && g.job > 0)) delete g.jobAt;
  if (g.jobQc !== undefined && !(Number.isInteger(g.jobQc) && g.jobQc >= 0 && g.jobQc <= QC_GOAL && g.job > 0)) delete g.jobQc;
  if (g.jobEv !== undefined && !(g.jobEv === 1 && g.job > 0)) delete g.jobEv;
  if (g.lo !== undefined)
    g.lo = {
      done: Array.isArray(g.lo?.done)
        ? g.lo.done.filter((x: unknown) => typeof x === "string" && x.length > 0 && x.length <= 40).slice(-LO_DONE_MAX)
        : [],
    };
  return g as Game;
}

const int = (v: unknown) => Number.isSafeInteger(v) && (v as number) >= 0;
const scalars: (keyof Game)[] = [
  "cash",
  "staff",
  "workers",
  "level",
  "job",
  "wip",
  "ready",
  "born",
  "last",
  "marketDay",
  "sold",
  "income",
  "cogs",
  "tax",
  "freight",
  "investment",
  "wages",
  "penalties",
  "writeoffs",
  "maintenance", "tradingIncome", "tradingCost", "dividends",
  "paidDay",
  "rep",
  "offerDay",
  "delivered",
  "bank",
  "interest",
  "lateFees",
  "interestIncome",
  "onTime",
  "late",
  "bankDay",
  "rev",
];
export function validate(g: Game) {
  const bad = (why = "Atölye kaydı tutarsız."): never => {
    throw new Error(why);
  };
  if (typeof g !== "object" || g === null) bad();
  for (const key of scalars) if (!int(g[key])) bad();
  if (!Array.isArray(g.claimed) || new Set(g.claimed).size !== g.claimed.length ||
      g.claimed.some(id => !Object.hasOwn(milestones,id) || milestones[id].progress(g) < milestones[id].goal)) bad();
  validateRewards(g);
  if (!validLux(g.lux)) bad();
  if (
    g.lo !== undefined &&
    (typeof g.lo !== "object" ||
      g.lo === null ||
      !Array.isArray(g.lo.done) ||
      g.lo.done.length > LO_DONE_MAX ||
      g.lo.done.some((x) => typeof x !== "string" || x.length < 1 || x.length > 40) ||
      new Set(g.lo.done).size !== g.lo.done.length)
  )
    bad();
  validateLoans(g);
  validatePlants(g.plants);
  validateHoldings(g.portfolio);
  if (
    typeof g.materials !== "object" ||
    typeof g.goods !== "object" ||
    typeof g.taken !== "object" ||
    !g.materials ||
    !g.goods ||
    !g.taken
  )
    bad();
  for (const m of materialIds) {
    const s = g.materials[m];
    if (!s || !int(s.qty) || !int(s.cost) || !!s.qty !== !!s.cost) bad();
  }
  const reserved = record(products, () => 0);
  const netReserved: Record<string, number> = {};
  if (
    !Array.isArray(g.orders) ||
    !Array.isArray(g.offers) ||
    g.orders.length > MAX_ORDERS
  )
    bad();
  for (const o of g.orders) {
    if (!o || !orderable(o.product) || typeof o.id !== "string") bad();
    if (o.special !== undefined && (typeof o.special !== "string" || o.special.length > 40)) bad();
    for (const k of [
      "qty",
      "price",
      "shipping",
      "rep",
      "dueDay",
      "reserved",
      "customer",
    ] as const)
      if (!int(o[k])) bad();
    if (o.reserved > o.qty || !customers[o.customer]) bad();
    if (Object.hasOwn(catalog, o.product)) reserved[o.product as ProductId] += o.reserved;
    else netReserved[o.product] = (netReserved[o.product] ?? 0) + o.reserved;
  }
  if (new Set(g.orders.map((o) => o.id)).size !== g.orders.length) bad();
  for (const o of g.offers)
    if (
      !o ||
      !orderable(o.product) ||
      !int(o.qty) ||
      !int(o.price) ||
      !int(o.ceiling) ||
      !customers[o.customer] ||
      (o.special !== undefined && (typeof o.special !== "string" || o.special.length > 40))
    )
      bad();
  for (const p of products) {
    const s = g.goods[p];
    if (
      !s ||
      !int(s.qty) ||
      !int(s.cost) ||
      !int(s.reserved) ||
      !int(g.taken[p]) ||
      !validStars(s.qty, s.qs)
    )
      bad();
    if (
      !!s.qty !== !!s.cost ||
      s.reserved > s.qty ||
      s.reserved !== reserved[p]
    )
      bad();
  }
  if (!validBrand(g.brand, g.bm) || (g.jobStars !== undefined && (!int(g.jobStars) || g.jobStars < 1 || g.jobStars > 5))) bad();
  if (g.jobAt !== undefined && (!Number.isSafeInteger(g.jobAt) || g.jobAt < 0 || !g.job)) bad();
  if (g.jobQc !== undefined && (!Number.isInteger(g.jobQc) || g.jobQc < 0 || g.jobQc > QC_GOAL || !g.job)) bad();
  if (g.jobEv !== undefined && (g.jobEv !== 1 || !g.job)) bad();
  validateNet(g, netReserved);
  validateCorp(g);
  validateAct(g.act);
  const job = g.jobProduct ? catalog[g.jobProduct] : undefined;
  if (
    g.level < 1 ||
    g.level > 3 ||
    g.staff > MAX_STAFF ||
    g.workers > g.staff ||
    g.workers > seats(g.level) ||
    g.paidDay < 1 ||
    g.paidDay > day(g, g.last) ||
    g.offerDay > day(g, g.last) ||
    g.rep > 100 ||
    g.last < g.born ||
    (g.jobProduct !== "" && !job) ||
    !!g.job !== !!job ||
    (job && (g.job > job.batch * g.level || g.job % job.batch !== 0)) ||
    !!g.job !== !!g.ready ||
    !!g.job !== !!g.wip ||
    g.bankDay > day(g, g.last) ||
    assets(g) !== CAPITAL + profit(g) + debt(g) + g.grants
  )
    bad("Atölye kaydındaki bakiye veya stok doğrulanamadı.");
}
function validateLoans(g: Game) {
  if (!Array.isArray(g.loans) || g.loans.length > MAX_LOANS)
    throw new Error("Atölye kaydı tutarsız.");
  for (const l of g.loans) {
    if (
      !l ||
      typeof l.id !== "string" ||
      !Object.hasOwn(loanProducts, l.kind) ||
      !(
        ["principal", "balance", "interestLeft", "left", "missed"] as const
      ).every((k) => int(l[k])) ||
      l.left < 1 ||
      l.balance < 1
    )
      throw new Error("Atölye kaydı tutarsız.");
  }
  if (new Set(g.loans.map((l) => l.id)).size !== g.loans.length)
    throw new Error("Atölye kaydı tutarsız.");
}

// ── Banka ve kredi ────────────────────────────────────────────────────────────

/** Kasadan, yetmezse bankadan öder. Yetmiyorsa hiçbir şey ödemez ve false döner. */
function pay(g: Game, amount: number) {
  if (g.cash + g.bank < amount) return false;
  const fromCash = Math.min(g.cash, amount);
  g.cash -= fromCash;
  g.bank -= amount - fromCash;
  return true;
}
/** Banka gününün işleyecek bir şeyi var mı (kredi veya mevduat)? */
const bankActive = (g: Game) => g.loans.length > 0 || g.bank > 0 || Object.keys(g.portfolio).length > 0;
/** Varlıklar: kasa, banka, stoklar, yarı mamul ve makine yatırımı. */
export const assets = (g: Game) =>
  g.cash + g.bank + stockValue(g) + industrialValue(g.plants) + bookValue(g.portfolio) + g.wip + g.investment + netValue(netOf(g)) + corpAssets(corpOf(g)) + luxValue(g.lux);
/**
 * Açıklanabilir kredi notu (0–1000): her kalem ve puanı ayrı döner.
 * Oyuna özgü, kurgusal bir puandır.
 */
export function credit(g: Game) {
  const p = profit(g);
  const ratio = debt(g) / Math.max(1, assets(g));
  const parts: [string, number][] = [
    [nc.workshop.creditStart, 600],
    [nc.workshop.creditOnTime, Math.min(150, g.onTime * 6)],
    [nc.workshop.creditLate, -Math.min(400, g.late * 40)],
    [
      nc.workshop.creditProfit,
      p >= 0
        ? Math.min(120, Math.round((p * 120) / CAPITAL))
        : -Math.min(150, Math.round((-p * 150) / CAPITAL)),
    ],
    [nc.workshop.creditDebtRatio, -Math.round(ratio * 250)],
    [nc.workshop.creditDelivered, Math.min(60, g.delivered * 3)],
    [nc.workshop.creditMissed, -120 * g.loans.filter((l) => l.missed > 0).length],
  ];
  const score = Math.max(
    0,
    Math.min(
      1000,
      parts.reduce((s, [, v]) => s + v, 0),
    ),
  );
  return { score, parts };
}
/** Kullanılabilir kredi limiti: özkaynağın nota bağlı payı eksi mevcut borç (1.000 TL'ye yuvarlı). */
export function creditLimit(g: Game) {
  const { score } = credit(g);
  if (score < MIN_SCORE || g.loans.some((l) => l.missed > 0)) return 0;
  const room = mulDiv(CAPITAL + profit(g), score - 300, 1000) - debt(g);
  return Math.max(0, Math.floor(room / 100000) * 100000);
}
/** Kredi teklifi: nota göre faiz, toplam geri ödeme ve ilk taksit. */
export function loanQuote(g: Game, kind: LoanKind, amount: number) {
  const product = loanProducts[kind];
  const { score } = credit(g);
  const c = corpOf(g);
  // Kurumsal yapıda politika faizi (makro faiz endeksi) kredi faizini ölçekler; öncesinde eski kural.
  const base = Math.round((product.rate * (1600 - score)) / 1000);
  const rate = c.on ? Math.round((base * macro(corpSeed(g), Math.max(1, c.pd)).rate) / 10000) : base;
  const interest = Number.isSafeInteger(amount) ? mulDiv(amount, rate, 10000) : 0;
  const total = amount + interest;
  const reason =
    g.loans.length >= MAX_LOANS
      ? nc.workshop.loanMax(MAX_LOANS)
      : score < MIN_SCORE
        ? nc.workshop.loanLowScore(MIN_SCORE)
        : g.loans.some((l) => l.missed > 0)
          ? nc.workshop.loanLate
          : !Number.isSafeInteger(amount) || amount < Math.max(1, product.min)
            ? nc.workshop.loanTooLow
            : amount > creditLimit(g)
              ? nc.workshop.loanOverLimit
              : "";
  return {
    kind,
    amount,
    rate,
    interest,
    total,
    days: product.days,
    installment:
      Math.floor(amount / product.days) + Math.floor(interest / product.days),
    reason,
  };
}
function openLoan(g: Game, kind: LoanKind, amount: number, quote?: number) {
  const q = loanQuote(g, kind, amount);
  need(!q.reason, q.reason);
  need(
    quote === undefined || quote === q.total,
    nc.workshop.loanChanged,
  );
  g.loans = [
    ...g.loans,
    {
      id: "K" + g.rev,
      kind,
      principal: amount,
      balance: amount,
      interestLeft: q.interest,
      left: q.days,
      missed: 0,
    },
  ];
}
/** Bir sonraki taksit: kalan anapara ve faiz kalan taksitlere eşit bölünür; son taksit kalanı kapatır. */
export const nextInstallment = (l: Loan) => {
  const principal = l.left === 1 ? l.balance : Math.floor(l.balance / l.left);
  const interest =
    l.left === 1 ? l.interestLeft : Math.floor(l.interestLeft / l.left);
  return { principal, interest, total: principal + interest };
};
/**
 * Banka günü (kapalı süre için en fazla PAYROLL_CATCHUP gün): mevduat faizi, ardından
 * her kredinin taksiti. Ödenemeyen taksit gecikme bedeliyle ertelenir; vade bir gün uzar.
 */
function bankDays(g: Game, today: number) {
  if (g.bankDay >= today) return;
  const days = Math.min(today - g.bankDay, PAYROLL_CATCHUP);
  for (let i = 0; i < days; i++) {
    const settlementDay = today - days + i + 1;
    if (settlementDay % 7 === 0) {
      for (const id of symbols) {
        const distribution = (g.portfolio[id]?.shares ?? 0) * Math.floor(issuers[id].initialPrice / 500);
        g.cash += distribution;
        g.dividends += distribution;
      }
    }
    const earned = Math.floor((Math.min(g.bank, CAPITAL) * DEPOSIT_BPS) / 10000);
    g.bank += earned;
    g.interestIncome += earned;
    const keep: Loan[] = [];
    for (const loan of g.loans) {
      const l = { ...loan };
      const due = nextInstallment(l);
      if (pay(g, due.total)) {
        l.balance -= due.principal;
        l.interestLeft -= due.interest;
        g.interest += due.interest;
        l.left--;
        l.missed = 0;
        g.onTime++;
      } else {
        const fee = Math.max(
          100,
          Math.round((due.total * LATE_FEE_PERCENT) / 100),
        );
        // A missed payment cannot compound a business into an unrecoverable save.
        const assessed = Math.min(fee, Math.max(0, 2 * l.principal - l.balance));
        l.balance += assessed;
        g.lateFees += assessed;
        l.missed++;
        g.late++;
      }
      if (l.left > 0) keep.push(l);
    }
    g.loans = keep;
  }
  g.bankDay = today;
}

/**
 * Yeni oyun günlerinin maaşını keser (kapalı geçen süre için en fazla PAYROLL_CATCHUP gün).
 * Kasa yetmezse maaşı ödenemeyen çalışanlar ayrılır; kasa hiçbir zaman eksiye düşmez.
 */
function payroll(g: Game, today: number) {
  if (g.paidDay >= today) return;
  const days = Math.min(today - g.paidDay, PAYROLL_CATCHUP);
  for (let i = 0; i < days; i++) {
    // Maaş önce kasadan, yetmezse banka hesabından ödenir.
    while (g.staff > 0 && g.cash + g.bank < g.staff * WAGE) {
      g.staff--;
      g.workers = Math.min(g.workers, g.staff);
    }
    pay(g, g.staff * WAGE);
    g.wages += g.staff * WAGE;
  }
  g.paidDay = today;
}
/** Teslim tarihi geçen siparişler iptal olur: ceza, itibar kaybı ve ayrılan stoğun serbest kalması. */
function expire(g: Game, today: number) {
  const keep: Order[] = [];
  for (const o of g.orders) {
    if (o.dueDay >= today) {
      keep.push(o);
      continue;
    }
    // Ceza kasayı eksiye düşürmez.
    const fine = Math.min(
      g.cash,
      Math.round((o.price * PENALTY_PERCENT) / 100),
    );
    g.cash -= fine;
    g.penalties += fine;
    g.rep = Math.max(0, g.rep - 2 * o.rep);
    const held = goodsRef(g, o.product);
    held.reserved -= o.reserved;
    if (!Object.hasOwn(catalog, o.product) && !held.qty && !held.reserved) delete g.net.stock[o.product];
  }
  g.orders = keep;
}
const overdue = (g: Game, today: number) =>
  g.orders.some((o) => o.dueDay < today);
/**
 * Bekleyen otomatik işlem. Sıra önemlidir: yeni günün maaşı, ardından süresi geçen
 * siparişler, en son biten üretim; her biri kendi hareket satırına yazılır.
 */
export function due(g: Game, now: number): Command | undefined {
  const today = day(g, now);
  if (g.paidDay < today) return "payroll";
  if (g.bankDay < today && bankActive(g)) return "bank";
  if (overdue(g, today)) return "expire";
  if (specialOffers(g, Math.max(now, g.last), today)) return "liveSync";
  if (g.job && now >= g.ready) return "finish";
  if (Object.values(g.plants).some(p => p.ready && p.ready <= Math.max(now, g.last))) return "plantFinish";
  if (netDue(g, now)) return "netTick";
  if (corpDue(g, now)) return "corpTick";
  if (actDue(g, now)) return "actTick";
  return undefined;
}
function need(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error(message);
}
const findOffer = (g: Game, id?: string) => {
  const o = g.offers.find((x) => x.id === id);
  need(o, nc.workshop.offerGone);
  return o;
};
const findOrder = (g: Game, id?: string) => {
  const o = g.orders.find((x) => x.id === id);
  need(o, nc.workshop.orderNotFound);
  return o;
};
function open(g: Game, o: Offer, price: number) {
  need(
    g.orders.length < MAX_ORDERS,
    nc.workshop.orderMax(MAX_ORDERS),
  );
  const { ceiling: _ceiling, ...rest } = o;
  g.orders = [...g.orders, { ...rest, price, reserved: 0 }];
}

export function advance(
  previous: Game,
  cmd: Command,
  now: number,
  arg: number | Arg = {},
): Game {
  const {
    sector,
    symbol,
    qty = 1,
    product = "chair",
    id,
    loan,
    quote,
    tz,
  } = typeof arg === "number" ? { qty: arg } : arg;
  need(Object.hasOwn(catalog, product), nc.workshop.badProduct);
  const p = catalog[product];
  const g: Game = {
    ...previous,
    plants: { ...previous.plants },
    materials: { ...previous.materials },
    goods: { ...previous.goods },
    taken: { ...previous.taken },
    loans: previous.loans.map((l) => ({ ...l })),
    pace: { ...previous.pace },
    net: cloneNet(previous.net),
    corp: cloneCorp(corpOf(previous)),
    act: cloneAct(previous.act),
    last: Math.max(now, previous.last),
    rev: previous.rev + 1,
  };
  if (previous.lux) g.lux = cloneLux(previous.lux);
  // Çevrimdışı sınırı: 8 saati aşan kapalı süre üretime sayılmaz (kuyruk o kadar ertelenir).
  shiftOffline(g.net, previous.last, g.last);
  for (const m of materialIds) g.materials[m] = { ...g.materials[m] };
  for (const k of products) g.goods[k] = { ...g.goods[k] };
  rollRewards(g);
  const today = day(g, g.last);
  if (g.marketDay !== today) {
    g.marketDay = today;
    g.taken = record(products, () => 0);
  }
  payroll(g, today);
  if (g.lux) luxRentDays(g, g.lux, today);
  // Maaş adımı yalnız maaşı yazar; banka günü (kredi veya mevduat varsa) kendi satırında işlenir.
  if (cmd !== "payroll" || !bankActive(g)) bankDays(g, today);
  if (cmd === "expire") expire(g, today);
  if (g.offerDay !== today) {
    g.offerDay = today;
    g.offers = generateOffers(g, today);
  }
  const special = specialOffers(g, g.last, today);
  if (special) g.offers = special;
  if (g.net.saleDay !== today) {
    g.net.saleDay = today;
    g.net.sales = {};
  }
  const q = market(g, g.last, product);
  if ((CORP_COMMANDS as string[]).includes(cmd)) {
    corpCommand(g, cmd as CorpCommand, typeof arg === "number" ? { qty: arg } : arg);
    validate(g);
    return g;
  }
  if ((ACT_COMMANDS as string[]).includes(cmd)) {
    actCommand(g, cmd as ActCommand, g.last, typeof arg === "number" ? { qty: arg } : arg);
    validate(g);
    return g;
  }
  if ((NET_COMMANDS as string[]).includes(cmd)) {
    netCommand(g, cmd as NetCommand, typeof arg === "number" ? { qty: arg } : arg, today);
    validate(g);
    return g;
  }
  if (cmd === "luxBuy" || cmd === "luxSell") {
    const errors = { unknown: lx.errors.unknown, owned: lx.errors.owned, notOwned: lx.errors.notOwned, funds: lx.errors.funds };
    const l = g.lux ?? emptyLux(today);
    if (cmd === "luxBuy") luxBuy(g, l, id ?? "", today, errors);
    else luxSell(g, l, id ?? "", errors);
    g.lux = l;
    validate(g);
    return g;
  }
  switch (cmd) {
    case "grant": {
      applyGrant(g, id, tz);
      break;
    }
    case "qc": {
      // Kalite kontrol: süren partide kusurlu yakalama. Hedefe ulaşan parti bir yıldız kazanır (bir kez, en çok 5).
      need(g.job > 0 && g.last < g.ready, nc.workshop.batchNotRunning);
      need(Number.isInteger(qty) && qty >= 1 && qty <= QC_GOAL, nc.workshop.batchNotRunning);
      const before = g.jobQc ?? 0;
      const after = Math.min(QC_GOAL, before + qty);
      if (before < QC_GOAL && after >= QC_GOAL) g.jobStars = clampStars((g.jobStars ?? 1) + 1);
      g.jobQc = after;
      break;
    }
    case "jobEvent": {
      // Sürpriz olay: parti başına bir kez. Doğru seçim (qty 0) küçük ödül; diğer seçim cezasız.
      need(g.job > 0 && g.last < g.ready, nc.workshop.batchNotRunning);
      need(g.jobEv === undefined, nc.workshop.batchEventDone);
      need(!!id && (BATCH_EVENTS as readonly string[]).includes(id), nc.workshop.batchEventBad);
      g.jobEv = 1;
      if (qty !== 0) break;
      if (id === "jam") g.ready = Math.max(g.last, g.ready - JAM_MS);
      else {
        g.cash += EVENT_CASH;
        g.grants += EVENT_CASH;
      }
      break;
    }
    case "reward": {
      need(id && Object.hasOwn(milestones,id), nc.workshop.taskNotFound);
      const mission = id as Milestone;
      const rule = milestones[mission];
      need(!g.claimed.includes(mission) && rule.progress(g) >= rule.goal, nc.workshop.rewardUnavailable);
      g.claimed = [...g.claimed,mission];
      g.cash += rule.reward;
      break;
    }
    case "shareBuy":
    case "shareSell": {
      need(symbol && Object.hasOwn(issuers, symbol) && Number.isSafeInteger(qty) && qty >= 1 && qty <= floatShares, nc.workshop.pickShares);
      const holding = g.portfolio[symbol] ?? { shares: 0, cost: 0 };
      const prices = shareQuote(symbol, today);
      g.portfolio = { ...g.portfolio };
      if (cmd === "shareBuy") {
        const cost = qty * prices.ask;
        need(quote === prices.ask && holding.shares + qty <= floatShares && g.cash >= cost, nc.workshop.buyShareFail);
        g.cash -= cost;
        g.portfolio[symbol] = {shares: holding.shares + qty, cost: holding.cost + cost};
      } else {
        need(quote === prices.bid && qty <= holding.shares, nc.workshop.sellShareFail);
        const basis = Math.round(holding.cost * qty / holding.shares);
        const proceeds = prices.bid * qty;
        g.cash += proceeds;
        g.tradingIncome += proceeds;
        g.tradingCost += basis;
        if (qty === holding.shares) delete g.portfolio[symbol];
        else g.portfolio[symbol] = {shares: holding.shares - qty, cost: holding.cost - basis};
      }
      break;
    }
    case "plantFinish": {
      let completed = false;
      for (const id of sectorIds) {
        const previousPlant = g.plants[id];
        if (!previousPlant?.ready || previousPlant.ready > g.last) continue;
        const plant = { ...previousPlant };
        while (plant.queue && plant.ready <= g.last) {
          // Parti başına ödenmiş maliyet başlangıçta kaydedilir (yapılandırma sonradan değişse de aynı kalır).
          const paid = plant.wip / plant.queue;
          // Verimlilik bonusu penceresinde biten parti makineyi aşındırmaz.
          if (plant.ready > g.rewards.effUntil) plant.wear++;
          plant.cycles++;
          // One rejected unit at high wear. The batch cost stays with the good units.
          plant.qty += sectors[id].batch - (plant.wear >= 8 ? 1 : 0);
          plant.cost += paid;
          plant.wip -= paid;
          plant.queue--;
          if (!plant.queue) delete plant.wipBps;
          if (plant.queue) {
            const bps = speedBps(g, plant.ready);
            plant.ready += scaleSpan(shiftTime(id, plant, plant.ready), bps);
            if (bps !== 10_000) g.pace = { ...g.pace, [id]: bps };
            else delete g.pace[id];
          } else {
            plant.ready = 0;
            delete g.pace[id];
          }
        }
        g.plants[id] = plant;
        completed = true;
      }
      need(completed, nc.workshop.noBatchDone);
      break;
    }
    case "plantBuy":
    case "plantStart":
    case "plantSell":
    case "plantResearch":
    case "plantService": {
      need(sector && Object.hasOwn(sectors, sector), nc.workshop.pickSector);
      const spec = sectors[sector];
      if (cmd === "plantBuy") {
        need(!g.plants[sector] && g.sold >= spec.unlockSales, nc.workshop.plantLocked);
        const price = plantPrice(sector);
        need(g.cash >= price, nc.workshop.plantCash);
        g.cash -= price;
        g.investment += price;
        g.plants[sector] = emptyPlant();
        break;
      }
      need(g.plants[sector], nc.workshop.buyPlantFirst);
      const plant = { ...g.plants[sector] };
      g.plants[sector] = plant;
      if (cmd === "plantStart") {
        need(!plant.queue && Number.isSafeInteger(qty) && qty >= 1 && qty <= plant.technology, nc.workshop.lineFullOrBadBatch);
        need(plant.wear + qty <= 10, nc.workshop.needsService);
        need(plant.qty + qty * spec.batch <= capacity(sector, plant), nc.workshop.noRoom);
        const costBps = rawCostBps("", g.last, sector);
        const expense = qty * batchCost(sector, costBps);
        need(g.cash >= expense, nc.workshop.shiftCash);
        g.cash -= expense;
        plant.wip = expense;
        if (costBps !== 10_000) plant.wipBps = costBps;
        else delete plant.wipBps;
        plant.queue = qty;
        const bps = speedBps(g, g.last);
        plant.ready = g.last + scaleSpan(shiftTime(sector, plant, g.last), bps);
        if (bps !== 10_000) g.pace = { ...g.pace, [sector]: bps };
        else delete g.pace[sector];
      } else if (cmd === "plantSell") {
        const market = industryMarket(sector, plant, today, g.last);
        need(Number.isSafeInteger(qty) && qty >= 1 && qty <= Math.min(plant.qty, market.demand), nc.workshop.stockOrDemand);
        const revenue = qty * market.price;
        const basis = Math.round(plant.cost * qty / plant.qty);
        const tax = Math.round(revenue * 0.05);
        const freight = qty * 1500;
        g.cash += revenue - tax - freight;
        g.tax += tax;
        g.freight += freight;
        g.income += revenue;
        g.cogs += basis;
        g.sold += qty;
        plant.cost -= basis;
        plant.qty -= qty;
        plant.taken = (plant.soldDay === today ? plant.taken : 0) + qty;
        plant.soldDay = today;
      } else if (cmd === "plantResearch") {
        const cost = researchCost(sector, plant);
        need(!plant.queue && plant.technology < 3 && g.cash >= cost, nc.workshop.techUnavailable);
        plant.technology++;
        g.cash -= cost;
        g.investment += cost;
      } else {
        const cost = serviceCost(sector, plant);
        need(!plant.queue && plant.wear > 0 && g.cash >= cost, nc.workshop.serviceUnavailable);
        g.maintenance += cost;
        g.cash -= cost;
        plant.wear = 0;
      }
      break;
    }
    case "buy": {
      need(Number.isInteger(qty) && qty >= 1 && qty <= 10, nc.workshop.badQty);
      // Etkin hammadde çarpanı alış anında uygulanır; stokun kayıtlı maliyeti ödenen bedeldir.
      const boardCost = scaleMoney(qty * p.boards * materials.board.price, rawCostBps("board", g.last, "furniture"));
      const kitCost = scaleMoney(qty * p.kits * materials.kit.price, rawCostBps("kit", g.last, "furniture"));
      const cost = boardCost + kitCost;
      need(g.cash >= cost, nc.workshop.materialCash);
      g.cash -= cost;
      g.materials.board.qty += qty * p.boards;
      g.materials.board.cost += boardCost;
      g.materials.kit.qty += qty * p.kits;
      g.materials.kit.cost += kitCost;
      break;
    }
    case "hire":
      need(g.staff < MAX_STAFF, nc.workshop.noStaffRoom);
      need(g.cash >= WAGE, nc.workshop.wageCash);
      g.cash -= WAGE;
      g.wages += WAGE;
      g.staff++;
      break;
    case "fire":
      need(
        g.staff > g.workers,
        nc.workshop.fireIdleOnly,
      );
      g.staff--;
      break;
    case "assign":
      need(!g.job, nc.workshop.crewLocked);
      need(g.workers < g.staff, nc.workshop.noIdleWorker);
      need(g.workers < seats(g.level), nc.workshop.seatsFull);
      g.workers++;
      break;
    case "unassign":
      need(!g.job, nc.workshop.crewLocked);
      need(g.workers > 0, nc.workshop.noWorkerOnLine);
      g.workers--;
      break;
    case "payroll":
    case "expire":
    case "liveSync":
    case "bank":
      break;
    case "deposit":
      need(
        Number.isSafeInteger(qty) && qty >= 1 && qty <= g.cash,
        "Kasada bu kadar para yok.",
      );
      g.cash -= qty;
      g.bank += qty;
      break;
    case "withdraw":
      need(
        Number.isSafeInteger(qty) && qty >= 1 && qty <= g.bank,
        "Bankada bu kadar para yok.",
      );
      g.bank -= qty;
      g.cash += qty;
      break;
    case "borrow": {
      need(
        loan && Object.hasOwn(loanProducts, loan) && loan !== "leasing" && loan !== "kurtarma",
        nc.workshop.badLoanKind,
      );
      openLoan(g, loan, qty, quote);
      g.cash += qty;
      break;
    }
    case "repay": {
      // Erken ödeme: anapara düşer, kalan planlı faiz orantılı silinir; ceza yoktur.
      const l = g.loans.find((x) => x.id === id);
      need(l, nc.workshop.loanNotFound);
      const amount = Math.min(qty, l.balance);
      need(Number.isSafeInteger(amount) && amount >= 1, nc.workshop.badAmount);
      need(pay(g, amount), nc.workshop.prepayFunds);
      const after = l.balance - amount;
      l.interestLeft = after
        ? Math.round((l.interestLeft * after) / l.balance)
        : 0;
      l.balance = after;
      if (!after) g.loans = g.loans.filter((x) => x !== l);
      break;
    }
    case "start": {
      // Kısa ilk parti: oyuncu yalnız hızlı başlangıçtan (arg.first) ve taze kayıtta yararlanır.
      const quick = typeof arg === "object" && arg.first === true && qty === 1 && firstRun(g);
      need(
        !g.job && g.workers > 0,
        nc.workshop.lineEmptyAndCrew,
      );
      need(unlocked(g, product), lockReason(g, product) || nc.workshop.productLocked);
      need(
        Number.isInteger(qty) &&
          qty >= 1 &&
          qty <= maxLots(g) &&
          qty <= lotsOf(g, product),
        nc.workshop.prodShort,
      );
      let expense = qty * (p.energy + p.packaging);
      const premium = typeof arg === "object" && arg.premium === true;
      if (premium) expense += premiumCost(g, p, qty);
      need(g.cash >= expense, nc.workshop.energyPackCash);
      let used = 0;
      for (const [m, n] of [
        ["board", p.boards],
        ["kit", p.kits],
      ] as const) {
        const s = g.materials[m],
          take = n * qty;
        const cost = Math.round((s.cost * take) / s.qty);
        s.cost -= cost;
        s.qty -= take;
        used += cost;
      }
      g.cash -= expense;
      g.wip = used + expense;
      g.job = qty * p.batch;
      g.jobProduct = product;
      g.jobStars = batchStars(g.level, g.workers, premium);
      const bps = speedBps(g, g.last);
      g.ready = g.last + scaleSpan(startSpan(g.level, qty, g.workers, product, g.last, quick), bps);
      g.jobAt = g.last;
      if (bps !== 10_000) g.pace.main = bps;
      else delete g.pace.main;
      break;
    }
    case "finish": {
      need(
        g.job > 0 && g.jobProduct && g.last >= g.ready,
        nc.workshop.productionRunning,
      );
      const s = g.goods[g.jobProduct];
      s.qs = starPoints(s) + g.job * clampStars(g.jobStars ?? 1);
      s.qty += g.job;
      s.cost += g.wip;
      delete g.jobStars;
      delete g.jobAt;
      delete g.jobQc;
      delete g.jobEv;
      g.wip = 0;
      g.job = 0;
      g.jobProduct = "";
      g.ready = 0;
      delete g.pace.main;
      break;
    }
    case "sell": {
      need(
        Number.isInteger(qty) &&
          qty > 0 &&
          qty <= available(g, product) &&
          qty <= q.demand,
        nc.workshop.saleShort,
      );
      const s = g.goods[product];
      const stars = avgStars(s);
      const { gross, tax, freight, basis } = saleMath(qty, q.price, stars, p.shippingPerUnit, s);
      s.qs = starPoints(s) - starsOut(s, qty);
      addBrand(g, brandGain(qty, p.batch, stars));
      g.cash += gross - tax - freight;
      g.income += gross;
      g.tax += tax;
      g.freight += freight;
      s.cost -= basis;
      s.qty -= qty;
      g.cogs += basis;
      g.sold += qty;
      g.taken[product] += qty;
      break;
    }
    case "blackSell": {
      blackSell(g, product, qty, q.price);
      break;
    }
    case "upgrade": {
      const price = upgradePrice(g);
      need(!g.job && g.level < 3, nc.workshop.upgradeLineEmpty);
      if (loan === "leasing") {
        // Makine finansmanı: bedel bankadan doğrudan makineye gider; borç ve varlık birlikte artar.
        openLoan(g, "leasing", price, quote);
      } else {
        need(
          g.cash >= price && workshopUpgradeFunds(g) >= price,
          nc.workshop.upgradeFunds,
        );
        g.cash -= price;
      }
      g.investment += price;
      g.level++;
      break;
    }
    case "salvage": {
      // Kurtarma yolu: kasası tükenen oyuncu malzemesini nakde çevirip yeniden üretebilir.
      need(
        lotsOf(g, product) >= qty && qty >= 1 && Number.isInteger(qty),
        nc.workshop.noMaterialToSell,
      );
      let basis = 0;
      for (const [m, n] of [
        ["board", p.boards],
        ["kit", p.kits],
      ] as const) {
        const s = g.materials[m],
          take = n * qty;
        const cost = Math.round((s.cost * take) / s.qty);
        s.cost -= cost;
        s.qty -= take;
        basis += cost;
      }
      const proceeds = Math.round((basis * SALVAGE_PERCENT) / 100);
      g.cash += proceeds;
      g.writeoffs += basis - proceeds;
      break;
    }
    case "accept": {
      const o = findOffer(g, id);
      open(g, o, o.price);
      markSpecial(g, o);
      g.offers = g.offers.filter((x) => x !== o);
      break;
    }
    case "decline": {
      const o = findOffer(g, id);
      markSpecial(g, o);
      g.offers = g.offers.filter((x) => x !== o);
      break;
    }
    case "counter": {
      // Tek hak: müşteri ya yükseltilmiş bedeli kabul eder ya da tekliften çekilir.
      const o = findOffer(g, id),
        asked = counterPrice(o);
      need(!o.special, nc.workshop.specialNoCounter);
      if (o.ceiling >= asked) open(g, o, asked);
      g.offers = g.offers.filter((x) => x !== o);
      break;
    }
    case "reserve": {
      const o = findOrder(g, id);
      const add = Math.min(o.qty - o.reserved, available(g, o.product));
      need(
        add > 0,
        o.reserved === o.qty
          ? nc.workshop.alreadyReserved
          : nc.workshop.noStockToReserve,
      );
      g.orders = g.orders.map((x) =>
        x === o ? { ...x, reserved: x.reserved + add } : x,
      );
      goodsRef(g, o.product).reserved += add;
      break;
    }
    case "deliver": {
      const o = findOrder(g, id);
      const add = Math.min(o.qty - o.reserved, available(g, o.product));
      need(
        o.reserved + add === o.qty,
        nc.workshop.deliverMore(o.qty - o.reserved - add),
      );
      const tax = Math.round((o.price * 5) / 100);
      need(
        g.cash + o.price - tax - o.shipping >= 0,
        nc.workshop.shippingCash,
      );
      goodsRef(g, o.product).reserved += add;
      if (Object.hasOwn(catalog, o.product)) {
        const s = g.goods[o.product as ProductId];
        addBrand(g, brandGain(o.qty, catalog[o.product as ProductId].batch, avgStars(s)));
        s.qs = starPoints(s) - starsOut(s, o.qty);
      }
      const basis = shipGoods(g, o.product, o.qty);
      g.cash += o.price - tax - o.shipping;
      g.income += o.price;
      g.tax += tax;
      g.freight += o.shipping;
      g.cogs += basis;
      g.sold += o.qty;
      g.rep = Math.min(100, g.rep + o.rep);
      g.delivered++;
      g.orders = g.orders.filter((x) => x.id !== o.id);
      break;
    }
    default:
      throw new Error(nc.workshop.badAction);
  }
  fixStars(g);
  validate(g);
  return g;
}

/** Kaliteli malzemenin ek bedeli: kullanılacak malzemenin kayıtlı maliyetinin PREMIUM_PERCENT'i. */
export function premiumCost(g: Game, p: Recipe, lots: number, now: number = g.last) {
  let basis = 0;
  for (const [m, n] of [
    ["board", p.boards],
    ["kit", p.kits],
  ] as const) {
    const s = g.materials[m];
    basis += s.qty ? Math.round((s.cost * n * lots) / s.qty) : materialListCost(m, n * lots, now);
  }
  return Math.round((basis * PREMIUM_PERCENT) / 100);
}

/** Karaborsa: en çok BM_MAX_LOTS parti; vergi yok, nakliye var. Satış riski artırır; zar tutarsa baskın. */
function blackSell(g: Game, product: ProductId, qty: number, price: number) {
  const p = catalog[product];
  need(
    Number.isInteger(qty) && qty > 0 && qty <= available(g, product) && qty <= p.batch * BM_MAX_LOTS,
    nc.workshop.saleShort,
  );
  const s = g.goods[product];
  const gross = qty * price * BM_PRICE_MULT,
    freight = qty * p.shippingPerUnit;
  need(g.cash + gross - freight >= 0, nc.workshop.shippingCash);
  const basis = Math.round((s.cost * qty) / s.qty);
  s.qs = starPoints(s) - starsOut(s, qty);
  s.cost -= basis;
  s.qty -= qty;
  g.cash += gross - freight;
  g.income += gross;
  g.freight += freight;
  g.cogs += basis;
  g.sold += qty;
  const bm: BlackMarket = { ...(g.bm ?? emptyBm()) };
  bm.heat = Math.min(100, heatNow(g.bm, g.last) + heatAdd(Math.ceil(qty / p.batch)));
  bm.at = g.last;
  bm.earned += gross;
  const roll = raidRoll(g.born, bm.seq);
  bm.seq++;
  if (roll < raidChance(bm.heat)) {
    const amount = raidLoss(g.cash);
    g.cash -= amount;
    bm.lost += amount;
    bm.raids++;
    bm.raid = { at: g.last, amount };
    bm.heat = RAID_HEAT_AFTER;
    const b = brandOf(g);
    if (b) g.brand = b - raidBrandLoss(b);
  }
  g.bm = bm;
}

/** Yıldız puanını stok aralığına (adet × 1 … adet × 5) çeker; başka yollarla değişen stokta kayıt bozulmasın. */
function fixStars(g: Game) {
  for (const k of products) {
    const s = g.goods[k];
    if (s.qs === undefined) continue;
    s.qs = s.qty ? Math.max(s.qty, Math.min(s.qty * 5, s.qs)) : 0;
  }
}

// Kurumsal modüller özkaynak ve kârı bu bağlantıdan okur (döngüsel içe aktarma yok).
setLedger({ equity, profit });

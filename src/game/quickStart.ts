// İlk dakika: yeni oyuncu tek dokunuşla ilk üretimi başlatır, bitince tek dokunuşla satar (React'siz, test edilebilir).
// Komutlar oyunun normal komutlarıdır (buy, assign, start, sell); yalnız sıraları ve miktarları burada seçilir.
// Ekonomi değişmez: fiyat, süre ve giderler workshop'taki aynı fonksiyonlardan okunur.
import {
  available,
  catalog,
  DAY,
  day,
  firstRun,
  lotsOf,
  market,
  materialBuyCost,
  MAX_ORDERS,
  offerGain,
  products,
  seats,
  upgradePrice,
  workshopUpgradeFunds,
  saleQuote,
  unlocked,
  type Arg,
  type Command,
  type Game,
  type ProductId,
} from "../workshop.ts";

export const QUICK_PRODUCT: ProductId = "chair";
export type QuickStep = { cmd: Command; arg: Arg };

/** Hızlı başlangıcın kasadan çekeceği toplam (malzeme + enerji + paketleme). */
export function quickStartCost(g: Game, now: number = g.last) {
  const p = catalog[QUICK_PRODUCT];
  return (lotsOf(g, QUICK_PRODUCT) < 1 ? materialBuyCost(p, 1, now) : 0) + p.energy + p.packaging;
}

/**
 * Taze kayıtta ilk partiyi başlatan komut dizisi; uygun değilse null. Giderler önceden kontrol edilir:
 * kasa yetmiyorsa dizi verilmez (yarım işlem bırakmaz; arayüz normal üretim paneline ve engellerine döner).
 */
export function quickStartPlan(g: Game, now: number = g.last): QuickStep[] | null {
  if (!firstRun(g) || g.staff < 1) return null;
  if (g.cash < quickStartCost(g, now)) return null;
  const steps: QuickStep[] = [];
  if (lotsOf(g, QUICK_PRODUCT) < 1) steps.push({ cmd: "buy", arg: { product: QUICK_PRODUCT, qty: 1 } });
  if (g.workers < 1) steps.push({ cmd: "assign", arg: {} });
  steps.push({ cmd: "start", arg: { product: QUICK_PRODUCT, qty: 1, first: true } });
  return steps;
}

const untouched = (g: Game) => g.sold === 0 && g.delivered === 0;

/**
 * Henüz hiç satış yapılmamışken depodaki ilk ürünlerin tek dokunuşla satışı; uygun değilse null.
 * Sandalye dışı ürün de desteklenir: toptancının bugün alabildiği, depoda en çok olan ürün seçilir.
 */
export function firstSale(g: Game, now: number): { product: ProductId; qty: number } | null {
  if (!untouched(g) || g.job) return null;
  let best: { product: ProductId; qty: number } | null = null;
  for (const product of products) {
    const qty = Math.min(available(g, product), market(g, now, product).demand);
    if (qty > 0 && (!best || qty > best.qty || (qty === best.qty && product === QUICK_PRODUCT))) best = { product, qty };
  }
  return best;
}

/** Toptancı talebinin yenilenmesine kalan süre (ms; pazar günü değişimi). */
export const demandRenewIn = (g: Game, now: number) =>
  Math.max(0, g.born + day(g, now) * DAY - Math.max(g.last, now));

/** İlk satıştan önceki döngünün aşaması: görev şeridi, rehber ve ana kart bunu izler. */
export type FirstLoopStage = "start" | "running" | "sell" | "noDemand" | "manual";
export function firstLoopStage(g: Game, now: number): FirstLoopStage | null {
  if (!untouched(g)) return null;
  if (g.job) return "running";
  if (firstSale(g, now)) return "sell";
  if (products.some((p) => available(g, p) > 0)) return "noDemand";
  if (quickStartPlan(g, now)) return "start";
  return "manual";
}

/** İlk satıştan sonra, oyuncu ikinci partiyi başlatana kadar gösterilen kutlama/hedef kartı. */
export const justSoldFirst = (g: Game) => g.sold > 0 && g.level === 1 && !g.job && g.sold <= 10 && g.delivered === 0;

/**
 * İlk satıştan sonra tek sıradaki adım. Önce satış: depoda toptancının bugün alabileceği ürün varsa "Sat"
 * (yoksa oyuncu üretip satmadan malzeme alır ve kasası erir). Sonra malzeme varsa başlat, yoksa 1 partilik
 * malzeme al; para yetmiyorsa banka.
 */
export type OfferPick = { id: string; product: ProductId; qty: number; gain: number };
export type NextBatch =
  | { kind: "deliver"; step: QuickStep; product: ProductId; qty: number; net: number }
  | { kind: "sell"; step: QuickStep; product: ProductId; qty: number; net: number }
  | { kind: "wait"; product: ProductId; renewIn: number; offer: OfferPick | null }
  | { kind: "upgrade"; step: QuickStep; price: number }
  | { kind: "start"; step: QuickStep; steps: QuickStep[]; product: ProductId }
  | { kind: "buy"; step: QuickStep; product: ProductId; cost: number }
  | { kind: "broke"; product: ProductId };
const isWorkshop = (p: string): p is ProductId => Object.hasOwn(catalog, p);
/** Açık siparişlerin bu ürün için henüz ayrılmamış ihtiyacı (adet). */
export const orderNeed = (g: Game, p: ProductId) =>
  g.orders.reduce((n, o) => (o.product === p ? n + o.qty - o.reserved : n), 0);
/** Siparişlere gerekenden arta kalan, toptancıya satılabilir stok. */
const surplus = (g: Game, p: ProductId) => Math.max(0, available(g, p) - orderNeed(g, p));

/** Teslim edilebilir ilk atölye siparişi (stok yeter, nakliye kasadan karşılanır). */
function deliverable(g: Game) {
  for (const o of g.orders) {
    if (!isWorkshop(o.product) || o.reserved + available(g, o.product) < o.qty) continue;
    const net = o.price - Math.round((o.price * 5) / 100) - o.shipping;
    if (g.cash + net >= 0) return { o, product: o.product, net };
  }
  return null;
}

/** Bekleme sırasında tek dokunuşla alınabilecek en kârlı sıradan atölye teklifi (yoksa null). */
export function bestOffer(g: Game): OfferPick | null {
  if (g.orders.length >= MAX_ORDERS) return null;
  let best: OfferPick | null = null;
  for (const o of g.offers) {
    if (o.special || !isWorkshop(o.product) || !unlocked(g, o.product)) continue;
    const gain = offerGain(g, o);
    if (gain > 0 && (!best || gain > best.gain)) best = { id: o.id, product: o.product, qty: o.qty, gain };
  }
  return best;
}

export function nextBatch(g: Game, now: number = g.last): NextBatch | null {
  if (g.job) return null;
  // Önce hazır sipariş teslimi, sonra satış: satılmayı bekleyen stok varken yeni parti önerilmez.
  const d = deliverable(g);
  if (d) return { kind: "deliver", product: d.product, qty: d.o.qty, net: d.net, step: { cmd: "deliver", arg: { id: d.o.id } } };
  let sell: { product: ProductId; qty: number } | null = null;
  for (const p of products) {
    const qty = Math.min(surplus(g, p), market(g, now, p).demand);
    if (qty > 0 && (!sell || qty > sell.qty)) sell = { product: p, qty };
  }
  if (sell) return { kind: "sell", product: sell.product, qty: sell.qty, net: saleQuote(g, now, sell.product, sell.qty).net, step: { cmd: "sell", arg: sell } };
  // İlk tur bittikten sonra, hat boşken ilk makine yükseltmesi karşılanabiliyorsa önce o önerilir (oyuncu yükseltme
  // anını kaçırmaz; ilk satış kartındaki ikinci parti akışı değişmez).
  // Fiyat ve kâr şartı workshop'taki aynı fonksiyonlar; komut normal "upgrade".
  const price = upgradePrice(g);
  if (g.level === 1 && !justSoldFirst(g) && g.cash >= price && workshopUpgradeFunds(g) >= price) return { kind: "upgrade", price, step: { cmd: "upgrade", arg: {} } };
  // Açık sipariş stoktan fazlasını istiyorsa o ürünü üretmek boşa değildir: bekleme yerine üret.
  const short = products.find((p) => unlocked(g, p) && orderNeed(g, p) > available(g, p));
  // Toptancı bugünlük doldu ve depoda en az bir partilik satılmamış ürün var: yeni parti kasayı eritir; yenilenmeyi
  // bekle ya da bu arada tek dokunuşla bir sipariş al (ekonomi değişmez; teklif zaten sipariş ekranındakidir).
  const unsold = short ? undefined : products.find((p) => surplus(g, p) >= catalog[p].batch);
  // Bu ürünün talebi dolu ama açılmış başka bir ürünün toptancı talebi boşta: beklemek yerine o ürünü üret
  // (1.3.2 (44) yorum turu: 3.-5. dakikada 5 oyuncu 1-2,5 dk boş bekledi). Komutlar ve fiyatlar aynı.
  const alt = unsold ? products.find((p) => p !== unsold && unlocked(g, p) && market(g, now, p).demand > surplus(g, p)) : undefined;
  if (unsold && !alt) return { kind: "wait", product: unsold, renewIn: demandRenewIn(g, now), offer: bestOffer(g) };
  if (g.workers < 1) return null;
  const last = (short || alt || g.jobProduct || QUICK_PRODUCT) as ProductId;
  const ready = (alt ? [alt] : [last, ...products]).find((p) => unlocked(g, p) && lotsOf(g, p) >= 1);
  if (ready) {
    const r = catalog[ready];
    if (g.cash < r.energy + r.packaging) return { kind: "broke", product: ready };
    const step: QuickStep = { cmd: "start", arg: { product: ready, qty: 1 } };
    // Boşta çalışan ve boş koltuk varsa önce hatta atanır: işe alınan çalışan sonraki partiyi kısaltır.
    const seat = Math.max(0, Math.min(g.staff, seats(g.level)) - g.workers);
    const steps: QuickStep[] = [...Array.from({ length: seat }, (): QuickStep => ({ cmd: "assign", arg: {} })), step];
    return { kind: "start", product: ready, step, steps };
  }
  const product = unlocked(g, last) ? last : QUICK_PRODUCT;
  const r = catalog[product];
  const cost = materialBuyCost(r, 1, now);
  if (g.cash < cost + r.energy + r.packaging) return { kind: "broke", product };
  return { kind: "buy", product, cost, step: { cmd: "buy", arg: { product, qty: 1 } } };
}

/** Satış düğmesinde gösterilen önizleme (kasaya giren ve kâr). */
export const firstSaleQuote = (g: Game, now: number, sale: { product: ProductId; qty: number }) =>
  saleQuote(g, now, sale.product, sale.qty);

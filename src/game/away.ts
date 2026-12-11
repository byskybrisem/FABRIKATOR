// Oyun kapalıyken atölye hattı: oyuncu dönünce, kapalı geçen süre için hat son ürününü YARI HIZDA
// üretmeye devam etmiş sayılır. Sınırlar (sonsuz para açığı olmasın diye):
// - en çok AWAY_CAP (4 saat) sayılır; kısa geçişler (AWAY_MIN altı) yok sayılır,
// - yalnız hatta çalışan varsa ve depodaki ham madde + kasadaki enerji/ambalaj parası yetiyorsa,
// - mallar depoya girer, SATILMAZ (para kazanmak için oyuncu yine satış yapar).
// Her çevrim normal "start"/"finish" komutlarıyla işlenir: maaş, banka günü ve maliyet kuralları aynıdır.
import { advance, available, catalog, lotsOf, market, maxLots, unlocked, type Game, type ProductId } from "../workshop.ts";

export const AWAY_CAP = 4 * 60 * 60 * 1000;
export const AWAY_MIN = 2 * 60 * 1000;
/** Yarı hız: bir çevrim normal süresinin iki katında biter. */
export const AWAY_SLOWDOWN = 2;
/** Tek dönüşte işlenecek en çok çevrim (cihazı yormamak için güvenlik sınırı). */
export const AWAY_MAX_CYCLES = 240;

export type AwayResult = {
  game: Game;
  product: ProductId;
  /** Kapalıyken üretilen adet (sürmekte olan işin bitişi hariç). */
  units: number;
  cycles: number;
  /** Üretime sayılan süre (ms). */
  span: number;
  /** Yönetici çalıştıysa harcanan yönetici süresi (ms); yoksa 0. */
  managed: number;
  /** Satış ve sipariş teslimlerinden kasaya giren (kuruş). */
  cashIn: number;
  /** Hammadde, enerji, ambalaj ve maaş gibi çıkan (kuruş). */
  cashOut: number;
  /** Yöneticinin sattığı adet ve teslim ettiği sipariş sayısı. */
  soldUnits: number;
  delivered: number;
};

/** Komut geçersizse (yetersiz para, stok vb.) null; oyun değişmez. */
function tryCmd(g: Game, cmd: Parameters<typeof advance>[1], t: number, arg: Parameters<typeof advance>[3]): Game | null {
  try {
    return advance(g, cmd, t, arg);
  } catch {
    return null;
  }
}

const isProduct = (x: unknown): x is ProductId => typeof x === "string" && Object.hasOwn(catalog, x);

/**
 * `since`: oyunun arka plana geçtiği an; `product`: o anda hattın son ürünü. Kayıt değişmezse null.
 * Yalnız bellekte ilerler; kaydı çağıran yazar.
 */
export function awayRun(start: Game, since: number, product: unknown, now: number, managerMs = 0): AwayResult | null {
  if (!isProduct(product) || !(since > 0) || now - since < AWAY_MIN) return null;
  // Yönetici: tam hız, hammadde alır, satar, sipariş teslim eder; kalıcı sınır 12/24 saat (yoksa yarı hız, en çok 4 saat).
  const manage = managerMs >= AWAY_MIN;
  const end = manage ? Math.min(now, since + managerMs) : Math.min(now, since + AWAY_CAP);
  const slow = manage ? 1 : AWAY_SLOWDOWN;
  let cashIn = 0,
    soldUnits = 0,
    delivered = 0;
  const income = (a: Game, b: Game) => Math.max(0, b.cash - a.cash);
  let g = start;
  let t = Math.max(since, g.last);
  // Ayrılırken süren iş: önce normal bitiş anında biter, üretim oradan devam eder.
  if (g.job) {
    if (g.ready > end) return null;
    t = Math.max(t, g.ready);
    g = advance(g, "finish", t);
  }
  let units = 0;
  let cycles = 0;
  while (cycles < AWAY_MAX_CYCLES && g.workers > 0 && unlocked(g, product)) {
    const p = catalog[product];
    t = Math.max(t, g.last);
    if (manage && lotsOf(g, product) < maxLots(g)) {
      // Enerji ve ambalaj parası kasada kalacak kadar hammadde alır.
      for (let want = Math.min(10, maxLots(g) - lotsOf(g, product)); want >= 1; want--) {
        const b = tryCmd(g, "buy", t, { product, qty: want });
        if (b && b.cash >= Math.min(maxLots(g), lotsOf(b, product)) * (p.energy + p.packaging)) {
          g = b;
          break;
        }
      }
    }
    const qty = Math.min(maxLots(g), lotsOf(g, product));
    if (qty < 1 || g.cash < qty * (p.energy + p.packaging)) break;
    t = Math.max(t, g.last);
    let next: Game;
    try {
      next = advance(g, "start", t, { product, qty });
    } catch {
      break;
    }
    const done = next.last + (next.ready - next.last) * slow;
    if (done > end) break;
    g = advance(next, "finish", done);
    units += qty * p.batch;
    cycles++;
    t = done;
    if (manage) {
      for (const o of g.orders) {
        if (available(g, o.product) < o.qty - o.reserved) continue;
        const d = tryCmd(g, "deliver", t, { id: o.id });
        if (d) {
          cashIn += income(g, d);
          delivered++;
          g = d;
        }
      }
      const sellQty = Math.min(available(g, product), market(g, t, product).demand);
      const s = sellQty > 0 ? tryCmd(g, "sell", t, { product, qty: sellQty }) : null;
      if (s) {
        cashIn += income(g, s);
        soldUnits += sellQty;
        g = s;
      }
    }
  }
  if (g === start) return null;
  const managed = manage ? Math.max(0, t - Math.max(since, start.last)) : 0;
  const cashOut = Math.max(0, cashIn - (g.cash - start.cash));
  return { game: g, product, units, cycles, span: Math.max(0, t - Math.max(since, start.last)), managed, cashIn, cashOut, soldUnits, delivered };
}

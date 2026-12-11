// Oyun kapalıyken atölye hattı: oyuncu dönünce, kapalı geçen süre için hat son ürününü YARI HIZDA
// üretmeye devam etmiş sayılır. Sınırlar (sonsuz para açığı olmasın diye):
// - en çok AWAY_CAP (4 saat) sayılır; kısa geçişler (AWAY_MIN altı) yok sayılır,
// - yalnız hatta çalışan varsa ve depodaki ham madde + kasadaki enerji/ambalaj parası yetiyorsa,
// - mallar depoya girer, SATILMAZ (para kazanmak için oyuncu yine satış yapar).
// Her çevrim normal "start"/"finish" komutlarıyla işlenir: maaş, banka günü ve maliyet kuralları aynıdır.
import { advance, catalog, lotsOf, maxLots, unlocked, type Game, type ProductId } from "../workshop.ts";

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
};

const isProduct = (x: unknown): x is ProductId => typeof x === "string" && Object.hasOwn(catalog, x);

/**
 * `since`: oyunun arka plana geçtiği an; `product`: o anda hattın son ürünü. Kayıt değişmezse null.
 * Yalnız bellekte ilerler; kaydı çağıran yazar.
 */
export function awayRun(start: Game, since: number, product: unknown, now: number): AwayResult | null {
  if (!isProduct(product) || !(since > 0) || now - since < AWAY_MIN) return null;
  const end = Math.min(now, since + AWAY_CAP);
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
    const qty = Math.min(maxLots(g), lotsOf(g, product));
    const p = catalog[product];
    if (qty < 1 || g.cash < qty * (p.energy + p.packaging)) break;
    t = Math.max(t, g.last);
    let next: Game;
    try {
      next = advance(g, "start", t, { product, qty });
    } catch {
      break;
    }
    const done = next.last + (next.ready - next.last) * AWAY_SLOWDOWN;
    if (done > end) break;
    g = advance(next, "finish", done);
    units += qty * p.batch;
    cycles++;
    t = done;
  }
  if (g === start) return null;
  return { game: g, product, units, cycles, span: Math.max(0, t - Math.max(since, start.last)) };
}

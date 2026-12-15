// İlk dakika: yeni oyuncu tek dokunuşla ilk üretimi başlatır, bitince tek dokunuşla satar (React'siz, test edilebilir).
// Komutlar oyunun normal komutlarıdır (buy, assign, start, sell); yalnız sıraları ve miktarları burada seçilir.
import { available, firstRun, lotsOf, market, type Arg, type Command, type Game, type ProductId } from "../workshop.ts";

export const QUICK_PRODUCT: ProductId = "chair";
export type QuickStep = { cmd: Command; arg: Arg };

/** Taze kayıtta ilk partiyi başlatan komut dizisi; uygun değilse null. */
export function quickStartPlan(g: Game): QuickStep[] | null {
  if (!firstRun(g) || g.staff < 1) return null;
  const steps: QuickStep[] = [];
  if (lotsOf(g, QUICK_PRODUCT) < 1) steps.push({ cmd: "buy", arg: { product: QUICK_PRODUCT, qty: 1 } });
  if (g.workers < 1) steps.push({ cmd: "assign", arg: {} });
  steps.push({ cmd: "start", arg: { product: QUICK_PRODUCT, qty: 1, first: true } });
  return steps;
}

/** Henüz hiç satış yapılmamışken depodaki ilk ürünlerin tek dokunuşla satışı; uygun değilse null. */
export function firstSale(g: Game, now: number): { product: ProductId; qty: number } | null {
  if (g.sold > 0 || g.delivered > 0 || g.job) return null;
  const product = QUICK_PRODUCT;
  const qty = Math.min(available(g, product), market(g, now, product).demand);
  return qty > 0 ? { product, qty } : null;
}

/** İlk satıştan sonra, oyuncu ikinci partiyi başlatana kadar gösterilen kutlama/hedef kartı. */
export const justSoldFirst = (g: Game) => g.sold > 0 && g.level === 1 && !g.job && g.sold <= 10 && g.delivered === 0;

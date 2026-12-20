// Parti sürerken oynanış (React'siz, test edilebilir): kalite kontrol bandı ve ara sıra çıkan sürpriz olay.
// Ödüller workshop'taki "qc" ve "jobEvent" komutlarıyla verilir (küçük ve parti başına sınırlı).
import { BATCH_EVENTS, QC_GOAL, type Game } from "../workshop.ts";

export type BatchEventKind = (typeof BATCH_EVENTS)[number];
/** Bant: her SPAWN_MS'de bir ürün girer, TRAVEL_MS'de banttan çıkar; yaklaşık dörtte biri kusurlu. */
export const QC_SPAWN_MS = 1200;
export const QC_TRAVEL_MS = 5200;
/** Acil siparişe ve diğer olaylara cevap süresi (ms). */
export const EVENT_WINDOW_MS = 30_000;

/** İlk tur (ilk satış ve hemen sonrası) bittikten sonra parti oyunları açılır: ilk dakika sade kalır. */
const pastFirstLoop = (g: Game) => g.sold > 10 || g.delivered > 0;

/** Tohumdan kararlı sayı (aynı parti için her çizimde aynı sonuç). */
function hash(n: number) {
  let x = (n | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return (x ^ (x >>> 16)) >>> 0;
}

export type QcItem = { id: number; x: number; bad: boolean };
/** Kalite kontrol bandı açık mı ve üzerindeki ürünler (x: 0 giriş … 1 çıkış). */
export function qcBelt(g: Game, now: number): { open: boolean; caught: number; items: QcItem[] } {
  const caught = g.jobQc ?? 0;
  const open = g.job > 0 && g.jobAt !== undefined && pastFirstLoop(g) && caught < QC_GOAL && now < g.ready - 1000;
  if (!open) return { open, caught, items: [] };
  const t = now - (g.jobAt as number);
  const items: QcItem[] = [];
  const last = Math.floor(t / QC_SPAWN_MS);
  for (let i = Math.max(0, last - Math.ceil(QC_TRAVEL_MS / QC_SPAWN_MS)); i <= last; i++) {
    const x = (t - i * QC_SPAWN_MS) / QC_TRAVEL_MS;
    if (x >= 0 && x <= 1) items.push({ id: i, x, bad: hash((g.jobAt as number) + i) % 4 === 0 });
  }
  return { open, caught, items };
}

/** Bu partinin sürpriz olayı (yaklaşık her iki partiden birinde), görünür olduğu aralıkta; yoksa null. */
export function batchEvent(g: Game, now: number): { kind: BatchEventKind; left: number } | null {
  if (!(g.job > 0) || g.jobAt === undefined || g.jobEv !== undefined || !pastFirstLoop(g)) return null;
  const seed = hash(Math.floor(g.jobAt / 1000));
  if (seed % 2 !== 0) return null;
  const kind = BATCH_EVENTS[Math.floor(seed / 2) % BATCH_EVENTS.length];
  const span = g.ready - g.jobAt;
  const from = g.jobAt + Math.round(span * 0.2);
  const to = Math.min(g.ready - 3000, from + EVENT_WINDOW_MS);
  if (now < from || now >= to) return null;
  return { kind, left: to - now };
}

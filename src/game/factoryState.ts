// Oyun durumundan grafik sahnesinin okuduğu salt-okunur görünüm.
// Ekonomi motorunu değiştirmez; sahne kapalıyken hiç çağrılmaz.
import {
  duration,
  lotsOf,
  products,
  seats,
  type Game,
  type ProductId,
} from "../workshop.ts";

/** "broken": bakım bekleyen hat. Atölye hattında aşınma kaydı yok; sanayi hatlarında `plants`. */
export type MachineStatus = "idle" | "running" | "blocked" | "broken";
export type BlockReason = "" | "crew" | "material";

/** Bakım gerektiren hat (sanayi paketindeki `plants` kaydıyla uyumlu, isteğe bağlı). */
export type PlantView = {
  id: string;
  wear: number;
  technology: number;
  running: boolean;
  broken: boolean;
};

export type FactorySnapshot = {
  rev: number;
  /** Makine seviyesi (1–3). */
  level: number;
  seats: number;
  /** Hatta atanmış çalışan. */
  crew: number;
  staff: number;
  status: MachineStatus;
  reason: BlockReason;
  product: ProductId | "";
  /** Süren işin adedi. */
  units: number;
  /** Üretim başlangıç ve bitiş zamanı (ms); iş yoksa 0. */
  startedAt: number;
  readyAt: number;
  boards: number;
  kits: number;
  goods: Record<ProductId, number>;
  plants: PlantView[];
  /** Arızalı hat sayısı. */
  faults: number;
};

/** Sanayi hattı bu aşınmada bakım bekler (sanayi kuralı: aşınma + kuyruk ≤ 10). */
export const WEAR_LIMIT = 10;

type PlantLike = { wear?: unknown; technology?: unknown; queue?: unknown };
const int = (v: unknown) => (Number.isSafeInteger(v) ? (v as number) : 0);

/** `plants` alanı yoksa boş liste; bozuk kayıt sahneyi düşürmez. */
export function plantsOf(g: Game): PlantView[] {
  const raw = (g as Game & { plants?: unknown }).plants;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return [];
  return Object.entries(raw as Record<string, PlantLike>)
    .filter(([, p]) => p && typeof p === "object")
    .map(([id, p]) => {
      const wear = int(p.wear);
      return {
        id,
        wear,
        technology: Math.max(1, int(p.technology)),
        running: int(p.queue) > 0,
        broken: wear >= WEAR_LIMIT,
      };
    })
    .sort((a, b) => a.id.localeCompare(b.id));
}

export function snapshot(g: Game): FactorySnapshot {
  const plants = plantsOf(g);
  const product = g.job ? g.jobProduct : "";
  const material = products.some((p) => lotsOf(g, p) >= 1);
  let status: MachineStatus = "idle",
    reason: BlockReason = "";
  // Atölye hattının kendi durumu; sanayi hatlarının arızası kendi kaydında (plants).
  if (g.job) status = "running";
  else if (!g.workers) [status, reason] = ["blocked", "crew"];
  else if (!material) [status, reason] = ["blocked", "material"];
  const total = g.job ? duration(g) : 0;
  return {
    rev: g.rev,
    level: g.level,
    seats: seats(g.level),
    crew: g.workers,
    staff: g.staff,
    status,
    reason,
    product,
    units: g.job,
    startedAt: g.job ? g.ready - total : 0,
    readyAt: g.job ? g.ready : 0,
    boards: g.materials.board.qty,
    kits: g.materials.kit.qty,
    goods: Object.fromEntries(products.map((p) => [p, g.goods[p].qty])) as Record<
      ProductId,
      number
    >,
    plants,
    faults: plants.filter((p) => p.broken).length,
  };
}

/** 0–1 arası üretim ilerlemesi; saat değeri dışarıdan verilir (test edilebilir). */
export function progress(s: FactorySnapshot, now: number) {
  if (!s.units || s.readyAt <= s.startedAt) return 0;
  return Math.min(1, Math.max(0, (now - s.startedAt) / (s.readyAt - s.startedAt)));
}

export const finishedGoods = (s: FactorySnapshot) =>
  Object.values(s.goods).reduce((a, b) => a + b, 0);

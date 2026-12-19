// Oyun durumundan grafik sahnesinin okuduğu salt-okunur görünüm.
// Ekonomi motorunu değiştirmez; sahne kapalıyken hiç çağrılmaz.
import { empireView } from "../empire/view.ts";
import type { EmpireView } from "../empire/types.ts";
import {
  duration,
  lotsOf,
  products,
  seats,
  type Game,
  type ProductId,
} from "../workshop.ts";
import { sectorIds, sectors, shiftTime, type Plant, type Sector } from "../industry.ts";
import { isItem, machines } from "../production/catalog.ts";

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
  /** Sıradaki parti sayısı (0: boşta). */
  queue: number;
  /** Depodaki mamul (adet). */
  qty: number;
  /** Süren partinin başlangıç/bitiş zamanı (ms); iş yoksa 0. */
  startedAt: number;
  readyAt: number;
  /** Aşınma 8+: hatalı ürün riski (sanayi kuralı), arıza öncesi uyarı. */
  worn: boolean;
  /** Parti büyüklüğü (adet): bant ve raf görseli için. */
  batch: number;
};

/** Sanayi bölgesindeki parsel: sahip olunan, açılmaya hazır (satın alınabilir) veya kilitli. */
export type PlotView = {
  id: Sector;
  state: "owned" | "available" | "locked";
  /** Açılış koşuluna ilerleme (0–1): toplam satış / gereken satış. */
  unlock: number;
};

/** Üretim ağındaki hat (salt okunur görünüm): sahne bant ürününü ve makine animasyonunu bundan alır. */
export type LineView = {
  id: string;
  machine: string;
  /** Kol: "furniture" veya sanayi sektörü. */
  branch: string;
  /** Kuyrukta iş var (ilk işin `startedAt`–`readyAt` aralığına `lineActive` ile now'dan bakılır). */
  running: boolean;
  /** Aktif (yoksa son) ürün kimliği; bilinmiyorsa "". */
  item: string;
  startedAt: number;
  readyAt: number;
  /** Aşınma (binde). */
  wear: number;
  /** Kuyruktaki iş sayısı. */
  queue: number;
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
  /** Üretim ağı hatları; ağ kaydı yoksa veya bozuksa boş. */
  lines: LineView[];
  /** Arızalı hat sayısı. */
  faults: number;
  /** Bütün sanayi parselleri (sektör sırası sabit). */
  plots: PlotView[];
  /** "Lüks Fabrika" görünümü satın alındı (kayıttaki `owned` listesi). Yalnız kozmetik. */
  luxury: boolean;
  /** Kurumsal yatırımlar (src/empire/view.ts); kurumsal yapı yoksa on=false ve boş. */
  empire: EmpireView;
};

/** Sanayi hattı bu aşınmada bakım bekler (sanayi kuralı: aşınma + kuyruk ≤ 10). */
export const WEAR_LIMIT = 10;
/** Sanayi kuralı: aşınma 8 ve üstünde partide bir hatalı ürün çıkar (workshop.ts plantFinish). */
export const WORN_AT = 8;

/** Parsel durumları: kayıttaki `plants` ve toplam satış (`sold`) ile sanayi açılış kuralı. */
export function plotsOf(g: Game): PlotView[] {
  const owned = (g as Game & { plants?: Record<string, unknown> }).plants ?? {};
  const sold = Number.isSafeInteger(g.sold) ? g.sold : 0;
  return sectorIds.map((id) => ({
    id,
    state: owned && typeof owned === "object" && owned[id] ? "owned" : sold >= sectors[id].unlockSales ? "available" : "locked",
    unlock: Math.min(1, sold / Math.max(1, sectors[id].unlockSales)),
  }));
}

type PlantLike = { wear?: unknown; technology?: unknown; queue?: unknown; qty?: unknown; ready?: unknown };
const int = (v: unknown) => (Number.isSafeInteger(v) ? (v as number) : 0);

/** `plants` alanı yoksa boş liste; bozuk kayıt sahneyi düşürmez. */
export function plantsOf(g: Game): PlantView[] {
  const raw = (g as Game & { plants?: unknown }).plants;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return [];
  return Object.entries(raw as Record<string, PlantLike>)
    .filter(([, p]) => p && typeof p === "object")
    .map(([id, p]) => {
      const wear = int(p.wear),
        queue = int(p.queue),
        technology = Math.max(1, int(p.technology)),
        ready = int(p.ready);
      const known = Object.hasOwn(sectors, id);
      const span = known && queue ? shiftTime(id as Sector, { ...(p as Plant), technology }) : 0;
      return {
        id,
        wear,
        technology,
        running: queue > 0,
        broken: wear >= WEAR_LIMIT,
        queue,
        qty: int(p.qty),
        startedAt: queue && ready ? ready - span : 0,
        readyAt: queue ? ready : 0,
        worn: wear >= WORN_AT && wear < WEAR_LIMIT,
        batch: known ? sectors[id as Sector].batch : 1,
      };
    })
    .sort((a, b) => a.id.localeCompare(b.id));
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

/** `g.net` yoksa/bozuksa boş liste; bozuk hat atlanır, sahne düşmez. */
export function linesOf(g: Game): LineView[] {
  const net = (g as Game & { net?: unknown }).net;
  const raw = net && typeof net === "object" ? (net as { lines?: unknown }).lines : undefined;
  if (!Array.isArray(raw)) return [];
  const out: LineView[] = [];
  for (const l of raw as unknown[]) {
    if (!l || typeof l !== "object") continue;
    const r = l as { id?: unknown; machine?: unknown; wear?: unknown; item?: unknown; jobs?: unknown };
    if (typeof r.machine !== "string" || !Object.hasOwn(machines, r.machine)) continue;
    const jobs = Array.isArray(r.jobs) ? (r.jobs as unknown[]).filter((j) => j && typeof j === "object") : [];
    const first = (jobs[0] ?? null) as { item?: unknown; start?: unknown; ready?: unknown } | null;
    const pick = isItem(first?.item) ? first.item : isItem(r.item) ? r.item : "";
    out.push({
      id: typeof r.id === "string" ? r.id : r.machine,
      machine: r.machine,
      branch: machines[r.machine].branch,
      running: jobs.length > 0,
      item: pick,
      startedAt: first ? num(first.start) : 0,
      readyAt: first ? num(first.ready) : 0,
      wear: num(r.wear),
      queue: jobs.length,
    });
  }
  return out;
}

/** Hattın ilk işi `now` anında sürüyor mu (başladı, bitmedi). */
export const lineActive = (l: LineView, now: number) => l.running && l.startedAt <= now && now < l.readyAt;

/** Hattın süren işinin ilerlemesi (0–1). */
export function lineProgress(l: LineView, now: number) {
  if (!l.running || l.readyAt <= l.startedAt) return 0;
  return Math.min(1, Math.max(0, (now - l.startedAt) / (l.readyAt - l.startedAt)));
}

/** `owned` listesinde "luxury" varsa Lüks Fabrika görünümü; alan yoksa veya bozuksa false. */
export function luxuryOf(g: Game): boolean {
  const owned = (g as Game & { owned?: unknown }).owned;
  return Array.isArray(owned) && owned.includes("luxury");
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
    // Başlangıç anı kayıtta varsa (jobAt) o kullanılır: kısa ilk parti ve hızlandırmada yüzde ile kalan süre tutarlı.
    startedAt: g.job ? (g.jobAt !== undefined && g.jobAt < g.ready ? g.jobAt : g.ready - total) : 0,
    readyAt: g.job ? g.ready : 0,
    boards: g.materials.board.qty,
    kits: g.materials.kit.qty,
    goods: Object.fromEntries(products.map((p) => [p, g.goods[p].qty])) as Record<
      ProductId,
      number
    >,
    plants,
    lines: linesOf(g),
    faults: plants.filter((p) => p.broken).length,
    plots: plotsOf(g),
    luxury: luxuryOf(g),
    empire: empireView(g),
  };
}

/** 0–1 arası üretim ilerlemesi; saat değeri dışarıdan verilir (test edilebilir). */
export function progress(s: FactorySnapshot, now: number) {
  if (!s.units || s.readyAt <= s.startedAt) return 0;
  return Math.min(1, Math.max(0, (now - s.startedAt) / (s.readyAt - s.startedAt)));
}

/** Sanayi partisinin ilerlemesi (0–1). */
export function plantProgress(p: PlantView, now: number) {
  if (!p.queue || p.readyAt <= p.startedAt) return 0;
  return Math.min(1, Math.max(0, (now - p.startedAt) / (p.readyAt - p.startedAt)));
}

export const finishedGoods = (s: FactorySnapshot) =>
  Object.values(s.goods).reduce((a, b) => a + b, 0);

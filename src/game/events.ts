// Ekonomi motoru ile görsel/ses/haptik/bildirim katmanları arasındaki olay hattı.
//
// Olaylar iki ardışık kayıtlı oyun durumunun farkından türetilir; ekonomi motoruna
// kod eklenmez ve olaylar hiçbir zaman parayı, stoğu veya ödülü değiştirmez.
// Ödül ve teslim yalnızca SQLite işleminde bir kez yazılır; burada sadece haber verilir.
//
// Tekrar koruması:
//  - Olay kimliği deterministiktir: `${rev}:${type}:${key}`. Aynı geçiş tekrar
//    türetilirse (yeniden çizim, ekrana dönüş, uygulamanın yeniden açılışı) aynı kimlik
//    oluşur ve yayımlanmaz.
//  - Sürüm (rev) geri giderse ya da aynı kalırsa fark üretilmez; yalnızca taban güncellenir.
import {
  catalog,
  products,
  unlocked,
  type Game,
  type ProductId,
} from "../workshop.ts";
import { plantsOf, WEAR_LIMIT } from "./factoryState.ts";
import { netOf, WEAR_STOP, type Line } from "../production/engine.ts";

export const EVENT_TYPES = [
  "PRODUCTION_STARTED",
  "PRODUCTION_PROGRESS",
  "PRODUCTION_COMPLETED",
  "MATERIAL_PURCHASED",
  "PRODUCT_DELIVERED",
  "MACHINE_UPGRADED",
  "MACHINE_BREAKDOWN",
  "MACHINE_REPAIRED",
  "FACTORY_UNLOCKED",
  "LEVEL_UP",
  "RESEARCH_STARTED",
  "RESEARCH_COMPLETED",
] as const;
export type GameEventType = (typeof EVENT_TYPES)[number];

export type GameEvent = {
  id: string;
  type: GameEventType;
  rev: number;
  at: number;
  /** Olaya ait küçük, serileştirilebilir veri (adet, ürün, seviye…). */
  data: Record<string, string | number>;
};

/** İtibar her bu kadar puanda bir şirket seviyesi atlar (yalnızca görsel kutlama). */
export const REP_PER_LEVEL = 10;
export const companyLevel = (g: Pick<Game, "rep">) =>
  1 + Math.floor(Math.max(0, g.rep) / REP_PER_LEVEL);

type Research = { active?: unknown };
const researchOf = (g: Game) => {
  const r = (g as Game & { research?: Research }).research;
  return r && typeof r === "object" && typeof r.active === "string"
    ? r.active
    : "";
};

/** İki kayıtlı durum arasındaki olaylar. `prev` yoksa (ilk açılış) olay yok. */
export function deriveEvents(
  prev: Game | null,
  next: Game,
  at: number,
): GameEvent[] {
  if (!prev || next.rev <= prev.rev) return [];
  const out: GameEvent[] = [];
  const push = (
    type: GameEventType,
    key: string,
    data: GameEvent["data"] = {},
  ) => out.push({ id: `${next.rev}:${type}:${key}`, type, rev: next.rev, at, data });

  for (const m of Object.keys(next.materials) as (keyof Game["materials"])[]) {
    const gained = next.materials[m].qty - prev.materials[m].qty;
    const paid = next.materials[m].cost - prev.materials[m].cost;
    if (gained > 0 && paid > 0) push("MATERIAL_PURCHASED", m, { material: m, qty: gained });
  }
  if (!prev.job && next.job)
    push("PRODUCTION_STARTED", next.jobProduct, {
      product: next.jobProduct,
      units: next.job,
      readyAt: next.ready,
    });
  if (prev.job && prev.jobProduct) {
    const p = prev.jobProduct;
    const finished = next.goods[p].qty + next.sold + next.delivered >
      prev.goods[p].qty + prev.sold + prev.delivered;
    // Bitiş: iş kapandı ve ürün depoya girdi (aynı revizyonda satılmış olsa bile).
    if ((!next.job || next.ready !== prev.ready) && finished)
      push("PRODUCTION_COMPLETED", p, { product: p, units: prev.job });
  }
  if (next.delivered > prev.delivered)
    push("PRODUCT_DELIVERED", "order", {
      channel: "order",
      count: next.delivered - prev.delivered,
      cash: next.cash - prev.cash,
    });
  if (next.sold > prev.sold)
    push("PRODUCT_DELIVERED", "market", {
      channel: "market",
      qty: next.sold - prev.sold,
      cash: next.cash - prev.cash,
    });
  if (next.level > prev.level)
    push("MACHINE_UPGRADED", "workshop", { machine: "workshop", level: next.level });
  for (const p of products as ProductId[])
    if (!unlocked(prev, p) && unlocked(next, p))
      push("FACTORY_UNLOCKED", p, { line: p, name: catalog[p].name });
  if (companyLevel(next) > companyLevel(prev))
    push("LEVEL_UP", "company", { level: companyLevel(next) });

  // Sanayi hatları (varsa): satın alma, arıza, bakım ve teknoloji.
  const before = new Map(plantsOf(prev).map((p) => [p.id, p]));
  for (const p of plantsOf(next)) {
    const old = before.get(p.id);
    if (!old) {
      push("FACTORY_UNLOCKED", p.id, { line: p.id });
      continue;
    }
    if (!old.broken && p.broken)
      push("MACHINE_BREAKDOWN", p.id, { machine: p.id, wear: p.wear });
    if (old.broken && !p.broken)
      push("MACHINE_REPAIRED", p.id, { machine: p.id });
    if (p.technology > old.technology) {
      push("RESEARCH_COMPLETED", p.id, { machine: p.id, technology: p.technology });
      push("MACHINE_UPGRADED", p.id, { machine: p.id, level: p.technology });
    }
  }
  // Üretim ağı: hat kurulumu, kuyruğa alınan/biten işler, gelen tedarik, geliştirme ve bakım.
  const n0 = netOf(prev),
    n1 = netOf(next);
  if (n0 !== n1) {
    const old = new Map<string, Line>(n0.lines.map((l) => [l.id, l]));
    for (const l of n1.lines) {
      const o = old.get(l.id);
      if (!o) {
        push("FACTORY_UNLOCKED", l.id, { line: l.id, machine: l.machine });
        continue;
      }
      const added = l.jobs.length - o.jobs.length + (l.runs > o.runs ? o.jobs.filter((j) => !l.jobs.some((k) => k.start === j.start && k.item === j.item)).length : 0);
      if (added > 0) {
        const j = l.jobs[l.jobs.length - 1];
        push("PRODUCTION_STARTED", l.id, { product: j.item, units: j.lots, readyAt: j.ready, line: l.id });
      }
      if (l.runs > o.runs) push("PRODUCTION_COMPLETED", l.id, { product: l.item, units: l.runs - o.runs, line: l.id });
      if (l.tier > o.tier || Object.keys(l.mods).some((m) => l.mods[m as keyof Line["mods"]] > o.mods[m as keyof Line["mods"]]))
        push("MACHINE_UPGRADED", l.id, { machine: l.machine, level: l.tier });
      if (o.wear < WEAR_STOP && l.wear >= WEAR_STOP) push("MACHINE_BREAKDOWN", l.id, { machine: l.machine, wear: l.wear });
      if (o.wear > 0 && l.wear === 0 && !l.jobs.length) push("MACHINE_REPAIRED", l.id, { machine: l.machine });
    }
    const arrived = n0.deliveries.filter((d) => !n1.deliveries.some((x) => x.id === d.id));
    for (const d of arrived) push("MATERIAL_PURCHASED", d.id, { material: d.item, qty: d.qty });
  }
  const r0 = researchOf(prev),
    r1 = researchOf(next);
  if (r1 && r1 !== r0) push("RESEARCH_STARTED", r1, { topic: r1 });
  if (r0 && r1 !== r0) push("RESEARCH_COMPLETED", r0, { topic: r0 });
  return out;
}

/** Aşınma eşiği dışa açık: arayüz "bakım yaklaşıyor" uyarısı gösterebilir. */
export { WEAR_LIMIT };

export type Listener = (e: GameEvent) => void;

/**
 * Tekrarsız olay dağıtıcısı. Ekonomiden bağımsızdır: dinleyici yoksa ya da bir
 * dinleyici hata verirse oyun durumu etkilenmez.
 */
export class GameEventBus {
  private listeners = new Map<GameEventType | "*", Set<Listener>>();
  private seen = new Set<string>();
  private order: string[] = [];
  private base: Game | null = null;
  private progressStep = new Map<string, number>();
  readonly limit: number;
  constructor(limit = 512) {
    this.limit = limit;
  }

  on(type: GameEventType | "*", fn: Listener) {
    let set = this.listeners.get(type);
    if (!set) this.listeners.set(type, (set = new Set()));
    set.add(fn);
    return () => {
      set.delete(fn);
    };
  }

  /** Yeni kayıtlı durumu bildirir; yalnızca daha yeni revizyon olay üretir. */
  sync(next: Game, at: number) {
    const prev = this.base;
    if (prev && next.rev < prev.rev) {
      // Kurtarma kopyasından dönüş: olay yok, yeni taban.
      this.base = next;
      return [];
    }
    if (prev && next.rev === prev.rev) return [];
    this.base = next;
    return this.publish(deriveEvents(prev, next, at));
  }

  /**
   * Süren üretimin ilerlemesini `steps` eşit adımla yayımlar (varsayılan %10).
   * Aynı adım bir kez yayımlanır; saat geri giderse yeni olay çıkmaz.
   */
  progress(g: Game, ratio: number, at: number, steps = 10) {
    if (!g.job) return [];
    const key = `${g.rev}:${g.ready}`;
    const step = Math.floor(Math.min(1, Math.max(0, ratio)) * steps);
    if (step <= (this.progressStep.get(key) ?? 0)) return [];
    this.progressStep.clear();
    this.progressStep.set(key, step);
    return this.publish([
      {
        id: `${g.rev}:PRODUCTION_PROGRESS:${g.ready}:${step}`,
        type: "PRODUCTION_PROGRESS",
        rev: g.rev,
        at,
        data: { product: g.jobProduct, ratio: step / steps },
      },
    ]);
  }

  /** Dış kaynaklı olaylar (ileride araştırma, bildirim) için; aynı kimlik bir kez. */
  publish(events: GameEvent[]) {
    const delivered: GameEvent[] = [];
    for (const e of events) {
      if (this.seen.has(e.id)) continue;
      this.remember(e.id);
      delivered.push(e);
      for (const key of [e.type, "*"] as const)
        for (const fn of this.listeners.get(key) ?? [])
          try {
            fn(e);
          } catch {
            // Görsel/ses katmanındaki hata ekonomiyi durdurmaz.
          }
    }
    return delivered;
  }

  private remember(id: string) {
    this.seen.add(id);
    this.order.push(id);
    while (this.order.length > this.limit) this.seen.delete(this.order.shift()!);
  }

  clear() {
    this.listeners.clear();
  }
}

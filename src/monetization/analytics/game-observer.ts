// Oyun durumu farkından yalnız GÖZLEM: üretim/satış/makine/gelir-gider boyutları ve kilometre taşları.
// Ekonomi mantığına dokunmaz, oyun durumunu değiştirmez. Kimlik/kayıt verisi taşımaz (ürün/makine/komut kodları).
import { deriveEvents } from "../../game/events.ts";
import { netOf } from "../../production/engine.ts";
import { products, type Game } from "../../workshop.ts";
import type { DimKind, LiveEventType } from "./live.ts";

export type GameSink = { dim(kind: DimKind, key: unknown, n?: number): void; event(type: LiveEventType, detail?: unknown): void };
/** Ekonomik olmayan durum eşitlemeleri gelir/gider sayılmaz. Ödül (`reward`) ve satın alma/hibe (`grant`) kendi
 * kategorileriyle gelir kaynağı olarak görünür: ekonomi dengesinde ücretsiz/ücretli para payı ölçülebilsin. */
const NOT_MONEY = new Set(["liveSync", "expire"]);
const MILESTONES = new Set(["LEVEL_UP", "TIER_UP", "MEGA_COMPLETED", "COMPANY_ACQUIRED"]);

/** `cmd`: bu geçişi doğuran son oyun komutu (gelir/gider kategorisi); bilinmiyorsa "other". */
export function observeGame(prev: Game | null | undefined, next: Game, cmd: string, sink: GameSink, at: number = Date.now()): void {
  if (!prev || next.rev <= prev.rev) return;
  for (const e of deriveEvents(prev, next, at)) {
    if (e.type === "PRODUCTION_STARTED") {
      const line = typeof e.data.line === "string" ? e.data.line : "";
      sink.dim("produce", e.data.product, Number(e.data.units) || 1);
      sink.dim("machine", line ? (netOf(next).lines.find((l) => l.id === line)?.machine ?? "line") : "workshop", 1);
    } else if (MILESTONES.has(e.type)) sink.event("milestone", e.type.toLowerCase() + ":" + e.id.split(":").slice(2).join(":"));
  }
  const sameDay = next.marketDay === prev.marketDay;
  for (const p of products) {
    const n = sameDay ? next.taken[p] - prev.taken[p] : next.taken[p];
    if (n > 0) sink.dim("sell", p, n);
  }
  if (next.delivered > prev.delivered) {
    const open = new Set(next.orders.map((o) => o.id));
    for (const o of prev.orders) if (!open.has(o.id)) sink.dim("sell", o.product, o.qty);
  }
  if (!NOT_MONEY.has(cmd)) {
    const delta = next.cash - prev.cash;
    if (delta > 0) sink.dim("earn", cmd || "other", delta);
    else if (delta < 0) sink.dim("spend", cmd || "other", -delta);
  }
}

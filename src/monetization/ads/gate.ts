// Reklam GÖSTERİLMEDEN önce kapı: oyuncu hakkı olmayan reklamı izlemesin (izlenip ödül verilmemesi
// kabul edilemez). Kurallar src/monetization/grant.ts `applyGrant` ile birebir aynıdır ve
// tests/ads.test.mjs motorla tutarlılığını sınar; ayrıca reklam süresi için güvenlik payı bırakır.
import type { Game } from "../../workshop.ts";
import { adCount, adLeft, adRules, AD_DAILY_TOTAL, AD_MIN_GAP, BOOST_MAX_MS, DAY_MS, localDay, type AdKind } from "../rewards.ts";
import { AD_MARGIN_MS } from "./config.ts";
import { adText } from "./strings.ts";

const MIN = 60_000;
export type GateGame = Pick<Game, "rewards" | "job" | "ready" | "plants">;
export type GateReason = "kindCap" | "total" | "gap" | "login" | "doubled" | "tasks" | "boost" | "noJob" | "midnight";
export type Gate = { ok: true } | { ok: false; reason: GateReason; message: string };

const no = (reason: GateReason): Gate => ({ ok: false, reason, message: adText.gate[reason] });

/** `tz`: cihaz saat dilimi (dakika, UTC'den ileri +); `at`: şimdi (ms). */
export function adGate(g: GateGame, kind: AdKind, at: number, tz: number): Gate {
  const today = localDay(at, tz);
  // Yerel gün değiştiyse günlük sayaçlar sıfırdır (motordaki rollRewards).
  const fresh = today > g.rewards.day;
  const r = fresh ? { ...g.rewards, ads: {}, doubled: 0, tasks: [] } : g.rewards;
  const midnightSoon = (today + 1) * DAY_MS - tz * MIN - at < AD_MARGIN_MS;
  if (kind === "double") {
    if (r.loginDay !== today) return no("login");
    if (r.doubled) return no("doubled");
    if (midnightSoon) return no("midnight");
  }
  if (kind === "taskBonus") {
    if (!r.tasks.length) return no("tasks");
    if (midnightSoon) return no("midnight");
  }
  if (kind === "boost" && r.boostUntil - at > BOOST_MAX_MS - (adRules.boost.minutes ?? 0) * MIN) return no("boost");
  if (kind === "speedup") {
    // Motor 1 dakikadan az kalan işi kabul etmez; izleme süresi için pay bırakılır.
    const running =
      (g.job > 0 && g.ready - at >= AD_MARGIN_MS) ||
      Object.values(g.plants).some((p) => p && p.queue > 0 && p.ready - at >= AD_MARGIN_MS);
    if (!running) return no("noJob");
  }
  if (adLeft(r, kind) < 1) return no("kindCap");
  if (adCount(r) >= AD_DAILY_TOTAL) return no("total");
  if (r.lastAdAt && at - r.lastAdAt < AD_MIN_GAP) return no("gap");
  return { ok: true };
}

/** Bugün bu tür için kalan hak (yeni güne dönmüşse tam hak). */
export function adRemaining(g: Pick<Game, "rewards">, kind: AdKind, at: number, tz: number) {
  const fresh = localDay(at, tz) > g.rewards.day;
  return fresh ? adRules[kind].cap : adLeft(g.rewards, kind);
}

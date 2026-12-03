// Premium teklif uygunluğu: yalnız gerçek oyun durumuna bağlı, rahatsız etmeyen kurallar.
// Fiyat, indirim veya geri sayım YOKTUR; fiyat mağaza ekranında App Store'dan gelir.
import type { Game } from "../../workshop.ts";
import type { Entitlement, IapId } from "../catalog.ts";

export type OfferId = Extract<IapId, "premium_production" | "luxury_factory">;
/** Öncelik sırası: aynı gün en fazla bir teklif gösterilir. */
export const OFFER_ORDER: readonly OfferId[] = ["premium_production", "luxury_factory"];
export const isOfferId = (v: unknown): v is OfferId => typeof v === "string" && (OFFER_ORDER as readonly string[]).includes(v);

/** Teklifin verdiği kalıcı avantaj ve oyun koşulu (kurulu fabrika/sektör sayısı). */
const RULES: Record<OfferId, { owns: Entitlement; minPlants: number }> = {
  premium_production: { owns: "production", minPlants: 1 },
  luxury_factory: { owns: "luxury", minPlants: 3 },
};

export const plantCount = (g: Pick<Game, "plants">) => Object.keys(g.plants).length;

/** Oyuncunun durumu bu teklife uygun mu (sahiplik ve ilerleme). */
export function offerEligible(g: Pick<Game, "plants" | "owned">, id: OfferId): boolean {
  const rule = RULES[id];
  if (g.owned.includes(rule.owns) || g.owned.includes("empire")) return false;
  return plantCount(g) >= rule.minPlants;
}

export type OfferState = { dismissed: readonly string[]; shownDay: number; shownId: string };

/**
 * Bugün gösterilecek teklif: kapatılanlar kalıcı olarak elenir, gün başına en fazla bir teklif.
 * Bugün başka bir teklif gösterildiyse null döner (o gün ikinci teklif yok).
 */
export function pickOffer(g: Pick<Game, "plants" | "owned">, state: OfferState, today: number): OfferId | null {
  const open = OFFER_ORDER.filter((id) => offerEligible(g, id) && !state.dismissed.includes(id));
  if (state.shownDay === today) return open.find((id) => id === state.shownId) ?? null;
  return open[0] ?? null;
}

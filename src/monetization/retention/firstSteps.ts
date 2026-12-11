// "İlk adımlar": yeni oyuncuyu ilk oturumda yönlendiren sıra. Kayıttan türetilir; mevcut hedefleri
// (`goals`) ve ödüllü görevleri (`milestones`) kullanır, yeni kural veya ödül eklemez.
import type { Game } from "../../workshop.ts";
import { monetization as s } from "../../i18n/monetization.ts";
import { ROUTES } from "../../game/advisor.ts";
import { milestones, STARTER_CHAIN, type Milestone } from "../../milestones.ts";

/** Görevin yapıldığı ekran (görev kartındaki "Git"). */
const ROUTE: Partial<Record<Milestone, string>> = {
  starterSale: ROUTES.market,
  firstSale: ROUTES.market,
  starterOrder: ROUTES.orders,
  starterUpgrade: ROUTES.staff,
  starterDeposit: ROUTES.bank,
  starterLoan: ROUTES.bank,
  supplier: ROUTES.orders,
  starterBulk: ROUTES.market,
  starterPlant: "/sanayi",
};

export type FirstStep = {
  key: string;
  title: string;
  /** Nasıl yapılır (tek cümle). */
  hint: string;
  current: number;
  target: number;
  done: boolean;
  route: string;
  /** Ödüllü görev adımı: kasaya girecek tutar (kuruş) ve `reward` komutunun kimliği. */
  reward?: number;
  claim?: Milestone;
  /** Hedefe ulaşıldı, ödül henüz alınmadı. */
  claimable?: boolean;
};

export function firstSteps(g: Game): FirstStep[] {
  const hints = s.firstSteps.chain as unknown as Record<string, string>;
  return STARTER_CHAIN.map((id) => {
    const rule = milestones[id];
    const claimed = g.claimed.includes(id);
    const value = Math.min(rule.progress(g), rule.goal);
    return {
      key: "milestone:" + id,
      title: rule.name,
      hint: hints[id] ?? rule.detail,
      current: claimed ? rule.goal : value,
      target: rule.goal,
      done: claimed,
      route: ROUTE[id] ?? ROUTES.tasks,
      reward: rule.reward,
      claim: id,
      claimable: !claimed && value >= rule.goal,
    };
  });
}

/** Sıradaki (ilk tamamlanmamış) adım ve ondan sonraki en fazla iki adım. */
export function stepWindow(steps: FirstStep[]) {
  const open = steps.filter((s) => !s.done);
  return { done: steps.length - open.length, total: steps.length, active: open[0] ?? null, next: open.slice(1, 3) };
}

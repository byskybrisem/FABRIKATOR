// "İlk adımlar": yeni oyuncuyu ilk oturumda yönlendiren sıra. Kayıttan türetilir; mevcut hedefleri
// (`goals`) ve ödüllü görevleri (`milestones`) kullanır, yeni kural veya ödül eklemez.
import type { Game } from "../../workshop.ts";
import { goals } from "../../game/progression.ts";
import { ROUTES } from "../../game/advisor.ts";
import { milestones, type Milestone } from "../../milestones.ts";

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
  const goal = Object.fromEntries(goals(g).map((x) => [x.key, x])) as Record<string, ReturnType<typeof goals>[number]>;
  const fromGoal = (key: string, hint: string): FirstStep => ({
    key,
    title: goal[key].label,
    hint,
    current: goal[key].current,
    target: goal[key].target,
    done: goal[key].done,
    route: goal[key].route,
  });
  const fromMilestone = (id: Milestone, title: string, hint: string): FirstStep => {
    const rule = milestones[id];
    const claimed = g.claimed.includes(id);
    const value = Math.min(rule.progress(g), rule.goal);
    return {
      key: "milestone:" + id,
      title,
      hint,
      current: claimed ? rule.goal : value,
      target: rule.goal,
      done: claimed,
      route: ROUTES.tasks,
      reward: rule.reward,
      claim: id,
      claimable: !claimed && value >= rule.goal,
    };
  };
  return [
    fromGoal("firstSale", "Tedarikten malzeme al, personeli hatta ata, üret ve Satış ekranından sat."),
    fromMilestone("firstSale", "İlk sevkiyat ödülü", "10 ürünü sat; ödülü Görevler ekranından al."),
    fromGoal("secondWorker", "Personel ekranından ikinci çalışanı işe al."),
    fromGoal("firstOrder", "Siparişler ekranından bir müşteri siparişini üretip teslim et."),
    fromMilestone("supplier", "Güvenilir tedarikçi ödülü", "3 müşteri siparişini tamamla; ödülü Görevler ekranından al."),
    fromGoal("machine2", "Personel ekranından makineyi yükselt."),
  ];
}

/** Sıradaki (ilk tamamlanmamış) adım ve ondan sonraki en fazla iki adım. */
export function stepWindow(steps: FirstStep[]) {
  const open = steps.filter((s) => !s.done);
  return { done: steps.length - open.length, total: steps.length, active: open[0] ?? null, next: open.slice(1, 3) };
}

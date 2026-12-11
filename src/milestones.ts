import type { Game } from "./workshop.ts";
import { localized } from "./i18n/lazy.ts";
// Sayaçlar monoton olmalı: alınan ödül, kayıt doğrulamasında ilerleme >= hedef koşulunu her zaman sağlar.
export const milestones = {
  starterSale: { name: "", goal: 1, reward: 10000, detail: "", progress: (g: Game) => g.sold },
  starterOrder: { name: "", goal: 1, reward: 15000, detail: "", progress: (g: Game) => g.delivered },
  starterUpgrade: { name: "", goal: 2, reward: 30000, detail: "", progress: (g: Game) => g.level },
  starterDeposit: { name: "", goal: 1, reward: 10000, detail: "", progress: (g: Game) => (g.interestIncome > 0 ? 1 : 0) },
  starterLoan: { name: "", goal: 1, reward: 20000, detail: "", progress: (g: Game) => g.onTime },
  starterBulk: { name: "", goal: 50, reward: 40000, detail: "", progress: (g: Game) => g.sold },
  starterPlant: { name: "", goal: 1, reward: 50000, detail: "", progress: (g: Game) => Object.keys(g.plants).length },
  firstSale: { name: "", goal: 10, reward: 25000, detail: "", progress: (g: Game) => g.sold },
  supplier: { name: "", goal: 3, reward: 90000, detail: "", progress: (g: Game) => g.delivered },
  producer: { name: "", goal: 250, reward: 150000, detail: "", progress: (g: Game) => g.sold },
  industrialist: { name: "", goal: 3, reward: 450000, detail: "", progress: (g: Game) => Object.keys(g.plants).length },
  group: { name: "", goal: 7, reward: 1000000, detail: "", progress: (g: Game) => Object.keys(g.plants).length },
};
for (const [id, row] of Object.entries(milestones)) for (const f of ["name", "detail"] as const) localized(row, f, `namesCorp:milestones.${id}.${f}`);
export type Milestone = keyof typeof milestones;
export const milestoneIds = Object.keys(milestones) as Milestone[];
export function rewardTotal(claimed: Milestone[]) {
  return claimed.reduce((sum,id) => sum + milestones[id].reward,0);
}
/** Başlangıç görev zinciri: her görev bir sonraki mekaniği öğretir (sıra = gösterim sırası). */
export const STARTER_CHAIN: Milestone[] = ["starterSale", "firstSale", "starterOrder", "starterUpgrade", "starterDeposit", "starterLoan", "supplier", "starterBulk", "starterPlant"];

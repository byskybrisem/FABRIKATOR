import type { Game } from "./workshop.ts";
import { localized } from "./i18n/lazy.ts";
export const milestones = {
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

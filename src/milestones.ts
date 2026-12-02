import type { Game } from "./workshop.ts";
export const milestones = {
  firstSale: { name: "İlk sevkiyat", goal: 10, reward: 25000, detail: "10 ürünü müşteriye teslim et.", progress: (g: Game) => g.sold },
  supplier: { name: "Güvenilir tedarikçi", goal: 3, reward: 90000, detail: "3 müşteri siparişini tamamla.", progress: (g: Game) => g.delivered },
  producer: { name: "Seri üretici", goal: 250, reward: 150000, detail: "250 ürün sat.", progress: (g: Game) => g.sold },
  industrialist: { name: "Sanayici", goal: 3, reward: 450000, detail: "3 ek fabrika kur.", progress: (g: Game) => Object.keys(g.plants).length },
  group: { name: "Sanayi grubu", goal: 7, reward: 1000000, detail: "7 sanayi sektöründe fabrika kur.", progress: (g: Game) => Object.keys(g.plants).length },
};
export type Milestone = keyof typeof milestones;
export const milestoneIds = Object.keys(milestones) as Milestone[];
export function rewardTotal(claimed: Milestone[]) {
  return claimed.reduce((sum,id) => sum + milestones[id].reward,0);
}

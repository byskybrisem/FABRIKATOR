import type { Entry } from "../../store.ts";
import type { Game } from "../../workshop.ts";

const ACTIONS: Readonly<Record<string, string>> = {
  plantBuy: "factory_built",
  start: "production_started",
  plantStart: "production_started",
  lineQueue: "production_started",
  finish: "production_completed",
  plantFinish: "production_completed",
  sell: "sale",
  plantSell: "sale",
  netSell: "sale",
  deliver: "sale",
  upgrade: "upgrade",
  plantResearch: "upgrade",
  lineUpgrade: "upgrade",
  depotUpgrade: "upgrade",
};

const CATEGORIES = new Set([
  "buy", "hire", "fire", "assign", "unassign", "start", "sell", "upgrade", "salvage",
  "accept", "decline", "counter", "reserve", "deliver", "finish", "reward", "grant",
  "shareBuy", "shareSell", "plantBuy", "plantStart", "plantFinish", "plantSell",
  "plantResearch", "plantService", "payroll", "expire", "deposit", "withdraw", "borrow",
  "repay", "bank", "lineBuy", "lineQueue", "lineUpgrade", "lineService", "lineCancel", "supply",
  "netSell", "depotUpgrade", "netTick",
]);

export function committedFacts(entry: Entry) {
  const category = CATEGORIES.has(entry.kind) ? entry.kind : "other";
  return {
    action: Object.hasOwn(ACTIONS, category) ? ACTIONS[category] : undefined,
    cash: entry.kind !== "opening" && entry.movement !== 0
      ? {
          direction: entry.movement > 0 ? "cash_in" : "cash_out",
          params: { category, cash_minor: Math.abs(entry.movement), balance_minor: entry.balance },
        }
      : undefined,
  };
}

export function reachedMilestones(before: Game, after: Game) {
  const started = (g: Game) => g.job > 0 || Object.values(g.goods).some((stock) => stock.qty > 0) || sold(g);
  const sold = (g: Game) => g.sold > 0 || g.delivered > 0;
  const stages = [
    ["onboarding_staff", before.staff > 0, after.staff > 0],
    ["onboarding_assigned", before.workers > 0, after.workers > 0],
    ["onboarding_material", Object.values(before.materials).some((m) => m.qty > 0),
      Object.values(after.materials).some((m) => m.qty > 0)],
    ["onboarding_production", started(before), started(after)],
    ["tutorial_complete", started(before) && sold(before), started(after) && sold(after)],
  ] as const;
  return stages.flatMap(([name, was, is]) => !was && is ? [name] : []);
}

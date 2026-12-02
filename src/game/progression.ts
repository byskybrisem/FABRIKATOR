// Görünür ilerleme: şirket seviyesi, sıradaki ürün hattının açılma koşulları ve hedefler.
// Yalnızca var olan kurallardan (catalog.unlock, itibar, makine seviyesi) türetilir;
// ödül vermez, yeni kural eklemez. Henüz oyunda olmayan sektörler gösterilmez.
import { catalog, profit, products, unlocked, type Game, type ProductId } from "../workshop.ts";
import { companyLevel, REP_PER_LEVEL } from "./events.ts";
import { money } from "../design/format.ts";
import { t } from "../i18n/index.ts";
import { ROUTES } from "./advisor.ts";

export type Requirement = {
  key: "rep" | "level";
  label: string;
  hint: string;
  current: number;
  target: number;
  met: boolean;
  route: string;
};

export type Unlock = {
  id: ProductId;
  name: string;
  open: boolean;
  requirements: Requirement[];
  /** 0–1: karşılanan koşulların ortalama ilerlemesi. */
  progress: number;
  benefits: string[];
};

export function unlockOf(g: Game, id: ProductId): Unlock {
  const r = catalog[id];
  const req: Requirement[] = [];
  if (r.unlock?.rep)
    req.push({
      key: "rep",
      label: t.progression.rep,
      hint: t.progression.repHint,
      current: g.rep,
      target: r.unlock.rep,
      met: g.rep >= r.unlock.rep,
      route: ROUTES.orders,
    });
  if (r.unlock?.level)
    req.push({
      key: "level",
      label: t.progression.machine,
      hint: t.progression.machineHint,
      current: g.level,
      target: r.unlock.level,
      met: g.level >= r.unlock.level,
      route: ROUTES.staff,
    });
  const progress = req.length
    ? req.reduce((s, q) => s + Math.min(1, q.current / q.target), 0) / req.length
    : 1;
  return {
    id,
    name: r.name,
    open: unlocked(g, id),
    requirements: req,
    progress,
    benefits: [t.progression.benefitLine, t.progression.benefitPrice(money(r.basePrice)), t.progression.benefitBatch(r.batch)],
  };
}

/** Sıradaki kilitli hat: açılmaya en yakın olan. Hepsi açıksa null. */
export function nextUnlock(g: Game): Unlock | null {
  const locked = products.map((p) => unlockOf(g, p)).filter((u) => !u.open);
  if (!locked.length) return null;
  return locked.sort((a, b) => b.progress - a.progress)[0];
}

/** Motorun itibar üst sınırı (`validate`: 0–100). */
export const MAX_REP = 100;

export function levelInfo(g: Game) {
  const level = companyLevel(g);
  // İtibar tavandaysa seviye de son seviyedir: çubuk dolu, sonraki eşik gösterilmez.
  if (g.rep >= MAX_REP) return { level, progress: 1, toNext: 0, nextAt: MAX_REP, maxed: true };
  const into = Math.max(0, g.rep) % REP_PER_LEVEL;
  return { level, progress: into / REP_PER_LEVEL, toNext: REP_PER_LEVEL - into, nextAt: level * REP_PER_LEVEL, maxed: false };
}

export type Goal = { key: keyof typeof t.goals; label: string; current: number; target: number; done: boolean; route: string };

/** Yalnızca gösterim: oyunun durumundan türetilen hedefler; ödül veya kural eklemez. */
export function goals(g: Game): Goal[] {
  const make = (key: Exclude<keyof typeof t.goals, "title">, current: number, target: number, route: string): Goal => ({
    key,
    label: t.goals[key],
    current: Math.min(current, target),
    target,
    done: current >= target,
    route,
  });
  return [
    make("firstSale", g.sold, 1, ROUTES.market),
    make("secondWorker", g.staff, 2, ROUTES.staff),
    make("machine2", g.level, 2, ROUTES.staff),
    make("firstOrder", g.delivered, 1, ROUTES.orders),
    make("profit", profit(g) > 0 ? 1 : 0, 1, ROUTES.finance),
    make("fullCrew", g.staff, 3, ROUTES.staff),
    make("rep30", g.rep, 30, ROUTES.orders),
    make("machine3", g.level, 3, ROUTES.staff),
  ];
}

/** Aktif hedef: tamamlanmamış ilk hedef. */
export const activeGoal = (g: Game) => goals(g).find((x) => !x.done) ?? null;

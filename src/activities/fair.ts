// Fuar: üç günlük deterministik dönemler, tema ağırlıklı tasarım puanı, bütçe kademesi, 4 rakip ve ödül.
import { engineProduction as P } from "../i18n/engineProduction.ts";
import { day, DAY, type Game, type Command, type Arg } from "../workshop.ts";
import { items } from "../production/catalog.ts";
import { MAX_REP } from "../game/progression.ts";
import { hash32, unit } from "../empire/macro.ts";
import { MAX_MODULE } from "../production/engine.ts";
import type { FairEntry, FairResult } from "./types.ts";
import {
  FAIR_DAYS, FAIR_THEMES, FAIR_CRITERIA, FAIR_WEIGHTS, FAIR_BUDGET_TL, FAIR_LEVEL_MULT, FAIR_RIVALS, FAIR_SALVAGE_PCT,
  FAIR_PRIZE_X10, FAIR_REP, type FairTheme, type FairCriterion,
} from "./data.ts";

export type Design = { cat: string; q: number; d: number; i: number; tier: number };
export type Scores = Record<FairCriterion, number>;
export type FairInfoItem = {
  id: string;
  k: number;
  theme: FairTheme;
  weights: Record<FairCriterion, number>;
  level: number;
  prestige: boolean;
  closes: number;
  /** Kademe 1–4 bütçeleri (kuruş). */
  budgets: number[];
  /** 1., 2., 3. ödül (kuruş). */
  prizes: number[];
};

const clamp = (v: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));
const WORKSHOP = ["chair", "table", "shelf"];

/** Fuar seviyesi: 1; ≥3 hat veya ≥2 fabrika 2; kurumsal katman veya ≥8 hat 3. */
export function fairLevel(g: Game): number {
  const lines = g.net.lines.length;
  if (g.corp.on || lines >= 8) return 3;
  if (lines >= 3 || Object.keys(g.plants).length >= 2) return 2;
  return 1;
}
const kOf = (g: Game, now: number) => Math.floor((day(g, now) - 1) / FAIR_DAYS);
export const themeOf = (g: Game, k: number): FairTheme => FAIR_THEMES[hash32(g.born, k, 501) % FAIR_THEMES.length];
const budgetsOf = (lv: number, pres: boolean) => FAIR_BUDGET_TL.map((tl) => tl * 100 * FAIR_LEVEL_MULT[lv - 1] * (pres ? 2 : 1));
const prizesOf = (lv: number, pres: boolean) =>
  [1, 2, 3].map((r) => Math.round((FAIR_PRIZE_X10[r] * FAIR_BUDGET_TL[1] * 100 * FAIR_LEVEL_MULT[lv - 1] * (pres ? 2 : 1)) / 10));

function infoOf(g: Game, k: number): FairInfoItem {
  const level = fairLevel(g);
  const prestige = level === 3 && k % 4 === 3;
  const theme = themeOf(g, k);
  return {
    id: `F${k}`, k, theme, weights: FAIR_WEIGHTS[theme], level, prestige,
    closes: g.born + (FAIR_DAYS * k + FAIR_DAYS) * DAY, budgets: budgetsOf(level, prestige), prizes: prizesOf(level, prestige),
  };
}
/** Güncel ve sonraki fuarın bilgisi. */
export function fairInfo(g: Game, now: number): { current: FairInfoItem; next: FairInfoItem } {
  const k = kOf(g, now);
  return { current: infoOf(g, k), next: infoOf(g, k + 1) };
}

/** Oyuncunun elinde olan ürünler: atölye mobilyası (satılmış/üretilmiş) ve ağ ürünleri (depoda veya hatta). */
export function fairCategories(g: Game): string[] {
  const out: string[] = [];
  for (const p of WORKSHOP) {
    const gd = (g.goods as Record<string, { qty: number } | undefined>)[p];
    if (g.sold > 0 || (gd && gd.qty > 0)) out.push(p);
  }
  const add = (id: string) => {
    if (id && items[id] && !out.includes(id)) out.push(id);
  };
  for (const [id, s] of Object.entries(g.net.stock)) if (s.qty > 0) add(id);
  for (const l of g.net.lines) add(l.item);
  return out;
}

const expertise = (g: Game, cat: string) => {
  const n = WORKSHOP.includes(cat) ? g.sold : g.net.lines.reduce((s, l) => s + (l.item === cat ? l.runs : 0), 0);
  return clamp(Math.round(2.5 * Math.log2(1 + n)), 0, 10);
};
const techBonus = (g: Game) => Math.min(10, Math.max(0, ...Object.values(g.plants).map((p) => ((p?.technology ?? 1) - 1) * 5)));
export const capOf = (tier: number) => 6 + 2 * tier;

function raw(q: number, d: number, i: number, tier: number, exp: number, tech: number): Scores {
  return {
    quality: clamp(20 * q + exp),
    durability: clamp(20 * d),
    innovation: clamp(20 * i + tech),
    cost: clamp(100 - 12 * (q + d) - 4 * i),
    reliability: clamp(100 - Math.max(0, 15 * i - 10 * tier - exp)),
  };
}
const totalX = (s: Scores, theme: FairTheme) => FAIR_CRITERIA.reduce((a, c) => a + FAIR_WEIGHTS[theme][c] * s[c], 0);

/** Tasarım geçerli mi? Boş dize = geçerli. */
export function designCheck(g: Game, x: Design): string {
  const ok = (v: number) => Number.isInteger(v) && v >= 1 && v <= 5;
  if (!ok(x.q) || !ok(x.d) || !ok(x.i) || !Number.isInteger(x.tier) || x.tier < 1 || x.tier > 4) return P.activities.fair.badDesign;
  if (x.q + x.d + x.i > capOf(x.tier)) return P.activities.fair.pointLimit;
  if (x.d > x.q + 1) return P.activities.fair.durability;
  if (!fairCategories(g).includes(x.cat)) return P.activities.fair.noCategory;
  return "";
}
/** Saf puanlama: ölçüt puanları (0–100) ve tema ağırlıklı toplam (0–100, iki ondalık duyarlığın 100 katı: total100). */
export function scoreDesign(g: Game, x: Design, theme: FairTheme): { scores: Scores; total: number; total100: number } {
  const scores = raw(x.q, x.d, x.i, x.tier, expertise(g, x.cat), techBonus(g));
  const t = totalX(scores, theme);
  return { scores, total: Math.round(t / 100), total100: t };
}

/** Temaya göre en iyi geçerli tasarım (kaba kuvvet; deterministik). */
function best(theme: FairTheme, tier: number, cap: number, exp: number, tech: number) {
  let top = { q: 1, d: 1, i: 1, t: -1 };
  for (let q = 1; q <= 5; q++)
    for (let d = 1; d <= Math.min(5, q + 1); d++)
      for (let i = 1; i <= 5; i++) {
        if (q + d + i > cap) continue;
        const t = totalX(raw(q, d, i, tier, exp, tech), theme);
        if (t > top.t) top = { q, d, i, t };
      }
  return top;
}
export function bestDesign(g: Game, cat: string, theme: FairTheme, tier: number): Design {
  const b = best(theme, tier, capOf(tier), expertise(g, cat), techBonus(g));
  return { cat, q: b.q, d: b.d, i: b.i, tier };
}

type Ranked = { name: string; scores: Scores; total: number };
function rivals(g: Game, k: number, theme: FairTheme): Ranked[] {
  const out: Ranked[] = [];
  for (let r = 0; r < FAIR_RIVALS; r++) {
    const cap = 9 + (hash32(g.born, k, 511, r) % 5);
    const tier = clamp(Math.floor((cap - 6) / 2), 1, 4);
    const exp = hash32(g.born, k, 512, r) % 5;
    const b = best(theme, tier, cap, exp, 0);
    const skill = 88 + (hash32(g.born, k, 513, r) % 13);
    const s = raw(b.q, b.d, b.i, tier, exp, 0);
    const jury = 950 + Math.floor(unit(g.born, k, 514, r) * 101);
    out.push({ name: String(r), scores: s, total: (totalX(s, theme) * skill * jury) / 100_000 });
  }
  return out;
}

/** Süresi dolan, çözülmemiş girişleri bir kez sonuçlandırır. */
export function fairTick(g: Game, now: number): void {
  for (const e of g.act.fair.entries) if (!e.result && e.closes <= now) resolve(g, e);
}
export function fairDue(g: Game, now: number): boolean {
  return g.act.fair.entries.some((e) => !e.result && e.closes <= now);
}

function resolve(g: Game, e: FairEntry): void {
  const k = Number(e.id.slice(1));
  const theme = themeOf(g, k);
  const lv = e.lv ?? 1, pres = !!e.pres;
  const des: Design = { cat: e.design.cat, q: e.design.quality, d: e.design.durability, i: e.design.innovation, tier: e.tier ?? 1 };
  const ps = raw(des.q, des.d, des.i, des.tier, expertise(g, des.cat), techBonus(g));
  const jury = 950 + Math.floor(unit(g.born, k, 514, 99) * 101);
  const pTotal = (totalX(ps, theme) * jury) / 1000;
  const rs = rivals(g, k, theme);
  const rank = 1 + rs.filter((r) => r.total > pTotal).length;
  const win = rank === 1 ? { scores: ps, total: pTotal } : rs.reduce((a, b) => (b.total > a.total ? b : a));
  const prize =
    rank <= 3 ? prizesOf(lv, pres)[rank - 1] : Math.floor((e.spent * FAIR_SALVAGE_PCT) / 100);
  let rep = rank <= 3 ? FAIR_REP[rank] : 0;
  if (rank === 1 && lv === 3) rep = 8;
  let reward: string | null = null;
  if (rank === 1) {
    const top = [...g.net.lines].sort((a, b) => b.runs - a.runs)[0];
    const mod = (m: "care" | "quality") => {
      if (top && top.mods[m] < MAX_MODULE) {
        top.mods[m]++;
        return m;
      }
      g.act.market.vouchers++;
      return "voucher";
    };
    if (theme === "dayaniklilik") reward = mod("care");
    else if (theme === "inovasyon") reward = mod("quality");
    else if (theme === "ekonomik") {
      g.act.boosts.wearUntil = Math.max(g.act.boosts.wearUntil, e.closes + DAY);
      reward = "wear";
    } else {
      g.act.market.vouchers++;
      reward = "voucher";
      if (theme === "kalite") rep += 2;
    }
  }
  g.cash += prize;
  g.act.prizes += prize;
  g.rep = Math.min(MAX_REP, g.rep + rep);
  const scores: Record<string, number> = {};
  for (const c of FAIR_CRITERIA) {
    scores["p_" + c] = ps[c];
    scores["w_" + c] = win.scores[c];
  }
  scores.p_total = Math.round(pTotal / 100);
  scores.w_total = Math.round(win.total / 100);
  const result: FairResult = { rank, field: FAIR_RIVALS + 1, scores, prize, reward };
  e.result = result;
}

export function fairCommand(g: Game, cmd: Command, now: number, arg: Arg): string {
  fairTick(g, now);
  if (cmd !== "actFairEnter") return "";
  const a = arg.act ?? {};
  const cur = fairInfo(g, now).current;
  if (a.id !== undefined && String(a.id) !== cur.id) return P.activities.fair.fairClosedThis;
  if (cur.closes <= now) return P.activities.fair.fairClosed;
  if (g.act.fair.entries.some((e) => e.id === cur.id)) return P.activities.fair.alreadyEntered;
  const x: Design = { cat: String(a.cat ?? ""), q: Number(a.q), d: Number(a.d), i: Number(a.i), tier: Number(a.tier) };
  const bad = designCheck(g, x);
  if (bad) return bad;
  const budget = cur.budgets[x.tier - 1];
  if (g.cash < budget) return P.activities.fair.cashBudget;
  g.cash -= budget;
  g.act.costs += budget;
  g.act.fair.entries.push({
    id: cur.id, closes: cur.closes, design: { cat: x.cat, quality: x.q, durability: x.d, innovation: x.i, budget },
    spent: budget, result: null, lv: cur.level, pres: cur.prestige, tier: x.tier,
  });
  while (g.act.fair.entries.length > 12) g.act.fair.entries.shift();
  return "";
}

// Fabrika denetimi: günde bir kez, sınırlı puan/eylem/bütçeyle bulguları keşfet, onar, ertele; kapanışta sonuçlar.
import { engineProduction as P } from "../i18n/engineProduction.ts";
import { day, DAY, type Game, type Command, type Arg } from "../workshop.ts";
import { sectors } from "../industry.ts";
import { items, machines } from "../production/catalog.ts";
import {
  DEPOT_PRICE, WEAR_MAX, depotUsed, depotCapacity, linePrice, serviceCost, type Line,
} from "../production/engine.ts";
import { unit } from "../empire/macro.ts";
import type { AuditFinding, AuditKind, AuditRun } from "./types.ts";
import {
  AUDIT_POINTS, AUDIT_ACTIONS, AUDIT_MAX_FINDINGS, AUDIT_BUDGET_MIN, AUDIT_BUDGET_MAX, AUDIT_WEAR_FIX, AUDIT_WEAR_PENALTY,
  AUDIT_PASS_SCORE,
} from "./data.ts";
import { fairLevel } from "./fair.ts";

type Sec = keyof typeof sectors;
const hs = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);

/** Yalnız sahip olunan alanlar. */
export function auditAreas(g: Game): string[] {
  const out = g.net.lines.map((l) => `line:${l.id}`);
  for (const s of Object.keys(g.plants)) out.push(`plant:${s}`);
  if (Object.values(g.net.stock).some((s) => s.qty > 0)) out.push("depot");
  if (g.net.lines.length) out.push("energy");
  return out;
}

const wearFix = (l: Line) => Math.round((serviceCost({ ...l, wear: Math.min(AUDIT_WEAR_FIX, l.wear) }) * 70) / 100);
const pct = (base: number, sev: number, p: number) => Math.max(1, Math.round((base * sev * p) / 100));

/** Günün bulguları: deterministik, en fazla 8. */
export function auditFindings(g: Game, d: number): AuditFinding[] {
  const n = g.net;
  const out: AuditFinding[] = [];
  const add = (kind: AuditKind, area: string, target: string, sev: number, fixCost: number) =>
    out.push({ id: `${kind}:${target}`, kind, area, target, sev, fixCost });
  for (const l of n.lines) {
    const area = `line:${l.id}`;
    if (l.wear >= 750) add("neglect", area, l.id, 3, wearFix(l));
    else if (l.wear > 500) add("wear", area, l.id, l.wear >= 650 ? 2 : 1, wearFix(l));
    if (l.runs >= 50 && Object.values(l.mods).every((m) => m === 0)) {
      const sev = l.runs >= 200 ? 2 : 1;
      add("efficiency", area, l.id, sev, pct(linePrice(n, l.machine), sev, 3));
    }
  }
  for (const [s, p] of Object.entries(g.plants)) {
    if (p && p.wear >= 6) {
      const sev = p.wear >= 9 ? 3 : p.wear >= 8 ? 2 : 1;
      add("plantWear", `plant:${s}`, s, sev, pct(sectors[s as Sec].purchase, sev, 1));
    }
  }
  const used = new Set<string>();
  for (const l of n.lines)
    for (const r of Object.values(items)) {
      const rc = r.recipe;
      if (rc && rc.machine === l.machine) {
        used.add(rc.item);
        for (const i of rc.inputs) used.add(i.item);
      }
    }
  const dep = Math.min(5, n.depot + 1);
  for (const [id, s] of Object.entries(n.stock))
    if (s.qty > 0 && !used.has(id)) {
      const sev = s.qty >= 200 ? 2 : 1;
      add("stock", "depot", id, sev, pct(DEPOT_PRICE[dep], sev, 2));
    }
  const ratio = depotUsed(n) / depotCapacity(n);
  if (ratio > 0.85) {
    const sev = ratio > 0.95 ? 3 : 2;
    add("storage", "depot", "depot", sev, pct(DEPOT_PRICE[dep], sev, 2));
  }
  if (n.lines.length) {
    const pw = n.lines.map((l) => machines[l.machine].power).sort((a, b) => a - b);
    const med = pw[Math.floor(pw.length / 2)];
    for (const l of n.lines)
      if (!l.jobs.length && machines[l.machine].power >= med) add("energy", "energy", l.id, 1, pct(linePrice(n, l.machine), 1, 2));
  }
  if (n.lines.length + Object.keys(g.plants).length >= 2 && unit(g.born, d, 531) < 0.4) {
    let top: { area: string; target: string; w: number; cost: number } | null = null;
    for (const l of n.lines) if (!top || l.wear > top.w) top = { area: `line:${l.id}`, target: l.id, w: l.wear, cost: pct(linePrice(n, l.machine), 2, 3) };
    for (const [s, p] of Object.entries(g.plants))
      if (p && (!top || p.wear * 100 > top.w)) top = { area: `plant:${s}`, target: s, w: p.wear * 100, cost: pct(sectors[s as Sec].purchase, 2, 3) };
    if (top) add("safety", top.area, top.target, 2, top.cost);
  }
  out.sort((a, b) => b.sev - a.sev || (a.id < b.id ? -1 : 1));
  return out.slice(0, AUDIT_MAX_FINDINGS);
}

function closeRun(g: Game, run: AuditRun, at: number): void {
  const found = run.found ?? [];
  const a = g.act;
  let total = 0, fixedSev = 0, fixed = 0, deferred = 0, missed = 0;
  for (const f of found) {
    total += f.sev;
    const dec = run.decisions[f.id];
    if (dec === "fix") {
      fixed++;
      fixedSev += f.sev;
      continue;
    }
    if (dec === "defer") deferred++;
    else missed++;
    const p = (f.sev * 30 * (dec === "defer" ? 50 : 100)) / 100;
    if (unit(g.born, run.day, 541, hs(f.id)) * 100 >= p) continue;
    const line = g.net.lines.find((l) => l.id === f.target);
    switch (f.kind) {
      case "wear":
      case "neglect":
        if (line) line.wear = Math.min(WEAR_MAX, line.wear + AUDIT_WEAR_PENALTY);
        break;
      case "plantWear": {
        const p2 = g.plants[f.target as Sec];
        if (p2) p2.wear = Math.min(10 - p2.queue, p2.wear + 1);
        break;
      }
      case "stock":
      case "storage": {
        const l = g.net.lines.find((x) => x.jobs.length);
        if (l) l.jobs.forEach((j, i) => {
          if (i > 0) j.start += DAY / 4;
          j.ready += DAY / 4;
        });
        break;
      }
      case "safety": {
        const fine = Math.min(2 * f.fixCost, g.cash);
        g.cash -= fine;
        g.penalties += fine;
        break;
      }
      case "energy": {
        const c = Math.min(Math.round(f.fixCost / 2), g.cash);
        g.cash -= c;
        g.maintenance += c;
        break;
      }
      default:
    }
  }
  const score = total ? Math.floor((100 * fixedSev) / total) : 100;
  if (score >= AUDIT_PASS_SCORE) a.boosts.wearUntil = Math.max(a.boosts.wearUntil, at + DAY);
  a.audit.history.push({ day: run.day, score, fixed, deferred, missed });
  while (a.audit.history.length > 10) a.audit.history.shift();
  run.closed = true;
  a.audit.run = null;
}

export function auditDue(g: Game, now: number): boolean {
  const r = g.act.audit.run;
  return !!r && !r.closed && r.day < day(g, now);
}
export function auditTick(g: Game, now: number): void {
  const r = g.act.audit.run;
  if (r && !r.closed && r.day < day(g, now)) closeRun(g, r, g.born + r.day * DAY);
}

export function auditCommand(g: Game, cmd: Command, now: number, arg: Arg): string {
  auditTick(g, now);
  const au = g.act.audit;
  const d = day(g, now);
  const run = au.run;
  const a = arg.act ?? {};
  if (cmd === "actAuditStart") {
    if (au.day === d) return P.activities.audit.doneToday;
    if (!auditAreas(g).length) return P.activities.audit.noAreas;
    const lv = fairLevel(g);
    const budget = Math.max(AUDIT_BUDGET_MIN, Math.min(AUDIT_BUDGET_MAX * lv, Math.floor(g.cash / 20)));
    au.day = d;
    au.run = {
      day: d, started: now, points: AUDIT_POINTS, actions: AUDIT_ACTIONS, budget, revealed: [], detailed: [], decisions: {},
      closed: false, found: auditFindings(g, d), looked: [],
    };
    return "";
  }
  if (!run) return P.activities.audit.noActive;
  switch (cmd) {
    case "actAuditClose":
      closeRun(g, run, now);
      return "";
    case "actAuditLook": {
      const area = String(a.area ?? "");
      if (!auditAreas(g).includes(area)) return P.activities.audit.areaNotAuditable;
      const looked = (run.looked ??= []);
      if (looked.includes(area)) return P.activities.audit.areaDone;
      if (run.points < 1) return P.activities.audit.noPoints;
      run.points--;
      looked.push(area);
      for (const f of run.found ?? []) if (f.area === area && !run.revealed.includes(f.id)) run.revealed.push(f.id);
      return "";
    }
    case "actAuditDetail": {
      const id = String(a.id ?? "");
      if (!run.revealed.includes(id)) return P.activities.audit.findingHidden;
      if (run.detailed.includes(id)) return P.activities.audit.findingDetailed;
      if (run.points < 1) return P.activities.audit.noPoints;
      run.points--;
      run.detailed.push(id);
      return "";
    }
    case "actAuditDecide": {
      const id = String(a.id ?? "");
      const dec = String(a.d ?? "");
      const f = (run.found ?? []).find((x) => x.id === id);
      if (!f || !run.revealed.includes(id)) return P.activities.audit.findingHidden;
      if (dec !== "fix" && dec !== "defer" && dec !== "ignore") return P.activities.audit.badDecision;
      if (run.decisions[id]) return P.activities.audit.decided;
      if (dec === "fix") {
        if (run.actions < 1) return P.activities.audit.noActions;
        if (f.fixCost > run.budget) return P.activities.audit.noBudget;
        if (g.cash < f.fixCost) return P.activities.audit.cashFix;
        g.cash -= f.fixCost;
        run.budget -= f.fixCost;
        run.actions--;
        if (f.kind === "wear" || f.kind === "neglect") g.maintenance += f.fixCost;
        else g.act.costs += f.fixCost;
        const line = g.net.lines.find((l) => l.id === f.target);
        if (line && (f.kind === "wear" || f.kind === "neglect")) line.wear = Math.max(0, line.wear - AUDIT_WEAR_FIX);
        if (f.kind === "plantWear" && g.plants[f.target as Sec]) g.plants[f.target as Sec]!.wear = 0;
        if (f.kind === "energy") g.act.boosts.energyUntil = now + 2 * DAY;
        if (f.kind === "efficiency") g.act.boosts.qualityUntil = now + DAY;
      }
      run.decisions[id] = dec;
      return "";
    }
    default:
      return "";
  }
}

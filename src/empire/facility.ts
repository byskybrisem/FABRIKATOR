// Kurumsal tesis: genişletme bedeli/süresi, alan, kapasite, kalite, birim fiyat/maliyet, stok, engeller ve teklif.
// Saf; yalnız okur (ensureFacilities hariç). Ayrıntı: docs/EMPIRE.md bölüm 6.
import type { Game } from "../workshop.ts";
import { branchOwned } from "../production/engine.ts";
import { branchIds, type Branch } from "../production/data.ts";
import {
  BUILD_SLOTS,
  COST_BPS,
  ENERGY_PRICE,
  EXPANSIONS,
  FAC,
  FAC_OPEX_BPS,
  FREIGHT_3PL,
  IMPORT_BPS,
  STOCK_PERIODS,
  expansionIds,
  useIds,
  type ExpansionId,
  type ParcelUse,
} from "./data.ts";
import type { Macro } from "./macro.ts";
import { mulDiv } from "./money.ts";
import { slotsCap, slotsUsed, type G } from "./state.ts";
import type { Corp, Facility } from "./types.ts";

export const branchOwnedCorp = branchOwned;
export { slotsCap, slotsUsed };

export const emptyFacility = (): Facility => {
  const lv = {} as Record<ExpansionId, number>;
  for (const e of expansionIds) lv[e] = 0;
  return { lv, acq: 0, staff: 100, closed: false, mode: "standart", stock: 0, cost: 0, book: 0, hist: [], last: { made: 0, sold: 0, con: 0, exp: 0, rev: 0, cost: 0 } };
};
/** Sahip olunan her kol için tesis yoksa boş tesis açar. */
export function ensureFacilities(g: G): void {
  for (const b of branchIds) if (branchOwned(g, b) && !g.corp.fac[b]) g.corp.fac[b] = emptyFacility();
}

// ── Toplu veriler (bir dönemde bir kez hesaplanır) ──────────────────────────────

/** Tamamlanmış arsa yapılarının seviye toplamları (kullanıma göre). */
export type Agg = Record<ParcelUse, number>;
export function aggOf(c: Corp): Agg {
  const a = {} as Agg;
  for (const u of useIds) a[u] = 0;
  for (const p of c.parcels) if (p.use !== "") a[p.use] += p.lv;
  return a;
}
export const rlv = (c: Corp, id: keyof Corp["res"]) => c.res[id] ?? 0;
export const megaDone = (c: Corp, id: keyof Corp["mega"]) => (c.mega[id]?.ph ?? 0) >= 5;
const mfBranch = (c: Corp, b: Branch) => megaDone(c, "megafabrika") && c.mega.megafabrika!.branch === b;

// ── Genişletme ──────────────────────────────────────────────────────────────────

/** Mevcut seviye `lv` iken bir sonraki seviyenin bedeli (kuruş). */
export const expCost = (b: Branch, e: ExpansionId, lv: number) =>
  Math.max(1, Math.round(FAC[b].line * EXPANSIONS[e].costRatio * EXPANSIONS[e].growth ** lv));
/** Mevcut seviye `lv` iken bir sonraki seviyenin yapım süresi (dönem). */
export const buildTime = (e: ExpansionId, lv: number) => Math.ceil(EXPANSIONS[e].build * (1 + lv / 2));
export const slotsFree = (g: G, b: Branch) => slotsCap(g.corp, b) - slotsUsed(g.corp, b);
/** Aynı anda süren yapım (mega proje hariç) için boş yer. */
export function buildSlotsFree(g: G): number {
  const c = g.corp;
  let n = 0;
  for (const bd of c.builds) if (bd.kind !== "mega") n++;
  return (BUILD_SLOTS[Math.min(7, Math.max(0, c.tier))] ?? 0) - n;
}

// ── Kapasite, kalite, fiyat ─────────────────────────────────────────────────────

function capRaw(c: Corp, b: Branch, a: Agg): number {
  const f = c.fac[b];
  if (!f) return 0;
  const l = f.lv;
  let mult =
    1 + 0.12 * l.makine + 0.3 * l.robot + 0.06 * l.paket + 0.04 * a.kompleks +
    (mfBranch(c, b) ? 0.35 : 0) + (megaDone(c, "entegre") ? 0.1 : 0) + (megaDone(c, "sanayisehri") ? 0.2 : 0);
  if (f.mode === "premium") mult *= 0.95;
  const uptime = Math.min(0.99, 0.95 + 0.01 * l.iklim);
  return Math.round((FAC[b].q * l.hat + f.acq) * mult * (f.staff / 100) * uptime);
}
/** Dönemlik üretim kapasitesi (adet); kapalı tesiste 0. */
export const capOf = (g: Game & { corp: Corp }, b: Branch, a: Agg = aggOf(g.corp)) => (g.corp.fac[b]?.closed ? 0 : capRaw(g.corp, b, a));
/** Stok kapasitesi (adet): kapalı olsa da var olan kapasiteye göre. */
export function stockCap(g: G, b: Branch, a: Agg = aggOf(g.corp)): number {
  const f = g.corp.fac[b];
  if (!f) return 0;
  return Math.round(capRaw(g.corp, b, a) * (STOCK_PERIODS[Math.min(f.lv.depo, STOCK_PERIODS.length - 1)] ?? STOCK_PERIODS[0]) * (1 + 0.1 * a.depo));
}
export function qualityOf(g: G, b: Branch): number {
  const c = g.corp;
  const f = c.fac[b];
  if (!f) return 70;
  const mode = f.mode === "premium" ? 8 : f.mode === "ekonomik" ? -10 : 0;
  const q = 70 + 3 * f.lv.ekipman + 5 * f.lv.kalite + 2 * rlv(c, "kalite") + (megaDone(c, "kampus") ? 6 : 0) + mode;
  return Math.max(40, Math.min(100, q));
}
/** Birim satış fiyatı (kuruş). */
export function unitPrice(g: G, b: Branch, m: Macro): number {
  const c = g.corp;
  const f = c.fac[b];
  const l = f?.lv;
  const mode = f?.mode === "premium" ? 0.12 : f?.mode === "ekonomik" ? -0.08 : 0;
  const mult =
    1 + 0.03 * (l?.kalite ?? 0) + 0.015 * rlv(c, "urun") + (megaDone(c, "kampus") ? 0.03 : 0) +
    (b === "automotive" && c.certs.includes("iatf") ? 0.04 : 0) + mode;
  return Math.max(1, Math.round(((FAC[b].price * m.price[b]) / 10_000) * mult));
}

/** Entegrasyon bağlantıları (üst kol → alt kol): fabrikalar arası malzeme. */
export const INTEGRATION: [Branch, Branch][] = [
  ["textile", "furniture"], ["plastics", "electronics"], ["metal", "automotive"], ["metal", "building"], ["electronics", "automotive"],
];
/** Σ min(1, kapasite_üst / kapasite_alt) üst kolu ayakta olan bağlantılar için. */
export function integrationRatio(b: Branch, cap: (x: Branch) => number): number {
  let r = 0;
  const own = cap(b);
  if (own <= 0) return 0;
  for (const [up, low] of INTEGRATION) {
    if (low !== b) continue;
    const cu = cap(up);
    if (cu > 0) r += Math.min(1, cu / own);
  }
  return r;
}
export type UnitCosts = { material: number; labor: number; /** Birim başına kWh (kesirli). */ kwh: number; integration: number };
/** Birim değişken maliyet bileşenleri (enerji parası şirket enerji dengesinden gelir). */
export function unitCosts(g: G, b: Branch, m: Macro, a: Agg = aggOf(g.corp), cap: (x: Branch) => number = (x) => capOf(g, x, a)): UnitCosts {
  const c = g.corp;
  const f = c.fac[b];
  const l = f?.lv;
  const spec = FAC[b];
  const integ = 0.1 * integrationRatio(b, cap);
  const modeMat = f?.mode === "ekonomik" ? 0.88 : f?.mode === "premium" ? 1.1 : 1;
  const matK = Math.max(0.5, 1 - 0.05 * (l?.ekipman ?? 0) - 0.02 * rlv(c, "malzeme") - integ - (megaDone(c, "entegre") ? 0.08 : 0));
  const imp = IMPORT_BPS / 10_000;
  const material = Math.round(
    spec.price * (COST_BPS.material / 10_000) * (m.infl[b] / 10_000) * (1 - imp + (imp * m.fx) / 10_000) * matK * modeMat,
  );
  const labK = Math.max(0.2, 1 - 0.22 * (l?.robot ?? 0) - 0.1 * (l?.paket ?? 0) - 0.03 * rlv(c, "otomasyon") - (mfBranch(c, b) ? 0.15 : 0));
  const labor = Math.round(spec.price * (COST_BPS.labor / 10_000) * (m.wage / 10_000) * labK);
  const kwhK = Math.max(0.4, 1 - 0.1 * (l?.iklim ?? 0) - 0.05 * c.energy.verim - 0.03 * rlv(c, "enerji") - (c.certs.includes("iso50001") ? 0.04 : 0));
  return { material, labor, kwh: spec.kwh * kwhK, integration: integ };
}

/** Tesis sabit gideri (dönemlik): defter değerinin baz puanı; kapalıyken %20. */
export function facOpex(f: Facility): number {
  const v = mulDiv(f.book, FAC_OPEX_BPS, 10_000);
  return f.closed ? mulDiv(v, 20, 100) : v;
}
/** Tesis çalışanı (kademe ölçütü). */
export function employeesOf(f: Facility, b: Branch): number {
  const raw = f.lv.hat * 30 - f.lv.robot * 6 + f.lv.kalite * 10 + f.lv.depo * 4 + f.lv.lojistik * 8 + (f.acq / FAC[b].q) * 25;
  return Math.max(0, Math.round((raw * f.staff) / 100));
}

// ── Engel ve teklif ─────────────────────────────────────────────────────────────

/** Genişletme komutu için engel (boş = serbest). */
export function expBlock(g: G, b: Branch, e: ExpansionId): string {
  const c = g.corp;
  const spec = EXPANSIONS[e];
  if (!spec) return "Böyle bir genişletme yok.";
  if (!c.on) return "Önce kurumsal yapıya geçin.";
  if (!branchOwned(g, b)) return "Bu kolun fabrikası sizde değil.";
  const f = c.fac[b];
  if (!f) return "Bu kolun kurumsal tesisi henüz açılmadı.";
  if (c.tier < spec.tier) return `Bu genişletme için ${spec.tier}. kademe gerekir.`;
  if (f.lv[e] >= spec.max) return "Bu genişletme en üst seviyede.";
  const key = b + ":" + e;
  if (c.builds.some((x) => x.kind === "exp" && x.key === key)) return "Bu genişletme zaten yapılıyor.";
  if (spec.slots > slotsFree(g, b)) return "Tesiste yeterli alan yok; fabrika binası arsası alın.";
  if (buildSlotsFree(g) <= 0) return "Aynı anda yapılabilecek yapım sınırına ulaştınız.";
  if (g.cash + g.bank < expCost(b, e, f.lv[e])) return "Nakit yetersiz.";
  return "";
}

/** Marjinal birim kârı (kuruş, kesirli): fiyat − değişken maliyet − vergi − 3. taraf nakliye. */
function marginPerUnit(g: G, b: Branch, m: Macro, a: Agg, cap: (x: Branch) => number): number {
  const u = unitCosts(g, b, m, a, cap);
  const energy = (ENERGY_PRICE * m.energy) / 10_000;
  const freight = FAC[b].vol * FREIGHT_3PL * (0.5 + (0.5 * m.energy) / 10_000);
  return unitPrice(g, b, m) * 0.95 - u.material - u.labor - u.kwh * energy - freight;
}
export type ExpansionQuote = {
  cost: number;
  time: number;
  slots: number;
  tier: number;
  block: string;
  capBefore: number;
  capAfter: number;
  /** Dönemlik ek sabit gider ve tahmini marjinal kâr (kuruş); geri dönüş dönem (kâr ≤ 0 ise null). */
  opex: number;
  profit: number;
  payback: number | null;
};
/** Genişletme teklifi: bedel, süre, kapasite etkisi ve tahmini geri dönüş (bugünkü makro ve son kullanımla). */
export function expansionQuote(g: G, b: Branch, e: ExpansionId, m: Macro): ExpansionQuote {
  const c = g.corp;
  const spec = EXPANSIONS[e];
  const f = c.fac[b] ?? emptyFacility();
  const cost = expCost(b, e, f.lv[e]);
  const a = aggOf(c);
  const before = capOf({ ...g, corp: { ...c, fac: { ...c.fac, [b]: f } } }, b, a);
  const f2: Facility = { ...f, lv: { ...f.lv, [e]: Math.min(spec.max, f.lv[e] + 1) }, book: f.book + cost };
  const g2 = { ...g, corp: { ...c, fac: { ...c.fac, [b]: f2 } } } as G;
  const g1 = { ...g, corp: { ...c, fac: { ...c.fac, [b]: f } } } as G;
  const after = capOf(g2, b, a);
  const util = before > 0 ? Math.max(0, Math.min(1, f.last.made / before)) : 0.85;
  const capFn = (gg: G) => (x: Branch) => capOf(gg, x, a);
  const mNew = marginPerUnit(g2, b, m, a, capFn(g2));
  const mOld = before > 0 ? marginPerUnit(g1, b, m, a, capFn(g1)) : 0;
  const opex = mulDiv(cost, FAC_OPEX_BPS, 10_000);
  const profit = Math.round(util * (after * mNew - before * mOld)) - opex;
  return {
    cost, time: buildTime(e, f.lv[e]), slots: spec.slots, tier: spec.tier, block: expBlock(g, b, e),
    capBefore: before, capAfter: after, opex, profit, payback: profit > 0 ? Math.ceil(cost / profit) : null,
  };
}

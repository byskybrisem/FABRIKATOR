// Şirket düzeyi enerji: güneş, rüzgâr, depolama, santral, şebeke ve fazla satışı. Saf ve deterministik.
// Ayrıntı: docs/EMPIRE.md bölüm 8. Yenilenebilir fazlası `FEED_IN_PERCENT` fiyatla, en çok üretimin
// `FEED_IN_CAP_PERCENT`'i kadar satılır; santral yalnız açığı kapatır, fazla üretmez.
import { branchIds } from "../production/data.ts";
import { ENERGY, ENERGY_PRICE, FEED_IN_CAP_PERCENT, FEED_IN_PERCENT, PLANT_FUEL_PERCENT, REGIONS, energyIds, type EnergyId } from "./data.ts";
import { buildSlotsFree, megaDone, unitCosts } from "./facility.ts";
import { hash32, macro, type Macro } from "./macro.ts";
import { corpSeed, type G } from "./state.ts";

/** Enerji yatırımı yapım süresi (dönem). */
export const ENERGY_BUILD: Record<EnergyId, number> = { depolama: 4, santral: 36, verim: 2 };
const PLANT_KWH = 320_000;
const COMPLEX_KWH = 1_500_000;
const SOLAR_KWH = 12_000;
const WIND_KWH = 22_000;

export type EnergyBalance = {
  demand: number;
  /** Anlık güneş ve rüzgâr üretimi (kWh) ve depolama yumuşatmasından sonra kullanılabilir yenilenebilir. */
  solar: number;
  wind: number;
  usable: number;
  plant: number;
  grid: number;
  /** Satılan fazla (kWh) ve geliri. */
  sold: number;
  esale: number;
  /** Üretim (yenilenebilir kullanılabilir + santral), satın alınan enerji bedeli (yakıt + şebeke). */
  produced: number;
  plantCost: number;
  gridCost: number;
  cost: number;
};

/** Güneş eğrisi: gündüz yarım sinüs, ortalama 1. */
export const solarCurve = (hour: number) => Math.PI * Math.max(0, Math.sin((Math.PI * (hour - 6)) / 12));

/** Enerji tesisi dönemlik bakımı (kuruş): depolama + santral + güneş/rüzgâr yapıları. */
export function energyMaint(g: G): number {
  const c = g.corp;
  let s = c.energy.depolama * ENERGY.depolama.maint + c.energy.santral * ENERGY.santral.maint;
  for (const p of c.parcels) if (p.use === "gunes" || p.use === "ruzgar") s += Math.floor((p.bbook * 3) / 10_000);
  return s;
}

/** Bir dönemin enerji dengesi: `demandKwh` toplam tüketim. `ownOff` bakım ödenmediyse kendi üretim yok. */
export function energyBalance(g: G, m: Macro, demandKwh: number, opts: { ownOff?: boolean } = {}): EnergyBalance {
  const c = g.corp;
  const seed = corpSeed(g);
  const demand = Math.max(0, Math.ceil(demandKwh));
  let baseS = 0;
  let baseW = 0;
  for (const p of c.parcels) {
    if (p.lv <= 0) continue;
    if (p.use === "gunes") baseS += p.lv * SOLAR_KWH * (1 + REGIONS[p.region].energyBps / 10_000);
    else if (p.use === "ruzgar") baseW += p.lv * WIND_KWH * (1 + REGIONS[p.region].energyBps / 10_000);
  }
  const hour = (m.pd + (seed % 24)) % 24;
  const solar = opts.ownOff ? 0 : Math.round(baseS * solarCurve(hour));
  const wind = opts.ownOff ? 0 : Math.round(baseW * (0.4 + (1.2 * hash32(seed, 0x57, m.pd)) / 4294967296));
  const sm = Math.min(1, 0.25 * c.energy.depolama);
  const usable = opts.ownOff ? 0 : Math.floor((1 - sm) * (solar + wind) + sm * (baseS + baseW));
  const price = (ENERGY_PRICE * m.energy) / 10_000;
  let gap = Math.max(0, demand - usable);
  let plant = 0;
  let plantCost = 0;
  if (!opts.ownOff && gap > 0) {
    const cx = megaDone(c, "enerjikompleksi") ? Math.min(gap, COMPLEX_KWH) : 0;
    gap -= cx;
    plantCost += Math.round((cx * price * 35) / 100);
    const sa = Math.min(gap, c.energy.santral * PLANT_KWH);
    gap -= sa;
    plantCost += Math.round((sa * price * PLANT_FUEL_PERCENT) / 100);
    plant = cx + sa;
  }
  const gridCost = Math.round(gap * price);
  const produced = usable + plant;
  const excess = Math.max(0, usable - demand);
  const sold = Math.min(excess, Math.floor((produced * FEED_IN_CAP_PERCENT) / 100));
  const esale = Math.round((sold * price * FEED_IN_PERCENT) / 100);
  return { demand, solar, wind, usable, plant, grid: gap, sold, esale, produced, plantCost, gridCost, cost: plantCost + gridCost };
}

export type EnergyReport = EnergyBalance & {
  /** Tamamen şebekeden alınsaydı bedel ve tasarruf (esale dahil, kuruş). */
  gridOnlyCost: number;
  saving: number;
  /** kWh başına ortalama satın alma maliyeti (kuruş) ve öz üretim oranı (baz puan). */
  perKwh: number;
  selfShare: number;
};
/** Son dönem tüketimine göre rapor (bugünkü makro ile). */
export function energyReport(g: G): EnergyReport {
  const c = g.corp;
  const m = macro(corpSeed(g), Math.max(1, c.pd));
  let demand = 0;
  for (const b of branchIds) {
    const f = c.fac[b];
    if (f && f.last.made > 0) demand += f.last.made * unitCosts(g, b, m).kwh;
  }
  const e = energyBalance(g, m, demand);
  const gridOnlyCost = Math.round((e.demand * ENERGY_PRICE * m.energy) / 10_000);
  return {
    ...e,
    gridOnlyCost,
    saving: gridOnlyCost - e.cost + e.esale,
    perKwh: e.demand > 0 ? Math.round(e.cost / e.demand) : 0,
    selfShare: e.demand > 0 ? Math.floor(((e.demand - e.grid) * 10_000) / e.demand) : 0,
  };
}

/** Enerji yatırımı engeli (boş = serbest). */
export function energyBlock(g: G, id: EnergyId): string {
  const c = g.corp;
  const spec = ENERGY[id];
  if (!spec || !energyIds.includes(id)) return "Böyle bir enerji yatırımı yok.";
  if (!c.on) return "Önce kurumsal yapıya geçin.";
  if (c.tier < spec.tier) return `Bu yatırım için ${spec.tier}. kademe gerekir.`;
  const pending = c.builds.filter((b) => b.kind === "energy" && b.key === id).length;
  if (c.energy[id] + pending >= spec.max) return "Bu yatırım en üst sınırda.";
  if (buildSlotsFree(g) <= 0) return "Aynı anda yapılabilecek yapım sınırına ulaştınız.";
  if (g.cash + g.bank < spec.price) return "Nakit yetersiz.";
  return "";
}

// Arazi: parsel fiyatı ve değeri, satın alma/kiralama ve yapı engelleri, satış değeri. Saf.
// Ayrıntı: docs/EMPIRE.md bölüm 12.
import type { Branch } from "../production/data.ts";
import { branchOwned } from "../production/engine.ts";
import { APPRECIATION_CAP_BPS, FACTORY_SLOTS, MAX_PARCELS, PARCEL_SALE_FEE, REGIONS, USES, type ParcelUse, type RegionId } from "./data.ts";
import { buildSlotsFree, megaDone } from "./facility.ts";
import type { Macro } from "./macro.ts";
import { slotsCap, slotsUsed, type G } from "./state.ts";
import type { Corp, Parcel } from "./types.ts";
import { engineEmpire as E } from "../i18n/engineEmpire.ts";

/** Bölgede sahip olunan ve kiralanan parsel sayısı. */
export const regionCount = (c: Corp, region: RegionId) => c.parcels.reduce((n, p) => n + (p.region === region ? 1 : 0), 0);
/** Bölge parsel sınırı (uluslararası sanayi bölgesi mega projesiyle +6). */
export const regionMax = (c: Corp, region: RegionId) => REGIONS[region].max + (region === "uluslararasi" && megaDone(c, "uluslararasibolge") ? 6 : 0);
/** Bir sonraki parselin fiyatı: bölgede zaten `count` parselin varsa fiyat × (1 + 0,10 × count). */
export const parcelPrice = (region: RegionId, count: number) => Math.round(REGIONS[region].price * (1 + 0.1 * Math.max(0, count)));
/** Parselin piyasa değeri: satın alma bedeli + zamanla artış (üst sınırlı) ve döngü etkisi. Kiralıkta 0. */
export function parcelValue(p: Parcel, pd: number, m: Macro): number {
  if (p.own !== "buy") return 0;
  const appr = Math.min(APPRECIATION_CAP_BPS, REGIONS[p.region].apprBps * Math.max(0, pd - p.since));
  return Math.max(0, Math.round(p.paid * (1 + appr / 10_000) * (1 + (0.1 * m.cycle) / 10_000)));
}

/** Satın alma (`how` = "buy") veya kiralama için engel (boş = serbest). */
export function parcelBlock(g: G, region: RegionId, how: "buy" | "lease" = "buy"): string {
  const c = g.corp;
  const spec = REGIONS[region];
  if (!spec) return E.land.noRegion;
  if (!c.on) return E.common.needCorp;
  if (c.tier < spec.tier) return E.land.regionTier(spec.tier);
  if (c.parcels.length >= MAX_PARCELS) return E.land.parcelCap;
  const n = regionCount(c, region);
  if (n >= regionMax(c, region)) return E.land.regionCap;
  const cost = how === "buy" ? parcelPrice(region, n) : spec.rent;
  if (g.cash + g.bank < cost) return E.common.noCash;
  return "";
}
/** Bir sonraki seviyenin bedeli: `lv` mevcut seviye (0..2). */
export const parcelUseCost = (use: ParcelUse, lv: number) => USES[use].cost[Math.max(0, Math.min(2, lv))];
/** Bir sonraki seviyenin yapım süresi (dönem). */
export const parcelUseTime = (use: ParcelUse, lv: number) => Math.ceil(USES[use].build * (1 + Math.max(0, lv) / 2));
/** Yapı komutu engeli (boş = serbest). Boş parselde kullanım seçilir, sonra seviye artar; kullanım değişmez. */
export function parcelUseBlock(g: G, parcelId: string, use: ParcelUse, branch: Branch | "" = ""): string {
  const c = g.corp;
  const p = c.parcels.find((x) => x.id === parcelId);
  const spec = USES[use];
  if (!p) return E.land.noParcel;
  if (!spec) return E.land.noUse;
  if (!c.on) return E.common.needCorp;
  if (c.tier < spec.tier) return E.land.useTier(spec.tier);
  if (p.use !== "" && p.use !== use) return E.land.useLocked;
  if (p.own === "lease" && !spec.leaseOk) return E.land.noLease;
  if (p.lv >= 3) return E.land.useMax;
  if (c.builds.some((x) => x.kind === "parcel" && x.key === p.id)) return E.land.parcelBusy;
  if (use === "fabrika") {
    const b = (p.use === "fabrika" ? p.branch : branch) as Branch | "";
    if (!b) return E.land.pickBranch;
    if (!branchOwned(g, b)) return E.block.megaNoFactory;
    if (p.use === "fabrika" && branch && branch !== p.branch) return E.land.branchLocked;
  }
  if (buildSlotsFree(g) <= 0) return E.block.noSlots;
  if (g.cash + g.bank < parcelUseCost(use, p.lv)) return E.common.noCash;
  return "";
}
/** Parsel satışının getirisi: satın alınmışsa piyasa × (1 − komisyon) + yapı × %50; kiralıkta yapı × %30. */
export function parcelProceeds(p: Parcel, pd: number, m: Macro): number {
  if (p.own === "buy") return Math.floor((parcelValue(p, pd, m) * (100 - PARCEL_SALE_FEE)) / 100) + Math.floor(p.bbook / 2);
  return Math.floor((p.bbook * 30) / 100);
}
/** Satış engeli: süren yapım veya kullanılan fabrika alanı. */
export function parcelSellBlock(g: G, parcelId: string): string {
  const c = g.corp;
  const p = c.parcels.find((x) => x.id === parcelId);
  if (!p) return E.land.noParcel;
  if (c.builds.some((x) => x.kind === "parcel" && x.key === p.id)) return E.land.buildBusy;
  if (p.use === "fabrika" && p.branch && p.lv > 0) {
    const b = p.branch;
    const cap = slotsCap(c, b) - FACTORY_SLOTS * p.lv;
    if (slotsUsed(c, b) > cap) return E.land.slotsInUse;
  }
  return "";
}

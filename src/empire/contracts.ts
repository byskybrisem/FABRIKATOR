// Kurumsal ticaret: teklif üretimi, sözleşme riski, ihracat talebi ve fiyatı, teslimat ve dönem sonu ceza/itibar.
// Saf ve deterministik (tohum ⊕ dönem). Ayrıntı: docs/EMPIRE.md bölüm 7 ve 10.
import { branchIds, type Branch } from "../production/data.ts";
import { CLIENTS, ENERGY_PRICE, FAC, MARKETS, MAX_CONTRACTS, OFFER_COUNT, REGIONS, type MarketId } from "./data.ts";
import { aggOf, capOf, megaDone, qualityOf, unitCosts, unitPrice } from "./facility.ts";
import { fleetCap, reliability } from "./logistics.ts";
import { demandOf } from "./market.ts";
import { macro, unit, type Macro } from "./macro.ts";
import { mulDiv } from "./money.ts";
import { addRep, corpSeed, payUpTo, type G } from "./state.ts";
import type { Contract, ContractKind, CorpOffer } from "./types.ts";

/** Teklif geçerlilik süresi (dönem). */
export const OFFER_TTL = 6;
const KAMU = CLIENTS.map((x, i) => (x.kind === "kamu" ? i : -1)).filter((i) => i >= 0);
const KURUMSAL = CLIENTS.map((x, i) => (x.kind === "kurumsal" ? i : -1)).filter((i) => i >= 0);
const DAGITICI = CLIENTS.map((x, i) => (x.kind === "dagitici" ? i : -1)).filter((i) => i >= 0);

// ── İhracat ──────────────────────────────────────────────────────────────────────

/** Girilmiş pazar için kolda ek talep (adet/dönem). */
export function exportDemand(g: G, b: Branch, mk: MarketId, m: Macro): number {
  const c = g.corp;
  const mult = 1 + (megaDone(c, "uluslararasibolge") ? 0.25 : 0) + (megaDone(c, "ihracatmerkezi") ? 0.3 : 0);
  const global = megaDone(c, "kureselag") ? 2 : 1;
  return Math.floor(((demandOf(g, b, m) * MARKETS[mk].demandP) / 100) * (m.exportDemand / 10_000) * mult * global);
}
/** Pazardaki birim fiyat (TL kuruşu; bugünkü kurla). */
export function exportPrice(g: G, b: Branch, mk: MarketId, m: Macro): number {
  const global = megaDone(g.corp, "kureselag") ? 1.06 : 1;
  return Math.round(((unitPrice(g, b, m) * MARKETS[mk].priceP) / 100) * (m.fx / 10_000) * global);
}
/** Birim navlun ve gümrük (kuruş) ve navlun/gümrük sonrası net fiyat. */
export function exportNet(g: G, b: Branch, mk: MarketId, m: Macro, price = exportPrice(g, b, mk, m)) {
  const c = g.corp;
  let best = 0;
  for (const p of c.parcels) best = Math.max(best, REGIONS[p.region].exportBps);
  const k = Math.max(0.1, 1 - best / 10_000 - (megaDone(c, "ihracatmerkezi") ? 0.35 : 0));
  const freight = Math.round((price * MARKETS[mk].freightP * k) / 100);
  const tariff = Math.round((price * MARKETS[mk].tariffP) / 100);
  return { price, freight, tariff, net: price - freight - tariff };
}

// ── Teklifler ────────────────────────────────────────────────────────────────────

/** Dönem p için teklif listesi (en çok OFFER_COUNT). Aynı tohum ve dönem aynı teklifleri üretir. */
export function generateOffers(g: G, p: number): CorpOffer[] {
  const c = g.corp;
  const seed = corpSeed(g);
  const m = macro(seed, p);
  const a = aggOf(c);
  const live: Branch[] = [];
  const caps = {} as Record<Branch, number>;
  for (const b of branchIds) {
    const cap = c.fac[b] ? capOf(g, b, a) : 0;
    caps[b] = cap;
    if (cap > 0) live.push(b);
  }
  const out: CorpOffer[] = [];
  if (!live.length) return out;
  for (let i = 0; i < OFFER_COUNT; i++) {
    const u = (k: number) => unit(seed, 0x0f, p, i, k);
    const b = live[Math.floor(u(0) * live.length)];
    const roll = Math.floor(u(1) * 100);
    let kind: ContractKind = "tedarik";
    if (roll >= 55 && roll < 70) kind = "toplu";
    else if (roll >= 70 && roll < 80) kind = "ozel";
    else if (roll >= 80 && roll < 92 && c.tier >= 3) kind = "ihale";
    else if (roll >= 92 && c.markets.length > 0) kind = "ihracat";
    const cap = caps[b];
    let qty = Math.max(1, Math.round(cap * (0.1 + 0.35 * u(2))));
    let periods = 24 + Math.floor(u(3) * 73);
    if (kind === "toplu") {
      qty = Math.max(1, Math.round(cap * (2 + 4 * u(2))));
      periods = 6 + Math.floor(u(3) * 7);
    }
    const mk: MarketId | "" = kind === "ihracat" ? c.markets[Math.floor(u(9) * c.markets.length)] : "";
    const clients = kind === "ihale" ? KAMU : kind === "ihracat" ? DAGITICI : KURUMSAL;
    const client = clients[Math.floor(u(4) * clients.length)];
    let base = unitPrice(g, b, m);
    if (mk) base = Math.round((base * MARKETS[mk].priceP) / 100);
    let f = (0.95 + 0.2 * u(5)) * (1 + CLIENTS[client].bias);
    if (kind === "ozel") f *= 1.25;
    else if (kind === "ihale") f *= 0.92;
    const price = Math.max(1, Math.round(base * f));
    const ceiling = Math.max(price, Math.round(price * (1.02 + 0.1 * u(6))));
    let cert: CorpOffer["cert"] = "";
    if (kind === "ihracat") cert = MARKETS[mk as MarketId].cert;
    else if (kind === "ihale") cert = u(7) < 0.4 ? "iso14001" : "iso9001";
    else if (b === "automotive" && u(7) < 0.5) cert = "iatf";
    else if (kind === "tedarik" && u(8) < 0.5) cert = "iso9001";
    out.push({
      id: `o${p}_${i}`,
      kind,
      client,
      branch: b,
      qty,
      periods,
      price,
      penalty: 1000 + Math.floor(u(10) * 1501),
      minRep: 200 + Math.floor(u(11) * 501),
      cert,
      market: mk,
      expires: p + OFFER_TTL,
      ceiling,
      countered: false,
    });
  }
  return out;
}

/** Sözleşmenin dönemlik kotası (adet): toplu siparişte kalan miktar, diğerlerinde sabit kota. */
export const quotaOf = (x: Pick<Contract, "kind" | "qty" | "delivered">) => (x.kind === "toplu" ? Math.max(0, x.qty - x.delivered) : x.qty);
/** Teklif için dönemlik kota (toplu siparişte toplam adet süreye yayılır). */
export const offerQuota = (o: Pick<CorpOffer, "kind" | "qty" | "periods">) => (o.kind === "toplu" ? Math.ceil(o.qty / o.periods) : o.qty);

/** Teklifi kabul etmenin önündeki engel (boş = serbest). Kapasite/risk uyarısı `contractRisk`'tedir. */
export function offerBlock(g: G, o: CorpOffer): string {
  const c = g.corp;
  if (!c.on) return "Önce kurumsal yapıya geçin.";
  if (c.pd > o.expires) return "Teklifin süresi doldu.";
  if (o.kind === "ihale" && c.tier < 3) return "Kamu ihaleleri için Sanayici kademesi gerekir.";
  if (c.contracts.length >= MAX_CONTRACTS[Math.min(7, c.tier)]) return "Aynı anda yürütülebilecek sözleşme sınırına ulaştınız.";
  if (c.rep < o.minRep) return `Bu müşteri en az ${o.minRep} ticari itibar ister.`;
  if (o.cert && !c.certs.includes(o.cert)) return "Gereken sertifika yok.";
  if (o.market && !c.markets.includes(o.market)) return "Bu pazara henüz girmediniz.";
  if (!c.fac[o.branch] || capOf(g, o.branch) <= 0) return "Bu kolda üretim kapasiteniz yok.";
  if (o.kind === "ozel" && qualityOf(g, o.branch) < 80) return "Özel sipariş için kalite en az 80 olmalı.";
  return "";
}

export type ContractRisk = {
  cap: number;
  committed: number;
  quota: number;
  /** Yeni kullanım oranı (baz puan) ve dönemlik beklenen eksik (adet). */
  util: number;
  shortPerPeriod: number;
  expectedPenalty: number;
  /** İşletme sermayesi (3 dönem değişken maliyet), ek nakliye hacmi, filo kapasitesi, güvenilirlik. */
  workingCapital: number;
  extraVolume: number;
  fleet: number;
  rel: number;
  verdict: "guvenli" | "riskli" | "asiri";
};
/** Kabul ekranı için risk özeti. */
export function contractRisk(g: G, o: CorpOffer): ContractRisk {
  const c = g.corp;
  const seed = corpSeed(g);
  const m = macro(seed, Math.max(1, c.pd));
  const a = aggOf(c);
  const cap = c.fac[o.branch] ? capOf(g, o.branch, a) : 0;
  let committed = 0;
  for (const x of c.contracts) if (x.branch === o.branch) committed += x.kind === "toplu" ? Math.ceil(quotaOf(x) / Math.max(1, x.left)) : x.qty;
  const quota = offerQuota(o);
  const total = committed + quota;
  const short = Math.max(0, total - cap);
  const uc = unitCosts(g, o.branch, m, a);
  const unitVar = uc.material + uc.labor + Math.round((uc.kwh * ENERGY_PRICE * m.energy) / 10_000);
  const vol = quota * FAC[o.branch].vol;
  const ownShort = o.kind === "toplu" ? 0 : short * o.periods;
  const expectedPenalty = mulDiv(Math.min(ownShort, 1e9) * o.price, o.penalty, 10_000);
  const verdict: ContractRisk["verdict"] = short === 0 ? (cap > 0 && (total * 10_000) / cap <= 8_500 ? "guvenli" : "riskli") : short * 4 > Math.max(1, cap) ? "asiri" : "riskli";
  return {
    cap, committed, quota, util: cap > 0 ? Math.floor((total * 10_000) / cap) : 99_999, shortPerPeriod: short, expectedPenalty,
    workingCapital: 3 * quota * unitVar, extraVolume: Math.ceil(vol), fleet: fleetCap(g, a), rel: reliability(g, 0, Math.ceil(vol), a), verdict,
  };
}

/**
 * Kol b için sözleşme teslimleri: sözleşmeleri eskiden yeniye dolaştırır, `avail` adetten kota kadar ayırır.
 * Yalnız kol b'nin sözleşmeleri için `ship[i]` (sözleşme dizini) doldurulur; toplam sevk adedini döner. Bir şeyi değiştirmez.
 */
export function deliverContracts(g: G, b: Branch, avail: number, ship: number[]): number {
  const list = g.corp.contracts;
  let left = Math.max(0, avail);
  let total = 0;
  for (let i = 0; i < list.length; i++) {
    const x = list[i];
    if (x.branch !== b) continue;
    ship[i] = 0;
    if (left <= 0) continue;
    const s = Math.min(left, quotaOf(x));
    ship[i] = s;
    left -= s;
    total += s;
  }
  return total;
}

/**
 * Dönem sonu sözleşme işlemi (adım 7): teslimi işler, eksik ve gecikme cezasını (ödenebildiği kadar) `pen`'e
 * yazar, itibarı günceller, bitenleri siler. `rel` bu dönemin teslim güvenilirliği (baz puan).
 */
export function settleContracts(g: G, ship: number[], rel: number): void {
  const c = g.corp;
  for (let i = c.contracts.length - 1; i >= 0; i--) {
    const x = c.contracts[i];
    const s = ship[i] ?? 0;
    const last = x.left <= 1;
    let shortNow = 0;
    if (x.kind === "toplu") {
      x.delivered += s;
      if (last) shortNow = Math.max(0, x.qty - x.delivered);
    } else {
      x.delivered += s;
      shortNow = Math.max(0, x.qty - s);
    }
    x.short += shortNow;
    const late = Math.floor((s * (10_000 - rel)) / 10_000);
    let pen = shortNow > 0 ? mulDiv(shortNow * x.price, x.penalty, 10_000) : 0;
    if (late > 0) pen += Math.floor(mulDiv(late * x.price, x.penalty, 10_000) / 4);
    if (pen > 0) c.pl.pen += payUpTo(g, pen);
    if (shortNow > 0) addRep(c, -2);
    x.left -= 1;
    if (x.left <= 0) {
      if (x.short === 0) addRep(c, x.kind === "ihale" || x.kind === "ihracat" ? 20 : 10);
      else addRep(c, -10);
      c.contracts.splice(i, 1);
    }
  }
}


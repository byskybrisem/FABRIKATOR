// Kurumsal komutlar: bütün CorpCommand'lar tek giriş noktasında (`corpCommand`). Her komutun bir engel işlevi
// (`commandBlock` ve türevleri) vardır; arayüz ve simülasyon botları aynı işlevi çağırır. Muhasebe kuralı
// (docs/EMPIRE.md bölüm 3 ve 11): her nakit hareketi bir defter alanına veya kâr kalemine yazılır; satışta defterden
// düşülen tutar ile tahsilat farkı gain/loss olur. Hata durumunda `advance` kopyası atılır, bu yüzden doğrulama
// sonrası değişiklik güvenlidir; yalnız "reddedilen ama kalıcı" sonuçlar (karşı teklif, pazarlık) hata fırlatmaz.
import type { Game } from "../workshop.ts";
import { loanProducts } from "../catalog.ts";
import { branchOwned } from "../production/engine.ts";
import { branchIds, type Branch } from "../production/data.ts";
import {
  CERTS,
  CLIENTS,
  CORP_COUNTER_PERCENT,
  DISMANTLE_PERCENT,
  ENERGY,
  ENERGY_PRICE,
  ENERGY_RESALE,
  EXPANSIONS,
  HQ_COST,
  LOAN_RESTRUCTURE,
  MARKETS,
  MEGAS,
  MEGA_PHASES,
  MEGA_SLOTS,
  MERGE_CAP_PERCENT,
  MERGE_COST_PERCENT,
  OFFER_EVERY,
  PRESTIGE,
  REGIONS,
  RESCUE,
  RESEARCH,
  RESEARCH_MAX,
  RESTRUCTURE_COST_PERCENT,
  RIVALS,
  SHARES,
  SUB_SALE_PERCENT,
  TIERS,
  VEHICLES,
  type CertId,
  type EnergyId,
  type MarketId,
  type MegaId,
  type PrestigeId,
  type ResearchId,
  type RivalId,
  type TierReq,
  type VehicleId,
} from "./data.ts";
import { ENERGY_BUILD, energyBlock } from "./energy.ts";
import {
  buildSlotsFree,
  buildTime,
  ensureFacilities,
  expBlock,
  expCost,
  megaDone,
  unitCosts,
} from "./facility.ts";
import { parcelBlock, parcelPrice, parcelProceeds, parcelSellBlock, parcelValue, regionCount, parcelUseBlock, parcelUseCost, parcelUseTime } from "./land.ts";
import { fleetBlock } from "./logistics.ts";
import { hash32, macro } from "./macro.ts";
import { MONEY_MAX, isMoney, mulDiv } from "./money.ts";
import {
  quoteStake,
  reservation,
  rivalAsset,
  rivalOf,
  rivalValue,
  stakeBlock,
  takeoverBlock,
} from "./rivals.ts";
import { offerBlock } from "./contracts.ts";
import { meets, promote, tierMetrics } from "./tier.ts";
import { corpTick } from "./tick.ts";
import { addFlow, addRep, corpSeed, credit, need, nextId, pay, period, type G } from "./state.ts";
import type { Corp, CorpArg, CorpCommand, CorpLedger, CorpOffer, Rival } from "./types.ts";

/** Aynı anda açık olabilecek en fazla kredi (workshop.ts MAX_LOANS ile aynı; testte eşitlik denetlenir). */
export const MAX_OPEN_LOANS = 3;
/** Prestij yatırımının yapım süresi (dönem). */
export const PRESTIGE_BUILD = 12;
/** Holding genel merkezi seviyesi için gereken kademe (dizin = hedef seviye). */
export const HQ_TIER = [0, 5, 6, 7];
const OFF = "Önce kurumsal yapıya geçin.";

export type CmdArg = CorpArg & { qty?: number; id?: string; quote?: number };
/** Komut sonucu: `ok=false` kalıcı ret (karşı teklif, pazarlık, kaybedilen ihale); engeller hata fırlatır. */
export type CmdResult = { ok: boolean; note: string };
const done = (note = ""): CmdResult => ({ ok: true, note });
const refused = (note: string): CmdResult => ({ ok: false, note });

// ── Yardımcılar ─────────────────────────────────────────────────────────────────

/** Para metni (TL, binlik noktalı). */
export const tl = (kurus: number) => {
  const v = Math.round(kurus / 100);
  return v.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".") + " TL";
};
const liquid = (g: Game) => g.cash + g.bank;
/** Mevcut dönem (yalnız okuma/zamanlama için): işlenmiş son dönem ile saat dönemi arasındaki büyüğü. */
export const nowOf = (g: Game) => Math.max(g.corp?.pd ?? 0, period(g, g.last));
const flowPd = (c: Corp) => Math.max(1, c.pd);
const mac = (g: G) => macro(corpSeed(g), Math.max(1, g.corp.pd));
const int1 = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 1;

/** Yatırım: nakit → defter değeri (kâr değişmez). */
function invest(g: G, amount: number) {
  need(isMoney(amount) && pay(g, amount), "Nakit yetersiz.");
  addFlow(g.corp, flowPd(g.corp), { capex: amount });
}
/** Gider: nakit → kâr kalemi. */
function expense(g: G, amount: number, key: keyof CorpLedger) {
  need(isMoney(amount) && pay(g, amount), "Nakit yetersiz.");
  g.corp.pl[key] += amount;
  addFlow(g.corp, flowPd(g.corp), { op: -amount });
}
/** Satış: tahsilat (kasa tavanıyla sınırlı) ve defterden düşülen tutar arasındaki fark gain/loss. Tahsilatı döner. */
function realize(g: G, proceeds: number, book: number): number {
  const c = g.corp;
  const got = credit(g, proceeds);
  if (got >= book) c.pl.gain += got - book;
  else c.pl.loss += book - got;
  addFlow(c, flowPd(c), { disp: got });
  return got;
}
const researchBest = (c: Corp) => c.parcels.reduce((m, p) => Math.max(m, REGIONS[p.region].researchBps), 0);

/** Eksik kademe şartları (boş = tamam). */
export function tierGaps(g: G, tier: number): { key: keyof TierReq; label: string; have: number; need: number }[] {
  const spec = TIERS[tier - 1];
  if (!spec) return [];
  const met = tierMetrics(g);
  const labels: Record<keyof TierReq, string> = {
    value: "şirket değeri", produced: "toplam üretim", profit: "birikmiş kâr", employees: "çalışan", factories: "fabrika",
    tech: "teknoloji seviyesi", rep: "ticari itibar", share: "pazar payı", subs: "bağlı şirket", markets: "ihracat pazarı", megas: "mega proje",
  };
  const out: { key: keyof TierReq; label: string; have: number; need: number }[] = [];
  for (const k of Object.keys(labels) as (keyof TierReq)[]) if (met[k] < spec.req[k]) out.push({ key: k, label: labels[k], have: met[k], need: spec.req[k] });
  return out;
}

// ── Engel işlevleri ─────────────────────────────────────────────────────────────

export function corpFoundBlock(g: G): string {
  if (g.corp.on) return "Zaten kurumsal yapıdasınız.";
  if (!meets(g, 2)) {
    const gaps = tierGaps(g, 2).map((x) => x.label);
    return "Kurumsal yapıya geçmek için Fabrikatör kademesi şartları eksik: " + gaps.join(", ") + ".";
  }
  return "";
}
export function facBlock(g: G, cmd: "facMode" | "facStaff" | "facClose" | "facOpen", a: CmdArg): string {
  const c = g.corp;
  if (!c.on) return OFF;
  const b = a.branch as Branch;
  const f = b ? c.fac[b] : undefined;
  if (!f) return "Bu kolun kurumsal tesisi yok.";
  switch (cmd) {
    case "facMode":
      if (a.mode !== "standart" && a.mode !== "ekonomik" && a.mode !== "premium") return "Geçersiz üretim modu.";
      if (f.mode === a.mode) return "Tesis zaten bu modda.";
      if (a.mode === "premium" && f.lv.kalite < 1) return "Premium üretim için kalite kontrol merkezi gerekir.";
      return "";
    case "facStaff":
      if (a.qty !== 60 && a.qty !== 80 && a.qty !== 100) return "Kadro düzeyi %60, %80 veya %100 olabilir.";
      if (f.staff === a.qty) return "Kadro zaten bu düzeyde.";
      return "";
    case "facClose":
      return f.closed ? "Tesis zaten kapalı." : "";
    case "facOpen":
      return f.closed ? "" : "Tesis zaten açık.";
  }
}
export function expSellBlock(g: G, b: Branch, e: keyof typeof EXPANSIONS): string {
  const c = g.corp;
  if (!c.on) return OFF;
  const f = c.fac[b];
  if (!f || !EXPANSIONS[e]) return "Böyle bir genişletme yok.";
  if (f.lv[e] < 1) return "Sökülecek tamamlanmış seviye yok.";
  if (c.builds.some((x) => x.kind === "exp" && x.key === b + ":" + e)) return "Bu genişletme yapım aşamasında; bitmesini bekleyin.";
  return "";
}
export function fleetSellBlock(g: G, v: VehicleId, qty: number): string {
  const c = g.corp;
  if (!c.on) return OFF;
  if (!VEHICLES[v]) return "Böyle bir araç yok.";
  if (!int1(qty)) return "Adet geçersiz.";
  if (c.fleet[v] < qty) return "Satılacak kadar aracınız yok.";
  return "";
}
export function energySellBlock(g: G, id: EnergyId): string {
  const c = g.corp;
  if (!c.on) return OFF;
  if (!ENERGY[id]) return "Böyle bir enerji yatırımı yok.";
  if (c.energy[id] < 1) return "Satılacak tamamlanmış tesis yok.";
  return "";
}

/** Ar-Ge seviyesi bedeli (gider) ve süresi (dönem). */
export function researchCost(c: Corp, id: ResearchId): number {
  const s = RESEARCH[id];
  const lv = c.res[id] ?? 0;
  return Math.max(1, Math.round(s.base * s.growth ** lv * (megaDone(c, "arastirma") ? 0.75 : 1)));
}
export function researchTime(c: Corp, id: ResearchId): number {
  const s = RESEARCH[id];
  const lv = c.res[id] ?? 0;
  const k = (megaDone(c, "arastirma") ? 0.7 : 1) * (1 - researchBest(c) / 10_000);
  return Math.max(1, Math.ceil(s.build * (1 + lv / 2) * k));
}
export function researchBlock(g: G, id: ResearchId): string {
  const c = g.corp;
  const s = RESEARCH[id];
  if (!s) return "Böyle bir Ar-Ge alanı yok.";
  if (!c.on) return OFF;
  if (c.tier < s.tier) return `Bu Ar-Ge alanı için ${s.tier}. kademe gerekir.`;
  if ((c.res[id] ?? 0) >= RESEARCH_MAX) return "Bu Ar-Ge alanı en üst seviyede.";
  if (c.builds.some((x) => x.kind === "research" && x.key === id)) return "Bu alanda Ar-Ge zaten sürüyor.";
  if (buildSlotsFree(g) <= 0) return "Aynı anda yapılabilecek yapım sınırına ulaştınız.";
  if (liquid(g) < researchCost(c, id)) return "Nakit yetersiz.";
  return "";
}
export function certBlock(g: G, id: CertId): string {
  const c = g.corp;
  const s = CERTS[id];
  if (!s) return "Böyle bir sertifika yok.";
  if (!c.on) return OFF;
  if (c.tier < s.tier) return `Bu sertifika için ${s.tier}. kademe gerekir.`;
  if (c.certs.includes(id)) return "Bu sertifikaya zaten sahipsiniz.";
  if (liquid(g) < s.price) return "Nakit yetersiz.";
  return "";
}
export function marketBlock(g: G, id: MarketId): string {
  const c = g.corp;
  const s = MARKETS[id];
  if (!s) return "Böyle bir pazar yok.";
  if (!c.on) return OFF;
  if (c.tier < s.tier) return `Bu pazar için ${s.tier}. kademe gerekir.`;
  if (c.markets.includes(id)) return "Bu pazara zaten girdiniz.";
  if (s.cert && !c.certs.includes(s.cert)) return `Önce ${CERTS[s.cert].name} sertifikası gerekir.`;
  if (liquid(g) < s.entry) return "Nakit yetersiz.";
  return "";
}
export function prestigeBlock(g: G, id: PrestigeId): string {
  const c = g.corp;
  const s = PRESTIGE[id];
  if (!s) return "Böyle bir prestij yatırımı yok.";
  if (!c.on) return OFF;
  if (c.tier < s.tier) return `Bu yatırım için ${s.tier}. kademe gerekir.`;
  if (c.prestige.includes(id) || c.builds.some((x) => x.kind === "prestige" && x.key === id)) return "Bu prestij yatırımı zaten yapıldı.";
  if (buildSlotsFree(g) <= 0) return "Aynı anda yapılabilecek yapım sınırına ulaştınız.";
  if (liquid(g) < s.price) return "Nakit yetersiz.";
  return "";
}
export function holdingBlock(g: G): string {
  const c = g.corp;
  if (!c.on) return OFF;
  if (c.hq >= 3) return "Genel merkez en üst seviyede.";
  const next = c.hq + 1;
  if (c.tier < HQ_TIER[next]) return `Genel merkez seviye ${next} için ${HQ_TIER[next]}. kademe gerekir.`;
  if (liquid(g) < HQ_COST[next]) return "Nakit yetersiz.";
  return "";
}
/** Mega proje sıradaki aşamasının bedeli ve süresi. */
export function megaPhase(c: Corp, id: MegaId) {
  const s = MEGAS[id];
  const ph = c.mega[id]?.ph ?? 0;
  const p = MEGA_PHASES[Math.min(4, ph)];
  return { ph, name: p.name, cost: Math.max(1, mulDiv(s.cost, p.costP, 100)), time: Math.max(1, Math.ceil((s.time * p.timeP) / 100)) };
}
export function megaBlock(g: G, id: MegaId, branch: Branch | "" = ""): string {
  const c = g.corp;
  const s = MEGAS[id];
  if (!s) return "Böyle bir mega proje yok.";
  if (!c.on) return OFF;
  if (c.tier < s.tier) return `Bu proje için ${s.tier}. kademe gerekir.`;
  const st = c.mega[id];
  if ((st?.ph ?? 0) >= 5) return "Bu mega proje tamamlandı.";
  if (c.builds.some((x) => x.kind === "mega" && x.key === id)) return "Bu projenin aşaması sürüyor.";
  if (c.builds.filter((x) => x.kind === "mega").length >= MEGA_SLOTS) return "Aynı anda en çok " + MEGA_SLOTS + " mega proje aşaması sürebilir.";
  if (s.branch && (st?.ph ?? 0) === 0) {
    if (!branch || !(branchIds as string[]).includes(branch)) return "Bu proje için bir kol seçin.";
    if (!branchOwned(g, branch) || !c.fac[branch]) return "Bu kolun fabrikası sizde değil.";
  }
  if (liquid(g) < megaPhase(c, id).cost) return "Nakit yetersiz.";
  return "";
}
/** Bağlı şirket komutlarının ortak engeli. */
export function subBlock(g: G, cmd: "subPolicy" | "subInject" | "subSweep" | "subRestructure" | "subSell" | "subMerge", a: CmdArg): string {
  const c = g.corp;
  if (!c.on) return OFF;
  const r = a.rival ? rivalOf(c, a.rival) : undefined;
  if (!r) return "Böyle bir şirket yok.";
  if (r.status !== "bagli") return "Bu şirket bağlı şirketiniz değil.";
  const m = mac(g);
  switch (cmd) {
    case "subPolicy":
      if (a.policy !== "buyu" && a.policy !== "koru" && a.policy !== "kucult") return "Geçersiz politika.";
      if (a.payout !== undefined && !(Number.isSafeInteger(a.payout) && a.payout >= 0 && a.payout <= 10_000)) return "Kâr dağıtım oranı 0 ile %100 arasında olmalı.";
      return "";
    case "subInject":
      if (!int1(a.amount)) return "Tutar geçersiz.";
      if (liquid(g) < a.amount) return "Nakit yetersiz.";
      if (r.cash + a.amount > MONEY_MAX) return "Şirket kasası sınırı aşılıyor.";
      return "";
    case "subSweep": {
      if (c.hq < 1) return "Kaynak çekmek için holding genel merkezi gerekir.";
      const max = sweepMax(r);
      if (max < 1) return "Şirket kasasında çekilebilecek fazla nakit yok (24 dönemlik sabit gider kasada kalır).";
      if (a.amount !== undefined && (!int1(a.amount) || a.amount > max)) return "Tutar çekilebilir tutarı aşıyor.";
      if (liquid(g) + (a.amount ?? max) > MONEY_MAX) return "Kasa sınırı aşılıyor.";
      return "";
    }
    case "subRestructure":
      if (r.restr >= 3) return "Şirket en çok 3 kez yeniden yapılandırılabilir.";
      if (liquid(g) < mulDiv(rivalValue(r, m), RESTRUCTURE_COST_PERCENT, 100)) return "Nakit yetersiz.";
      return "";
    case "subSell":
      return "";
    case "subMerge":
      if (c.hq < 1) return "Birleşme için holding genel merkezi gerekir.";
      if (!c.fac[r.branch]) return "Birleşmek için aynı kolda kurumsal tesisiniz olmalı.";
      if (r.debt > 0) return "Borcu olan şirketle birleşilemez; önce borcunu kapatın.";
      if (liquid(g) < mulDiv(rivalValue(r, m), MERGE_COST_PERCENT, 100)) return "Nakit yetersiz.";
      return "";
  }
}
/** Bağlı şirket kasasından çekilebilecek en çok tutar: 24 dönemlik sabit gider kasada kalır. */
export const sweepMax = (r: Rival) => Math.max(0, r.cash - 24 * mulDiv(rivalAsset(r), 3, 10_000));

export function stakeSellBlock(g: G, id: RivalId, qty: number): string {
  const c = g.corp;
  if (!c.on) return OFF;
  const r = rivalOf(c, id);
  if (!r) return "Böyle bir şirket yok.";
  if (r.status !== "bagimsiz") return "Bu şirketin payı satılamaz; bağlı şirketi satın.";
  if (!int1(qty)) return "Pay adedi geçersiz.";
  if (r.own < qty) return "Elinizde bu kadar pay yok.";
  return "";
}

/** Borç yapılandırma engeli (kurumsal yapı şartı yoktur). */
export function loanRestructureBlock(g: G): string {
  if (!g.loans.length) return "Yapılandırılacak kredi yok.";
  const c = g.corp;
  if (c.restrPd > 0 && nowOf(g) - c.restrPd < LOAN_RESTRUCTURE.every) return `Borç yapılandırma ${LOAN_RESTRUCTURE.every} dönemde bir yapılabilir.`;
  return "";
}
/** Kurtarma kredisi: teminat (satın alınmış arsa piyasa değeri + (tesis + filo + enerji defteri)/2) ve en çok çekilebilir tutar. */
export function rescueCollateral(g: G): number {
  const c = g.corp;
  const m = mac(g);
  let v = 0;
  for (const p of c.parcels) if (p.own === "buy") v += parcelValue(p, c.pd, m);
  let book = c.fbook + c.ebook;
  for (const b of branchIds) book += c.fac[b]?.book ?? 0;
  return v + Math.floor(book / 2);
}
export function rescueMax(g: G): number {
  const open = g.loans.reduce((s, l) => s + (l.kind === "kurtarma" ? l.balance : 0), 0);
  return Math.max(0, mulDiv(rescueCollateral(g), RESCUE.collateralPercent, 100) - open);
}
/** Kurtarma kredisi teklifi: faiz = tutar × round(2200 × faiz endeksi) bps. */
export function rescueQuote(g: G, amount: number) {
  const m = mac(g);
  const rate = Math.round((loanProducts.kurtarma.rate * m.rate) / 10_000);
  const interest = Number.isSafeInteger(amount) ? mulDiv(amount, rate, 10_000) : 0;
  return { rate, interest, total: amount + interest, days: loanProducts.kurtarma.days };
}
export function rescueBlock(g: G, amount: number): string {
  const c = g.corp;
  if (!c.on) return OFF;
  if (g.loans.length >= MAX_OPEN_LOANS) return "Aynı anda en fazla " + MAX_OPEN_LOANS + " kredi açık olabilir.";
  if (!Number.isSafeInteger(amount) || amount < loanProducts.kurtarma.min) return "Tutar kurtarma kredisi için çok düşük (en az " + tl(loanProducts.kurtarma.min) + ").";
  const max = rescueMax(g);
  if (amount > max) return max > 0 ? "Tutar teminatın izin verdiği sınırı aşıyor (en çok " + tl(max) + ")." : "Teminat yok: arsa veya tesis sahibi olmalısınız.";
  return "";
}

// ── İhale ve teklifler ──────────────────────────────────────────────────────────

/** İhalede rakibin en düşük teklifi: fiyat × (0,90 + 0,12 × karma). Deterministik. */
export function rivalBid(g: G, o: CorpOffer): number {
  const h = hash32(corpSeed(g), ...Array.from(o.id).map((ch) => ch.charCodeAt(0))) / 4_294_967_296;
  return Math.round(o.price * (0.9 + 0.12 * h));
}
/** İhalede verilebilecek en düşük teklif: birim değişken maliyetin %70'i. */
export function tenderFloor(g: G, o: CorpOffer): number {
  const m = mac(g);
  const u = unitCosts(g, o.branch, m);
  return Math.floor(0.7 * (u.material + u.labor + Math.round((u.kwh * ENERGY_PRICE * m.energy) / 10_000)));
}
const offerOf = (g: G, id?: string) => g.corp.offers.find((x) => x.id === id);

/** Komuttan bağımsız tek engel girişi: arayüz ve botlar için. Boş = serbest. */
export function commandBlock(game: Game, cmd: CorpCommand, a: CmdArg = {}): string {
  const g = game as G;
  const c = g.corp;
  if (cmd === "corpFound") return corpFoundBlock(g);
  if (cmd === "loanRestructure") return loanRestructureBlock(g);
  if (!c.on) return OFF;
  const b = a.branch as Branch;
  switch (cmd) {
    case "corpTick": return "";
    case "expBuild": return expBlock(g, b, a.exp!);
    case "expSell": return expSellBlock(g, b, a.exp!);
    case "facMode": case "facStaff": case "facClose": case "facOpen": return facBlock(g, cmd, a);
    case "parcelBuy": return a.region ? parcelBlock(g, a.region, "buy") : "Bölge seçin.";
    case "parcelLease": return a.region ? parcelBlock(g, a.region, "lease") : "Bölge seçin.";
    case "parcelBuild": return a.parcel && a.use ? parcelUseBlock(g, a.parcel, a.use, b ?? "") : "Parsel ve yapı seçin.";
    case "parcelSell": return a.parcel ? parcelSellBlock(g, a.parcel) : "Parsel seçin.";
    case "fleetBuy": return a.vehicle ? fleetBlock(g, a.vehicle, a.qty ?? 1) : "Araç seçin.";
    case "fleetSell": return a.vehicle ? fleetSellBlock(g, a.vehicle, a.qty ?? 1) : "Araç seçin.";
    case "energyBuild": return a.energy ? energyBlock(g, a.energy) : "Yatırım seçin.";
    case "energySell": return a.energy ? energySellBlock(g, a.energy) : "Yatırım seçin.";
    case "offerAccept": case "offerCounter": case "offerDecline": case "tenderBid": {
      const o = offerOf(g, a.id);
      if (!o) return "Bu teklif artık geçerli değil.";
      if (cmd === "offerDecline") return "";
      const base = offerBlock(g, o);
      if (base) return base;
      if (cmd === "offerCounter" && o.countered) return "Karşı teklif yalnız bir kez verilebilir.";
      if (cmd === "tenderBid") {
        if (o.kind !== "ihale") return "Fiyat teklifi yalnız ihalelerde verilir.";
        if (!int1(a.price)) return "Teklif fiyatı geçersiz.";
        if (a.price < tenderFloor(g, o)) return "Teklif birim maliyetin %70'inin altında olamaz (" + tl(tenderFloor(g, o)) + ").";
      }
      return "";
    }
    case "marketEnter": return a.market ? marketBlock(g, a.market) : "Pazar seçin.";
    case "certBuy": return a.cert ? certBlock(g, a.cert) : "Sertifika seçin.";
    case "research": return a.research ? researchBlock(g, a.research) : "Ar-Ge alanı seçin.";
    case "stakeBuy": {
      if (!a.rival) return "Şirket seçin.";
      const r = rivalOf(c, a.rival);
      const base = stakeBlock(g, a.rival, a.qty as number);
      if (base) return base;
      const q = quoteStake(r!, mac(g));
      if (a.quote !== undefined && a.quote !== q.ask) return "Pay fiyatı değişti. Güncel fiyatı kontrol edin.";
      const total = q.ask * (a.qty as number);
      if (!isMoney(total) || liquid(g) < total) return "Nakit yetersiz.";
      return "";
    }
    case "stakeSell": {
      if (!a.rival) return "Şirket seçin.";
      const base = stakeSellBlock(g, a.rival, a.qty as number);
      if (base) return base;
      const q = quoteStake(rivalOf(c, a.rival)!, mac(g));
      if (a.quote !== undefined && a.quote !== q.bid) return "Pay fiyatı değişti. Güncel fiyatı kontrol edin.";
      return "";
    }
    case "takeover": {
      if (!a.rival) return "Şirket seçin.";
      const base = takeoverBlock(g, a.rival);
      if (base) return base;
      if (!int1(a.price)) return "Teklif fiyatı geçersiz.";
      return "";
    }
    case "subPolicy": case "subInject": case "subSweep": case "subRestructure": case "subSell": case "subMerge":
      return subBlock(g, cmd, a);
    case "holdingFound": return holdingBlock(g);
    case "megaStart": return a.mega ? megaBlock(g, a.mega, a.branch ?? "") : "Mega proje seçin.";
    case "prestigeBuy": return a.prestige ? prestigeBlock(g, a.prestige) : "Prestij yatırımı seçin.";
    case "rescueLoan": return rescueBlock(g, (a.qty ?? a.amount) as number);
  }
  return "Bilinmeyen kurumsal işlem.";
}

// ── Komutlar ────────────────────────────────────────────────────────────────────

export function corpCommand(game: Game, cmd: CorpCommand, a: CmdArg = {}): CmdResult {
  const g = game as G;
  const c = g.corp;
  const why = commandBlock(g, cmd, a);
  need(!why, why);
  const now = nowOf(g);
  const fp = flowPd(c);
  let res: CmdResult = done();
  switch (cmd) {
    case "corpFound": {
      c.on = true;
      c.pd = period(g, g.last);
      c.tier = 2;
      c.rep = Math.min(1000, 300 + 2 * g.rep);
      c.offPd = Math.max(0, c.pd - OFFER_EVERY);
      ensureFacilities(g);
      break;
    }
    case "corpTick":
      corpTick(g);
      break;
    case "expBuild": {
      const b = a.branch as Branch;
      const e = a.exp!;
      const f = c.fac[b]!;
      const cost = expCost(b, e, f.lv[e]);
      invest(g, cost);
      f.book += cost;
      c.builds.push({ id: nextId(c, "b"), kind: "exp", key: b + ":" + e, done: now + buildTime(e, f.lv[e]), cost });
      break;
    }
    case "expSell": {
      const b = a.branch as Branch;
      const e = a.exp!;
      const f = c.fac[b]!;
      const cost = expCost(b, e, f.lv[e] - 1);
      const book = Math.min(f.book, cost);
      f.lv[e] -= 1;
      f.book -= book;
      realize(g, mulDiv(cost, DISMANTLE_PERCENT, 100), book);
      break;
    }
    case "facMode": c.fac[a.branch as Branch]!.mode = a.mode!; break;
    case "facStaff": c.fac[a.branch as Branch]!.staff = a.qty as number; break;
    case "facClose": c.fac[a.branch as Branch]!.closed = true; break;
    case "facOpen": c.fac[a.branch as Branch]!.closed = false; break;
    case "parcelBuy": {
      const region = a.region!;
      const cost = parcelPrice(region, regionCount(c, region));
      invest(g, cost);
      c.parcels.push({ id: nextId(c, "p"), region, own: "buy", paid: cost, since: now, use: "", lv: 0, branch: "", bbook: 0, missed: 0 });
      break;
    }
    case "parcelLease":
      c.parcels.push({ id: nextId(c, "p"), region: a.region!, own: "lease", paid: 0, since: now, use: "", lv: 0, branch: "", bbook: 0, missed: 0 });
      break;
    case "parcelBuild": {
      const p = c.parcels.find((x) => x.id === a.parcel)!;
      const use = a.use!;
      const cost = parcelUseCost(use, p.lv);
      const time = parcelUseTime(use, p.lv);
      invest(g, cost);
      if (use === "fabrika" && p.use === "") p.branch = a.branch as Branch;
      p.use = use;
      p.bbook += cost;
      c.builds.push({ id: nextId(c, "b"), kind: "parcel", key: p.id, done: now + time, cost });
      break;
    }
    case "parcelSell": {
      const i = c.parcels.findIndex((x) => x.id === a.parcel);
      const p = c.parcels[i];
      const proceeds = parcelProceeds(p, c.pd, mac(g));
      c.parcels.splice(i, 1);
      realize(g, proceeds, p.paid + p.bbook);
      break;
    }
    case "fleetBuy": {
      const v = a.vehicle!;
      const qty = a.qty ?? 1;
      const cost = VEHICLES[v].price * qty;
      invest(g, cost);
      c.fleet[v] += qty;
      c.fbook += cost;
      break;
    }
    case "fleetSell": {
      const v = a.vehicle!;
      const qty = a.qty ?? 1;
      const cost = VEHICLES[v].price * qty;
      const book = Math.min(c.fbook, cost);
      c.fleet[v] -= qty;
      c.fbook -= book;
      realize(g, mulDiv(cost, VEHICLES[v].resale, 100), book);
      break;
    }
    case "energyBuild": {
      const id = a.energy!;
      const price = ENERGY[id].price;
      invest(g, price);
      c.ebook += price;
      c.builds.push({ id: nextId(c, "b"), kind: "energy", key: id, done: now + ENERGY_BUILD[id], cost: price });
      break;
    }
    case "energySell": {
      const id = a.energy!;
      const price = ENERGY[id].price;
      const book = Math.min(c.ebook, price);
      c.energy[id] -= 1;
      c.ebook -= book;
      realize(g, mulDiv(price, ENERGY_RESALE, 100), book);
      break;
    }
    case "offerAccept":
    case "offerCounter":
    case "tenderBid": {
      const o = offerOf(g, a.id)!;
      let price = o.price;
      if (cmd === "offerCounter") {
        price = mulDiv(o.price, 100 + CORP_COUNTER_PERCENT, 100);
        if (price > o.ceiling) {
          c.offers = c.offers.filter((x) => x !== o);
          res = refused(CLIENTS[o.client].name + " karşı teklifi kabul etmedi ve teklifini geri çekti.");
          break;
        }
      } else if (cmd === "tenderBid") {
        price = a.price as number;
        if (price > rivalBid(g, o)) {
          c.offers = c.offers.filter((x) => x !== o);
          res = refused("İhaleyi daha düşük teklif veren rakip kazandı.");
          break;
        }
      }
      c.offers = c.offers.filter((x) => x !== o);
      c.contracts.push({
        id: nextId(c, "c"), kind: o.kind, client: o.client, branch: o.branch, qty: o.qty, periods: o.periods, price,
        penalty: o.penalty, market: o.market, start: now, left: o.periods, delivered: 0, short: 0,
      });
      break;
    }
    case "offerDecline":
      c.offers = c.offers.filter((x) => x.id !== a.id);
      break;
    case "marketEnter": {
      const id = a.market!;
      expense(g, MARKETS[id].entry, "cert");
      c.markets.push(id);
      addRep(c, 20);
      break;
    }
    case "certBuy": {
      const id = a.cert!;
      expense(g, CERTS[id].price, "cert");
      c.certs.push(id);
      addRep(c, id === "ce" ? 30 : 40);
      break;
    }
    case "research": {
      const id = a.research!;
      const cost = researchCost(c, id);
      const time = researchTime(c, id);
      expense(g, cost, "res");
      c.builds.push({ id: nextId(c, "b"), kind: "research", key: id, done: now + time, cost });
      break;
    }
    case "stakeBuy": {
      const r = rivalOf(c, a.rival!)!;
      const qty = a.qty as number;
      const total = quoteStake(r, mac(g)).ask * qty;
      invest(g, total);
      r.own += qty;
      r.paid += total;
      break;
    }
    case "stakeSell": {
      const r = rivalOf(c, a.rival!)!;
      const qty = a.qty as number;
      const book = mulDiv(r.paid, qty, r.own);
      r.own -= qty;
      r.paid -= book;
      realize(g, quoteStake(r, mac(g)).bid * qty, book);
      break;
    }
    case "takeover":
      res = takeover(g, rivalOf(c, a.rival!)!, a.price as number, now);
      break;
    case "subPolicy": {
      const r = rivalOf(c, a.rival!)!;
      r.policy = a.policy!;
      if (a.payout !== undefined) r.payout = a.payout;
      break;
    }
    case "subInject": {
      const r = rivalOf(c, a.rival!)!;
      const amt = a.amount as number;
      invest(g, amt);
      r.cash += amt;
      r.inj += amt;
      break;
    }
    case "subSweep": {
      const r = rivalOf(c, a.rival!)!;
      const amt = a.amount ?? sweepMax(r);
      const back = Math.min(amt, r.inj);
      r.cash -= amt;
      r.inj -= back;
      credit(g, amt);
      c.pl.div += amt - back;
      addFlow(c, fp, { op: amt - back, disp: back });
      break;
    }
    case "subRestructure": {
      const r = rivalOf(c, a.rival!)!;
      expense(g, mulDiv(rivalValue(r, mac(g)), RESTRUCTURE_COST_PERCENT, 100), "restr");
      r.restr += 1;
      r.cap = Math.max(1, Math.round(r.cap * 0.92));
      break;
    }
    case "subSell": {
      const r = rivalOf(c, a.rival!)!;
      const book = r.paid + r.inj;
      const proceeds = mulDiv(rivalValue(r, mac(g)), SUB_SALE_PERCENT, 100);
      r.status = "bagimsiz";
      r.own = 0;
      r.paid = 0;
      r.inj = 0;
      r.policy = "koru";
      r.payout = 0;
      r.ask = 0;
      r.askUntil = 0;
      realize(g, proceeds, book);
      break;
    }
    case "subMerge": {
      const r = rivalOf(c, a.rival!)!;
      const f = c.fac[r.branch]!;
      expense(g, mulDiv(rivalValue(r, mac(g)), MERGE_COST_PERCENT, 100), "restr");
      const book = r.paid + r.inj;
      const got = credit(g, r.cash);
      f.acq += Math.floor((r.cap * MERGE_CAP_PERCENT) / 100);
      if (got >= book) {
        c.pl.gain += got - book;
        addFlow(c, fp, { disp: book, op: got - book });
      } else {
        f.book += book - got;
        addFlow(c, fp, { disp: got });
      }
      r.cash -= got;
      r.status = "birlesti";
      r.cap = 0;
      r.own = 0;
      r.paid = 0;
      r.inj = 0;
      r.sold = 0;
      r.ask = 0;
      r.askUntil = 0;
      break;
    }
    case "holdingFound": {
      const cost = HQ_COST[c.hq + 1];
      invest(g, cost);
      c.hqbook += cost;
      c.hq += 1;
      break;
    }
    case "megaStart": {
      const id = a.mega!;
      const ph = megaPhase(c, id);
      invest(g, ph.cost);
      const st = c.mega[id] ?? (c.mega[id] = { ph: 0, book: 0, branch: "" });
      if (MEGAS[id].branch && st.ph === 0) st.branch = a.branch as Branch;
      st.book += ph.cost;
      c.builds.push({ id: nextId(c, "b"), kind: "mega", key: id, done: now + ph.time, cost: ph.cost });
      break;
    }
    case "prestigeBuy": {
      const id = a.prestige!;
      const price = PRESTIGE[id].price;
      invest(g, price);
      c.pbook += price;
      c.builds.push({ id: nextId(c, "b"), kind: "prestige", key: id, done: now + PRESTIGE_BUILD, cost: price });
      break;
    }
    case "loanRestructure": {
      for (const l of g.loans) {
        l.interestLeft += mulDiv(l.balance, LOAN_RESTRUCTURE.extraInterestPercent, 100);
        l.left = Math.max(l.left, Math.min(LOAN_RESTRUCTURE.maxLeft, l.left * LOAN_RESTRUCTURE.termMult));
        l.missed = 0;
      }
      c.restrPd = now;
      break;
    }
    case "rescueLoan": {
      const amount = (a.qty ?? a.amount) as number;
      const q = rescueQuote(g, amount);
      need(a.quote === undefined || a.quote === q.total, "Kredi koşulları değişti. Güncel teklifi kontrol edin.");
      let id = "K" + g.rev;
      while (g.loans.some((l) => l.id === id)) id += "k";
      g.loans = [...g.loans, { id, kind: "kurtarma", principal: amount, balance: amount, interestLeft: q.interest, left: q.days, missed: 0 }];
      g.cash += amount;
      break;
    }
  }
  promote(g);
  return res;
}

/** Devralma pazarlığı: kabul, karşı fiyat veya ret. Ret ve karşı fiyat kalıcıdır (hata fırlatmaz). */
function takeover(g: G, r: Rival, price: number, now: number): CmdResult {
  const m = mac(g);
  const res = reservation(r, m);
  const askOk = r.ask > 0 && now <= r.askUntil;
  const needed = askOk ? Math.min(res, r.ask) : res;
  const name = RIVALS[r.id].name;
  if (price >= needed) {
    const total = (SHARES - r.own) * price;
    need(isMoney(total), "Teklif tutarı çok yüksek.");
    need(liquid(g) >= total, "Nakit yetersiz: devralma bedeli " + tl(total) + ".");
    invest(g, total);
    r.paid += total;
    r.own = SHARES;
    r.status = "bagli";
    // Devralınan şirketin kasası satın alma bedelinin içindedir: çekilirse sermaye iadesidir, temettü
    // değildir. Defter toplamı (paid + inj) değişmez; yalnız iade edilebilir sermaye olarak ayrılır.
    const held = Math.min(r.cash, r.paid);
    r.paid -= held;
    r.inj += held;
    r.policy = "koru";
    r.payout = 5_000;
    r.ask = 0;
    r.askUntil = 0;
    return done(name + " devralındı.");
  }
  if (r.triesPd === 0 || now - r.triesPd >= 24) {
    r.tries = 0;
    r.triesPd = now;
  }
  need(r.tries < 3, "Bu şirket için 24 dönemde en çok 3 devralma teklifi verilebilir.");
  r.tries += 1;
  if (price * 100 >= res * 85) {
    r.ask = res;
    r.askUntil = now + 6;
    return refused(name + " karşı fiyat önerdi: pay başına " + tl(res) + " (6 dönem geçerli).");
  }
  return refused(name + " teklifi çok düşük buldu.");
}

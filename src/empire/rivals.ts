// Rakipler ve bağlı şirketler: başlangıç, dönem simülasyonu, değerleme, pay fiyatı, devralma kuralları.
// Saf ve deterministik. Rakip kasası/borcu oyuncunun varlığı değildir (yalnız `paid + inj` defter değeri).
import type { Game } from "../workshop.ts";
import { branchIds, type Branch } from "../production/data.ts";
import {
  CONTROL_PREMIUM,
  EARN_MULT,
  FAC,
  HIST,
  MARKET_STAKE_MAX,
  MAX_SUBS,
  RIVALS,
  RIVAL_ASSET_MULT,
  RIVAL_CAP_MAX,
  RIVAL_CAP_MIN,
  SHARES,
  SPREAD_BPS,
  rivalIds,
  type RivalId,
} from "./data.ts";
import { hash32, type Macro } from "./macro.ts";
import { mulDiv } from "./money.ts";
import type { Corp, Rival } from "./types.ts";

type G = Game & { corp: Corp };

/** Kapasite birimi başına varlık değeri (kuruş, kesirli). */
export const unitAsset = (b: Branch) => (FAC[b].line / FAC[b].q) * RIVAL_ASSET_MULT;
/** Rakibin varlık değeri (kapasite × birim varlık). */
export const rivalAsset = (r: Rival) => Math.round(r.cap * unitAsset(r.branch));

export function initRivals(): Rival[] {
  return rivalIds.map((id) => {
    const s = RIVALS[id];
    const cap = s.lines * FAC[s.branch].q;
    const asset = Math.round(cap * unitAsset(s.branch));
    return {
      id,
      branch: s.branch,
      cap,
      q: s.q,
      cash: Math.floor(asset / 20),
      debt: mulDiv(asset, s.lev, 10_000),
      hist: [],
      sold: 0,
      own: 0,
      paid: 0,
      status: "bagimsiz",
      inj: 0,
      policy: "koru",
      payout: 0,
      restr: 0,
      pivots: 0,
      ask: 0,
      askUntil: 0,
      tries: 0,
      triesPd: 0,
    };
  });
}
export const rivalOf = (c: Corp, id: RivalId | string): Rival | undefined => c.rivals.find((r) => r.id === id);

const avg = (xs: number[]) => {
  if (!xs.length) return 0;
  let s = 0;
  for (const x of xs) s += x;
  return Math.trunc(s / xs.length);
};

/** Değerleme: net varlık ve kazanç (en çok 72 dönem). Zarar eden şirket indirimli. */
export function rivalValue(r: Rival, _m?: Macro): number {
  if (r.status === "birlesti") return 1;
  const na = rivalAsset(r) + r.cash - r.debt;
  const e = avg(r.hist);
  let v = Math.max(Math.floor(na / 2), na + EARN_MULT * Math.max(0, e));
  if (e < 0) v -= (HIST) * -e;
  return Math.max(1, Math.floor(v));
}
export const sharePrice = (r: Rival, m?: Macro) => Math.max(1, Math.floor(rivalValue(r, m) / SHARES));

/** Sıkıntılı: borç/varlık > 0,7 veya son 12 dönemin 8'i zarar. */
export function distressed(r: Rival): boolean {
  const assets = rivalAsset(r) + r.cash;
  if (r.debt > 0 && (assets <= 0 || r.debt * 10 > assets * 7)) return true;
  const h = r.hist;
  if (h.length < 12) return false;
  let neg = 0;
  for (let i = h.length - 12; i < h.length; i++) if (h[i] < 0) neg++;
  return neg >= 8;
}

const ceilDiv = (n: bigint, d: bigint) => (n + d - 1n) / d;
/** Alım/satım fiyatı (pay başına kuruş). ask sahip olunan paya göre artar; bid sabit farkla düşer. */
export function quoteStake(r: Rival, m?: Macro): { pps: number; ask: number; bid: number } {
  const pps = sharePrice(r, m);
  const ask = Number(
    ceilDiv(BigInt(pps) * BigInt(10_000 + SPREAD_BPS) * BigInt(2 * SHARES + r.own), BigInt(10_000) * BigInt(2 * SHARES)),
  );
  const bid = mulDiv(pps, 10_000 - SPREAD_BPS, 10_000);
  return { pps, ask, bid };
}

/** Devralma rezervasyon fiyatı (pay başına kuruş): bundan düşük teklif reddedilir. */
export function reservation(r: Rival, m?: Macro): number {
  let prim = CONTROL_PREMIUM;
  if (distressed(r)) prim -= 2_000;
  prim -= 500 * Math.floor(r.own / 100_000);
  if (RIVALS[r.id].strategy === "agresif") prim += 1_000;
  if (m && m.phase === "durgunluk") prim -= 1_000;
  prim = Math.max(500, prim);
  return mulDiv(sharePrice(r, m), 10_000 + prim, 10_000);
}

export const subsCount = (c: Corp) => c.rivals.reduce((n, r) => n + (r.status === "bagli" ? 1 : 0), 0);
export const subsLimit = (c: Corp) => {
  const base = MAX_SUBS[Math.max(0, Math.min(MAX_SUBS.length - 1, c.hq))];
  return base + ((c.mega.genelmerkez?.ph ?? 0) >= 5 ? 3 : 0);
};

/** Pay alımı engeli (boş = serbest). Fiyat/bakiye kontrolü komutta. */
export function stakeBlock(g: G, id: RivalId, qty: number, tier = g.corp.tier): string {
  const r = rivalOf(g.corp, id);
  if (!r) return "Böyle bir şirket yok.";
  if (tier < 3) return "Rakip paylarına yatırım için Sanayici kademesi gerekir.";
  if (r.status !== "bagimsiz") return "Bu şirkette pay alınamaz.";
  if (!Number.isSafeInteger(qty) || qty < 1) return "Pay adedi geçersiz.";
  if (r.own + qty > MARKET_STAKE_MAX) return "Piyasadan en çok %49 pay alınabilir; çoğunluk için devralma teklifi verin.";
  return "";
}
/** Devralma engeli (boş = serbest). */
export function takeoverBlock(g: G, id: RivalId, tier = g.corp.tier): string {
  const c = g.corp;
  const r = rivalOf(c, id);
  if (!r) return "Böyle bir şirket yok.";
  if (tier < 4) return "Şirket devralmak için Büyük sanayici kademesi gerekir.";
  if (r.status !== "bagimsiz") return "Bu şirket zaten devralındı.";
  if (subsCount(c) >= subsLimit(c)) return "Bağlı şirket sınırına ulaştınız; holding genel merkezi sınırı artırır.";
  return "";
}

const POLICY_EFF = { agresif: 10_200, dengeli: 10_000, temkinli: 9_800 } as const;

/** Oyuncunun bu kolda son dönem holding payı (bps). */
const holdShare = (c: Corp, b: Branch) => {
  const k = c.mkt[b];
  return k && k.d > 0 ? Math.floor((k.h * 10_000) / k.d) : 0;
};
const revCap = (cap: number, b: Branch) => cap * FAC[b].price;
const baseRev = (id: RivalId) => RIVALS[id].lines * FAC[RIVALS[id].branch].q * FAC[RIVALS[id].branch].price;

/**
 * Bir dönemin rakip ve bağlı şirket simülasyonu. `r.sold` önceden pazar dağıtımıyla doldurulmuştur.
 * Oyuncuya ödenen temettüyü (kuruş) döner; nakde ve `div` kalemine yazmak çağıranın işidir.
 */
export function stepRivals(g: G, m: Macro, p: number): number {
  const c = g.corp;
  const seed = hash32(g.born);
  const growTurn = (p + seed) % 6 === 0;
  let toPlayer = 0;
  for (const r of c.rivals) {
    if (r.status === "birlesti" || r.cap <= 0) continue;
    const spec = RIVALS[r.id];
    const b = r.branch;
    const ua = unitAsset(b);
    const sub = r.status === "bagli";
    const base = r.sold * FAC[b].price;
    const rev = mulDiv(base, m.price[b], 10_000);
    const ratio =
      0.46 * (m.infl[b] / 10_000) + 0.16 * (m.wage / 10_000) + 0.08 * (m.energy / 10_000) + 0.06;
    let eff: number = POLICY_EFF[spec.strategy];
    if (sub) {
      let red = 600 * r.restr + 200 * c.hq;
      if ((c.mega.genelmerkez?.ph ?? 0) >= 5) red += 300;
      eff = Math.floor((eff * (10_000 - Math.min(5_000, red))) / 10_000);
    }
    const cost = mulDiv(base, Math.round(ratio * eff), 10_000);
    const asset = Math.round(r.cap * ua);
    const fixed = mulDiv(asset * 3, 10_000 + 200 * Math.max(0, r.q - spec.q), 100_000_000);
    const interest = mulDiv(r.debt, 4 * m.rate, 100_000_000);
    const pre = rev - cost - fixed - interest;
    const tax = pre > 0 ? Math.floor(pre / 20) : 0;
    const profit = pre - tax;
    if (profit >= 0) r.cash += profit;
    else {
      const loss = -profit;
      const fromCash = Math.min(r.cash, loss);
      r.cash -= fromCash;
      r.debt += loss - fromCash;
    }
    if (r.hist.length >= HIST) r.hist.shift();
    r.hist.push(profit);

    // Temettü
    if (profit > 0) {
      if (sub) {
        const d = Math.min(r.cash, mulDiv(profit, r.payout, 10_000));
        r.cash -= d;
        toPlayer += d;
      } else {
        const d = Math.min(r.cash, Math.floor((profit * 3) / 10));
        r.cash -= d;
        if (r.own > 0) toPlayer += mulDiv(d, r.own, SHARES);
      }
    }

    if (!growTurn) continue;
    // Büyüme, küçülme ve borç yönetimi (6 dönemde bir)
    const policy = sub ? r.policy : null;
    const strat = sub ? (policy === "buyu" ? "agresif" : null) : spec.strategy;
    const u = r.sold / r.cap;
    const losing = r.hist.length >= 12 && r.hist.slice(-12).reduce((s, x) => s + x, 0) < 0;
    const lo = Math.ceil(baseRev(r.id) * RIVAL_CAP_MIN);
    const hi = Math.floor(baseRev(r.id) * RIVAL_CAP_MAX);
    const shrink = (factor: number) => {
      const next = Math.max(1, Math.min(r.cap - 1, Math.round(r.cap * factor)));
      if (revCap(next, b) < lo) return;
      r.cash += Math.floor(Math.round((r.cap - next) * ua) / 2);
      r.cap = next;
    };
    if (sub && policy === "kucult") {
      shrink(0.96);
    } else if (losing) {
      shrink(0.96);
    } else if (strat) {
      const calm = m.phase !== "durgunluk" || hash32(seed, spec.seed, p) % 2 === 1;
      if (calm) {
        const f = strat === "agresif" ? 1.05 : strat === "dengeli" ? 1.04 : 1.03;
        const need = strat === "agresif" ? 0.75 : strat === "dengeli" ? 0.85 : 0.9;
        const next = Math.max(r.cap + 1, Math.round(r.cap * f));
        const price = Math.round((next - r.cap) * ua);
        if (u >= need && revCap(next, b) <= hi) {
          if (strat === "agresif") {
            const cap = rivalAsset(r) + r.cash;
            if (sub ? r.cash >= price : r.debt * 10 < cap * 8) {
              const fromCash = Math.min(r.cash, price);
              r.cash -= fromCash;
              r.debt += price - fromCash;
              r.cap = next;
            }
          } else if (r.cash >= price * (strat === "temkinli" ? 2 : 1)) {
            r.cash -= price;
            r.cap = next;
          }
        }
      }
    }
    if (sub && policy === "koru") {
      const pay = Math.min(r.debt, Math.floor(r.cash / 2));
      r.cash -= pay;
      r.debt -= pay;
    }
    // Fazla nakit: borç öde
    const fixedNow = mulDiv(Math.round(r.cap * ua) * 3, 1, 10_000);
    if (fixedNow > 0 && r.cash > 48 * fixedNow && r.debt > 0) {
      const pay = Math.min(r.debt, Math.floor((r.cash - 48 * fixedNow) / 2));
      r.cash -= pay;
      r.debt -= pay;
    }
    // Tepki: oyuncunun holding payı yüksekse
    if (!sub) {
      const share = holdShare(c, b);
      if (spec.strategy === "agresif" && share >= 4_000 && r.q < 95) r.q += 1;
      else if (spec.strategy === "temkinli" && share >= 5_000 && r.pivots < 2) {
        let best: Branch | "" = "";
        let bestScore = -1;
        for (const nb of branchIds) {
          if (nb === b) continue;
          const score = (m.price[nb] * m.demand[nb]) / 1e8;
          if (score > bestScore) {
            bestScore = score;
            best = nb;
          }
        }
        if (best) {
          const cost10 = Math.floor(asset / 10);
          const fromCash = Math.min(r.cash, cost10);
          r.cash -= fromCash;
          r.debt += cost10 - fromCash;
          r.cap = Math.max(1, Math.round((r.cap * FAC[b].price) / FAC[best].price));
          r.branch = best;
          r.pivots += 1;
        }
      }
    }
  }
  return toPlayer;
}

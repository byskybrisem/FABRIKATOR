// Kurumsal kayıt: boş kayıt, kopya, yükseltme, doğrulama, varlık ve kâr toplamları, ortak yardımcılar.
// Muhasebe kuralı (docs/EMPIRE.md bölüm 3): assets = CAPITAL + profit + debt + grants değişmezi `corpAssets`
// ve `corpProfit` toplamlarıyla korunur; yatırım = nakit → defter değeri, gider/gelir = nakit ↔ kâr kalemi.
import type { Game } from "../workshop.ts";
import { branchIds, type Branch } from "../production/data.ts";
import {
  BASE_SLOTS,
  CERTS,
  ENERGY,
  EXPANSIONS,
  FACTORY_SLOTS,
  HIST,
  MARKETS,
  MAX_PARCELS,
  MAX_VEHICLES,
  MEGAS,
  PERIOD_MS,
  PRESTIGE,
  REGIONS,
  RESEARCH,
  RESEARCH_MAX,
  RIVALS,
  SHARES,
  USES,
  VEHICLES,
  energyIds,
  expansionIds,
  rivalIds,
  vehicleIds,
  type ExpansionId,
} from "./data.ts";
import { hash32 } from "./macro.ts";
import { MONEY_MAX, isMoney, isSignedMoney } from "./money.ts";
import { initRivals } from "./rivals.ts";
import type { Corp, CorpLedger, Facility, Parcel, PeriodFlow, Rival } from "./types.ts";

export type G = Game & { corp: Corp };

const LEDGER_KEYS: (keyof CorpLedger)[] = [
  "rev", "con", "exp", "cogs", "tax", "opex", "logi", "rent", "emaint", "res", "cert", "restr", "pen", "div", "esale", "gain", "loss",
];
export const emptyLedger = (): CorpLedger => ({
  rev: 0, con: 0, exp: 0, cogs: 0, tax: 0, opex: 0, logi: 0, rent: 0, emaint: 0, res: 0, cert: 0, restr: 0, pen: 0, div: 0, esale: 0, gain: 0, loss: 0,
});

export function emptyCorp(): Corp {
  return {
    v: 1,
    on: false,
    pd: 0,
    tier: 1,
    seq: 0,
    rep: 0,
    made: 0,
    fac: {},
    parcels: [],
    fleet: { kamyonet: 0, kamyon: 0, tir: 0 },
    fbook: 0,
    energy: { depolama: 0, santral: 0, verim: 0 },
    ebook: 0,
    builds: [],
    offers: [],
    offPd: 0,
    contracts: [],
    rivals: initRivals(),
    hq: 0,
    hqbook: 0,
    mega: {},
    res: {},
    certs: [],
    markets: [],
    prestige: [],
    pbook: 0,
    restrPd: 0,
    pl: emptyLedger(),
    flow: [],
    mkt: {},
  };
}

/** Derin kopya (her komutta çağrılır, bu yüzden yapıya özel ve hızlı). */
export function cloneCorp(c: Corp): Corp {
  const fac: Corp["fac"] = {};
  for (const b of branchIds) {
    const f = c.fac[b];
    if (f) fac[b] = { ...f, lv: { ...f.lv }, hist: f.hist.slice(), last: { ...f.last } };
  }
  const mega: Corp["mega"] = {};
  for (const k of Object.keys(c.mega) as (keyof Corp["mega"])[]) mega[k] = { ...c.mega[k]! };
  const mkt: Corp["mkt"] = {};
  for (const k of Object.keys(c.mkt) as Branch[]) mkt[k] = { ...c.mkt[k]! };
  return {
    ...c,
    fac,
    parcels: c.parcels.map((p) => ({ ...p })),
    fleet: { ...c.fleet },
    energy: { ...c.energy },
    builds: c.builds.map((x) => ({ ...x })),
    offers: c.offers.map((x) => ({ ...x })),
    contracts: c.contracts.map((x) => ({ ...x })),
    rivals: c.rivals.map((r) => ({ ...r, hist: r.hist.slice() })),
    mega,
    res: { ...c.res },
    certs: c.certs.slice(),
    markets: c.markets.slice(),
    prestige: c.prestige.slice(),
    pl: { ...c.pl },
    flow: c.flow.map((x) => ({ ...x })),
    mkt,
  };
}

/** Eksik alanları doldurur (gelecekteki şema eklemeleri için); geçerli kaydı değiştirmez. */
export function upgradeCorp(raw: unknown): Corp {
  const base = emptyCorp();
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Partial<Corp>;
  const c: Corp = { ...base, ...r, v: 1 };
  c.fleet = { ...base.fleet, ...(r.fleet ?? {}) };
  c.energy = { ...base.energy, ...(r.energy ?? {}) };
  c.pl = { ...base.pl, ...(r.pl ?? {}) };
  c.fac = r.fac && typeof r.fac === "object" ? { ...r.fac } : {};
  for (const b of branchIds) {
    const f = c.fac[b];
    if (!f) continue;
    const lv = {} as Record<ExpansionId, number>;
    for (const e of expansionIds) lv[e] = f.lv?.[e] ?? 0;
    const d: Facility = {
      lv, acq: 0, staff: 100, closed: false, mode: "standart", stock: 0, cost: 0, book: 0, hist: [],
      last: { made: 0, sold: 0, con: 0, exp: 0, rev: 0, cost: 0 },
    };
    c.fac[b] = { ...d, ...f, last: { ...d.last, ...(f.last ?? {}) } };
    c.fac[b]!.lv = lv;
  }
  const have = new Map<string, Rival>();
  if (Array.isArray(r.rivals)) for (const x of r.rivals) have.set(x.id, x);
  c.rivals = base.rivals.map((d) => (have.has(d.id) ? ({ ...d, ...have.get(d.id)! } as Rival) : d));
  for (const k of ["parcels", "builds", "offers", "contracts", "certs", "markets", "prestige", "flow"] as const) {
    if (!Array.isArray(c[k])) (c as Record<string, unknown>)[k] = [];
  }
  for (const k of ["mega", "res", "mkt"] as const) {
    if (!c[k] || typeof c[k] !== "object") (c as Record<string, unknown>)[k] = {};
  }
  return c;
}

export const corpOf = (g: Game): Corp => (g as Game & { corp?: Corp }).corp ?? emptyCorp();
/** Dönem numarası: doğumdan itibaren geçen saat + 1. */
export const period = (g: Game, t: number) => 1 + Math.floor((t - g.born) / PERIOD_MS);
export const corpSeed = (g: Game) => hash32(g.born);

// ── Ortak yardımcılar (komutlar ve dönem işleme) ────────────────────────────────

/** Kasadan, yetmezse bankadan öder; yetmiyorsa hiçbir şey ödemez ve false döner. */
export function pay(g: Game, amount: number): boolean {
  if (!Number.isSafeInteger(amount) || amount < 0) return false;
  if (g.cash + g.bank < amount) return false;
  const fromCash = Math.min(g.cash, amount);
  g.cash -= fromCash;
  g.bank -= amount - fromCash;
  return true;
}
/** Koşul sağlanmıyorsa Türkçe hata fırlatır. */
export function need(ok: boolean, msg: string): asserts ok {
  if (!ok) throw new Error(msg);
}
/** Yeni kimlik: seq artar. */
export function nextId(c: Corp, prefix: string): string {
  c.seq += 1;
  return prefix + c.seq;
}
/**
 * Dönem nakit akışı kaydı: `op` işaretli faaliyet nakdi, `capex` harcanan yatırım, `disp` varlık satışından
 * gelen nakit (ikisi de pozitif büyüklük). Son HIST dönem tutulur.
 */
export function addFlow(c: Corp, pd: number, d: { capex?: number; disp?: number; op?: number }) {
  let f: PeriodFlow | undefined = c.flow[c.flow.length - 1];
  if (!f || f.pd !== pd) {
    f = { pd, op: 0, capex: 0, disp: 0 };
    c.flow.push(f);
    while (c.flow.length > HIST) c.flow.shift();
  }
  f.op += d.op ?? 0;
  f.capex += d.capex ?? 0;
  f.disp += d.disp ?? 0;
}

// ── Alan ───────────────────────────────────────────────────────────────────────

/** Kolun kullanılan alanı: tamamlanmış seviyeler + süren genişletme yapımları. */
export function slotsUsed(c: Corp, b: Branch): number {
  let s = 0;
  const f = c.fac[b];
  if (f) for (const e of expansionIds) s += f.lv[e] * EXPANSIONS[e].slots;
  for (const bd of c.builds) {
    if (bd.kind !== "exp") continue;
    const i = bd.key.indexOf(":");
    if (bd.key.slice(0, i) === b) s += EXPANSIONS[bd.key.slice(i + 1) as ExpansionId]?.slots ?? 0;
  }
  return s;
}
/** Kolun toplam alanı: temel + bağlı tamamlanmış fabrika binası seviyeleri. */
export function slotsCap(c: Corp, b: Branch): number {
  let l = 0;
  for (const p of c.parcels) if (p.use === "fabrika" && p.branch === b) l += p.lv;
  return BASE_SLOTS + FACTORY_SLOTS * l;
}

// ── Toplamlar ──────────────────────────────────────────────────────────────────

export function corpAssets(c: Corp): number {
  let s = c.fbook + c.ebook + c.hqbook + c.pbook;
  for (const b of branchIds) {
    const f = c.fac[b];
    if (f) s += f.book + f.cost;
  }
  for (const p of c.parcels) s += p.paid + p.bbook;
  for (const k of Object.keys(c.mega) as (keyof Corp["mega"])[]) s += c.mega[k]!.book;
  for (const r of c.rivals) s += r.paid + r.inj;
  return s;
}
export function corpProfit(c: Corp): number {
  const l = c.pl;
  return (
    l.rev + l.con + l.exp + l.div + l.esale + l.gain -
    (l.cogs + l.tax + l.opex + l.logi + l.rent + l.emaint + l.res + l.cert + l.restr + l.pen + l.loss)
  );
}

// ── Doğrulama ──────────────────────────────────────────────────────────────────

const BAD = "Kurumsal kayıt tutarsız.";
const int = (v: unknown, lo = 0, hi = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(v) && (v as number) >= lo && (v as number) <= hi;
const has = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);

export function validateCorp(g: Game): void {
  const bad = (): never => {
    throw new Error(BAD);
  };
  const ok = (cond: boolean) => {
    if (!cond) bad();
  };
  const c = (g as Game & { corp?: Corp }).corp;
  ok(!!c && typeof c === "object" && c.v === 1 && typeof c.on === "boolean");
  const k = c as Corp;
  ok(int(k.pd) && int(k.tier, 1, 7) && int(k.seq) && int(k.rep, 0, 1000) && int(k.made) && int(k.offPd) && int(k.restrPd));
  ok(isMoney(k.fbook) && isMoney(k.ebook) && isMoney(k.hqbook) && isMoney(k.pbook));
  ok(int(k.hq, 0, 3));

  // Tesisler
  for (const key of Object.keys(k.fac)) ok((branchIds as string[]).includes(key));
  for (const b of branchIds) {
    const f = k.fac[b];
    if (!f) continue;
    for (const e of expansionIds) ok(int(f.lv[e], 0, EXPANSIONS[e].max));
    ok(int(f.acq) && (f.staff === 60 || f.staff === 80 || f.staff === 100) && typeof f.closed === "boolean");
    ok(f.mode === "standart" || f.mode === "ekonomik" || f.mode === "premium");
    ok(int(f.stock) && isMoney(f.cost) && isMoney(f.book) && (f.stock === 0) === (f.cost === 0));
    ok(Array.isArray(f.hist) && f.hist.length <= HIST && f.hist.every(isSignedMoney));
    ok(!!f.last && (["made", "sold", "con", "exp", "rev", "cost"] as const).every((x) => isMoney(f.last[x])));
    ok(f.last.made <= 1e12);
    ok(slotsUsed(k, b) <= slotsCap(k, b));
  }

  // Parseller
  ok(Array.isArray(k.parcels) && k.parcels.length <= MAX_PARCELS);
  const pids = new Set<string>();
  const regionCount: Record<string, number> = {};
  for (const p of k.parcels as Parcel[]) {
    ok(typeof p.id === "string" && !pids.has(p.id));
    pids.add(p.id);
    ok(has(REGIONS, p.region) && (p.own === "buy" || p.own === "lease"));
    ok(isMoney(p.paid) && (p.own === "buy" || p.paid === 0) && int(p.since) && isMoney(p.bbook) && int(p.missed, 0, 2));
    ok(p.use === "" || has(USES, p.use));
    ok(int(p.lv, 0, 3) && (p.branch === "" || (branchIds as string[]).includes(p.branch)));
    if (p.use === "fabrika") ok(p.branch !== "");
    if (p.use === "") ok(p.lv === 0 && p.bbook === 0);
    if (p.own === "lease" && p.use !== "") ok(USES[p.use].leaseOk);
    regionCount[p.region] = (regionCount[p.region] ?? 0) + 1;
  }
  for (const r of Object.keys(regionCount)) ok(regionCount[r] <= REGIONS[r as keyof typeof REGIONS].max + 6);

  // Filo, enerji
  let veh = 0;
  for (const v of vehicleIds) {
    ok(int(k.fleet[v], 0, MAX_VEHICLES) && has(VEHICLES, v));
    veh += k.fleet[v];
  }
  ok(veh <= MAX_VEHICLES);
  for (const e of energyIds) ok(int(k.energy[e], 0, ENERGY[e].max));

  // Yapımlar
  const bids = new Set<string>();
  for (const bd of k.builds) {
    ok(typeof bd.id === "string" && !bids.has(bd.id));
    bids.add(bd.id);
    ok(int(bd.done) && isMoney(bd.cost));
    if (k.on) ok(bd.done > k.pd);
    switch (bd.kind) {
      case "exp": {
        const i = bd.key.indexOf(":");
        ok(i > 0 && (branchIds as string[]).includes(bd.key.slice(0, i)) && has(EXPANSIONS, bd.key.slice(i + 1)));
        break;
      }
      case "parcel": ok(pids.has(bd.key)); break;
      case "energy": ok(has(ENERGY, bd.key)); break;
      case "research": ok(has(RESEARCH, bd.key)); break;
      case "mega": ok(has(MEGAS, bd.key)); break;
      case "prestige": ok(has(PRESTIGE, bd.key)); break;
      default: bad();
    }
  }

  // Teklifler ve sözleşmeler
  const oids = new Set<string>();
  for (const o of k.offers) {
    ok(typeof o.id === "string" && !oids.has(o.id));
    oids.add(o.id);
    ok((branchIds as string[]).includes(o.branch) && int(o.qty, 1) && int(o.periods, 1) && int(o.price, 1) && int(o.penalty) && int(o.minRep, 0, 1000));
    ok(int(o.expires) && int(o.ceiling) && int(o.client, 0, 1000) && typeof o.countered === "boolean");
    ok(o.cert === "" || has(CERTS, o.cert));
    ok(o.market === "" || has(MARKETS, o.market));
  }
  const cids = new Set<string>();
  for (const x of k.contracts) {
    ok(typeof x.id === "string" && !cids.has(x.id));
    cids.add(x.id);
    ok((branchIds as string[]).includes(x.branch) && int(x.qty, 1) && int(x.periods, 1) && int(x.price, 1) && int(x.penalty));
    ok(int(x.start) && int(x.left) && int(x.delivered) && int(x.short) && (x.market === "" || has(MARKETS, x.market)));
  }

  // Rakipler
  ok(Array.isArray(k.rivals) && k.rivals.length === rivalIds.length);
  const seen = new Set<string>();
  for (const r of k.rivals) {
    ok(has(RIVALS, r.id) && !seen.has(r.id));
    seen.add(r.id);
    ok((branchIds as string[]).includes(r.branch) && int(r.cap) && int(r.q, 40, 100) && isMoney(r.cash) && isMoney(r.debt));
    ok(Array.isArray(r.hist) && r.hist.length <= HIST && r.hist.every(isSignedMoney));
    ok(int(r.sold) && int(r.own, 0, SHARES) && isMoney(r.paid) && isMoney(r.inj));
    ok(r.status === "bagimsiz" || r.status === "bagli" || r.status === "birlesti");
    if (r.status === "bagli") ok(r.own === SHARES);
    if (r.status === "birlesti") ok(r.cap === 0);
    ok(r.policy === "buyu" || r.policy === "koru" || r.policy === "kucult");
    ok(int(r.payout, 0, 10_000) && int(r.restr, 0, 3) && int(r.pivots, 0, 2) && int(r.ask) && int(r.askUntil) && int(r.tries, 0, 3) && int(r.triesPd));
  }

  // Holding, mega, Ar-Ge, sertifika, pazar, prestij
  for (const id of Object.keys(k.mega)) {
    const m = k.mega[id as keyof Corp["mega"]]!;
    ok(has(MEGAS, id) && int(m.ph, 0, 5) && isMoney(m.book) && (m.branch === "" || (branchIds as string[]).includes(m.branch)));
  }
  for (const id of Object.keys(k.res)) ok(has(RESEARCH, id) && int(k.res[id as keyof Corp["res"]], 0, RESEARCH_MAX));
  const uniq = (xs: string[], table: object) => {
    ok(Array.isArray(xs) && new Set(xs).size === xs.length && xs.every((x) => has(table, x)));
  };
  uniq(k.certs, CERTS);
  uniq(k.markets, MARKETS);
  uniq(k.prestige, PRESTIGE);

  // Defter kalemleri, akış ve pazar
  for (const key of LEDGER_KEYS) ok(isMoney(k.pl[key]));
  ok(Array.isArray(k.flow) && k.flow.length <= HIST);
  for (const f of k.flow) ok(int(f.pd) && isSignedMoney(f.op) && isMoney(f.capex) && isMoney(f.disp));
  for (const key of Object.keys(k.mkt)) {
    const m = k.mkt[key as Branch];
    ok((branchIds as string[]).includes(key) && !!m && int(m.d) && int(m.p) && int(m.h));
  }
  ok(isSignedMoney(corpProfit(k)) && int(corpAssets(k), 0, MONEY_MAX * 4));
}


/** Ödenebildiği kadarını öder (kasa + banka); ödenen tutarı döner. */
export function payUpTo(g: Game, amount: number): number {
  const x = Math.max(0, Math.min(amount, g.cash + g.bank));
  if (x > 0) pay(g, x);
  return x;
}
/** Kasaya gelir ekler; kasa tavanını aşan kısmı eklemez, eklenen tutarı döner. */
export function credit(g: Game, amount: number): number {
  const x = Math.max(0, Math.min(amount, MONEY_MAX - g.cash - g.bank));
  g.cash += x;
  return x;
}
/** İtibarı 0..1000 aralığında değiştirir. */
export function addRep(c: Corp, d: number) {
  c.rep = Math.max(0, Math.min(1000, c.rep + d));
}

/**
 * Defter bağlantısı: özkaynak ve kâr workshop.ts'de hesaplanır. Döngüsel içe aktarmayı önlemek için
 * workshop.ts yüklenirken `setLedger` ile bağlar (kurumsal modüller workshop.ts'yi içe aktarmaz).
 */
export const ledger: { equity: (g: Game) => number; profit: (g: Game) => number } = {
  equity: () => 0,
  profit: () => 0,
};
export function setLedger(l: typeof ledger) {
  ledger.equity = l.equity;
  ledger.profit = l.profit;
}

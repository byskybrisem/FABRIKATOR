// Kurumsal dönem işleme: yapım tamamlama, sabit giderler, üretim ve satış, rakipler, sözleşmeler, teklifler.
// Sıra docs/EMPIRE.md bölüm 7'dedir. Her nakit hareketi bir defter/gider/gelir kalemine yazılır (muhasebe
// değişmezi); kasa/banka eksiye düşmez. Mobilde ucuz: dönem başına makro bir kez, nesne kopyası yok.
import { branchIds, type Branch } from "../production/data.ts";
import { branchOwned } from "../production/engine.ts";
import {
  CERTS,
  CORP_CATCHUP,
  CORP_TAX_PERCENT,
  EXPANSIONS,
  FAC,
  HIST,
  MEGAS,
  OFFER_EVERY,
  PRESTIGE,
  REGIONS,
  type ExpansionId,
  type EnergyId,
  type MarketId,
  type ResearchId,
} from "./data.ts";
import { deliverContracts, exportDemand, exportNet, exportPrice, generateOffers, settleContracts } from "./contracts.ts";
import { energyBalance, energyMaint } from "./energy.ts";
import { aggOf, capOf, ensureFacilities, expCost, facOpex, stockCap, unitCosts, unitPrice, type Agg, type UnitCosts } from "./facility.ts";
import { fleetCount, fleetFixed, internalVolume, logisticsCost } from "./logistics.ts";
import { macro, type Macro } from "./macro.ts";
import { clearMarket, type MarketResult } from "./market.ts";
import { mulDiv } from "./money.ts";
import { stepRivals } from "./rivals.ts";
import { addFlow, addRep, corpProfit, corpSeed, credit, pay, payUpTo, period, type G } from "./state.ts";
import { promote } from "./tier.ts";
import type { Corp, Facility } from "./types.ts";

/** Bekleyen dönem var mı? */
export function corpDue(g: G | (G & object), now: number): boolean {
  const c = (g as { corp?: Corp }).corp;
  return !!c && c.on && period(g, now) > c.pd;
}

/** `g.last`'a kadar bekleyen dönemleri işler; kapalı süre için en çok CORP_CATCHUP dönem. */
export function corpTick(g: G): void {
  const c = g.corp;
  if (!c || !c.on) return;
  const target = period(g, g.last);
  if (target <= c.pd) return;
  const floor = target - CORP_CATCHUP;
  if (c.pd < floor) shiftWorld(c, floor - c.pd);
  for (let p = c.pd + 1; p <= target; p++) {
    stepPeriod(g, p);
    c.pd = p;
  }
}

/** Atlanan dönemlerde dünya durur: yapımlar, teklifler ve pazarlıklar atlanan kadar ileri kayar. */
function shiftWorld(c: Corp, k: number) {
  for (const b of c.builds) b.done += k;
  for (const o of c.offers) o.expires += k;
  if (c.offPd > 0) c.offPd += k;
  for (const r of c.rivals) {
    if (r.askUntil > 0) r.askUntil += k;
    if (r.triesPd > 0) r.triesPd += k;
  }
  c.pd += k;
}

// ── Yapım tamamlama ─────────────────────────────────────────────────────────────

function completeBuild(c: Corp, kind: Corp["builds"][number]["kind"], key: string) {
  switch (kind) {
    case "exp": {
      const i = key.indexOf(":");
      const f = c.fac[key.slice(0, i) as Branch];
      const e = key.slice(i + 1) as ExpansionId;
      if (f) {
        f.lv[e] = Math.min(EXPANSIONS[e].max, f.lv[e] + 1);
        if (e === "kalite") addRep(c, 5);
      }
      break;
    }
    case "parcel": {
      const p = c.parcels.find((x) => x.id === key);
      if (p) p.lv = Math.min(3, p.lv + 1);
      break;
    }
    case "energy":
      c.energy[key as EnergyId] += 1;
      break;
    case "research":
      c.res[key as ResearchId] = (c.res[key as ResearchId] ?? 0) + 1;
      break;
    case "mega": {
      const m = c.mega[key as keyof typeof MEGAS];
      if (!m) break;
      m.ph = Math.min(5, m.ph + 1);
      if (m.ph === 5) {
        addRep(c, Math.floor(MEGAS[key as keyof typeof MEGAS].prestige / 2));
        if (key === "genelmerkez") addRep(c, 100);
        else if (key === "sanayisehri") addRep(c, 150);
      }
      break;
    }
    case "prestige":
      if (!c.prestige.includes(key as keyof typeof PRESTIGE)) {
        c.prestige.push(key as keyof typeof PRESTIGE);
        addRep(c, PRESTIGE[key as keyof typeof PRESTIGE].points);
      }
      break;
  }
}

/** Kiralık fabrika binası kaybolunca alanı aşan genişletmeler sökülür (defter değeri zarar yazılır). */
function fixSlots(c: Corp) {
  const order: ExpansionId[] = ["lojistik", "depo", "kalite", "robot", "hat"];
  for (const b of branchIds) {
    const f = c.fac[b];
    if (!f) continue;
    let used = 0;
    for (const e of order) used += f.lv[e] * EXPANSIONS[e].slots;
    let cap = 4;
    for (const p of c.parcels) if (p.use === "fabrika" && p.branch === b) cap += 4 * p.lv;
    for (const bd of c.builds) if (bd.kind === "exp" && bd.key.startsWith(b + ":")) used += EXPANSIONS[bd.key.slice(b.length + 1) as ExpansionId]?.slots ?? 0;
    for (const e of order) {
      while (used > cap && f.lv[e] > 0 && EXPANSIONS[e].slots > 0) {
        f.lv[e] -= 1;
        used -= EXPANSIONS[e].slots;
        const loss = Math.min(f.book, expCost(b, e, f.lv[e]));
        f.book -= loss;
        c.pl.loss += loss;
      }
    }
  }
}

// ── Üretim ve satış ─────────────────────────────────────────────────────────────

type Ex = { mk: MarketId; x: number; ship: number; price: number; freight: number; tariff: number };
type Plan = {
  b: Branch;
  f: Facility;
  cap: number;
  sc: number;
  uc: UnitCosts;
  price: number;
  ex: Ex[];
  mr: MarketResult;
  con: number;
  dom: number;
  exp: number;
  shipped: number;
  made: number;
  keep: number;
  kwh: number;
};

const modOf = (n: number, k: number) => ((n % k) + k) % k;

function stepPeriod(g: G, p: number) {
  const c = g.corp;
  const m = macro(corpSeed(g), p);
  const money0 = g.cash + g.bank;
  const profit0 = corpProfit(c);
  const loss0 = c.pl.loss;
  const gain0 = c.pl.gain;

  // 2. Yapımlar
  if (c.builds.length) {
    const keep: Corp["builds"] = [];
    for (const bd of c.builds) {
      if (bd.done <= p) completeBuild(c, bd.kind, bd.key);
      else keep.push(bd);
    }
    c.builds = keep;
  }
  // 3. Tesisler
  ensureFacilities(g);
  const a: Agg = aggOf(c);

  // 4. Sabit giderler (her biri karşılanabiliyorsa)
  const spend = (amt: number, key: "rent" | "cert" | "emaint" | "opex" | "logi"): boolean => {
    if (amt <= 0) return true;
    if (!pay(g, amt)) return false;
    c.pl[key] += amt;
    return true;
  };
  let rentLost = false;
  for (let i = c.parcels.length - 1; i >= 0; i--) {
    const pc = c.parcels[i];
    if (pc.own !== "lease") continue;
    const rent = REGIONS[pc.region].rent;
    if (spend(rent, "rent")) {
      pc.missed = 0;
    } else {
      pc.missed += 1;
      if (pc.missed >= 3) {
        c.pl.loss += pc.bbook;
        c.builds = c.builds.filter((x) => !(x.kind === "parcel" && x.key === pc.id));
        c.parcels.splice(i, 1);
        rentLost = true;
      }
    }
  }
  if (rentLost) fixSlots(c);
  let upkeep = 0;
  for (const id of c.certs) upkeep += CERTS[id].upkeep;
  if (!spend(upkeep, "cert")) addRep(c, -1);
  const em = energyMaint(g);
  const ownOff = !spend(em, "emaint");
  let facOpexTotal = 0;
  for (const b of branchIds) {
    const f = c.fac[b];
    if (f) facOpexTotal += facOpex(f);
  }
  const opexPaid = spend(facOpexTotal, "opex");
  if (!opexPaid) addRep(c, -1);
  let fleetOff = false;
  if (fleetCount(c) > 0) {
    const ff = fleetFixed(g, a);
    fleetOff = !spend(ff, "logi");
  }
  const hqCost = mulDiv(c.hqbook, 1, 10_000);
  spend(hqCost, "opex");

  // 5. Üretim ve satış
  const caps = {} as Record<Branch, number>;
  const plans: Plan[] = [];
  for (const b of branchIds) caps[b] = c.fac[b] ? capOf(g, b, a) : 0;
  const capFn = (x: Branch) => caps[x];
  for (const b of branchIds) {
    const f = c.fac[b];
    if (!f) continue;
    const ex: Ex[] = [];
    for (const mk of c.markets) {
      const price = exportPrice(g, b, mk, m);
      const n = exportNet(g, b, mk, m, price);
      ex.push({ mk, x: exportDemand(g, b, mk, m), ship: 0, price, freight: n.freight, tariff: n.tariff });
    }
    ex.sort((u, v) => v.price - v.freight - v.tariff - (u.price - u.freight - u.tariff));
    plans.push({
      b, f, cap: caps[b], sc: stockCap(g, b, a), uc: unitCosts(g, b, m, a, capFn), price: unitPrice(g, b, m), ex,
      mr: { d: 0, player: 0, subs: 0 }, con: 0, dom: 0, exp: 0, shipped: 0, made: 0, keep: 0, kwh: 0,
    });
  }
  const ship: number[] = new Array(c.contracts.length).fill(0);
  const planOne = (pl: Plan, limit: number) => {
    const { b, f } = pl;
    const avail = f.stock + Math.min(pl.cap, limit);
    let rem = avail;
    pl.con = deliverContracts(g, b, avail, ship);
    rem -= pl.con;
    pl.mr = clearMarket(g, b, m, rem);
    pl.dom = Math.min(rem, pl.mr.player);
    rem -= pl.dom;
    pl.exp = 0;
    for (const e of pl.ex) {
      e.ship = Math.max(0, Math.min(rem, e.x));
      rem -= e.ship;
      pl.exp += e.ship;
    }
    pl.shipped = pl.con + pl.dom + pl.exp;
    pl.keep = Math.max(Math.min(pl.sc, avail - pl.shipped), f.stock - pl.shipped);
    pl.made = pl.shipped + pl.keep - f.stock;
    pl.kwh = Math.ceil(pl.made * pl.uc.kwh);
  };
  const funds = g.cash + g.bank;
  let limits: number[] = plans.map(() => Number.POSITIVE_INFINITY);
  let factor = 1;
  let eb = energyBalance(g, m, 0, { ownOff });
  let varCost = 0;
  for (let attempt = 0; ; attempt++) {
    let kwh = 0;
    varCost = 0;
    for (let i = 0; i < plans.length; i++) {
      planOne(plans[i], limits[i]);
      kwh += plans[i].kwh;
      varCost += plans[i].made * (plans[i].uc.material + plans[i].uc.labor);
    }
    eb = energyBalance(g, m, kwh, { ownOff });
    const total = varCost + eb.cost;
    if (total <= funds) break;
    factor = attempt === 0 ? (funds / total) * 0.98 : attempt < 9 ? factor * 0.9 : 0;
    limits = plans.map((pl) => Math.floor(pl.made * factor));
  }
  // Ücretleri öde ve stok maliyetine yaz
  const prod = varCost + eb.cost;
  if (prod > 0) pay(g, prod);
  // Boşta kalan kollar için de pazar temizlenir (rakip satışları)
  for (const b of branchIds) {
    if (c.fac[b]) continue;
    const r = clearMarket(g, b, m, 0);
    c.mkt[b] = { d: r.d, p: 0, h: r.subs };
  }
  let kwhTotal = 0;
  for (const pl of plans) kwhTotal += pl.kwh;
  let kwhLeft = kwhTotal;
  let energyLeft = eb.cost;
  let conRev = 0;
  let conTaxBase = 0;
  let conTariff = 0;
  let conFreight = 0;
  let domRev = 0;
  let expRev = 0;
  let expTariff = 0;
  let expFreight = 0;
  let volume = 0;
  let totalMade = 0;
  const own: number[] = []; // tesis başına kendi faaliyet sonucu (hist için)
  const logiVol: number[] = [];
  const cogsOf: number[] = [];
  const grossOf: number[] = [];
  const taxOf: number[] = [];
  const exFreightOf: number[] = [];
  for (let i = 0; i < plans.length; i++) {
    const pl = plans[i];
    const f = pl.f;
    // enerji payı (kWh oranında; son pay kalanı alır)
    let en = 0;
    if (pl.kwh > 0) {
      en = kwhLeft === pl.kwh ? energyLeft : mulDiv(energyLeft, pl.kwh, kwhLeft);
      kwhLeft -= pl.kwh;
      energyLeft -= en;
    }
    const pool = f.cost + pl.made * (pl.uc.material + pl.uc.labor) + en;
    const qtyAll = f.stock + pl.made;
    const cogs = qtyAll <= 0 ? 0 : pl.shipped >= qtyAll ? pool : mulDiv(pool, pl.shipped, qtyAll);
    f.cost = pool - cogs;
    f.stock = qtyAll - pl.shipped;
    if (f.stock === 0) f.cost = 0; // (pool == cogs bu durumda)
    c.pl.cogs += qtyAll > 0 ? cogs : 0;
    // gelirler
    const dRev = pl.dom * pl.price;
    let cRev = 0;
    let cTax = 0;
    let cFr = 0;
    let cBase = 0;
    for (let k = 0; k < c.contracts.length; k++) {
      const x = c.contracts[k];
      if (x.branch !== pl.b || ship[k] <= 0) continue;
      if (x.market) {
        const unit = Math.round((x.price * m.fx) / 10_000);
        const n = exportNet(g, pl.b, x.market, m, unit);
        cRev += ship[k] * unit;
        cFr += ship[k] * n.freight;
        conTariff += ship[k] * n.tariff;
        cTax += ship[k] * n.tariff;
      } else {
        cRev += ship[k] * x.price;
        cBase += ship[k] * x.price;
        conTaxBase += ship[k] * x.price;
      }
    }
    let eRev = 0;
    let eTariff = 0;
    let eFr = 0;
    for (const e of pl.ex) {
      eRev += e.ship * e.price;
      eTariff += e.ship * e.tariff;
      eFr += e.ship * e.freight;
    }
    domRev += dRev;
    conRev += cRev;
    conFreight += cFr;
    expRev += eRev;
    expTariff += eTariff;
    expFreight += eFr;
    const dTax = Math.floor(((dRev + cBase) * CORP_TAX_PERCENT) / 100);
    grossOf.push(dRev + cRev + eRev);
    cogsOf.push(qtyAll > 0 ? cogs : 0);
    taxOf.push(dTax + eTariff + cTax);
    exFreightOf.push(eFr + cFr);
    const v = pl.shipped * FAC[pl.b].vol;
    logiVol.push(v);
    volume += v;
    totalMade += pl.made;
    const mr = pl.mr;
    c.mkt[pl.b] = { d: mr.d, p: pl.dom, h: pl.dom + mr.subs };
    f.last = { made: pl.made, sold: pl.dom, con: pl.con, exp: pl.exp, rev: dRev + cRev + eRev, cost: 0 };
  }
  c.made += totalMade;
  // Gelirleri nakde yaz, vergi/gümrük/navlunu öde
  c.pl.rev += credit(g, domRev);
  c.pl.con += credit(g, conRev);
  c.pl.exp += credit(g, expRev);
  const saleTax = Math.floor(((domRev + conTaxBase) * CORP_TAX_PERCENT) / 100);
  c.pl.tax += payUpTo(g, saleTax + expTariff + conTariff);
  c.pl.logi += payUpTo(g, expFreight + conFreight);
  // Nakliye (iç taşıma dahil)
  volume += internalVolume(g, (b) => plans.find((x) => x.b === b)?.made ?? 0, a);
  const lg = logisticsCost(g, m, volume, fleetOff, a);
  c.pl.logi += payUpTo(g, lg.variable);
  // Enerji fazlası satışı
  c.pl.esale += credit(g, eb.esale);

  // 6. Rakipler ve bağlı şirketler
  const div = stepRivals(g, m, p);
  c.pl.div += credit(g, div);

  // 7. Sözleşmeler
  settleContracts(g, ship, lg.rel);

  // 8. Teklifler
  if (p >= c.offPd + OFFER_EVERY) {
    c.offers = c.offers.filter((o) => o.expires > p);
    for (const o of generateOffers(g, p)) c.offers.push(o);
    c.offPd = p;
  }

  // 9. Geçmiş ve akış, terfi
  const opProfit = corpProfit(c) - profit0 + (c.pl.loss - loss0) - (c.pl.gain - gain0);
  let sumOwn = 0;
  const n = plans.length;
  for (let i = 0; i < n; i++) {
    const pl = plans[i];
    const lshare = volume > 0 ? Math.round((lg.variable * logiVol[i]) / volume) : 0;
    const ownOpex = opexPaid ? facOpex(pl.f) : 0;
    pl.f.last.cost = cogsOf[i] + lshare + exFreightOf[i];
    const o = grossOf[i] - cogsOf[i] - taxOf[i] - lshare - exFreightOf[i] - ownOpex;
    own.push(o);
    sumOwn += o;
  }
  if (n > 0) {
    const resid = opProfit - sumOwn;
    const base = Math.floor(resid / n);
    const extra = modOf(resid, n);
    for (let i = 0; i < n; i++) {
      const f = plans[i].f;
      if (f.hist.length >= HIST) f.hist.shift();
      f.hist.push(own[i] + base + (i < extra ? 1 : 0));
    }
  }
  addFlow(c, p, { op: g.cash + g.bank - money0 });
  promote(g);
}


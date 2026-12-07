// İkinci el makine pazarı: ilanlar, muayene, alım, kupon, ihale ve ikinci el hat aşınma kancaları.
import test from "node:test";
import assert from "node:assert/strict";
import { advance, due, initial, day, validate, assets, debt, equity } from "../src/workshop.ts";
import { marketListings } from "../src/activities/market.ts";
import { cloneNet, makeLine, serviceCost, linePrice, WEAR_STOP } from "../src/production/engine.ts";
import { machines, items } from "../src/production/catalog.ts";
import { USED_SERVICE_DIV, BOOST_WEAR_PCT } from "../src/activities/data.ts";

const T0 = 1_700_000_000_000;
const DAY = 86_400_000;
const rich = (g, extra = 5_000_000_000) => ({ ...g, cash: g.cash + extra, grants: g.grants + extra });
const fresh = (born = T0) => rich(initial(born));
const fresh2 = () => ({ ...fresh(), last: T0 });
const run = (g, cmd, now, act) => advance(g, cmd, now, act ? { act } : {});
const worth = (g) => g.cash + g.investment;
const D = (g, now = g.last) => day(g, now);

test("ilanlar deterministik: aynı gün ve tohum aynı, farklı gün farklı", () => {
  const g = fresh();
  const a = marketListings(g, 3);
  assert.deepEqual(a, marketListings(structuredClone(g), 3));
  assert.notDeepEqual(a.map((l) => l.price), marketListings(g, 4).map((l) => l.price));
  assert.deepEqual(a.map((l) => l.id), ["M3-0", "M3-1", "M3-2", "A3"]);
  for (const l of a) {
    assert.equal(l.risk, undefined);
    assert.equal(l.defect, undefined);
    assert.ok(l.riskRange[0] < l.riskRange[1] && l.price > 0 && l.newPrice > 0 && l.maintenance >= 0);
  }
});

test("ilanlar yalnız kurulabilir makineleri içerir; engel varsa boş", () => {
  const g = fresh();
  // Fabrikasız kollar kilitli: yalnız mobilya makineleri gelir.
  for (let d = 1; d < 30; d++) for (const l of marketListings(g, d)) assert.equal(machines[l.machine].branch, "furniture");
  // Mobilya kolu dolunca (6 hat) mobilya makinesi gelmez.
  let full = { ...g, net: cloneNet(g.net) };
  for (let i = 0; i < 6; i++) makeLine(full.net, "hizar");
  assert.deepEqual(marketListings(full, 1), []);
});

test("prestij ilanı: en az 5 hatla bazı günlerde, seviye 3 ve modüllü", () => {
  let g = fresh();
  g = { ...g, net: cloneNet(g.net) };
  for (let i = 0; i < 5; i++) makeLine(g.net, "hizar");
  const hit = [];
  const g2 = { ...g, net: cloneNet(g.net) };
  g2.net.lines.length = 0;
  for (let i = 0; i < 5; i++) makeLine(g2.net, "hizar");
  for (let d = 1; d < 40; d++) hit.push(...marketListings(g2, d).filter((l) => l.kind === "prestige"));
  assert.ok(hit.length > 0);
  for (const p of hit) {
    assert.equal(p.tier, 3);
    assert.ok(Object.values(p.mods).filter(Boolean).length >= 2);
  }
});

test("muayene riski gösterir, ücreti bir kez alır; yanlış gün ve tekrar hata", () => {
  const g = fresh();
  const d = D(g);
  const l = marketListings(g, d)[0];
  const g1 = run(g, "actMarketInspect", T0, { id: l.id });
  const fee = Math.max(100, Math.round((l.newPrice * 2) / 100));
  assert.equal(g.cash - g1.cash, fee);
  assert.equal(g1.act.costs, fee);
  const seen = marketListings(g1, d).find((x) => x.id === l.id);
  assert.equal(typeof seen.risk, "number");
  assert.ok(seen.risk >= l.riskRange[0] && seen.risk <= l.riskRange[1]);
  assert.ok(seen.defect === null || typeof seen.defect === "string");
  assert.throws(() => run(g1, "actMarketInspect", T0, { id: l.id }), /zaten muayene/);
  assert.throws(() => run(g, "actMarketInspect", T0, { id: "M99-0" }), /geçerli değil/);
  validate(g1);
});

test("doğrudan alım ikinci el hat kurar; hat kuyruğa alınıp üretir", () => {
  let g = fresh();
  const l = marketListings(g, D(g)).find((x) => x.kind === "direct");
  const before = worth(g);
  g = run(g, "actMarketBuy", T0, { id: l.id });
  const line = g.net.lines[g.net.lines.length - 1];
  assert.equal(worth(g), before);
  assert.equal(g.investment, l.price);
  assert.ok(line.used && line.used.grade === l.grade && line.used.life === l.life);
  assert.equal(line.wear, 1000 - l.condition);
  assert.equal(line.tier, l.tier);
  assert.ok(g.act.market.bought.includes(l.id));
  assert.equal(assets(g) - debt(g), equity(g));
  assert.throws(() => run(g, "actMarketBuy", T0, { id: l.id }), /zaten satın/);
});

test("ikinci el hat mevcut ağ komutlarıyla üretir", () => {
  let g = fresh();
  const hizar = makeLine(g.net, "hizar", { wear: 100, used: { grade: "A", risk: 0, life: 10 } });
  g = advance(g, "supply", T0, { item: "tomruk", supplier: "yerel", qty: 40 });
  g = advance(g, "netTick", T0 + 20_000);
  g = advance(g, "lineQueue", T0 + 20_000, { line: hizar.id, item: "board", qty: 1 });
  const ready = g.net.lines[0].jobs[0].ready;
  g = advance(g, "netTick", ready);
  assert.equal(g.net.lines[0].runs, 1);
  assert.equal(g.net.lines[0].used.life, 9);
  assert.ok(g.net.lines[0].wear > 100);
});

test("yanlış gün, kasa yetersiz ve ihale kimliğiyle alım reddedilir", () => {
  const g = fresh();
  const l = marketListings(g, 1).find((x) => x.kind === "direct");
  assert.throws(() => run(g, "actMarketBuy", T0 + 5 * DAY, { id: l.id }), /geçerli değil|satın alınamaz/);
  const poor2 = { ...g, cash: 10, bank: 0 };
  assert.throws(() => run(poor2, "actMarketBuy", T0, { id: marketListings(poor2, 1)[0].id }), /kasa yetersiz/);
  assert.throws(() => run(g, "actMarketBuy", T0, { id: "A1" }), /satın alınamaz/);
});

test("kupon: A/B sınıfında yarı fiyat, kupon düşer; kuponsuz ve C/D reddedilir", () => {
  let found;
  for (let d = 1; d < 40 && !found; d++) {
    const g = fresh();
    const x = marketListings(g, d).filter((l) => l.kind === "direct");
    found = x.find((l) => l.grade === "A" || l.grade === "B");
    if (found) found = { d, l: found, bad: x.find((l) => l.grade === "C" || l.grade === "D") };
  }
  assert.ok(found);
  const now = T0 + (found.d - 1) * DAY;
  let g = fresh();
  g = { ...g, last: now };
  const base = g;
  assert.throws(() => run(base, "actMarketBuy", now, { id: found.l.id, voucher: 1 }), /Kupon yok/);
  g = { ...g, act: { ...g.act, market: { ...g.act.market, vouchers: 2 } } };
  const g1 = run(g, "actMarketBuy", now, { id: found.l.id, voucher: 1 });
  assert.equal(g1.investment - g.investment, Math.round(found.l.price / 2));
  assert.equal(g1.act.market.vouchers, 1);
  if (found.bad) assert.throws(() => run(g, "actMarketBuy", now, { id: found.bad.id, voucher: 1 }), /yalnız A veya B/);
});

const mk = (rivals, over = {}) => {
  const c = fresh2();
  const r = marketListings(c, D(c)).find((l) => l.kind === "auction");
  c.act.market.auction = {
    id: r.id, day: D(c), machine: r.machine, bid: Math.round(r.newPrice * 0.35), leader: -1, round: 0, done: false,
    rivals: rivals.map(([cap, style = "agresif"], i) => ({ name: "R" + i, cap, style, out: false })), ...over,
  };
  return { c, r };
};

test("ihale: ilk teklifle başlar, 2-3 rakip, başlangıç %35", () => {
  const g = run(fresh2(), "actBid", T0);
  const a = g.act.market.auction;
  const r = marketListings(fresh2(), 1).find((l) => l.kind === "auction");
  assert.equal(a.id, r.id);
  assert.ok(a.rivals.length >= 2 && a.rivals.length <= 3);
  assert.ok(a.bid >= Math.round(r.newPrice * 0.35));
  assert.equal(a.leader === "me" || typeof a.leader === "number", true);
  validate(g);
});

test("ihale: rakipler geçerse oyuncu kazanır, hat kurulur, para yaratılmaz", () => {
  const { c, r } = mk([[0]]);
  const before = worth(c);
  const w = run(c, "actBid", T0);
  const a = w.act.market.auction;
  assert.equal(a.done, true);
  assert.equal(a.won, true);
  assert.equal(w.net.lines.length, 1);
  assert.ok(w.net.lines[0].used);
  assert.ok(w.act.market.bought.includes(r.id));
  assert.equal(worth(w), before);
  assert.throws(() => run(w, "actBid", T0), /sona erdi/);
  assert.throws(() => run(w, "actWait", T0), /Bekleyen ihale/);
  validate(w);
});

test("ihale: yüksek kaplı rakip üstüne çıkar, bekleyince rakip kazanır, hat yok", () => {
  const { c } = mk([[10 ** 12]]);
  const g = run(c, "actBid", T0);
  assert.equal(g.act.market.auction.done, false);
  assert.equal(g.act.market.auction.leader, 0);
  const before = worth(g);
  const w = run(g, "actWait", T0);
  assert.equal(w.act.market.auction.done, true);
  assert.equal(w.act.market.auction.won, false);
  assert.equal(w.net.lines.length, 0);
  assert.equal(worth(w), before);
});

test("ihale: çekilince kaybedilir, tekrar başlatılamaz", () => {
  const { c } = mk([[10 ** 12]]);
  const g = run(c, "actBid", T0);
  const w = run(g, "actWithdraw", T0);
  assert.equal(w.act.market.auction.done, true);
  assert.equal(w.act.market.auction.won, false);
  assert.equal(w.cash, g.cash);
  assert.throws(() => run(w, "actBid", T0), /sona erdi/);
  assert.throws(() => run(w, "actWithdraw", T0), /Bekleyen ihale/);
});

test("ihale: teklif kasadan fazlaysa reddedilir", () => {
  const { c } = mk([[10 ** 12]]);
  assert.throws(() => run({ ...c, cash: 1 }, "actBid", T0), /kasa yetersiz/);
});

test("ihale: kazanma anında kasa yetmezse kayıp ve itibar -2", () => {
  const { c } = mk([[0]], { bid: 10 ** 13, leader: "me", round: 1 });
  const rep = c.rep;
  const w = run(c, "actWait", T0);
  assert.equal(w.act.market.auction.won, false);
  assert.equal(w.rep, Math.max(0, rep - 2));
  assert.equal(w.net.lines.length, 0);
});

test("ihale: önceki günden kalan ihale lider ile çözülür (due -> actTick)", () => {
  const c = fresh2();
  const r = marketListings(c, 1).find((l) => l.kind === "auction");
  c.act.market.auction = {
    id: r.id, day: 1, machine: r.machine, bid: Math.round(r.newPrice * 0.4), leader: "me", round: 1, done: false,
    rivals: [{ name: "X", cap: 10 ** 12, style: "agresif", out: false }],
  };
  assert.notEqual(due(c, T0), "actTick");
  const later = T0 + 2 * DAY;
  const g = advance(c, "actTick", later);
  assert.equal(g.act.market.auction.done, true);
  assert.equal(g.act.market.auction.won, true);
  assert.equal(g.net.lines.length, 1);
  // Rakip liderse kaybedilir.
  const l = structuredClone(c);
  l.act.market.auction.leader = 0;
  const g2 = advance(l, "actTick", later);
  assert.equal(g2.act.market.auction.won, false);
  assert.equal(g2.net.lines.length, 0);
});

test("piyasa eylemleri para yaratmaz (kasa + yatırım artmaz)", () => {
  let g = fresh2();
  const ls = marketListings(g, D(g));
  for (const l of ls) {
    const b = worth(g);
    g = run(g, "actMarketInspect", T0, { id: l.id });
    assert.ok(worth(g) <= b);
    if (l.kind === "direct") {
      const b2 = worth(g);
      g = run(g, "actMarketBuy", T0, { id: l.id });
      assert.ok(worth(g) <= b2);
    }
  }
  validate(g);
});

// ── netTick ikinci el kancaları ──────────────────────────────────────────────────

/** Bitmiş bir `board` partisi olan hat; netTick'i çalıştırıp sonucu döner. */
function tickLine(opts, born = T0, lots = 1, extra) {
  let g = initial(born);
  g = { ...g, net: cloneNet(g.net) };
  const l = makeLine(g.net, "hizar", opts);
  l.jobs.push({ item: "board", lots, start: born, ready: born + 1, wip: 100, paid: 100, q: 70, parts: items.board.recipe.inputs.map((i) => [i.item, i.qty * lots, 0, 0]) });
  g.cash -= 100;
  if (extra) extra(g);
  const out = advance(g, "netTick", born + 1);
  return out.net.lines[0];
}
test("netTick: ikinci el olmayan hat eskisi gibi (used anahtarı yok)", () => {
  const l = tickLine({ wear: 100 });
  assert.equal("used" in l, false);
  assert.equal(l.wear, 120);
  const n = cloneNet(advance(initial(T0), "netTick", T0).net);
  assert.equal(n.lines.length, 0);
});
test("netTick: ömür düşer, ömür 0'da aşınma ×2", () => {
  const a = tickLine({ wear: 0, used: { grade: "B", risk: 0, life: 5 } });
  assert.equal(a.used.life, 4);
  assert.equal(a.wear, 20);
  const z = tickLine({ wear: 0, used: { grade: "B", risk: 0, life: 0 } });
  assert.equal(z.used.life, 0);
  assert.equal(z.wear, 40);
});
test("netTick: yatak kusuru ×1.5, elektrik riski +150", () => {
  assert.equal(tickLine({ used: { grade: "C", risk: 0, life: 9, defect: "bearing" } }).wear, 30);
  assert.equal(tickLine({ used: { grade: "C", risk: 0, life: 9, defect: "hydraulic" } }).wear, 20);
  assert.ok(tickLine({ used: { grade: "C", risk: 9_850, life: 9, defect: "electric" } }).wear >= WEAR_STOP);
});
test("netTick: risk 10000 her partide arıza, risk 0 hiç", () => {
  assert.ok(tickLine({ used: { grade: "D", risk: 10_000, life: 9 } }).wear >= WEAR_STOP);
  for (let b = 0; b < 40; b++) assert.equal(tickLine({ used: { grade: "A", risk: 0, life: 9 } }, T0 + b).wear, 20);
});
test("netTick: bakım takviyesi aşınmayı azaltır; yalnız süresi içinde", () => {
  const boost = (g) => (g.act.boosts.wearUntil = T0 + 1000);
  const l = tickLine({}, T0, 4, boost);
  assert.equal(l.wear, Math.round((20 * BOOST_WEAR_PCT) / 100) * 4);
  const late = (g) => (g.act.boosts.wearUntil = T0);
  assert.equal(tickLine({}, T0, 4, late).wear, 80);
});
test("ikinci el bakım bedeli risk ile artar; hidrolik %50 daha pahalı; eski hat aynı", () => {
  const g = initial(T0);
  const n = cloneNet(g.net);
  const plain = makeLine(n, "hizar", { wear: 500 });
  const used = makeLine(n, "hizar", { wear: 500, used: { grade: "D", risk: 500, life: 50 } });
  const hyd = makeLine(n, "hizar", { wear: 500, used: { grade: "D", risk: 500, life: 50, defect: "hydraulic" } });
  const base = serviceCost(plain);
  assert.equal(serviceCost(used), Math.round(base * (1 + 500 / USED_SERVICE_DIV)));
  assert.equal(serviceCost(hyd), Math.round(base * (1 + 500 / USED_SERVICE_DIV) * 1.5));
  assert.ok(linePrice(n, "hizar") > 0);
});
test("cloneNet used kopyalar, eski hatta anahtar eklemez", () => {
  const n = cloneNet(initial(T0).net);
  makeLine(n, "hizar");
  const b = makeLine(n, "hizar", { used: { grade: "A", risk: 1, life: 2 } });
  const c = cloneNet(n);
  assert.equal("used" in c.lines[0], false);
  assert.deepEqual(c.lines[1].used, b.used);
  assert.notEqual(c.lines[1].used, b.used);
});

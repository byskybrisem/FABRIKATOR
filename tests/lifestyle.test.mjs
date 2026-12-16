// Lüks Yaşam: araba, saat, ev alımı; muhasebe değişmezi, al-sat zararı, kira ve prestij.
import test from "node:test";
import assert from "node:assert/strict";
import { advance, assets, debt, equity, generateOffers, initial, profit, upgradeGame, validate, DAY } from "../src/workshop.ts";
import {
  LUX_CATCHUP,
  LUX_ITEMS,
  LEVEL_POINTS,
  RESALE_BPS,
  dailyRent,
  luxItem,
  offerPerk,
  prestige,
  resaleOf,
  validLux,
} from "../src/lifestyle.ts";
import { LUX_ART_IDS, luxuryArtXml } from "../src/design/luxuryArt.ts";

const T0 = 1_700_000_000_000;
// Bol para: hibe olarak eklenir (muhasebe değişmezi bozulmasın).
const rich = (extra = 2_000_000_000_00) => {
  const g = initial(T0);
  return { ...g, cash: g.cash + extra, grants: g.grants + extra };
};
const balanced = (g) => assert.equal(equity(g), assets(g) - debt(g));

test("katalog: 15 tekil ürün, her kategoride 5 kademe, her ürünün çizimi var", () => {
  assert.equal(LUX_ITEMS.length, 15);
  assert.equal(new Set(LUX_ITEMS.map((i) => i.id)).size, 15);
  for (const kind of ["car", "watch", "house"]) {
    const row = LUX_ITEMS.filter((i) => i.kind === kind);
    assert.deepEqual(row.map((i) => i.tier), [1, 2, 3, 4, 5]);
    for (let k = 1; k < row.length; k++) assert.ok(row[k].price > row[k - 1].price, kind + " fiyatı kademeyle artar");
  }
  for (const i of LUX_ITEMS) {
    assert.ok(LUX_ART_IDS.includes(i.id));
    const xml = luxuryArtXml(i.id, { backdrop: true });
    assert.match(xml, /^<svg [^>]*viewBox="0 0 240 160"/);
    assert.ok(!/NaN|undefined/.test(xml), i.id + " çiziminde bozuk sayı yok");
  }
});

test("satın alma: kasadan ödenir, varlık değişmez, özkaynak = varlık − borç", () => {
  let g = rich();
  const cash = g.cash;
  g = advance(g, "luxBuy", T0, { id: "car2" });
  assert.equal(g.cash, cash - luxItem("car2").price);
  assert.equal(g.lux.own.car2, luxItem("car2").price);
  assert.equal(profit(g), profit(rich()));
  balanced(g);
  validate(g);
  assert.throws(() => advance(g, "luxBuy", T0, { id: "car2" }), /zaten/);
  assert.throws(() => advance(g, "luxBuy", T0, { id: "yat" }), /bulunamadı/);
});

test("para yetmezse alınamaz; kasa yetmezse banka kullanılır", () => {
  let g = initial(T0);
  assert.throws(() => advance(g, "luxBuy", T0, { id: "car5" }), /yetmiyor/);
  g = advance(g, "deposit", T0, g.cash - 10_000_00);
  g = advance(g, "luxBuy", T0, { id: "watch1" });
  assert.equal(g.cash, 0);
  assert.equal(g.bank, 125_000_00);
  balanced(g);
});

test("al-sat her zaman zararlı: para basılamaz, zarar net kârdan düşer", () => {
  for (const i of LUX_ITEMS) {
    let g = rich();
    const start = g.cash;
    g = advance(g, "luxBuy", T0, { id: i.id });
    g = advance(g, "luxSell", T0, { id: i.id });
    const back = Math.floor((i.price * RESALE_BPS[i.kind]) / 10000);
    assert.equal(g.cash, start - i.price + back);
    assert.ok(g.cash < start, i.id + " al-sat kasayı azaltır");
    assert.equal(g.lux.loss, i.price - back);
    assert.equal(profit(g) - profit(rich()), back - i.price);
    assert.equal(g.lux.own[i.id], undefined);
    balanced(g);
  }
  assert.throws(() => advance(rich(), "luxSell", T0, { id: "watch1" }), /sende değil/);
});

test("ev kirası: her oyun günü yazılır, kapalı süre en fazla LUX_CATCHUP gün", () => {
  let g = rich();
  g = advance(g, "luxBuy", T0, { id: "house2" });
  const daily = dailyRent(g.lux);
  assert.equal(daily, Math.floor((luxItem("house2").price * 8) / 10000));
  const before = g.cash;
  g = advance(g, "luxBuy", T0 + DAY, { id: "watch1" });
  assert.equal(g.lux.rent, daily);
  // Aynı gün maaş da kesilir (WAGE × çalışan).
  assert.equal(g.cash, before + daily - luxItem("watch1").price - g.staff * 45000);
  balanced(g);
  const rent = g.lux.rent;
  g = advance(g, "liveSync", T0 + 30 * DAY);
  assert.equal(g.lux.rent - rent, daily * LUX_CATCHUP);
  balanced(g);
});

test("ilk ev alınırken geçmiş günler için kira yazılmaz", () => {
  let g = rich();
  g = advance(g, "luxBuy", T0, { id: "watch1" });
  g = advance(g, "luxBuy", T0 + 5 * DAY, { id: "house1" });
  assert.equal(g.lux.rent, 0);
  g = advance(g, "liveSync", T0 + 6 * DAY);
  assert.equal(g.lux.rent, dailyRent(g.lux));
});

test("prestij: seviyeler, teklif fiyatı bonusu ve satınca düşmesi", () => {
  assert.deepEqual(prestige(undefined), { points: 0, level: 0, prev: 0, next: 1, perk: 0 });
  let g = rich();
  g = advance(g, "luxBuy", T0, { id: "watch1" });
  assert.equal(prestige(g.lux).level, 1);
  for (const id of ["watch2", "car1", "house1"]) g = advance(g, "luxBuy", T0, { id });
  assert.equal(prestige(g.lux).points, 1 + 3 + 1 + 1);
  for (const i of LUX_ITEMS) if (!g.lux.own[i.id]) g = advance(g, "luxBuy", T0, { id: i.id });
  const top = prestige(g.lux);
  assert.equal(top.level, LEVEL_POINTS.length);
  assert.equal(top.next, null);
  assert.ok(Math.abs(offerPerk(g.lux) - 0.1) < 1e-9);
  g = advance(g, "luxSell", T0, { id: "house5" });
  assert.equal(prestige(g.lux).points, top.points - 50);
  balanced(g);
});

test("prestij teklif fiyatlarını yükseltir; koleksiyonsuz kayıtta teklifler aynı", () => {
  const g = rich();
  const base = generateOffers(g, 3);
  assert.deepEqual(generateOffers({ ...g, lux: undefined }, 3), base);
  const lux = { v: 1, own: { car5: luxItem("car5").price, house5: luxItem("house5").price, house4: luxItem("house4").price, car4: luxItem("car4").price }, spent: 0, loss: 0, rent: 0, rentDay: 1, sold: 0 };
  lux.spent = Object.values(lux.own).reduce((a, b) => a + b, 0);
  const boosted = generateOffers({ ...g, lux }, 3);
  assert.equal(boosted.length, base.length);
  for (let i = 0; i < base.length; i++) {
    assert.equal(boosted[i].product, base[i].product);
    assert.ok(boosted[i].price >= base[i].price);
  }
  assert.ok(boosted.some((o, i) => o.price > base[i].price));
});

test("kayıt: doğrulama bozuk koleksiyonu reddeder, yükleme onu düşürür", () => {
  assert.equal(validLux(undefined), true);
  assert.equal(validLux({ v: 1, own: { yat: 5 }, spent: 5, loss: 0, rent: 0, rentDay: 1, sold: 0 }), false);
  assert.equal(validLux({ v: 1, own: { car1: 100 }, spent: 50, loss: 0, rent: 0, rentDay: 1, sold: 0 }), false);
  assert.equal(validLux({ v: 1, own: { car1: -1 }, spent: 50, loss: 0, rent: 0, rentDay: 1, sold: 0 }), false);
  const g = rich();
  assert.throws(() => validate({ ...g, lux: { v: 2 } }));
  const loaded = upgradeGame(JSON.parse(JSON.stringify({ ...g, lux: { v: 1, own: { car1: "x" } } })));
  assert.equal(loaded.lux, undefined);
  validate(loaded);
  let saved = advance(g, "luxBuy", T0, { id: "house3" });
  saved = upgradeGame(JSON.parse(JSON.stringify(saved)));
  assert.equal(saved.lux.own.house3, luxItem("house3").price);
  validate(saved);
});

test("eski kayıt (koleksiyonsuz) ilerlerken lux alanı eklenmez", () => {
  let g = initial(T0);
  g = advance(g, "liveSync", T0 + 2 * DAY);
  assert.equal("lux" in g, false);
  assert.equal(resaleOf("watch1", 1000), 800);
});

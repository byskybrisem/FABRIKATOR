import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { openWorkshop, apply, grantReward, hasLedger, resetWorkshop, read } from "../src/store.ts";
import { advance, assets, debt, equity, initial, upgradeGame, validate, cycle, CAPITAL } from "../src/workshop.ts";
import { iapProducts, iapIds, iapBySku, permanentManagerMs } from "../src/monetization/catalog.ts";
import { AD_MIN_GAP, DAY_MS, FREE_PACK, LOGIN_REWARDS, adRules } from "../src/monetization/rewards.ts";
import { speedBps, taskProgress } from "../src/monetization/grant.ts";

function db(t) {
  const sql = new DatabaseSync(":memory:");
  t.after(() => sql.isOpen && sql.close());
  return {
    execSync: (q) => sql.exec(q),
    getFirstSync: (q, ...a) => sql.prepare(q).get(...a),
    runSync: (q, ...a) => sql.prepare(q).run(...a),
  };
}
const T0 = 10 * DAY_MS + 3 * 3600_000; // yerel gün sınırından uzak (UTC)

test("katalog: ürün kimlikleri benzersiz, tutarlar kuruş, fiyat kodda yok", () => {
  assert.equal(new Set(iapIds.map((i) => iapProducts[i].sku)).size, iapIds.length);
  assert.equal(iapProducts.cash_250k.cash, 25_000_000);
  assert.equal(iapProducts.cash_10000k.cash, 1_000_000_000);
  assert.equal(iapProducts.cash_5000k.cash, 500_000_000);
  assert.equal(iapProducts.cash_5000k.kind, "consumable");
  assert.equal(iapProducts.cash_5000k.targetTRY, 399.99);
  assert.equal(iapProducts.premium_empire.targetTRY, 299.99);
  assert.equal(iapProducts.premium_empire.kind, "nonConsumable");
  assert.equal(iapProducts.premium_empire.cash, 0);
  assert.ok(iapIds.every((i) => iapProducts[i].kind === "consumable" ? iapProducts[i].cash > 0 || iapProducts[i].managerMs > 0 : iapProducts[i].cash === 0));
  assert.equal(iapBySku("com.fabrikator.oyun.cash.750k")?.id, "cash_750k");
  assert.equal(iapBySku("x"), undefined);
  for (const p of Object.values(iapProducts)) assert.ok(!("price" in p));
});

test("satın alma: para eklenir, bakiye değişmezi korunur, kâr değişmez", (t) => {
  const d = db(t);
  const before = openWorkshop(d, T0);
  const r = grantReward(d, "iap", "tx-1", "iap:cash_250k", T0 + 1000);
  assert.equal(r.duplicate, false);
  assert.equal(r.game.cash, before.cash + 25_000_000);
  assert.equal(r.game.grants, 25_000_000);
  assert.equal(assets(r.game) - debt(r.game), equity(r.game));
  assert.equal(equity(r.game), CAPITAL + 25_000_000);
  assert.deepEqual(read(d).grants, 25_000_000);
});

test("aynı işlem kimliği ikinci kez ödül vermez; yeni işlem kimliği verir", (t) => {
  const d = db(t);
  openWorkshop(d, T0);
  const a = grantReward(d, "iap", "tx-1", "iap:cash_750k", T0 + 1000);
  const b = grantReward(d, "iap", "tx-1", "iap:cash_750k", T0 + 2000);
  assert.equal(b.duplicate, true);
  assert.equal(b.game.cash, a.game.cash);
  assert.equal(b.game.rev, a.game.rev);
  assert.ok(hasLedger(d, "tx-1"));
  const c = grantReward(d, "iap", "tx-2", "iap:cash_750k", T0 + 3000);
  assert.equal(c.game.grants, 2 * 75_000_000);
});

test("kalıcı avantaj: para vermez, tekrar işlemde değişmez; 5M ayrı tüketilebilir ürün", (t) => {
  const d = db(t);
  openWorkshop(d, T0);
  const a = grantReward(d, "iap", "tx-e1", "iap:premium_empire", T0 + 1000);
  assert.deepEqual(a.game.owned, ["production", "luxury", "empire"]);
  assert.equal(a.game.grants, 0);
  assert.equal(a.game.cash, CAPITAL);
  // Aynı ürün farklı bir işlem kimliğiyle gelse bile para değişmez.
  const b = grantReward(d, "iap", "tx-e2", "iap:premium_empire", T0 + 2000);
  assert.equal(b.game.grants, 0);
  assert.deepEqual(b.game.owned, ["production", "luxury", "empire"]);
  // 5 milyon TL ayrı tüketilebilir üründür; her işlem kimliği bir kez ödüllendirir.
  const m1 = grantReward(d, "iap", "tx-m1", "iap:cash_5000k", T0 + 3000);
  assert.equal(m1.game.grants, 500_000_000);
  assert.equal(grantReward(d, "iap", "tx-m1", "iap:cash_5000k", T0 + 4000).duplicate, true);
  assert.equal(grantReward(d, "iap", "tx-m2", "iap:cash_5000k", T0 + 5000).game.grants, 1_000_000_000);
  // Tek tek alınan avantajlar birleşir.
  const e = db(t);
  openWorkshop(e, T0);
  grantReward(e, "iap", "a", "iap:luxury_factory", T0 + 1000);
  const c = grantReward(e, "iap", "b", "iap:premium_production", T0 + 2000);
  assert.deepEqual(c.game.owned, ["production", "luxury"]);
  assert.equal(c.game.grants, 0);
});

test("doğrudan apply ile satın alma ödülü yazılamaz; bilinmeyen ürün reddedilir", (t) => {
  const d = db(t);
  const g = openWorkshop(d, T0);
  assert.throws(() => apply(d, "grant", g.rev, T0 + 1, { id: "iap:cash_10000k" }), /doğrulanmış işlem/);
  assert.throws(() => grantReward(d, "iap", "z", "iap:nope", T0 + 2), /Ürün bulunamadı/);
  assert.equal(read(d).grants, 0);
  assert.equal(hasLedger(d, "z"), false);
});

test("sıfırlama: kalıcı avantaj ve günlük sınırlar korunur, satın alınan para kalmaz", (t) => {
  const d = db(t);
  openWorkshop(d, T0);
  grantReward(d, "iap", "p", "iap:premium_production", T0 + 1000);
  const claimed = grantReward(d, "daily", "l1", "login", T0 + 2000, 0);
  const reset = resetWorkshop(d, claimed.game.rev, T0 + 3000);
  assert.deepEqual(reset.owned, ["production"]);
  assert.equal(reset.grants, 0);
  assert.equal(reset.cash, CAPITAL);
  // Sıfırlama günlük ödülü yenilemez.
  assert.throws(() => grantReward(d, "daily", "l2", "login", T0 + 4000, 0), /alındı/);
  assert.equal(hasLedger(d, "p"), true);
});

test("eski kayıt (gelir paketi öncesi) açılır ve doğrulanır", () => {
  const g = initial(T0);
  const raw = JSON.parse(JSON.stringify(g));
  for (const k of ["grants", "owned", "rewards", "pace"]) delete raw[k];
  const up = upgradeGame(raw);
  validate(up);
  assert.equal(up.grants, 0);
  assert.deepEqual(up.owned, []);
});

test("giriş serisi: günde bir kez, ardışık günde artar, atlanınca başa döner", () => {
  let g = initial(T0);
  g = advance(g, "grant", T0, { id: "login", tz: 0 });
  assert.equal(g.cash, CAPITAL + LOGIN_REWARDS[0]);
  assert.throws(() => advance(g, "grant", T0 + 1000, { id: "login", tz: 0 }), /alındı/);
  g = advance(g, "grant", T0 + DAY_MS, { id: "login", tz: 0 });
  assert.equal(g.rewards.streak, 2);
  g = advance(g, "grant", T0 + 3 * DAY_MS, { id: "login", tz: 0 });
  assert.equal(g.rewards.streak, 1);
  assert.equal(g.grants, LOGIN_REWARDS[0] * 2 + LOGIN_REWARDS[1]);
});

test("yerel gün saat dilimine göre; saat geri alınırsa ödül yenilenmez", () => {
  let g = initial(T0);
  g = advance(g, "grant", T0, { id: "free", tz: 0 });
  assert.equal(g.grants, FREE_PACK);
  assert.throws(() => advance(g, "grant", T0 + 1000, { id: "free", tz: 0 }), /alındı/);
  // Cihaz saati bir gün geri alınsa da g.last tek yönlüdür: ödül aynı gün sayılır.
  assert.throws(() => advance(g, "grant", T0 - DAY_MS, { id: "free", tz: 0 }), /alındı/);
  assert.throws(() => advance(g, "grant", T0 + DAY_MS, { id: "free", tz: 9999 }), /saat dilimi/);
  g = advance(g, "grant", T0 + DAY_MS, { id: "free", tz: 0 });
  assert.equal(g.grants, FREE_PACK * 2);
});

test("ödüllü reklam: sınırsız hak, ön koşul, hız sınırı ve hak tüketmeyen ret", () => {
  let g = initial(T0);
  const ad = (kind, at) => (g = advance(g, "grant", at, { id: "ad:" + kind, tz: 0 }));
  ad("coin", T0);
  assert.equal(g.grants, adRules.coin.amount * 20);
  assert.throws(() => ad("coin", T0 + 1000), /Çok hızlı/);
  ad("coin", T0 + AD_MIN_GAP);
  // Sınırsız: üçüncü sermaye reklamı da verilir.
  ad("coin", T0 + 2 * AD_MIN_GAP);
  assert.equal(g.rewards.ads.coin, 3);
  // Önkoşul sağlanmadan hak harcanmaz.
  assert.throws(() => ad("double", T0 + 3 * AD_MIN_GAP), /giriş ödülünü/);
  assert.throws(() => ad("taskBonus", T0 + 3 * AD_MIN_GAP), /görev/);
  assert.throws(() => ad("speedup", T0 + 3 * AD_MIN_GAP), /iş yok/);
  assert.equal(g.rewards.ads.double, undefined);
  g = advance(g, "grant", T0 + 4 * AD_MIN_GAP, { id: "login", tz: 0 });
  const before = g.grants;
  ad("double", T0 + 5 * AD_MIN_GAP);
  assert.equal(g.grants, before + LOGIN_REWARDS[0] * 20);
  assert.throws(() => ad("double", T0 + 9 * AD_MIN_GAP), /ikiye katlandı/);
  validate(g);
  // Yeni gün: haklar yenilenir.
  g = advance(g, "grant", T0 + DAY_MS, { id: "ad:coin", tz: 0 });
  assert.equal(g.rewards.ads.coin, 1);
});

test("günlük toplam reklam sınırı", () => {
  let g = initial(T0);
  let at = T0;
  let n = 0;
  const kinds = ["coin", "coin", "boost", "boost", "efficiency", "efficiency"];
  for (const k of kinds) {
    at += AD_MIN_GAP;
    g = advance(g, "grant", at, { id: "ad:" + k, tz: 0 });
    n++;
  }
  assert.equal(n, 6);
});

test("premium üretim ve reklam bonusu üretim süresini kısaltır", () => {
  const start = (g, at) => {
    g = advance(g, "assign", at);
    g = advance(g, "buy", at);
    return advance(g, "start", at);
  };
  const base = start(initial(T0), T0);
  const span = base.ready - T0;
  assert.equal(span, cycle(1, 1, 1, "chair"));
  let p = initial(T0);
  p = { ...p, owned: ["production"] };
  p = start(p, T0);
  assert.equal(speedBps(p, T0), 12_500);
  assert.equal(p.ready - T0, Math.ceil((span * 10_000) / 12_500));
  assert.equal(p.pace.main, 12_500);
  validate(p);
  let b = initial(T0);
  b = advance(b, "grant", T0, { id: "ad:boost", tz: 0 });
  b = start(b, T0 + 1000);
  assert.equal(b.ready - (T0 + 1000), Math.ceil((span * 10_000) / 13_000));
  // Bonus bitince hız normale döner.
  const late = T0 + 40 * 60_000;
  b = advance(b, "finish", late);
  b = advance(b, "buy", late);
  b = advance(b, "start", late);
  assert.equal(b.pace.main, undefined);
});

test("üretimi hızlandır: kalan süre yarıya iner; iş bitince pace temizlenir", () => {
  let g = initial(T0);
  g = advance(g, "assign", T0);
  g = advance(g, "buy", T0);
  g = advance(g, "start", T0);
  const total = g.ready - T0;
  g = advance(g, "grant", T0, { id: "ad:speedup", tz: 0 });
  assert.equal(g.ready, T0 + Math.ceil(total / 2));
  validate(g);
  g = advance(g, "finish", g.ready);
  assert.equal(g.pace.main, undefined);
});

test("görev ödülü: gün başından beri ilerleme gerekir", () => {
  let g = initial(T0);
  g = advance(g, "grant", T0, { id: "free", tz: 0 }); // günü başlatır, sayaç tabanı alınır
  assert.throws(() => advance(g, "grant", T0 + 1000, { id: "task:sell", tz: 0 }), /tamamlanmadı/);
  assert.equal(taskProgress(g, "sell"), 0);
  g = { ...g, sold: g.sold + 20, income: g.income, cogs: g.cogs };
  assert.equal(taskProgress(g, "sell"), 20);
});

test("sahte kimlikler reddedilir", () => {
  const g = initial(T0);
  for (const id of [undefined, "", "iap:", "cash", "ad:hile", "task:x", "login:2"])
    assert.throws(() => advance(g, "grant", T0, { id }), Error, String(id));
});

test("kalıcı hız kademeleri en yükseği sayılır; yönetici süresi birikir ama 7 günü aşmaz", (t) => {
  const g = { owned: [], rewards: { boostUntil: 0 } };
  assert.equal(speedBps(g, 0), 10_000);
  assert.equal(speedBps({ ...g, owned: ["production"] }, 0), 12_500);
  assert.equal(speedBps({ ...g, owned: ["production", "speed75"] }, 0), 17_500);
  assert.equal(speedBps({ ...g, owned: ["speed50", "speed100"] }, 0), 20_000);
  assert.equal(iapProducts.speed_100.kind, "nonConsumable");
  // Yönetici kalıcıdır (non-consumable); eski tüketilebilir kimlikler artık eşleşmez.
  assert.equal(iapProducts.manager_24h.kind, "nonConsumable");
  assert.equal(iapBySku("com.fabrikator.oyun.manager.permanent.12h")?.id, "manager_12h");
  assert.equal(iapBySku("com.fabrikator.oyun.manager.12h"), undefined);
  assert.equal(permanentManagerMs(["manager12", "manager24"]), DAY_MS);
  const d = db(t);
  const start = openWorkshop(d, T0);
  const r = grantReward(d, "iap", "tx-m0", "iap:manager_24h", T0 + 1000);
  assert.ok(r.game.owned.includes("manager24"));
  assert.equal(r.game.rewards.managerMs ?? 0, 0);
  assert.equal(r.game.cash, start.cash);
  const back = grantReward(d, "restore", "tx-m1", "restore:manager_12h", T0 + 2000);
  assert.ok(back.game.owned.includes("manager12") && back.game.owned.includes("manager24"));
});

import test from "node:test";
import assert from "node:assert/strict";
import { advance, initial, validate } from "../src/workshop.ts";
import { DatabaseSync } from "node:sqlite";
import { apply, awayCatchUp, grantReward, openWorkshop, resume } from "../src/store.ts";
import { AWAY_CAP, AWAY_MIN, AWAY_SLOWDOWN, awayRun } from "../src/game/away.ts";

const H = 3_600_000;
/** Hatta 1 işçi, depoda `lots` partilik malzeme olan yeni oyun. */
function ready(lots = 3) {
  let g = initial(0);
  g = advance(g, "buy", 0, lots);
  g = advance(g, "assign", 0);
  return g;
}

test("kısa ayrılık ve bilinmeyen ürün: kayıt değişmez", () => {
  const g = ready();
  assert.equal(awayRun(g, 1000, "chair", 1000 + AWAY_MIN - 1), null);
  assert.equal(awayRun(g, 1000, "yok", 1000 + H), null);
  assert.equal(awayRun(g, 0, "chair", H), null);
});

test("çalışan yoksa üretim olmaz", () => {
  let g = initial(0);
  g = advance(g, "buy", 0, 2);
  assert.equal(awayRun(g, 10, "chair", 10 + H), null);
});

test("yarı hızda üretir, malzemeyle sınırlıdır ve mallar satılmaz", () => {
  const g = ready(3);
  const r = awayRun(g, 10, "chair", 10 + 4 * H);
  assert.ok(r);
  validate(r.game);
  assert.equal(r.cycles, 3);
  assert.equal(r.game.materials.board.qty, 0);
  assert.equal(r.units, r.game.goods.chair.qty);
  assert.equal(r.game.sold, 0);
  assert.equal(r.game.income, 0);
  // Yarı hız: üç çevrim, normal sürenin iki katı.
  const one = advance(g, "start", 10, { product: "chair", qty: 1 });
  assert.equal(r.game.last, 10 + 3 * (one.ready - one.last) * AWAY_SLOWDOWN);
});

test("en çok 4 saat sayılır; sonsuz kaynak yok", () => {
  let g = initial(0);
  g = advance(g, "buy", 0, 10);
  g = advance(g, "buy", 0, 10);
  g = advance(g, "assign", 0);
  const long = awayRun(g, 10, "chair", 10 + 48 * H);
  const capped = awayRun(g, 10, "chair", 10 + AWAY_CAP);
  assert.ok(long && capped);
  assert.equal(long.units, capped.units);
  assert.ok(long.game.last <= 10 + AWAY_CAP);
  // Malzeme tükenince durur: ikinci dönüş yeni üretim yapmaz.
  const again = awayRun(long.game, long.game.last + 1, "chair", long.game.last + 1 + AWAY_CAP);
  if (again) assert.equal(again.units, 0);
});

test("ayrılırken süren iş önce biter, üretim oradan devam eder", () => {
  let g = ready(3);
  g = advance(g, "start", 0, { product: "chair", qty: 1 });
  const r = awayRun(g, 5, "chair", 5 + 4 * H);
  assert.ok(r);
  validate(r.game);
  assert.equal(r.cycles, 2);
  assert.equal(r.game.goods.chair.qty, r.units + g.job);
});

function db(t) {
  const sql = new DatabaseSync(":memory:");
  t.after(() => sql.isOpen && sql.close());
  return {
    sql,
    execSync: (q) => sql.exec(q),
    getFirstSync: (q, ...args) => sql.prepare(q).get(...args),
    getAllSync: (q, ...args) => sql.prepare(q).all(...args),
    runSync: (q, ...args) => sql.prepare(q).run(...args),
  };
}

test("kayıt: tek satır yazılır, yeniden açılış defterle tutarlı, aynı süre iki kez sayılmaz", (t) => {
  const d = db(t);
  let g = openWorkshop(d, 0);
  g = apply(d, "buy", g.rev, 0, 3);
  apply(d, "assign", g.rev, 0);
  const r = awayCatchUp(d, 10, "chair", 10 + 4 * H);
  assert.ok(r && r.units > 0);
  const log = d.getFirstSync("SELECT kind FROM factory_log ORDER BY revision DESC LIMIT 1");
  assert.equal(log.kind, "away");
  const reopened = openWorkshop(d, 10 + 4 * H);
  assert.equal(reopened.goods.chair.qty, r.units);
  // Malzeme bitti: ikinci çağrı yazmaz.
  assert.equal(awayCatchUp(d, 10 + 4 * H, "chair", 10 + 8 * H), null);
  resume(d, 10 + 8 * H);
});

test("rehber: ilk üretim ve satışla başlar, hızlı başlangıç tedarik/işçi adımlarını atlatır, sekmeler ve mağaza tanıtılır", async () => {
  const { tutorialSettle, tutorialNext, TUTORIAL } = await import("../src/game/tutorial.ts");
  const { TUTORIAL_DONE } = await import("../src/prefsModel.ts");
  const { quickStartPlan, firstSale } = await import("../src/game/quickStart.ts");
  const at = (id) => TUTORIAL.findIndex((s) => s.id === id);
  assert.deepEqual(TUTORIAL.map((s) => s.id), ["produce", "sell", "quests", "buy", "assign", "orders", "cash", "lines", "company", "tasks", "store", "upgrade"]);
  let g = initial(0);
  assert.equal(tutorialSettle(0, g), 0); // ilk üretimi bekler
  for (const st of quickStartPlan(g)) g = advance(g, st.cmd, 0, st.arg);
  assert.equal(TUTORIAL[tutorialSettle(0, g)].id, "sell");
  g = advance(g, "finish", g.ready);
  const sale = firstSale(g, g.last);
  g = advance(g, "sell", g.last, sale);
  const q = tutorialSettle(0, g);
  assert.equal(TUTORIAL[q].id, "quests"); // bilgi adımı oyuncuyu bekler
  const s = tutorialSettle(tutorialNext(q), g);
  assert.equal(TUTORIAL[s].id, "orders"); // tedarik ve işçi kayıttan tamam
  assert.equal(tutorialSettle(s, g), s);
  let n = s;
  for (const id of ["cash", "lines", "company", "tasks", "store", "upgrade"]) assert.equal(TUTORIAL[(n = tutorialNext(n))].id, id);
  assert.equal(tutorialNext(n), TUTORIAL_DONE);
  assert.equal(tutorialSettle(TUTORIAL_DONE, g), TUTORIAL_DONE);
});

test("ilk dakika: hızlı başlangıç taze kayıtta ilk partiyi 15 sn'de bitirir, ilk satış 60 sn'nin altında", async () => {
  const { quickStartPlan, firstSale, justSoldFirst } = await import("../src/game/quickStart.ts");
  const { FIRST_CYCLE_MS, cycle } = await import("../src/workshop.ts");
  let g = initial(0);
  const plan = quickStartPlan(g);
  assert.deepEqual(plan.map((s) => s.cmd), ["buy", "assign", "start"]);
  for (const st of plan) g = advance(g, st.cmd, 1000, st.arg);
  assert.ok(g.job > 0);
  assert.ok(g.ready - 1000 <= FIRST_CYCLE_MS && g.ready - 1000 < cycle(1, 1, 1, "chair"));
  assert.equal(quickStartPlan(g), null); // üretim sürerken yok
  assert.equal(firstSale(g, g.ready), null);
  g = advance(g, "finish", g.ready);
  const sale = firstSale(g, g.last);
  assert.ok(sale && sale.qty > 0 && sale.product === "chair");
  const cash = g.cash;
  g = advance(g, "sell", g.last, sale);
  assert.ok(g.cash > cash && g.sold === sale.qty);
  assert.ok(g.last - 0 < 60000, "ilk satış ilk dakikada");
  assert.equal(firstSale(g, g.last), null);
  assert.equal(justSoldFirst(g), true);
  // İkinci parti normal sürer; kısa parti bayrağı taze olmayan kayıtta etkisizdir.
  for (const st of [{ cmd: "buy", arg: { product: "chair", qty: 1 } }, { cmd: "start", arg: { product: "chair", qty: 1, first: true } }]) g = advance(g, st.cmd, g.last, st.arg);
  assert.equal(g.ready - g.last, cycle(1, 1, 1, "chair"));
  assert.equal(justSoldFirst(g), false);
});

test("ilk dakika: bayraksız başlangıç (elle oynayan, eski kayıt) değişmez", async () => {
  const { cycle } = await import("../src/workshop.ts");
  let g = initial(0);
  for (const cmd of ["buy", "assign"]) g = advance(g, cmd, 0, cmd === "buy" ? 1 : undefined);
  g = advance(g, "start", 0, { product: "chair", qty: 1 });
  assert.equal(g.ready, cycle(1, 1, 1, "chair"));
});

test("rehber sürümü: eski kayıtlı oyuncuya yeni rehber bir kez gösterilir, sonra hatırlanır", async () => {
  const { parsePrefs, TUTORIAL_DONE, TUTORIAL_V } = await import("../src/prefsModel.ts");
  assert.equal(parsePrefs(JSON.stringify({ founded: true, tutorial: TUTORIAL_DONE })).tutorial, 0);
  assert.equal(parsePrefs(JSON.stringify({ founded: true })).tutorial, 0);
  assert.equal(parsePrefs(JSON.stringify({ tutorial: TUTORIAL_DONE, tutorialV: TUTORIAL_V })).tutorial, TUTORIAL_DONE);
  assert.equal(parsePrefs(JSON.stringify({ tutorial: 4, tutorialV: TUTORIAL_V })).tutorial, 4);
});

test("yönetici: yokken tam hızda ham madde alır, üretir, satar; süresi kadar çalışır", () => {
  const g = ready(1);
  const half = awayRun(g, 1000, "chair", 1000 + 12 * H);
  const r = awayRun(g, 1000, "chair", 1000 + 12 * H, 12 * H);
  assert.ok(r && half);
  validate(r.game);
  assert.ok(r.managed > 0 && r.managed <= 12 * H);
  assert.ok(r.units > half.units, "yönetici ham madde alıp daha çok üretir");
  assert.ok(r.soldUnits > 0 && r.cashIn > 0 && r.cashOut > 0);
  assert.equal(r.game.cash - g.cash, r.cashIn - r.cashOut);
  assert.equal(half.managed, 0);
  assert.equal(half.soldUnits, 0);
  // Yönetici süresi bittikten sonra çalışmaz.
  const short = awayRun(g, 1000, "chair", 1000 + 12 * H, H);
  assert.ok(short && short.managed <= H && short.units < r.units);
});

test("kalıcı yönetici: her dönüşte tam hız, süre tükenmez", (t) => {
  const d = db(t);
  let g = openWorkshop(d, 0);
  g = apply(d, "buy", g.rev, 0, 1);
  apply(d, "assign", g.rev, 0);
  const bought = grantReward(d, "iap", "tx-m", "iap:manager_24h", 500);
  assert.ok(bought.game.owned.includes("manager24"));
  const r = awayCatchUp(d, 1000, "chair", 1000 + 6 * H);
  assert.ok(r && r.managed > 0 && r.managed <= 6 * H);
  assert.equal(openWorkshop(d, 1000 + 6 * H).rewards.managerMs ?? 0, 0);
});

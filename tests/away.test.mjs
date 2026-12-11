import test from "node:test";
import assert from "node:assert/strict";
import { advance, initial, validate } from "../src/workshop.ts";
import { DatabaseSync } from "node:sqlite";
import { apply, awayCatchUp, openWorkshop, resume } from "../src/store.ts";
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

test("rehber: yapılan adımlar kayıttan atlanır, bilgi adımları oyuncuyu bekler", async () => {
  const { tutorialSettle, tutorialNext, TUTORIAL } = await import("../src/game/tutorial.ts");
  const { TUTORIAL_DONE } = await import("../src/prefsModel.ts");
  let g = initial(0);
  assert.equal(tutorialSettle(0, g), 0);
  g = advance(g, "buy", 0, 2);
  assert.equal(tutorialSettle(0, g), 1);
  g = advance(g, "assign", 0);
  g = advance(g, "start", 0, { product: "chair", qty: 1 });
  assert.equal(TUTORIAL[tutorialSettle(0, g)].id, "sell");
  g = advance(g, "finish", g.ready);
  g = advance(g, "sell", g.last, 1);
  const s = tutorialSettle(0, g);
  assert.equal(TUTORIAL[s].id, "cash");
  assert.equal(tutorialSettle(s, g), s);
  assert.equal(TUTORIAL[tutorialNext(s)].id, "upgrade");
  assert.equal(tutorialNext(tutorialNext(s)), TUTORIAL_DONE);
  assert.equal(tutorialSettle(TUTORIAL_DONE, g), TUTORIAL_DONE);
});

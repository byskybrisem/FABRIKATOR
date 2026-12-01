import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { openWorkshop, apply, resume } from "../src/store.ts";
import { advance, initial } from "../src/workshop.ts";
import {
  GameEventBus,
  deriveEvents,
  EVENT_TYPES,
  REP_PER_LEVEL,
} from "../src/game/events.ts";
import { snapshot, progress, WEAR_LIMIT } from "../src/game/factoryState.ts";

function db(t) {
  const sql = new DatabaseSync(":memory:");
  t.after(() => sql.isOpen && sql.close());
  return {
    sql,
    execSync: (q) => sql.exec(q),
    getFirstSync: (q) => sql.prepare(q).get(),
    getAllSync: (q) => sql.prepare(q).all(),
    runSync: (q, ...args) => sql.prepare(q).run(...args),
  };
}
const deepFreeze = (o) => {
  if (o && typeof o === "object" && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o)) deepFreeze(v);
  }
  return o;
};
const types = (events) => events.map((e) => e.type);

test("olay listesi istenen on iki türü içerir", () => {
  assert.deepEqual([...EVENT_TYPES].sort(), [
    "FACTORY_UNLOCKED",
    "LEVEL_UP",
    "MACHINE_BREAKDOWN",
    "MACHINE_REPAIRED",
    "MACHINE_UPGRADED",
    "MATERIAL_PURCHASED",
    "PRODUCTION_COMPLETED",
    "PRODUCTION_PROGRESS",
    "PRODUCTION_STARTED",
    "PRODUCT_DELIVERED",
    "RESEARCH_COMPLETED",
    "RESEARCH_STARTED",
  ]);
});

test("gerçek SQLite oturumu: satın alma, başlatma, bitiş ve satış tek olay üretir", (t) => {
  const d = db(t);
  const bus = new GameEventBus();
  const seen = [];
  bus.on("*", (e) => seen.push(e));
  let g = openWorkshop(d, 0);
  bus.sync(g, 0); // ilk açılış: taban, olay yok
  assert.equal(seen.length, 0);
  g = apply(d, "buy", g.rev, 1);
  bus.sync(g, 1);
  g = apply(d, "assign", g.rev, 2);
  bus.sync(g, 2);
  g = apply(d, "start", g.rev, 3);
  bus.sync(g, 3);
  // Aynı revizyon tekrar gelir (yeniden çizim, ekrana dönüş): yeni olay yok.
  bus.sync(g, 4);
  bus.sync(structuredClone(g), 5);
  assert.deepEqual(types(seen), ["MATERIAL_PURCHASED", "MATERIAL_PURCHASED", "PRODUCTION_STARTED"]);
  // Uygulama kapanıp açılınca kayıttan aynı durum okunur: tekrar teslim olayı yok.
  const reopened = openWorkshop(d, g.ready - 1);
  bus.sync(reopened, g.ready - 1);
  g = resume(d, g.ready);
  bus.sync(g, g.ready);
  bus.sync(resume(d, g.ready + 10), g.ready + 10);
  g = apply(d, "sell", g.rev, g.last, 10);
  bus.sync(g, g.last);
  assert.deepEqual(types(seen).slice(3), ["PRODUCTION_COMPLETED", "PRODUCT_DELIVERED"]);
  assert.equal(seen.filter((e) => e.type === "PRODUCTION_COMPLETED").length, 1);
  assert.equal(new Set(seen.map((e) => e.id)).size, seen.length);
});

test("olay türetme oyun durumunu değiştirmez; ekonomi sonucu olaylı ve olaysız aynı", () => {
  const run = (withBus) => {
    let t = 1000,
      g = initial(t);
    const bus = new GameEventBus();
    if (withBus) {
      bus.on("*", () => {
        throw new Error("dinleyici hatası ekonomiyi etkilememeli");
      });
      bus.sync(g, t);
    }
    for (const [cmd, arg] of [["buy", 2], ["assign"], ["start", 1]]) {
      const next = advance(g, cmd, (t += 10), arg);
      if (withBus) {
        deepFreeze(g);
        deepFreeze(next);
        bus.sync(next, t);
        snapshot(next);
      }
      g = next;
    }
    return structuredClone(g);
  };
  assert.deepEqual(run(true), run(false));
});

test("revizyon geri giderse (kurtarma kopyası) olay yok; ilerleme adımları bir kez", () => {
  let g = initial(0);
  g = advance(g, "buy", 1, 1);
  g = advance(g, "assign", 2);
  const bus = new GameEventBus();
  bus.sync(g, 2);
  const started = advance(g, "start", 3, 1);
  assert.deepEqual(types(bus.sync(started, 3)), ["PRODUCTION_STARTED"]);
  assert.deepEqual(bus.sync(g, 4), []); // eski revizyon
  assert.deepEqual(types(bus.sync(started, 5)), []); // aynı kimlik tekrar yayımlanmaz
  const p1 = bus.progress(started, 0.25, 6);
  const p2 = bus.progress(started, 0.27, 7);
  const p3 = bus.progress(started, 0.11, 8);
  const p4 = bus.progress(started, 0.5, 9);
  assert.deepEqual([p1.length, p2.length, p3.length, p4.length], [1, 0, 0, 1]);
  assert.equal(p4[0].data.ratio, 0.5);
});

test("sanayi hatları: arıza, bakım, teknoloji ve yeni hat olayları", () => {
  const base = initial(0);
  const plant = (wear, technology = 1, queue = 0) => ({ wear, technology, queue });
  const at = (rev, plants, extra = {}) => ({ ...structuredClone(base), rev, plants, ...extra });
  const a = at(1, { textile: plant(WEAR_LIMIT - 1) });
  const b = at(2, { textile: plant(WEAR_LIMIT) });
  const c = at(3, { textile: plant(0, 2), food: plant(0) });
  assert.deepEqual(types(deriveEvents(a, b, 0)), ["MACHINE_BREAKDOWN"]);
  assert.deepEqual([snapshot(b).faults, snapshot(b).plants[0].broken], [1, true]);
  assert.deepEqual(types(deriveEvents(b, c, 0)).sort(), [
    "FACTORY_UNLOCKED",
    "MACHINE_REPAIRED",
    "MACHINE_UPGRADED",
    "RESEARCH_COMPLETED",
  ]);
  const r1 = at(4, {}, { research: { active: "kalite" } });
  const r2 = at(5, {}, { research: {} });
  assert.deepEqual(types(deriveEvents(a, r1, 0)), ["RESEARCH_STARTED"]);
  assert.deepEqual(types(deriveEvents(r1, r2, 0)), ["RESEARCH_COMPLETED"]);
  // Bozuk sanayi kaydı sahneyi düşürmez.
  assert.deepEqual(snapshot({ ...structuredClone(base), plants: [1, 2] }).plants, []);
});

test("makine geliştirme ve itibar seviyesi olayları", () => {
  const g = initial(0);
  const up = { ...structuredClone(g), rev: g.rev + 1, level: 2, rep: g.rep + REP_PER_LEVEL };
  assert.ok(types(deriveEvents(g, up, 0)).includes("MACHINE_UPGRADED"));
  assert.ok(types(deriveEvents(g, up, 0)).includes("LEVEL_UP"));
});

test("snapshot: boş hat, ekipsiz, malzemesiz ve üretim ilerlemesi", () => {
  let g = initial(0);
  assert.deepEqual([snapshot(g).status, snapshot(g).reason], ["blocked", "crew"]);
  g = advance(g, "assign", 1);
  assert.deepEqual([snapshot(g).status, snapshot(g).reason], ["blocked", "material"]);
  g = advance(g, "buy", 2, 1);
  assert.equal(snapshot(g).status, "idle");
  g = advance(g, "start", 3, 1);
  const s = snapshot(g);
  assert.equal(s.status, "running");
  assert.equal(s.readyAt, g.ready);
  assert.equal(progress(s, s.startedAt), 0);
  assert.equal(progress(s, (s.startedAt + s.readyAt) / 2), 0.5);
  assert.equal(progress(s, s.readyAt + 999), 1);
});

test("olay belleği sınırlı kalır", () => {
  const bus = new GameEventBus(8);
  for (let i = 0; i < 50; i++)
    bus.publish([{ id: "x" + i, type: "LEVEL_UP", rev: i, at: 0, data: {} }]);
  assert.equal(bus.seen.size, 8);
});

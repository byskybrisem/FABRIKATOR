// Fabrika denetimi: bulgular, günlük sınır, puan/eylem/bütçe, onarım etkileri, kapanış sonuçları ve takviyeler.
import test from "node:test";
import assert from "node:assert/strict";
import { advance, initial, DAY, day } from "../src/workshop.ts";
import { auditAreas, auditFindings, auditCommand } from "../src/activities/audit.ts";
import { makeLine, planJob, cloneNet } from "../src/production/engine.ts";
import { items } from "../src/production/catalog.ts";

const T0 = 1_700_000_000_000;
const mk = (wear = 0, born = T0, lines = 1) => {
  const g = initial(born);
  g.cash += 1e10;
  g.grants += 1e10;
  g.last = born;
  for (let i = 0; i < lines; i++) makeLine(g.net, "hizar", { wear: i === 0 ? wear : 0 });
  return g;
};
const cmd = (g, c, now, act) => {
  const m = auditCommand(g, c, now, { act });
  if (m) throw new Error(m);
};
const start = (g, now = g.born + 10) => cmd(g, "actAuditStart", now);

test("taze kayıtta hat bulgusu yok; alanlar yalnız sahip olunanlar", () => {
  const e = initial(T0);
  assert.deepEqual(auditAreas(e), []);
  assert.deepEqual(auditFindings(e, 1), []);
  assert.throws(() => cmd(e, "actAuditStart", T0), /Denetlenecek/);
  const g = mk(0);
  assert.deepEqual(auditAreas(g), ["line:L1", "energy"]);
  for (const f of auditFindings(g, 1)) assert.ok(!["wear", "neglect", "efficiency", "stock", "storage"].includes(f.kind));
});

test("bulgular gerçek aşınma ve stoğu izler; deterministik, en fazla 8", () => {
  const w = mk(600), n = mk(800), p = mk(0);
  assert.deepEqual(auditFindings(w, 2), auditFindings(structuredClone(w), 2));
  assert.ok(auditFindings(w, 2).some((f) => f.kind === "wear" && f.sev === 1 && f.area === "line:L1" && f.fixCost > 0));
  assert.ok(auditFindings(n, 2).some((f) => f.kind === "neglect" && f.sev === 3));
  assert.ok(!auditFindings(p, 2).some((f) => f.kind === "wear" || f.kind === "neglect"));
  n.plants.textile = { technology: 1, cycles: 0, wear: 9, queue: 0, ready: 0, wip: 0, qty: 0, cost: 0, soldDay: 0, taken: 0 };
  assert.ok(auditFindings(n, 2).some((f) => f.kind === "plantWear" && f.area === "plant:textile" && f.sev === 3));
  const s = mk(0);
  s.net.stock.mdf = { qty: 10, cost: 1000, reserved: 0, qp: 700 };
  assert.ok(auditAreas(s).includes("depot"));
  assert.ok(auditFindings(s, 1).some((f) => f.kind === "stock" && f.target === "mdf"));
  s.net.stock.tomruk = { qty: 10, cost: 1000, reserved: 0, qp: 700 };
  assert.ok(!auditFindings(s, 1).some((f) => f.target === "tomruk"));
  const e = mk(0, T0, 6);
  for (const l of e.net.lines) l.wear = 900;
  assert.ok(auditFindings(e, 1).length <= 8);
});

test("günde bir kez; ertesi gün yeniden; eski gün otomatik kapanır", () => {
  let g = advance(mk(800), "actAuditStart", T0 + 10, {});
  assert.equal(g.act.audit.run.points, 6);
  assert.equal(g.act.audit.run.actions, 3);
  assert.ok(g.act.audit.run.budget >= 500_000);
  assert.throws(() => advance(g, "actAuditStart", T0 + 20, {}), /Bugün denetim/);
  g = advance(g, "actAuditClose", T0 + 30, {});
  assert.equal(g.act.audit.run, null);
  assert.equal(g.act.audit.history.length, 1);
  assert.throws(() => advance(g, "actAuditStart", T0 + 40, {}), /Bugün denetim/);
  g = advance(g, "actAuditStart", T0 + DAY + 10, {});
  assert.equal(g.act.audit.day, 2);
  g = advance(g, "actTick", T0 + 3 * DAY, {});
  assert.equal(g.act.audit.run, null);
  assert.equal(g.act.audit.history.length, 2);
});

test("puan, eylem ve bütçe sınırları", () => {
  const g = mk(800, T0, 6);
  for (const l of g.net.lines) l.wear = 800;
  start(g);
  const areas = auditAreas(g);
  for (let i = 0; i < 6; i++) cmd(g, "actAuditLook", g.born + 20, { area: areas[i] });
  assert.throws(() => cmd(g, "actAuditLook", g.born + 20, { area: areas[6] }), /puanı/);
  assert.throws(() => cmd(g, "actAuditLook", g.born + 20, { area: areas[0] }), /zaten/);
  const ids = g.act.audit.run.revealed;
  assert.equal(ids.length, 6);
  assert.throws(() => cmd(g, "actAuditDetail", g.born + 20, { id: ids[0] }), /puanı/);
  g.act.audit.run.budget = 1;
  assert.throws(() => cmd(g, "actAuditDecide", g.born + 20, { id: ids[0], d: "fix" }), /bütçe/);
  g.act.audit.run.budget = 1e9;
  for (let i = 0; i < 3; i++) cmd(g, "actAuditDecide", g.born + 20, { id: ids[i], d: "fix" });
  assert.throws(() => cmd(g, "actAuditDecide", g.born + 20, { id: ids[3], d: "fix" }), /eylem/);
  cmd(g, "actAuditDecide", g.born + 20, { id: ids[3], d: "defer" });
  assert.throws(() => cmd(g, "actAuditDecide", g.born + 20, { id: ids[3], d: "ignore" }), /karar verildi/);
  const h = mk(800);
  start(h);
  assert.throws(() => cmd(h, "actAuditDecide", h.born + 20, { id: "neglect:L1", d: "fix" }), /görünmüyor/);
  assert.throws(() => cmd(h, "actAuditDetail", h.born + 20, { id: "neglect:L1" }), /görünmüyor/);
});

test("onarım etkileri", () => {
  const g = mk(800);
  g.net.lines[0].runs = 60;
  g.net.stock.mdf = { qty: 10, cost: 1000, reserved: 0, qp: 700 };
  const t = g.born + 50;
  start(g);
  cmd(g, "actAuditLook", t, { area: "line:L1" });
  cmd(g, "actAuditLook", t, { area: "energy" });
  const f = g.act.audit.run.found;
  const fc = (k) => f.find((x) => x.kind === k);
  const cash = g.cash, maint = g.maintenance;
  cmd(g, "actAuditDecide", t, { id: fc("neglect").id, d: "fix" });
  assert.equal(g.net.lines[0].wear, 400);
  assert.equal(g.maintenance, maint + fc("neglect").fixCost);
  assert.equal(g.cash, cash - fc("neglect").fixCost);
  assert.equal(g.act.costs, 0);
  cmd(g, "actAuditDecide", t, { id: fc("efficiency").id, d: "fix" });
  assert.equal(g.act.boosts.qualityUntil, t + DAY);
  assert.equal(g.act.costs, fc("efficiency").fixCost);
  cmd(g, "actAuditDecide", t, { id: fc("energy").id, d: "fix" });
  assert.equal(g.act.boosts.energyUntil, t + 2 * DAY);
});

test("kapanış sonuçları deterministik ve yalnız onarılmamışlar için", () => {
  let hit = 0;
  for (let s = 0; s < 40; s++) {
    const born = T0 + s * 12_345;
    const run = (fix) => {
      const g = mk(800, born);
      start(g);
      cmd(g, "actAuditLook", g.born + 20, { area: "line:L1" });
      if (fix) cmd(g, "actAuditDecide", g.born + 20, { id: "neglect:L1", d: "fix" });
      cmd(g, "actAuditClose", g.born + 30);
      return g;
    };
    const a = run(false), b = run(false), c = run(true);
    assert.equal(a.net.lines[0].wear, b.net.lines[0].wear);
    assert.ok([800, 950].includes(a.net.lines[0].wear));
    if (a.net.lines[0].wear === 950) hit++;
    assert.equal(c.net.lines[0].wear, 400);
    assert.ok(c.act.audit.history[0].score > a.act.audit.history[0].score);
    assert.equal(a.act.audit.history[0].missed >= 1, true);
  }
  assert.ok(hit > 10 && hit < 40);
});

test("güvenlik cezası kasayı eksiye düşürmez; skor ≥70 bakım takviyesi verir", () => {
  const g = mk(0, T0, 2);
  start(g);
  const run = g.act.audit.run;
  run.found = [{ id: "safety:L1", kind: "safety", area: "line:L1", target: "L1", sev: 3, fixCost: 1_000_000 }];
  g.cash = 5;
  const pen = g.penalties;
  let fined = false;
  for (let s = 0; s < 30 && !fined; s++) {
    const h = structuredClone(g);
    h.born = g.born + s * 31;
    h.act.audit.run.day = day(h, h.born + 10);
    cmd(h, "actAuditClose", h.born + 20);
    assert.ok(h.cash >= 0);
    if (h.penalties > pen) {
      fined = true;
      assert.equal(h.cash, 0);
      assert.equal(h.penalties, pen + 5);
    }
  }
  assert.ok(fined);
  const ok = mk(0);
  start(ok);
  ok.act.audit.run.found = [];
  cmd(ok, "actAuditClose", ok.born + 20);
  assert.equal(ok.act.audit.history[0].score, 100);
  assert.equal(ok.act.boosts.wearUntil, ok.born + 20 + DAY);
});

test("takviyeler çalışır; sıfır takviye davranışı değiştirmez", () => {
  const g = mk(0);
  const l = g.net.lines[0];
  const base = planJob(g, l.id, "ahsap-kaplama", 1, T0).energy;
  assert.equal(planJob(g, l.id, "ahsap-kaplama", 1, T0).energy, base);
  g.act.boosts.energyUntil = T0 + 1000;
  assert.equal(planJob(g, l.id, "ahsap-kaplama", 1, T0).energy, Math.round((base * 90) / 100));
  assert.equal(planJob(g, l.id, "ahsap-kaplama", 1, T0 + 2000).energy, base);
  const tick = (until) => {
    const h = mk(0);
    h.net = cloneNet(h.net);
    h.act.boosts.qualityUntil = until;
    h.net.lines[0].jobs.push({ item: "ahsap-kaplama", lots: 1, start: T0, ready: T0 + 1, wip: 100, paid: 100, q: 70, parts: items["ahsap-kaplama"].recipe.inputs.map((i) => [i.item, i.qty, 0, 0]) });
    h.cash -= 100;
    const o = advance(h, "netTick", T0 + 1);
    return o.net.stock["ahsap-kaplama"].qp / o.net.stock["ahsap-kaplama"].qty;
  };
  assert.equal(tick(T0 + 1000) - tick(0), 3);
});

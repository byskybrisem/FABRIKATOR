// Parti sürerken oynanış (Eren 2026-12-20: sürpriz olaylar + kalite kontrol). Ödüller küçük ve parti başına sınırlı.
import test from "node:test";
import assert from "node:assert/strict";
import { advance, initial, validate, QC_GOAL, EVENT_CASH, JAM_MS, upgradeGame } from "../src/workshop.ts";
import { qualityPrice } from "../src/brand.ts";
import { batchEvent, qcBelt, QC_SPAWN_MS } from "../src/game/batchPlay.ts";
import { firstSale, quickStartPlan } from "../src/game/quickStart.ts";

const run = (g, steps, at) => steps.reduce((x, st) => advance(x, st.cmd, at, st.arg), g);
/** İlk turu bitirip ikinci partiyi başlatan kayıt (parti oyunları ilk turdan sonra açılır). */
function running(at = 100_000) {
  let g = run(initial(0), quickStartPlan(initial(0)), 0);
  g = advance(g, "finish", g.ready);
  g = advance(g, "sell", g.last, firstSale(g, g.last));
  g.sold = 20; // ilk tur geride
  g = advance(g, "buy", at, { product: "chair", qty: 1 });
  return advance(g, "start", at, { product: "chair", qty: 1 });
}

test("kalite kontrol: hedefte parti bir yıldız kazanır, bir kez; parti yokken reddedilir", () => {
  let g = running();
  const s0 = g.jobStars;
  for (let i = 0; i < QC_GOAL - 1; i++) g = advance(g, "qc", g.last + 1000, 1);
  assert.equal(g.jobStars, s0);
  g = advance(g, "qc", g.last + 1000, 1);
  assert.equal(g.jobStars, s0 + 1);
  assert.equal(g.jobQc, QC_GOAL);
  g = advance(g, "qc", g.last + 1000, 1);
  assert.equal(g.jobStars, s0 + 1, "ikinci kez artmaz");
  validate(g);
  const done = advance(g, "finish", g.ready);
  assert.equal(done.jobQc, undefined);
  validate(done);
  assert.throws(() => advance(done, "qc", done.last, 1));
  // Etki küçük: bir yıldız fiyatı %6 artırır.
  assert.equal(qualityPrice(10000, 2) - qualityPrice(10000, 1), 600);
});

test("sürpriz olay: parti başına bir kez; doğru seçim küçük ödül, diğeri cezasız; muhasebe tutar", () => {
  let g = running();
  const cash = g.cash;
  const rush = advance(g, "jobEvent", g.last + 1000, { id: "rush", qty: 0 });
  assert.equal(rush.cash - cash, EVENT_CASH);
  validate(rush);
  assert.throws(() => advance(rush, "jobEvent", rush.last, { id: "rival", qty: 0 }), /zaten/);
  const other = advance(g, "jobEvent", g.last + 1000, { id: "rival", qty: 1 });
  assert.equal(other.cash, cash);
  validate(other);
  const jam = advance(g, "jobEvent", g.last + 1000, { id: "jam", qty: 0 });
  assert.equal(g.ready - jam.ready, JAM_MS);
  validate(jam);
  assert.throws(() => advance(g, "jobEvent", g.last, { id: "nope", qty: 0 }));
  // Eski/bozuk alan yükseltmede düşer.
  const broken = { ...advance(jam, "finish", jam.ready), jobEv: 1, jobQc: 9 };
  const up = upgradeGame(JSON.parse(JSON.stringify(broken)));
  assert.equal(up.jobEv, undefined);
  assert.equal(up.jobQc, undefined);
});

test("bant ve olay: ilk turda kapalı; bantta yaklaşık dörtte biri kusurlu; olay partilerin yaklaşık yarısında", () => {
  let first = run(initial(0), quickStartPlan(initial(0)), 0);
  assert.equal(qcBelt(first, 5000).open, false);
  assert.equal(batchEvent(first, 5000), null);
  let bad = 0, total = 0, events = 0;
  for (let k = 0; k < 40; k++) {
    const g = running(100_000 + k * 7_919);
    const span = g.ready - g.jobAt;
    for (let t = g.jobAt; t < g.ready - 1500; t += QC_SPAWN_MS) {
      const b = qcBelt(g, t);
      if (b.items.length) { const last = b.items[b.items.length - 1]; total++; if (last.bad) bad++; }
    }
    if (batchEvent(g, g.jobAt + Math.round(span * 0.3))) events++;
  }
  assert.ok(bad / total > 0.12 && bad / total < 0.4, "kusurlu oranı " + bad / total);
  assert.ok(events >= 8 && events <= 32, "olaylı parti " + events + "/40");
});

// Etkinlik ekranlarının saf seçicileri: merkez durum satırları, ilan görünümü, fuar önizleme/açıklama, denetim katmanı.
import test from "node:test";
import assert from "node:assert/strict";
import { advance, initial, DAY, day } from "../src/workshop.ts";
import { makeLine } from "../src/production/engine.ts";
import {
  hubRows, marketView, marketGate, compareRows, usedBadge, fairOverview, fairPreview, whyText, entryRows, auditOverlay, areaForPick, listingView,
} from "../src/screens/activities.ts";
import { marketListings } from "../src/activities/market.ts";
import { fairInfo } from "../src/activities/fair.ts";

const T0 = 1_700_000_000_000;
const rich = (born = T0) => {
  const g = initial(born);
  g.cash += 1e12;
  g.grants += 1e12;
  g.sold = 5;
  g.last = born;
  return g;
};
const act = (g, cmd, now, a) => advance(g, cmd, now, { act: a });

test("merkez: üç satır, canlı durum ve rozetler", () => {
  const g = rich();
  const rows = hubRows(g, T0 + 1000);
  assert.deepEqual(rows.map((r) => r.key), ["market", "fair", "audit"]);
  assert.match(rows[0].status, /ilan/);
  assert.match(rows[1].status, /kaldı/);
  assert.equal(rows[2].badge, "", "hat yokken denetim alanı yok");
  assert.match(rows[2].status, /Denetlenecek alan yok/);
  const g2 = rich();
  makeLine(g2.net, "hizar");
  const ar = hubRows(g2, T0 + 1000)[2];
  assert.equal(ar.badge, "!");
  assert.match(ar.status, /hazır/);
});

test("pazar görünümü: ilan kartı, muayene sonrası kesin risk, ihale durumu", () => {
  let g = rich();
  const now = T0 + 1000;
  const v = marketView(g, now);
  assert.equal(v.gate, "");
  assert.equal(v.listings.length, 3);
  const l = v.listings[0];
  assert.ok(l.discountPct > 0 && l.discountPct < 100 && l.condition > 0 && l.condition <= 1);
  assert.equal(l.defectText, "?");
  assert.match(l.riskText, /tahmin/);
  assert.equal(l.inspected, false);
  assert.ok(l.fee >= 100);
  g = act(g, "actMarketInspect", now, { id: l.id });
  const l2 = marketView(g, now).listings[0];
  assert.equal(l2.inspected, true);
  assert.match(l2.riskText, /ekspertizli/);
  assert.notEqual(l2.defectText, "?");
  const a0 = marketView(g, now).auction;
  assert.equal(a0.view.started, false);
  assert.ok(a0.view.nextBid > a0.view.bid);
  g = act(g, "actBid", now, { id: a0.view.id });
  const a1 = marketView(g, now).auction.view;
  assert.ok(a1.started && a1.bid >= a0.view.nextBid);
  for (const r of a1.rivals) assert.ok(r.styleLabel && typeof r.out === "boolean");
  assert.equal(Object.keys(a1.rivals[0]).includes("cap"), false, "rakip tavanı gizli");
});

test("pazar kapısı: açık kol yoksa neden verilir; karşılaştırma ve rozet", () => {
  const g = rich();
  for (let i = 0; i < 6; i++) makeLine(g.net, "hizar");
  const v = marketView(g, T0 + 1000);
  assert.equal(v.listings.length, 0);
  assert.notEqual(v.gate, "");
  assert.equal(v.gate, marketGate(g));
  const g2 = rich();
  const ls = marketListings(g2, day(g2, T0 + 1000)).slice(0, 2).map((x) => listingView(g2, x));
  const c = compareRows(ls);
  assert.equal(c.heads.length, 3);
  for (const r of c.rows) assert.equal(r.cells.length, 3);
  assert.equal(usedBadge({ grade: "B", life: 120 }), "2. el · B · ömür 120");
  assert.equal(usedBadge(undefined), "");
});

test("fuar: önizleme tasarım denetimi ve puanlar; sonuç açıklaması", () => {
  let g = rich();
  const ov = fairOverview(g, T0 + 1000);
  assert.equal(ov.entered, false);
  assert.ok(ov.current.weights.reduce((s, w) => s + w.weight, 0) === 100);
  assert.equal(ov.current.prizes.length, 3);
  const info = fairInfo(g, T0 + 1000).current;
  const ok = fairPreview(g, { cat: "chair", q: 4, d: 4, i: 2, tier: 2 }, info);
  assert.equal(ok.check, "");
  assert.equal(ok.rows.length, 5);
  assert.equal(ok.cost, info.budgets[1]);
  assert.equal(ok.left, ok.cap - 10);
  assert.match(fairPreview(g, { cat: "chair", q: 5, d: 5, i: 5, tier: 1 }, info).check, /Puan sınırı/);
  g = act(g, "actFairEnter", T0 + 1000, { id: info.id, cat: "chair", q: 4, d: 4, i: 2, tier: 2 });
  assert.equal(fairOverview(g, T0 + 2000).entered, true);
  assert.equal(entryRows(g)[0].pending, true);
  g = advance(g, "actTick", T0 + 3 * DAY);
  const e = entryRows(g)[0];
  assert.equal(e.pending, false);
  assert.ok(e.rank >= 1 && e.field === 5);
  assert.equal(e.gaps.length, 5);
  assert.ok(e.why.length > 0);
  assert.equal(whyText(1, e.gaps), "Tasarımınız temanın ağırlıklı ölçütlerinde en iyisiydi.");
  const gaps = [
    { key: "quality", label: "Kalite", mine: 50, best: 60, weight: 20, gap: 200 },
    { key: "cost", label: "Maliyet", mine: 40, best: 80, weight: 50, gap: 2000 },
  ];
  assert.match(whyText(3, gaps), /Maliyet \(siz 40, kazanan 80\)/);
});

test("denetim katmanı: kullanılabilirlik, alan listesi, bulgu görünümü, sahne seçimi eşlemesi", () => {
  let g = rich();
  makeLine(g.net, "hizar", { wear: 700 });
  const now = T0 + 1000;
  let a = auditOverlay(g, now);
  assert.equal(a.available, true);
  assert.equal(a.ongoing, false);
  g = advance(g, "actAuditStart", now);
  a = auditOverlay(g, now);
  assert.equal(a.ongoing, true);
  assert.equal(a.available, false);
  assert.ok(a.areas.some((x) => x.id === "line:L1") && a.points > 0 && a.actions > 0);
  assert.equal(a.findings.length, 0);
  g = act(g, "actAuditLook", now, { area: "line:L1" });
  a = auditOverlay(g, now);
  assert.equal(a.areas.find((x) => x.id === "line:L1").looked, true);
  assert.ok(a.findings.length >= 1);
  const f = a.findings[0];
  assert.equal(f.detailed, false);
  assert.equal(f.decision, "");
  g = act(g, "actAuditDetail", now, { id: f.id });
  assert.equal(auditOverlay(g, now).findings[0].detailed, true);
  g = act(g, "actAuditDecide", now, { id: f.id, d: "fix" });
  assert.equal(auditOverlay(g, now).findings[0].decision, "fix");
  assert.equal(areaForPick(g, { kind: "machine", id: "x" }, []), "line:L1");
  assert.equal(areaForPick(g, { kind: "worker", id: "0" }, []), null);
  assert.equal(areaForPick(g, { kind: "plant", id: "textile" }, []), null);
  g = advance(g, "actAuditClose", now);
  a = auditOverlay(g, now);
  assert.equal(a.ongoing, false);
  assert.equal(a.available, false);
  assert.ok(a.last && a.last.score >= 0);
});

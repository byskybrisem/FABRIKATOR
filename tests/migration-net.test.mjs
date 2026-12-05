// Üretim ağı güncellemesi: v1.1.0 (ağ öncesi) gerçek oyun kayıtları yeni sürümde aynen açılmalı.
// Fixture'lar eski kodla (main dd84547) gerçek komutlarla üretildi: süren atölye işi, sanayi
// fabrikaları ve kuyruğu, rezerveli sipariş, kredi, mevduat, alınmış görev ödülleri.
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { openWorkshop, read, apply, recoverWorkshop, resume } from "../src/store.ts";
import { assets, debt, equity, validate, due } from "../src/workshop.ts";
import { emptyNet } from "../src/production/engine.ts";

const fixtures = JSON.parse(readFileSync(new URL("./fixtures/v110-saves.json", import.meta.url), "utf8")).saves;
const HOUR = 3_600_000;

function db(t) {
  const sql = new DatabaseSync(":memory:");
  t.after(() => sql.isOpen && sql.close());
  return {
    sql,
    execSync: (q) => sql.exec(q),
    getFirstSync: (q, ...a) => sql.prepare(q).get(...a),
    runSync: (q, ...a) => sql.prepare(q).run(...a),
  };
}
/** v1.1.0 şeması: kayıt, defter, kurtarma kopyası ve ödül defteri. */
function v110(t, fx, data = fx.data) {
  const d = db(t);
  d.execSync(`CREATE TABLE factory_save(id INTEGER PRIMARY KEY CHECK(id=1),revision INTEGER NOT NULL,data TEXT NOT NULL);
    CREATE TABLE factory_log(revision INTEGER PRIMARY KEY,kind TEXT NOT NULL,movement INTEGER NOT NULL,balance INTEGER NOT NULL,at INTEGER NOT NULL);
    CREATE TABLE factory_checkpoint(id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL, data TEXT NOT NULL);
    CREATE TABLE reward_ledger(tx_id TEXT PRIMARY KEY, source TEXT NOT NULL, grant_id TEXT NOT NULL, amount INTEGER NOT NULL, revision INTEGER NOT NULL, at INTEGER NOT NULL)`);
  d.runSync("INSERT INTO factory_save VALUES(1,?,?)", fx.revision, data);
  const l = fx.log;
  d.runSync("INSERT INTO factory_log VALUES(?,?,?,?,?)", l.revision, l.kind, l.movement, l.balance, l.at);
  d.runSync("INSERT INTO factory_checkpoint VALUES(1,?,?)", fx.revision, fx.checkpoint);
  return d;
}
const KEEP = ["cash", "bank", "sold", "delivered", "income", "cogs", "tax", "freight", "investment", "wages", "rep", "level", "staff", "workers",
  "born", "job", "jobProduct", "wip", "ready", "grants", "maintenance", "interest", "dividends", "rev"];

for (const [name, fx] of Object.entries(fixtures)) {
  const before = JSON.parse(fx.data);
  test(`ağ güncellemesi (${name}): eski kayıt aynen açılır, ağ boş eklenir, özkaynak değişmez`, (t) => {
    assert.equal("net" in before, false, "fixture ağ öncesi biçimde olmalı");
    const d = v110(t, fx);
    const g = openWorkshop(d, before.last);
    for (const k of KEEP) assert.deepEqual(g[k], before[k], k);
    for (const k of ["plants", "orders", "loans", "portfolio", "goods", "materials", "claimed", "owned", "rewards", "offers", "pace"])
      assert.deepEqual(g[k], before[k], k);
    assert.deepEqual(g.net, emptyNet());
    validate(g);
    assert.equal(assets(g) - debt(g), equity(g));
    // Hareket defteri silinmedi; okuma kalıcı.
    assert.equal(d.getFirstSync("SELECT COUNT(*) n FROM factory_log WHERE revision=?", before.rev).n, 1);
    assert.deepEqual(read(d).net, emptyNet());
  });

  test(`ağ güncellemesi (${name}): süren işler, siparişler ve fabrikalar güncellemeden sonra çalışır`, (t) => {
    const d = v110(t, fx);
    let g = openWorkshop(d, before.last);
    let now = before.last + 10 * 60_000;
    g = resume(d, now);
    // Süren atölye ve sanayi işleri kaybolmadan tamamlanır.
    if (before.job) assert.equal(g.job, 0);
    const units = (x) => Object.values(x.goods).reduce((s, v) => s + v.qty, 0) + Object.values(x.plants).reduce((s, p) => s + p.qty, 0);
    assert.ok(units(g) + g.sold - before.sold >= units(before));
    // Rezerveli sipariş teslim edilebilir (veya süresi dolduysa ceza ile kapanmıştır).
    for (const o of g.orders) if (o.reserved + g.goods[o.product].qty - g.goods[o.product].reserved >= o.qty) {
      g = apply(d, "deliver", g.rev, now, { id: o.id });
    }
    // Yeni ağ komutları eski şirkette çalışır: mobilya hattı kur, tomruk al, tahta üret.
    if (g.cash < 6_000_000) g = apply(d, "withdraw", g.rev, now, Math.min(g.bank, 6_000_000 - g.cash));
    if (g.cash >= 6_000_000) {
      g = apply(d, "lineBuy", g.rev, now, { machine: "hizar" });
      g = apply(d, "supply", g.rev, now, { item: "tomruk", supplier: "yerel", qty: 4 });
      now += 30_000;
      g = resume(d, now);
      g = apply(d, "lineQueue", g.rev, now, { line: g.net.lines[0].id, item: "board", qty: 1 });
      now += 60_000;
      g = resume(d, now);
      assert.ok(g.materials.board.qty >= before.materials.board.qty + 7);
    }
    validate(g);
    assert.equal(assets(g) - debt(g), equity(g));
    // Yeniden açılış aynı kaydı verir; ek ilerleme yaratmaz.
    const again = openWorkshop(d, now);
    assert.equal(again.rev, read(d).rev);
    assert.equal(again.cash, g.cash);
  });

  test(`ağ güncellemesi (${name}): 1 sn / 3 gün / 60 gün sonra açılış ve ikinci açılış`, (t) => {
    for (const gap of [1000, 72 * HOUR, 60 * 24 * HOUR]) {
      const d = v110(t, fx);
      const g = openWorkshop(d, before.last + gap);
      assert.equal(due(g, before.last + gap), undefined);
      validate(g);
      const again = openWorkshop(d, before.last + gap + 60_000);
      assert.ok(again.rev >= g.rev);
      // Ağ boş kalır; yalnız satış günü sayacı bugüne ilerler.
      assert.deepEqual({ ...again.net, saleDay: 1 }, emptyNet());
    }
  });

  test(`ağ güncellemesi (${name}): eski biçimli kurtarma kopyasından kurtarma`, (t) => {
    const d = v110(t, fx);
    // Kayıt satırı bozulur; eski biçimli (ağsız) kurtarma kopyası yükseltilerek geri yüklenir.
    d.runSync("UPDATE factory_save SET data=? WHERE id=1", "{bozuk");
    const g = recoverWorkshop(d);
    assert.deepEqual(g.net, emptyNet());
    assert.equal(g.cash, before.cash);
    validate(read(d));
  });
}

test("ağ güncellemesi: ağ kaydı bozuksa açılış hatası gizlenmez ve kayıt silinmez", (t) => {
  const fx = fixtures.midgame;
  const g = JSON.parse(fx.data);
  g.net = { ...emptyNet(), stock: { mdf: { qty: 5, cost: 0, reserved: 0, qp: 350 } } };
  const d = v110(t, fx, JSON.stringify(g));
  assert.throws(() => openWorkshop(d, g.last), /tutarsız|doğrulanamadı/);
  assert.ok(d.getFirstSync("SELECT data FROM factory_save WHERE id=1").data.includes("mdf"));
});

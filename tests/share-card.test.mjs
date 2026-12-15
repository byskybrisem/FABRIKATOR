import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { openWorkshop, grantReward, read } from "../src/store.ts";
import { advance, assets, debt, equity, initial, upgradeGame, validate } from "../src/workshop.ts";
import { DAY_MS, SHARE_GRANT_ID, SHARE_REWARD } from "../src/monetization/rewards.ts";
import { APP_STORE_URL, SHARE_SNOOZE_MS, shareCardDue, sharePostText, threadsIntentUrl } from "../src/game/shareCard.ts";
import { DEFAULT_PREFS, parsePrefs } from "../src/prefsModel.ts";

const T0 = 10 * DAY_MS + 3 * 3600_000;
const played = (over = {}) => ({ ...initial(T0), sold: 12, delivered: 1, ...over });

test("paylaşım kartı: ilk dakikada çıkmaz, ilk teslim ve 10 satıştan sonra çıkar", () => {
  assert.equal(shareCardDue(initial(T0), 0, T0), false);
  assert.equal(shareCardDue(played({ delivered: 0 }), 0, T0), false);
  assert.equal(shareCardDue(played({ sold: 9 }), 0, T0), false);
  assert.equal(shareCardDue(played(), 0, T0), true);
});

test("paylaşım kartı: Sonra 24 saat gizler; hediye alındıysa bir daha çıkmaz", () => {
  const g = played();
  assert.equal(shareCardDue(g, T0 + SHARE_SNOOZE_MS, T0 + 1000), false);
  assert.equal(shareCardDue(g, T0 + SHARE_SNOOZE_MS, T0 + SHARE_SNOOZE_MS), true);
  const got = advance(g, "grant", T0, { id: SHARE_GRANT_ID, tz: 0 });
  assert.equal(shareCardDue(got, 0, T0 + 10 * DAY_MS), false);
});

test("paylaşım hediyesi: dokununca 200K, doğrulama yok, yalnız bir kez; bakiye değişmezi korunur", () => {
  const g = played();
  const got = advance(g, "grant", T0, { id: SHARE_GRANT_ID, tz: 0 });
  assert.equal(SHARE_REWARD, 20_000_000);
  assert.equal(got.cash, g.cash + SHARE_REWARD);
  assert.equal(got.grants, g.grants + SHARE_REWARD);
  assert.equal(got.rewards.shared, 1);
  assert.equal(assets(got) - debt(got), equity(got));
  validate(got);
  assert.throws(() => advance(got, "grant", T0 + DAY_MS, { id: SHARE_GRANT_ID, tz: 0 }), /zaten/);
  // Ertesi gün sayaç sıfırlansa da hediye bayrağı kalır.
  const next = advance(got, "grant", T0 + 2 * DAY_MS, { id: "free", tz: 0 });
  assert.equal(next.rewards.shared, 1);
});

test("paylaşım hediyesi: hiç satış yokken verilmez, kayıt değişmez", (t) => {
  const sql = new DatabaseSync(":memory:");
  t.after(() => sql.isOpen && sql.close());
  const d = {
    execSync: (q) => sql.exec(q),
    getFirstSync: (q, ...a) => sql.prepare(q).get(...a),
    runSync: (q, ...a) => sql.prepare(q).run(...a),
  };
  const before = openWorkshop(d, T0);
  assert.throws(() => grantReward(d, "daily", "share:threads:x1", SHARE_GRANT_ID, T0 + 1000), /ilk satıştan sonra/);
  assert.equal(read(d).cash, before.cash);
  assert.equal(read(d).grants, 0);
});

test("eski kayıt: shared alanı yoksa geçerli ve kart gösterilebilir; bozuk değer reddedilir", () => {
  const old = played();
  delete old.rewards.shared;
  const up = upgradeGame(JSON.parse(JSON.stringify(old)));
  validate(up);
  assert.equal(shareCardDue(up, 0, T0), true);
  assert.throws(() => validate({ ...up, rewards: { ...up.rewards, shared: 2 } }), /tutarsız/);
});

test("paylaşım metni: App Store bağlantısı içerir, Threads bağlantısı doğru kodlanır", () => {
  const text = sharePostText("Kurt Mobilya adında kendi fabrikamı kurdum & satıyorum:");
  assert.ok(text.endsWith(APP_STORE_URL));
  const url = threadsIntentUrl(text);
  assert.ok(url.startsWith("https://www.threads.net/intent/post?text="));
  assert.equal(decodeURIComponent(url.split("text=")[1]), text);
  assert.ok(!url.includes("&"), "& kodlanmalı");
});

test("tercih: Sonra zamanı kaydedilir, eski tercih dosyasında 0", () => {
  assert.equal(parsePrefs(null).shareSnoozeUntil, 0);
  assert.equal(parsePrefs(JSON.stringify({ founded: true })).shareSnoozeUntil, 0);
  assert.equal(parsePrefs(JSON.stringify({ ...DEFAULT_PREFS, shareSnoozeUntil: 123 })).shareSnoozeUntil, 123);
  assert.equal(parsePrefs(JSON.stringify({ shareSnoozeUntil: -5 })).shareSnoozeUntil, 0);
});

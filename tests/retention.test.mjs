import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { advance, CAPITAL, initial } from "../src/workshop.ts";
import { DAY_MS, LOGIN_REWARDS, FREE_PACK, AD_DAILY_TOTAL, AD_MIN_GAP, BOOST_MAX_MS, initialRewards, localDay, dailyTasks } from "../src/monetization/rewards.ts";
import { adOption, adOptions, claimTxId, dailyView, loginView, projectRewards } from "../src/monetization/retention/model.ts";
import { OFFER_ORDER, offerEligible, pickOffer } from "../src/monetization/retention/offers.ts";
import { firstSteps, stepWindow } from "../src/monetization/retention/firstSteps.ts";
import {
  afterQuietHours,
  dayOf,
  inQuietHours,
  localHour,
  MAX_PER_DAY,
  parseNotifyState,
  planSchedule,
  productionJobs,
  settle,
} from "../src/monetization/notifyModel.ts";
import { DEFAULT_PREFS, parsePrefs } from "../src/prefsModel.ts";
import { milestones, STARTER_CHAIN } from "../src/milestones.ts";

const H = 3_600_000;
const MIN = 60_000;
const TR = 180; // UTC+3
/** Yerel saat (tz dakika) için epoch ms. */
const at = (day, h, m = 0, tz = TR) => day * DAY_MS + h * H + m * MIN - tz * MIN;

// ---------- Giriş serisi ----------

test("giriş serisi: ilk, devam, kırık, 7. gün sonrası ve alınmış durumlar", () => {
  const today = 100;
  const first = loginView({ ...initialRewards() }, today);
  assert.equal(first.note, "first");
  assert.equal(first.streak, 1);
  assert.equal(first.amount, LOGIN_REWARDS[0]);
  assert.deepEqual(first.cells.map((c) => c.state), ["today", ...Array(6).fill("upcoming")]);

  const cont = loginView({ ...initialRewards(), loginDay: today - 1, streak: 3 }, today);
  assert.equal(cont.note, "continue");
  assert.equal(cont.streak, 4);
  assert.equal(cont.amount, LOGIN_REWARDS[3]);
  assert.deepEqual(cont.cells.map((c) => c.state), ["claimed", "claimed", "claimed", "today", "upcoming", "upcoming", "upcoming"]);

  const broken = loginView({ ...initialRewards(), loginDay: today - 2, streak: 5 }, today);
  assert.equal(broken.note, "broken");
  assert.equal(broken.streak, 1);
  assert.equal(broken.amount, LOGIN_REWARDS[0]);

  const wrapped = loginView({ ...initialRewards(), loginDay: today - 1, streak: 7 }, today);
  assert.equal(wrapped.note, "wrapped");
  assert.equal(wrapped.streak, 1);

  const done = loginView({ ...initialRewards(), loginDay: today, streak: 7 }, today);
  assert.equal(done.note, "claimed");
  assert.equal(done.claimedToday, true);
  assert.ok(done.cells.every((c) => c.state === "claimed"));
});

test("gün sınırı: motor sıfırlamadan önce de görünüm bugünün sayaçlarını gösterir", () => {
  const g = initial(at(10, 12));
  g.rewards = { ...initialRewards(), tz: TR, day: 10, free: 1, doubled: 1, ads: { coin: 2 }, tasks: ["sell"], loginDay: 10, streak: 2 };
  const same = projectRewards(g, 10);
  assert.equal(same.free, 1);
  const next = projectRewards(g, 11);
  assert.equal(next.day, 11);
  assert.equal(next.free, 0);
  assert.deepEqual(next.ads, {});
  assert.deepEqual(next.tasks, []);
  assert.equal(next.loginDay, 10);
  const v = dailyView(g, at(11, 9), TR);
  assert.equal(v.freeTaken, false);
  assert.equal(v.login.claimedToday, false);
  assert.equal(v.login.note, "continue");
  assert.equal(v.login.streak, 3);
});

// ---------- Günlük görünüm ve motor tutarlılığı ----------

function played(now = at(10, 12)) {
  let g = initial(now);
  for (const cmd of ["buy", "assign", "start"]) g = advance(g, cmd, now);
  g = advance(g, "finish", g.ready);
  g = advance(g, "sell", g.last, 10);
  return g;
}

test("günlük görünüm motorla uyumlu: alınabilir ödüller grant ile alınır, sonra kilitlenir", () => {
  const now = at(10, 12);
  let g = initial(now);
  let v = dailyView(g, now, TR);
  assert.equal(v.claimable, 2);
  assert.equal(v.claimableAmount, LOGIN_REWARDS[0] + FREE_PACK);
  assert.equal(v.tasks.some((x) => x.id === "batch"), false, "fabrikası olmayana sanayi görevi gösterilmez");
  const before = g.cash;
  g = advance(g, "grant", now, { id: "login", tz: TR });
  g = advance(g, "grant", now, { id: "free", tz: TR });
  assert.equal(g.cash - before, LOGIN_REWARDS[0] + FREE_PACK);
  v = dailyView(g, now, TR);
  assert.equal(v.claimable, 0);
  assert.equal(v.login.claimedToday, true);
  assert.equal(v.freeTaken, true);
  assert.throws(() => advance(g, "grant", now, { id: "login", tz: TR }));
});

test("görev ilerlemesi motordan okunur ve ödül yalnız tamamlanınca alınır", () => {
  const now = at(10, 12);
  let g = initial(now);
  g = advance(g, "grant", now, { id: "login", tz: TR }); // günü ve gün başı sayaçlarını oturtur
  for (const cmd of ["buy", "assign", "start"]) g = advance(g, cmd, now);
  g = advance(g, "finish", g.ready);
  g = advance(g, "sell", g.last, 10);
  let v = dailyView(g, g.last, TR);
  const sell = v.tasks.find((x) => x.id === "sell");
  assert.equal(sell.progress, 10);
  assert.equal(sell.claimable, false);
  assert.throws(() => advance(g, "grant", g.last, { id: "task:sell", tz: TR }));
  // Aynı oyunda görev hedefi gerçekten sağlanınca claimable true olur (motor sayaçları kopyayla).
  const done = { ...g, sold: g.sold + dailyTasks.sell.goal };
  v = dailyView(done, done.last, TR);
  assert.equal(v.tasks.find((x) => x.id === "sell").claimable, true);
  assert.equal(v.tasks.find((x) => x.id === "sell").progress, dailyTasks.sell.goal);
});

test("sanayi görevi yalnız fabrikası olana görünür", () => {
  const g = played();
  assert.equal(dailyView(g, g.last, TR).tasks.some((x) => x.id === "batch"), false);
  const withPlant = { ...g, plants: { ...g.plants, textile: { technology: 1, cycles: 0, wear: 0, queue: 0, ready: 0, wip: 0, qty: 0, cost: 0, soldDay: 0, taken: 0 } } };
  assert.equal(dailyView(withPlant, g.last, TR).tasks.some((x) => x.id === "batch"), true);
});

// ---------- Ödüllü reklam uygunluğu ----------

const env = { enabled: true, ready: true };
const rolled = (now, patch = {}) => {
  const g = initial(now);
  g.rewards = { ...initialRewards(), tz: TR, day: localDay(now, TR), ...patch };
  return g;
};

test("reklam uygunluğu: kilit nedenleri ve motor önkoşullarıyla aynı sıra", () => {
  const now = at(10, 12);
  const g = rolled(now);
  assert.equal(adOption(g, "coin", now, TR, env).ok, true);
  assert.equal(adOption(g, "coin", now, TR, env).amount, 300_000 * 20);
  assert.equal(adOption(g, "double", now, TR, env).code, "login");
  assert.equal(adOption(g, "taskBonus", now, TR, env).code, "task");
  assert.equal(adOption(g, "speedup", now, TR, env).code, "nojob");
  assert.equal(adOption(g, "coin", now, TR, { enabled: false, ready: false }).code, "disabled");
  assert.equal(adOption(g, "coin", now, TR, { enabled: true, ready: false }).code, "notready");
  for (const o of adOptions(g, now, TR, { enabled: false, ready: false })) assert.ok(o.ok || o.reason.length > 0);

  const capped = rolled(now, { ads: { coin: 2 } });
  assert.equal(adOption(capped, "coin", now, TR, env).code, "cap");
  assert.equal(adOption(capped, "coin", now, TR, env).left, 0);
  const total = rolled(now, { ads: { coin: 2, boost: 2, speedup: 3, efficiency: 1 } });
  assert.equal(AD_DAILY_TOTAL, 8);
  assert.equal(adOption(total, "efficiency", now, TR, env).code, "total");
  const recent = rolled(now, { lastAdAt: now - AD_MIN_GAP + 1000 });
  assert.equal(adOption(recent, "coin", now, TR, env).code, "gap");
  const longBoost = rolled(now, { boostUntil: now + BOOST_MAX_MS });
  assert.equal(adOption(longBoost, "boost", now, TR, env).code, "boost");
  // Dünkü sayaçlar bugün hak sayılmaz.
  const stale = rolled(now, { day: localDay(now, TR) - 1, ads: { coin: 2 } });
  assert.equal(adOption(stale, "coin", now, TR, env).ok, true);
});

test("reklam uygunluğu 'ok' ise motor ödülü verir; 'ok' değilse motor reddeder", () => {
  const now = at(10, 12);
  let g = initial(now);
  assert.equal(adOption(g, "double", now, TR, env).code, "login");
  assert.throws(() => advance(g, "grant", now, { id: "ad:double", tz: TR }));
  assert.equal(adOption(g, "taskBonus", now, TR, env).code, "task");
  assert.throws(() => advance(g, "grant", now, { id: "ad:taskBonus", tz: TR }));
  g = advance(g, "grant", now, { id: "login", tz: TR });
  assert.equal(adOption(g, "double", now, TR, env).ok, true);
  assert.equal(adOption(g, "double", now, TR, env).amount, LOGIN_REWARDS[0] * 20);
  const before = g.cash;
  g = advance(g, "grant", now, { id: "ad:double", tz: TR });
  assert.equal(g.cash - before, LOGIN_REWARDS[0] * 20);
  assert.equal(adOption(g, "double", now + 60_000, TR, env).code, "cap");
  // Üretim sürerken hızlandırma uygun, bitince değil.
  let p = initial(now);
  for (const cmd of ["buy", "assign", "start"]) p = advance(p, cmd, now);
  assert.ok(p.ready - now >= MIN);
  assert.equal(adOption(p, "speedup", now, TR, env).ok, true);
  assert.equal(adOption(p, "speedup", p.ready - 1000, TR, env).code, "nojob");
});

test("işlem kimliği her talepte benzersiz biçimde kurulur", () => {
  assert.equal(claimTxId("login", 10, "abc"), "daily:login:10:abc");
  assert.notEqual(claimTxId("free", 10, "a"), claimTxId("free", 10, "b"));
});

// ---------- Premium teklif ----------

test("teklif uygunluğu: yalnız gerçek ilerlemede, sahip olunan gösterilmez", () => {
  const plant = { technology: 1, cycles: 0, wear: 0, queue: 0, ready: 0, wip: 0, qty: 0, cost: 0, soldDay: 0, taken: 0 };
  const g = { plants: {}, owned: [] };
  assert.equal(offerEligible(g, "premium_production"), false, "fabrikası yok");
  g.plants = { textile: plant };
  assert.equal(offerEligible(g, "premium_production"), true);
  assert.equal(offerEligible(g, "luxury_factory"), false, "3 sektörden az");
  g.plants = { textile: plant, food: plant, metal: plant };
  assert.equal(offerEligible(g, "luxury_factory"), true);
  assert.equal(offerEligible({ ...g, owned: ["production"] }, "premium_production"), false);
  assert.equal(offerEligible({ ...g, owned: ["luxury"] }, "luxury_factory"), false);
  assert.equal(offerEligible({ ...g, owned: ["production", "luxury", "empire"] }, "premium_production"), false);
  assert.equal(offerEligible({ ...g, owned: ["production", "luxury", "empire"] }, "luxury_factory"), false);
});

test("teklif seçimi: gün başına en fazla bir, kapatılan kalıcı olarak elenir", () => {
  const plant = { technology: 1, cycles: 0, wear: 0, queue: 0, ready: 0, wip: 0, qty: 0, cost: 0, soldDay: 0, taken: 0 };
  const g = { plants: { a: plant, b: plant, c: plant }, owned: [] };
  const fresh = { dismissed: [], shownDay: 0, shownId: "" };
  assert.deepEqual(OFFER_ORDER, ["premium_production", "luxury_factory"]);
  assert.equal(pickOffer(g, fresh, 50), "premium_production");
  // Bugün gösterilen kalır; ikinci teklif aynı gün çıkmaz.
  assert.equal(pickOffer(g, { dismissed: [], shownDay: 50, shownId: "premium_production" }, 50), "premium_production");
  assert.equal(pickOffer(g, { dismissed: ["premium_production"], shownDay: 50, shownId: "premium_production" }, 50), null);
  // Ertesi gün kapatılmayan sıradaki teklif.
  assert.equal(pickOffer(g, { dismissed: ["premium_production"], shownDay: 50, shownId: "premium_production" }, 51), "luxury_factory");
  assert.equal(pickOffer(g, { dismissed: ["premium_production", "luxury_factory"], shownDay: 0, shownId: "" }, 52), null);
  // Satın alınan teklif gösterilmez.
  assert.equal(pickOffer({ ...g, owned: ["production"] }, fresh, 50), "luxury_factory");
  assert.equal(pickOffer({ plants: {}, owned: [] }, fresh, 50), null);
});

// ---------- İlk adımlar ----------

test("başlangıç görev zinciri: 9 ödüllü görev, sırayla açılır, ödüller küçük", () => {
  let g = initial(0);
  let steps = firstSteps(g);
  assert.equal(steps.length, 9);
  assert.deepEqual(steps.map((s) => s.claim), STARTER_CHAIN);
  let w = stepWindow(steps);
  assert.equal(w.done, 0);
  assert.equal(w.active.claim, "starterSale");
  assert.equal(w.next.length, 2);
  // Zincirin toplam ödülü başlangıç sermayesinin %3'ünü geçmez (ekonomi bozulmasın).
  const total = STARTER_CHAIN.reduce((s, id) => s + milestones[id].reward, 0);
  assert.ok(total <= CAPITAL * 0.03, "zincir ödülü: " + total);
  for (const cmd of ["buy", "assign", "start"]) g = advance(g, cmd, 0);
  g = advance(g, "finish", g.ready);
  g = advance(g, "sell", g.last, 10);
  steps = firstSteps(g);
  w = stepWindow(steps);
  assert.equal(w.active.claim, "starterSale");
  assert.equal(w.active.claimable, true);
  g = advance(g, "reward", g.last, { id: "starterSale" });
  g = advance(g, "reward", g.last, { id: "firstSale" });
  w = stepWindow(firstSteps(g));
  assert.equal(w.done, 2);
  assert.equal(w.active.claim, "starterOrder");
  assert.equal(w.active.claimable, false);
  assert.throws(() => advance(g, "reward", g.last, { id: "starterOrder" }));
});

// ---------- Bildirim zamanlama ----------

test("sessiz saat: 22:00–08:00 sabaha ertelenir (yerel saat dilimiyle)", () => {
  assert.equal(localHour(at(10, 23, 30), TR), 23);
  assert.equal(inQuietHours(at(10, 21, 59), TR), false);
  assert.equal(inQuietHours(at(10, 22, 0), TR), true);
  assert.equal(inQuietHours(at(10, 7, 59), TR), true);
  assert.equal(inQuietHours(at(10, 8, 0), TR), false);
  assert.equal(afterQuietHours(at(10, 14), TR), at(10, 14));
  assert.equal(afterQuietHours(at(10, 21, 59), TR), at(10, 21, 59));
  assert.equal(afterQuietHours(at(10, 22, 0), TR), at(11, 8));
  assert.equal(afterQuietHours(at(10, 23, 59), TR), at(11, 8));
  assert.equal(afterQuietHours(at(11, 0, 0), TR), at(11, 8));
  assert.equal(afterQuietHours(at(11, 3, 15), TR), at(11, 8));
  assert.equal(afterQuietHours(at(11, 8, 0), TR), at(11, 8));
  // Negatif saat dilimi (UTC−5): gün sınırı UTC'den farklı düşer.
  assert.equal(afterQuietHours(at(10, 23, 0, -300), -300), at(11, 8, 0, -300));
  assert.equal(dayOf(at(10, 23, 30), TR), 10);
  assert.equal(dayOf(at(11, 0, 30), TR), 11);
});

const job = (id, readyAt) => ({ id, readyAt, name: "Sandalye", kind: "main" });
const none = () => ({ scheduled: {}, sent: [] });

test("zamanlama: gelecekteki işi planlar, geçmişi atlar, metin Türkçe ve sakin", () => {
  const now = at(10, 12);
  const plan = planSchedule([job("main", now + 10 * MIN), job("plant:a", now - MIN)], none(), now, TR);
  assert.equal(plan.schedule.length, 1);
  assert.equal(plan.schedule[0].fireAt, now + 10 * MIN);
  assert.equal(plan.schedule[0].title, "Üretim tamamlandı");
  assert.match(plan.schedule[0].body, /Sandalye/);
  assert.ok(!/[!]/.test(plan.schedule[0].body), "baskıcı ünlem yok");
  assert.deepEqual(plan.cancel, []);
});

test("zamanlama: gece biten iş sabaha ertelenir", () => {
  const now = at(10, 21, 0);
  const plan = planSchedule([job("main", at(10, 23, 0))], none(), now, TR);
  assert.equal(plan.schedule[0].fireAt, at(11, 8));
});

test("zamanlama: günde en fazla 3 bildirim; gönderilenler de sayılır", () => {
  const now = at(10, 9);
  const jobs = [1, 2, 3, 4, 5].map((i) => job("plant:" + i, now + i * H));
  const plan = planSchedule(jobs, none(), now, TR);
  assert.equal(MAX_PER_DAY, 3);
  assert.equal(plan.schedule.length, 3);
  assert.deepEqual(plan.skipped, ["plant:4", "plant:5"]);
  // Bugün zaten 2 bildirim gönderildiyse yalnız 1 tane daha.
  const sent = [at(10, 8, 30), at(10, 8, 45)];
  const p2 = planSchedule(jobs, { scheduled: {}, sent }, now, TR);
  assert.equal(p2.schedule.length, 1);
  // Ertesi güne taşan işler kendi günlerinin kotasını kullanır.
  const next = planSchedule([job("a", at(11, 10)), job("b", at(11, 11))], { scheduled: {}, sent }, now, TR);
  assert.equal(next.schedule.length, 2);
  // Gece biten üç iş sabah 08:00'de toplanır ama yine 3 ile sınırlıdır.
  const night = planSchedule([1, 2, 3, 4].map((i) => job("n" + i, at(10, 22, i))), none(), at(10, 20), TR);
  assert.equal(night.schedule.length, 3);
  assert.ok(night.schedule.every((s) => s.fireAt === at(11, 8)));
});

test("zamanlama: biten/iptal/değişen işler temizlenir, aynı zaman yeniden zamanlanmaz", () => {
  const now = at(10, 12);
  const state = {
    scheduled: {
      main: { fireAt: now + 10 * MIN, nid: "n1" },
      "plant:a": { fireAt: now + 20 * MIN, nid: "n2" },
      "plant:b": { fireAt: now + 30 * MIN, nid: "n3" },
    },
    sent: [],
  };
  const plan = planSchedule([job("main", now + 10 * MIN), job("plant:a", now + 25 * MIN)], state, now, TR);
  assert.deepEqual(plan.schedule.map((s) => s.id), ["plant:a"]);
  assert.deepEqual(plan.cancel.sort(), ["plant:a", "plant:b"]);
  // Hiç iş yoksa hepsi iptal (üretim bitti veya iptal edildi).
  assert.deepEqual(planSchedule([], state, now, TR).cancel.sort(), ["main", "plant:a", "plant:b"]);
});

test("süren işler: atölye hattı ve fabrika kuyruğundan; biten iş dışarıda", () => {
  const now = at(10, 12);
  const g = { job: 10, jobProduct: "chair", ready: now + MIN, plants: { textile: { queue: 1, ready: now + 5 * MIN }, food: { queue: 0, ready: 0 } } };
  const jobs = productionJobs(g, now);
  assert.deepEqual(jobs.map((j) => j.id).sort(), ["main", "plant:textile"]);
  assert.equal(productionJobs({ ...g, job: 0, jobProduct: "", ready: 0 }, now).length, 1);
  assert.equal(productionJobs(g, now + 10 * MIN).length, 0);
});

test("bildirim durumu: bozuk kayıt güvenli, geçmiş kayıtlar gönderildiye taşınır", () => {
  assert.deepEqual(parseNotifyState("{bozuk"), { scheduled: {}, sent: [] });
  assert.deepEqual(parseNotifyState(null), { scheduled: {}, sent: [] });
  const s = parseNotifyState(JSON.stringify({ scheduled: { main: { fireAt: 5, nid: "x" }, bad: { fireAt: "a" } }, sent: [3, "x", -1] }));
  assert.deepEqual(Object.keys(s.scheduled), ["main"]);
  assert.deepEqual(s.sent, [3]);
  const now = at(10, 12);
  const settled = settle({ scheduled: { a: { fireAt: now - MIN, nid: "1" }, b: { fireAt: now + MIN, nid: "2" } }, sent: [now - 10 * DAY_MS] }, now);
  assert.deepEqual(Object.keys(settled.scheduled), ["b"]);
  assert.deepEqual(settled.sent, [now - MIN]);
});

// ---------- Tercihler ----------

test("yeni tercih alanları: varsayılanlar kapalı/boş, bozuk kayıt temizlenir", () => {
  assert.equal(DEFAULT_PREFS.notifyProduction, false);
  assert.equal(DEFAULT_PREFS.dailyHintDay, 0);
  assert.deepEqual(DEFAULT_PREFS.offerDismissed, []);
  const old = parsePrefs(JSON.stringify({ sound: false, companyName: "A" }));
  assert.equal(old.notifyProduction, false);
  assert.equal(old.sound, false);
  assert.deepEqual(old.offerDismissed, []);
  const p = parsePrefs(
    JSON.stringify({ notifyProduction: true, dailyHintDay: 12, offerDismissed: ["luxury_factory", "luxury_factory", 5, "<x>"], offerDay: -3, offerShown: "premium_production" }),
  );
  assert.equal(p.notifyProduction, true);
  assert.equal(p.dailyHintDay, 12);
  assert.deepEqual(p.offerDismissed, ["luxury_factory"]);
  assert.equal(p.offerDay, 0);
  assert.equal(p.offerShown, "premium_production");
  assert.equal(parsePrefs(JSON.stringify({ notifyProduction: "evet", offerShown: 7 })).notifyProduction, false);
});

test("app.json: yalnız yerel bildirim; uzak push (aps-environment) yetkisi eklenmez (imzalama profilinde yok)", () => {
  const app = JSON.parse(readFileSync(new URL("../app.json", import.meta.url), "utf8")).expo;
  const entry = app.plugins.find((p) => Array.isArray(p) && p[0] === "expo-notifications");
  assert.ok(entry, "expo-notifications eklentisi");
  assert.equal(entry[1].enableRemoteNotifications, false);
  assert.equal(app.ios?.entitlements?.["aps-environment"], undefined);
});

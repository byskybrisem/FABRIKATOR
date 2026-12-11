import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { grantReward, openWorkshop, read } from "../src/store.ts";
import { advance, initial } from "../src/workshop.ts";
import { AD_DAILY_TOTAL, AD_MIN_GAP, DAY_MS, adRules, adKinds } from "../src/monetization/rewards.ts";
import {
  AD_TTL_MS,
  AD_MARGIN_MS,
  CLOSE_GRACE_MS,
  CONTENT_RATING,
  MAX_LOAD_ATTEMPTS,
  NUDGE_MIN_MS,
  SHOW_WATCHDOG_MS,
  START_DELAY_MS,
  backoffMs,
  isAppId,
  isUnitId,
  makeNonce,
  parseTestDevices,
  resolveRewardedUnit,
} from "../src/monetization/ads/config.ts";
import { adGate, adRemaining } from "../src/monetization/ads/gate.ts";
import { AdsController } from "../src/monetization/ads/controller.ts";
import { adText } from "../src/monetization/ads/strings.ts";
import { readFileSync } from "node:fs";
import appConfig, { withAdMobIds } from "../app.config.js";

const T0 = 10 * DAY_MS + 3 * 3600_000;
const REAL_IOS = "ca-app-pub-1234567890123456/1234567890";
const REAL_AND = "ca-app-pub-1234567890123456/0987654321";
const TEST_ID = "ca-app-pub-3940256099942544/1712485313";

// ---------- Birim kimliği seçimi ----------

test("geliştirmede her zaman test kimliği (gerçek kimlik tanımlı olsa bile)", () => {
  const env = { dev: true, platform: "ios", iosUnit: REAL_IOS, androidUnit: REAL_AND, testId: TEST_ID };
  assert.deepEqual(resolveRewardedUnit(env), { enabled: true, unitId: TEST_ID, test: true });
  assert.deepEqual(resolveRewardedUnit({ ...env, platform: "android", iosUnit: undefined }), { enabled: true, unitId: TEST_ID, test: true });
});

test("üretimde gerçek birim kimliği yoksa reklamlar KAPALI", () => {
  const base = { dev: false, testId: TEST_ID };
  assert.deepEqual(resolveRewardedUnit({ ...base, platform: "ios" }), { enabled: false, reason: "no_unit" });
  assert.deepEqual(resolveRewardedUnit({ ...base, platform: "ios", iosUnit: "  " }), { enabled: false, reason: "no_unit" });
  // Başka platformun kimliği geçerli sayılmaz.
  assert.deepEqual(resolveRewardedUnit({ ...base, platform: "android", iosUnit: REAL_IOS }), { enabled: false, reason: "no_unit" });
  assert.deepEqual(resolveRewardedUnit({ ...base, platform: "ios", iosUnit: "abc" }), { enabled: false, reason: "bad_unit" });
  // Uygulama kimliği (~) birim kimliği (/) yerine yazılmışsa.
  assert.deepEqual(resolveRewardedUnit({ ...base, platform: "ios", iosUnit: "ca-app-pub-1234567890123456~1234567890" }), { enabled: false, reason: "bad_unit" });
  // Google örnek kimliği üretimde canlı gibi açılmaz.
  assert.deepEqual(resolveRewardedUnit({ ...base, platform: "ios", iosUnit: TEST_ID }), { enabled: false, reason: "test_unit_in_prod" });
});

test("üretimde geçerli gerçek kimlik platforma göre seçilir", () => {
  const base = { dev: false, testId: TEST_ID, iosUnit: REAL_IOS, androidUnit: REAL_AND };
  assert.deepEqual(resolveRewardedUnit({ ...base, platform: "ios" }), { enabled: true, unitId: REAL_IOS, test: false });
  assert.deepEqual(resolveRewardedUnit({ ...base, platform: "android" }), { enabled: true, unitId: REAL_AND, test: false });
});

test("kimlik biçimleri, test cihazı listesi, geri çekilme, nonce", () => {
  assert.ok(isUnitId(REAL_IOS) && !isUnitId("ca-app-pub-1234567890123456~1234567890"));
  assert.ok(isAppId("ca-app-pub-1234567890123456~1234567890") && !isAppId(REAL_IOS));
  assert.deepEqual(parseTestDevices(" ABCDEF0123456789 , bad ,2077ef9a63d2b398840261c8221a0c9b,"), ["ABCDEF0123456789", "2077ef9a63d2b398840261c8221a0c9b"]);
  assert.deepEqual(parseTestDevices(undefined), []);
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7, 20].map(backoffMs), [5000, 10_000, 20_000, 40_000, 80_000, 160_000, 300_000, 300_000, 300_000]);
  const seen = new Set(Array.from({ length: 500 }, () => makeNonce(T0)));
  assert.equal(seen.size, 500);
  assert.ok(makeNonce(T0).length < 60);
  assert.equal(CONTENT_RATING, "PG");
});

// ---------- app.config.js ----------

test("app.config.js: kimlik yoksa app.json aynen döner; varsa yalnız AdMob eklentisi değişir", () => {
  const base = {
    name: "X",
    plugins: ["a", ["react-native-google-mobile-ads", { androidAppId: "ca-app-pub-3940256099942544~3347511713", iosAppId: "ca-app-pub-3940256099942544~1458002511", delayAppMeasurementInit: true }], ["b", { k: 1 }]],
  };
  const snapshot = JSON.stringify(base);
  assert.equal(withAdMobIds(base, {}), base);
  assert.equal(appConfig({ config: base }), base);
  assert.equal(withAdMobIds(base, { ADMOB_IOS_APP_ID: "kötü" }), base);
  const out = withAdMobIds(base, { ADMOB_IOS_APP_ID: "ca-app-pub-1234567890123456~1234567890" });
  assert.deepEqual(out.plugins[1][1], {
    androidAppId: "ca-app-pub-3940256099942544~3347511713",
    iosAppId: "ca-app-pub-1234567890123456~1234567890",
    delayAppMeasurementInit: true,
  });
  assert.equal(out.plugins[0], "a");
  assert.deepEqual(out.plugins[2], ["b", { k: 1 }]);
  const both = withAdMobIds(base, { ADMOB_IOS_APP_ID: "ca-app-pub-1234567890123456~1234567890", ADMOB_ANDROID_APP_ID: "ca-app-pub-1234567890123456~0987654321" });
  assert.equal(both.plugins[1][1].androidAppId, "ca-app-pub-1234567890123456~0987654321");
  assert.equal(JSON.stringify(base), snapshot, "girdi değiştirilmemeli");
});

test("eas.json: yalnız production gerçek iOS AdMob kimliklerini taşır; dev/preview/simulator test kimliğiyle kalır", () => {
  const eas = JSON.parse(readFileSync(new URL("../eas.json", import.meta.url), "utf8"));
  const env = eas.build.production.env;
  assert.equal(env.ADMOB_IOS_APP_ID, "ca-app-pub-9601930001788206~2024607966");
  assert.equal(env.EXPO_PUBLIC_ADMOB_IOS_REWARDED, "ca-app-pub-9601930001788206/4380354744");
  assert.ok(isAppId(env.ADMOB_IOS_APP_ID) && isUnitId(env.EXPO_PUBLIC_ADMOB_IOS_REWARDED));
  // Uygulama ve reklam birimi aynı yayıncıya (app-ads.txt) ait olmalı.
  assert.equal(env.ADMOB_IOS_APP_ID.split("~")[0], env.EXPO_PUBLIC_ADMOB_IOS_REWARDED.split("/")[0]);
  assert.match(readFileSync(new URL("../store/app-ads/app-ads.txt", import.meta.url), "utf8"), /pub-9601930001788206/);
  // production-local-creds production'dan türer; diğer profillerde kimlik yok.
  assert.equal(eas.build["production-local-creds"].extends, "production");
  for (const name of ["development", "preview", "simulator"]) assert.equal(eas.build[name].env, undefined, name);
  // Hiçbir profil derleme zamanında test reklamı zorlamaz: TestFlight/App Store ayrımı çalışma zamanında StoreKit ortamından
  // yapılır (adsTestMode: yalnız doğrulanmış App Store kurulumu gerçek reklam gösterir). Gerçek kimlikler tüm üretim profillerinde var.
  for (const name of ["testflight", "testflight-local-creds"]) assert.equal(eas.build[name].env?.EXPO_PUBLIC_ADMOB_FORCE_TEST, undefined, name);
  assert.equal(eas.build.testflight.extends, "production");
  assert.equal(eas.build["testflight-local-creds"].extends, "production-local-creds");
  for (const name of ["production", "production-local-creds"]) assert.equal(eas.build[name].env?.EXPO_PUBLIC_ADMOB_FORCE_TEST, undefined, name);
  const live = { platform: "ios", iosUnit: env.EXPO_PUBLIC_ADMOB_IOS_REWARDED, testId: TEST_ID };
  assert.deepEqual(resolveRewardedUnit({ ...live, dev: false, forceTest: true }), { enabled: true, unitId: TEST_ID, test: true });
  assert.equal(resolveRewardedUnit({ ...live, dev: false, forceTest: false }).test, false);
  assert.equal(resolveRewardedUnit({ ...live, dev: false, forceTest: true, platform: "android", iosUnit: undefined }).unitId, TEST_ID);
  // Üretimde seçilen birim gerçek; geliştirmede aynı ortamla bile test.
  const ios = { platform: "ios", iosUnit: env.EXPO_PUBLIC_ADMOB_IOS_REWARDED, androidUnit: undefined, testId: TEST_ID };
  assert.deepEqual(resolveRewardedUnit({ ...ios, dev: false }), { enabled: true, unitId: env.EXPO_PUBLIC_ADMOB_IOS_REWARDED, test: false });
  assert.equal(resolveRewardedUnit({ ...ios, dev: true }).unitId, TEST_ID);
  // Android için gerçek birim yok → üretimde reklam kapalı (örnek/test kimliği asla gösterilmez).
  assert.equal(resolveRewardedUnit({ ...ios, platform: "android", dev: false }).enabled, false);
  // app.config.js: production ortamında gerçek uygulama kimliği, ortamsız test kimliği.
  const base = { plugins: [["react-native-google-mobile-ads", { iosAppId: "ca-app-pub-3940256099942544~1458002511" }]] };
  assert.equal(withAdMobIds(base, env).plugins[0][1].iosAppId, env.ADMOB_IOS_APP_ID);
  assert.equal(withAdMobIds(base, {}).plugins[0][1].iosAppId, "ca-app-pub-3940256099942544~1458002511");
});

// ---------- Kapı kuralları (gösterimden önce) ----------

const none = { job: 0, ready: 0, plants: {} };
const gateOf = (g, kind, at = T0 + 60_000) => adGate(g, kind, at, 0);

test("kapı: haklar, toplam sınır ve hız sınırı", () => {
  let g = initial(T0);
  assert.equal(gateOf(g, "coin").ok, true);
  assert.equal(adRemaining(g, "coin", T0, 0), 2);
  g = advance(g, "grant", T0, { id: "ad:coin", tz: 0 });
  const gap = gateOf(g, "coin", T0 + 1000);
  assert.deepEqual([gap.ok, gap.reason], [false, "gap"]);
  assert.equal(gateOf(g, "coin", T0 + AD_MIN_GAP).ok, true);
  g = advance(g, "grant", T0 + AD_MIN_GAP, { id: "ad:coin", tz: 0 });
  const cap = gateOf(g, "coin", T0 + 5 * AD_MIN_GAP);
  assert.deepEqual([cap.ok, cap.reason, cap.message], [false, "kindCap", adText.gate.kindCap]);
  assert.equal(adRemaining(g, "coin", T0 + 5 * AD_MIN_GAP, 0), 0);
  // Yeni gün: haklar yenilenir.
  assert.equal(gateOf(g, "coin", T0 + DAY_MS).ok, true);
  assert.equal(adRemaining(g, "coin", T0 + DAY_MS, 0), 2);
  // Toplam sınır
  const full = { ...initial(T0), rewards: { ...initial(T0).rewards, day: 10, ads: { coin: 2, boost: 2, efficiency: 2, speedup: 2 }, lastAdAt: 0 } };
  assert.ok(AD_DAILY_TOTAL <= 8);
  const total = gateOf(full, "taskBonus");
  assert.equal(total.ok, false);
});

test("kapı: ön koşullar (giriş ödülü, görev, bonus uzunluğu, süren iş)", () => {
  let g = initial(T0);
  assert.equal(gateOf(g, "double").reason, "login");
  assert.equal(gateOf(g, "taskBonus").reason, "tasks");
  assert.equal(gateOf(g, "speedup").reason, "noJob");
  g = advance(g, "grant", T0, { id: "login", tz: 0 });
  assert.equal(gateOf(g, "double", T0 + 60_000).ok, true);
  // Gün sonuna çok az kala double/taskBonus reddedilir (reklam sırasında gün dönebilir).
  assert.equal(gateOf(g, "double", T0 + (21 * 3600_000 - 60_000)).reason, "midnight");
  // Üretim bonusu 60 dk sınırı
  let b = initial(T0);
  for (let i = 0; i < 2; i++) b = advance(b, "grant", T0 + i * AD_MIN_GAP, { id: "ad:boost", tz: 0 });
  assert.equal(gateOf(b, "boost", T0 + 3 * AD_MIN_GAP).reason, "boost"); // 60 dk üst sınırı
  // Süren iş: kalan süre paydan fazla olmalı
  let s = initial(T0);
  s = advance(s, "assign", T0);
  s = advance(s, "buy", T0);
  s = advance(s, "start", T0);
  const left = s.ready - T0;
  assert.equal(adGate(s, "speedup", s.ready - AD_MARGIN_MS + 1, 0).reason, "noJob");
  assert.equal(adGate(s, "speedup", T0, 0).ok, left >= AD_MARGIN_MS);
});

test("kapı motorla tutarlı: kapı geçerse ödül verilir, kapı reddederse motor da reddeder", () => {
  const scenarios = [];
  const fresh = initial(T0);
  scenarios.push(fresh);
  scenarios.push(advance(fresh, "grant", T0, { id: "login", tz: 0 }));
  scenarios.push(advance(advance(fresh, "grant", T0, { id: "ad:coin", tz: 0 }), "grant", T0 + AD_MIN_GAP, { id: "ad:coin", tz: 0 }));
  scenarios.push(advance(fresh, "grant", T0, { id: "ad:boost", tz: 0 }));
  let run = advance(fresh, "assign", T0);
  run = advance(run, "buy", T0);
  scenarios.push(advance(run, "start", T0));
  let bonus = advance(fresh, "grant", T0, { id: "free", tz: 0 });
  bonus = { ...bonus, rewards: { ...bonus.rewards, tasks: ["sell"] } };
  scenarios.push(bonus);
  const soft = new Set(["noJob", "midnight"]); // kapı payı yüzünden daha sıkı olabilir
  let checked = 0;
  for (const g of scenarios)
    for (const at of [T0 + 1000, T0 + AD_MIN_GAP, T0 + 5 * AD_MIN_GAP, T0 + DAY_MS + 5000])
      for (const kind of adKinds) {
        const gate = adGate(g, kind, at, 0);
        let granted = true;
        try {
          advance(g, "grant", at, { id: "ad:" + kind, tz: 0 });
        } catch {
          granted = false;
        }
        checked++;
        if (gate.ok) assert.ok(granted, `${kind} @${at - T0}: kapı geçti ama motor reddetti`);
        else if (granted) assert.ok(soft.has(gate.reason), `${kind} @${at - T0}: gereksiz ret (${gate.reason})`);
      }
  assert.ok(checked > 100);
  assert.deepEqual(Object.keys(adRules).sort(), [...adKinds].sort());
  assert.equal(none.job, 0);
});

// ---------- Denetleyici ----------

function fakeTimers() {
  let now = T0;
  let seq = 0;
  const q = new Map();
  return {
    now: () => now,
    set: (fn, ms) => {
      const id = ++seq;
      q.set(id, { at: now + ms, fn });
      return id;
    },
    clear: (id) => q.delete(id),
    pending: () => q.size,
    async tick(ms) {
      const end = now + ms;
      for (;;) {
        await flush();
        const due = [...q.entries()].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        q.delete(due[0]);
        now = Math.max(now, due[1].at);
        due[1].fn();
      }
      now = end;
      await flush();
    },
  };
}
const flush = async () => {
  for (let i = 0; i < 10; i++) await new Promise((r) => setImmediate(r));
};

function fakeAdapter(o = {}) {
  const calls = [];
  const ads = [];
  const a = {
    platform: o.platform ?? "ios",
    testRewardedId: TEST_ID,
    calls,
    ads,
    async gatherConsent(opts) {
      calls.push("gatherConsent");
      if (o.gatherFails) throw new Error("ağ yok");
      a.lastConsentOpts = opts;
      return o.consent ?? { canRequestAds: true, privacyOptionsRequired: false };
    },
    async getConsent() {
      calls.push("getConsent");
      return o.previous ?? { canRequestAds: false, privacyOptionsRequired: false };
    },
    async trackingState() {
      calls.push("trackingState");
      return o.att ?? "undetermined";
    },
    async requestTracking() {
      calls.push("requestTracking");
      return "denied";
    },
    async configure(cfg) {
      calls.push("configure");
      a.cfg = cfg;
    },
    async initialize() {
      calls.push("initialize");
      if (o.initFails) throw new Error("init");
    },
    async showPrivacyOptions() {
      calls.push("showPrivacyOptions");
      return a.next ?? { canRequestAds: true, privacyOptionsRequired: true };
    },
    createRewarded(unitId, opts, handlers) {
      const ad = { unitId, opts, handlers, loads: 0, shows: 0, destroyed: false, showFails: false };
      ad.handle = {
        load: () => {
          ad.loads++;
          calls.push("load");
        },
        show: () => {
          ad.shows++;
          return ad.showFails ? Promise.reject(new Error("x")) : Promise.resolve();
        },
        destroy: () => {
          ad.destroyed = true;
        },
      };
      ads.push(ad);
      return ad.handle;
    },
  };
  return a;
}

function setup(t, { adapter = fakeAdapter(), dev = true, iosUnit, androidUnit, ssv = false } = {}) {
  const sql = new DatabaseSync(":memory:");
  t.after(() => sql.isOpen && sql.close());
  const db = {
    execSync: (q) => sql.exec(q),
    getFirstSync: (q, ...a) => sql.prepare(q).get(...a),
    runSync: (q, ...a) => sql.prepare(q).run(...a),
  };
  openWorkshop(db, T0);
  const timers = fakeTimers();
  const events = [];
  let n = 0;
  const ctl = new AdsController({
    adapter,
    env: { dev, iosUnit, androidUnit },
    track: (e, p) => events.push([e, p?.placement]),
    now: timers.now,
    timers,
    nonce: () => "nonce-" + ++n,
    ssv,
  });
  const grants = [];
  const hooks = (extra = {}) => ({
    gate: (kind) => adGate({ ...initialGame(db) }, kind, timers.now(), 0),
    grant: (nonce, id) => {
      grants.push([nonce, id]);
      try {
        const r = grantReward(db, "ad", nonce, id, timers.now(), 0);
        return { ok: true, duplicate: r.duplicate, amount: r.amount };
      } catch (e) {
        return { ok: false, error: e.message };
      }
    },
    ...extra,
  });
  t.after(() => ctl.dispose());
  return { ctl, timers, adapter, events, grants, hooks, db };
}
const initialGame = (db) => read(db);
const boot = async (s) => {
  void s.ctl.start();
  await s.timers.tick(START_DELAY_MS + 10);
};

test("geliştirmede açılış sırası: UMP -> ATT -> yapılandırma -> initialize -> yükleme (test kimliğiyle)", async (t) => {
  const s = setup(t, { iosUnit: REAL_IOS });
  assert.equal(s.ctl.getSnapshot().phase, "starting");
  void s.ctl.start();
  await s.timers.tick(START_DELAY_MS - 100);
  assert.deepEqual(s.adapter.calls, [], "gecikme bitmeden hiçbir yerel çağrı yok");
  await s.timers.tick(200);
  assert.deepEqual(s.adapter.calls, ["gatherConsent", "trackingState", "requestTracking", "configure", "initialize", "load"]);
  assert.equal(s.adapter.cfg.maxContentRating, "PG");
  assert.equal(s.adapter.ads[0].unitId, TEST_ID);
  assert.deepEqual(s.adapter.ads[0].opts, {}, "SSV varsayılan kapalı: ek veri gönderilmez");
  s.adapter.ads[0].handlers.onLoaded();
  assert.equal(s.ctl.getSnapshot().phase, "ready");
});

test("ATT daha önce verildi/reddedildiyse tekrar sorulmaz; Android'de hiç sorulmaz", async (t) => {
  const denied = setup(t, { adapter: fakeAdapter({ att: "denied" }) });
  await boot(denied);
  assert.ok(!denied.adapter.calls.includes("requestTracking"));
  assert.equal(denied.adapter.ads.length, 1, "ATT reddi reklamı kapatmaz");
  const android = setup(t, { adapter: fakeAdapter({ platform: "android" }) });
  await boot(android);
  assert.ok(!android.adapter.calls.includes("trackingState") && !android.adapter.calls.includes("requestTracking"));
  assert.equal(android.adapter.ads.length, 1);
});

test("UMP onayı yoksa (canRequestAds=false) ne ATT ne SDK başlatılır; reklamlar kapalı", async (t) => {
  const s = setup(t, { adapter: fakeAdapter({ consent: { canRequestAds: false, privacyOptionsRequired: true } }) });
  await boot(s);
  assert.deepEqual(s.adapter.calls, ["gatherConsent"]);
  assert.deepEqual([s.ctl.getSnapshot().phase, s.ctl.getSnapshot().offReason, s.ctl.getSnapshot().privacyOptionsRequired], ["off", "no_consent", true]);
  const r = await s.ctl.show("coin", s.hooks());
  assert.equal(r.ok, false);
  assert.equal(r.reason, "unavailable");
  assert.equal(s.adapter.ads.length, 0);
});

test("onay formu hata verirse önceki oturumun durumu kullanılır", async (t) => {
  const ok = setup(t, { adapter: fakeAdapter({ gatherFails: true, previous: { canRequestAds: true, privacyOptionsRequired: false } }) });
  await boot(ok);
  assert.ok(ok.adapter.calls.includes("getConsent") && ok.adapter.calls.includes("initialize"));
  const no = setup(t, { adapter: fakeAdapter({ gatherFails: true }) });
  await boot(no);
  assert.equal(no.ctl.getSnapshot().offReason, "no_consent");
});

test("gizlilik seçeneklerinden onay geri alınınca reklamlar kapanır, verilince açılır", async (t) => {
  const adapter = fakeAdapter();
  const s = setup(t, { adapter });
  await boot(s);
  adapter.ads[0].handlers.onLoaded();
  adapter.next = { canRequestAds: false, privacyOptionsRequired: true };
  await s.ctl.openPrivacyOptions();
  assert.equal(s.ctl.getSnapshot().phase, "off");
  assert.ok(adapter.ads[0].destroyed);
  adapter.next = { canRequestAds: true, privacyOptionsRequired: true };
  await s.ctl.openPrivacyOptions();
  assert.equal(s.ctl.getSnapshot().phase, "loading");
  assert.equal(adapter.ads.length, 2);
});

test("üretimde kimlik yok: hiçbir yerel çağrı yapılmaz (onay, ATT, yükleme yok)", async (t) => {
  const s = setup(t, { dev: false });
  assert.deepEqual([s.ctl.getSnapshot().phase, s.ctl.getSnapshot().offReason], ["off", "no_unit"]);
  await boot(s);
  assert.deepEqual(s.adapter.calls, []);
  assert.equal((await s.ctl.show("coin", s.hooks())).reason, "unavailable");
  const live = setup(t, { dev: false, iosUnit: REAL_IOS });
  await boot(live);
  assert.equal(live.adapter.ads[0].unitId, REAL_IOS);
});

test("yerel modül yok (Expo Go / test): reklamlar kapalı, oyun etkilenmez", async (t) => {
  const s = setup(t, { adapter: null });
  assert.deepEqual([s.ctl.getSnapshot().phase, s.ctl.getSnapshot().offReason], ["off", "no_native"]);
  await boot(s);
  const r = await s.ctl.show("coin", s.hooks());
  assert.deepEqual([r.ok, r.reason], [false, "unavailable"]);
});

test("başlatma hatası (initialize) oyunu bozmaz, reklamlar kapanır", async (t) => {
  const s = setup(t, { adapter: fakeAdapter({ initFails: true }) });
  await boot(s);
  assert.deepEqual([s.ctl.getSnapshot().phase, s.ctl.getSnapshot().offReason], ["off", "init_failed"]);
});

test("yükleme hatasında üstel geri çekilme; sınırdan sonra durur, dokunuşla yeniden başlar", async (t) => {
  const s = setup(t);
  await boot(s);
  const { ads } = s.adapter;
  assert.equal(ads.length, 1);
  let waited = 0;
  for (let i = 0; i < MAX_LOAD_ATTEMPTS - 1; i++) {
    ads[i].handlers.onLoadError("no fill");
    assert.equal(ads.length, i + 1, "hemen yeniden denenmez");
    await s.timers.tick(backoffMs(i) - 1);
    assert.equal(ads.length, i + 1);
    await s.timers.tick(1);
    assert.equal(ads.length, i + 2, "geri çekilme süresi dolunca yeniden dener");
    waited += backoffMs(i);
  }
  assert.ok(waited > 0);
  ads[ads.length - 1].handlers.onLoadError("no fill");
  assert.equal(s.ctl.getSnapshot().failed, true);
  await s.timers.tick(10 * 60_000);
  assert.equal(ads.length, MAX_LOAD_ATTEMPTS, "sınırdan sonra otomatik deneme yok");
  const r = await s.ctl.show("coin", s.hooks());
  assert.deepEqual([r.ok, r.reason, r.message], [false, "not_ready", adText.loadFailed]);
  assert.equal(ads.length, MAX_LOAD_ATTEMPTS + 1, "dokunuş yeniden yüklemeyi başlatır");
  // Sık dokunuş yükleme fırtınası yapmaz.
  ads[ads.length - 1].handlers.onLoadError("no fill");
  await s.ctl.show("coin", s.hooks());
  assert.ok(NUDGE_MIN_MS > 0);
  assert.ok(ads.length <= MAX_LOAD_ATTEMPTS + 2);
  // Başarılı yükleme sayacı sıfırlar.
  await s.timers.tick(NUDGE_MIN_MS);
  const last = ads[ads.length - 1];
  last.handlers.onLoaded();
  assert.equal(s.ctl.getSnapshot().phase, "ready");
  assert.equal(s.ctl.getSnapshot().failed, false);
});

test("reklam hazır değilken net Türkçe ileti; ödül ve hak değişmez", async (t) => {
  const s = setup(t);
  assert.equal((await s.ctl.show("coin", s.hooks())).message, adText.starting);
  await boot(s);
  const r = await s.ctl.show("coin", s.hooks());
  assert.deepEqual([r.ok, r.reason, r.message], [false, "not_ready", adText.loading]);
  assert.deepEqual(s.grants, []);
});

test("ödül yalnız EARNED_REWARD ile; izlenmeden kapatma ödül vermez", async (t) => {
  const s = setup(t);
  await boot(s);
  const first = s.adapter.ads[0];
  first.handlers.onLoaded();
  const cash = () => initialGame(s.db).cash;
  const before = cash();
  const p = s.ctl.show("coin", s.hooks());
  await flush();
  assert.equal(first.shows, 1);
  assert.equal(s.ctl.getSnapshot().phase, "showing");
  first.handlers.onClosed(); // EARNED yok
  await s.timers.tick(CLOSE_GRACE_MS + 10);
  const r = await p;
  assert.deepEqual([r.ok, r.reason, r.message], [false, "dismissed", adText.dismissed]);
  assert.deepEqual(s.grants, []);
  assert.equal(cash(), before);
  assert.ok(first.destroyed);
  // Sonraki reklam otomatik önyüklenir.
  assert.equal(s.adapter.ads.length, 2);
  assert.equal(s.ctl.getSnapshot().phase, "loading");
  assert.deepEqual(s.events, [["ad_offer_start", "coin"], ["ad_offer_fail", "coin"]]);
});

test("EARNED_REWARD sonrası tek ödül; olay iki kez gelse bile çift ödül yok", async (t) => {
  const s = setup(t);
  await boot(s);
  const ad = s.adapter.ads[0];
  ad.handlers.onLoaded();
  const before = initialGame(s.db).cash;
  const p = s.ctl.show("coin", s.hooks());
  await flush();
  ad.handlers.onEarned();
  ad.handlers.onEarned();
  ad.handlers.onEarned();
  ad.handlers.onClosed();
  ad.handlers.onClosed();
  const r = await p;
  assert.deepEqual(r, { ok: true, amount: adRules.coin.amount * 20 });
  assert.equal(s.grants.length, 1);
  assert.deepEqual(s.grants[0], ["nonce-1", "ad:coin"]);
  assert.equal(initialGame(s.db).cash, before + adRules.coin.amount * 20);
  assert.deepEqual(s.events, [["ad_offer_start", "coin"], ["ad_offer_complete", "coin"]]);
  // Geç gelen olaylar yok sayılır.
  ad.handlers.onEarned();
  assert.equal(s.grants.length, 1);
  // Aynı nonce deftere ikinci kez yazılsa bile ödül vermez (idempotent defter).
  const again = grantReward(s.db, "ad", "nonce-1", "ad:coin", s.timers.now() + 1, 0);
  assert.equal(again.duplicate, true);
  assert.equal(initialGame(s.db).cash, before + adRules.coin.amount * 20);
});

test("EARNED_REWARD kapanıştan hemen sonra gelirse ödül yine verilir", async (t) => {
  const s = setup(t);
  await boot(s);
  const ad = s.adapter.ads[0];
  ad.handlers.onLoaded();
  const p = s.ctl.show("boost", s.hooks());
  await flush();
  ad.handlers.onClosed();
  await s.timers.tick(CLOSE_GRACE_MS - 500);
  ad.handlers.onEarned();
  const r = await p;
  assert.equal(r.ok, true);
  assert.equal(s.grants.length, 1);
  assert.ok(initialGame(s.db).rewards.boostUntil > T0);
});

test("gösterim hatası ödül vermez ve hak düşmez; hata sonrası yeniden yüklenir", async (t) => {
  const s = setup(t);
  await boot(s);
  const ad = s.adapter.ads[0];
  ad.handlers.onLoaded();
  ad.showFails = true;
  const r = await s.ctl.show("coin", s.hooks());
  assert.deepEqual([r.ok, r.reason, r.message], [false, "error", adText.showError]);
  assert.deepEqual(s.grants, []);
  assert.equal(initialGame(s.db).rewards.ads.coin, undefined);
  assert.equal(s.adapter.ads.length, 2);
  // ERROR olayı gösterim sırasında da aynı sonucu verir.
  const two = s.adapter.ads[1];
  two.handlers.onLoaded();
  const p = s.ctl.show("coin", s.hooks());
  await flush();
  two.handlers.onShowError("native");
  assert.equal((await p).reason, "error");
  assert.deepEqual(s.grants, []);
});

test("aynı anda tek reklam: ikinci show reddedilir, yerel show tek kez çağrılır", async (t) => {
  const s = setup(t);
  await boot(s);
  const ad = s.adapter.ads[0];
  ad.handlers.onLoaded();
  const p = s.ctl.show("coin", s.hooks());
  await flush();
  const second = await s.ctl.show("coin", s.hooks());
  assert.deepEqual([second.ok, second.reason, second.message], [false, "not_ready", adText.busy]);
  assert.equal(ad.shows, 1);
  ad.handlers.onEarned();
  ad.handlers.onClosed();
  assert.equal((await p).ok, true);
});

test("oyun kapısı reddederse reklam HİÇ gösterilmez (izlenip ödül verilmemesi yok)", async (t) => {
  const s = setup(t);
  await boot(s);
  const ad = s.adapter.ads[0];
  ad.handlers.onLoaded();
  const r = await s.ctl.show("double", s.hooks()); // giriş ödülü alınmadı
  assert.deepEqual([r.ok, r.reason, r.message], [false, "limit", adText.gate.login]);
  assert.equal(ad.shows, 0);
  assert.equal(s.ctl.getSnapshot().phase, "ready", "reklam hazır kalır");
  // Günlük sınır dolunca da gösterilmez.
  for (let i = 0; i < 2; i++) {
    await s.timers.tick(AD_MIN_GAP);
    const x = s.adapter.ads[s.adapter.ads.length - 1];
    x.handlers.onLoaded();
    const p = s.ctl.show("coin", s.hooks());
    await flush();
    x.handlers.onEarned();
    x.handlers.onClosed();
    assert.equal((await p).ok, true);
  }
  await s.timers.tick(AD_MIN_GAP);
  const y = s.adapter.ads[s.adapter.ads.length - 1];
  y.handlers.onLoaded();
  const denied = await s.ctl.show("coin", s.hooks());
  assert.deepEqual([denied.ok, denied.reason, denied.message], [false, "limit", adText.gate.kindCap]);
  assert.equal(y.shows, 0);
});

test("grant reddederse (yarış) sonuç hata olur, para eklenmez", async (t) => {
  const s = setup(t);
  await boot(s);
  const ad = s.adapter.ads[0];
  ad.handlers.onLoaded();
  const before = initialGame(s.db).cash;
  const p = s.ctl.show("coin", s.hooks({ grant: () => ({ ok: false, error: "Çok hızlı." }) }));
  await flush();
  ad.handlers.onEarned();
  ad.handlers.onClosed();
  const r = await p;
  assert.deepEqual([r.ok, r.reason, r.message], [false, "limit", "Çok hızlı."]);
  assert.equal(initialGame(s.db).cash, before);
  const dup = setup(t);
  await boot(dup);
  dup.adapter.ads[0].handlers.onLoaded();
  const q = dup.ctl.show("coin", dup.hooks({ grant: () => ({ ok: true, duplicate: true, amount: 0 }) }));
  await flush();
  dup.adapter.ads[0].handlers.onEarned();
  dup.adapter.ads[0].handlers.onClosed();
  assert.equal((await q).message, adText.duplicate);
});

test("bayat reklam gösterilmez: süre dolunca yenisi yüklenir", async (t) => {
  const s = setup(t);
  await boot(s);
  s.adapter.ads[0].handlers.onLoaded();
  await s.timers.tick(AD_TTL_MS + 1000);
  assert.equal(s.ctl.getSnapshot().phase, "loading");
  assert.ok(s.adapter.ads[0].destroyed);
  assert.equal(s.adapter.ads.length, 2);
});

test("CLOSED/ERROR hiç gelmezse güvenlik süresi gösterimi serbest bırakır", async (t) => {
  const s = setup(t);
  await boot(s);
  s.adapter.ads[0].handlers.onLoaded();
  const p = s.ctl.show("coin", s.hooks());
  await flush();
  await s.timers.tick(SHOW_WATCHDOG_MS + 10);
  assert.equal((await p).reason, "error");
  assert.notEqual(s.ctl.getSnapshot().phase, "showing");
});

test("SSV açıksa her reklam örneğine nonce özel veri olarak verilir", async (t) => {
  const s = setup(t, { ssv: true });
  await boot(s);
  assert.deepEqual(s.adapter.ads[0].opts, { customData: "nonce-1" });
});

test("yerel hatalar (createRewarded fırlatır) oyunu çökertmez", async (t) => {
  const adapter = fakeAdapter();
  adapter.createRewarded = () => {
    throw new Error("native");
  };
  const s = setup(t, { adapter });
  await boot(s);
  assert.equal(s.ctl.getSnapshot().phase, "loading");
  const r = await s.ctl.show("coin", s.hooks());
  assert.equal(r.ok, false);
});

// OTA denetleyicisi: sahte Updates modülü + sahte saat/zamanlayıcı ile (expo-updates yüklenmez).
import test from "node:test";
import assert from "node:assert/strict";
import { OtaController, makeOtaInfo, formatOtaInfo, onOtaStatus, CHECK_INTERVAL_MS, FIRST_CHECK_DELAY_MS } from "../src/ota/updates.ts";

function fake(over = {}) {
  const calls = { check: 0, fetch: 0, reload: 0 };
  const u = {
    isEnabled: true, channel: "production", runtimeVersion: "abc", updateId: null, isEmbeddedLaunch: true, isEmergencyLaunch: false,
    checkForUpdateAsync: async () => { calls.check++; return { isAvailable: true }; },
    fetchUpdateAsync: async () => { calls.fetch++; return { isNew: true }; },
    reloadAsync: async () => { calls.reload++; },
    ...over,
  };
  return { u, calls };
}
function harness(updatesOver, opts = {}) {
  const { u, calls } = fake(updatesOver);
  let t = 1_000_000;
  const timers = [];
  const events = [];
  const ctl = new OtaController({
    updates: u, now: () => t, dev: false, report: (s) => events.push(s),
    setTimer: (fn, ms) => { const h = { fn, ms, live: true }; timers.push(h); return h; },
    clearTimer: (h) => { h.live = false; },
    ...opts,
  });
  const fire = async () => { const h = timers.find((x) => x.live && x.ms === FIRST_CHECK_DELAY_MS); h.live = false; h.fn(); await new Promise((r) => setImmediate(r)); };
  return { ctl, calls, events, timers, fire, advance: (ms) => { t += ms; } };
}

test("dev'de ve devre dışıyken hiçbir şey yapılmaz", async () => {
  const a = harness({}, { dev: true });
  a.ctl.start(); await a.ctl.check();
  assert.equal(a.timers.length, 0); assert.equal(a.calls.check, 0); assert.deepEqual(a.events, []);
  const b = harness({ isEnabled: false });
  b.ctl.start(); await b.ctl.check();
  assert.equal(b.timers.length, 0); assert.equal(b.calls.check, 0);
});

test("açılıştan ~5 sn sonra kontrol; güncelleme indirilir, reload ÇAĞRILMAZ", async () => {
  const h = harness();
  h.ctl.start();
  assert.equal(h.calls.check, 0);
  assert.equal(h.timers[0].ms, 5000);
  await h.fire();
  assert.equal(h.calls.check, 1); assert.equal(h.calls.fetch, 1); assert.equal(h.calls.reload, 0);
  assert.deepEqual(h.events.map((e) => e.kind), ["checked", "downloaded"]);
});

test("güncelleme yoksa indirme yok, durum none", async () => {
  const h = harness({ checkForUpdateAsync: async () => ({ isAvailable: false }) });
  h.ctl.start(); await h.fire();
  assert.equal(h.calls.fetch, 0); assert.deepEqual(h.events.map((e) => e.kind), ["checked", "none"]);
});

test("6 saat kuralı: ön plan tetikleyicisi süre dolmadan kontrol etmez, dolunca eder", async () => {
  const h = harness();
  h.ctl.start(); await h.fire();
  await h.ctl.trigger();
  h.advance(CHECK_INTERVAL_MS - 1); await h.ctl.trigger();
  assert.equal(h.calls.check, 1);
  h.advance(2); await h.ctl.trigger();
  assert.equal(h.calls.check, 2);
  assert.equal(h.calls.reload, 0);
});

test("başlamadan tetikleme etkisiz; stop zamanlayıcıyı iptal eder", async () => {
  const h = harness();
  await h.ctl.trigger(); assert.equal(h.calls.check, 0);
  h.ctl.start(); h.ctl.stop();
  assert.equal(h.timers[0].live, false);
});

test("check hatası yutulur ve error bildirilir; fetch hatası da", async () => {
  const a = harness({ checkForUpdateAsync: async () => { throw Object.assign(new Error("x"), { code: "ERR_UPDATES_CHECK" }); } });
  a.ctl.start(); await a.fire();
  assert.deepEqual(a.events, [{ kind: "error", code: "ERR_UPDATES_CHECK" }]);
  const b = harness({ fetchUpdateAsync: async () => { throw new Error("ağ"); } });
  b.ctl.start(); await b.fire();
  assert.deepEqual(b.events.map((e) => e.kind), ["checked", "error"]);
  assert.equal(b.calls.reload, 0);
  // hata sonrası da 6 saat kuralı geçerli (fırtına yok)
  await b.ctl.trigger(); assert.equal(b.calls.check, 1);
});

test("zaman aşımı: asılı indirme error TIMEOUT olur", async () => {
  const h = harness({ fetchUpdateAsync: () => new Promise(() => {}) });
  h.ctl.start();
  const p = (async () => { await h.fire(); })();
  await p;
  const to = h.timers.find((x) => x.live && x.ms === 30000);
  assert.ok(to); to.fn(); await new Promise((r) => setImmediate(r));
  assert.deepEqual(h.events.at(-1), { kind: "error", code: "TIMEOUT" });
});

test("kurtarma açılışı (emergency) hemen bildirilir; dinleyici hatası akışı bozmaz; sonradan abone son durumu alır", () => {
  const { u } = fake({ isEmergencyLaunch: true });
  const got = [];
  const off1 = onOtaStatus(() => { throw new Error("dinleyici"); });
  const off2 = onOtaStatus((s) => got.push(s));
  new OtaController({ updates: u, dev: false, setTimer: () => ({}), clearTimer: () => {} }).start();
  assert.deepEqual(got, [{ kind: "emergency" }]);
  const late = [];
  const off3 = onOtaStatus((s) => late.push(s));
  assert.deepEqual(late, [{ kind: "emergency" }]);
  off1(); off2(); off3();
});

test("otaInfo: kısa 8 karakter, gömülü/kanal biçimi", () => {
  const i = makeOtaInfo({ channel: "testflight", runtimeVersion: "r1", updateId: "0123456789abcdef", isEmbeddedLaunch: false, isEmergencyLaunch: false });
  assert.equal(i.updateId, "01234567");
  assert.equal(formatOtaInfo(i), "kanal testflight · güncelleme 01234567");
  assert.equal(formatOtaInfo(makeOtaInfo({ channel: null, updateId: null, isEmbeddedLaunch: true })), "kanal - · gömülü");
  assert.equal(formatOtaInfo(makeOtaInfo(null)), "kanal - · gömülü");
});

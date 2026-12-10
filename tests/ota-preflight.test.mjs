// OTA preflight: kanal ve mağaza-build uyumu (parmak izi hesabı enjekte edilir); konfigürasyon sözleşmeleri.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, writeFileSync } from "node:fs";
import { evaluate, main, storeFingerprints, resolveFingerprint, appVersion } from "../scripts/ota-preflight.mjs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { withUpdatesChannel } from "../app.config.js";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const builds = { builds: [{ fingerprint: "aaa" }, "bbb"] };

test("evaluate: geçersiz kanal ve kirli ağaç reddedilir", () => {
  assert.equal(evaluate({ channel: "prod", dirty: false, fingerprint: "aaa", storeBuilds: builds }).ok, false);
  assert.match(evaluate({ channel: "staging", dirty: true, storeBuilds: builds }).errors[0], /temiz değil/);
  assert.equal(evaluate({ channel: "staging", dirty: false, storeBuilds: { builds: [] } }).ok, true);
});

test("evaluate: production/testflight parmak izi mağaza build'iyle eşleşmezse reddedilir", () => {
  for (const channel of ["production", "testflight"]) {
    const bad = evaluate({ channel, dirty: false, fingerprint: "zzz", storeBuilds: builds });
    assert.equal(bad.ok, false);
    assert.match(bad.errors[0], /native değişiklik: App Store build gerekir/);
    assert.equal(evaluate({ channel, dirty: false, fingerprint: "bbb", storeBuilds: builds }).ok, true);
  }
  assert.equal(evaluate({ channel: "production", dirty: false, fingerprint: "aaa", storeBuilds: { builds: [] } }).ok, false);
  assert.deepEqual(storeFingerprints({ builds: [{ x: 1 }, null, "q"] }), ["q"]);
});

test("main: enjekte edilen parmak izi ile uçtan uca ret/kabul (testler çalıştırılmaz)", async () => {
  const errs = [];
  const base = { err: (m) => errs.push(m), log: () => {}, dirty: () => false, storeBuilds: builds };
  assert.equal(await main(["--channel", "production", "--skip-checks"], { ...base, fingerprint: () => "zzz" }), 1);
  assert.match(errs[0], /App Store build gerekir/);
  assert.equal(await main(["--channel", "production", "--skip-checks"], { ...base, fingerprint: () => "aaa", runtime: () => "1.3.0", storeBuilds: { builds: [{ fingerprint: "aaa", version: "1.3.0" }] } }), 0);
  assert.equal(await main(["--channel", "staging", "--skip-checks"], { ...base, fingerprint: () => { throw new Error("staging'de hesaplanmamalı"); } }), 0);
  assert.equal(await main(["--channel", "x"], base), 1);
  const out = [];
  assert.equal(await main(["--print-fingerprint"], { ...base, log: (m) => out.push(m), fingerprint: () => "fp1" }), 0);
  assert.deepEqual(out, ["fp1"]);
});

test("evaluate: store kanalında runtime, store-builds sürümlerinde olmalı", () => {
  const sb = { builds: [{ fingerprint: "aaa", version: "1.3.0" }] };
  assert.equal(evaluate({ channel: "production", dirty: false, fingerprint: "aaa", storeBuilds: sb, runtime: "1.3.0" }).ok, true);
  assert.match(evaluate({ channel: "production", dirty: false, fingerprint: "aaa", storeBuilds: sb, runtime: "1.4.0" }).errors[0], /runtime/);
  // Sürümsüz kayıt runtime'ı kanıtlamaz; parmak izi başka sürümün kaydıyla eşleşse de reddedilir.
  assert.match(evaluate({ channel: "production", dirty: false, fingerprint: "bbb", storeBuilds: builds, runtime: "9.9.9" }).errors.join(), /fingerprint\+version/);
  const mixed = { builds: [{ fingerprint: "aaa", version: "1.3.0" }, { fingerprint: "ccc", version: "1.4.0" }] };
  assert.match(evaluate({ channel: "production", dirty: false, fingerprint: "aaa", storeBuilds: mixed, runtime: "1.4.0" }).errors.join(), /runtime/);
  assert.match(evaluate({ channel: "testflight", dirty: false, fingerprint: "bbb", storeBuilds: builds, runtime: null }).errors.join(), /okunamadı/);
  assert.equal(evaluate({ channel: "staging", dirty: false, runtime: null }).ok, true);
});

test("app.json runtimeVersion politikası appVersion", () => {
  assert.deepEqual(JSON.parse(read("../app.json")).expo.runtimeVersion, { policy: "appVersion" });
});

test("app.json/eas.json OTA sözleşmesi", () => {
  const app = JSON.parse(read("../app.json")).expo;
  assert.deepEqual(app.runtimeVersion, { policy: "appVersion" });
  assert.equal(app.updates.url, "https://u.expo.dev/00334c2f-6895-4b85-ad89-b19d25737094");
  assert.equal(app.updates.checkAutomatically, "NEVER");
  assert.equal(app.updates.fallbackToCacheTimeout, 0);
  assert.equal(app.updates.enabled, true);
  const b = JSON.parse(read("../eas.json")).build;
  assert.deepEqual(
    Object.fromEntries(["development", "preview", "production", "testflight", "testflight-local-creds"].map((k) => [k, b[k].channel])),
    { development: "staging", preview: "staging", production: "production", testflight: "testflight", "testflight-local-creds": "testflight" },
  );
});

test("withUpdatesChannel: değişken yoksa aynen; var ise başlık; fingerprint sürecinde eklenmez", () => {
  const cfg = { updates: { enabled: true } };
  assert.equal(withUpdatesChannel(cfg, {}, []), cfg);
  assert.equal(withUpdatesChannel(cfg, { EXPO_UPDATES_CHANNEL: "bogus" }, []), cfg);
  assert.equal(withUpdatesChannel(cfg, { EXPO_UPDATES_CHANNEL: "production" }, ["node", "/x/node_modules/@expo/fingerprint/build/ExpoConfigLoader.js"]), cfg);
  const out = withUpdatesChannel(cfg, { EXPO_UPDATES_CHANNEL: "testflight" }, ["node", "app"]);
  assert.equal(out.updates.requestHeaders["expo-channel-name"], "testflight");
  assert.equal(out.updates.enabled, true);
});

test("OTA kaynakları reloadAsync çağırmaz; workflow yalnız workflow_dispatch", () => {
  for (const f of ["../src/ota/updates.ts", "../src/ota/OtaProvider.tsx"]) assert.doesNotMatch(read(f).replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, ""), /reloadAsync/);
  const wf = read("../.github/workflows/eas-update.yml");
  const on = wf.split(/^jobs:/m)[0];
  assert.match(on, /workflow_dispatch:/); assert.doesNotMatch(on, /^\s*(push|pull_request|schedule):/m);
});

test("resolveFingerprint hatanın nedenini bildirir; appVersion yalnız metin sürüm kabul eder", async () => {
  const msgs = [];
  const fp = await resolveFingerprint("/x", async () => { throw new Error("Cannot find package '@expo/fingerprint'"); }, (m) => msgs.push(m));
  assert.equal(fp, null);
  assert.match(msgs[0], /Cannot find package/);
  const dir = mkdtempSync(join(tmpdir(), "ota-pf-"));
  writeFileSync(join(dir, "app.json"), '{"expo":{"version":1.0}}');
  assert.equal(appVersion(dir), null);
  writeFileSync(join(dir, "app.json"), '{"expo":{"version":"1.3.0"}}');
  assert.equal(appVersion(dir), "1.3.0");
});

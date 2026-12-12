// Build 13: sürüm/commit bilgisi, reklam test modu ve production profil sözleşmeleri.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { makeBuildInfo, formatBuildInfo } from "../src/buildInfoFormat.ts";
import { adsTestMode, resolveRewardedUnit } from "../src/monetization/ads/config.ts";
import appConfig, { withBuildInfo } from "../app.config.js";

const SHA = "0123456789abcdef0123456789abcdef01234567";
const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

test("sürüm bilgisi: biçim, kısa SHA ve eksik alanlar", () => {
  assert.equal(formatBuildInfo(makeBuildInfo({ version: "1.1.0", build: "13", commit: SHA })), "Sürüm 1.1.0 (13) · 0123456");
  assert.equal(formatBuildInfo(makeBuildInfo({})), "Sürüm - (-) · -");
  assert.equal(makeBuildInfo({ version: "1.1.0", build: "13", commit: "kötü<script>" }).commit, "-");
  assert.equal(makeBuildInfo({ version: "1.1.0\n<x>", build: "13" }).version, "1.1.0x");
});

test("app.config: damga/EAS SHA'sı extra.build.commit olur; yoksa yapılandırma aynen döner", () => {
  const base = { name: "X", extra: { a: 1 } };
  assert.equal(withBuildInfo(base, {}, () => undefined), base);
  assert.equal(withBuildInfo(base, { EAS_BUILD_GIT_COMMIT_HASH: "kötü" }, () => "kısa"), base);
  assert.deepEqual(withBuildInfo(base, {}, () => SHA).extra, { a: 1, build: { commit: SHA } });
  assert.equal(withBuildInfo({ name: "X" }, { EAS_BUILD_GIT_COMMIT_HASH: SHA.toUpperCase() }, () => undefined).extra.build.commit, SHA);
  assert.equal(JSON.stringify(base), '{"name":"X","extra":{"a":1}}', "girdi değiştirilmemeli");
  assert.equal(appConfig({ config: base }), base, "damga dosyası repoda yok: yerel yapılandırma değişmez");
});

test("damga dosyası depoya girmez; CI yazar (EAS arşivi izlenmeyen dosyayı da alır, .gitignore'a girmemeli)", () => {
  assert.equal(existsSync(new URL("../build-info.stamp.json", import.meta.url)), false);
  assert.doesNotMatch(read("../.gitignore"), /build-info/);
  const wf = read("../.github/workflows/eas-ios.yml");
  assert.match(wf, /build-info\.stamp\.json/);
  assert.match(wf, /scripts\/verify_ipa\.py/);
});

test("reklam test modu: yalnız doğrulanmış App Store (production) gerçek reklam gösterir", () => {
  const ios = (storeEnv, forceFlag = false) => adsTestMode({ platform: "ios", forceFlag, storeEnv });
  assert.equal(ios("production"), false);
  for (const e of ["sandbox", "xcode", null, undefined]) assert.equal(ios(e), true, String(e));
  assert.equal(ios("production", true), true, "forceFlag her zaman test");
  assert.equal(adsTestMode({ platform: "android", forceFlag: false, storeEnv: null }), false, "Android kuralı değişmedi");
  assert.equal(adsTestMode({ platform: "android", forceFlag: true, storeEnv: "production" }), true);
});

test("test modu gerçek birim kimliğini test birimiyle değiştirir; production modda gerçek birim kullanılır", () => {
  const real = "ca-app-pub-9601930001788206/4380354744";
  const base = { dev: false, platform: "ios", iosUnit: real, testId: "ca-app-pub-3940256099942544/1712485313" };
  assert.deepEqual(resolveRewardedUnit({ ...base, forceTest: true }), { enabled: true, unitId: base.testId, test: true });
  assert.deepEqual(resolveRewardedUnit({ ...base, forceTest: false }), { enabled: true, unitId: real, test: false });
});

test("production profili: gerçek AdMob kimlikleri var, test zorlaması yok (karar çalışma zamanında verilir)", () => {
  const eas = JSON.parse(read("../eas.json"));
  const env = eas.build.production.env;
  assert.match(env.ADMOB_IOS_APP_ID, /^ca-app-pub-\d{16}~\d{10}$/);
  assert.match(env.EXPO_PUBLIC_ADMOB_IOS_REWARDED, /^ca-app-pub-\d{16}\/\d{10}$/);
  assert.equal(env.EXPO_PUBLIC_ADMOB_FORCE_TEST, undefined);
  assert.equal(eas.build["production-local-creds"].extends, "production");
  assert.equal(eas.build["production-local-creds"].env, undefined);
});

test("AdsProvider: iOS'ta mağaza ortamı belli olmadan denetleyici kurulmaz; ortam okunamazsa test", () => {
  const src = read("../src/monetization/AdsProvider.tsx");
  const store = read("../src/monetization/store-environment.ts");
  assert.match(store, /getAppleStoreEnvironmentAsync/);
  assert.match(src, /detectStoreEnv\(\)/);
  assert.match(src, /adsTestMode\(\{ platform: PLATFORM, forceFlag: false, storeEnv \}\)/);
  assert.match(src, /forceTest === null \? null : makeController\(forceTest\)/);
  assert.match(store, /catch\(\(\) => null as StoreEnv\)/);
});

test("ayarlar ve açılış hata ekranı sürüm/build/commit gösterir", () => {
  assert.match(read("../app/ayarlar.tsx"), /testID="settings-build-info"[\s\S]*buildInfoText\(\)/);
  assert.match(read("../src/session.tsx"), /buildInfoText\(\)/);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { check } from "../scripts/check-admob-prod.mjs";

const eas = JSON.parse(readFileSync(new URL("../eas.json", import.meta.url), "utf8"));
const app = JSON.parse(readFileSync(new URL("../app.json", import.meta.url), "utf8"));
const clone = (x) => JSON.parse(JSON.stringify(x));

test("depodaki yapılandırma temiz (üretim ve TestFlight gerçek kimlik)", () => {
  assert.deepEqual(check(eas, app).errors, []);
});

test("test uygulama kimliği engellenir", () => {
  const e = clone(eas);
  e.build.production.env.ADMOB_IOS_APP_ID = "ca-app-pub-3940256099942544~1458002511";
  assert.ok(check(e, app).errors.some((m) => /test kimliği/.test(m)));
});

test("test ödüllü birim engellenir", () => {
  const e = clone(eas);
  e.build.production.env.EXPO_PUBLIC_ADMOB_IOS_REWARDED = "ca-app-pub-3940256099942544/1712485313";
  assert.ok(check(e, app).errors.some((m) => /ödüllü birim/.test(m)));
});

test("FORCE_TEST üretim profilinde engellenir", () => {
  const e = clone(eas);
  e.build.testflight.env = { EXPO_PUBLIC_ADMOB_FORCE_TEST: "1" };
  assert.ok(check(e, app).errors.some((m) => /FORCE_TEST/.test(m)));
});

test("kimlik eksikse engellenir", () => {
  const e = clone(eas);
  delete e.build.production.env;
  assert.ok(check(e, app).errors.length > 0);
});

import test from "node:test";
import assert from "node:assert/strict";
import { audienceChannel } from "../src/monetization/analytics/channel.ts";

test("analitik kanalı: App Store oyuncusu test/geliştirme oturumlarından ayrılır", () => {
  const ios = (storeEnv, ota = "production") => audienceChannel({ dev: false, platform: "ios", ota, storeEnv });
  assert.equal(ios("production"), "production");
  assert.equal(ios("sandbox"), "testflight");
  assert.equal(ios("xcode"), "testflight");
  assert.equal(ios(null), "unverified");
  assert.equal(ios(undefined), "unverified");
  assert.equal(ios("production", "staging"), "staging");
  assert.equal(audienceChannel({ dev: true, platform: "ios", ota: "production", storeEnv: "production" }), "staging");
  assert.equal(audienceChannel({ dev: false, platform: "android", ota: null, storeEnv: undefined }), "production");
});

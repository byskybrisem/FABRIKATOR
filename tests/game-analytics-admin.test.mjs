import { createHash } from "node:crypto";
import { once } from "node:events";
import assert from "node:assert/strict";
import test from "node:test";
import { adminServer } from "../admin/server.mjs";
import { readFilters, reporter } from "../admin/reports.mjs";
import { parseAppleSales } from "../admin/monetization.mjs";
import { committedFacts, reachedMilestones } from "../src/monetization/analytics/gameplay.ts";
import { initial } from "../src/workshop.ts";
import { withFirebaseTelemetry } from "../app.config.js";

test("native Firebase changes require explicit iOS file configuration", () => {
  const original = { ios: { bundleIdentifier: "com.fabrikator.oyun" }, extra: { build: { commit: "example" } } };
  assert.equal(withFirebaseTelemetry(original, {}), original);
  const configured = withFirebaseTelemetry(original, { FABRIKATOR_FIREBASE_IOS_PLIST: "GoogleService-Info.plist" });
  assert.equal(configured.ios.googleServicesFile, "GoogleService-Info.plist");
  assert.equal(configured.ios.bundleIdentifier, original.ios.bundleIdentifier);
  assert.equal(configured.extra.gameTelemetry, true);
  assert.ok(configured.ios.privacyManifests.NSPrivacyCollectedDataTypes.some((item) =>
    item.NSPrivacyCollectedDataType === "NSPrivacyCollectedDataTypePurchaseHistory" && !item.NSPrivacyCollectedDataTypeTracking));
  assert.deepEqual(configured.extra.build, original.extra.build);
  assert.equal(configured.android, undefined);
});

test("economy analytics preserves committed cents, suppresses opening balances and detects transitions", () => {
  assert.deepEqual(committedFacts({ kind: "plantBuy", movement: -900, balance: 1100 }), {
    action: "factory_built", cash: { direction: "cash_out", params: { category: "plantBuy", cash_minor: 900, balance_minor: 1100 } },
  });
  assert.equal(committedFacts({ kind: "opening", movement: 500 }).cash, undefined);
  assert.equal(committedFacts({ kind: "untrusted free text", movement: 100 }).cash.params.category, "other");
  const before = initial(Date.UTC(2026, 0, 1));
  const after = { ...before, sold: 10 };
  assert.deepEqual(reachedMilestones(before, after), ["onboarding_production", "tutorial_complete"]);
  assert.deepEqual(reachedMilestones(after, after), []);
});

test("report filters reject bad dates, broad ranges and unrecognized versions", () => {
  const now = Date.UTC(2026, 11, 5);
  const parse = (query) => readFilters(new URLSearchParams(query), now);
  assert.deepEqual(parse("version=1.1.0"), { start: "2026-10-22", end: "2026-12-05", version: "1.1.0" });
  for (const input of ["end=2026-02-30", "end=2026-12-06", "start=2026-01-01", "version=next"]) {
    assert.throws(() => parse(input), /tarih aralığı/);
  }
});

test("Apple report selects app, product, first downloads and separates refunds and currencies", () => {
  const report = [
    ["SKU", "Parent Identifier", "Apple Identifier", "Units", "Developer Proceeds", "Currency of Proceeds", "Product Type Identifier"],
    ["game", "", "12", "3", "0", "USD", "1F"],
    ["game", "", "12", "2", "0", "USD", "3"],
    ["known", "game", "99", "2", "1.25", "USD", "IA9"],
    ["known", "game", "99", "-1", "1.25", "USD", "IA9"],
    ["known", "12", "99", "1", "3", "EUR", "IA9"],
    ["known", "another", "99", "5", "3", "EUR", "IA9"],
    ["unrelated", "game", "99", "11", "3", "EUR", "IA9"],
  ].map((cells) => cells.join("\t")).join("\n");
  assert.deepEqual(parseAppleSales(report, "game", new Set(["known"]), "12"), {
    installs: 3,
    proceeds: [{ currency: "USD", netUnits: 1, amount: 1.25 }, { currency: "EUR", netUnits: 1, amount: 3 }],
  });
});

test("panel rejects unauthenticated reports and marks missing providers without synthetic data", async (t) => {
  const password = "test-only-long-password-for-local-integration";
  const hash = createHash("sha256").update(password).digest("hex");
  const server = adminServer({ ADMIN_PASSWORD_SHA256: hash }, reporter({}));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = "http://127.0.0.1:" + server.address().port;
  const unauthenticated = await fetch(base + "/api/reports");
  assert.equal(unauthenticated.status, 401);
  assert.equal(unauthenticated.headers.get("cache-control"), "no-store");
  const login = (input, headers = {}) => fetch(base + "/api/login", {
    method: "POST", headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify({ password: input }),
  });
  const wrong = await login("wrong");
  assert.equal(wrong.status, 401);
  assert.equal(wrong.headers.get("set-cookie"), null);
  const external = await login(password, { "Sec-Fetch-Site": "cross-site" });
  assert.equal(external.status, 403);
  const accepted = await login(password);
  assert.equal(accepted.status, 200);
  const cookie = accepted.headers.get("set-cookie");
  assert.match(cookie, /HttpOnly; SameSite=Strict; Secure/);
  const headers = { Cookie: cookie.split(";")[0] };
  const badDate = await fetch(base + "/api/reports?start=bad", { headers });
  assert.equal(badDate.status, 400);
  const report = await fetch(base + "/api/reports", { headers });
  assert.equal(report.status, 200);
  assert.ok(Object.values((await report.json()).sources).every((source) => source.state === "missing" && !("data" in source)));
  assert.equal((await fetch(base + "/api/reports", { headers: { Cookie: headers.Cookie + "x" } })).status, 401);
  assert.equal((await fetch(base + "/api/logout", { method: "POST", headers })).status, 200);
  assert.equal((await fetch(base + "/api/reports", { headers })).status, 401);
});

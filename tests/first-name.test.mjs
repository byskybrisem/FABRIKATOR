import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_PREFS, found, parsePrefs } from "../src/prefsModel.ts";

test("isim: eski kayıtta kurulan şirket adlandırılmış sayılır, yeni oyuncu sayılmaz", () => {
  assert.equal(parsePrefs(JSON.stringify({ founded: true, companyName: "Demir" })).named, true);
  assert.equal(parsePrefs(JSON.stringify({ founded: false })).named, false);
  assert.equal(parsePrefs(null).named, false);
});

test("isim: Hemen oyna adı sormaz, sonra sorulur; seçilen ad kalıcıdır", () => {
  const quick = { ...found(DEFAULT_PREFS, "", "gear", 0, "Atölye A.Ş."), named: false };
  assert.equal(quick.companyName, "Atölye A.Ş.");
  assert.equal(parsePrefs(JSON.stringify(quick)).named, false);
  const named = parsePrefs(JSON.stringify({ ...quick, companyName: "Kurt Mobilya", named: true }));
  assert.deepEqual([named.companyName, named.named], ["Kurt Mobilya", true]);
  assert.equal(found(DEFAULT_PREFS, "Form", "gear", 0, "x").named, true);
});

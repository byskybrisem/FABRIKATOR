// İş akışlarındaki satır içi `node -e '...'` betikleri kabukta tek tırnak içindedir.
// Betikte kesme işareti olursa (ör. Türkçe ek: "commit'i") kabuk bloğu orada keser ve
// node yarım betikle sözdizimi hatası verir (EAS iOS #28: build bitti, doğrulama atlandı).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import vm from "node:vm";

const dir = new URL("../.github/workflows/", import.meta.url);

test("iş akışı: her node -e betiği kabuğun gördüğü hâliyle derlenir", () => {
  let count = 0;
  for (const name of readdirSync(dir).filter((f) => /\.ya?ml$/.test(f))) {
    const text = readFileSync(new URL(name, dir), "utf8");
    // Kabuk semantiği: tek tırnaklı dize ilk kesme işaretinde biter.
    for (const m of text.matchAll(/node -e '([^']*)'/g)) {
      count++;
      assert.doesNotThrow(() => new vm.Script(m[1]), `${name}: node -e betiği yarım kalıyor (içinde ' var mı?)\n${m[1].slice(0, 200)}`);
    }
  }
  assert.ok(count >= 2, "eas-ios.yml içindeki node -e betikleri bulunamadı");
});

test("EAS iOS: submit, göndermeden önce verilen build'in .ipa'sını doğrular", () => {
  const wf = readFileSync(new URL("eas-ios.yml", dir), "utf8");
  const submit = wf.slice(wf.indexOf("- name: TestFlight'a gönder"));
  const verify = submit.indexOf("scripts/verify_ipa.py");
  const send = submit.indexOf("eas submit");
  assert.ok(verify > 0 && send > verify, "verify_ipa.py eas submit'ten önce çalışmalı");
  assert.match(submit, /eas build:view "\$BUILD_ID" --json/);
  assert.doesNotMatch(submit, /eas submit[^\n]*--latest/);
});

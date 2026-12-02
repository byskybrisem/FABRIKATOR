// Metin sözlüğü: sistem emojisi yok, parametreli üretim metinleri doğru biçimleniyor.
import test from "node:test";
import assert from "node:assert/strict";
import { t } from "../src/i18n/index.ts";

const PICTOGRAPH = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2B55}]/u;

function* strings(node, path = "t") {
  if (typeof node === "string") yield [path, node];
  else if (typeof node === "function") {
    // Parametreli metinler boş argümanlarla da çağrılabilmeli (hata vermemeli).
    yield [path, String(node("1", 1, 1, "x", "x", "x"))];
  } else if (node && typeof node === "object") {
    for (const [k, v] of Object.entries(node)) yield* strings(v, path + "." + k);
  }
}

test("sözlükte sistem emojisi ve pictograph yok", () => {
  const bad = [];
  for (const [path, s] of strings(t)) if (PICTOGRAPH.test(s)) bad.push(path);
  assert.deepEqual(bad, []);
});

test("üretim metinleri parametrelerle doğru birleşir", () => {
  assert.equal(t.production.capacity(3, 2), "Kapasite: çevrimde 3 adet · Şu an en çok 2 parti");
  assert.equal(t.production.lineBusy("00:05"), "Hat dolu · 00:05");
  assert.equal(t.production.stocked(4), "Depoda 4 partilik malzeme var");
  assert.equal(t.production.saleLine(12, "₺50"), "Satış geliri (12 × ₺50)");
  assert.equal(t.production.produce(10, "Sandalye"), "10 Sandalye üret");
  assert.equal(t.production.needA11y("Tahta", 2, 1), "Tahta: 2 gerekli, stokta 1");
  assert.equal(t.milestones.claimedToast, "Ödül alındı");
});

test("mağaza karşılaştırma metinleri 'Planlanıyor' anahtarını kullanır", () => {
  assert.equal(t.store.planned, "Planlanıyor");
  assert.equal(t.store.monthly, "Aylık VIP");
});

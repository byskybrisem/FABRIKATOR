// Görsel varlık sözleşmesi: kodda require edilen her sanat dosyası var ve mobil boyut bütçesinde.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync, existsSync } from "node:fs";

const root = new URL("../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
const refs = (src, base) => [...src.matchAll(/require\("([^"]+\.(?:webp|png|jpg))"\)/g)].map((m) => new URL(m[1], new URL(base, root)));

test("art.tsx ve ürün görselleri: her dosya var ve küçük", () => {
  const files = [...refs(read("src/design/art.tsx"), "src/design/"), ...refs(read("src/design/components.tsx"), "src/design/"), ...refs(read("src/design/MainMenu.tsx"), "src/design/")];
  assert.ok(files.length >= 6 + 4 + 8 + 19 + 1, "beklenen görsel sayısı");
  for (const f of files) {
    assert.ok(existsSync(f), "eksik: " + f.pathname);
    const kb = statSync(f).size / 1024;
    assert.ok(kb < 400, f.pathname + " çok büyük: " + Math.round(kb) + " KB");
  }
});

test("ürün görselleri toplamı mobil bütçeyi aşmaz", () => {
  let total = 0;
  for (const f of refs(read("src/design/components.tsx"), "src/design/")) total += statSync(f).size;
  assert.ok(total < 1_200_000, "ürün görselleri toplamı " + Math.round(total / 1024) + " KB");
});

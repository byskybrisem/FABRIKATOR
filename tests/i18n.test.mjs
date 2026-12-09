import test from "node:test";
import assert from "node:assert/strict";
import { LANGUAGES, LANG_CODES, SOURCE_LANGUAGE } from "../src/i18n/languages.ts";
import { translate, setLanguage, getLanguage, resolveLanguage, intlLocale, subscribeLanguage } from "../src/i18n/core.ts";

/** İç içe JSON'u "a.b.c" anahtarlarına açar. */
function flat(obj, prefix = "") {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === "object" ? flat(v, prefix + k + ".") : [prefix + k],
  );
}
/** Çoğul eki (_one/_other…) ve ad alanını atıp anahtar kökünü verir. */
const root = (k) => k.replace(/_(zero|one|two|few|many|other)$/, "");

test("her dilde kaynak dilin bütün anahtarları var, fazla anahtar yok", () => {
  const src = LANGUAGES[SOURCE_LANGUAGE].resources;
  for (const code of LANG_CODES) {
    if (code === SOURCE_LANGUAGE) continue;
    for (const ns of Object.keys(src)) {
      const want = new Set(flat(src[ns]).map(root));
      const got = new Set(flat(LANGUAGES[code].resources[ns] ?? {}).map(root));
      assert.deepEqual([...want].filter((k) => !got.has(k)), [], `${code}/${ns}: eksik anahtar`);
      assert.deepEqual([...got].filter((k) => !want.has(k)), [], `${code}/${ns}: fazla anahtar`);
    }
  }
});

test("her dilde {{değişken}} adları kaynakla aynı", () => {
  const vars = (s) => [...String(s).matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]).sort();
  const get = (o, path) => path.split(".").reduce((a, k) => a?.[k], o);
  const src = LANGUAGES[SOURCE_LANGUAGE].resources;
  for (const code of LANG_CODES)
    for (const ns of Object.keys(src))
      for (const k of flat(src[ns]))
        assert.deepEqual(vars(get(LANGUAGES[code].resources[ns], k)), vars(get(src[ns], k)), `${code}/${ns}.${k}`);
});

test("varsayılan dil Türkçe; çeviri çağrı anında etkin dile göre", () => {
  assert.equal(getLanguage(), "tr");
  assert.equal(translate("units.million"), "Mn");
  setLanguage("en");
  try {
    assert.equal(translate("units.million"), "M");
    assert.equal(translate("lang.current", { name: "English" }), "Current: English");
    assert.equal(intlLocale(), "en-US");
  } finally {
    setLanguage("tr");
  }
  assert.equal(translate("units.million"), "Mn");
});

test("eksik anahtar anahtarın kendisini döndürür", () => {
  assert.equal(translate("yok.boyle.bir.anahtar"), "yok.boyle.bir.anahtar");
});

test("dil değişimi dinleyicileri haberdar eder", () => {
  let n = 0;
  const off = subscribeLanguage(() => n++);
  setLanguage("en");
  setLanguage("en");
  setLanguage("tr");
  off();
  setLanguage("en");
  setLanguage("tr");
  assert.equal(n, 2);
});

test("açılış dili: açık tercih > cihaz dili > İngilizce", () => {
  assert.equal(resolveLanguage("tr", ["en-US"]), "tr");
  assert.equal(resolveLanguage("en", ["tr-TR"]), "en");
  assert.equal(resolveLanguage("auto", ["tr-TR", "en-US"]), "tr");
  assert.equal(resolveLanguage("auto", ["de-DE", "tr"]), "tr");
  assert.equal(resolveLanguage("auto", ["en-GB"]), "en");
  assert.equal(resolveLanguage("auto", ["de-DE"]), "en");
  assert.equal(resolveLanguage("auto", []), "en");
  assert.equal(resolveLanguage("bozuk", ["fr"]), "en");
  assert.equal(resolveLanguage(undefined, ["tr_TR"]), "tr");
});

test("tercih modeli: dil alanı varsayılan auto, bozuk değer auto'ya düşer", async () => {
  const { parsePrefs, DEFAULT_PREFS } = await import("../src/prefsModel.ts");
  assert.equal(DEFAULT_PREFS.language, "auto");
  assert.equal(parsePrefs(null).language, "auto");
  assert.equal(parsePrefs(JSON.stringify({ language: "en" })).language, "en");
  assert.equal(parsePrefs(JSON.stringify({ language: "tr" })).language, "tr");
  assert.equal(parsePrefs(JSON.stringify({ language: "xx" })).language, "auto");
  assert.equal(parsePrefs(JSON.stringify({ language: 5 })).language, "auto");
});

test("sayı ve süre biçimleri dile uyar; para simgesi ₺ kalır", async () => {
  const f = await import("../src/design/format.ts");
  try {
    setLanguage("tr");
    assert.equal(f.money(15_000_000), "₺150.000");
    assert.equal(f.money(45_050), "₺450,5");
    assert.equal(f.moneyShort(125_000_000), "₺1,25 Mn");
    assert.equal(f.moneyDelta(-120_000), "−₺1.200");
    assert.equal(f.count(1250), "1.250");
    assert.equal(f.percent(0.25), "%25");
    assert.equal(f.duration(125_000), "2 dk 05 sn");
    setLanguage("en");
    assert.equal(f.money(15_000_000), "₺150,000");
    assert.equal(f.money(45_050), "₺450.5");
    assert.equal(f.moneyShort(125_000_000), "₺1.25 M");
    assert.equal(f.moneyDelta(-120_000), "−₺1,200");
    assert.equal(f.count(1250), "1,250");
    assert.equal(f.percent(0.25), "25%");
    assert.equal(f.duration(125_000), "2 m 05 s");
    assert.equal(f.duration(3_840_000), "1 h 04 m");
    assert.equal(f.clock(125_000), "02:05");
  } finally {
    setLanguage("tr");
  }
});

test("büyük harf dönüşümü dile uyar (İngilizce 'i' → 'I', Türkçe 'i' → 'İ')", () => {
  try {
    setLanguage("tr");
    assert.equal("fabrika işi".toLocaleUpperCase(intlLocale()), "FABRİKA İŞİ");
    setLanguage("en");
    assert.equal("fabrika is".toLocaleUpperCase(intlLocale()), "FABRIKA IS");
  } finally {
    setLanguage("tr");
  }
});

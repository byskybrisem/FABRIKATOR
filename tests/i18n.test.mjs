import test from "node:test";
import assert from "node:assert/strict";
import { LANGUAGES, LANG_CODES, SOURCE_LANGUAGE, PARAMS } from "../src/i18n/languages.ts";
import { isCurrent } from "../scripts/i18n/lib.mjs";
import { translate, setLanguage, getLanguage, resolveLanguage, intlLocale, subscribeLanguage } from "../src/i18n/core.ts";

/**
 * Henüz çevrilmemiş ad alanları (dil → ad alanları). Çeviri bitince buradan silinir; eksik ad alanı
 * çalışma zamanında kaynak dile (tr) düşer. Liste boşalınca denetim tamamen sıkılaşır.
 */
const PENDING = {};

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
      if (PENDING[code]?.includes(ns)) continue;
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
      for (const k of PENDING[code]?.includes(ns) ? [] : flat(src[ns]))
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

test("strings.generated.ts kaynak JSON'larla güncel (npm run i18n:types)", () => {
  assert.ok(isCurrent(), "npm run i18n:types çalıştır");
});

test("parametreli iletiler: _params.json ile metindeki {{değişken}} adları uyuşur", () => {
  const src = LANGUAGES[SOURCE_LANGUAGE].resources;
  const get = (o, path) => path.split(".").reduce((a, k) => a?.[k], o);
  for (const [full, spec] of Object.entries(PARAMS)) {
    const ns = full.slice(0, full.indexOf("."));
    const path = full.slice(ns.length + 1);
    const names = spec.map((p) => p.split(":")[0]).sort();
    assert.equal(new Set(names).size, names.length, full + ": yinelenen parametre");
    const text = get(src[ns], path);
    if (typeof text !== "string") continue; // koşullu ileti: overrides.ts alt anahtarları seçer
    const used = [...new Set([...text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]))].sort();
    assert.deepEqual(used, names, full);
  }
});

test("koşullu iletilerin alt anahtarları kaynakta var ve değişkenleri parametrelerle uyumlu", async () => {
  const { overrides } = await import("../src/i18n/overrides.ts");
  for (const full of Object.keys(overrides)) assert.ok(PARAMS[full], full + ": _params.json'da yok");
  setLanguage("tr");
  assert.equal(translate("ui:net.item.sellBtnNone"), "Sat");
});

test("t / activities / corpGroup / corpOps: kaynak dilde eski metinlerle aynı çıktı (örnekler)", async () => {
  const { t } = await import("../src/i18n/index.ts");
  const { corpGroup } = await import("../src/i18n/corpGroup.ts");
  const { activities } = await import("../src/i18n/activities.ts");
  setLanguage("tr");
  assert.equal(t.brand, "FABRİKATÖR");
  assert.equal(t.common.level(3), "Seviye 3");
  assert.equal(t.menu.saveFound("Demir", 12), "Demir · Gün 12");
  assert.equal(t.net.item.trend(5), "+%5 bugün");
  assert.equal(t.net.item.trend(-5), "−%5 bugün");
  assert.equal(t.net.item.sellBtn(0), "Sat");
  assert.equal(t.net.item.sellBtn(4), "4 adet sat");
  assert.equal(t.net.supply.stockSub(0, 70), "Kalite 70");
  assert.equal(t.net.supply.stockSub(3, 70), "Kalite 70 · 3 ayrıldı");
  assert.equal(corpGroup.notice.crisisBody(null), "Kurumsal giderler nakitle karşılanamıyor.");
  assert.equal(corpGroup.notice.crisisBody(4), "Nakitiniz yalnız 4 dönemlik sabit gideri karşılıyor.");
  assert.equal(corpGroup.rivals.stakePct(12.5), "%12,5");
  assert.equal(activities.notice.fairResultBody(2, 5, ""), "2/5. sıra");
  assert.equal(activities.notice.fairResultBody(2, 5, "₺10"), "2/5. sıra · ödül ₺10");
  assert.deepEqual(Object.keys(t.menu.emblems), ["gear", "factory", "crate", "machine", "energy", "crown"]);
  assert.deepEqual({ ...t.menu.emblems }.gear, "Dişli");
});

test("İngilizce: çeviriler etkin, çoğul biçimleri doğru, koşullu iletiler çalışır", async () => {
  const { t } = await import("../src/i18n/index.ts");
  const { corpGroup } = await import("../src/i18n/corpGroup.ts");
  const { activities } = await import("../src/i18n/activities.ts");
  const { corpOps } = await import("../src/i18n/corpOps.ts");
  setLanguage("en");
  try {
    assert.equal(t.brand, "FABRİKATÖR");
    assert.notEqual(t.menu.start, "Şirketi kur ve başla");
    assert.equal(activities.market.lifeVal(1), "1 batch");
    assert.equal(activities.market.lifeVal(3), "3 batches");
    assert.match(t.net.item.trend(5), /^\+5%|5%/);
    assert.equal(t.net.item.sellBtn(0).length > 0, true);
    assert.match(corpGroup.rivals.stakePct(12.5), /^12\.5%$/);
    assert.equal(corpOps.common.periods(1), "1 period");
    assert.equal(corpOps.common.periods(3), "3 periods");
    assert.doesNotMatch(JSON.stringify(corpOps.common.periods(1)), /[çğışöü]/);
  } finally {
    setLanguage("tr");
  }
});

test("içerik adları: veri tablosundaki Türkçe kaynak = tr JSON; İngilizce dile geçince adlar değişir", async () => {
  const { RECIPES, RAW, MACHINES, branchIds, branchNames } = await import("../src/production/data.ts");
  const trNames = LANGUAGES.tr.resources.names;
  for (const row of RECIPES) assert.equal(trNames.recipe[row[0]].name, row[1], "tarif " + row[0]);
  for (const row of RAW) assert.equal(trNames.raw[row[0]].name, row[1], "ham madde " + row[0]);
  for (const row of MACHINES) assert.equal(trNames.machine[row[0]].name, row[2], "makine " + row[0]);
  setLanguage("tr");
  const trFood = branchNames.food;
  assert.equal(trFood, "Gıda");
  setLanguage("en");
  try {
    assert.equal(branchNames.food, "Food");
    assert.deepEqual(Object.keys(branchNames), branchIds);
  } finally {
    setLanguage("tr");
  }
});

test("çeviri değerlerinde Türkçe kalıntı yok (özel adlar ve marka hariç)", () => {
  const TRCH = /[çğıöşüÇĞİÖŞÜ]/;
  const allowed = [/FABRİKATÖR/, /Fabrikatör/, /\.name$/, /\.legal\./];
  const bad = [];
  for (const code of LANG_CODES) {
    if (code === SOURCE_LANGUAGE) continue;
    for (const [ns, tree] of Object.entries(LANGUAGES[code].resources))
      (function walk(o, p) {
        if (typeof o === "string") {
          if (TRCH.test(o) && !allowed.some((r) => r.test(o) || r.test(p))) bad.push(code + "/" + ns + p);
        } else if (o && typeof o === "object") for (const k of Object.keys(o)) walk(o[k], p + "." + k);
      })(tree, "");
  }
  assert.deepEqual(bad, []);
});

test("modül düzeyinde çevrilmiş metin yakalanmaz (dil değişince eskirdi)", async () => {
  const { findCaptures } = await import("../scripts/i18n/check-captures.mjs");
  assert.deepEqual(findCaptures(), []);
});

test("bozuk kayıtlı dil (miras alınan özellik adı) geçerli dil sayılmaz", async () => {
  const { isLangCode } = await import("../src/i18n/languages.ts");
  for (const bad of ["toString", "constructor", "__proto__", "hasOwnProperty", "xx", "", 5, null]) assert.equal(isLangCode(bad), false, String(bad));
  assert.equal(isLangCode("tr"), true);
  assert.equal(resolveLanguage("toString", ["tr-TR"]), "tr");
});

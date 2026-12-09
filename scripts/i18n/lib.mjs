// Çeviri tipleri üreticisi: kaynak dil (tr) JSON'ları + `_params*.json` / `_types*.json`
// → `src/i18n/generated/<adAlanı>.ts`. `npm run i18n:types [adAlanı…]` ile yenilenir;
// testle güncelliği denetlenir. Ad alanı başına ayrı dosya, paralel çalışmada çakışmayı önler.
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
export const SRC_DIR = path.join(root, "src/i18n/locales/tr");
export const OUT_DIR = path.join(root, "src/i18n/generated");

const readJson = (f) => JSON.parse(fs.readFileSync(path.join(SRC_DIR, f), "utf8"));
const pascal = (s) => s[0].toUpperCase() + s.slice(1);

/** `_params.json` ve `_params.<ad>.json` dosyalarının birleşimi (parametreli iletilerin argüman sırası). */
export function readParams() {
  const out = {};
  for (const f of fs.readdirSync(SRC_DIR).filter((x) => /^_params(\..+)?\.json$/.test(x))) Object.assign(out, readJson(f));
  return out;
}
function readRecords() {
  const out = {};
  for (const f of fs.readdirSync(SRC_DIR).filter((x) => /^_types(\..+)?\.json$/.test(x))) Object.assign(out, readJson(f).records ?? {});
  return out;
}
export const namespaces = () =>
  fs
    .readdirSync(SRC_DIR)
    .filter((f) => f.endsWith(".json") && !f.startsWith("_"))
    .map((f) => f.slice(0, -5))
    .sort();

function toType(node, ns, p, params, ind, records) {
  const pad = "  ".repeat(ind);
  // Anahtarı koddan dinamik gelen sözlükler: rastgele anahtarla da indekslenebilir.
  const rec = records[ns + "." + p];
  if (rec !== undefined) return "Record<string, " + rec + ">";
  if (typeof node === "string") {
    const spec = params[ns + "." + p];
    return spec ? "(" + spec.map((s) => s.split(":")[0] + ": " + s.slice(s.indexOf(":") + 1)).join(", ") + ") => string" : "string";
  }
  if (Array.isArray(node)) return "readonly string[]";
  const lines = [];
  const keys = Object.keys(node);
  // JSON'da düz metni olmayan (koşullu) parametreli yapraklar da tipe girer.
  const prefix = ns + "." + (p ? p + "." : "");
  for (const k of Object.keys(params))
    if (k.startsWith(prefix) && !k.slice(prefix.length).includes(".") && !keys.includes(k.slice(prefix.length))) keys.push(k.slice(prefix.length));
  for (const k of keys) {
    const sub = p ? p + "." + k : k;
    const child = k in node ? node[k] : "";
    lines.push(pad + "  " + JSON.stringify(k) + ": " + toType(child, ns, sub, params, ind + 1, records) + ";");
  }
  return "{\n" + lines.join("\n") + "\n" + pad + "}";
}

export function generateFor(ns) {
  const out =
    "// OTOMATİK ÜRETİLDİ: `npm run i18n:types " + ns + "` (scripts/i18n/gen-types.mjs). Elle düzenleme.\n" +
    "// Kaynak: src/i18n/locales/tr/" + ns + ".json ve _params*.json.\n\n" +
    "export type " + pascal(ns) + "Strings = " + toType(readJson(ns + ".json"), ns, "", readParams(), 0, readRecords()) + ";\n";
  return out;
}

export function writeTypes(only) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  for (const ns of only?.length ? only : namespaces()) fs.writeFileSync(path.join(OUT_DIR, ns + ".ts"), generateFor(ns));
}
export function isCurrent() {
  return namespaces().every((ns) => {
    const f = path.join(OUT_DIR, ns + ".ts");
    return fs.existsSync(f) && fs.readFileSync(f, "utf8") === generateFor(ns);
  });
}

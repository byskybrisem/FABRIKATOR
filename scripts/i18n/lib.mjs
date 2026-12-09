// Çeviri tipleri üreticisi: kaynak dil (tr) JSON'ları + `_params.json` → `src/i18n/strings.generated.ts`.
// Parametreli iletiler fonksiyon tipi alır; `npm run i18n:types` ile yenilenir, testle güncelliği denetlenir.
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
export const SRC_DIR = path.join(root, "src/i18n/locales/tr");
export const OUT_FILE = path.join(root, "src/i18n/strings.generated.ts");

const readJson = (f) => JSON.parse(fs.readFileSync(path.join(SRC_DIR, f), "utf8"));
const pascal = (s) => s[0].toUpperCase() + s.slice(1);

function toType(node, ns, p, params, ind, records) {
  const pad = "  ".repeat(ind);
  // Anahtarı koddan dinamik gelen sözlükler: tanımlı anahtarlar yanında rastgele anahtarla da indekslenebilir.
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

export function generate() {
  const params = readJson("_params.json");
  const records = readJson("_types.json").records;
  const spaces = fs
    .readdirSync(SRC_DIR)
    .filter((f) => f.endsWith(".json") && !f.startsWith("_"))
    .map((f) => f.slice(0, -5))
    .sort();
  let out = "// OTOMATİK ÜRETİLDİ: `npm run i18n:types` (scripts/i18n/gen-types.mjs). Elle düzenleme.\n// Kaynak: src/i18n/locales/tr/*.json ve _params.json.\n\n";
  for (const ns of spaces) out += "export type " + pascal(ns) + "Strings = " + toType(readJson(ns + ".json"), ns, "", params, 0, records) + ";\n\n";
  return out.trimEnd() + "\n";
}

export function writeTypes() {
  fs.writeFileSync(OUT_FILE, generate());
}
export const isCurrent = () => fs.existsSync(OUT_FILE) && fs.readFileSync(OUT_FILE, "utf8") === generate();

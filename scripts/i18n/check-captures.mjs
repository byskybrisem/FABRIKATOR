// Modül düzeyinde (dosya yüklenirken) çevrilmiş metin yakalayan kodu bulur: dil değişince eskir.
// Fonksiyon/getter içinde okunan metinler serbesttir. `const S = t.settings` gibi düğüm takma adları serbesttir (tembeldir).
import ts from "typescript";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const SKIP = new Set(["setLanguage", "getLanguage", "intlLocale", "isRTL", "LANGUAGES", "LANG_CODES", "LangCode", "LanguagePref", "Strings", "strings", "localized", "resolveLanguage", "isLanguagePref", "useLanguage", "subscribeLanguage", "Locale", "locales", "RTL_LOCALES", "LanguageInfo", "SOURCE_LANGUAGE", "AUTO_FALLBACK", "isLangCode", "PARAMS", "overrides", "createInstance"]);

function sourceFiles() {
  const files = [];
  const walk = (d) => {
    for (const f of fs.readdirSync(path.join(root, d), { withFileTypes: true })) {
      const p = path.join(d, f.name);
      if (f.isDirectory()) {
        if (!["node_modules", "locales", "generated"].includes(f.name)) walk(p);
      } else if (/\.(ts|tsx)$/.test(f.name)) files.push(p);
    }
  };
  walk("app");
  walk("src");
  return files;
}

export function findCaptures() {
  const out = [];
  for (const f of sourceFiles()) {
    const sf = ts.createSourceFile(f, fs.readFileSync(path.join(root, f), "utf8"), ts.ScriptTarget.ES2022, true);
    const names = new Set();
    for (const n of sf.statements)
      if (ts.isImportDeclaration(n) && /i18n/.test(n.moduleSpecifier.getText(sf)) && n.importClause?.namedBindings && ts.isNamedImports(n.importClause.namedBindings))
        for (const e of n.importClause.namedBindings.elements) if (!SKIP.has(e.propertyName?.text ?? e.name.text)) names.add(e.name.text);
    if (!names.size) continue;
    const chainRoot = (e) => {
      while (ts.isPropertyAccessExpression(e)) e = e.expression;
      return e;
    };
    const visit = (n) => {
      if (ts.isArrowFunction(n) || ts.isFunctionExpression(n) || ts.isFunctionDeclaration(n) || ts.isMethodDeclaration(n) || ts.isGetAccessorDeclaration(n) || ts.isSetAccessorDeclaration(n) || ts.isConstructorDeclaration(n) || ts.isImportDeclaration(n) || ts.isTypeAliasDeclaration(n) || ts.isInterfaceDeclaration(n) || ts.isTypeQueryNode(n) || ts.isTypeReferenceNode(n)) return;
      // Düğüm takma adı: `const S = t.settings;`
      if (ts.isVariableDeclaration(n) && n.initializer && ts.isPropertyAccessExpression(n.initializer) && names.has(chainRoot(n.initializer).text)) return;
      if (ts.isIdentifier(n) && names.has(n.text) && !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n) && !(ts.isPropertyAssignment(n.parent) && n.parent.name === n))
        out.push(f + ":" + (sf.getLineAndCharacterOfPosition(n.getStart()).line + 1) + " " + n.parent.getText(sf).replace(/\s+/g, " ").slice(0, 100));
      ts.forEachChild(n, visit);
    };
    for (const st of sf.statements) visit(st);
  }
  return out;
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const found = findCaptures();
  found.forEach((x) => console.log(x));
  process.exit(found.length ? 1 : 0);
}

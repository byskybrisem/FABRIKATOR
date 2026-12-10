#!/usr/bin/env node
// OTA yayın öncesi kontrol: kanal, temiz çalışma ağacı, mağaza build'iyle native uyum (@expo/fingerprint) ve runtime (app version) kaydı, test/tip/denge/ihracat.
// Kullanım: node scripts/ota-preflight.mjs --channel staging|testflight|production
//           node scripts/ota-preflight.mjs --print-fingerprint   (npm run ota:fingerprint)
// Ayrıntı: docs/liveops/OTA.md
import { spawnSync } from "node:child_process";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

export const CHANNELS = ["staging", "testflight", "production"];
/** Mağaza build'i gerektiren (native uyum denetlenen) kanallar. */
export const STORE_CHANNELS = ["testflight", "production"];
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

export const validChannel = (c) => CHANNELS.includes(c);

/** store-builds.json içeriğinden parmak izi listesi (bozuk kayıtlar yok sayılır). */
export const storeFingerprints = (data) =>
  (Array.isArray(data?.builds) ? data.builds : []).map((b) => (typeof b === "string" ? b : b?.fingerprint)).filter((f) => typeof f === "string" && f.length > 0);

/** Saf karar: { ok, errors[] }. Fingerprint hesabı enjekte edilir. */
export function evaluate({ channel, dirty, fingerprint, storeBuilds, runtime }) {
  const errors = [];
  if (!validChannel(channel)) errors.push(`Geçersiz kanal "${channel}" (staging | testflight | production).`);
  if (dirty) errors.push("Çalışma ağacı temiz değil: önce commit edin veya değişiklikleri geri alın.");
  if (validChannel(channel) && STORE_CHANNELS.includes(channel)) {
    const known = storeFingerprints(storeBuilds);
    if (!fingerprint) errors.push("Runtime parmak izi hesaplanamadı.");
    else if (!known.includes(fingerprint)) {
      errors.push(`native değişiklik: App Store build gerekir (parmak izi ${fingerprint} ota/store-builds.json içindeki mağaza build'lerinden hiçbiriyle eşleşmiyor).`);
    }
  }
  // runtime === null: main app.json `version`ı okuyamadı (undefined = çağıran runtime vermedi).
  if (validChannel(channel) && STORE_CHANNELS.includes(channel) && runtime === null) errors.push("Runtime (app.json `version`) okunamadı.");
  if (validChannel(channel) && STORE_CHANNELS.includes(channel) && typeof runtime === "string" && fingerprint) {
    // Parmak izi VE sürüm aynı kayıtta eşleşmeli; `version` alanı olmayan kayıt runtime'ı kanıtlamaz.
    const paired = (Array.isArray(storeBuilds?.builds) ? storeBuilds.builds : []).some((b) => b?.fingerprint === fingerprint && b?.version === runtime);
    if (!paired) {
      const versions = storeVersions(storeBuilds);
      errors.push(`runtime (app version ${runtime}) bu parmak iziyle kayıtlı bir mağaza build'i yok (ota/store-builds.json sürümleri: ${versions.join(", ") || "yok"}; kayıtta fingerprint+version zorunlu).`);
    }
  }
  return { ok: errors.length === 0, errors };
}

/** store-builds.json kayıtlarındaki sürümler (version alanı olmayanlar yok sayılır). */
export const storeVersions = (data) =>
  (Array.isArray(data?.builds) ? data.builds : []).map((b) => b?.version).filter((v) => typeof v === "string" && v.length > 0);

/** Native parmak izi (runtimeVersion politikasından bağımsız): @expo/fingerprint, fingerprint.config.cjs ile. */
export async function resolveFingerprint(cwd = ROOT, create, onError = console.error) {
  try {
    const createFn = create ?? (await import("@expo/fingerprint")).createFingerprintAsync;
    return (await createFn(cwd, { platforms: ["ios"] })).hash ?? null;
  } catch (e) {
    onError(`Parmak izi hatası: ${e?.message ?? e}`);
    return null;
  }
}

/** Güncellemenin runtime'ı: app.json `version` (policy appVersion). */
export const appVersion = (cwd = ROOT) => {
  try {
    const v = JSON.parse(readFileSync(join(cwd, "app.json"), "utf8")).expo?.version;
    return typeof v === "string" && v.trim() ? v : null; // Expo sürümü metin olmalı; sayı (1.0 → 1) kabul edilmez.
  } catch {
    return null;
  }
};

export const isDirty = (cwd = ROOT, run = spawnSync) => {
  const r = run("git", ["status", "--porcelain"], { cwd, encoding: "utf8" });
  return r.status !== 0 || String(r.stdout).trim() !== "";
};

const CHECKS = (outDir) => [
  ["npm test", "npm", ["test"]],
  ["npm run typecheck", "npm", ["run", "typecheck"]],
  ["npm run test:balance", "npm", ["run", "test:balance"]],
  ["expo export (ios)", "npx", ["expo", "export", "--platform", "ios", "--output-dir", outDir]],
];

export async function main(argv = process.argv.slice(2), deps = {}) {
  const { run = spawnSync, log = console.log, err = console.error } = deps;
  const arg = (n) => {
    const i = argv.indexOf(n);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  if (argv.includes("--print-fingerprint")) {
    const fp = await (deps.fingerprint ?? resolveFingerprint)(ROOT);
    if (!fp) {
      err("Parmak izi hesaplanamadı.");
      return 1;
    }
    log(fp);
    return 0;
  }
  const channel = arg("--channel");
  const fingerprint = STORE_CHANNELS.includes(channel) ? await (deps.fingerprint ?? resolveFingerprint)(ROOT) : null;
  const storeBuilds = deps.storeBuilds ?? JSON.parse(readFileSync(join(ROOT, "ota", "store-builds.json"), "utf8"));
  const verdict = evaluate({ channel, dirty: (deps.dirty ?? isDirty)(ROOT, run), fingerprint, storeBuilds, runtime: STORE_CHANNELS.includes(channel) ? ((deps.runtime ?? appVersion)(ROOT) || null) : undefined });
  if (!verdict.ok) {
    for (const e of verdict.errors) err("RED: " + e);
    return 1;
  }
  if (argv.includes("--skip-checks")) return 0;
  const out = mkdtempSync(join(tmpdir(), "ota-export-"));
  try {
    for (const [name, cmd, args] of CHECKS(out)) {
      log(`> ${name}`);
      if (run(cmd, args, { cwd: ROOT, stdio: "inherit" }).status !== 0) {
        err(`RED: ${name} başarısız.`);
        return 1;
      }
    }
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
  log(`Preflight tamam: kanal ${channel}${fingerprint ? ` · runtime ${fingerprint}` : ""}`);
  return 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) process.exit(await main());

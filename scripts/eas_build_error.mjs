// Başarısız EAS build'inin nedenini yazdırır: durum, hata kodu/mesajı ve build günlüğündeki hata satırları.
// Kullanım: node scripts/eas_build_error.mjs <build.json>   (eas build --json dizisi veya eas build:view --json nesnesi)
// Günlük indirme bağlantıları (imzalı URL) ve ortam değişkenleri yazdırılmaz; yalnız hata düzeyindeki mesajlar
// ve hata veren aşamanın son satırları basılır. Kimlik bilgisi içeren satırlar maskelenir.
import { readFileSync, appendFileSync } from "node:fs";

const SECRET = /(BEGIN [A-Z ]*PRIVATE KEY|(password|passwd|token|secret)\s*[=:]\s*\S)/i;
// Sertifika ortak adındaki kişi adı ve takım kimliği yazdırılmaz.
const clean = (s) =>
  (SECRET.test(s) ? "[gizlendi]" : s)
    .replace(/((?:Apple|iPhone|iOS) (?:Distribution|Development)):[^"\n]*/g, "$1: ***")
    .slice(0, 400);

const raw = JSON.parse(readFileSync(process.argv[2], "utf8"));
const b = Array.isArray(raw) ? raw[0] : raw;
if (!b) { console.log("build bilgisi yok"); process.exit(0); }

const out = [];
out.push(`build_id=${b.id} durum=${b.status} sürüm=${b.appVersion} buildNumber=${b.appBuildVersion} profil=${b.buildProfile}`);
if (b.error) out.push(`hata: ${b.error.errorCode ?? "?"} — ${clean(String(b.error.message ?? ""))}`);

// eas build:view --json günlük bağlantılarını içermez; EXPO_TOKEN varsa EAS GraphQL'den alınır (yazdırılmaz).
let logFiles = b.logFiles ?? [];
if (!logFiles.length && b.id && process.env.EXPO_TOKEN && b.status !== "FINISHED") {
  try {
    const r = await fetch("https://api.expo.dev/graphql", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.EXPO_TOKEN}`,
        "Content-Type": "application/json",
        "User-Agent": "fabrikator-ci",
      },
      body: JSON.stringify({ query: "query($id:ID!){builds{byId(buildId:$id){logFiles}}}", variables: { id: b.id } }),
    });
    const j = await r.json();
    logFiles = j?.data?.builds?.byId?.logFiles ?? [];
    if (!logFiles.length) out.push(`günlük bağlantısı alınamadı (HTTP ${r.status}${j?.errors ? ", " + clean(String(j.errors[0]?.message)) : ""})`);
  } catch (e) { out.push(`günlük bağlantısı alınamadı: ${clean(String(e?.message ?? e))}`); }
}

const lines = [];
for (const url of logFiles) {
  try {
    const r = await fetch(url);
    if (!r.ok) continue;
    for (const l of (await r.text()).split("\n")) {
      if (!l.trim()) continue;
      try { lines.push(JSON.parse(l)); } catch { lines.push({ msg: l }); }
    }
  } catch { /* günlük indirilemedi */ }
}
if (lines.length) {
  const errs = lines.filter((l) => (l.level ?? 0) >= 50 || (l.marker === "END_PHASE" && l.result === "fail"));
  const failPhase = errs.find((l) => l.phase)?.phase ?? [...lines].reverse().find((l) => l.phase)?.phase;
  out.push(`hata veren aşama: ${failPhase ?? "?"}`);
  for (const l of errs.slice(0, 40)) out.push(`[hata] ${clean(String(l.msg ?? ""))}`);
  const tail = lines.filter((l) => !failPhase || l.phase === failPhase).slice(-40);
  out.push("--- aşamanın son satırları ---");
  for (const l of tail) out.push(clean(String(l.msg ?? "")));
} else if (b.status !== "FINISHED") {
  out.push("build günlüğü alınamadı");
}

console.log(out.join("\n"));
if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, "### EAS build tanısı\n```\n" + out.join("\n") + "\n```\n");
}

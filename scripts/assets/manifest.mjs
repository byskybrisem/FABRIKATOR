// assets/3d/manifest.json: Blender derleme raporundan (build-report.json) varlık kayıtlarını
// günceller. Elle yazılmış prosedürel/ses kayıtları korunur. Kullanım: node scripts/assets/manifest.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../..", import.meta.url));
const path = root + "assets/3d/manifest.json";
const manifest = JSON.parse(readFileSync(path, "utf8"));
const report = JSON.parse(readFileSync(root + "assets/3d/build-report.json", "utf8"));

const kindOf = (pack, id) => {
  if (pack === "characters") return "character";
  if (pack === "vehicles") return "vehicle";
  if (pack === "district") return id === "locked" || id === "site" || id === "depot" ? "factory" : "prop";
  if (/\.hall$/.test(id)) return "factory";
  return "machine";
};

manifest.assets = manifest.assets.filter((a) => a.source !== "blender");
// Eski kutu işçi: Blender işçisi yüklenemezse yedek görünüm.
for (const a of manifest.assets) if (a.id === "worker" && a.source === "procedural") a.id = "worker-fallback";
for (const [pack, info] of Object.entries(report.packs).sort()) {
  for (const [id, a] of Object.entries(info.assets).sort()) {
    manifest.assets.push({
      id,
      kind: kindOf(pack, id),
      source: "blender",
      pack,
      glb: info.glb,
      module: `src/engine/models/data/${pack}.ts`,
      script: `scripts/blender/assets/${pack}.py`,
      tris: a.tris.lod0 + a.tris.parts,
      lod1: a.tris.lod1,
      animated: a.parts.map((p) => p.slice(id.length + 1)),
      license: "original",
    });
  }
}
// Sanayi ürünleri/ham maddeleri (parametrik prefab), sesler ve güncel modül yolları.
const upsert = (a) => {
  const i = manifest.assets.findIndex((x) => x.id === a.id);
  if (i >= 0) manifest.assets[i] = a;
  else manifest.assets.push(a);
};
for (const s of ["textile", "plastics", "food", "metal", "building", "electronics", "automotive"])
  for (const k of ["product", "material"])
    upsert({ id: `${s}:${k}`, kind: k, source: "procedural", prefab: `${s}:${k}`, thumb: `assets/products/${s}-${k}.png`, license: "original" });
upsert({ id: "sector-line", kind: "machine", source: "procedural", module: "src/engine/world/plant.ts#PlantSite", license: "original" });
upsert({ id: "district-roads", kind: "prop", source: "procedural", module: "src/engine/world/district.ts#roadGeometry", license: "original" });
upsert({ id: "worker-clips", kind: "animation", source: "procedural", module: "src/engine/world/crowd.ts#pose", license: "original" });
upsert({ id: "machine-motion", kind: "animation", source: "procedural", module: "src/engine/models/motion.ts#MachineMotion", license: "original" });
upsert({ id: "detail-maps", kind: "texture", source: "procedural", module: "src/engine/models/materials.ts#detailHeight", license: "original" });
// Sesler (Aşama 01): ayrıntılı kaynak/lisans kaydı assets/audio/manifest.json'dadır.
manifest.assets = manifest.assets.filter((x) => !x.id.startsWith("sound:") || x.id === "sound:all");
upsert({ id: "sound:all", kind: "sound", source: "synth", module: "scripts/audio/build.py", file: "assets/audio/manifest.json", license: "original" });
if (!manifest.kinds.includes("sound")) manifest.kinds.push("sound");
manifest.licenses.original =
  "FABRIKATOR için bu depoda üretildi (Blender betikleri, prosedürel kod, sentez sesler); tüm hakları proje sahibine aittir. Üçüncü taraf varlık içermez.";
manifest.libraries = [
  { name: "three", version: "0.187.0", license: "MIT", use: "WebGL sahne çizimi" },
  { name: "expo-gl", version: "~58.0.4", license: "MIT", use: "iOS/Android OpenGL ES yüzeyi" },
  { name: "Blender (bpy)", version: report.blender, license: "GPL-3.0-or-later (araç)", use: "Model üretimi; çıktı modeller araç lisansından bağımsızdır ve projeye aittir" },
];
writeFileSync(path, JSON.stringify(manifest, null, 1) + "\n");
console.log("manifest:", manifest.assets.length, "kayıt");

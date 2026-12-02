// GLB -> FBM1 kompakt model paketi (src/engine/models/data/<paket>.ts).
//
// Blender çıktısı (assets/3d/glb/*.glb) doğrudan okunur (kendi küçük GLB okuyucusu: düğüm adları
// GLTFLoader'daki gibi temizlenmez). Her primitif nicemlenir:
//   konum uint16 x3 (primitif sınır kutusunda), oktahedral normal int8 x2, renk uint8 x3 (gama 2),
//   UV yok (çözücü kutu yansıtmayla üretir),
//   indis uint16/uint32. Başlık JSON: düğüm ağacı (ad, ebeveyn, TRS), primitif malzeme sınıfı ve ofsetleri.
// Çıktı base64 bir TS modülüdür: Metro paketi tek dosyada taşır, dinamik import ile tembel çözülür.
//
// Kullanım: node scripts/assets/pack.mjs [paket ...]
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from "node:fs";
import { Buffer } from "node:buffer";
import { createHash } from "node:crypto";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const GLB = join(ROOT, "assets", "3d", "glb");
const OUT = join(ROOT, "src", "engine", "models", "data");
export const CLASSES = ["metal", "paint", "matte", "plastic", "wood", "glass", "light"];

export function readGLB(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  if (dv.getUint32(0, true) !== 0x46546c67) throw new Error("GLB değil");
  let off = 12,
    json = null,
    bin = null;
  while (off < buf.byteLength) {
    const len = dv.getUint32(off, true),
      type = dv.getUint32(off + 4, true);
    const chunk = buf.subarray(off + 8, off + 8 + len);
    if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(chunk));
    else if (type === 0x004e4942) bin = chunk;
    off += 8 + len;
  }
  const COMP = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
  const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  const accessor = (i) => {
    const a = json.accessors[i];
    const bv = json.bufferViews[a.bufferView];
    const T = COMP[a.componentType];
    const n = SIZE[a.type];
    const stride = bv.byteStride ?? 0;
    const base = (bv.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const out = new Float32Array(a.count * n);
    const norm = a.normalized ? { 5121: 255, 5123: 65535, 5120: 127, 5122: 32767 }[a.componentType] : 1;
    const src = new DataView(bin.buffer, bin.byteOffset);
    const bytes = T.BYTES_PER_ELEMENT;
    const getter = {
      5120: "getInt8", 5121: "getUint8", 5122: "getInt16", 5123: "getUint16", 5125: "getUint32", 5126: "getFloat32",
    }[a.componentType];
    for (let k = 0; k < a.count; k++) {
      const p = base + k * (stride || bytes * n);
      for (let c = 0; c < n; c++) out[k * n + c] = src[getter](p + c * bytes, true) / norm;
    }
    return { data: out, n, count: a.count };
  };
  return { json, accessor };
}

const align = (n) => (n + 3) & ~3;

export function encode(buf) {
  const { json, accessor } = readGLB(buf);
  const nodes = [];
  const parts = [];
  let size = 0;
  const parent = new Map();
  json.nodes.forEach((n, i) => (n.children ?? []).forEach((c) => parent.set(c, i)));
  const meshes = [];
  json.nodes.forEach((n, i) => {
    const node = {
      n: n.name ?? "node" + i,
      p: parent.has(i) ? parent.get(i) : -1,
      t: n.translation ?? [0, 0, 0],
      r: n.rotation ?? [0, 0, 0, 1],
      s: n.scale ?? [1, 1, 1],
    };
    if (n.matrix) throw new Error("matris dönüşümü desteklenmiyor: " + node.n);
    if (n.mesh !== undefined) {
      const prims = [];
      for (const pr of json.meshes[n.mesh].primitives) {
        const mat = json.materials?.[pr.material]?.name ?? "matte";
        if (!CLASSES.includes(mat)) throw new Error(`Bilinmeyen malzeme sınıfı ${mat} (${node.n})`);
        const P = accessor(pr.attributes.POSITION),
          N = accessor(pr.attributes.NORMAL),
          C = pr.attributes.COLOR_0 !== undefined ? accessor(pr.attributes.COLOR_0) : null,
          I = pr.indices !== undefined ? accessor(pr.indices) : null;
        const vc = P.count;
        const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
        for (let k = 0; k < vc; k++)
          for (let c = 0; c < 3; c++) {
            b[c] = Math.min(b[c], P.data[k * 3 + c]);
            b[c + 3] = Math.max(b[c + 3], P.data[k * 3 + c]);
          }
        const ic = I ? I.count : vc;
        const wide = vc > 65535;
        const pos = new Uint16Array(vc * 3 + ((vc * 3) & 1)),
          nor = new Int8Array(align(vc * 2)),
          col = new Uint8Array(align(vc * 3)),
          idx = wide ? new Uint32Array(ic) : new Uint16Array(ic + (ic & 1));
        for (let k = 0; k < vc; k++) {
          for (let c = 0; c < 3; c++) {
            const span = b[c + 3] - b[c] || 1;
            pos[k * 3 + c] = Math.round(((P.data[k * 3 + c] - b[c]) / span) * 65535);
            const lin = C ? C.data[k * C.n + c] : 0.7;
            col[k * 3 + c] = Math.round(Math.sqrt(Math.max(0, Math.min(1, lin))) * 255);
          }
          // Oktahedral normal (2 bayt).
          let nx = N.data[k * 3], ny = N.data[k * 3 + 1], nz = N.data[k * 3 + 2];
          const l1 = Math.abs(nx) + Math.abs(ny) + Math.abs(nz) || 1;
          nx /= l1; ny /= l1; nz /= l1;
          if (nz < 0) [nx, ny] = [(1 - Math.abs(ny)) * Math.sign(nx || 1), (1 - Math.abs(nx)) * Math.sign(ny || 1)];
          nor[k * 2] = Math.round(nx * 127);
          nor[k * 2 + 1] = Math.round(ny * 127);
        }
        for (let k = 0; k < ic; k++) idx[k] = I ? I.data[k] : k;
        const off = size;
        const chunks = [pos, nor, col, idx].map((a) => new Uint8Array(a.buffer, 0, align(a.byteLength)));
        parts.push(...chunks);
        size += chunks.reduce((s, c) => s + c.byteLength, 0);
        prims.push({
          mat,
          vc,
          ic,
          w: wide ? 1 : 0,
          b: b.map((v) => +v.toFixed(5)),
          off,
        });
      }
      node.m = meshes.length;
      meshes.push(prims);
    }
    if (n.extras?.lod1) node.lod1 = 1;
    nodes.push(node);
  });
  const head = new TextEncoder().encode(JSON.stringify({ v: 1, nodes, meshes }));
  const pad = align(head.byteLength) - head.byteLength;
  const out = new Uint8Array(4 + head.byteLength + pad + size);
  new DataView(out.buffer).setUint32(0, head.byteLength + pad, true);
  out.set(head, 4);
  out.fill(32, 4 + head.byteLength, 4 + head.byteLength + pad);
  let o = 4 + head.byteLength + pad;
  for (const p of parts) {
    out.set(p, o);
    o += p.byteLength;
  }
  return out;
}

function main(names) {
  mkdirSync(OUT, { recursive: true });
  const all = readdirSync(GLB).filter((f) => f.endsWith(".glb")).map((f) => f.slice(0, -4));
  const list = names.length ? names : all;
  const index = {};
  for (const name of list) {
    const src = join(GLB, name + ".glb");
    if (!existsSync(src)) throw new Error("GLB yok: " + src);
    const glb = readFileSync(src);
    const bin = encode(glb);
    const b64 = Buffer.from(bin).toString("base64");
    const hash = createHash("sha256").update(bin).digest("hex").slice(0, 12);
    writeFileSync(
      join(OUT, name + ".ts"),
      `// Üretilmiş dosya: scripts/assets/pack.mjs (kaynak assets/3d/glb/${name}.glb). Elle düzenlemeyin.\n` +
        `// ${bin.byteLength} bayt FBM1, özet ${hash}.\n` +
        `export default ${JSON.stringify(b64)};\n`,
    );
    index[name] = { bytes: bin.byteLength, glb: glb.byteLength, hash };
    console.log(`[pack] ${name}: GLB ${(glb.byteLength / 1024).toFixed(0)} KB -> FBM1 ${(bin.byteLength / 1024).toFixed(0)} KB`);
  }
  writeIndex();
  return index;
}

/** data/index.ts: paket adı -> dinamik import (tembel yükleme). */
function writeIndex() {
  const names = readdirSync(OUT).filter((f) => f.endsWith(".ts") && f !== "index.ts").map((f) => f.slice(0, -3)).sort();
  const body = names.map((n) => `  ${JSON.stringify(n)}: () => import("./${n}.ts"),`).join("\n");
  writeFileSync(
    join(OUT, "index.ts"),
    `// Üretilmiş dosya: scripts/assets/pack.mjs. Her model paketi ayrı modül, ilk kullanımda yüklenir.\n` +
      `export const PACK_SOURCES: Record<string, () => Promise<{ default: string }>> = {\n${body}\n};\n`,
  );
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main(process.argv.slice(2));

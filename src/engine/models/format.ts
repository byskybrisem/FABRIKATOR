// FBM1 model paketi çözücü (scripts/assets/pack.mjs çıktısı). Saf TS + three BufferGeometry;
// tarayıcı, Hermes ve Node'da aynı çalışır. Paket = 4 bayt başlık uzunluğu + JSON + ikili veri.
import { BufferAttribute, BufferGeometry } from "three";

export type PackPrim = { mat: MaterialClass; vc: number; ic: number; w: 0 | 1; b: number[]; off: number };
export type PackNode = {
  n: string;
  p: number;
  t: [number, number, number];
  r: [number, number, number, number];
  s: [number, number, number];
  m?: number;
  lod1?: 1;
};
export type PackHeader = { v: 1; nodes: PackNode[]; meshes: PackPrim[][] };
export const MATERIAL_CLASSES = ["metal", "paint", "matte", "plastic", "wood", "glass", "light"] as const;
export type MaterialClass = (typeof MATERIAL_CLASSES)[number];

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const LOOKUP = (() => {
  const t = new Uint8Array(128);
  for (let i = 0; i < B64.length; i++) t[B64.charCodeAt(i)] = i;
  return t;
})();

/** Bağımsız base64 çözücü (Hermes'te atob/Buffer varsayılmaz). */
export function fromBase64(s: string): Uint8Array {
  let len = s.length;
  while (len && s[len - 1] === "=") len--;
  const out = new Uint8Array(Math.floor((len * 3) / 4));
  let o = 0;
  for (let i = 0; i < len; i += 4) {
    const a = LOOKUP[s.charCodeAt(i)],
      b = LOOKUP[s.charCodeAt(i + 1)],
      c = i + 2 < len ? LOOKUP[s.charCodeAt(i + 2)] : 0,
      d = i + 3 < len ? LOOKUP[s.charCodeAt(i + 3)] : 0;
    const n = (a << 18) | (b << 12) | (c << 6) | d;
    if (o < out.length) out[o++] = (n >> 16) & 255;
    if (o < out.length) out[o++] = (n >> 8) & 255;
    if (o < out.length) out[o++] = n & 255;
  }
  return out;
}

function utf8(bytes: Uint8Array) {
  if (typeof TextDecoder !== "undefined") return new TextDecoder().decode(bytes);
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return decodeURIComponent(escape(s));
}

export type Pack = { header: PackHeader; data: Uint8Array; base: number; bytes: number };

export function readPack(src: string | Uint8Array): Pack {
  const bin = typeof src === "string" ? fromBase64(src) : src;
  const dv = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
  const hl = dv.getUint32(0, true);
  const header = JSON.parse(utf8(bin.subarray(4, 4 + hl))) as PackHeader;
  if (header.v !== 1) throw new Error("Desteklenmeyen model paketi sürümü");
  return { header, data: bin, base: 4 + hl, bytes: bin.byteLength };
}

const align = (n: number) => (n + 3) & ~3;

/**
 * Primitifi geometriye açar. UV dünya ölçekli kutu yansıtmasıyla üretilir (Blender'daki
 * `_uv_box` ile aynı: 1 m = 0,5 doku tekrarı); ayrıntı dokuları her varlıkta aynı yoğunlukta.
 */
export function primGeometry(pack: Pack, prim: PackPrim): BufferGeometry {
  const { data, base } = pack;
  const vc = prim.vc,
    ic = prim.ic;
  let o = base + prim.off;
  const pos = new Uint16Array(data.buffer, data.byteOffset + o, vc * 3);
  o += align(vc * 3 * 2);
  const nor = new Int8Array(data.buffer, data.byteOffset + o, vc * 2);
  o += align(vc * 2);
  const col = new Uint8Array(data.buffer, data.byteOffset + o, vc * 3);
  o += align(vc * 3);
  const idx = prim.w
    ? new Uint32Array(data.buffer.slice(data.byteOffset + o, data.byteOffset + o + ic * 4))
    : new Uint16Array(data.buffer.slice(data.byteOffset + o, data.byteOffset + o + ic * 2));
  const b = prim.b;
  const P = new Float32Array(vc * 3),
    N = new Float32Array(vc * 3),
    C = new Float32Array(vc * 3),
    U = new Float32Array(vc * 2);
  for (let k = 0; k < vc; k++) {
    for (let c = 0; c < 3; c++) {
      P[k * 3 + c] = b[c] + (pos[k * 3 + c] / 65535) * (b[c + 3] - b[c]);
      const g = col[k * 3 + c] / 255;
      C[k * 3 + c] = g * g;
    }
    let x = nor[k * 2] / 127,
      y = nor[k * 2 + 1] / 127;
    let z = 1 - Math.abs(x) - Math.abs(y);
    if (z < 0) {
      const ox = x;
      x = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1);
      y = (1 - Math.abs(ox)) * (y >= 0 ? 1 : -1);
    }
    const l = Math.hypot(x, y, z) || 1;
    x /= l;
    y /= l;
    z /= l;
    N[k * 3] = x;
    N[k * 3 + 1] = y;
    N[k * 3 + 2] = z;
    const ax = Math.abs(x),
      ay = Math.abs(y),
      az = Math.abs(z);
    const px = P[k * 3],
      py = P[k * 3 + 1],
      pz = P[k * 3 + 2];
    // glTF Y yukarı: düşey yüzeyde v = yükseklik.
    if (ax >= ay && ax >= az) {
      U[k * 2] = pz * 0.5;
      U[k * 2 + 1] = py * 0.5;
    } else if (az >= ay) {
      U[k * 2] = px * 0.5;
      U[k * 2 + 1] = py * 0.5;
    } else {
      U[k * 2] = px * 0.5;
      U[k * 2 + 1] = pz * 0.5;
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(P, 3));
  g.setAttribute("normal", new BufferAttribute(N, 3));
  g.setAttribute("color", new BufferAttribute(C, 3));
  g.setAttribute("uv", new BufferAttribute(U, 2));
  g.setIndex(new BufferAttribute(idx, 1));
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

/** Paketteki üçgen sayısı (LOD1 hariç/dahil): bütçe testleri ve rapor için. */
export function packStats(pack: Pack) {
  let lod0 = 0,
    lod1 = 0;
  for (const n of pack.header.nodes) {
    if (n.m === undefined) continue;
    const t = pack.header.meshes[n.m].reduce((s, p) => s + p.ic / 3, 0);
    if (n.lod1) lod1 += t;
    else lod0 += t;
  }
  return { nodes: pack.header.nodes.length, lod0, lod1, bytes: pack.bytes };
}

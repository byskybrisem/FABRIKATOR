// App Store (StoreKit 2) imzalı işlem (JWS) yerel doğrulaması. Saf TypeScript: Node'da ve Hermes'te çalışır.
//
// Güven zinciri: JWS başlığındaki x5c = [yaprak, ara, kök]. Kökün SHA-256 parmak izi Apple Root CA - G3'e
// SABİTLENİR (pin); her sertifika bir üstünün açık anahtarıyla imzalı olmalı, tarihleri geçerli olmalı,
// ara sertifikalar CA olmalı, Apple'ın yaprak/ara işaret uzantıları bulunmalıdır. Yaprak anahtar JWS'nin
// ES256 imzasını doğrular. Yalnız bundan sonra yük (payload) güvenilir sayılır.
//
// Dışarıya yalnız `verifyAppleTransaction` ve `verifyJws` çıkarılır; testlerde kök parmak izi
// (`rootFingerprints`) enjekte edilebilir. Ağ yoktur: tamamen cihaz içi.
import { p256, p384 } from "@noble/curves/nist.js";
import { sha256, sha384 } from "@noble/hashes/sha2.js";

/** Apple Root CA - G3 (https://www.apple.com/certificateauthority/AppleRootCA-G3.cer) SHA-256 parmak izi. */
export const APPLE_ROOT_G3_SHA256 = "63343abfb89a6a03ebb57e9b3f5fa7be7c4f5c756f3017b3a8c488c3653e9179";
export const BUNDLE_ID = "com.fabrikator.oyun";

export type JwsFailure =
  | "malformed"
  | "algorithm"
  | "chain"
  | "root"
  | "validity"
  | "signature"
  | "payload"
  | "bundle"
  | "product"
  | "environment"
  | "transaction"
  | "revoked";
export type VerifyFailure = { ok: false; code: JwsFailure; reason: string };

export type JwsOptions = {
  /** Geçerlilik denetimi için an (ms). Varsayılan: şimdi. */
  now?: number;
  /** Güvenilen kök sertifika SHA-256 parmak izleri (hex). Varsayılan: Apple Root CA - G3. */
  rootFingerprints?: readonly string[];
  /** Apple'ın yaprak/ara işaret uzantılarını iste (gerçek Apple zinciri). Testte kapatılabilir. */
  requireAppleMarkers?: boolean;
};

const fail = (code: JwsFailure, reason: string): VerifyFailure => ({ ok: false, code, reason });

// ---------- Baytlar ----------
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function b64decode(input: string): Uint8Array | null {
  const s = input.replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "");
  if (/[^A-Za-z0-9+/]/.test(s) || s.length % 4 === 1) return null;
  const out = new Uint8Array(Math.floor((s.length * 3) / 4));
  let bits = 0;
  let acc = 0;
  let n = 0;
  for (let i = 0; i < s.length; i++) {
    acc = (acc << 6) | B64.indexOf(s[i]);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[n++] = (acc >> bits) & 0xff;
      acc &= (1 << bits) - 1;
    }
  }
  return out;
}
const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
const eq = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((x, i) => x === b[i]);
/** UTF-8 çözümü (TextDecoder'a bağımlı olmadan; geçersiz diziler U+FFFD olur). */
function utf8(b: Uint8Array): string {
  let s = "";
  for (let i = 0; i < b.length; ) {
    const c = b[i++];
    let cp = c;
    let extra = 0;
    if (c >= 0xf0 && c < 0xf8) [cp, extra] = [c & 0x07, 3];
    else if (c >= 0xe0) [cp, extra] = [c & 0x0f, 2];
    else if (c >= 0xc0) [cp, extra] = [c & 0x1f, 1];
    else if (c >= 0x80) cp = 0xfffd;
    for (let k = 0; k < extra && cp !== 0xfffd; k++) {
      const n = b[i++];
      if (n === undefined || (n & 0xc0) !== 0x80) cp = 0xfffd;
      else cp = (cp << 6) | (n & 0x3f);
    }
    s += String.fromCodePoint(cp > 0x10ffff ? 0xfffd : cp);
  }
  return s;
}
const ascii = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0) & 0xff);

// ---------- Küçük DER ayrıştırıcı ----------
type Node = { tag: number; start: number; body: number; end: number };
function read(buf: Uint8Array, off: number, limit = buf.length): Node {
  if (off + 2 > limit) throw new Error("der");
  const tag = buf[off];
  let len = buf[off + 1];
  let body = off + 2;
  if (len & 0x80) {
    const n = len & 0x7f;
    if (n < 1 || n > 3 || body + n > limit) throw new Error("der");
    len = 0;
    for (let i = 0; i < n; i++) len = (len << 8) | buf[body + i];
    body += n;
  }
  const end = body + len;
  if (end > limit) throw new Error("der");
  return { tag, start: off, body, end };
}
function children(buf: Uint8Array, n: Node): Node[] {
  const list: Node[] = [];
  for (let o = n.body; o < n.end; ) {
    const c = read(buf, o, n.end);
    list.push(c);
    o = c.end;
  }
  return list;
}
const raw = (buf: Uint8Array, n: Node) => buf.subarray(n.start, n.end);
const content = (buf: Uint8Array, n: Node) => buf.subarray(n.body, n.end);
function oid(buf: Uint8Array, n: Node): string {
  if (n.tag !== 0x06) throw new Error("der");
  const b = content(buf, n);
  const parts: number[] = [Math.floor(b[0] / 40), b[0] % 40];
  let v = 0;
  for (let i = 1; i < b.length; i++) {
    v = v * 128 + (b[i] & 0x7f);
    if (!(b[i] & 0x80)) {
      parts.push(v);
      v = 0;
    }
  }
  return parts.join(".");
}
function time(buf: Uint8Array, n: Node): number {
  const s = String.fromCharCode(...content(buf, n));
  const m = n.tag === 0x17 ? /^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})Z$/.exec(s) : n.tag === 0x18 ? /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})Z$/.exec(s) : null;
  if (!m) throw new Error("der");
  let year = Number(m[1]);
  if (n.tag === 0x17) year += year >= 50 ? 1900 : 2000;
  return Date.UTC(year, Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6]));
}

const OID_ECDSA_SHA256 = "1.2.840.10045.4.3.2";
const OID_ECDSA_SHA384 = "1.2.840.10045.4.3.3";
const OID_EC_KEY = "1.2.840.10045.2.1";
const OID_P256 = "1.2.840.10045.3.1.7";
const OID_P384 = "1.3.132.0.34";
const OID_BASIC = "2.5.29.19";
/** Apple: yaprak (Mac App Store Receipt Signing) ve ara (WWDR) işaret uzantıları. */
const OID_APPLE_LEAF = "1.2.840.113635.100.6.11.1";
const OID_APPLE_INTERMEDIATE = "1.2.840.113635.100.6.2.1";

type Cert = {
  der: Uint8Array;
  tbs: Uint8Array;
  sigAlg: string;
  signature: Uint8Array;
  issuer: Uint8Array;
  subject: Uint8Array;
  notBefore: number;
  notAfter: number;
  curve: "P-256" | "P-384";
  publicKey: Uint8Array;
  isCA: boolean | null;
  extensions: Set<string>;
};

function parseCert(der: Uint8Array): Cert {
  const top = read(der, 0);
  if (top.tag !== 0x30 || top.end !== der.length) throw new Error("der");
  const [tbsN, algN, sigN] = children(der, top);
  if (!tbsN || !algN || !sigN || sigN.tag !== 0x03) throw new Error("der");
  const sigAlg = oid(der, children(der, algN)[0]);
  const sigBits = content(der, sigN);
  if (sigBits[0] !== 0) throw new Error("der");
  const f = children(der, tbsN);
  let i = 0;
  if (f[i].tag === 0xa0) i++; // sürüm
  i++; // seri no
  i++; // imza algoritması
  const issuer = raw(der, f[i++]);
  const validity = children(der, f[i++]);
  const subject = raw(der, f[i++]);
  const spki = children(der, f[i++]);
  const keyAlg = children(der, spki[0]);
  if (oid(der, keyAlg[0]) !== OID_EC_KEY) throw new Error("key");
  const curveOid = oid(der, keyAlg[1]);
  const curve = curveOid === OID_P256 ? "P-256" : curveOid === OID_P384 ? "P-384" : null;
  if (!curve) throw new Error("curve");
  const pub = content(der, spki[1]);
  const extensions = new Set<string>();
  let isCA: boolean | null = null;
  for (; i < f.length; i++) {
    if (f[i].tag !== 0xa3) continue;
    const list = children(der, children(der, f[i])[0]);
    for (const ext of list) {
      const parts = children(der, ext);
      const id = oid(der, parts[0]);
      extensions.add(id);
      if (id === OID_BASIC) {
        const val = parts[parts.length - 1];
        const seq = read(der, val.body);
        const items = children(der, seq);
        isCA = items.length > 0 && items[0].tag === 0x01 ? der[items[0].body] !== 0 : false;
      }
    }
  }
  return {
    der,
    tbs: raw(der, tbsN),
    sigAlg,
    signature: sigBits.subarray(1),
    issuer,
    subject,
    notBefore: time(der, validity[0]),
    notAfter: time(der, validity[1]),
    curve,
    publicKey: pub.subarray(1),
    isCA,
    extensions,
  };
}

function verifyEcdsa(curve: Cert["curve"], publicKey: Uint8Array, digest: Uint8Array, signature: Uint8Array, format: "der" | "compact"): boolean {
  try {
    const c = curve === "P-256" ? p256 : p384;
    return c.verify(signature, digest, publicKey, { prehash: false, lowS: false, format });
  } catch {
    return false;
  }
}

// ---------- JWS ----------
export type VerifiedJws = { ok: true; payload: Record<string, unknown>; rootFingerprint: string };

/** JWS'yi (compact serileştirme) doğrular. Hiçbir ağ çağrısı yapmaz. */
export function verifyJws(jws: string, opts: JwsOptions = {}): VerifiedJws | VerifyFailure {
  const now = opts.now ?? Date.now();
  const roots = (opts.rootFingerprints ?? [APPLE_ROOT_G3_SHA256]).map((r) => r.toLowerCase().replace(/[^0-9a-f]/g, ""));
  const markers = opts.requireAppleMarkers ?? true;
  if (typeof jws !== "string" || jws.length > 20_000) return fail("malformed", "İmzalı işlem okunamadı.");
  const seg = jws.split(".");
  if (seg.length !== 3) return fail("malformed", "İmzalı işlem okunamadı.");
  const headBytes = b64decode(seg[0]);
  const bodyBytes = b64decode(seg[1]);
  const sig = b64decode(seg[2]);
  if (!headBytes || !bodyBytes || !sig) return fail("malformed", "İmzalı işlem okunamadı.");
  let head: { alg?: unknown; x5c?: unknown };
  let payload: unknown;
  try {
    head = JSON.parse(utf8(headBytes));
    payload = JSON.parse(utf8(bodyBytes));
  } catch {
    return fail("malformed", "İmzalı işlem okunamadı.");
  }
  if (head.alg !== "ES256") return fail("algorithm", "İmza algoritması desteklenmiyor.");
  if (!Array.isArray(head.x5c) || head.x5c.length < 2 || head.x5c.length > 5 || head.x5c.some((c) => typeof c !== "string"))
    return fail("chain", "Sertifika zinciri eksik.");
  let chain: Cert[];
  try {
    chain = (head.x5c as string[]).map((c) => {
      const der = b64decode(c);
      if (!der) throw new Error("der");
      return parseCert(der);
    });
  } catch {
    return fail("chain", "Sertifika zinciri okunamadı.");
  }
  // Kök sabitleme: zincirin sonu güvenilen kök olmalı.
  const root = chain[chain.length - 1];
  const rootPrint = hex(sha256(root.der));
  if (!roots.includes(rootPrint)) return fail("root", "Sertifika zinciri güvenilen kökte bitmiyor.");
  for (const c of chain) if (now < c.notBefore || now > c.notAfter) return fail("validity", "Sertifika geçerlilik süresi dışında.");
  for (let i = 0; i < chain.length - 1; i++) {
    const cert = chain[i];
    const issuer = chain[i + 1];
    if (!eq(cert.issuer, issuer.subject)) return fail("chain", "Sertifika zinciri kopuk.");
    if (issuer.isCA !== true) return fail("chain", "Üst sertifika CA değil.");
    const digest = cert.sigAlg === OID_ECDSA_SHA256 ? sha256(cert.tbs) : cert.sigAlg === OID_ECDSA_SHA384 ? sha384(cert.tbs) : null;
    if (!digest) return fail("chain", "Sertifika imza algoritması desteklenmiyor.");
    if (!verifyEcdsa(issuer.curve, issuer.publicKey, digest, cert.signature, "der")) return fail("signature", "Sertifika imzası geçersiz.");
  }
  // Kök kendi kendine imzalı olmalı (parmak izi zaten sabit; ek tutarlılık).
  if (!eq(root.issuer, root.subject)) return fail("chain", "Kök sertifika kendi kendine imzalı değil.");
  const rootDigest = root.sigAlg === OID_ECDSA_SHA256 ? sha256(root.tbs) : root.sigAlg === OID_ECDSA_SHA384 ? sha384(root.tbs) : null;
  if (!rootDigest || !verifyEcdsa(root.curve, root.publicKey, rootDigest, root.signature, "der"))
    return fail("signature", "Kök sertifika imzası geçersiz.");
  const leaf = chain[0];
  if (markers) {
    if (!leaf.extensions.has(OID_APPLE_LEAF)) return fail("chain", "Yaprak sertifika Apple işaretini taşımıyor.");
    if (!chain.slice(1, -1).some((c) => c.extensions.has(OID_APPLE_INTERMEDIATE))) return fail("chain", "Ara sertifika Apple işaretini taşımıyor.");
  }
  if (leaf.curve !== "P-256" || leaf.publicKey.length !== 65 || sig.length !== 64) return fail("signature", "İşlem imzası geçersiz.");
  const digest = sha256(ascii(seg[0] + "." + seg[1]));
  if (!verifyEcdsa("P-256", leaf.publicKey, digest, sig, "compact")) return fail("signature", "İşlem imzası geçersiz.");
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return fail("payload", "İşlem içeriği geçersiz.");
  return { ok: true, payload: payload as Record<string, unknown>, rootFingerprint: rootPrint };
}

// ---------- İşlem denetimi ----------
export type ExpectedKind = "Consumable" | "Non-Consumable";
export type AppleTransaction = {
  transactionId: string;
  originalTransactionId: string;
  productId: string;
  bundleId: string;
  environment: string;
  type: string;
  purchaseDate: number;
  revocationDate: number | null;
  revoked: boolean;
};
export type TransactionExpect = {
  bundleId?: string;
  /** Katalogdaki ürün kimliklerinin türü: bilinmeyen ürün reddedilir. */
  products: (sku: string) => ExpectedKind | undefined;
  /** İzin verilen ortamlar. Varsayılan: Production ve Sandbox (TestFlight/App Review Sandbox'tır). */
  environments?: readonly string[];
  /** Mağaza kaydının (expo-iap Purchase) bildirdiği değerlerle çapraz denetim. */
  transactionId?: string;
  productId?: string;
  now?: number;
};

const str = (v: unknown) => (typeof v === "string" && v.length > 0 && v.length < 200 ? v : "");
const ms = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null);
/** Apple bazen kimlikleri sayı olarak da yazabilir: dizgeye çevrilir. */
const id = (v: unknown) => (typeof v === "number" && Number.isSafeInteger(v) ? String(v) : str(v));

/**
 * İmzası doğrulanmış yükü uygulamaya göre denetler: bundleId, ürün kimliği ve türü, ortam, işlem
 * kimliği ve iade. `revocationDate` dolu işlem `revoked: true` döner (hata DEĞİL: çağıran avantajı kaldırır).
 */
export function checkTransaction(payload: Record<string, unknown>, expect: TransactionExpect): { ok: true; tx: AppleTransaction } | VerifyFailure {
  const bundleId = str(payload.bundleId);
  if (bundleId !== (expect.bundleId ?? BUNDLE_ID)) return fail("bundle", "İşlem bu uygulamaya ait değil.");
  const productId = str(payload.productId);
  const kind = expect.products(productId);
  if (!kind) return fail("product", "İşlem bilinmeyen bir ürüne ait.");
  const type = str(payload.type);
  if (type && type !== kind) return fail("product", "Ürün türü eşleşmiyor.");
  const environment = str(payload.environment);
  if (!(expect.environments ?? ["Production", "Sandbox"]).includes(environment)) return fail("environment", "İşlem ortamı kabul edilmiyor.");
  const transactionId = id(payload.transactionId);
  if (!transactionId) return fail("transaction", "İşlem kimliği yok.");
  if (expect.transactionId !== undefined && expect.transactionId !== transactionId) return fail("transaction", "İşlem kimliği eşleşmiyor.");
  if (expect.productId !== undefined && expect.productId !== productId) return fail("product", "İşlem ürünü eşleşmiyor.");
  const purchaseDate = ms(payload.purchaseDate);
  if (!purchaseDate) return fail("payload", "Satın alma tarihi yok.");
  if (purchaseDate > (expect.now ?? Date.now()) + 24 * 3600_000) return fail("payload", "Satın alma tarihi gelecekte.");
  const revocationDate = ms(payload.revocationDate);
  return {
    ok: true,
    tx: {
      transactionId,
      originalTransactionId: id(payload.originalTransactionId) || transactionId,
      productId,
      bundleId,
      environment,
      type: type || kind,
      purchaseDate,
      revocationDate,
      revoked: revocationDate !== null,
    },
  };
}

/** JWS + işlem denetimi tek adımda. */
export function verifyAppleTransaction(jws: string, expect: TransactionExpect, opts: JwsOptions = {}): { ok: true; tx: AppleTransaction } | VerifyFailure {
  const v = verifyJws(jws, { now: expect.now, ...opts });
  if (!v.ok) return v;
  return checkTransaction(v.payload, expect);
}

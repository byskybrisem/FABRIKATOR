// Ortak HTTP yardımcıları: güvenli başlıklar, sınırlı gövde okuma, sabit süreli karşılaştırma, saat.
export const DAY = 86_400_000;
const encoder = new TextEncoder();

export class HttpError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

/** Testlerde `env.CLOCK` ile sahte saat verilebilir; üretimde Date.now(). */
export const clock = (env) => (typeof env?.CLOCK === "function" ? env.CLOCK() : Date.now());

export const SECURITY_HEADERS = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "x-frame-options": "DENY",
  "cross-origin-resource-policy": "same-origin",
  "strict-transport-security": "max-age=31536000; includeSubDomains",
  "content-security-policy": "default-src 'none'; frame-ancestors 'none'",
};

/** JSON yanıt. CORS başlığı bilerek yok: oyun yerel HTTP istemcisidir, tarayıcıdan çağrı gerekmez. */
export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...SECURITY_HEADERS, ...headers },
  });
}

/**
 * Panel okumaları için ETag/If-None-Match: gövdenin SHA-256 özeti; eşleşirse 304 (gövde yok). D1 okumasını azaltmaz
 * (onu önbellekler azaltır), yalnız değişmeyen yanıtın indirme/ayrıştırma maliyetini düşürür. Yanıt gövdesi/biçimi değişmez.
 */
export async function conditional(req, res) {
  if (res.status !== 200) return res;
  const body = await res.text();
  const etag = '"' + (await sha256Hex(body)).slice(0, 32) + '"';
  const headers = new Headers(res.headers);
  headers.set("etag", etag);
  const inm = req.headers.get("if-none-match");
  if (inm && inm.split(",").some((t) => t.trim().replace(/^W\//, "") === etag)) {
    headers.delete("content-type");
    return new Response(null, { status: 304, headers });
  }
  return new Response(body, { status: 200, headers });
}

export const noContent = (status = 204, headers = {}) => new Response(null, { status, headers: { "cache-control": "no-store", ...SECURITY_HEADERS, ...headers } });

/** Gövdeyi en fazla `max` bayt okur; aşarsa 413, ayrıştırılamazsa 400. */
export async function readJSON(req, max) {
  if (!req.body) throw new HttpError(400, "invalid_body");
  const len = Number(req.headers.get("content-length"));
  if (Number.isFinite(len) && len > max) throw new HttpError(413, "body_too_large");
  const reader = req.body.getReader();
  const parts = [];
  let n = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      n += value.byteLength;
      if (n > max) {
        await reader.cancel();
        throw new HttpError(413, "body_too_large");
      }
      parts.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(n);
  let i = 0;
  for (const p of parts) {
    bytes.set(p, i);
    i += p.length;
  }
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new HttpError(400, "invalid_body");
  }
}

export const hex = (buf) => Array.from(new Uint8Array(buf), (v) => v.toString(16).padStart(2, "0")).join("");
export const sha256Hex = async (text) => hex(await crypto.subtle.digest("SHA-256", encoder.encode(text)));

/** Sabit süreli karşılaştırma: iki tarafı da SHA-256 ile eşit uzunluğa getirip bayt bayt XOR'lar. */
export async function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const [x, y] = await Promise.all([crypto.subtle.digest("SHA-256", encoder.encode(a)), crypto.subtle.digest("SHA-256", encoder.encode(b))]);
  const u = new Uint8Array(x);
  const v = new Uint8Array(y);
  let diff = 0;
  for (let i = 0; i < u.length; i++) diff |= u[i] ^ v[i];
  return diff === 0;
}

export async function hmacHex(secret, text) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, encoder.encode(text)));
}

/** Kararlı (anahtar sıralı) JSON: içerik özeti için. */
export function canonical(value) {
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (value && typeof value === "object") return "{" + Object.keys(value).sort().map((k) => JSON.stringify(k) + ":" + canonical(value[k])).join(",") + "}";
  return JSON.stringify(value);
}
export const contentEtag = async (config) => (await sha256Hex(canonical(config))).slice(0, 32);

export const isObj = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
export const int = (v, min, max) => Number.isSafeInteger(v) && v >= min && v <= max;

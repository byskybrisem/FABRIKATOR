// Panel yetkisi (Bearer ADMIN_KEY / VIEWER_KEY) ve oyun istemcisi günlük belirteci.
import { HttpError, hmacHex, safeEqual } from "./http.mjs";

/** IP yalnız anlık hız sınırı için kullanılır; hiçbir tabloya yazılmaz. */
export const clientIp = (req) => req.headers.get("CF-Connecting-IP") || "unknown";

/**
 * Rolü döndürür ("admin" | "viewer"). Anahtar yoksa/yanlışsa 401; başarısız denemeler IP başına
 * `AUTH_RATE` ile sınırlanır ve sınır aşılınca 429 döner. Oyun istemcisi belirteci burada GEÇMEZ.
 */
export async function authenticate(req, env) {
  const header = req.headers.get("authorization") || "";
  const m = /^Bearer (.{8,200})$/.exec(header);
  const given = m ? m[1] : "";
  // İki karşılaştırma da her zaman yapılır (zamanlama farkı rol sızdırmasın).
  const isAdmin = Boolean(env.ADMIN_KEY) && (await safeEqual(given, env.ADMIN_KEY)) && given !== "";
  const isViewer = Boolean(env.VIEWER_KEY) && (await safeEqual(given, env.VIEWER_KEY)) && given !== "";
  if (isAdmin) return "admin";
  if (isViewer) return "viewer";
  if (env.AUTH_RATE) {
    const r = await env.AUTH_RATE.limit({ key: clientIp(req) });
    if (!r.success) throw new HttpError(429, "rate_limited");
  }
  throw new HttpError(401, "unauthorized");
}

export const requireAdmin = (role) => {
  if (role !== "admin") throw new HttpError(403, "forbidden");
};

// ── Günlük anonim belirteç ──
export const TOKEN_RE = /^\d{5}\.[a-f0-9]{32}\.[a-f0-9]{64}$/;
const hexRandom = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (v) => v.toString(16).padStart(2, "0")).join("");

export async function issueToken(secret, day) {
  const body = day + "." + hexRandom();
  return body + "." + (await hmacHex(secret, body));
}

/** Geçerliyse günlük rastgele kimliği, değilse null döndürür. */
export async function tokenId(secret, token, day) {
  if (typeof token !== "string" || !TOKEN_RE.test(token)) return null;
  const [d, id, sig] = token.split(".");
  if (Number(d) !== day || !(await safeEqual(sig, await hmacHex(secret, d + "." + id)))) return null;
  return id;
}

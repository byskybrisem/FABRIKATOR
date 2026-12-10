// Panel (statik) sunumu: dosyalar Worker paketine metin modülü olarak gömülür (wrangler [[rules]]), [assets] yüklemesi yoktur.
// Bu dosya saftır (html/css/js içe aktarmaz) ki düz Node testlerinde de yüklenebilsin; dosya haritası panel-files.mjs'de.
import { SECURITY_HEADERS } from "./http.mjs";

// public/_headers ile AYNI değerler; tests/live-server-panel.test.mjs ikisini karşılaştırır.
export const PANEL_HEADERS = {
  "content-security-policy": "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "x-frame-options": "DENY",
  "permissions-policy": "camera=(), microphone=(), geolocation=()",
  "cache-control": "no-store",
};

const TYPES = { html: "text/html; charset=utf-8", css: "text/css; charset=utf-8", js: "application/javascript; charset=utf-8" };
const etags = new Map(); // içerik (string) -> ETag; dosyalar değişmez olduğundan izolat boyunca önbelleklenir

async function etagOf(text) {
  let tag = etags.get(text);
  if (!tag) {
    const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
    tag = '"' + Array.from(d.slice(0, 16), (b) => b.toString(16).padStart(2, "0")).join("") + '"';
    etags.set(text, tag);
  }
  return tag;
}

/** files: { "index.html": "...", "app.js": "...", ... }. Eşleşme yoksa null (çağıran 404 üretir). Yalnız GET/HEAD çağrılmalı. */
export async function servePanel(req, files) {
  if (!files) return null;
  const p = new URL(req.url).pathname;
  const name = p === "/" ? "index.html" : p.slice(1);
  if (!Object.hasOwn(files, name)) return null;
  const body = files[name];
  const etag = await etagOf(body);
  const headers = new Headers({ ...SECURITY_HEADERS, ...PANEL_HEADERS, etag, "content-type": TYPES[name.split(".").pop()] ?? "application/octet-stream" });
  const inm = req.headers.get("if-none-match");
  if (inm && inm.split(",").some((t) => t.trim().replace(/^W\//, "") === etag)) return new Response(null, { status: 304, headers });
  return new Response(req.method === "HEAD" ? null : body, { status: 200, headers });
}

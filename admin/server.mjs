import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";
import { readFilters, reporter } from "./reports.mjs";

const files = {
  "/": ["index.html", "text/html; charset=utf-8"],
  "/style.css": ["style.css", "text/css; charset=utf-8"],
  "/app.js": ["app.js", "text/javascript; charset=utf-8"],
  "/login": ["login.html", "text/html; charset=utf-8"],
  "/login.js": ["login.js", "text/javascript; charset=utf-8"],
};
const publicDir = new URL("./public/", import.meta.url);
const lifetime = 8 * 60 * 60;
const digest = (value) => createHash("sha256").update(value).digest();
const same = (a, b) => a.length === b.length && timingSafeEqual(a, b);
const sessionName = (secure) => secure ? "__Host-fab-admin" : "fab-admin-local";

function reply(res, status, data, type = "application/json; charset=utf-8") {
  res.writeHead(status, {
    "Content-Type": type,
    "Cache-Control": "no-store",
    "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "X-Robots-Tag": "noindex, nofollow",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  });
  res.end(type.startsWith("application/json") ? JSON.stringify(data) : data);
}

export function adminServer(env, read = reporter(env)) {
  const rawHash = env.ADMIN_PASSWORD_SHA256 ?? "";
  if (!/^[a-f0-9]{64}$/i.test(rawHash)) throw new Error("ADMIN_PASSWORD_SHA256 is required. See admin/README.md.");
  const hash = Buffer.from(rawHash, "hex");
  // Sessions are kept in process memory. Logout and restart revoke the credential.
  const sessions = new Map();
  const secure = env.ADMIN_LOCAL_HTTP !== "1";
  const cookieName = sessionName(secure);
  const cookie = (value, age) => cookieName + "=" + value + "; Max-Age=" + age + "; Path=/; HttpOnly; SameSite=Strict" + (secure ? "; Secure" : "");
  const sessionToken = (header = "") => {
    const value = header.split(/;\s*/).find((part) => part.startsWith(cookieName + "="))?.slice(cookieName.length + 1);
    return value && /^[\w-]{43}$/.test(value) ? value : null;
  };
  let windowStart = Date.now();
  let failures = 0;
  let authenticating = 0;

  return createServer({ requestTimeout: 20_000, headersTimeout: 10_000 }, async (req, res) => {
    try {
      const url = new URL(req.url, "http://localhost");
      const path = url.pathname;
      const token = sessionToken(req.headers.cookie);
      if (req.method === "POST" && (path === "/api/login" || path === "/api/logout")) {
        if (["cross-site", "same-site"].includes(req.headers["sec-fetch-site"]) ||
            (env.ADMIN_ORIGIN && req.headers.origin && req.headers.origin !== env.ADMIN_ORIGIN)) {
          return reply(res, 403, { message: "İstek reddedildi." });
        }
        if (path === "/api/logout") {
          sessions.delete(token);
          res.setHeader("Set-Cookie", cookie("", 0));
          return reply(res, 200, {});
        }
        if (Date.now() - windowStart >= 60_000) {
          windowStart = Date.now();
          failures = 0;
        }
        if (failures + authenticating >= 12) return reply(res, 429, { message: "Bir dakika sonra yeniden deneyin." });
        if (req.headers["content-type"]?.split(";")[0] !== "application/json") {
          return reply(res, 415, { message: "Geçersiz istek." });
        }
        const chunks = [];
        let size = 0;
        authenticating++;
        try {
          for await (const chunk of req) {
            size += chunk.length;
            if (size > 2048) return reply(res, 413, { message: "Geçersiz istek." });
            chunks.push(chunk);
          }
          let password;
          try { password = JSON.parse(Buffer.concat(chunks).toString()).password; } catch { /* Invalid payload. */ }
          if (typeof password !== "string" || !same(digest(password), hash)) {
            failures++;
            return reply(res, 401, { message: "Şifre hatalı." });
          }
          const now = Date.now();
          for (const [issued, expiry] of sessions) if (expiry <= now) sessions.delete(issued);
          if (sessions.size >= 128) sessions.delete(sessions.keys().next().value);
          sessions.delete(token);
          const issued = randomBytes(32).toString("base64url");
          sessions.set(issued, now + lifetime * 1000);
          res.setHeader("Set-Cookie", cookie(issued, lifetime));
          return reply(res, 200, {});
        } finally {
          authenticating--;
        }
      }
      if (req.method !== "GET") return reply(res, 405, { message: "Yöntem desteklenmiyor." });
      const isPublic = ["/login", "/login.js", "/style.css"].includes(path);
      if (!isPublic && !(sessions.get(token) > Date.now())) {
        if (path === "/") {
          res.setHeader("Location", "/login");
          return reply(res, 303, {});
        }
        return reply(res, 401, { message: "Oturum süresi doldu." });
      }
      if (path === "/api/reports") {
        let filters;
        try { filters = readFilters(url.searchParams); }
        catch (error) { return reply(res, 400, { message: error.message }); }
        return reply(res, 200, { filters, sources: await read(filters) });
      }
      if (Object.hasOwn(files, path)) {
        const [filename, type] = files[path];
        return reply(res, 200, await readFile(new URL(filename, publicDir)), type);
      }
      return reply(res, 404, { message: "Sayfa bulunamadı." });
    } catch {
      if (!res.headersSent) reply(res, 500, { message: "Panel isteği tamamlanamadı." });
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const env = process.env;
  const host = env.ADMIN_LOCAL_HTTP === "1" ? "127.0.0.1" : env.ADMIN_HOST || "127.0.0.1";
  const port = Number(env.PORT || 3000);
  adminServer(env).listen(port, host, () => console.log("FABRİKATÖR admin — " + host + ":" + port));
}

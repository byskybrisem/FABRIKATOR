// FABRİKATÖR satın alma doğrulama Worker'ı (Cloudflare Workers, ÜCRETSİZ katman yeterli).
// Bağımsız ve BAĞIMLILIKSIZ: yalnız Workers'ın WebCrypto ve fetch'ini kullanır. Gizli anahtarlar
// `wrangler secret put` ile verilir; repoda ve istemcide ASLA bulunmaz.
//
// POST /  gövde: { v:1, platform:"android"|"ios", productId, transactionId, token, appId }
//   android: token = Play satın alma jetonu -> Google Play Developer API purchases.products.get
//   ios    : (isteğe bağlı) transactionId -> App Store Server API Get Transaction Info
// Yanıt: 200 { valid:true, productId, transactionId, orderId?, revoked } | 200 { valid:false, reason }
//        501 platform yapılandırılmamış | 502/503 yukarı akış geçici hata (istemci yeniden dener)
//
// Kişisel veri tutulmaz, günlüğe jeton yazılmaz.

const DEFAULT_SKUS = [
  "com.fabrikator.oyun.cash.250k",
  "com.fabrikator.oyun.cash.750k",
  "com.fabrikator.oyun.cash.2500k",
  "com.fabrikator.oyun.cash.10000k",
  "com.fabrikator.oyun.premium.production",
  "com.fabrikator.oyun.luxury.factory",
  "com.fabrikator.oyun.premium.empire",
  "com.fabrikator.oyun.speed.50",
  "com.fabrikator.oyun.speed.75",
  "com.fabrikator.oyun.speed.100",
  "com.fabrikator.oyun.manager.permanent.12h",
  "com.fabrikator.oyun.manager.permanent.24h",
];
const MAX_BODY = 16_384;
const enc = new TextEncoder();

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const invalid = (reason) => json({ valid: false, reason });

// ---------- base64url / JWT (WebCrypto) ----------
const b64url = (bytes) => {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const b64urlJson = (obj) => b64url(enc.encode(JSON.stringify(obj)));
function pemToDer(pem) {
  const body = pem.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const bin = atob(body);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}
async function signJwt(header, claims, pem, algo) {
  const rsa = algo === "RS256";
  const key = await crypto.subtle.importKey(
    "pkcs8",
    pemToDer(pem),
    rsa ? { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" } : { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
  const input = b64urlJson(header) + "." + b64urlJson(claims);
  const sig = await crypto.subtle.sign(rsa ? { name: "RSASSA-PKCS1-v1_5" } : { name: "ECDSA", hash: "SHA-256" }, key, enc.encode(input));
  return input + "." + b64url(new Uint8Array(sig));
}
const payloadOf = (jws) => {
  const part = String(jws).split(".")[1] ?? "";
  const bin = atob(part.replace(/-/g, "+").replace(/_/g, "/"));
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
};

// ---------- Google Play ----------
let googleToken = { value: "", exp: 0 };
async function googleAccessToken(env) {
  const now = Math.floor(Date.now() / 1000);
  if (googleToken.value && googleToken.exp - 60 > now) return googleToken.value;
  const account = JSON.parse(env.GOOGLE_SERVICE_ACCOUNT_JSON);
  const assertion = await signJwt(
    { alg: "RS256", typ: "JWT" },
    {
      iss: account.client_email,
      scope: "https://www.googleapis.com/auth/androidpublisher",
      aud: account.token_uri || "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3300,
    },
    account.private_key,
    "RS256",
  );
  const res = await fetch(account.token_uri || "https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  if (!res.ok) throw new Error("google-token");
  const data = await res.json();
  googleToken = { value: data.access_token, exp: now + Number(data.expires_in || 3000) };
  return googleToken.value;
}

async function verifyAndroid(req, env, pkg) {
  if (!env.GOOGLE_SERVICE_ACCOUNT_JSON) return json({ valid: false, reason: "android-not-configured" }, 501);
  if (req.appId !== pkg) return invalid("package-mismatch");
  let access;
  try {
    access = await googleAccessToken(env);
  } catch {
    return json({ valid: false, reason: "upstream-auth" }, 503);
  }
  const url =
    "https://androidpublisher.googleapis.com/androidpublisher/v3/applications/" +
    encodeURIComponent(pkg) +
    "/purchases/products/" +
    encodeURIComponent(req.productId) +
    "/tokens/" +
    encodeURIComponent(req.token);
  let res;
  try {
    res = await fetch(url, { headers: { authorization: "Bearer " + access } });
  } catch {
    return json({ valid: false, reason: "upstream" }, 502);
  }
  if (res.status === 401) googleToken = { value: "", exp: 0 };
  if (res.status >= 500 || res.status === 401 || res.status === 429) return json({ valid: false, reason: "upstream" }, 502);
  if (!res.ok) return invalid("not-found"); // 400/404/410: jeton geçersiz veya süresi dolmuş
  const p = await res.json();
  // purchaseState: 0 satın alındı, 1 iptal/iade, 2 beklemede.
  if (p.purchaseState === 2) return invalid("pending");
  if (p.purchaseState !== 0 && p.purchaseState !== 1) return invalid("state");
  if (req.transactionId && p.orderId && req.transactionId !== p.orderId) return invalid("order-mismatch");
  return json({ valid: true, productId: req.productId, transactionId: p.orderId || req.transactionId || "", orderId: p.orderId || "", revoked: p.purchaseState === 1 });
}

// ---------- App Store Server API (isteğe bağlı) ----------
async function verifyIos(req, env, bundle) {
  if (!env.APPLE_KEY_ID || !env.APPLE_ISSUER_ID || !env.APPLE_PRIVATE_KEY) return json({ valid: false, reason: "ios-not-configured" }, 501);
  if (req.appId !== bundle) return invalid("bundle-mismatch");
  if (!/^\d{1,30}$/.test(req.transactionId)) return invalid("transaction");
  const now = Math.floor(Date.now() / 1000);
  const jwt = await signJwt(
    { alg: "ES256", kid: env.APPLE_KEY_ID, typ: "JWT" },
    { iss: env.APPLE_ISSUER_ID, iat: now, exp: now + 600, aud: "appstoreconnect-v1", bid: bundle },
    env.APPLE_PRIVATE_KEY,
    "ES256",
  );
  // Sınama (Sandbox/TestFlight) işlemleri üretim sunucusunda 404 verir: sırayla dene.
  for (const host of ["api.storekit.itunes.apple.com", "api.storekit-sandbox.itunes.apple.com"]) {
    let res;
    try {
      res = await fetch("https://" + host + "/inApps/v1/transactions/" + req.transactionId, { headers: { authorization: "Bearer " + jwt } });
    } catch {
      return json({ valid: false, reason: "upstream" }, 502);
    }
    if (res.status === 404 || res.status === 401) {
      if (res.status === 401) return json({ valid: false, reason: "upstream-auth" }, 503);
      continue;
    }
    if (res.status >= 500 || res.status === 429) return json({ valid: false, reason: "upstream" }, 502);
    if (!res.ok) return invalid("rejected");
    // Veri doğrudan Apple'ın TLS bağlantısından gelir; yük burada ayrıca okunur ve eşleştirilir.
    const tx = payloadOf((await res.json()).signedTransactionInfo);
    if (tx.bundleId !== bundle || tx.productId !== req.productId || String(tx.transactionId) !== req.transactionId) return invalid("mismatch");
    return json({ valid: true, productId: tx.productId, transactionId: String(tx.transactionId), revoked: typeof tx.revocationDate === "number" });
  }
  return invalid("not-found");
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/") return new Response("ok", { headers: { "cache-control": "no-store" } });
    if (request.method !== "POST" || url.pathname !== "/") return new Response("Not found", { status: 404 });
    const length = Number(request.headers.get("content-length") ?? 0);
    if (length > MAX_BODY) return json({ valid: false, reason: "too-large" }, 413);
    let body;
    try {
      const text = await request.text();
      if (text.length > MAX_BODY) return json({ valid: false, reason: "too-large" }, 413);
      body = JSON.parse(text);
    } catch {
      return json({ valid: false, reason: "bad-request" }, 400);
    }
    const req = {
      platform: body?.platform,
      productId: typeof body?.productId === "string" ? body.productId : "",
      transactionId: typeof body?.transactionId === "string" ? body.transactionId : "",
      token: typeof body?.token === "string" ? body.token : "",
      appId: typeof body?.appId === "string" ? body.appId : "",
    };
    const allowed = (env.ALLOWED_PRODUCTS ? String(env.ALLOWED_PRODUCTS).split(",").map((s) => s.trim()) : DEFAULT_SKUS);
    if (!allowed.includes(req.productId)) return json({ valid: false, reason: "unknown-product" }, 400);
    if (!req.token || req.token.length > 8192) return json({ valid: false, reason: "bad-request" }, 400);
    const pkg = env.ANDROID_PACKAGE || "com.fabrikator.oyun";
    const bundle = env.BUNDLE_ID || "com.fabrikator.oyun";
    if (req.platform === "android") return verifyAndroid(req, env, pkg);
    if (req.platform === "ios") return verifyIos(req, env, bundle);
    return json({ valid: false, reason: "bad-request" }, 400);
  },
};

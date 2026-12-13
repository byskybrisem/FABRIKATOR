// Gerçek satın alma hattı testleri: iOS JWS doğrulaması (node:crypto ile üretilen test zinciri),
// işleme akışı (doğrula -> ödül -> finish), geri yükleme/iade, uzak doğrulama istemcisi ve Worker.
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { Buffer } from "node:buffer";
import { DatabaseSync } from "node:sqlite";
import { apply, grantReward, hasLedger, openWorkshop, read } from "../src/store.ts";
import { CAPITAL, equity, assets, debt, validate } from "../src/workshop.ts";
import { iapProducts } from "../src/monetization/catalog.ts";
import { APPLE_ROOT_G3_SHA256, BUNDLE_ID, checkTransaction, verifyAppleTransaction, verifyJws } from "../src/monetization/iap/jws.ts";
import { isUnfinished, processPurchase, transactionKey } from "../src/monetization/iap/flow.ts";
import { verifyRemote } from "../src/monetization/iap/remote.ts";
import { investmentTotal, packRatio } from "../src/monetization/iap/economy.ts";
import worker from "../server/purchase-verify/src/index.js";

const NOW = Date.now();
const DAY = 86_400_000;

// ---------- DER / sertifika üretimi (node:crypto X.509 üretemez; elle kurulur) ----------
const len = (n) => (n < 128 ? [n] : n < 256 ? [0x81, n] : [0x82, n >> 8, n & 255]);
const tlv = (tag, ...parts) => {
  const body = Buffer.concat(parts.map((p) => Buffer.from(p)));
  return Buffer.concat([Buffer.from([tag, ...len(body.length)]), body]);
};
const seq = (...p) => tlv(0x30, ...p);
const oid = (s) => {
  const n = s.split(".").map(Number);
  const b = [n[0] * 40 + n[1]];
  for (const v of n.slice(2)) {
    const t = [v & 0x7f];
    for (let x = v >> 7; x; x >>= 7) t.unshift((x & 0x7f) | 0x80);
    b.push(...t);
  }
  return tlv(6, Buffer.from(b));
};
const pad = (n) => String(n).padStart(2, "0");
const utc = (ms) => {
  const d = new Date(ms);
  return tlv(0x17, Buffer.from(`${pad(d.getUTCFullYear() % 100)}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`));
};
const name = (cn) => seq(tlv(0x31, seq(oid("2.5.4.3"), tlv(0x0c, Buffer.from(cn)))));
const ext = (id, critical, value) => seq(oid(id), ...(critical ? [tlv(1, [0xff])] : []), tlv(4, value));
const LEAF_MARK = "1.2.840.113635.100.6.11.1";
const INTER_MARK = "1.2.840.113635.100.6.2.1";
function cert({ subject, issuer, issuerKey, spki, from, to, ca, marker, hash }) {
  const sigAlg = seq(oid(hash === "sha384" ? "1.2.840.10045.4.3.3" : "1.2.840.10045.4.3.2"));
  const exts = [];
  if (ca !== undefined) exts.push(ext("2.5.29.19", true, seq(...(ca ? [tlv(1, [0xff])] : []))));
  if (marker) exts.push(ext(marker, false, tlv(5, [])));
  const tbs = seq(tlv(0xa0, tlv(2, [2])), tlv(2, [1]), sigAlg, name(issuer), seq(utc(from), utc(to)), name(subject), spki, ...(exts.length ? [tlv(0xa3, seq(...exts))] : []));
  const sig = crypto.sign(hash, tbs, { key: issuerKey, dsaEncoding: "der" });
  return seq(tbs, sigAlg, tlv(3, Buffer.concat([Buffer.from([0]), sig])));
}
const ec = (curve) => {
  const k = crypto.generateKeyPairSync("ec", { namedCurve: curve });
  return { priv: k.privateKey, spki: k.publicKey.export({ type: "spki", format: "der" }) };
};
const fingerprint = (der) => crypto.createHash("sha256").update(der).digest("hex");

/** Apple benzeri zincir: kök P-384/SHA-384, ara P-384, yaprak P-256. */
function makeChain(o = {}) {
  const rootK = ec("secp384r1");
  const interK = ec("secp384r1");
  const leafK = ec("prime256v1");
  const from = o.from ?? NOW - 365 * DAY;
  const to = o.to ?? NOW + 365 * DAY;
  const root = cert({ subject: "Test Root CA", issuer: "Test Root CA", issuerKey: rootK.priv, spki: rootK.spki, from, to, ca: true, hash: "sha384" });
  const otherRoot = ec("secp384r1");
  const inter = cert({
    subject: "Test WWDR",
    issuer: "Test Root CA",
    issuerKey: o.interSignedByStranger ? otherRoot.priv : rootK.priv,
    spki: interK.spki,
    from,
    to,
    ca: o.interCA ?? true,
    marker: o.noMarkers ? undefined : INTER_MARK,
    hash: "sha384",
  });
  const leaf = cert({
    subject: "Test Leaf",
    issuer: "Test WWDR",
    issuerKey: interK.priv,
    spki: leafK.spki,
    from: o.leafFrom ?? from,
    to: o.leafTo ?? to,
    marker: o.noMarkers ? undefined : LEAF_MARK,
    hash: "sha256",
  });
  return { x5c: [leaf, inter, root].map((c) => c.toString("base64")), leafKey: leafK.priv, root: fingerprint(root) };
}
const b64u = (b) => Buffer.from(b).toString("base64url");
function sign(chain, payload, { alg = "ES256", x5c = chain.x5c, key = chain.leafKey } = {}) {
  const head = b64u(JSON.stringify({ alg, x5c }));
  const body = b64u(JSON.stringify(payload));
  const sig = crypto.sign("sha256", Buffer.from(head + "." + body), { key, dsaEncoding: "ieee-p1363" });
  return head + "." + body + "." + b64u(sig);
}
const payloadFor = (id, o = {}) => ({
  transactionId: "2000000123",
  originalTransactionId: "2000000123",
  bundleId: BUNDLE_ID,
  productId: iapProducts[id].sku,
  purchaseDate: NOW - 5000,
  type: iapProducts[id].kind === "consumable" ? "Consumable" : "Non-Consumable",
  environment: "Sandbox",
  ...o,
});
const kinds = (sku) => Object.values(iapProducts).find((p) => p.sku === sku)?.kind === "consumable" ? "Consumable" : Object.values(iapProducts).some((p) => p.sku === sku) ? "Non-Consumable" : undefined;
const expectFor = (o = {}) => ({ products: kinds, now: NOW, ...o });
const opts = (chain) => ({ rootFingerprints: [chain.root] });

// ---------- JWS ----------
test("gerçek Apple sertifikaları: kök parmak izi sabit; WWDR G6 zinciri kökten doğrulanır", () => {
  const root = Buffer.from(
    "MIICQzCCAcmgAwIBAgIILcX8iNLFS5UwCgYIKoZIzj0EAwMwZzEbMBkGA1UEAwwSQXBwbGUgUm9vdCBDQSAtIEczMSYwJAYDVQQLDB1BcHBsZSBDZXJ0aWZpY2F0aW9uIEF1dGhvcml0eTETMBEGA1UECgwKQXBwbGUgSW5jLjELMAkGA1UEBhMCVVMwHhcNMTQwNDMwMTgxOTA2WhcNMzkwNDMwMTgxOTA2WjBnMRswGQYDVQQDDBJBcHBsZSBSb290IENBIC0gRzMxJjAkBgNVBAsMHUFwcGxlIENlcnRpZmljYXRpb24gQXV0aG9yaXR5MRMwEQYDVQQKDApBcHBsZSBJbmMuMQswCQYDVQQGEwJVUzB2MBAGByqGSM49AgEGBSuBBAAiA2IABJjpLz1AcqTtkyJygRMc3RCV8cWjTnHcFBbZDuWmBSp3ZHtfTjjTuxxEtX/1H7YyYl3J6YRbTzBPEVoA/VhYDKX1DyxNB0cTddqXl5dvMVztK517IDvYuVTZXpmkOlEKMaNCMEAwHQYDVR0OBBYEFLuw3qFYM4iapIqZ3r6966/ayySrMA8GA1UdEwEB/wQFMAMBAf8wDgYDVR0PAQH/BAQDAgEGMAoGCCqGSM49BAMDA2gAMGUCMQCD6cHEFl4aXTQY2e3v9GwOAEZLuN+yRhHFD/3meoyhpmvOwgPUnPWTxnS4at+qIxUCMG1mihDK1A3UT82NQz60imOlM27jbdoXt2QfyFMm+YhidDkLF1vLUagM6BgD56KyKA==",
    "base64",
  );
  const wwdr = Buffer.from(
    "MIIDFjCCApygAwIBAgIUIsGhRwp0c2nvU4YSycafPTjzbNcwCgYIKoZIzj0EAwMwZzEbMBkGA1UEAwwSQXBwbGUgUm9vdCBDQSAtIEczMSYwJAYDVQQLDB1BcHBsZSBDZXJ0aWZpY2F0aW9uIEF1dGhvcml0eTETMBEGA1UECgwKQXBwbGUgSW5jLjELMAkGA1UEBhMCVVMwHhcNMjEwMzE3MjAzNzEwWhcNMzYwMzE5MDAwMDAwWjB1MUQwQgYDVQQDDDtBcHBsZSBXb3JsZHdpZGUgRGV2ZWxvcGVyIFJlbGF0aW9ucyBDZXJ0aWZpY2F0aW9uIEF1dGhvcml0eTELMAkGA1UECwwCRzYxEzARBgNVBAoMCkFwcGxlIEluYy4xCzAJBgNVBAYTAlVTMHYwEAYHKoZIzj0CAQYFK4EEACIDYgAEbsQKC94PrlWmZXnXgtxzdVJL8T0SGYngDRGpngn3N6PT8JMEb7FDi4bBmPhCnZ3/sq6PF/cGcKXWsL5vOteRhyJ45x3ASP7cOB+aao90fcpxSv/EZFbniAbNgZGhIhpIo4H6MIH3MBIGA1UdEwEB/wQIMAYBAf8CAQAwHwYDVR0jBBgwFoAUu7DeoVgziJqkipnevr3rr9rLJKswRgYIKwYBBQUHAQEEOjA4MDYGCCsGAQUFBzABhipodHRwOi8vb2NzcC5hcHBsZS5jb20vb2NzcDAzLWFwcGxlcm9vdGNhZzMwNwYDVR0fBDAwLjAsoCqgKIYmaHR0cDovL2NybC5hcHBsZS5jb20vYXBwbGVyb290Y2FnMy5jcmwwHQYDVR0OBBYEFD8vlCNR01DJmig97bB85c+lkGKZMA4GA1UdDwEB/wQEAwIBBjAQBgoqhkiG92NkBgIBBAIFADAKBggqhkjOPQQDAwNoADBlAjBAXhSq5IyKogMCPtw490BaB677CaEGJXufQB/EqZGd6CSjiCtOnuMTbXVXmxxcxfkCMQDTSPxarZXvNrkxU3TkUMI33yzvFVVRT4wxWJC994OsdcZ4+RGNsYDyR5gmdr0nDGg=",
    "base64",
  );
  assert.equal(fingerprint(root), APPLE_ROOT_G3_SHA256);
  // WWDR G6, "yaprak" yerine konur: zincir, kök sabitleme ve iki gerçek ECDSA-SHA384 imzası geçmeli;
  // WWDR anahtarı P-384 olduğundan yalnız son adım (ES256 işlem imzası) reddedilir.
  const head = b64u(JSON.stringify({ alg: "ES256", x5c: [wwdr.toString("base64"), root.toString("base64")] }));
  const jws = head + "." + b64u("{}") + "." + b64u(Buffer.alloc(64, 1));
  const r = verifyJws(jws, { now: Date.UTC(2026, 11, 1), requireAppleMarkers: false });
  assert.equal(r.ok, false);
  assert.equal(r.code, "signature");
  assert.equal(r.reason, "İşlem imzası geçersiz.");
  // Aynı zincir Apple işaretleri istenince reddedilir (yaprak değil).
  assert.equal(verifyJws(jws, { now: Date.UTC(2026, 11, 1) }).code, "chain");
  // Yanlış kök sabitlemesi reddedilir.
  assert.equal(verifyJws(jws, { now: Date.UTC(2026, 11, 1), rootFingerprints: ["00".repeat(32)], requireAppleMarkers: false }).code, "root");
});

test("geçerli işlem: zincir, kök, imza ve içerik doğrulanır", () => {
  const c = makeChain();
  const r = verifyAppleTransaction(sign(c, payloadFor("cash_250k")), expectFor({ transactionId: "2000000123" }), opts(c));
  assert.equal(r.ok, true);
  assert.equal(r.tx.productId, iapProducts.cash_250k.sku);
  assert.equal(r.tx.revoked, false);
  assert.equal(r.tx.environment, "Sandbox");
});

test("Apple köküne sabitli varsayılan: test zinciri üretimde kabul edilmez", () => {
  const c = makeChain();
  const r = verifyJws(sign(c, payloadFor("cash_250k")), { now: NOW });
  assert.equal(r.ok, false);
  assert.equal(r.code, "root");
});

test("kurcalanmış içerik reddedilir (imza bozulur)", () => {
  const c = makeChain();
  const [h, , s] = sign(c, payloadFor("cash_250k")).split(".");
  const forged = h + "." + b64u(JSON.stringify(payloadFor("cash_10000k"))) + "." + s;
  const r = verifyJws(forged, { ...opts(c), now: NOW });
  assert.equal(r.ok, false);
  assert.equal(r.code, "signature");
});

test("başka anahtarla imzalanmış işlem reddedilir", () => {
  const c = makeChain();
  const stranger = ec("prime256v1");
  const r = verifyJws(sign(c, payloadFor("cash_250k"), { key: stranger.priv }), { ...opts(c), now: NOW });
  assert.equal(r.ok, false);
  assert.equal(r.code, "signature");
});

test("kopuk/yabancı zincir, CA olmayan ara sertifika ve eksik Apple işareti reddedilir", () => {
  const a = makeChain({ interSignedByStranger: true });
  assert.equal(verifyJws(sign(a, payloadFor("cash_250k")), { ...opts(a), now: NOW }).code, "signature");
  const b = makeChain({ interCA: false });
  assert.equal(verifyJws(sign(b, payloadFor("cash_250k")), { ...opts(b), now: NOW }).code, "chain");
  const c = makeChain({ noMarkers: true });
  assert.equal(verifyJws(sign(c, payloadFor("cash_250k")), { ...opts(c), now: NOW }).code, "chain");
  assert.equal(verifyJws(sign(c, payloadFor("cash_250k")), { ...opts(c), now: NOW, requireAppleMarkers: false }).ok, true);
  // Kökü olmayan (yalnız yaprak+ara) zincir kök sabitlemesini geçemez.
  const d = makeChain();
  assert.equal(verifyJws(sign(d, payloadFor("cash_250k"), { x5c: d.x5c.slice(0, 2) }), { ...opts(d), now: NOW }).code, "root");
});

test("süresi dolmuş veya henüz geçerli olmayan sertifika reddedilir", () => {
  const expired = makeChain({ leafTo: NOW - DAY });
  assert.equal(verifyJws(sign(expired, payloadFor("cash_250k")), { ...opts(expired), now: NOW }).code, "validity");
  const early = makeChain({ leafFrom: NOW + DAY });
  assert.equal(verifyJws(sign(early, payloadFor("cash_250k")), { ...opts(early), now: NOW }).code, "validity");
});

test("algoritma ve biçim: none/HS256, eksik x5c, bozuk dizgi reddedilir", () => {
  const c = makeChain();
  assert.equal(verifyJws(sign(c, payloadFor("cash_250k"), { alg: "none" }), { ...opts(c), now: NOW }).code, "algorithm");
  assert.equal(verifyJws(sign(c, payloadFor("cash_250k"), { alg: "HS256" }), { ...opts(c), now: NOW }).code, "algorithm");
  assert.equal(verifyJws(sign(c, payloadFor("cash_250k"), { x5c: [] }), { ...opts(c), now: NOW }).code, "chain");
  for (const bad of ["", "a.b", "a.b.c.d", "###.###.###", "e30.e30."]) assert.equal(verifyJws(bad, { ...opts(c), now: NOW }).ok, false, bad);
  assert.equal(verifyJws(undefined, opts(c)).ok, false);
});

test("içerik denetimi: bundleId, ürün, tür, ortam, işlem kimliği, tarih", () => {
  const ok = payloadFor("premium_empire");
  assert.equal(checkTransaction(ok, expectFor()).ok, true);
  assert.equal(checkTransaction({ ...ok, bundleId: "com.baska.uygulama" }, expectFor()).code, "bundle");
  assert.equal(checkTransaction({ ...ok, productId: "com.fabrikator.oyun.hile" }, expectFor()).code, "product");
  assert.equal(checkTransaction({ ...ok, type: "Consumable" }, expectFor()).code, "product");
  assert.equal(checkTransaction({ ...ok, environment: "Xcode" }, expectFor()).code, "environment");
  assert.equal(checkTransaction({ ...ok, transactionId: undefined }, expectFor()).code, "transaction");
  assert.equal(checkTransaction(ok, expectFor({ transactionId: "999" })).code, "transaction");
  assert.equal(checkTransaction(ok, expectFor({ productId: iapProducts.cash_250k.sku })).code, "product");
  assert.equal(checkTransaction({ ...ok, purchaseDate: NOW + 30 * DAY }, expectFor()).code, "payload");
  assert.equal(checkTransaction({ ...ok, transactionId: 2000000123 }, expectFor()).tx.transactionId, "2000000123");
  assert.equal(checkTransaction({ ...ok, environment: "Production" }, expectFor()).ok, true);
});

test("iade edilmiş işlem (revocationDate) imzası geçerli olsa da iade olarak işaretlenir", () => {
  const c = makeChain();
  const jws = sign(c, payloadFor("premium_production", { revocationDate: NOW - 1000, revocationReason: 0 }));
  const r = verifyAppleTransaction(jws, expectFor(), opts(c));
  assert.equal(r.ok, true);
  assert.equal(r.tx.revoked, true);
});

// ---------- İşleme hattı ----------
function db(t) {
  const sql = new DatabaseSync(":memory:");
  t.after(() => sql.isOpen && sql.close());
  return {
    execSync: (q) => sql.exec(q),
    getFirstSync: (q, ...a) => sql.prepare(q).get(...a),
    runSync: (q, ...a) => sql.prepare(q).run(...a),
  };
}
function rig(t, o = {}) {
  const d = db(t);
  openWorkshop(d, NOW);
  const chain = makeChain();
  const finished = [];
  const events = [];
  let clock = NOW;
  const base = {
    platform: o.platform ?? "ios",
    now: () => clock,
    grant: (source, txId, id) => {
      try {
        const r = grantReward(d, source, txId, id, clock);
        return { ok: true, duplicate: r.duplicate, amount: r.amount };
      } catch (e) {
        return { ok: false, error: e.message };
      }
    },
    rewarded: (tx) => hasLedger(d, tx),
    owned: () => read(d).owned,
    // finish anında kasa/defter çoktan yazılmış olmalı.
    finish: async (p, c) => {
      if (o.finishFails) throw new Error("finish");
      finished.push({ p, c, ledger: hasLedger(d, transactionKey(p, o.platform ?? "ios")) });
    },
    verifyJws: (jws, expect) => verifyAppleTransaction(jws, expect, opts(chain)),
    track: (e, p) => events.push([e, p]),
    ...o.deps,
  };
  const tick = (ms = 1000) => (clock += ms);
  const purchase = (id, over = {}, payload = {}) => ({
    id: "2000000123",
    productId: iapProducts[id].sku,
    transactionId: "2000000123",
    purchaseState: "purchased",
    purchaseToken: sign(chain, payloadFor(id, payload)),
    ...over,
  });
  return { d, chain, base, finished, events, purchase, tick };
}

test("iOS tüketilebilir: doğrula -> ödül -> finish (finish'ten önce defter yazılmış)", async (t) => {
  const r = rig(t);
  const o = await processPurchase(r.base, r.purchase("cash_250k"), "live");
  assert.equal(o.kind, "granted");
  assert.equal(o.amount, 25_000_000);
  assert.equal(r.finished.length, 1);
  assert.equal(r.finished[0].c, true);
  assert.equal(r.finished[0].ledger, true);
  const g = read(r.d);
  assert.equal(g.grants, 25_000_000);
  assert.equal(assets(g) - debt(g), equity(g));
  validate(g);
  assert.deepEqual(r.events.at(-1), ["purchase_complete", { product: "cash_250k", duplicate: false }]);
});

test("aynı işlem tekrar gelirse ikinci ödül yok; finish yeniden denenir", async (t) => {
  const r = rig(t);
  const p = r.purchase("cash_750k");
  await processPurchase(r.base, p, "live");
  const cash = read(r.d).cash;
  const o = await processPurchase(r.base, p, "scan");
  assert.equal(o.kind, "duplicate");
  assert.equal(r.events.filter(([type]) => type === "purchase_complete").length, 1);
  assert.equal(read(r.d).cash, cash);
  assert.equal(r.finished.length, 2);
  assert.equal(read(r.d).grants, 75_000_000);
});

test("ödül yazılamazsa finish ÇAĞRILMAZ; sonra aynı işlem tek ödülle tamamlanır", async (t) => {
  const r = rig(t);
  const p = r.purchase("cash_250k");
  let busy = true;
  const deps = { ...r.base, grant: (s, tx, id) => (busy ? { ok: false, error: "meşgul" } : r.base.grant(s, tx, id)) };
  const first = await processPurchase(deps, p, "live");
  assert.equal(first.kind, "retry");
  assert.equal(r.finished.length, 0);
  assert.equal(read(r.d).grants, 0);
  busy = false;
  const second = await processPurchase(deps, p, "live");
  assert.equal(second.kind, "granted");
  assert.equal(r.finished.length, 1);
  assert.equal(read(r.d).grants, 25_000_000);
});

test("finish başarısız olsa da ödül kalıcıdır; yeniden gelince çift ödül olmaz, finish tamamlanır", async (t) => {
  const r = rig(t, { finishFails: true });
  const p = r.purchase("cash_250k");
  const first = await processPurchase(r.base, p, "live");
  assert.equal(first.kind, "granted");
  assert.equal(first.finished, false);
  assert.equal(read(r.d).grants, 25_000_000);
  const fixed = { ...r.base, finish: async (pp, c) => r.finished.push({ pp, c }) };
  const again = await processPurchase(fixed, p, "scan");
  assert.equal(again.kind, "duplicate");
  assert.equal(again.finished, true);
  assert.equal(read(r.d).grants, 25_000_000);
});

test("doğrulanamayan/sahte işlem ASLA ödüllendirilmez ve bitirilmez", async (t) => {
  const r = rig(t);
  const fake = r.purchase("cash_10000k", { purchaseToken: "aaa.bbb.ccc" });
  assert.equal((await processPurchase(r.base, fake, "live")).kind, "rejected");
  const stranger = makeChain();
  const forged = r.purchase("cash_10000k", { purchaseToken: sign(stranger, payloadFor("cash_10000k")) });
  assert.equal((await processPurchase(r.base, forged, "live")).kind, "rejected");
  // İmza geçerli ama başka uygulamanın işlemi / başka ürün kimliği.
  const other = r.purchase("cash_10000k", {}, { bundleId: "com.baska" });
  assert.equal((await processPurchase(r.base, other, "live")).kind, "rejected");
  const mismatch = r.purchase("cash_10000k", { transactionId: "111" });
  assert.equal((await processPurchase(r.base, mismatch, "live")).kind, "rejected");
  const noToken = r.purchase("cash_10000k", { purchaseToken: null });
  assert.equal((await processPurchase(r.base, noToken, "live")).kind, "rejected");
  const noTx = r.purchase("cash_10000k", { transactionId: "" });
  assert.equal((await processPurchase(r.base, noTx, "live")).kind, "rejected");
  assert.equal(read(r.d).grants, 0);
  assert.equal(r.finished.length, 0);
});

test("JWS purchase içinde yoksa mağazadan istenir ve doğrulanır", async (t) => {
  const r = rig(t);
  const jws = sign(r.chain, payloadFor("cash_250k"));
  let asked = "";
  const deps = { ...r.base, fetchJws: async (sku) => ((asked = sku), jws) };
  const o = await processPurchase(deps, r.purchase("cash_250k", { purchaseToken: null }), "live");
  assert.equal(o.kind, "granted");
  assert.equal(asked, iapProducts.cash_250k.sku);
});

test("bekleyen (Ask to Buy) ve bilinmeyen ürün: ödül yok, finish yok", async (t) => {
  const r = rig(t);
  assert.equal((await processPurchase(r.base, r.purchase("cash_250k", { purchaseState: "pending" }), "live")).kind, "pending");
  assert.equal((await processPurchase(r.base, { productId: "x.y.z", transactionId: "1" }, "live")).kind, "ignored");
  assert.equal(read(r.d).grants, 0);
  assert.equal(r.finished.length, 0);
});

test("kalıcı avantaj: para vermez; finish tüketilemez olarak", async (t) => {
  const r = rig(t);
  const o = await processPurchase(r.base, r.purchase("premium_empire", { transactionId: "e1" }, { transactionId: "e1" }), "live");
  assert.equal(o.kind, "granted");
  assert.equal(r.finished[0].c, false);
  const g = read(r.d);
  assert.deepEqual(g.owned, ["production", "luxury", "empire"]);
  assert.equal(g.grants, 0);
  assert.equal(g.cash, CAPITAL);
  validate(g);
});

test("geri yükleme: yeni cihazda kalıcı avantaj PARASIZ geri gelir; tekrar değişiklik yok; tüketilebilir yok sayılır", async (t) => {
  const r = rig(t); // boş defter = yeni cihaz / yeniden kurulum
  const empire = r.purchase("premium_empire", { transactionId: "e1" }, { transactionId: "e1" });
  const o = await processPurchase(r.base, empire, "restore");
  assert.equal(o.kind, "restored");
  const g = read(r.d);
  assert.deepEqual(g.owned, ["production", "luxury", "empire"]);
  assert.equal(g.grants, 0);
  assert.equal(g.cash, read(r.d).cash);
  assert.equal(r.finished.length, 0);
  assert.equal((await processPurchase(r.base, empire, "restore")).kind, "unchanged");
  const coins = r.purchase("cash_250k");
  assert.equal((await processPurchase(r.base, coins, "restore")).kind, "ignored");
  assert.equal(read(r.d).grants, 0);
  validate(read(r.d));
});

test("iade: kalıcı avantaj kaldırılır, kasa/grants korunur; tekrar gelirse etkisiz", async (t) => {
  const r = rig(t);
  const buy = r.purchase("premium_empire", { transactionId: "e1" }, { transactionId: "e1" });
  await processPurchase(r.base, buy, "live");
  const before = read(r.d);
  r.tick();
  const refunded = r.purchase("premium_empire", { transactionId: "e1" }, { transactionId: "e1", revocationDate: NOW - 10 });
  const o = await processPurchase(r.base, refunded, "live");
  assert.equal(o.kind, "revoked");
  const after = read(r.d);
  assert.deepEqual(after.owned, []);
  assert.equal(after.cash, before.cash);
  assert.equal(after.grants, 0);
  assert.equal(assets(after) - debt(after), equity(after));
  validate(after);
  assert.equal(r.finished.at(-1).c, false);
  assert.equal((await processPurchase(r.base, refunded, "live")).kind, "revoked");
  assert.deepEqual(read(r.d).owned, []);
  // İade edilmiş işlem geri yüklemeyle geri gelmez.
  assert.equal((await processPurchase(r.base, refunded, "restore")).kind, "ignored");
  // Başka (geçerli) satın alma geri yüklenince avantaj eşitlenir.
  const production = r.purchase("premium_production", { transactionId: "p1" }, { transactionId: "p1" });
  assert.equal((await processPurchase(r.base, production, "restore")).kind, "restored");
  assert.deepEqual(read(r.d).owned, ["production"]);
});

test("tek avantajın iadesi imparatorluğu da düşürür (kayıt değişmezi), diğerleri kalır", async (t) => {
  const r = rig(t);
  await processPurchase(r.base, r.purchase("luxury_factory", { transactionId: "l1" }, { transactionId: "l1" }), "live");
  await processPurchase(r.base, r.purchase("premium_production", { transactionId: "p1" }, { transactionId: "p1" }), "live");
  assert.deepEqual(read(r.d).owned, ["production", "luxury"]);
  await processPurchase(r.base, r.purchase("luxury_factory", { transactionId: "l1" }, { transactionId: "l1", revocationDate: NOW }), "live");
  assert.deepEqual(read(r.d).owned, ["production"]);
  validate(read(r.d));
});

test("tüketilebilir paket iadesi: kasadan para ÇEKİLMEZ, yalnız deftere not", async (t) => {
  const r = rig(t);
  await processPurchase(r.base, r.purchase("cash_250k"), "live");
  const before = read(r.d);
  const o = await processPurchase(r.base, r.purchase("cash_250k", {}, { revocationDate: NOW }), "live");
  assert.equal(o.kind, "revoked");
  const after = read(r.d);
  assert.equal(after.cash, before.cash);
  assert.equal(after.grants, before.grants);
  assert.equal(hasLedger(r.d, "revoke:2000000123"), true);
  assert.equal(r.finished.at(-1).c, true);
});

test("doğrudan apply ile restore:/revoke: yazılamaz", (t) => {
  const d = db(t);
  const g = openWorkshop(d, NOW);
  for (const id of ["restore:premium_empire", "revoke:production", "iap:cash_250k"])
    assert.throws(() => apply(d, "grant", g.rev, NOW + 1, { id }), /doğrulanmış işlem/);
  assert.throws(() => grantReward(d, "iap", "x", "restore:cash_250k", NOW + 2), /kalıcı avantaj/);
  assert.throws(() => grantReward(d, "iap", "y", "revoke:hile", NOW + 3), /Avantaj bulunamadı/);
});

test("Android: sunucu doğrulaması yapılandırılmadıysa ÖDÜL YOK (kapalı başarısızlık)", async (t) => {
  const r = rig(t, { platform: "android" });
  const p = { productId: iapProducts.cash_250k.sku, transactionId: "GPA.1", purchaseToken: "play-token", purchaseState: "purchased" };
  const o = await processPurchase(r.base, p, "live");
  assert.equal(o.kind, "rejected");
  assert.match(o.message, /Android satın alma doğrulaması yapılandırılmadı/);
  assert.equal(read(r.d).grants, 0);
  assert.equal(r.finished.length, 0);
});

test("Android: sunucu onayıyla ödül ve finish; reddedilirse ödül yok; geçici hata yeniden denenir", async (t) => {
  const seen = [];
  const answer = { current: { ok: true, revoked: false } };
  const r = rig(t, {
    platform: "android",
    deps: { verifyUrl: "https://dogrula.example/", remote: async (url, req) => (seen.push([url, req]), answer.current) },
  });
  const p = { productId: iapProducts.cash_250k.sku, transactionId: "GPA.1", purchaseToken: "play-token", purchaseState: "purchased", isAcknowledgedAndroid: false };
  answer.current = { ok: false, reason: "x", retryable: true };
  assert.equal((await processPurchase(r.base, p, "live")).kind, "retry");
  answer.current = { ok: false, reason: "x", retryable: false };
  assert.equal((await processPurchase(r.base, p, "live")).kind, "rejected");
  assert.equal(read(r.d).grants, 0);
  assert.equal(r.finished.length, 0);
  answer.current = { ok: true, revoked: false };
  const o = await processPurchase(r.base, p, "live");
  assert.equal(o.kind, "granted");
  assert.equal(r.finished.length, 1);
  assert.equal(seen[0][1].token, "play-token");
  assert.equal(seen[0][1].platform, "android");
  assert.equal(transactionKey(p, "android"), "play:GPA.1");
  assert.equal(read(r.d).grants, 25_000_000);
  // Sunucu iade bildirirse avantaj/ödül değil iade yolu.
  answer.current = { ok: true, revoked: true };
  const refunded = await processPurchase(r.base, { ...p, transactionId: "GPA.2", purchaseToken: "t2" }, "live");
  assert.equal(refunded.kind, "revoked");
});

test("Android açılış taraması: yalnız tüketilmemiş/onaysız işlemler; onaylı kalıcı olanlar yalnız geri yüklemeyle", () => {
  const sku = (id) => iapProducts[id].sku;
  assert.equal(isUnfinished({ productId: sku("cash_250k") }, "android"), true);
  assert.equal(isUnfinished({ productId: sku("premium_empire"), isAcknowledgedAndroid: false }, "android"), true);
  assert.equal(isUnfinished({ productId: sku("premium_empire"), isAcknowledgedAndroid: true }, "android"), false);
  assert.equal(isUnfinished({ productId: "x" }, "android"), false);
  assert.equal(transactionKey({ productId: "x", purchaseToken: "abc" }, "android").startsWith("play-token:"), true);
  assert.equal(transactionKey({ productId: "x" }, "ios"), "");
});

test("iOS'ta sunucu 501 verirse yerel doğrulama yeterli; sunucu reddederse ödül yok", async (t) => {
  const answer = { current: { ok: false, reason: "", retryable: false, unsupported: true } };
  const r = rig(t, { deps: { verifyUrl: "https://dogrula.example/", remote: async () => answer.current } });
  assert.equal((await processPurchase(r.base, r.purchase("cash_250k"), "live")).kind, "granted");
  answer.current = { ok: false, reason: "", retryable: false };
  assert.equal((await processPurchase(r.base, r.purchase("cash_750k", { transactionId: "2" }, { transactionId: "2" }), "live")).kind, "rejected");
  assert.equal(read(r.d).grants, 25_000_000);
});

// ---------- Uzak doğrulama istemcisi ----------
const fakeFetch = (status, body) => async () => ({ ok: status >= 200 && status < 300, status, json: async () => body });
const req = { platform: "android", productId: "p", transactionId: "o1", token: "t", appId: "a" };
test("uzak doğrulama istemcisi: yanıtı ürün ve işlemle eşleştirir", async () => {
  assert.deepEqual(await verifyRemote("u", req, fakeFetch(200, { valid: true, productId: "p", transactionId: "o1", revoked: false })), { ok: true, revoked: false, orderId: undefined });
  assert.equal((await verifyRemote("u", req, fakeFetch(200, { valid: true, productId: "q" }))).ok, false);
  assert.equal((await verifyRemote("u", req, fakeFetch(200, { valid: true, productId: "p", transactionId: "o2" }))).ok, false);
  assert.equal((await verifyRemote("u", req, fakeFetch(200, { valid: false }))).retryable, false);
  assert.equal((await verifyRemote("u", req, fakeFetch(503, {}))).retryable, true);
  assert.equal((await verifyRemote("u", req, fakeFetch(501, {}))).unsupported, true);
  const down = await verifyRemote("u", req, async () => {
    throw new Error("ağ");
  });
  assert.equal(down.ok, false);
  assert.equal(down.retryable, true);
});

// ---------- Worker ----------
const rsa = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const account = {
  client_email: "dogrula@proje.iam.gserviceaccount.com",
  private_key: rsa.privateKey.export({ type: "pkcs8", format: "pem" }),
  token_uri: "https://oauth2.example/token",
};
const env = { GOOGLE_SERVICE_ACCOUNT_JSON: JSON.stringify(account) };
async function call(body, e = env, google = {}) {
  const real = globalThis.fetch;
  const log = [];
  globalThis.fetch = async (url, init) => {
    log.push(String(url));
    if (String(url).startsWith("https://oauth2.example/token")) return new Response(JSON.stringify({ access_token: "AT", expires_in: 3600 }));
    if (String(url).includes("androidpublisher")) return new Response(JSON.stringify(google.body ?? {}), { status: google.status ?? 200 });
    return new Response("{}", { status: 404 });
  };
  try {
    const res = await worker.fetch(new Request("https://w.example/", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }), e);
    return { status: res.status, body: await res.json(), log };
  } finally {
    globalThis.fetch = real;
  }
}
const wreq = (o = {}) => ({ v: 1, platform: "android", productId: iapProducts.cash_250k.sku, transactionId: "GPA.1", token: "tok", appId: "com.fabrikator.oyun", ...o });
test("Worker: Google purchaseState 0 geçerli, 1 iade, 2 bekliyor, 404 geçersiz", async () => {
  const ok = await call(wreq(), env, { body: { purchaseState: 0, orderId: "GPA.1" } });
  assert.equal(ok.status, 200);
  assert.deepEqual(ok.body, { valid: true, productId: iapProducts.cash_250k.sku, transactionId: "GPA.1", orderId: "GPA.1", revoked: false });
  assert.ok(ok.log.some((u) => u.includes("/purchases/products/") && u.includes("/tokens/tok")));
  assert.equal((await call(wreq(), env, { body: { purchaseState: 1, orderId: "GPA.1" } })).body.revoked, true);
  assert.equal((await call(wreq(), env, { body: { purchaseState: 2 } })).body.valid, false);
  assert.equal((await call(wreq(), env, { status: 404 })).body.valid, false);
  assert.equal((await call(wreq(), env, { status: 503 })).status, 502);
  assert.equal((await call(wreq(), env, { body: { purchaseState: 0, orderId: "BASKA" } })).body.valid, false);
});

test("Worker: bilinmeyen ürün, yanlış paket, bozuk gövde, yapılandırılmamış platform", async () => {
  assert.equal((await call(wreq({ productId: "hile" }))).status, 400);
  assert.equal((await call(wreq({ appId: "com.baska" }))).body.valid, false);
  assert.equal((await call("{bozuk")).status, 400);
  assert.equal((await call(wreq(), {})).status, 501);
  assert.equal((await call(wreq({ platform: "ios", transactionId: "123", appId: BUNDLE_ID }))).status, 501);
  assert.equal((await call(wreq({ token: "" }))).status, 400);
  const get = await worker.fetch(new Request("https://w.example/", { method: "GET" }), env);
  assert.equal(get.status, 200);
  assert.equal((await worker.fetch(new Request("https://w.example/x", { method: "POST", body: "{}" }), env)).status, 404);
});

// ---------- Ekonomi ----------
test("paket karşılığı: yatırım toplamı gerçek oyun verisinden hesaplanır", () => {
  const e = investmentTotal();
  assert.equal(e.plants, 82_000_000);
  assert.equal(e.research, 61_500_000);
  assert.equal(e.exchange, 127_000_000);
  assert.equal(e.total, 270_500_000);
  assert.ok(Math.abs(packRatio(iapProducts.cash_250k.cash) - 0.0924) < 0.001);
  assert.ok(packRatio(iapProducts.cash_2500k.cash) < 1);
  assert.ok(packRatio(iapProducts.cash_10000k.cash) > 3.5);
});

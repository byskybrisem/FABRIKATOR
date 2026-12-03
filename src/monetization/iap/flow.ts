// Satın alma işleme hattı: doğrula -> ödül ver -> mağaza işlemini bitir. Saf mantık (React/native yok);
// Node'da sahte mağaza ve gerçek kayıt defteriyle test edilir (tests/iap.test.mjs).
//
// Güvenlik kuralları:
//  1. Ödül YALNIZ doğrulanmış işlemle verilir. Doğrulanamayan/sahte işlem ASLA ödüllendirilmez.
//  2. `finishTransaction` YALNIZ ödül (veya "zaten ödüllendirilmiş") sonrası çağrılır. Ödül yazılamazsa
//     işlem bitirilmez: mağaza bir sonraki açılışta aynı işlemi yeniden getirir, kayıp olmaz.
//  3. Aynı işlemden ikinci ödül olmaz: ödül defteri (reward_ledger) işlem kimliğine bağlıdır; sıra
//     "önce defter+kasa (tek SQL işlemi), sonra finish" olduğundan araya giren çökme çift ödül yaratmaz.
//  4. Android'de jeton cihazda doğrulanamaz: sunucu doğrulaması yoksa ödül verilmez (kapalı başarısızlık).
import { sha256 } from "@noble/hashes/sha2.js";
import { iapBySku, type Entitlement, type IapId, type IapProduct } from "../catalog.ts";
import { BUNDLE_ID, verifyAppleTransaction, type AppleTransaction, type ExpectedKind, type TransactionExpect, type VerifyFailure } from "./jws.ts";
import { verifyRemote, type RemoteRequest, type RemoteResult } from "./remote.ts";
import { iapText } from "./strings.ts";

export const PACKAGE_NAME = "com.fabrikator.oyun";

/** expo-iap `Purchase` türünün bu hattın kullandığı alt kümesi (yapısal: gerçek nesne doğrudan uyar). */
export type StorePurchase = {
  id?: string | null;
  productId: string;
  transactionId?: string | null;
  /** iOS: imzalı işlem (JWS). Android: Play satın alma jetonu. */
  purchaseToken?: string | null;
  purchaseState?: string | null;
  jwsRepresentationIOS?: string | null;
  isAcknowledgedAndroid?: boolean | null;
  packageNameAndroid?: string | null;
};

export type GrantResult = { ok: true; duplicate: boolean; amount: number } | { ok: false; error: string };

export type Origin =
  /** Mağaza bildirimi (alım sonucu veya yeniden getirilen bitmemiş işlem): ilk ödül yolu. */
  | "live"
  /** Açılışta bekleyen/bitmemiş işlem taraması: `live` ile aynı yol. */
  | "scan"
  /** Oyuncunun "Geri yükle" dokunuşu: yalnız kalıcı avantajlar, para YOK. */
  | "restore";

export type FlowDeps = {
  platform: "ios" | "android";
  now: () => number;
  grant: (source: "iap", txId: string, id: string) => GrantResult;
  rewarded: (txId: string) => boolean;
  owned: () => readonly Entitlement[];
  finish: (purchase: StorePurchase, isConsumable: boolean) => Promise<void>;
  /** iOS: purchase içinde JWS yoksa mağazadan iste (getTransactionJwsIOS). */
  fetchJws?: (sku: string) => Promise<string | null>;
  /** `EXPO_PUBLIC_PURCHASE_VERIFY_URL`; Android'de zorunlu. */
  verifyUrl?: string;
  /** Test için enjekte edilebilir. */
  remote?: (url: string, req: RemoteRequest) => Promise<RemoteResult>;
  verifyJws?: (jws: string, expect: TransactionExpect) => ReturnType<typeof verifyAppleTransaction>;
  track?: (event: "purchase_complete" | "purchase_fail", params: Record<string, string | number | boolean>) => void;
};

export type Outcome =
  | { kind: "granted"; id: IapId; amount: number; message: string; finished: boolean }
  | { kind: "duplicate"; id: IapId; message: string; finished: boolean }
  | { kind: "restored"; id: IapId; message: string }
  | { kind: "unchanged"; id: IapId; message: string }
  | { kind: "revoked"; id: IapId; message: string; finished: boolean }
  | { kind: "pending"; message: string }
  /** Kalıcı ret: ödül verilmedi, işlem bitirilmedi. */
  | { kind: "rejected"; message: string; detail: string }
  /** Geçici sorun (ağ, kayıt meşgul): ödül verilmedi, işlem bitirilmedi; sonra yeniden denenir. */
  | { kind: "retry"; message: string; detail: string }
  | { kind: "ignored"; message: string };

const kindOf = (p: IapProduct): ExpectedKind => (p.kind === "consumable" ? "Consumable" : "Non-Consumable");
const looksLikeJws = (s: unknown): s is string => typeof s === "string" && /^[\w-]+\.[\w-]+\.[\w-]+$/.test(s);
const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");

/** Ödül defteri anahtarı: iOS transactionId, Android orderId; yoksa jetonun özeti. Boş olamaz. */
export function transactionKey(p: StorePurchase, platform: "ios" | "android"): string {
  const t = p.transactionId?.trim();
  if (t && t.length <= 150) return (platform === "android" ? "play:" : "") + t;
  if (platform === "android" && p.purchaseToken) return "play-token:" + hex(sha256(Uint8Array.from(p.purchaseToken, (c) => c.charCodeAt(0) & 0xff)));
  return "";
}

async function iosTransaction(d: FlowDeps, p: StorePurchase, product: IapProduct): Promise<{ ok: true; tx: AppleTransaction } | { ok: false; failure: VerifyFailure | { code: "missing"; reason: string } }> {
  let jws = looksLikeJws(p.purchaseToken) ? p.purchaseToken : looksLikeJws(p.jwsRepresentationIOS) ? p.jwsRepresentationIOS : null;
  if (!jws && d.fetchJws) {
    try {
      const got = await d.fetchJws(product.sku);
      if (looksLikeJws(got)) jws = got;
    } catch {
      // Aşağıda "yok" olarak ele alınır.
    }
  }
  if (!jws) return { ok: false, failure: { code: "missing", reason: "İmzalı işlem alınamadı." } };
  const expect: TransactionExpect = {
    bundleId: BUNDLE_ID,
    products: (sku) => {
      const x = iapBySku(sku);
      return x ? kindOf(x) : undefined;
    },
    transactionId: p.transactionId ?? undefined,
    productId: p.productId,
    now: d.now(),
  };
  const r = (d.verifyJws ?? verifyAppleTransaction)(jws, expect);
  return r.ok ? r : { ok: false, failure: r };
}

/**
 * Tek bir mağaza işlemini işler. Asla fırlatmaz. `origin` "restore" ise yalnız kalıcı avantajlar
 * geri yazılır (para YOK); diğerlerinde ilk ödül yolu çalışır.
 */
export async function processPurchase(d: FlowDeps, p: StorePurchase, origin: Origin): Promise<Outcome> {
  const emit = d.track ?? (() => {});
  const product = iapBySku(p.productId);
  if (!product) return { kind: "ignored", message: iapText.unknownProduct };
  const reject = (detail: string, message: string = iapText.verifyFail): Outcome => {
    emit("purchase_fail", { product: product.id, reason: detail });
    return { kind: "rejected", message, detail };
  };
  const retry = (detail: string, message: string): Outcome => {
    emit("purchase_fail", { product: product.id, reason: detail });
    return { kind: "retry", message, detail };
  };
  if (p.purchaseState === "pending") return { kind: "pending", message: iapText.pending };
  const key = transactionKey(p, d.platform);
  if (!key) return reject("no_transaction_id");
  if (origin === "restore" && product.kind === "consumable") return { kind: "ignored", message: iapText.restoreNone };

  // --- 1) Doğrulama ---
  let revoked = false;
  if (d.platform === "ios") {
    const r = await iosTransaction(d, p, product);
    if (!r.ok) return reject(r.failure.code, iapText.verifyFail);
    revoked = r.tx.revoked;
  } else if (!d.verifyUrl) {
    // Play jetonu cihazda güvenle doğrulanamaz: sunucu doğrulaması olmadan ödül YOK.
    return reject("android_verify_unconfigured", iapText.androidVerifyOff);
  }
  if (d.verifyUrl) {
    const token = d.platform === "android" ? p.purchaseToken : looksLikeJws(p.purchaseToken) ? p.purchaseToken : p.jwsRepresentationIOS;
    if (!token) return reject("no_token");
    const call = d.remote ?? verifyRemote;
    const remote = await call(d.verifyUrl, {
      platform: d.platform,
      productId: p.productId,
      transactionId: p.transactionId?.trim() ?? "",
      token,
      appId: d.platform === "ios" ? BUNDLE_ID : (p.packageNameAndroid ?? PACKAGE_NAME),
    });
    // iOS'ta sunucu doğrulaması yalnız ek güvencedir: sunucu iOS için yapılandırılmamışsa (501) atlanır;
    // yerel JWS doğrulaması zaten başarılıdır. Android'de atlanamaz.
    if (!remote.ok && remote.unsupported && d.platform === "ios") {
      // Yerel doğrulama yeterli.
    } else if (!remote.ok) return remote.retryable ? retry("remote_unavailable", iapText.verifyRetry) : reject("remote_invalid");
    else if (remote.revoked) revoked = true;
  }

  const consumable = product.kind === "consumable";
  const finishNow = async (): Promise<boolean> => {
    try {
      await d.finish(p, consumable);
      return true;
    } catch {
      return false;
    }
  };

  // --- 2) İade / iptal ---
  if (revoked) {
    if (origin === "restore") return { kind: "ignored", message: iapText.restoreNone };
    // Kalıcı avantaj kaldırılır; tüketilebilir paketin parası kasadan geri ÇEKİLMEZ (yalnız deftere not).
    const ids = consumable ? ["revoke:cash"] : product.entitlements.length === 3 ? ["revoke:empire"] : product.entitlements.map((e) => "revoke:" + e);
    for (const id of ids) {
      const r = d.grant("iap", "revoke:" + key + (ids.length > 1 ? ":" + id : ""), id);
      if (!r.ok) return retry("revoke_failed", iapText.grantFail);
    }
    emit("purchase_fail", { product: product.id, reason: "revoked" });
    return { kind: "revoked", id: product.id, message: consumable ? iapText.revokedCash : iapText.revokedAdvantage, finished: await finishNow() };
  }

  // --- 3) Geri yükleme (yalnız kalıcı avantajlar, para yok) ---
  const restoreMode = origin === "restore" && !consumable;
  if (restoreMode) {
    const have = new Set(d.owned());
    if (product.entitlements.every((e) => have.has(e))) return { kind: "unchanged", id: product.id, message: iapText.restoreSame };
    const r = d.grant("iap", "restore:" + key + ":" + d.now(), "restore:" + product.id);
    if (!r.ok) return retry("restore_grant_failed", iapText.grantFail);
    // Android: onaylanmamış kalıcı işlem 3 gün içinde onaylanmazsa Google iade eder.
    if (d.platform === "android" && p.isAcknowledgedAndroid === false) await finishNow();
    return { kind: "restored", id: product.id, message: iapText.restoreDone(1) };
  }

  // --- 4) İlk ödül: defter+kasa (tek SQL işlemi) -> ancak sonra finish ---
  const g = d.grant("iap", key, "iap:" + product.id);
  if (!g.ok) return retry("grant_failed", iapText.grantFail);
  const finished = await finishNow();
  emit("purchase_complete", { product: product.id, duplicate: g.duplicate });
  if (g.duplicate) return { kind: "duplicate", id: product.id, message: finished ? iapText.doneTitle : iapText.finishFail, finished };
  return { kind: "granted", id: product.id, amount: g.amount, message: finished ? iapText.doneTitle : iapText.finishFail, finished };
}

/**
 * Açılış taraması: bekleyen/bitmemiş işlemleri `live` yolundan geçirir. iOS'ta StoreKit bitmemiş işlemleri
 * zaten yeniden gönderir; tarama Android'in bitirilmemiş (onaylanmamış/tüketilmemiş) işlemleri içindir.
 * Zaten onaylanmış kalıcı satın alımlar (yeni cihaz/yeniden kurulum) BURADA işlenmez: bunlar yalnız
 * oyuncunun "Geri yükle" dokunuşuyla, parasız geri yazılır (yeniden kurulumla bonus çiftleme olmaz).
 */
export function isUnfinished(p: StorePurchase, platform: "ios" | "android"): boolean {
  const product = iapBySku(p.productId);
  if (!product) return false;
  if (product.kind === "consumable") return true;
  return platform === "android" ? p.isAcknowledgedAndroid === false : false;
}

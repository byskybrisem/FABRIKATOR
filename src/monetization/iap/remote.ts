// Sunucu tarafı satın alma doğrulaması istemcisi (server/purchase-verify Worker'ı).
// `EXPO_PUBLIC_PURCHASE_VERIFY_URL` tanımlıysa kullanılır. Android'de ZORUNLUDUR (Play jetonu cihazda
// güvenle doğrulanamaz); iOS'ta isteğe bağlı ek doğrulamadır. Gizli anahtar istemcide YOKTUR.
export type RemoteRequest = {
  platform: "ios" | "android";
  productId: string;
  /** Mağaza işlem kimliği (Play orderId / App Store transactionId); yoksa boş. */
  transactionId: string;
  /** Android: Play satın alma jetonu. iOS: imzalı işlem (JWS). */
  token: string;
  /** iOS bundleId / Android paket adı. */
  appId: string;
};
export type RemoteResult =
  | { ok: true; revoked: boolean; orderId?: string }
  | {
      ok: false;
      reason: string;
      /** Ağ/sunucu geçici hatası: işlem bitirilmez, sonra yeniden denenir. */
      retryable: boolean;
      /** Sunucu bu platformu doğrulamak üzere yapılandırılmamış (501). iOS'ta isteğe bağlı doğrulama atlanır. */
      unsupported?: boolean;
    };

export type Fetch = (url: string, init: { method: "POST"; headers: Record<string, string>; body: string; signal?: AbortSignal }) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>;

export const REMOTE_TIMEOUT_MS = 15_000;

export async function verifyRemote(url: string, req: RemoteRequest, doFetch: Fetch = fetch as unknown as Fetch, timeoutMs = REMOTE_TIMEOUT_MS): Promise<RemoteResult> {
  const ctl = typeof AbortController === "function" ? new AbortController() : undefined;
  const timer = ctl ? setTimeout(() => ctl.abort(), timeoutMs) : undefined;
  try {
    const res = await doFetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ v: 1, ...req }),
      signal: ctl?.signal,
    });
    if (res.status === 501) return { ok: false, reason: "Sunucu bu platformu doğrulamıyor.", retryable: false, unsupported: true };
    if (res.status >= 500 || res.status === 429) return { ok: false, reason: "Doğrulama sunucusu şu an yanıt vermiyor.", retryable: true };
    let body: unknown;
    try {
      body = await res.json();
    } catch {
      return { ok: false, reason: "Doğrulama yanıtı okunamadı.", retryable: true };
    }
    const b = (body ?? {}) as Record<string, unknown>;
    if (!res.ok || b.valid !== true) return { ok: false, reason: "Satın alma doğrulanamadı.", retryable: false };
    // Sunucu aynı ürünü ve işlemi onaylamalı: başka işleme ait yanıt kabul edilmez.
    if (b.productId !== req.productId) return { ok: false, reason: "Doğrulama yanıtı ürünle eşleşmiyor.", retryable: false };
    if (req.transactionId && b.transactionId !== undefined && String(b.transactionId) !== req.transactionId) return { ok: false, reason: "Doğrulama yanıtı işlemle eşleşmiyor.", retryable: false };
    return { ok: true, revoked: b.revoked === true, orderId: typeof b.orderId === "string" ? b.orderId : undefined };
  } catch {
    return { ok: false, reason: "Doğrulama sunucusuna ulaşılamadı. Bağlantınızı kontrol edin.", retryable: true };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

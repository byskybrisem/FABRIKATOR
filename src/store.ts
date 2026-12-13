// App Store satın almaları (expo-iap). Oyun sayfası ürünleri ve fiyatları bu köprüden alır.
// Sayaç (jeton) ürünleri işlem kimliği başına bir kez verilir; oyun aynı işlemi tekrar görürse yoksayar.
import { useCallback, useEffect, useRef } from 'react';
import { Platform } from 'react-native';

export const SKUS = {
  noads: 'com.lvstedy.astrokargo.noads',
  starter: 'com.lvstedy.astrokargo.starter',
  coins1000: 'com.lvstedy.astrokargo.coins1000',
  coins3000: 'com.lvstedy.astrokargo.coins3000',
} as const;
const CONSUMABLE = new Set<string>([SKUS.coins1000, SKUS.coins3000]);
const ALL = Object.values(SKUS) as string[];

type Send = (data: object) => void;
type IapModule = typeof import('expo-iap');
type Purchase = { id?: string | null; productId: string; transactionId?: string | null };

function load(): IapModule | null {
  try { return require('expo-iap') as IapModule; } catch { return null; }
}

export function useStore(send: Send) {
  const iapRef = useRef<IapModule | null>(null);
  const sendRef = useRef(send);
  sendRef.current = send;
  const prices = useRef<Record<string, string>>({});
  const pending = useRef(new Map<string, Purchase>());

  // Oyun ödülü verdikten sonra işlemi kapatır: önce ödül, sonra finish.
  const deliver = useCallback((p: Purchase, origin: 'live' | 'restore') => {
    const tx = String(p.transactionId || p.id || '');
    if (!ALL.includes(p.productId) || !tx) return;
    pending.current.set(tx, p);
    sendRef.current({ t: 'iap-grant', sku: p.productId, tx, origin });
  }, []);

  const pushPrices = useCallback(() => {
    sendRef.current({ t: 'iap-prices', prices: prices.current, ok: Object.keys(prices.current).length > 0 });
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const iap = load();
    if (!iap) return;
    iapRef.current = iap;
    let alive = true;
    const subs = [
      iap.purchaseUpdatedListener((p) => deliver(p as Purchase, 'live')),
      iap.purchaseErrorListener((e: { code?: string }) => {
        const cancelled = /cancel/i.test(String(e?.code ?? ''));
        sendRef.current({ t: 'iap-fail', cancelled });
      }),
    ];
    (async () => {
      try {
        await iap.initConnection();
        const items = ((await iap.fetchProducts({ skus: ALL, type: 'in-app' })) ?? []) as { id?: string; displayPrice?: string }[];
        if (!alive) return;
        const next: Record<string, string> = {};
        for (const it of items) if (it?.id && typeof it.displayPrice === 'string') next[it.id] = it.displayPrice;
        prices.current = next;
        pushPrices();
        try {
          for (const p of (await iap.getPendingTransactionsIOS()) ?? []) deliver(p as Purchase, 'live');
        } catch {}
      } catch {}
    })();
    return () => {
      alive = false;
      for (const s of subs) s.remove();
      void iap.endConnection().catch(() => {});
    };
  }, [deliver, pushPrices]);

  const onGameMessage = useCallback((m: { t?: string; sku?: string; tx?: string }) => {
    const iap = iapRef.current;
    if (m.t === 'iap-ready') { pushPrices(); for (const [tx, p] of pending.current) sendRef.current({ t: 'iap-grant', sku: p.productId, tx, origin: 'live' }); return; }
    if (m.t === 'iap-buy') {
      if (!iap || !m.sku || !ALL.includes(m.sku) || !prices.current[m.sku]) { sendRef.current({ t: 'iap-fail', cancelled: false }); return; }
      iap.requestPurchase({ request: { apple: { sku: m.sku }, google: { skus: [m.sku] } }, type: 'in-app' })
        .catch(() => sendRef.current({ t: 'iap-fail', cancelled: false }));
      return;
    }
    if (m.t === 'iap-done' && m.tx) {
      const p = pending.current.get(m.tx);
      pending.current.delete(m.tx);
      if (iap && p) void iap.finishTransaction({ purchase: p as never, isConsumable: CONSUMABLE.has(p.productId) }).catch(() => {});
      return;
    }
    if (m.t === 'iap-restore') {
      if (!iap) { sendRef.current({ t: 'iap-restored', n: 0 }); return; }
      (async () => {
        let n = 0;
        try {
          await iap.restorePurchases();
          for (const p of ((await iap.getAvailablePurchases()) ?? []) as Purchase[]) {
            if (CONSUMABLE.has(p.productId)) continue;
            n++;
            deliver(p, 'restore');
          }
        } catch {}
        sendRef.current({ t: 'iap-restored', n });
      })();
    }
  }, [deliver, pushPrices]);

  return { onGameMessage };
}

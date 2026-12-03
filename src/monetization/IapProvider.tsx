// StoreKit 2 / Google Play Billing sağlayıcısı (expo-iap 6.7). Ekranlar yalnız `useStore()` sözleşmesini
// görür. Mağaza yoksa (Expo Go, web, Node) `available:false` ve nedeni yazılı döner; satın alma kilitlenir.
//
// Akış: dinleyiciler -> bağlantı -> ürünler (displayPrice) -> bekleyen işlem taraması. Her mağaza işlemi
// tek bir seri kuyruktan `processPurchase` hattına girer (doğrula -> ödül -> finish). Ayrıntı: iap/flow.ts.
import React, { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Alert, AppState, Platform } from "react-native";
import { useAtolye } from "../session";
import { moneyShort } from "../design/format";
import { iapBySku, iapProducts, iapSkus, type IapId } from "./catalog";
import { StoreContext, type StoreState, type StoreStatus } from "./contracts";
import { track } from "./analytics";
import { isUnfinished, processPurchase, type FlowDeps, type Origin, type Outcome, type StorePurchase } from "./iap/flow";
import { currencyOf, pricesFromProducts, regionLabel } from "./iap/prices";
import { iapText } from "./iap/strings";

type IapModule = typeof import("expo-iap");
/** Yerel modül yoksa (Expo Go, web) içe aktarma fırlatır: bu durumda mağaza "kullanılamıyor" olur. */
function loadIap(): IapModule | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("expo-iap") as IapModule;
  } catch {
    return null;
  }
}

/** Bilgi amaçlı: StoreKit mağaza bölgesi + ürünlerin para birimi. Hata vermez. */
async function storeRegion(iap: IapModule, items: readonly { currency?: unknown }[]): Promise<string> {
  let storefront: unknown = "";
  try {
    storefront = await iap.getStorefront();
  } catch {
    // bölge bilgisi fiyat gösterimini etkilemez
  }
  return regionLabel(storefront, currencyOf(items));
}
/** Uygulama öne gelince fiyatlar en çok bu sıklıkla yenilenir (mağaza hesabı/bölgesi değişmiş olabilir). */
const PRICE_REFRESH_MS = 20_000;

// Expo yalnız bu açık biçimi derleme anında yerine koyar.
const VERIFY_URL = (process.env.EXPO_PUBLIC_PURCHASE_VERIFY_URL ?? "").trim() || undefined;
const RETRY_MS = [15_000, 45_000, 120_000, 300_000];
const BUY_TIMEOUT_MS = 180_000;

type Job = { p: StorePurchase; origin: Origin; done?: (o: Outcome) => void; tries: number };

const codeOf = (e: unknown): string => {
  const c = (e as { code?: unknown } | null)?.code;
  return typeof c === "string" ? c : "";
};
const NETWORK_CODES = new Set(["network-error", "service-disconnected", "service-timeout", "remote-error", "connection-closed", "interrupted"]);

/** Platform/yapılandırma nedeniyle mağazanın hiç açılmayacağı durum (boş = açılabilir). */
const GATE =
  Platform.OS !== "ios" && Platform.OS !== "android"
    ? iapText.noStoreWeb
    : // Play jetonu cihazda doğrulanamaz; doğrulama olmadan satış açılmaz (para alınıp ödül verilmesin).
      Platform.OS === "android" && !VERIFY_URL
      ? iapText.androidVerifyOff
      : "";

export function IapProvider({ children }: { children: ReactNode }) {
  const session = useAtolye();
  const sessionRef = useRef(session);
  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  // Yerel modül yoksa (Expo Go) mağaza kullanılamaz; yüklenemezse neden yazılır.
  const [iap] = useState<IapModule | null>(() => (GATE ? null : loadIap()));
  const firstMessage = GATE || (iap ? iapText.loading : iapText.noStoreNative);
  const firstStatus: StoreStatus = GATE || !iap ? "unavailable" : "loading";
  const [status, setStatus] = useState<StoreStatus>(firstStatus);
  const [available, setAvailable] = useState(false);
  const [prices, setPrices] = useState<Partial<Record<IapId, string>>>({});
  const [region, setRegion] = useState("");
  const [message, setMessage] = useState<string>(firstMessage);
  const [connectTick, setConnectTick] = useState(0);
  const statusRef = useRef<StoreStatus>(firstStatus);
  const pricesRef = useRef(prices);
  const availableRef = useRef(false);
  const iapRef = useRef<IapModule | null>(iap);
  const queue = useRef<Job[]>([]);
  const draining = useRef(false);
  const finishedKeys = useRef(new Set<string>());
  const activeBuy = useRef<IapId | null>(null);
  const buyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const alive = useRef(true);
  const lastError = useRef({ at: 0, code: "" });
  const lastPriceAt = useRef(0);

  const put = useCallback((s: StoreStatus, m?: string) => {
    statusRef.current = s;
    setStatus(s);
    if (m !== undefined) setMessage(m);
  }, []);
  const clearBuyTimer = () => {
    if (buyTimer.current) clearTimeout(buyTimer.current);
    buyTimer.current = null;
  };
  const settle = useCallback(
    (m?: string) => {
      clearBuyTimer();
      activeBuy.current = null;
      if (alive.current) put(availableRef.current ? "ready" : "unavailable", m);
    },
    [put],
  );

  // ---------- İşleme hattı ----------
  const deps = useCallback(
    (): FlowDeps => ({
      platform: Platform.OS === "ios" ? "ios" : "android",
      now: () => Date.now(),
      grant: (source, txId, id) => sessionRef.current.grant(source, txId, id),
      rewarded: (txId) => sessionRef.current.rewarded(txId),
      owned: () => sessionRef.current.g.owned,
      finish: async (purchase, isConsumable) => {
        const iap = iapRef.current;
        if (!iap) throw new Error("Mağaza yok.");
        await iap.finishTransaction({ purchase: purchase as never, isConsumable });
      },
      fetchJws: async (sku) => (Platform.OS === "ios" && iapRef.current ? ((await iapRef.current.getTransactionJwsIOS(sku)) ?? null) : null),
      verifyUrl: VERIFY_URL,
      track: (event, params) => track(event, params),
    }),
    [],
  );

  const announce = useCallback((o: Outcome, first: boolean) => {
    const name = (id: IapId) => iapProducts[id].name;
    if (o.kind === "granted") {
      const extra = o.amount > 0 ? " " + moneyShort(o.amount, { sign: true }) + " sanal TL kasaya eklendi." : " Avantaj etkinleştirildi.";
      Alert.alert(iapText.doneTitle, name(o.id) + "." + extra + (o.finished ? "" : "\n\n" + iapText.finishFail));
    } else if (o.kind === "revoked") Alert.alert(iapText.failTitle, o.message);
    else if (o.kind === "pending") Alert.alert(iapText.pendingTitle, o.message);
    else if ((o.kind === "rejected" || o.kind === "retry") && first) Alert.alert(iapText.failTitle, o.message);
  }, []);

  const drain = useCallback(async () => {
    if (draining.current) return;
    draining.current = true;
    try {
      for (let job = queue.current.shift(); job; job = queue.current.shift()) {
        const key = job.p.productId + "|" + (job.p.transactionId ?? job.p.id ?? "");
        let o: Outcome;
        if (job.origin !== "restore" && finishedKeys.current.has(key)) o = { kind: "ignored", message: "" };
        else o = await processPurchase(deps(), job.p, job.origin);
        if (o.kind === "granted" || o.kind === "duplicate" || o.kind === "revoked") {
          if (o.finished) finishedKeys.current.add(key);
        }
        if (o.kind === "retry" && job.tries < RETRY_MS.length && alive.current) {
          // Geçici sorun (kayıt meşgul, doğrulama sunucusu): bir süre sonra aynı işlem yeniden denenir.
          const next = { ...job, tries: job.tries + 1, done: undefined };
          setTimeout(() => {
            queue.current.push(next);
            void drain();
          }, RETRY_MS[job.tries]);
        }
        if (job.origin !== "restore") {
          announce(o, job.tries === 0);
          const mine = activeBuy.current !== null && iapProducts[activeBuy.current].sku === job.p.productId;
          if (o.kind === "pending") {
            settle(o.message);
            put("pending", o.message);
          } else if (mine && o.kind !== "ignored") settle(o.kind === "granted" || o.message === iapText.doneTitle ? "" : o.message);
          else if (o.kind === "rejected" || o.kind === "retry" || o.kind === "revoked") setMessage(o.message);
        }
        job.done?.(o);
      }
    } finally {
      draining.current = false;
    }
  }, [announce, deps, put, settle]);

  const enqueue = useCallback(
    (p: StorePurchase, origin: Origin): Promise<Outcome | null> => {
      const job: Job = { p, origin, tries: 0 };
      if (origin === "restore")
        return new Promise<Outcome | null>((res) => {
          job.done = res;
          queue.current.push(job);
          void drain();
        });
      queue.current.push(job);
      void drain();
      return Promise.resolve(null);
    },
    [drain],
  );

  // ---------- Bağlantı ----------
  const attempt = useRef(0);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const connect = useCallback(async () => {
    const iap = iapRef.current;
    if (!iap || !alive.current) return;
    try {
      await iap.initConnection();
      const items = (await iap.fetchProducts({ skus: [...iapSkus], type: "in-app" })) ?? [];
      const next = pricesFromProducts(items, iapBySku);
      const where = await storeRegion(iap, items);
      if (!alive.current) return;
      pricesRef.current = next;
      setPrices(next);
      setRegion(where);
      lastPriceAt.current = Date.now();
      if (!Object.keys(next).length) throw Object.assign(new Error("no-products"), { code: "no-products" });
      attempt.current = 0;
      availableRef.current = true;
      setAvailable(true);
      if (statusRef.current === "loading" || statusRef.current === "unavailable") put("ready", "");
      // Açılış taraması: bekleyen/bitmemiş işlemler (iOS: StoreKit bekleyen kuyruğu; Android: tüketilmemiş/onaysız).
      try {
        const list = Platform.OS === "ios" ? await iap.getPendingTransactionsIOS() : (await iap.getAvailablePurchases()).filter((p) => isUnfinished(p as StorePurchase, "android"));
        for (const p of list ?? []) void enqueue(p as StorePurchase, "scan");
      } catch {
        // Tarama başarısızsa mağaza yine kullanılabilir; dinleyici yeniden gönderilenleri alır.
      }
    } catch (e) {
      if (!alive.current) return;
      availableRef.current = false;
      setAvailable(false);
      put("unavailable", codeOf(e) === "no-products" ? iapText.noProducts : iapText.connectFail);
      const wait = RETRY_MS[Math.min(attempt.current++, RETRY_MS.length - 1)];
      if (retryTimer.current) clearTimeout(retryTimer.current);
      retryTimer.current = setTimeout(() => setConnectTick((n) => n + 1), wait);
    }
  }, [enqueue, put]);

  useEffect(() => {
    alive.current = true;
    const iap = iapRef.current;
    if (!iap) return;
    const onError = (e: unknown) => {
      const code = codeOf(e);
      const now = Date.now();
      if (lastError.current.code === code && now - lastError.current.at < 1500) return;
      lastError.current = { at: now, code };
      const id = activeBuy.current;
      if (id) track("purchase_fail", { product: id, reason: code || "unknown" });
      if (code === "user-cancelled") return settle("");
      if (code === "deferred-payment" || code === "pending") {
        settle(iapText.pending);
        put("pending", iapText.pending);
        Alert.alert(iapText.pendingTitle, iapText.pending);
        return;
      }
      const text = code === "already-owned" ? iapText.alreadyOwned : NETWORK_CODES.has(code) ? iapText.network : iapText.unknownError;
      settle(text);
      if (id) Alert.alert(iapText.failTitle, text);
    };
    const subs = [iap.purchaseUpdatedListener((p) => void enqueue(p as StorePurchase, "live")), iap.purchaseErrorListener(onError)];
    // Öne gelince: bağlantı yoksa yeniden dene; varsa ve işlem sürmüyorsa fiyatları StoreKit'ten tazele.
    const refreshPrices = async () => {
      if (!availableRef.current || statusRef.current !== "ready" || Date.now() - lastPriceAt.current < PRICE_REFRESH_MS) return;
      lastPriceAt.current = Date.now();
      try {
        const items = (await iap.fetchProducts({ skus: [...iapSkus], type: "in-app" })) ?? [];
        const next = pricesFromProducts(items, iapBySku);
        if (!alive.current || !Object.keys(next).length) return;
        const where = await storeRegion(iap, items);
        if (!alive.current) return;
        pricesRef.current = next;
        setPrices(next);
        setRegion(where);
      } catch {
        // Yenileme başarısızsa eski StoreKit fiyatı kalır; satın alma akışı etkilenmez.
      }
    };
    const app = AppState.addEventListener("change", (s) => {
      if (s !== "active" || !alive.current) return;
      if (!availableRef.current) setConnectTick((n) => n + 1);
      else void refreshPrices();
    });
    return () => {
      alive.current = false;
      subs.forEach((s) => s.remove());
      app.remove();
      clearBuyTimer();
      if (retryTimer.current) clearTimeout(retryTimer.current);
      void iap.endConnection().catch(() => {});
    };
  }, [enqueue, put, settle]);

  // Bağlantı: açılışta ve her yeniden deneme isteğinde (zamanlayıcı, uygulamaya dönüş).
  useEffect(() => {
    const timer = setTimeout(() => void connect(), 0);
    return () => clearTimeout(timer);
  }, [connect, connectTick]);

  // ---------- Sözleşme ----------
  const buy = useCallback(
    async (id: IapId) => {
      const iap = iapRef.current;
      const product = iapProducts[id];
      if (!iap || !availableRef.current) return;
      if (statusRef.current !== "ready" && statusRef.current !== "pending") return setMessage(iapText.busy);
      if (!pricesRef.current[id]) return setMessage(iapText.priceMissing);
      if (product.kind === "nonConsumable" && product.entitlements.every((e) => sessionRef.current.g.owned.includes(e)))
        return setMessage(iapText.alreadyOwned);
      activeBuy.current = id;
      put("purchasing", "");
      track("purchase_start", { product: id });
      clearBuyTimer();
      buyTimer.current = setTimeout(() => settle(iapText.unknownError), BUY_TIMEOUT_MS);
      try {
        await iap.requestPurchase({ request: { apple: { sku: product.sku }, google: { skus: [product.sku] } }, type: "in-app" });
      } catch (e) {
        // Eşzamanlı ret (ör. mağaza hazır değil). Dinleyiciye de düşebilir; tekrarlar elenir.
        const code = codeOf(e);
        if (activeBuy.current === id) {
          track("purchase_fail", { product: id, reason: code || "unknown" });
          if (code === "user-cancelled") settle("");
          else {
            const text = NETWORK_CODES.has(code) ? iapText.network : code === "already-owned" ? iapText.alreadyOwned : iapText.unknownError;
            settle(text);
            Alert.alert(iapText.failTitle, text);
          }
        }
      }
    },
    [put, settle],
  );

  const restore = useCallback(async () => {
    const iap = iapRef.current;
    if (!iap || !availableRef.current) return;
    if (statusRef.current !== "ready" && statusRef.current !== "pending") return setMessage(iapText.busy);
    put("restoring", "");
    track("restore_start", {});
    let text: string = iapText.restoreNone;
    let restored = 0;
    try {
      await iap.restorePurchases();
      const list = ((await iap.getAvailablePurchases()) ?? []) as StorePurchase[];
      let same = 0;
      for (const p of list) {
        const product = iapBySku(p.productId);
        if (!product || product.kind !== "nonConsumable" || p.purchaseState === "pending") continue;
        const o = await enqueue(p, "restore");
        if (o?.kind === "restored") restored++;
        else if (o?.kind === "unchanged") same++;
        else if (o?.kind === "rejected" || o?.kind === "retry") text = o.message;
      }
      if (restored) text = iapText.restoreDone(restored);
      else if (same) text = iapText.restoreSame;
      track("restore_complete", { restored });
    } catch {
      text = iapText.restoreFail;
    }
    settle(text);
    Alert.alert(iapText.restoreTitle, text);
  }, [enqueue, put, settle]);

  const value = useMemo<StoreState>(
    () => ({ available, status, prices, region, message, buy, restore }),
    [available, status, prices, region, message, buy, restore],
  );
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

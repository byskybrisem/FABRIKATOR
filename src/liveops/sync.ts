// LiveOps eşitleme: GET /v1/config (docs/liveops/API.md). Enjekte edilebilir fetch, 8 sn zaman aşımı,
// ETag/If-None-Match; 200/304/204 işleme. Belge bütünüyle doğrulanır → kalıcı yazılır → atomik etkinleştirilir.
// Hiçbir koşulda fırlatmaz; internetsiz oyun son geçerli yapılandırma (yoksa varsayılan) ile tam çalışır.
import { compatible, validateConfig } from "./schema.ts";
import { gameCatalog } from "./catalog.ts";
import { activeConfig, setActiveConfig } from "./effective.ts";
import { clearCached, loadCached, saveCached, type LiveOpsDb } from "./store.ts";

export type LiveOpsStatus = "applied" | "not_modified" | "rejected" | "incompatible" | "offline";
export type LiveOpsResult = { status: LiveOpsStatus; version: number; errors?: string[] };

export const PRODUCTION_URL = "https://fabrikator-live-analytics.deneme5dy.workers.dev";
export const STAGING_URL = "https://fabrikator-live-analytics-staging.deneme5dy.workers.dev";
export const TIMEOUT_MS = 8000;
const MAX_BODY = 200_000;

declare const __DEV__: boolean | undefined;
/** Varsayılan kanal: geliştirmede staging, aksi halde production (OTA bağlayıcısı `setLiveOpsChannel` ile değiştirir). */
const defaultChannel = () => (typeof __DEV__ !== "undefined" && __DEV__ ? "staging" : "production");
let channelFn: () => string = defaultChannel;
export function setLiveOpsChannel(fn: (() => string) | null) {
  channelFn = fn ?? defaultChannel;
}
export const baseUrl = (channel: string) => (channel === "production" || channel === "testflight" ? PRODUCTION_URL : STAGING_URL);

const listeners = new Set<(r: LiveOpsResult) => void>();
/** Her eşitleme sonucunu dinler (analitik bağlayıcısı). Dönen işlev dinlemeyi bırakır. */
export function onLiveOpsResult(cb: (r: LiveOpsResult) => void) {
  listeners.add(cb);
  return () => void listeners.delete(cb);
}

type FetchLike = (url: string, init?: { headers?: Record<string, string>; signal?: AbortSignal }) => Promise<{ status: number; headers: { get(name: string): string | null }; text(): Promise<string> }>;
export type LiveOpsDeps = {
  appVersion: string;
  platform: string;
  db?: LiveOpsDb | null;
  fetch?: FetchLike;
  channel?: () => string;
  now?: () => number;
  timeoutMs?: number;
};

export function createLiveOps(deps: LiveOpsDeps) {
  const now = deps.now ?? Date.now;
  let etag = "";
  let inflight: Promise<LiveOpsResult> | null = null;
  const notify = (r: LiveOpsResult) => {
    for (const l of [...listeners])
      try {
        l(r);
      } catch {
        // dinleyici hatası oyunu etkilemez
      }
    return r;
  };
  const version = () => activeConfig().version;

  /** Açılışta önbelleği senkron yükler ve (yeniden doğrulanmışsa) etkinleştirir. */
  function load(): boolean {
    if (!deps.db) return false;
    const c = loadCached(deps.db, deps.appVersion);
    if (!c) return false;
    etag = c.etag;
    setActiveConfig(c.config);
    return true;
  }

  async function run(): Promise<LiveOpsResult> {
    const doFetch = deps.fetch ?? (globalThis.fetch as unknown as FetchLike | undefined);
    if (!doFetch) return { status: "offline", version: version() };
    const ch = (deps.channel ?? channelFn)();
    const url = baseUrl(ch) + "/v1/config?app=" + encodeURIComponent(deps.appVersion) + "&p=" + encodeURIComponent(deps.platform) + "&ch=" + encodeURIComponent(ch);
    const ctl = typeof AbortController !== "undefined" ? new AbortController() : undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        ctl?.abort();
        reject(new Error("zaman aşımı"));
      }, deps.timeoutMs ?? TIMEOUT_MS);
    });
    let res: Awaited<ReturnType<FetchLike>>;
    let text = "";
    try {
      const headers: Record<string, string> = { Accept: "application/json" };
      if (etag) headers["If-None-Match"] = etag;
      res = await Promise.race([doFetch(url, { headers, signal: ctl?.signal }), timeout]);
      if (res.status === 304) return { status: "not_modified", version: version() };
      if (res.status === 204) return { status: "incompatible", version: version() };
      if (res.status !== 200) return { status: "offline", version: version() };
      text = await Promise.race([res.text(), timeout]);
    } catch {
      return { status: "offline", version: version() };
    } finally {
      if (timer) clearTimeout(timer);
    }
    try {
      if (text.length > MAX_BODY) return { status: "rejected", version: version(), errors: ["belge çok büyük"] };
      const body = JSON.parse(text) as { config?: unknown; etag?: unknown };
      const v = validateConfig(body?.config, gameCatalog());
      if (!v.ok) return { status: "rejected", version: version(), errors: v.errors.slice(0, 20) };
      if (!compatible(v.config, deps.appVersion)) return { status: "incompatible", version: version() };
      const tag = typeof body.etag === "string" ? body.etag : (res.headers.get("ETag") ?? "");
      if (deps.db) saveCached(deps.db, v.config, tag, now());
      etag = tag;
      setActiveConfig(v.config);
      return { status: "applied", version: v.config.version };
    } catch {
      return { status: "rejected", version: version(), errors: ["belge okunamadı"] };
    }
  }

  /** Bir eşitleme turu; eşzamanlı çağrılar aynı turu paylaşır. Asla fırlatmaz. */
  function sync(): Promise<LiveOpsResult> {
    inflight ??= run()
      .catch((): LiveOpsResult => ({ status: "offline", version: version() }))
      .then(notify)
      .finally(() => {
        inflight = null;
      });
    return inflight;
  }
  /** Önbelleği ve etkin yapılandırmayı sıfırlar (yalnız test/geri alma). */
  const clear = () => {
    etag = "";
    if (deps.db) clearCached(deps.db);
  };
  return { load, sync, clear, etag: () => etag };
}
export type LiveOpsClient = ReturnType<typeof createLiveOps>;

// OTA (EAS Update) denetleyicisi. Güvenlik ilkeleri (docs/liveops/OTA.md):
//  - Oyun yüklendikten ~5 sn sonra, 6 saatte en fazla bir kez kontrol; __DEV__ veya expo-updates kapalıysa hiçbir şey yapılmaz.
//  - İndirilen güncelleme ASLA oyun ortasında uygulanmaz (reloadAsync çağrılmaz): sonraki soğuk açılışta devreye girer.
//  - Tüm hatalar yutulur, yalnız `error` durumu bildirilir; oyun etkilenmez. Kayıtlar (SQLite/Documents) OTA'dan etkilenmez.
// Updates modülü ve saat enjekte edilebilir (Node testi expo-updates yüklemez).
import { screensB } from "../i18n/screensB.ts";

export type OtaKind = "checked" | "none" | "downloaded" | "error" | "emergency";
export type OtaStatus = { kind: OtaKind; code?: string };

/** expo-updates'in bu dosyanın kullandığı dar yüzeyi (`reloadAsync` bilerek YOK). */
export interface UpdatesLike {
  isEnabled: boolean;
  channel: string | null;
  runtimeVersion: string | null;
  updateId: string | null;
  isEmbeddedLaunch: boolean;
  isEmergencyLaunch: boolean;
  checkForUpdateAsync(): Promise<{ isAvailable: boolean }>;
  fetchUpdateAsync(): Promise<{ isNew?: boolean }>;
}

export type OtaInfo = {
  channel: string | null;
  runtimeVersion: string | null;
  /** Güncelleme kimliğinin ilk 8 karakteri; gömülü sürümde null. */
  updateId: string | null;
  isEmbeddedLaunch: boolean;
  isEmergencyLaunch: boolean;
};

export const FIRST_CHECK_DELAY_MS = 5_000;
export const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;
export const FETCH_TIMEOUT_MS = 30_000;

const short = (v: unknown) => (typeof v === "string" && v ? v.replace(/[^\w-]/g, "").slice(0, 8) || null : null);
const text = (v: unknown, max: number) => (typeof v === "string" && v ? v.replace(/[^\w.+-]/g, "").slice(0, max) || null : null);

/** Hata vermez; okunamayan alan null/false olur. */
export function makeOtaInfo(updates: UpdatesLike | null): OtaInfo {
  try {
    return {
      channel: text(updates?.channel, 24),
      runtimeVersion: text(updates?.runtimeVersion, 40),
      updateId: short(updates?.updateId),
      isEmbeddedLaunch: updates?.isEmbeddedLaunch !== false,
      isEmergencyLaunch: updates?.isEmergencyLaunch === true,
    };
  } catch {
    return { channel: null, runtimeVersion: null, updateId: null, isEmbeddedLaunch: true, isEmergencyLaunch: false };
  }
}

/** "kanal production · güncelleme a1b2c3d4" / "kanal - · gömülü". */
export const formatOtaInfo = (i: OtaInfo) =>
  screensB.ayarlar.ota.line(i.channel ?? "-", i.updateId && !i.isEmbeddedLaunch ? screensB.ayarlar.ota.update(i.updateId) : screensB.ayarlar.ota.embedded);

let cachedDefault: UpdatesLike | null | undefined;
/** expo-updates'i tembel yükler; yüklenemezse (Node/Expo Go) null. */
export function defaultUpdates(): UpdatesLike | null {
  if (cachedDefault !== undefined) return cachedDefault;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- tembel yükleme: Node testleri expo-updates içermez
    cachedDefault = require("expo-updates") as UpdatesLike;
  } catch {
    cachedDefault = null;
  }
  return cachedDefault;
}

// ---- durum dinleyicileri ----
type Listener = (s: OtaStatus) => void;
const listeners = new Set<Listener>();
let lastStatus: OtaStatus | null = null;

function emit(s: OtaStatus) {
  lastStatus = s;
  for (const l of [...listeners]) {
    try {
      l(s);
    } catch {
      // dinleyici hatası OTA akışını etkilemez
    }
  }
}

/** Durum dinleyicisi; abone olunca son durum (varsa) hemen iletilir. Dönüş: abonelikten çık. */
export function onOtaStatus(cb: Listener): () => void {
  listeners.add(cb);
  if (lastStatus) {
    try {
      cb(lastStatus);
    } catch {
      // yoksay
    }
  }
  return () => {
    listeners.delete(cb);
  };
}

export const otaInfo = (): OtaInfo => makeOtaInfo(defaultUpdates());
export const otaInfoText = () => formatOtaInfo(otaInfo());

// ---- denetleyici ----
export type OtaOptions = {
  updates?: UpdatesLike | null;
  now?: () => number;
  dev?: boolean;
  firstDelayMs?: number;
  intervalMs?: number;
  timeoutMs?: number;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (h: unknown) => void;
  report?: (s: OtaStatus) => void;
};

const codeOf = (e: unknown) => {
  const c = (e as { code?: unknown } | null)?.code;
  return text(typeof c === "string" ? c : "UNKNOWN", 40) ?? "UNKNOWN";
};

export class OtaController {
  private readonly updates: UpdatesLike | null;
  private readonly now: () => number;
  private readonly dev: boolean;
  private readonly firstDelayMs: number;
  private readonly intervalMs: number;
  private readonly timeoutMs: number;
  private readonly setTimer: (fn: () => void, ms: number) => unknown;
  private readonly clearTimer: (h: unknown) => void;
  private readonly report: (s: OtaStatus) => void;
  private timer: unknown = null;
  private lastAttempt = -Infinity;
  private busy = false;
  private started = false;

  constructor(o: OtaOptions = {}) {
    this.updates = o.updates === undefined ? defaultUpdates() : o.updates;
    this.now = o.now ?? Date.now;
    this.dev = o.dev ?? (typeof __DEV__ !== "undefined" && __DEV__);
    this.firstDelayMs = o.firstDelayMs ?? FIRST_CHECK_DELAY_MS;
    this.intervalMs = o.intervalMs ?? CHECK_INTERVAL_MS;
    this.timeoutMs = o.timeoutMs ?? FETCH_TIMEOUT_MS;
    this.setTimer = o.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
    this.clearTimer = o.clearTimer ?? ((h) => clearTimeout(h as ReturnType<typeof setTimeout>));
    this.report = o.report ?? emit;
  }

  private get active() {
    return !this.dev && this.updates?.isEnabled === true;
  }

  /** Açılışta bir kez: kurtarma açılışı bildirilir, ilk kontrol ~5 sn sonraya kurulur. */
  start(): void {
    if (this.started || !this.active) return;
    this.started = true;
    try {
      if (this.updates?.isEmergencyLaunch) this.report({ kind: "emergency" });
    } catch {
      // yoksay
    }
    this.timer = this.setTimer(() => {
      this.timer = null;
      void this.check();
    }, this.firstDelayMs);
  }

  stop(): void {
    if (this.timer !== null) this.clearTimer(this.timer);
    this.timer = null;
    this.started = false;
  }

  /** Ön plana dönüşte: 6 saat dolmadıysa hiçbir şey yapmaz. */
  trigger(): Promise<void> {
    if (!this.started) return Promise.resolve();
    return this.check();
  }

  /** 6 saat kuralı ve tek-uçuş korumasıyla kontrol + indirme. reloadAsync ÇAĞRILMAZ. */
  async check(): Promise<void> {
    if (!this.active || this.busy) return;
    const t = this.now();
    if (t - this.lastAttempt < this.intervalMs) return;
    this.lastAttempt = t;
    this.busy = true;
    try {
      const updates = this.updates as UpdatesLike;
      const res = await this.withTimeout(updates.checkForUpdateAsync());
      this.report({ kind: "checked" });
      if (!res?.isAvailable) {
        this.report({ kind: "none" });
        return;
      }
      const fetched = await this.withTimeout(updates.fetchUpdateAsync());
      this.report({ kind: fetched?.isNew === false ? "none" : "downloaded" });
    } catch (e) {
      this.report({ kind: "error", code: codeOf(e) });
    } finally {
      this.busy = false;
    }
  }

  private withTimeout<T>(p: Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const h = this.setTimer(() => reject(Object.assign(new Error("timeout"), { code: "TIMEOUT" })), this.timeoutMs);
      p.then(
        (v) => {
          this.clearTimer(h);
          resolve(v);
        },
        (e) => {
          this.clearTimer(h);
          reject(e);
        },
      );
    });
  }
}

let shared: OtaController | null = null;
/** Uygulama genelinde tek denetleyici. */
export const getOtaController = () => (shared ??= new OtaController());

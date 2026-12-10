// Ödüllü reklam denetleyicisi: başlatma sırası (UMP -> ATT -> yapılandırma -> initialize -> yükleme),
// üstel geri çekilmeli yeniden deneme, tek seferde tek reklam ve "EARNED_REWARD olmadan ödül yok" kuralı.
// Yerel çağrılar `AdsAdapter` üzerindendir; bu dosya React/yerel modül bilmez ve Node'da test edilir.
import type { AdKind } from "../rewards.ts";
import type { AdResult } from "../contracts.ts";
import type { AnalyticsEvent, AnalyticsParams } from "../analytics.ts";
import type { GrantOutcome } from "../../session.tsx";
import {
  AD_TTL_MS,
  backoffMs,
  CLOSE_GRACE_MS,
  CONTENT_RATING,
  MAX_LOAD_ATTEMPTS,
  NUDGE_MIN_MS,
  resolveRewardedUnit,
  SHOW_WATCHDOG_MS,
  START_DELAY_MS,
  type UnitEnv,
} from "./config.ts";
import type { Gate } from "./gate.ts";
import { adText } from "./strings.ts";
import type { AdsAdapter, ConsentSnapshot, RewardedHandle } from "./types.ts";

export type AdsPhase = "off" | "starting" | "loading" | "ready" | "showing";
export type OffReason = "" | "no_native" | "no_unit" | "bad_unit" | "test_unit_in_prod" | "no_consent" | "init_failed";
export type AdsSnapshot = {
  phase: AdsPhase;
  offReason: OffReason;
  privacyOptionsRequired: boolean;
  /** Yükleme art arda başarısız oldu ve yeniden denemeler durdu (oyuncu dokunuşuyla yeniden denenir). */
  failed: boolean;
};

export type ShowHooks = {
  /** Oyun kuralları kapısı (gösterimden önce). */
  gate: (kind: AdKind) => Gate;
  /** Yalnız EARNED_REWARD sonrası çağrılır; `nonce` tek kullanımlıktır. */
  grant: (nonce: string, id: string) => GrantOutcome;
};

export type Timers = {
  set: (fn: () => void, ms: number) => unknown;
  clear: (id: unknown) => void;
};
export type ControllerDeps = {
  adapter: AdsAdapter | null;
  env: Omit<UnitEnv, "testId" | "platform">;
  track: (event: AnalyticsEvent, params?: AnalyticsParams) => void;
  now: () => number;
  timers: Timers;
  nonce: () => string;
  /** Başlangıç gecikmesi (varsayılan START_DELAY_MS). */
  startDelayMs?: number;
  /** Ad Manager'a SSV özel verisi (nonce) göndermek için; varsayılan kapalı. */
  ssv?: boolean;
  testDeviceIds?: string[];
  debugEea?: boolean;
  /** Yalnız gözlem (canlı analitik): yükleme/gösterim hata kodları. Hata fırlatması yutulur. */
  observe?: (e: AdObservation) => void;
};
export type AdObservation = { kind: "load" | "load_fail" | "show_fail"; code?: string };

type Slot = { handle: RewardedHandle | null; nonce: string; loadedAt: number };
type Session = {
  slot: Slot;
  kind: AdKind;
  hooks: ShowHooks;
  resolve: (r: AdResult) => void;
  earned: boolean;
  grantOut: GrantOutcome | null;
  closed: boolean;
  failed: string;
  settled: boolean;
  watchdog: unknown;
  grace: unknown;
};

const NO_CONSENT: ConsentSnapshot = { canRequestAds: false, privacyOptionsRequired: false };

export class AdsController {
  private snap: AdsSnapshot;
  private listeners = new Set<() => void>();
  private started = false;
  private booted = false;
  private disposed = false;
  private unitId = "";
  private ad: Slot | null = null;
  private loading: Slot | null = null;
  private session: Session | null = null;
  private attempts = 0;
  private retryTimer: unknown = null;
  private ttlTimer: unknown = null;
  private lastNudge = 0;

  private deps: ControllerDeps;
  constructor(deps: ControllerDeps) {
    this.deps = deps;
    const a = deps.adapter;
    let phase: AdsPhase = "starting";
    let offReason: OffReason = "";
    if (!a) {
      phase = "off";
      offReason = "no_native";
    } else {
      const unit = resolveRewardedUnit({ ...deps.env, platform: a.platform, testId: a.testRewardedId });
      if (unit.enabled) this.unitId = unit.unitId;
      else {
        phase = "off";
        offReason = unit.reason;
      }
    }
    this.snap = { phase, offReason, privacyOptionsRequired: false, failed: false };
  }

  // ---- Durum ----
  getSnapshot = () => this.snap;
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  private set(patch: Partial<AdsSnapshot>) {
    const next = { ...this.snap, ...patch };
    if ((Object.keys(next) as (keyof AdsSnapshot)[]).every((k) => next[k] === this.snap[k])) return;
    this.snap = next;
    this.listeners.forEach((fn) => {
      try {
        fn();
      } catch {
        // dinleyici hatası reklam akışını bozmasın
      }
    });
  }
  private off(reason: OffReason) {
    this.dropAds();
    this.set({ phase: "off", offReason: reason, failed: false });
  }

  // ---- Başlatma ----
  /** Gecikmeli başlatır. Hiçbir koşulda fırlatmaz; sorunda reklamlar kapanır, oyun etkilenmez. */
  async start(): Promise<void> {
    if (this.started || this.disposed || this.snap.phase === "off") return;
    this.started = true;
    try {
      await new Promise<void>((done) => this.deps.timers.set(done, this.deps.startDelayMs ?? START_DELAY_MS));
      if (this.disposed) return;
      const a = this.deps.adapter!;
      let consent: ConsentSnapshot;
      try {
        consent = await a.gatherConsent({ testDeviceIds: this.deps.testDeviceIds ?? [], debugEea: !!this.deps.debugEea });
      } catch {
        // Ağ/form hatası: UMP önceki oturumun onay durumunu kullanır.
        consent = await a.getConsent().catch(() => NO_CONSENT);
      }
      if (this.disposed) return;
      this.set({ privacyOptionsRequired: consent.privacyOptionsRequired });
      if (!consent.canRequestAds) return this.off("no_consent");
      await this.boot();
    } catch {
      if (!this.disposed) this.off("init_failed");
    }
  }

  /** ATT (yalnız iOS, yalnız bir kez sorulur) -> istek yapılandırması -> SDK başlat -> ilk yükleme. */
  private async boot() {
    const a = this.deps.adapter!;
    if (a.platform === "ios") {
      try {
        // Reddedilmiş/verilmiş durumda tekrar sorulmaz; ret reklamı kapatmaz (IDFA gönderilmez).
        if ((await a.trackingState()) === "undetermined") await a.requestTracking();
      } catch {
        // ATT hatası reklamı engellemez
      }
    }
    if (this.disposed) return;
    await a.configure({ maxContentRating: CONTENT_RATING, testDeviceIds: this.deps.testDeviceIds ?? [] });
    await a.initialize();
    if (this.disposed) return;
    this.booted = true;
    this.attempts = 0;
    this.set({ phase: "loading", offReason: "", failed: false });
    this.load();
  }

  /** Onay formundan (veya gizlilik seçeneklerinden) sonra yeni durumu uygular. */
  private async applyConsent(c: ConsentSnapshot) {
    this.set({ privacyOptionsRequired: c.privacyOptionsRequired });
    if (!c.canRequestAds) {
      if (this.snap.phase !== "off") this.off("no_consent");
      return;
    }
    if (this.snap.phase === "off" && this.snap.offReason === "no_consent") {
      try {
        if (this.booted) {
          this.set({ phase: "loading", offReason: "", failed: false });
          this.attempts = 0;
          this.load();
        } else await this.boot();
      } catch {
        this.off("init_failed");
      }
    }
  }

  /** Ayarlar > Reklam gizliliği seçenekleri. */
  async openPrivacyOptions(): Promise<void> {
    const a = this.deps.adapter;
    if (!a || this.disposed) return;
    if (this.session) return; // reklam açıkken form açılmaz
    try {
      await this.applyConsent(await a.showPrivacyOptions());
    } catch {
      // form açılamadı; mevcut durum korunur
    }
  }

  // ---- Yükleme ----
  private load() {
    if (this.disposed || this.snap.phase === "off" || this.loading || this.ad || this.session || !this.booted) return;
    const a = this.deps.adapter!;
    const slot: Slot = { handle: null, nonce: this.deps.nonce(), loadedAt: 0 };
    this.loading = slot;
    try {
      slot.handle = a.createRewarded(this.unitId, this.deps.ssv ? { customData: slot.nonce } : {}, {
        onLoaded: () => this.onLoaded(slot),
        onLoadError: () => this.onLoadError(slot),
        onEarned: () => this.onEarned(slot),
        onClosed: () => this.onClosed(slot),
        onShowError: (m) => this.onShowError(slot, m),
      });
      slot.handle.load();
    } catch {
      this.onLoadError(slot);
    }
  }
  private release(slot: Slot) {
    const h = slot.handle;
    slot.handle = null;
    try {
      h?.destroy();
    } catch {
      // yerel bırakma hatası önemsiz
    }
  }
  private dropAds() {
    this.clearTimers();
    for (const s of [this.ad, this.loading]) if (s) this.release(s);
    this.ad = this.loading = null;
  }
  private clearTimers() {
    for (const t of [this.retryTimer, this.ttlTimer]) if (t) this.deps.timers.clear(t);
    this.retryTimer = this.ttlTimer = null;
  }
  private obs(e: AdObservation) {
    try {
      this.deps.observe?.(e);
    } catch {
      // gözlem hatası reklamı etkilemez
    }
  }
  private onLoaded(slot: Slot) {
    if (this.loading !== slot || this.disposed) return;
    this.obs({ kind: "load" });
    this.loading = null;
    this.ad = slot;
    slot.loadedAt = this.deps.now();
    this.attempts = 0;
    this.set({ phase: "ready", failed: false });
    // Bayat reklam gösterilmez: süre dolunca atılır ve yenisi yüklenir.
    this.ttlTimer = this.deps.timers.set(() => {
      this.ttlTimer = null;
      if (this.ad === slot && !this.session) {
        this.ad = null;
        this.release(slot);
        this.set({ phase: "loading" });
        this.load();
      }
    }, AD_TTL_MS);
  }
  private onLoadError(slot: Slot) {
    if (this.loading !== slot || this.disposed) return;
    this.obs({ kind: "load_fail" });
    this.loading = null;
    this.release(slot);
    this.attempts += 1;
    if (this.attempts >= MAX_LOAD_ATTEMPTS) {
      this.set({ phase: "loading", failed: true });
      return;
    }
    this.set({ phase: "loading" });
    this.retryTimer = this.deps.timers.set(() => {
      this.retryTimer = null;
      this.load();
    }, backoffMs(this.attempts - 1));
  }
  /** Oyuncu "hazır değil" dokunuşu ya da uygulama öne gelince: durmuş yüklemeyi yeniden başlatır. */
  nudge() {
    if (this.snap.phase !== "loading" || this.loading || this.ad || this.session) return;
    const t = this.deps.now();
    if (this.retryTimer && !this.snap.failed) return; // zaten geri çekilmede
    if (t - this.lastNudge < NUDGE_MIN_MS) return;
    this.lastNudge = t;
    if (this.retryTimer) {
      this.deps.timers.clear(this.retryTimer);
      this.retryTimer = null;
    }
    this.attempts = 0;
    this.set({ failed: false });
    this.load();
  }

  // ---- Gösterim ----
  async show(kind: AdKind, hooks: ShowHooks): Promise<AdResult> {
    const fail = (reason: Extract<AdResult, { ok: false }>["reason"], message: string, track = true): AdResult => {
      if (track) this.deps.track("ad_offer_fail", { placement: kind });
      this.obs({ kind: "show_fail", code: reason });
      return { ok: false, reason, message };
    };
    try {
      const { phase, offReason, failed } = this.snap;
      if (phase === "off") return fail("unavailable", adText.unavailable, false);
      if (phase === "starting") return fail("not_ready", adText.starting, false);
      if (this.session || phase === "showing") return fail("not_ready", adText.busy, false);
      const gate = hooks.gate(kind);
      if (!gate.ok) return fail("limit", gate.message);
      const slot = this.ad;
      if (!slot || !slot.handle || offReason) {
        this.nudge();
        return fail("not_ready", failed ? adText.loadFailed : adText.loading, false);
      }
      if (this.deps.now() - slot.loadedAt >= AD_TTL_MS) {
        this.ad = null;
        this.release(slot);
        this.clearTimers();
        this.set({ phase: "loading" });
        this.load();
        return fail("not_ready", adText.loading, false);
      }
      return await this.present(slot, kind, hooks);
    } catch {
      return fail("error", adText.showError);
    }
  }

  private present(slot: Slot, kind: AdKind, hooks: ShowHooks): Promise<AdResult> {
    return new Promise<AdResult>((resolve) => {
      const s: Session = {
        slot,
        kind,
        hooks,
        resolve,
        earned: false,
        grantOut: null,
        closed: false,
        failed: "",
        settled: false,
        watchdog: null,
        grace: null,
      };
      this.session = s;
      this.ad = null;
      if (this.ttlTimer) this.deps.timers.clear(this.ttlTimer);
      this.ttlTimer = null;
      this.set({ phase: "showing" });
      this.deps.track("ad_offer_start", { placement: kind });
      s.watchdog = this.deps.timers.set(() => {
        s.failed ||= adText.noResponse;
        this.settle(s);
      }, SHOW_WATCHDOG_MS);
      try {
        slot.handle!.show().catch(() => {
          s.failed ||= adText.showError;
          this.settle(s);
        });
      } catch {
        s.failed ||= adText.showError;
        this.settle(s);
      }
    });
  }

  private current(slot: Slot) {
    const s = this.session;
    return s && !s.settled && s.slot === slot ? s : null;
  }
  /** EARNED_REWARD: ödül yalnız burada, oturum başına TEK kez ve tek kullanımlık nonce ile verilir. */
  private onEarned(slot: Slot) {
    const s = this.current(slot);
    if (!s || s.earned) return;
    s.earned = true;
    try {
      s.grantOut = s.hooks.grant(slot.nonce, "ad:" + s.kind);
    } catch (e) {
      s.grantOut = { ok: false, error: e instanceof Error ? e.message : adText.grantFailed };
    }
    if (s.closed) this.settle(s);
  }
  private onClosed(slot: Slot) {
    const s = this.current(slot);
    if (!s) return;
    s.closed = true;
    if (s.earned) return this.settle(s);
    // EARNED_REWARD kapanıştan hemen sonra gelebilir: kısa süre bekle.
    s.grace = this.deps.timers.set(() => this.settle(s), CLOSE_GRACE_MS);
  }
  private onShowError(slot: Slot, message: string) {
    const s = this.current(slot);
    if (!s) return;
    s.failed ||= adText.showError;
    void message; // ham yerel hata iletisi oyuncuya gösterilmez
    this.settle(s);
  }

  private settle(s: Session) {
    if (s.settled) return;
    s.settled = true;
    for (const t of [s.watchdog, s.grace]) if (t) this.deps.timers.clear(t);
    if (this.session === s) this.session = null;
    this.release(s.slot);
    const { kind } = s;
    let result: AdResult;
    if (s.earned && s.grantOut) {
      const o = s.grantOut;
      if (!o.ok) result = { ok: false, reason: "limit", message: o.error || adText.grantFailed };
      else if (o.duplicate) result = { ok: false, reason: "error", message: adText.duplicate };
      else result = { ok: true, amount: o.amount };
    } else result = { ok: false, reason: s.failed ? "error" : "dismissed", message: s.failed || adText.dismissed };
    if (result.ok) this.deps.track("ad_offer_complete", { placement: kind });
    else {
      this.deps.track("ad_offer_fail", { placement: kind });
      this.obs({ kind: "show_fail", code: result.reason });
    }
    if (!this.disposed && this.snap.phase !== "off") {
      this.attempts = 0;
      this.set({ phase: "loading", failed: false });
      this.load(); // sonraki reklamı önyükle
    }
    s.resolve(result);
  }

  dispose() {
    this.disposed = true;
    const s = this.session;
    this.clearTimers();
    if (s && !s.settled) {
      s.settled = true;
      for (const t of [s.watchdog, s.grace]) if (t) this.deps.timers.clear(t);
      this.session = null;
      s.resolve({ ok: false, reason: "dismissed", message: adText.dismissed });
    }
    for (const x of [this.ad, this.loading, s?.slot]) if (x) this.release(x);
    this.ad = this.loading = null;
    this.listeners.clear();
  }
}

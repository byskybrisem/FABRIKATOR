// Merkezi ses motoru. Platformdan bağımsızdır: oynatıcılar `AudioBackend` üzerinden, zaman
// `Scheduler` üzerinden gelir (uygulamada expo-audio + zamanlayıcılar; testte sahte saat).
//
// Kanallar: müzik, ortam, makine, oyun efekti, arayüz, bildirim. Her kanalın kazancı oyuncu
// ayarından (mixer.ts) gelir; kazancı 0 olan kanal hiç oynatıcı açmaz.
//
// Kurallar:
//  - Oynatıcılar tembel kurulur ve yeniden kullanılır (her çizimde yeniden oluşturulmaz).
//  - Tek seferlik seslerde tekrar koruması (cooldown), yorgunluk sönümü, kanal/genel eşzamanlılık
//    sınırı ve öncelik (düşük öncelikli ses susturulur) uygulanır.
//  - Döngüler ve müzik yumuşak açılır/kapanır; müzik parçası değişince çapraz geçiş yapılır,
//    eski parça konumunu korur (ekran değişince müzik baştan başlamaz).
//  - Askıya alma nedenleri (arka plan, reklam, kesinti) birikir; hepsi kalkınca ses geri gelir.
//  - Hiçbir hata dışarı sızmaz: bozuk/eksik dosya oyunu durdurmaz, o ses sessizce atlanır.
import {
  CHANNEL_SHOT_LIMIT,
  GLOBAL_SHOT_LIMIT,
  LOOPS,
  MACHINE_LOOP_LIMIT,
  MAX_SHOT_PLAYERS,
  MUSIC,
  SHOTS,
  type AssetId,
  type Channel,
  type LoopId,
  type MusicId,
  type SoundId,
} from "./catalog.ts";
import { silentMix, type Mix } from "./mixer.ts";

/** Yerel oynatıcı (expo-audio AudioPlayer'ın ihtiyaç duyulan kısmı). */
export interface Voice {
  play(): void;
  pause(): void;
  seekTo(seconds: number): void;
  setVolume(v: number): void;
  setLoop(on: boolean): void;
  remove(): void;
}

export interface AudioBackend {
  /** Yeni oynatıcı; dosya yoksa veya açılamazsa fırlatabilir ya da null dönebilir. */
  create(id: AssetId): Voice | null;
  /** Ses oturumunu (yeniden) etkinleştirir: reklam/kesinti sonrası kategori geri yüklenir. */
  activate(): void;
}

export interface Scheduler {
  now(): number;
  /** Tekrarlayan görev; dönen işlev iptal eder. */
  every(ms: number, fn: () => void): () => void;
}

export type SuspendReason = "background" | "ad" | "interruption";
export type DuckReason = "purchase" | "alert";

export const FADE = {
  /** Döngü açılışı / kapanışı. */
  loopIn: 700,
  loopOut: 600,
  /** Müzik çapraz geçişi. */
  crossfade: 1800,
  /** Müziğin ilk açılışı. */
  musicIn: 2500,
  /** Askıdan dönüş. */
  resume: 900,
  /** Kanal ayarı değişince yeni seviyeye geçiş. */
  mix: 120,
};
/** Kullanılmayan döngü oynatıcısı bu süre sonra bırakılır (bellek). Müzik daha uzun tutulur. */
export const RELEASE_LOOP_MS = 20_000;
export const RELEASE_MUSIC_MS = 120_000;
/** Aynı ses bu pencerede tekrarlandıkça biraz kısılır (sürekli tekrar rahatsız etmesin). */
export const FATIGUE_WINDOW_MS = 6_000;
/** Aynı anda (bu pencerede) en fazla bu kadar oyun sesi başlar; fazlası öncelik sırasıyla elenir. */
export const MOMENT_MS = 120;
export const MOMENT_MAX = 2;
const TICK_MS = 40;
const SWEEP_MS = 5_000;
/** Askı sırasında ertelenen ses, dönüş bu süreden uzun sürerse çalınmaz (bayat geri bildirim yok). */
export const DEFER_MS = 8_000;
/** Bir varlık art arda bu kadar kez açılamazsa bir daha denenmez. */
const MAX_FAILURES = 2;

type ShotVoice = { voice: Voice; busyUntil: number; startedAt: number; priority: number; channel: Channel; id: SoundId };
type Pool = { voices: ShotVoice[]; lastAt: number; recent: number[]; lastUsed: number };

type Fade = { from: number; to: number; start: number; dur: number };
type LoopKey = LoopId | `music:${MusicId}`;
type LoopState = {
  key: LoopKey;
  asset: AssetId;
  channel: Channel;
  base: number;
  priority: number;
  voice: Voice | null;
  /** Fade seviyesi (0–1). */
  level: number;
  fade: Fade | null;
  /** Oyunun istediği durum ve kazanç. */
  want: boolean;
  gain: number;
  /** Oynatıcı şu an çalıyor mu (bizim kaydımız). */
  playing: boolean;
  /** Durduğu an (bırakma için). */
  stoppedAt: number;
};

export type EngineStats = {
  players: number;
  shotPlayers: number;
  loopPlayers: number;
  created: number;
  removed: number;
  activeShots: number;
  playingLoops: string[];
  music: MusicId | null;
  suspended: SuspendReason[];
  failures: number;
};

export type PlayResult = "played" | "muted" | "suspended" | "cooldown" | "limit" | "error";

const musicKey = (id: MusicId) => `music:${id}` as const;
const ease = (u: number) => Math.sin((Math.min(1, Math.max(0, u)) * Math.PI) / 2);

export class AudioEngine {
  private backend: AudioBackend;
  private clock: Scheduler;
  private mix: Mix = { ...silentMix };
  private suspended = new Set<SuspendReason>();
  private ducks = new Map<DuckReason, number>();
  private pools = new Map<SoundId, Pool>();
  private loops = new Map<LoopKey, LoopState>();
  private failures = new Map<AssetId, number>();
  private moment: { at: number; priority: number }[] = [];
  private deferred: { id: SoundId; at: number; gain?: number }[] = [];
  private music: MusicId | null = null;
  private stopTick: (() => void) | null = null;
  private stopSweep: (() => void) | null = null;
  private created = 0;
  private removed = 0;
  private disposed = false;
  private activated = false;

  constructor(backend: AudioBackend, clock: Scheduler) {
    this.backend = backend;
    this.clock = clock;
  }

  // ------------------------------------------------------------ ayarlar
  setMix(mix: Mix) {
    this.mix = { ...mix };
    for (const pool of this.pools.values())
      for (const v of pool.voices) if (v.busyUntil > this.clock.now()) this.safe(() => v.voice.setVolume(this.shotVolume(v.id, 1)));
    this.reconcile(FADE.mix);
  }

  getMix(): Mix {
    return { ...this.mix };
  }

  // ------------------------------------------------------------ askıya alma / kısma
  suspend(reason: SuspendReason) {
    if (this.suspended.has(reason)) return;
    this.suspended.add(reason);
    this.stopShots();
    this.reconcile(0);
  }

  resume(reason: SuspendReason) {
    if (!this.suspended.delete(reason)) return;
    if (this.suspended.size === 0) {
      // Reklam SDK'sı veya sistem ses oturumunu değiştirmiş olabilir: kategori yeniden kurulur.
      this.activate(true);
      this.reconcile(FADE.resume);
      const now = this.clock.now();
      const due = this.deferred.filter((d) => now - d.at <= DEFER_MS);
      this.deferred = [];
      for (const d of due) this.play(d.id, { gain: d.gain });
    }
  }

  isSuspended() {
    return this.suspended.size > 0;
  }

  duck(reason: DuckReason, factor: number) {
    this.ducks.set(reason, Math.min(1, Math.max(0, factor)));
    this.reconcile(FADE.mix * 3);
  }

  unduck(reason: DuckReason) {
    if (this.ducks.delete(reason)) this.reconcile(FADE.resume);
  }

  // ------------------------------------------------------------ tek seferlik sesler
  /** Sık kullanılan sesleri önceden hazırlar (ilk dokunuşta gecikme olmasın). */
  preload(ids: SoundId[]) {
    for (const id of ids) {
      const pool = this.pool(id);
      if (!pool.voices.length) {
        const v = this.open(id);
        if (v) pool.voices.push({ voice: v, busyUntil: 0, startedAt: 0, priority: SHOTS[id].priority, channel: SHOTS[id].channel, id });
      }
    }
  }

  play(id: SoundId, opts: { gain?: number; /** Askıdaysa dönüşte çal (ör. reklam ödülü). */ defer?: boolean } = {}): PlayResult {
    const def = SHOTS[id];
    if (!def || this.disposed) return "error";
    if (this.suspended.size) {
      if (opts.defer) {
        this.deferred = [...this.deferred.filter((d) => d.id !== id), { id, at: this.clock.now(), gain: opts.gain }].slice(-3);
      }
      return "suspended";
    }
    if (this.channelGain(def.channel) <= 0) return "muted";
    const now = this.clock.now();
    const pool = this.pool(id);
    if (now - pool.lastAt < def.cooldownMs) return "cooldown";
    if ((this.failures.get(id) ?? 0) >= MAX_FAILURES) return "error";

    // Anlık yoğunluk: aynı anda çok sayıda oyun sesi başlarsa yalnız en önemlileri çalar.
    if (def.channel !== "ui") {
      this.moment = this.moment.filter((m) => now - m.at < MOMENT_MS);
      if (this.moment.length >= MOMENT_MAX && this.moment.every((m) => m.priority >= def.priority)) return "limit";
    }

    // Eşzamanlılık sınırı: kanal ve genel. Gerekirse daha düşük öncelikli ses susturulur.
    const active = this.activeShots(now);
    const inChannel = active.filter((v) => v.channel === def.channel);
    if (inChannel.length >= CHANNEL_SHOT_LIMIT[def.channel] && !this.steal(inChannel, def.priority)) return "limit";
    if (active.length >= GLOBAL_SHOT_LIMIT && !this.steal(this.activeShots(now), def.priority)) return "limit";

    let slot = pool.voices.find((v) => v.busyUntil <= now);
    if (!slot && pool.voices.length < def.maxVoices) {
      const v = this.open(id);
      if (!v) return "error";
      slot = { voice: v, busyUntil: 0, startedAt: 0, priority: def.priority, channel: def.channel, id };
      pool.voices.push(slot);
    }
    // Hepsi meşgulse en eski kopya baştan çalınır (yeniden tetikleme, üst üste binme yok).
    if (!slot) slot = pool.voices.reduce((a, b) => (a.startedAt <= b.startedAt ? a : b));

    pool.recent = pool.recent.filter((t) => now - t < FATIGUE_WINDOW_MS);
    const fatigue = Math.max(0.5, 0.85 ** pool.recent.length);
    const ok = this.safe(() => {
      slot.voice.setVolume(this.shotVolume(id, fatigue * (opts.gain ?? 1)));
      slot.voice.seekTo(0);
      slot.voice.play();
    });
    if (!ok) {
      this.drop(pool, slot);
      this.fail(id);
      return "error";
    }
    slot.busyUntil = now + def.durationMs;
    slot.startedAt = now;
    pool.lastAt = now;
    pool.lastUsed = now;
    pool.recent.push(now);
    if (def.channel !== "ui") this.moment.push({ at: now, priority: def.priority });
    this.trimShotPlayers();
    return "played";
  }

  // ------------------------------------------------------------ döngüler ve müzik
  /** Ortam/makine döngüsü: `want` ile aç/kapat, `gain` (0–1) ile seviyesi. */
  setLoop(id: LoopId, want: boolean, gain = 1) {
    const def = LOOPS[id];
    if (!def) return;
    const s = this.loopState(id, id, def.channel, def.volume, def.priority);
    const g = Math.min(1, Math.max(0, gain));
    if (s.want === want && Math.abs(s.gain - g) < 0.01) return;
    s.want = want;
    s.gain = g;
    this.reconcile(want ? FADE.loopIn : FADE.loopOut);
  }

  /** Birden çok döngü tek seferde (yalnız listedekiler açık kalır). */
  setLoops(wanted: Partial<Record<LoopId, number>>, scope: LoopId[]) {
    let changed = false;
    for (const id of scope) {
      const def = LOOPS[id];
      const s = this.loopState(id, id, def.channel, def.volume, def.priority);
      const g = Math.min(1, Math.max(0, wanted[id] ?? 0));
      const want = g > 0;
      if (s.want !== want || Math.abs(s.gain - g) >= 0.01) {
        s.want = want;
        if (want) s.gain = g;
        changed = true;
      }
    }
    if (changed) this.reconcile(FADE.loopIn);
  }

  /** Müzik parçası; aynı parça tekrar istenirse hiçbir şey değişmez (süreklilik). */
  setMusic(id: MusicId | null) {
    if (id === this.music) return;
    const first = this.music === null;
    this.music = id;
    for (const m of Object.keys(MUSIC) as MusicId[]) {
      const s = this.loopState(musicKey(m), m, "music", MUSIC[m].volume, 10);
      s.want = m === id;
      s.gain = 1;
    }
    this.reconcile(first ? FADE.musicIn : FADE.crossfade);
  }

  currentMusic() {
    return this.music;
  }

  // ------------------------------------------------------------ yaşam döngüsü
  stats(): EngineStats {
    let shotPlayers = 0;
    let activeShots = 0;
    const now = this.clock.now();
    for (const p of this.pools.values()) {
      shotPlayers += p.voices.length;
      activeShots += p.voices.filter((v) => v.busyUntil > now).length;
    }
    const loopPlayers = [...this.loops.values()].filter((s) => s.voice).length;
    return {
      players: shotPlayers + loopPlayers,
      shotPlayers,
      loopPlayers,
      created: this.created,
      removed: this.removed,
      activeShots,
      playingLoops: [...this.loops.values()].filter((s) => s.playing).map((s) => s.key),
      music: this.music,
      suspended: [...this.suspended],
      failures: [...this.failures.values()].reduce((a, b) => a + b, 0),
    };
  }

  /** Bir döngünün o anki etkin seviyesi (test ve tanılama). */
  loopVolume(key: LoopKey): number {
    const s = this.loops.get(key);
    return s && s.playing ? this.loopTarget(s) * s.level : 0;
  }

  dispose() {
    this.disposed = true;
    this.stopTick?.();
    this.stopTick = null;
    this.stopSweep?.();
    this.stopSweep = null;
    for (const p of this.pools.values()) for (const v of p.voices) this.release(v.voice);
    this.pools.clear();
    for (const s of this.loops.values()) if (s.voice) this.release(s.voice);
    this.loops.clear();
  }

  // ------------------------------------------------------------ iç işler
  private activate(force = false) {
    if (this.activated && !force) return;
    this.activated = true;
    this.safe(() => this.backend.activate());
  }

  private channelGain(ch: Channel) {
    let g = this.mix[ch] ?? 0;
    if (ch === "music" || ch === "ambience" || ch === "machine") for (const f of this.ducks.values()) g *= f;
    return g;
  }

  private shotVolume(id: SoundId, extra: number) {
    const def = SHOTS[id];
    return Math.min(1, def.volume * this.channelGain(def.channel) * extra);
  }

  private loopTarget(s: LoopState) {
    return Math.min(1, s.base * s.gain * this.channelGain(s.channel));
  }

  private pool(id: SoundId): Pool {
    let p = this.pools.get(id);
    if (!p) this.pools.set(id, (p = { voices: [], lastAt: -Infinity, recent: [], lastUsed: 0 }));
    return p;
  }

  private loopState(key: LoopKey, asset: AssetId, channel: Channel, base: number, priority: number): LoopState {
    let s = this.loops.get(key);
    if (!s)
      this.loops.set(key, (s = { key, asset, channel, base, priority, voice: null, level: 0, fade: null, want: false, gain: 1, playing: false, stoppedAt: 0 }));
    return s;
  }

  private open(id: AssetId): Voice | null {
    if ((this.failures.get(id) ?? 0) >= MAX_FAILURES) return null;
    this.activate();
    try {
      const v = this.backend.create(id);
      if (!v) {
        this.fail(id);
        return null;
      }
      this.created++;
      return v;
    } catch {
      this.fail(id);
      return null;
    }
  }

  private fail(id: AssetId) {
    this.failures.set(id, (this.failures.get(id) ?? 0) + 1);
  }

  private release(v: Voice) {
    this.safe(() => v.remove());
    this.removed++;
  }

  private drop(pool: Pool, slot: ShotVoice) {
    pool.voices = pool.voices.filter((x) => x !== slot);
    this.release(slot.voice);
  }

  private safe(fn: () => void): boolean {
    try {
      fn();
      return true;
    } catch {
      return false;
    }
  }

  private activeShots(now: number): ShotVoice[] {
    const out: ShotVoice[] = [];
    for (const p of this.pools.values()) for (const v of p.voices) if (v.busyUntil > now) out.push(v);
    return out;
  }

  /** En düşük öncelikli (eşitlikte en eski) sesi, yeni sesten düşükse susturur. */
  private steal(candidates: ShotVoice[], priority: number): boolean {
    const victim = candidates
      .filter((v) => v.priority < priority)
      .sort((a, b) => a.priority - b.priority || a.startedAt - b.startedAt)[0];
    if (!victim) return false;
    this.safe(() => victim.voice.pause());
    victim.busyUntil = 0;
    return true;
  }

  private stopShots() {
    const now = this.clock.now();
    for (const v of this.activeShots(now)) {
      this.safe(() => v.voice.pause());
      v.busyUntil = 0;
    }
  }

  /** Bellek sınırı: en uzun süredir kullanılmayan boştaki oynatıcılar bırakılır. */
  private trimShotPlayers() {
    let total = 0;
    for (const p of this.pools.values()) total += p.voices.length;
    if (total <= MAX_SHOT_PLAYERS) return;
    const now = this.clock.now();
    const idle = [...this.pools.entries()]
      .flatMap(([, p]) => p.voices.filter((v) => v.busyUntil <= now).map((v) => ({ p, v })))
      .sort((a, b) => a.p.lastUsed - b.p.lastUsed);
    for (const { p, v } of idle) {
      if (total <= MAX_SHOT_PLAYERS) break;
      this.drop(p, v);
      total--;
    }
  }

  /** İstenen döngü durumunu gerçek oynatıcılara uygular (fade ile). */
  private reconcile(fadeMs: number) {
    if (this.disposed) return;
    const now = this.clock.now();
    const susp = this.suspended.size > 0;
    // Makine döngüleri: en fazla MACHINE_LOOP_LIMIT, öncelik × kazanç sırasıyla.
    const machines = [...this.loops.values()]
      .filter((s) => s.channel === "machine" && s.want && s.gain > 0)
      .sort((a, b) => b.priority * b.gain - a.priority * a.gain);
    const allowed = new Set(machines.slice(0, MACHINE_LOOP_LIMIT).map((s) => s.key));
    for (const s of this.loops.values()) {
      const audible = !susp && s.want && s.gain > 0 && this.channelGain(s.channel) > 0 && (s.channel !== "machine" || allowed.has(s.key));
      if (audible) {
        if (!s.voice) {
          s.voice = this.open(s.asset);
          if (!s.voice) continue;
          this.safe(() => s.voice!.setLoop(true));
          s.level = 0;
        }
        if (!s.playing) {
          this.safe(() => s.voice!.setVolume(0));
          if (!this.safe(() => s.voice!.play())) {
            this.release(s.voice);
            s.voice = null;
            this.fail(s.asset);
            continue;
          }
          s.playing = true;
        }
        this.fadeTo(s, 1, fadeMs, now);
      } else if (s.playing && susp) {
        // Arka plan / reklam: zamanlayıcılar durabilir, bu yüzden fade beklenmez; anında durur.
        this.safe(() => s.voice!.pause());
        s.playing = false;
        s.level = 0;
        s.fade = null;
        s.stoppedAt = now;
      } else if (s.playing) {
        this.fadeTo(s, 0, fadeMs, now);
      }
    }
    this.applyLevels(now);
    this.ensureTick();
  }

  private fadeTo(s: LoopState, to: number, ms: number, now: number) {
    const cur = this.levelAt(s, now);
    if (s.fade && s.fade.to === to) return;
    if (!s.fade && Math.abs(cur - to) < 1e-3) {
      s.level = to;
      return;
    }
    s.level = cur;
    s.fade = { from: cur, to, start: now, dur: Math.max(1, ms) };
  }

  private levelAt(s: LoopState, now: number) {
    if (!s.fade) return s.level;
    const u = (now - s.fade.start) / s.fade.dur;
    if (u >= 1) return s.fade.to;
    return s.fade.from + (s.fade.to - s.fade.from) * ease(u);
  }

  private applyLevels(now: number) {
    for (const s of this.loops.values()) {
      if (!s.voice) continue;
      s.level = this.levelAt(s, now);
      if (s.fade && now - s.fade.start >= s.fade.dur) s.fade = null;
      if (s.playing) {
        this.safe(() => s.voice!.setVolume(this.loopTarget(s) * s.level));
        if (!s.fade && s.level <= 0) {
          // Sessize inen döngü durur; müzik konumunu korur (pause), tekrar açılınca kaldığı yerden.
          this.safe(() => s.voice!.pause());
          s.playing = false;
          s.stoppedAt = now;
        }
      } else if (s.stoppedAt && now - s.stoppedAt > (s.channel === "music" ? RELEASE_MUSIC_MS : RELEASE_LOOP_MS)) {
        this.release(s.voice);
        s.voice = null;
        s.stoppedAt = 0;
      }
    }
  }

  /** Hızlı tik yalnız fade sürerken; bekleyen oynatıcı bırakma yavaş temizlikle (pil). */
  private ensureTick() {
    const fading = () => [...this.loops.values()].some((s) => s.fade);
    const held = () => [...this.loops.values()].some((s) => s.voice && !s.playing && s.stoppedAt);
    if (!this.stopTick && fading())
      this.stopTick = this.clock.every(TICK_MS, () => {
        this.applyLevels(this.clock.now());
        if (!fading()) {
          this.stopTick?.();
          this.stopTick = null;
          this.ensureTick();
        }
      });
    if (!this.stopSweep && !this.suspended.size && held())
      this.stopSweep = this.clock.every(SWEEP_MS, () => {
        if (!this.stopTick) this.applyLevels(this.clock.now());
        if (!held() || this.suspended.size) {
          this.stopSweep?.();
          this.stopSweep = null;
        }
      });
  }
}

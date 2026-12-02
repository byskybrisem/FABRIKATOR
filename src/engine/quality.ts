// QualityManager: üç grafik profili, cihaz sınıfı tahmini ve ölçüme dayalı otomatik düşürme.
// Saf TypeScript; three.js veya React Native gerektirmez.

export type QualityTier = "LOW" | "MEDIUM" | "HIGH";
export const TIERS: readonly QualityTier[] = ["LOW", "MEDIUM", "HIGH"];

export type QualityProfile = {
  tier: QualityTier;
  /** Hedef kare hızı; çizim bu hızla sınırlanır. */
  fps: number;
  /** Ekran yoğunluğu üst sınırı (render çözünürlüğü). */
  pixelRatio: number;
  antialias: boolean;
  shadows: boolean;
  shadowMapSize: number;
  /** Aynı anda en fazla parçacık. */
  particles: number;
  /** Küçük ayrıntılar (cıvata, makara, lamba kablosu) gösterilsin mi. */
  details: boolean;
  /** Ek dolgu ışığı ve lamba ışık kaynakları. */
  extraLights: boolean;
  /** Boştaki ortam animasyonları (lamba titremesi, işçi nefesi). */
  ambientMotion: boolean;
};

export const PROFILES: Record<QualityTier, QualityProfile> = {
  LOW: {
    tier: "LOW",
    fps: 30,
    pixelRatio: 1,
    antialias: false,
    shadows: false,
    shadowMapSize: 0,
    particles: 12,
    details: false,
    extraLights: false,
    ambientMotion: false,
  },
  MEDIUM: {
    tier: "MEDIUM",
    fps: 30,
    pixelRatio: 1.5,
    antialias: false,
    shadows: true,
    shadowMapSize: 512,
    particles: 32,
    details: true,
    extraLights: false,
    ambientMotion: false,
  },
  HIGH: {
    tier: "HIGH",
    fps: 60,
    pixelRatio: 2,
    antialias: true,
    shadows: true,
    shadowMapSize: 1024,
    particles: 64,
    details: true,
    extraLights: true,
    ambientMotion: true,
  },
};

export type DeviceHints = {
  platform: "ios" | "android" | "web" | string;
  /** iOS ana sürümü veya Android API düzeyi. */
  osVersion?: number;
  pixelRatio: number;
  /** Ekranın kısa kenarı (nokta). */
  shortSide: number;
  /** Düşük güç modu veya erişilebilirlikte hareket azaltma. */
  lowPower?: boolean;
  /**
   * Simülatör/emülatör: donanım GPU'su garanti değildir (CI sanal makineleri yazılımla çizer).
   * Otomatik profil LOW başlar; fiziksel cihazların profili bundan etkilenmez.
   */
  simulator?: boolean;
};

/**
 * Bellek/GPU bilgisi olmadan kaba tahmin; asıl karar FrameGovernor ölçümüyle verilir.
 * Yeni iPhone'lar (iOS 17+, 3x ekran) HIGH, eski Android ve 1x ekranlar LOW başlar.
 */
export function pickTier(d: DeviceHints): QualityTier {
  if (d.lowPower || d.simulator) return "LOW";
  if (d.platform === "ios") {
    if ((d.osVersion ?? 0) >= 17 && d.pixelRatio >= 3) return "HIGH";
    return (d.osVersion ?? 0) >= 15 ? "MEDIUM" : "LOW";
  }
  if (d.platform === "android") {
    if ((d.osVersion ?? 0) < 29 || d.pixelRatio < 2) return "LOW";
    return "MEDIUM";
  }
  return d.pixelRatio >= 2 ? "MEDIUM" : "LOW";
}

const budget4 = (fps: number) => (4 * 1000) / fps;

export const lower = (t: QualityTier): QualityTier =>
  TIERS[Math.max(0, TIERS.indexOf(t) - 1)];

/**
 * Kare süresi ölçer. Hedefin %80'inin altında `window` ms boyunca kalırsa bir kademe
 * düşürmeyi önerir. Yalnızca gerçekten çizilen kareler sayılır; sahne boştayken
 * (çizim yok) ölçüm yapılmaz, böylece pil tasarrufu yanlış düşürme yaratmaz.
 */
export class FrameGovernor {
  tier: QualityTier;
  private frames: number[] = [];
  private slowSince = -1;
  private veryslow = 0;
  readonly window: number;
  constructor(tier: QualityTier, window = 3000) {
    this.tier = tier;
    this.window = window;
  }
  get profile() {
    return PROFILES[this.tier];
  }
  /** Son çizimden bu yana yeni kare çizilmeli mi (fps sınırı). */
  due(last: number, now: number) {
    return now - last >= 1000 / this.profile.fps - 2;
  }
  /** Çizilen kareyi kaydeder; kademe düşerse yeni kademeyi döndürür. */
  record(at: number, renderMs: number): QualityTier | undefined {
    this.frames.push(at);
    while (this.frames.length && at - this.frames[0] > 1000) this.frames.shift();
    // Sürekli çizim sırasında saniyedeki kare; tek kareler (boş sahne) karar vermez.
    // Aşırı yavaş kareler (bütçenin 4 katı) art arda 3 kez: saniyede 10 kare hiç birikmeyeceği
    // için ayrıca yakalanır (zayıf/yazılım GPU); hemen bir kademe düşürülür.
    if (renderMs > budget4(this.profile.fps)) this.veryslow++;
    else this.veryslow = 0;
    if (this.veryslow >= 3 && this.tier !== "LOW") {
      this.tier = lower(this.tier);
      this.frames = [];
      this.slowSince = -1;
      this.veryslow = 0;
      return this.tier;
    }
    if (this.frames.length < 10) return;
    const span = Math.max(1, at - this.frames[0]);
    const fps = ((this.frames.length - 1) * 1000) / span;
    const budget = 1000 / this.profile.fps;
    const slow = fps < this.profile.fps * 0.8 && renderMs > budget * 0.5;
    if (!slow) {
      this.slowSince = -1;
      return;
    }
    if (this.slowSince < 0) this.slowSince = at;
    if (at - this.slowSince < this.window || this.tier === "LOW") return;
    this.tier = lower(this.tier);
    this.frames = [];
    this.slowSince = -1;
    return this.tier;
  }
  /** Ölçülen kare hızı (son 1 sn). */
  fps() {
    if (this.frames.length < 2) return 0;
    const span = this.frames[this.frames.length - 1] - this.frames[0];
    return span > 0 ? ((this.frames.length - 1) * 1000) / span : 0;
  }
  set(t: QualityTier) {
    this.tier = t;
    this.frames = [];
    this.slowSince = -1;
  }
}

// "Lüks Fabrika" görünümü: satın alınan bayrağın hangi malzeme, ışık ve süs parametresine
// dönüştüğü. Saf ve platformdan bağımsız (three.js gerekmez): Node testlerinde doğrudan sınanır.
// Görünüm tamamen kozmetiktir; oynanışı, ekonomiyi ve performans bütçesini değiştirmez.
import { PROFILES, type QualityTier } from "./quality.ts";

export type LuxuryStyle = {
  /** Lüks görünüm açık mı. Kapalıyken diğer alanlar etkisizdir. */
  on: boolean;
  /** Parıltılı yüzeyler (yansıma, metalik) yalnız PBR profillerinde; LOW yalnız renk/doku. */
  pbr: boolean;
  /** "metal" sınıfı (makine çerçevesi, korkuluk, direk) pirinç tonuna çekilir. null: olduğu gibi. */
  brass: { color: string; emissive: string; metalness: number; roughness: number } | null;
  /** Parlatılmış zemin kaplaması (atölye). LOW'da dama dokusu, düz Lambert. */
  floor: { roughness: number; metalness: number } | null;
  /** Anahtar ışığın altın tonu: gündüz karışım oranı (gece aya doğru söner). */
  key: { tint: string; mix: number };
  /** Ek vurgu lambası (PointLight) sayısı: yalnız `extraLights` profilinde (HIGH). */
  accentLights: number;
  /** Işıma (MeshBasic) vurgu şeritleri: ek ışık maliyeti yok; LOW'da kapalı. */
  glow: boolean;
  /** Süs geometrisi (tabela, bayrak, altın şerit, zemin) kurulsun mu. */
  decor: boolean;
};

/** Lüks kapalıyken: hiçbir şey değişmez. */
const OFF: LuxuryStyle = {
  on: false,
  pbr: false,
  brass: null,
  floor: null,
  key: { tint: "#ffffff", mix: 0 },
  accentLights: 0,
  glow: false,
  decor: false,
};

/** Ek vurgu lambası üst sınırı (kalite bütçesine ek olarak; yalnız HIGH). */
export const MAX_ACCENT_LIGHTS = 2;

/** Lüks görünümün çizim bütçesi: süs çizim çağrıları (zemin, altın/tabela, yazı, ışıma). */
export const MAX_DECOR_DRAWS = 4;

/**
 * Bayrak + kalite katmanı -> görünüm parametreleri.
 * - LOW: yalnız malzeme rengi ve doku farkı (pirinç tonu, dama zemin, altın anahtar ışık tonu);
 *   yansıma, ışıma şeridi ve ek ışık kapalı.
 * - MEDIUM: + parlatılmış (düşük pürüzlülük, metalik) zemin, metalik pirinç, ışıma şeritleri.
 * - HIGH: + en fazla iki ince ek vurgu lambası.
 */
export function luxuryStyle(luxury: boolean, tier: QualityTier): LuxuryStyle {
  if (!luxury) return OFF;
  const q = PROFILES[tier];
  const pbr = tier !== "LOW";
  return {
    on: true,
    pbr,
    brass: pbr
      ? { color: "#ffd58a", emissive: "#2a1d06", metalness: 0.9, roughness: 0.3 }
      : { color: "#f3d79a", emissive: "#2a1d06", metalness: 0, roughness: 1 },
    floor: pbr ? { roughness: 0.1, metalness: 0.4 } : { roughness: 1, metalness: 0 },
    key: { tint: "#ffc46b", mix: 0.34 },
    accentLights: q.extraLights ? MAX_ACCENT_LIGHTS : 0,
    glow: pbr,
    decor: true,
  };
}

/**
 * Altın anahtar ışık karışımı: gündüz tam, gece ay ışığına (okunaklılık) yerini bırakır.
 * Dönüş 0–1: `lerp(key, tint, mix)` oranı.
 */
export function keyTintMix(style: LuxuryStyle, night: number) {
  return style.on ? style.key.mix * (1 - Math.min(1, Math.max(0, night))) : 0;
}

/** Atölye zemini ve duvar şeritlerinin yerleşimi (metre, motor koordinatı; Blender atölyesiyle aynı). */
export const LUXURY_LAYOUT = {
  /** Atölye içi: duvar iç yüzleri arka z = -7, sol x = -7. */
  half: 7,
  /** Altın korniş (tavan altı) ve lambri üstü çıta yükseklikleri. */
  cornice: 3.28,
  rail: 1.12,
  /** Sol duvardaki sarmal kapı açıklığı (z aralığı): çıta burada kesilir. */
  door: [-4.1, -1.1] as const,
  /** Tabela: arka duvarın orta (pencere olmayan) bölmesi. */
  sign: { x: -0.95, y: 2.0, w: 3.0, h: 0.9 },
  /** Asılı flamalar (arka duvar, x konumları). */
  banners: [-5.7, 3.9] as readonly number[],
} as const;

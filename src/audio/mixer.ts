// Oyuncu ses ayarlarından kanal kazançları. Saf işlev (Node'da test edilir).
import type { Channel } from "./catalog.ts";

export type AudioPrefs = {
  /** Tüm sesleri kapat (anında; diğer ayarlar korunur). */
  muted: boolean;
  /** Ses efektleri (oyun + arayüz). */
  sound: boolean;
  /** Oyun müziği. */
  music: boolean;
  /** Fabrika ortamı ve makine sesleri. */
  ambience: boolean;
  /** Bildirim sesleri (yeni teklif, gecikme, kritik uyarı). */
  notifySounds: boolean;
  volMaster: number;
  volMusic: number;
  volSfx: number;
  volAmbience: number;
};

export type Mix = Record<Channel, number>;

/** Kaydırıcı değeri 0–1, 0,1 adımlı (bozuk değer varsayılana döner). */
export function cleanVolume(v: unknown, fallback: number): number {
  if (typeof v !== "number" || !Number.isFinite(v)) return fallback;
  return Math.round(Math.min(1, Math.max(0, v)) * 10) / 10;
}

/** Algısal eğri: kaydırıcının ortası belirgin biçimde kısıktır (yaklaşık -12 dB). */
export const curve = (v: number) => Math.min(1, Math.max(0, v)) ** 2;

export function mixFor(p: AudioPrefs): Mix {
  const master = p.muted ? 0 : curve(p.volMaster);
  const sfx = p.sound ? curve(p.volSfx) * master : 0;
  const amb = p.ambience ? curve(p.volAmbience) * master : 0;
  return {
    music: p.music ? curve(p.volMusic) * master : 0,
    ambience: amb,
    machine: amb,
    sfx,
    ui: sfx,
    notify: p.notifySounds ? curve(p.volSfx) * master : 0,
  };
}

export const silentMix: Mix = { music: 0, ambience: 0, machine: 0, sfx: 0, ui: 0, notify: 0 };

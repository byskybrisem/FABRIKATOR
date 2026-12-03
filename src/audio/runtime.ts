// Uygulama ses çalışma zamanı: expo-audio arka ucu + tek (uygulama ömürlü) motor örneği.
// Ekranlar ve bileşenler buradaki `sfx`, `emitAudio` işlevlerini çağırır; motor yalnız bir kez
// kurulur, oynatıcılar her çizimde yeniden oluşturulmaz.
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";
import { AudioEngine, type AudioBackend, type Voice } from "./engine";
import { PRELOAD, type AssetId, type SoundId } from "./catalog";
import { EVENT_SOUND, pickEvents, type AudioEvent } from "./director";
import { SOURCES } from "./sources";

/**
 * iOS ses oturumu: "ambient" kategori (playsInSilentMode=false + mixWithOthers).
 *  - Sessiz anahtarı açıkken oyun sesleri çalmaz (oyun kullanıcı beklentisi).
 *  - Oyuncunun kendi müziği (Spotify, Apple Music) kesilmez.
 *  - Arka plan ses izni yok: app.json'da expo-audio enableBackgroundPlayback=false.
 * Telefon görüşmesi/Siri gibi kesintilerde expo-audio oynatıcıları duraklatır; uygulama öne
 * dönünce motor kategoriyi yeniden kurar ve istenen döngüleri kaldığı yerden sürdürür.
 */
const MODE = {
  playsInSilentMode: false,
  interruptionMode: "mixWithOthers",
  shouldPlayInBackground: false,
  allowsRecording: false,
} as const;

function wrap(p: AudioPlayer): Voice {
  return {
    play: () => p.play(),
    pause: () => p.pause(),
    seekTo: (s) => {
      p.seekTo(s).catch(() => {});
    },
    setVolume: (v) => {
      p.volume = v;
    },
    setLoop: (on) => {
      p.loop = on;
    },
    remove: () => p.remove(),
  };
}

const backend: AudioBackend = {
  create(id: AssetId) {
    const src = SOURCES[id];
    if (src == null) return null;
    // Durum güncellemesi seyrek: ses motoru konum dinlemez (JS köprüsü yükü olmasın).
    return wrap(createAudioPlayer(src, { updateInterval: 2000 }));
  },
  activate() {
    setAudioModeAsync(MODE).catch(() => {});
  },
};

let engine: AudioEngine | null = null;

export function getAudio(): AudioEngine {
  if (!engine) {
    engine = new AudioEngine(backend, {
      now: () => Date.now(),
      every: (ms, fn) => {
        const id = setInterval(fn, ms);
        return () => clearInterval(id);
      },
    });
  }
  return engine;
}

export function preloadAudio() {
  try {
    getAudio().preload(PRELOAD);
  } catch {
    // Ses katmanı isteğe bağlıdır.
  }
}

/** Tek ses (arayüz bileşenleri). Ayar kapalıysa motor oynatıcı açmadan döner. */
export function sfx(id: SoundId, gain?: number, defer = false) {
  try {
    getAudio().play(id, { gain, defer });
  } catch {
    // Ses katmanı isteğe bağlıdır.
  }
}

/** Ses olayları: aynı anda gelenlerden en önemlileri çalar. */
export function emitAudio(...events: AudioEvent[]) {
  if (!events.length) return;
  for (const e of pickEvents(events)) sfx(EVENT_SOUND[e]);
}

/** Reklam/arka plan sırasında gelen ödül sesi, ses geri geldiğinde çalınır. */
export function emitAudioDeferred(e: AudioEvent) {
  sfx(EVENT_SOUND[e], undefined, true);
}

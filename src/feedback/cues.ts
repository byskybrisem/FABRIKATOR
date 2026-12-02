// Ses ve titreşim ipuçları. Tercih kapalıysa hiçbir şey çalınmaz; hata oyunu durdurmaz.
import * as Haptics from "expo-haptics";
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";
import type { Cue } from "../game/notifications";

export type SoundName = "tap" | "start" | "success" | "coin" | "levelup" | "warning" | "error";

const SOURCES: Record<SoundName, number> = {
  tap: require("../../assets/audio/tap.wav"),
  start: require("../../assets/audio/start.wav"),
  success: require("../../assets/audio/success.wav"),
  coin: require("../../assets/audio/coin.wav"),
  levelup: require("../../assets/audio/levelup.wav"),
  warning: require("../../assets/audio/warning.wav"),
  error: require("../../assets/audio/error.wav"),
};

const players = new Map<SoundName, AudioPlayer>();
let modeSet = false;

function player(name: SoundName) {
  let p = players.get(name);
  if (!p) {
    if (!modeSet) {
      modeSet = true;
      // Sessiz moda saygı: iPhone sessizdeyken efekt çalmaz; diğer uygulamaların sesi kesilmez.
      setAudioModeAsync({ playsInSilentMode: false, interruptionMode: "mixWithOthers" }).catch(() => {});
    }
    p = createAudioPlayer(SOURCES[name]);
    p.volume = name === "tap" ? 0.35 : 0.6;
    players.set(name, p);
  }
  return p;
}

export function playSound(name: SoundName) {
  try {
    const p = player(name);
    p.seekTo(0).catch(() => {});
    p.play();
  } catch {
    // Ses katmanı isteğe bağlıdır.
  }
}

const CUE_SOUND: Record<Cue, SoundName | null> = {
  start: "start",
  success: "success",
  coin: "coin",
  levelUp: "levelup",
  warning: "warning",
  error: "error",
  none: null,
};

export function hapticFor(cue: Cue | "tap" | "select") {
  const run = () => {
    switch (cue) {
      case "tap":
        return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      case "select":
        return Haptics.selectionAsync();
      case "start":
        return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      case "success":
      case "coin":
      case "levelUp":
        return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      case "warning":
        return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      case "error":
        return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      default:
        return Promise.resolve();
    }
  };
  try {
    run().catch(() => {});
  } catch {
    // Titreşim desteklenmiyorsa sessizce geçilir.
  }
}

export function playCue(cue: Cue, opts: { sound: boolean; haptics: boolean }) {
  if (opts.haptics) hapticFor(cue);
  const s = CUE_SOUND[cue];
  if (opts.sound && s) playSound(s);
}

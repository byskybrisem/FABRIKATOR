// Ses ve titreşim ipuçları. Sesler merkezi ses motorundan (src/audio) çalar; tercih kapalıysa
// motor hiçbir oynatıcı açmaz. Titreşim burada kalır. Hata oyunu durdurmaz.
import * as Haptics from "expo-haptics";
import type { Cue } from "../game/notifications";
import { sfx } from "../audio/runtime";
import type { SoundId } from "../audio/catalog";

/** Arayüz bileşenlerinin kullandığı kısa sesler. */
export type SoundName = "tap" | "toggle" | "back" | "open" | "error";

const UI_SOUND: Record<SoundName, SoundId> = {
  tap: "ui_tap",
  toggle: "ui_toggle",
  back: "ui_back",
  open: "ui_open",
  error: "ui_error",
};

export function playSound(name: SoundName) {
  sfx(UI_SOUND[name]);
}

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

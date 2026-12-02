// Atölye ortam sesi (PR #11 sesleri): ortam ve bant döngüsü, yalnız Fabrika ekranı açık,
// uygulama önde ve oyuncu "Atölye ortam sesi" tercihini açtıysa çalar.
import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { useAudioPlayer } from "expo-audio";
import { useIsFocused } from "expo-router";
import { usePrefs } from "./prefs";

function mixLoop(player: ReturnType<typeof useAudioPlayer>, volume: number, playing: boolean) {
  player.loop = true;
  player.volume = volume;
  if (playing) player.play();
  else player.pause();
}
export function WorkshopAudio({ running }: { running: boolean }) {
  const { prefs } = usePrefs();
  const [active, setActive] = useState(AppState.currentState === "active");
  const focused = useIsFocused();
  const ambient = useAudioPlayer(require("../assets/audio/workshop.wav"));
  const machine = useAudioPlayer(require("../assets/audio/conveyor.wav"));
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => setActive(state === "active"));
    return () => sub.remove();
  }, []);
  const on = prefs.ambience && active && focused;
  useEffect(() => {
    mixLoop(ambient, 0.25, on);
    mixLoop(machine, 0.4, on && running);
  }, [on, running, ambient, machine]);
  return null;
}

// Fabrika ses manzarası: atölye ortamı ve bant (PR #11 sesleri), sanayi hattı uğultusu,
// arıza ikazı; tek seferlik tamamlanma, pres ve forklift sesleri. Hepsi gerçek kayıttan
// (src/game/soundscape.ts). Yalnız Fabrika ekranı açık ve uygulama öndeyken; oyuncunun ses
// tercihlerine uyar (ortam sesi / efektler). Arka planda bütün döngüler durur.
import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { useAudioPlayer } from "expo-audio";
import { useIsFocused } from "expo-router";
import { usePrefs } from "./prefs";
import { useAtolye } from "./session";
import { snapshot, type FactorySnapshot } from "./game/factoryState";
import { loopsFor, oneShots, type OneShot } from "./game/soundscape";

function mixLoop(player: ReturnType<typeof useAudioPlayer>, volume: number, playing: boolean) {
  try {
    player.loop = true;
    player.volume = volume;
    if (playing) player.play();
    else player.pause();
  } catch {
    // Ses katmanı isteğe bağlıdır.
  }
}

function fire(player: ReturnType<typeof useAudioPlayer>, volume: number) {
  try {
    player.volume = volume;
    player.seekTo(0).catch(() => {});
    player.play();
  } catch {
    // Ses katmanı isteğe bağlıdır.
  }
}

export function WorkshopAudio({ running }: { running: boolean }) {
  const { prefs } = usePrefs();
  const { g } = useAtolye();
  const [active, setActive] = useState(AppState.currentState === "active");
  const focused = useIsFocused();
  const ambient = useAudioPlayer(require("../assets/audio/workshop.wav"));
  const machine = useAudioPlayer(require("../assets/audio/conveyor.wav"));
  const industry = useAudioPlayer(require("../assets/audio/industry.wav"));
  const alarm = useAudioPlayer(require("../assets/audio/alarm.wav"));
  const complete = useAudioPlayer(require("../assets/audio/complete.wav"));
  const press = useAudioPlayer(require("../assets/audio/press.wav"));
  const forklift = useAudioPlayer(require("../assets/audio/forklift.wav"));
  const last = useRef<FactorySnapshot | null>(null);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => setActive(state === "active"));
    return () => sub.remove();
  }, []);
  const on = active && focused;
  const s = snapshot(g);
  const loops = loopsFor({ ...s, status: running ? "running" : s.status }, prefs, on);
  useEffect(() => {
    mixLoop(ambient, 0.25, loops.ambience);
    mixLoop(machine, 0.4, loops.workshop);
    mixLoop(industry, 0.3, loops.industry);
    mixLoop(alarm, 0.22, loops.alarm);
  }, [loops.ambience, loops.workshop, loops.industry, loops.alarm, ambient, machine, industry, alarm]);
  useEffect(() => {
    const next = snapshot(g);
    const shotsNow = on && prefs.sound ? oneShots(last.current, next) : [];
    last.current = next;
    const players: Record<OneShot, ReturnType<typeof useAudioPlayer>> = { complete, press, forklift };
    for (const k of shotsNow) fire(players[k], k === "forklift" ? 0.35 : 0.5);
  }, [g, on, prefs.sound, complete, press, forklift]);
  return null;
}

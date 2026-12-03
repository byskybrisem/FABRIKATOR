// Fabrika ses manzarası: atölye ortamı ve bant (PR #11 sesleri), sanayi hattı uğultusu,
// arıza ikazı; tek seferlik tamamlanma, pres ve forklift sesleri. Hepsi gerçek kayıttan
// (src/game/soundscape.ts). Yalnız Fabrika ekranı açık ve uygulama öndeyken; oyuncunun ses
// tercihlerine uyar (ortam sesi / efektler). Arka planda bütün döngüler durur.
import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { createAudioPlayer, useAudioPlayer, type AudioPlayer } from "expo-audio";
import { useIsFocused } from "expo-router";
import { usePrefs } from "./prefs";
import { useAtolye } from "./session";
import { snapshot, type FactorySnapshot } from "./game/factoryState";
import { loopsFor, oneShots, type OneShot } from "./game/soundscape";

function mixLoop(player: AudioPlayer | null, volume: number, playing: boolean) {
  if (!player) return;
  try {
    player.loop = true;
    player.volume = volume;
    if (playing) player.play();
    else player.pause();
  } catch {
    // Ses katmanı isteğe bağlıdır.
  }
}

// Sanayi sesleri yalnız gerektiğinde oluşturulur (açılışta 5 ek ses oynatıcısı kurulmaz).
const SOURCES = {
  industry: require("../assets/audio/industry.wav"),
  alarm: require("../assets/audio/alarm.wav"),
  complete: require("../assets/audio/complete.wav"),
  press: require("../assets/audio/press.wav"),
  forklift: require("../assets/audio/forklift.wav"),
} as const;
type LazyName = keyof typeof SOURCES;

function useLazyPlayers() {
  const players = useRef(new Map<LazyName, AudioPlayer>());
  useEffect(() => {
    const map = players.current;
    return () => {
      for (const p of map.values())
        try {
          p.remove();
        } catch {
          // Ses katmanı isteğe bağlıdır.
        }
      map.clear();
    };
  }, []);
  return (name: LazyName, create: boolean) => {
    let p = players.current.get(name);
    if (!p && create) {
      try {
        p = createAudioPlayer(SOURCES[name]);
        players.current.set(name, p);
      } catch {
        return null;
      }
    }
    return p ?? null;
  };
}

function fire(player: AudioPlayer | null, volume: number) {
  if (!player) return;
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
  const lazy = useLazyPlayers();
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
    mixLoop(lazy("industry", loops.industry), 0.3, loops.industry);
    mixLoop(lazy("alarm", loops.alarm), 0.22, loops.alarm);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loops.ambience, loops.workshop, loops.industry, loops.alarm, ambient, machine]);
  useEffect(() => {
    const next = snapshot(g);
    const shotsNow = on && prefs.sound ? oneShots(last.current, next) : [];
    last.current = next;
    for (const k of shotsNow) fire(lazy(k as OneShot & LazyName, true), k === "forklift" ? 0.35 : 0.5);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g, on, prefs.sound]);
  return null;
}

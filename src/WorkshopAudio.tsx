import { useEffect, useState } from "react";
import { AppState, Switch, Text, View } from "react-native";
import { useAudioPlayer } from "expo-audio";
import { useIsFocused } from "expo-router";
import storage from "expo-sqlite/kv-store";
import { s } from "./ui";

function mixLoop(player: ReturnType<typeof useAudioPlayer>, volume: number, playing: boolean) {
  player.loop = true;
  player.volume = volume;
  if (playing) player.play();
  else player.pause();
}
export function WorkshopAudio({ running }: { running: boolean }) {
  const [enabled, setEnabled] = useState(() => storage.getItemSync("workshop-sound") === "on");
  const [active, setActive] = useState(AppState.currentState === "active");
  const focused = useIsFocused();
  const ambient = useAudioPlayer(require("../assets/audio/workshop.wav"));
  const machine = useAudioPlayer(require("../assets/audio/conveyor.wav"));
  const click = useAudioPlayer(require("../assets/audio/switch.wav"));
  useEffect(() => {
    const sub = AppState.addEventListener("change", state => setActive(state === "active"));
    return () => sub.remove();
  }, []);
  useEffect(() => {
    mixLoop(ambient, 0.25, enabled && active && focused);
    mixLoop(machine, 0.4, enabled && active && focused && running);
  }, [enabled, active, focused, running, ambient, machine]);
  function toggle(value: boolean) {
    storage.setItemSync("workshop-sound", value ? "on" : "off");
    setEnabled(value);
    if (value) void click.seekTo(0).then(() => click.play()).catch(() => {});
  }
  return <View style={s.line}><Text style={s.label}>Atölye sesleri</Text>
    <Switch accessibilityLabel="Atölye sesleri" value={enabled} onValueChange={toggle}/></View>;
}

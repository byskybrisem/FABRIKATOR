// Uygulamanın ses yönetmeni (görünmez bileşen). Bütün bağlantılar burada:
//  - oyuncu ses ayarları → kanal kazançları,
//  - uygulama arka plana gidince ses durur, öne dönünce kaldığı yerden sürer,
//  - AdMob ödüllü reklam gösterilirken oyun sesi tamamen susar, reklam bitince geri gelir,
//  - StoreKit satın alma sırasında müzik ve ortam kısılır,
//  - ekran değişince müzik/ortam sahnesi (müzik baştan başlamaz, parça değişirse çapraz geçiş),
//  - fabrika durumu → yalnız gerçekten çalışan makinelerin döngüleri,
//  - oyun olayları ve komut sonuçları → efektler.
import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { usePathname } from "expo-router";
import { usePrefs } from "../prefs";
import { useAtolye } from "../session";
import { useAdsStatus } from "../monetization/ads/status";
import { useStore } from "../monetization/contracts";
import { snapshot, type FactorySnapshot } from "../game/factoryState";
import type { Game } from "../workshop";
import { mixFor } from "./mixer";
import {
  commandSound,
  eventSounds,
  grantSound,
  machineLoops,
  machineShots,
  MACHINE_LOOPS,
  sceneFor,
  stateSounds,
  type AudioEvent,
} from "./director";
import { emitAudio, emitAudioDeferred, getAudio, preloadAudio } from "./runtime";

export function AudioDirector({ menuOpen }: { menuOpen: boolean }) {
  const { prefs } = usePrefs();
  const { g, events, commands } = useAtolye();
  const path = usePathname();
  const ads = useAdsStatus();
  const store = useStore();
  const [active, setActive] = useState(AppState.currentState === "active");
  const scene = sceneFor(path, menuOpen);
  const sceneRef = useRef(scene);
  useEffect(() => {
    sceneRef.current = scene;
  });

  // Açılış: sık kullanılan sesler hazırlanır; motor uygulama ömrü boyunca yaşar.
  useEffect(() => {
    preloadAudio();
  }, []);

  // Oyuncu ayarları → kanal kazançları (kazancı 0 olan kanal oynatıcı açmaz).
  const mix = mixFor(prefs);
  const mixKey = Object.values(mix).join(",");
  useEffect(() => {
    getAudio().setMix(mix);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mixKey]);

  // Arka plan / ön plan. iOS'ta "inactive" (gelen arama ekranı, Kontrol Merkezi, StoreKit
  // sayfası) de askıya alır; öne dönüşte ses oturumu yeniden kurulur.
  useEffect(() => {
    const audio = getAudio();
    const apply = (s: string) => {
      const on = s === "active";
      setActive(on);
      if (on) audio.resume("background");
      else audio.suspend("background");
    };
    apply(AppState.currentState ?? "active");
    const sub = AppState.addEventListener("change", apply);
    return () => sub.remove();
  }, []);

  // Ödüllü reklam: gösterim boyunca oyun sesleri tamamen susar; reklam kapanınca önceki durum.
  useEffect(() => {
    const audio = getAudio();
    if (ads.phase === "showing") audio.suspend("ad");
    else audio.resume("ad");
  }, [ads.phase]);

  // Satın alma / geri yükleme: StoreKit sayfasıyla çakışmasın diye müzik ve ortam kısılır.
  useEffect(() => {
    const audio = getAudio();
    if (store.status === "purchasing" || store.status === "restoring") audio.duck("purchase", 0.25);
    else audio.unduck("purchase");
  }, [store.status]);

  // Ekran sahnesi: müzik parçası ve fabrika ortamı.
  useEffect(() => {
    const audio = getAudio();
    audio.setMusic(scene.music);
    audio.setLoop("amb_factory", scene.ambience > 0, scene.ambience);
  }, [scene.music, scene.ambience]);

  // Makine döngüleri: yalnız çalışan hatlar; durum kayıttan (3B sahneyle aynı görünüm).
  const snap = useRef<FactorySnapshot | null>(null);
  const prevGame = useRef<Game | null>(null);
  useEffect(() => {
    const s = snapshot(g);
    const wanted = machineLoops(s, scene, prefs, active);
    getAudio().setLoops(wanted, MACHINE_LOOPS);
    // Kayıt farkından gelen tek seferlik sesler (yeni teklif, geciken teslim, sanayi hattı).
    const out: AudioEvent[] = [...stateSounds(prevGame.current, g)];
    if (scene.machines > 0) out.push(...machineShots(snap.current, s));
    snap.current = s;
    prevGame.current = g;
    if (out.length) emitAudio(...out);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g, scene.machines, active, prefs.ambience, prefs.sound]);

  // Oyun olayları (olay hattı tekrarları zaten eler) ve komut sonuçları.
  useEffect(() => {
    const offEvents = events.on("*", (e) => {
      const list = eventSounds(e);
      // Makine sesleri yalnız üretim sahnesi görünürken; para/ilerleme sesleri her yerde.
      const visible = sceneRef.current.machines > 0;
      emitAudio(...list.filter((x) => visible || (x !== "MACHINE_STARTED" && x !== "PRESS_HIT")));
    });
    const offCommands = commands.on((o) => {
      if (o.kind === "grant") {
        if (o.ok && !o.duplicate) emitAudioDeferred(grantSound(o.source));
        return;
      }
      const e = commandSound(o.cmd, o.ok);
      if (e) emitAudio(e);
    });
    return () => {
      offEvents();
      offCommands();
    };
  }, [events, commands]);

  return null;
}

// Aşama 01: endüstriyel ses motoru. Saf modüller (katalog, karıştırıcı, motor, yönetmen) sahte
// oynatıcı ve sahte saatle sınanır; varlık dosyaları ve lisans kaydı diskte doğrulanır.
// Gerçek cihazda duyulan ses (iOS ses oturumu, AAC döngü dikişi, hoparlör dengesi) burada
// sınanamaz: docs/AUDIO.md "Gerçek cihazda doğrulanacaklar" listesine bakın.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import {
  assetPath,
  CHANNEL_SHOT_LIMIT,
  GLOBAL_SHOT_LIMIT,
  LOOP_IDS,
  LOOPS,
  MACHINE_LOOP_LIMIT,
  MAX_SHOT_PLAYERS,
  MUSIC,
  MUSIC_IDS,
  PRELOAD,
  SHOTS,
  SOUND_IDS,
} from "../src/audio/catalog.ts";
import { cleanVolume, curve, mixFor } from "../src/audio/mixer.ts";
import { AudioEngine, DEFER_MS, FADE, FATIGUE_WINDOW_MS, MOMENT_MS, RELEASE_LOOP_MS } from "../src/audio/engine.ts";
import {
  AUDIO_EVENTS,
  BIG_MONEY,
  commandSound,
  EVENT_SOUND,
  eventSounds,
  grantSound,
  machineLoops,
  machineShots,
  MACHINE_LOOPS,
  pickEvents,
  PLANNED_EVENTS,
  sceneFor,
  stateSounds,
} from "../src/audio/director.ts";
import { audioDefaults, AUDIO_KEYS, DEFAULT_PREFS, parsePrefs } from "../src/prefsModel.ts";
import { GameEventBus, EVENT_TYPES } from "../src/game/events.ts";
import { snapshot } from "../src/game/factoryState.ts";
import { advance, initial } from "../src/workshop.ts";

const root = new URL("../", import.meta.url);
const manifest = JSON.parse(readFileSync(new URL("assets/audio/manifest.json", root)));
const sources = readFileSync(new URL("src/audio/sources.ts", root), "utf8");
const ALL_IDS = [...MUSIC_IDS, ...LOOP_IDS, ...SOUND_IDS];

// ---------------------------------------------------------------- sahte oynatıcı ve saat
function fakeClock() {
  let t = 1_000_000;
  const tasks = new Map();
  let seq = 0;
  return {
    now: () => t,
    every(ms, fn) {
      const id = ++seq;
      tasks.set(id, { ms, fn, next: t + ms });
      return () => tasks.delete(id);
    },
    advance(ms) {
      const end = t + ms;
      for (;;) {
        let due = null;
        for (const [id, task] of tasks) if (task.next <= end && (!due || task.next < due[1].next)) due = [id, task];
        if (!due) break;
        t = due[1].next;
        due[1].next += due[1].ms;
        due[1].fn();
      }
      t = end;
    },
    active: () => tasks.size,
  };
}

function fakeBackend({ missing = [], throwOn = [], playThrows = [] } = {}) {
  const voices = [];
  const b = {
    voices,
    activations: 0,
    create(id) {
      if (throwOn.includes(id)) throw new Error("bozuk dosya");
      if (missing.includes(id)) return null;
      const v = {
        id,
        playing: false,
        volume: 1,
        loop: false,
        removed: false,
        plays: 0,
        seeks: 0,
        pauses: 0,
        play() {
          if (playThrows.includes(id)) throw new Error("oynatılamadı");
          this.playing = true;
          this.plays++;
        },
        pause() {
          this.playing = false;
          this.pauses++;
        },
        seekTo() {
          this.seeks++;
        },
        setVolume(x) {
          assert.ok(x >= 0 && x <= 1, "ses seviyesi 0–1: " + x);
          this.volume = x;
        },
        setLoop(on) {
          this.loop = on;
        },
        remove() {
          this.removed = true;
          this.playing = false;
        },
      };
      voices.push(v);
      return v;
    },
    activate() {
      b.activations++;
    },
  };
  return b;
}

const FULL = { music: 1, ambience: 1, machine: 1, sfx: 1, ui: 1, notify: 1 };

function rig(opts) {
  const clock = fakeClock();
  const backend = fakeBackend(opts);
  const engine = new AudioEngine(backend, clock);
  engine.setMix(FULL);
  const live = (id) => backend.voices.filter((v) => v.id === id && !v.removed);
  return { clock, backend, engine, live };
}

// ---------------------------------------------------------------- varlıklar ve lisans
test("ses varlıkları: her katalog kimliği diskte, paket haritasında ve lisans kaydında", () => {
  for (const id of ALL_IDS) {
    const a = manifest.assets[id];
    assert.ok(a, id + " manifest kaydı");
    assert.equal(a.file, assetPath(id));
    assert.ok(existsSync(new URL(a.file, root)), a.file + " diskte");
    assert.equal(statSync(new URL(a.file, root)).size, a.bytes, id + " boyutu manifestle aynı");
    assert.ok(sources.includes(`  ${id}: require("../../${a.file}")`), id + " sources.ts içinde");
    assert.match(a.license, /Özgün/);
    assert.match(a.source, /^scripts\/audio\/(music|sfx)\.py/);
  }
  assert.deepEqual(Object.keys(manifest.assets).sort(), [...ALL_IDS].sort(), "manifestte fazlalık yok");
});

test("ses varlıkları: depoda kayıtsız/sahipsiz ses dosyası yok, eski WAV'lar kaldırıldı", () => {
  const files = [];
  const walk = (dir) => {
    for (const f of readdirSync(new URL(dir, root), { withFileTypes: true }))
      if (f.isDirectory()) walk(dir + f.name + "/");
      else files.push(dir + f.name);
  };
  walk("assets/audio/");
  const known = new Set(Object.values(manifest.assets).map((a) => a.file));
  for (const f of files) if (f !== "assets/audio/manifest.json") assert.ok(known.has(f), f + " manifestte yok");
  assert.ok(!files.some((f) => f.endsWith(".wav")), "WAV kalmadı");
});

test("ses varlıkları: süreler katalogla aynı; döngüler AAC çerçevesinin tam katı (dikişte boşluk yok)", () => {
  for (const id of SOUND_IDS) assert.ok(Math.abs(manifest.assets[id].durationMs - SHOTS[id].durationMs) <= 1, id);
  for (const id of LOOP_IDS) assert.ok(Math.abs(manifest.assets[id].durationMs - LOOPS[id].durationMs) <= 1, id);
  for (const id of MUSIC_IDS) assert.ok(Math.abs(manifest.assets[id].durationMs - MUSIC[id].durationMs) <= 1, id);
  for (const id of [...LOOP_IDS, ...MUSIC_IDS]) {
    const a = manifest.assets[id];
    assert.equal(a.sourceFrames % 1024, 0, id + " 1024'ün katı");
    assert.equal(a.decodedFrames, a.sourceFrames, id + " kodlama sonrası uzunluk değişmedi");
  }
});

test("ses varlıkları: boyut bütçesi ve seviye/tepe sınırları (kırpılma yok)", () => {
  assert.ok(manifest.totalBytes < 4.5 * 1024 * 1024, "toplam ses < 4,5 MB: " + manifest.totalBytes);
  for (const [id, a] of Object.entries(manifest.assets)) {
    assert.ok(a.peakDb <= -0.9, id + " tepe " + a.peakDb);
    assert.ok(a.rmsDb > -40 && a.rmsDb < -12, id + " seviye " + a.rmsDb);
  }
  for (const id of MUSIC_IDS) assert.ok(manifest.assets[id].durationMs > 60_000, "müzik en az bir dakika (tekrar hissi az)");
});

// ---------------------------------------------------------------- ayarlar ve kalıcılık
test("ses ayarları: kayıt → okuma birebir aynı (kalıcılık)", () => {
  const p = { ...DEFAULT_PREFS, muted: true, music: false, volMaster: 0.3, volMusic: 0.1, volSfx: 1, volAmbience: 0, notifySounds: false, haptics: false };
  assert.deepEqual(parsePrefs(JSON.stringify(p)), p);
  assert.deepEqual(parsePrefs(JSON.stringify(DEFAULT_PREFS)), DEFAULT_PREFS);
});

test("ses ayarları: bozuk seviye değerleri güvenli aralığa iner", () => {
  const p = parsePrefs(JSON.stringify({ audioV: 1, volMaster: 7, volMusic: -2, volSfx: "x", volAmbience: 0.4444 }));
  assert.equal(p.volMaster, 1);
  assert.equal(p.volMusic, 0);
  assert.equal(p.volSfx, DEFAULT_PREFS.volSfx);
  assert.equal(p.volAmbience, 0.4);
  assert.equal(cleanVolume(Number.NaN, 0.5), 0.5);
});

test("eski oyuncu kaydı: ses alanları yoksa varsayılanlar; profil ve teklif kayıtları korunur", () => {
  // Aşama 01 öncesi gerçek tercih kaydı biçimi.
  const old = { founded: true, companyName: "Demir Atölye", emblem: "gear", emblemColor: 2, sound: true, haptics: false, motion: true, notices: true, ambience: false, notifyProduction: true, dailyHintDay: 20100, offerDismissed: ["starter"], offerDay: 20100, offerShown: "starter" };
  const p = parsePrefs(JSON.stringify(old));
  assert.equal(p.companyName, "Demir Atölye");
  assert.equal(p.haptics, false, "oyuncunun titreşim tercihi korunur");
  assert.equal(p.notifyProduction, true);
  assert.deepEqual(p.offerDismissed, ["starter"]);
  assert.equal(p.music, true);
  assert.equal(p.ambience, true, "eski varsayılan-kapalı ortam sesi bir kez açılır");
  assert.equal(p.volMaster, DEFAULT_PREFS.volMaster);
  assert.equal(p.audioV, 1);
  // Efektleri kapatmış (sessiz oynayan) oyuncuya ortam sesi açılmaz.
  assert.equal(parsePrefs(JSON.stringify({ ...old, sound: false })).ambience, false);
  // Geçişten sonra oyuncunun kapattığı ortam sesi kapalı kalır.
  assert.equal(parsePrefs(JSON.stringify({ ...p, ambience: false })).ambience, false);
  // Kayıt yok / bozuk: varsayılanlar.
  assert.deepEqual(parsePrefs(null), DEFAULT_PREFS);
  assert.equal(parsePrefs("{bozuk").ambience, true);
});

test("varsayılan ses ayarlarına dönüş yalnız ses alanlarını değiştirir", () => {
  const d = audioDefaults();
  assert.deepEqual(Object.keys(d).sort(), [...AUDIO_KEYS].sort());
  assert.ok(!("companyName" in d) && !("offerDismissed" in d));
  for (const k of AUDIO_KEYS) assert.equal(d[k], DEFAULT_PREFS[k]);
});

test("karıştırıcı: tümünü kapat, kanal anahtarları ve algısal eğri", () => {
  const base = { ...DEFAULT_PREFS };
  assert.deepEqual(Object.values(mixFor({ ...base, muted: true })), [0, 0, 0, 0, 0, 0]);
  const m = mixFor({ ...base, volMaster: 1, volMusic: 0.5, volSfx: 1, volAmbience: 1 });
  assert.equal(m.music, 0.25, "kaydırıcının ortası ~ -12 dB");
  assert.equal(mixFor({ ...base, music: false }).music, 0);
  assert.equal(mixFor({ ...base, sound: false }).sfx, 0);
  assert.equal(mixFor({ ...base, sound: false }).ui, 0);
  assert.equal(mixFor({ ...base, ambience: false }).machine, 0);
  assert.equal(mixFor({ ...base, notifySounds: false }).notify, 0);
  assert.ok(mixFor({ ...base, sound: false }).notify > 0, "bildirim sesi ayrı anahtar");
  assert.equal(curve(0), 0);
  assert.equal(curve(1), 1);
});

// ---------------------------------------------------------------- motor: tek seferlik sesler
test("motor: oynatıcılar yeniden kullanılır (her tetiklemede yeni oynatıcı açılmaz)", () => {
  const { engine, backend, clock } = rig();
  engine.preload(PRELOAD);
  assert.equal(backend.voices.length, PRELOAD.length);
  for (let i = 0; i < 50; i++) {
    assert.equal(engine.play("ui_tap"), "played");
    clock.advance(600);
  }
  assert.equal(backend.voices.filter((v) => v.id === "ui_tap").length, 1, "tek oynatıcı yeterli");
  assert.equal(engine.stats().created, PRELOAD.length);
});

test("motor: tekrar tetikleme koruması (cooldown) ve aynı sesin kopya sınırı", () => {
  const { engine, backend, clock } = rig();
  assert.equal(engine.play("coin_small"), "played");
  assert.equal(engine.play("coin_small"), "cooldown", "aynı anda ikinci para sesi yok");
  clock.advance(SHOTS.coin_small.cooldownMs);
  assert.equal(engine.play("coin_small"), "played");
  clock.advance(SHOTS.coin_small.cooldownMs);
  assert.equal(engine.play("coin_small"), "played", "en eski kopya yeniden başlar");
  assert.ok(backend.voices.filter((v) => v.id === "coin_small").length <= SHOTS.coin_small.maxVoices);
});

test("motor: aynı ses sık tekrarlanınca yumuşar (rahatsız etmesin), ara verince toparlanır", () => {
  const { engine, backend, clock } = rig();
  const vols = [];
  for (let i = 0; i < 8; i++) {
    engine.play("coin_small");
    vols.push(backend.voices.filter((v) => v.id === "coin_small").at(-1).volume);
    clock.advance(SHOTS.coin_small.durationMs + 10);
  }
  const all = backend.voices.filter((v) => v.id === "coin_small").map((v) => v.volume);
  assert.ok(Math.min(...all) < vols[0], "tekrar edince kısılır");
  assert.ok(Math.min(...all) >= vols[0] * 0.5 - 1e-9, "en fazla yarıya");
  clock.advance(FATIGUE_WINDOW_MS + 10);
  engine.play("coin_small");
  assert.equal(Math.max(...backend.voices.filter((v) => v.id === "coin_small").map((v) => v.volume)), vols[0]);
});

test("motor: aynı anda gelen olaylardan yalnız en önemlileri çalar (çakışma yok)", () => {
  const { engine, clock } = rig();
  assert.equal(engine.play("coin_small"), "played");
  assert.equal(engine.play("offer_decline"), "played");
  assert.equal(engine.play("coin_spend"), "limit", "üçüncü düşük öncelikli ses aynı anda başlamaz");
  assert.equal(engine.play("level_up"), "played", "yüksek öncelikli ses her zaman duyulur");
  clock.advance(MOMENT_MS + 1);
  assert.equal(engine.play("coin_spend"), "played");
});

test("motor: kanal sınırında düşük öncelikli ses susturulur", () => {
  const { engine, backend, clock } = rig();
  const low = ["ui_tap", "ui_toggle", "ui_back"];
  for (const id of low) engine.play(id);
  assert.equal(engine.stats().activeShots, CHANNEL_SHOT_LIMIT.ui);
  assert.equal(engine.play("ui_open"), "limit", "eşit öncelik: yeni ses beklemez, düşer");
  assert.equal(engine.play("ui_error"), "played", "daha önemli arayüz sesi en eskiyi susturur");
  assert.equal(backend.voices.find((v) => v.id === "ui_tap").playing, false);
  // Genel sınır
  clock.advance(2000);
  let played = 0;
  for (const id of SOUND_IDS) {
    if (engine.play(id) === "played") played++;
    clock.advance(MOMENT_MS + 1);
  }
  assert.ok(engine.stats().activeShots <= GLOBAL_SHOT_LIMIT);
  assert.ok(played > GLOBAL_SHOT_LIMIT, "sınır bekleyenleri sırayla bırakır");
});

test("motor: kanal kapalıysa oynatıcı hiç açılmaz", () => {
  const { engine, backend } = rig();
  engine.setMix({ ...FULL, sfx: 0, ui: 0 });
  assert.equal(engine.play("coin_big"), "muted");
  assert.equal(engine.play("ui_tap"), "muted");
  assert.equal(backend.voices.length, 0);
  assert.equal(engine.play("offer_new"), "played", "bildirim kanalı ayrı");
});

test("motor: eksik/bozuk ses dosyası oyunu durdurmaz; birkaç denemeden sonra o ses atlanır", () => {
  const { engine, backend, clock } = rig({ missing: ["coin_big"], throwOn: ["level_up"], playThrows: ["unlock"] });
  assert.doesNotThrow(() => {
    assert.equal(engine.play("coin_big"), "error");
    assert.equal(engine.play("level_up"), "error");
    assert.equal(engine.play("unlock"), "error");
  });
  for (let i = 0; i < 5; i++) {
    clock.advance(5000);
    engine.play("coin_big");
    engine.play("level_up");
  }
  assert.ok(engine.stats().failures <= 6, "sınırsız yeniden deneme yok");
  assert.equal(engine.play("coin_small"), "played", "diğer sesler çalışmaya devam eder");
  assert.ok(backend.voices.filter((v) => v.id === "unlock").every((v) => v.removed), "çalınamayan oynatıcı bırakıldı");
  engine.setMusic("main");
  engine.setLoop("loop_saw", true);
  assert.equal(engine.stats().music, "main");
});

test("motor: eksik müzik/döngü dosyası diğer döngüleri etkilemez", () => {
  const { engine, clock } = rig({ missing: ["main", "loop_saw"] });
  engine.setMusic("main");
  engine.setLoops({ loop_saw: 1, loop_conveyor: 1 }, MACHINE_LOOPS);
  clock.advance(2000);
  assert.deepEqual(engine.stats().playingLoops, ["loop_conveyor"]);
});

// ---------------------------------------------------------------- motor: döngüler ve müzik
test("müzik sürekliliği: aynı parça tekrar istenince baştan başlamaz; parça değişince çapraz geçiş", () => {
  const { engine, backend, clock } = rig();
  engine.setMusic("main");
  clock.advance(FADE.musicIn + 100);
  const main = backend.voices.find((v) => v.id === "main");
  assert.equal(main.loop, true);
  assert.equal(main.plays, 1);
  // Fabrika → Üretim → Depo: aynı parça, hiçbir şey değişmez.
  for (const path of ["/", "/uretim", "/depo", "/fabrikam"]) engine.setMusic(sceneFor(path, false).music);
  assert.equal(main.plays, 1, "yeniden çalınmadı");
  assert.equal(main.seeks, 0, "başa sarılmadı");
  // Finans: çapraz geçiş.
  engine.setMusic(sceneFor("/finans", false).music);
  clock.advance(FADE.crossfade / 2);
  const office = backend.voices.find((v) => v.id === "office");
  assert.ok(main.playing && office.playing, "geçiş sırasında ikisi birden");
  assert.ok(engine.loopVolume("music:office") > 0 && engine.loopVolume("music:main") > 0);
  clock.advance(FADE.crossfade);
  assert.equal(main.playing, false, "eski parça durdu");
  assert.equal(main.removed, false, "konumu korunuyor (bırakılmadı)");
  // Geri dönüş: aynı oynatıcı kaldığı yerden sürer.
  engine.setMusic("main");
  clock.advance(FADE.crossfade + 100);
  assert.equal(main.playing, true);
  assert.equal(main.seeks, 0, "kaldığı yerden");
  assert.equal(backend.voices.filter((v) => v.id === "main").length, 1, "yeni oynatıcı açılmadı");
});

test("döngüler yumuşak açılır/kapanır; kullanılmayan oynatıcı bir süre sonra bırakılır (bellek)", () => {
  const { engine, backend, clock } = rig();
  engine.setLoop("loop_saw", true, 1);
  const saw = backend.voices.find((v) => v.id === "loop_saw");
  assert.equal(saw.volume, 0, "sıfırdan başlar");
  clock.advance(FADE.loopIn / 2);
  assert.ok(saw.volume > 0 && saw.volume < LOOPS.loop_saw.volume);
  clock.advance(FADE.loopIn);
  assert.ok(Math.abs(saw.volume - LOOPS.loop_saw.volume) < 1e-9);
  engine.setLoop("loop_saw", false);
  clock.advance(FADE.loopOut / 2);
  assert.ok(saw.playing && saw.volume > 0, "kapanış yumuşak");
  clock.advance(FADE.loopOut);
  assert.equal(saw.playing, false);
  clock.advance(RELEASE_LOOP_MS + 6000);
  assert.equal(saw.removed, true, "oynatıcı bırakıldı");
  assert.equal(clock.active(), 0, "boşta zamanlayıcı kalmadı (pil)");
});

test("makine döngüleri: eşzamanlı sınır, öncelikli olanlar çalar", () => {
  const { engine, clock } = rig();
  const all = Object.fromEntries(MACHINE_LOOPS.filter((id) => id !== "loop_alarm").map((id) => [id, 1]));
  engine.setLoops(all, MACHINE_LOOPS);
  clock.advance(1000);
  const playing = engine.stats().playingLoops;
  assert.equal(playing.length, MACHINE_LOOP_LIMIT);
  assert.ok(playing.includes("loop_saw"), "en öncelikli (atölye kesimi) çalar");
  assert.ok(!playing.includes("loop_motor"), "en düşük öncelikli susar");
});

// ---------------------------------------------------------------- motor: iOS yaşam döngüsü
test("arka plan: bütün sesler anında durur; öne dönünce kaldığı yerden sürer", () => {
  const { engine, backend, clock } = rig();
  engine.setMusic("main");
  engine.setLoop("amb_factory", true);
  clock.advance(3000);
  engine.play("coin_small");
  engine.suspend("background");
  assert.ok(backend.voices.every((v) => !v.playing), "hiçbir ses çalmıyor");
  assert.equal(engine.play("ui_tap"), "suspended");
  clock.advance(60_000);
  assert.ok(backend.voices.every((v) => !v.removed), "arka planda oynatıcı bırakılıp yeniden yüklenmez");
  const before = backend.activations;
  engine.resume("background");
  assert.equal(backend.activations, before + 1, "ses oturumu yeniden kuruldu");
  clock.advance(FADE.resume + 100);
  const main = backend.voices.find((v) => v.id === "main");
  assert.ok(main.playing && main.seeks === 0, "müzik kaldığı yerden");
  assert.ok(backend.voices.find((v) => v.id === "amb_factory").playing);
});

test("reklam: gösterim boyunca oyun sesi susar, reklam bitince önceki durum ve ödül sesi geri gelir", () => {
  const { engine, backend, clock } = rig();
  engine.setMusic("office");
  clock.advance(3000);
  const music = backend.voices.find((v) => v.id === "office");
  const level = music.volume;
  engine.suspend("ad");
  assert.equal(music.playing, false);
  // Ödül reklam açıkken verilir: ses ertelenir.
  assert.equal(engine.play("coin_big", { defer: true }), "suspended");
  engine.resume("ad");
  assert.ok(backend.voices.some((v) => v.id === "coin_big" && v.playing), "ödül sesi reklamdan sonra");
  clock.advance(FADE.resume + 100);
  assert.equal(music.playing, true);
  assert.ok(Math.abs(music.volume - level) < 1e-9, "seviye eskisiyle aynı");
});

test("reklam + arka plan birlikte: ikisi de bitmeden ses gelmez; bayat ödül sesi çalınmaz", () => {
  const { engine, backend, clock } = rig();
  engine.setMusic("main");
  clock.advance(3000);
  engine.suspend("ad");
  engine.play("daily_reward", { defer: true });
  engine.suspend("background");
  engine.resume("ad");
  assert.equal(engine.isSuspended(), true);
  assert.ok(backend.voices.every((v) => !v.playing));
  clock.advance(DEFER_MS + 1);
  engine.resume("background");
  assert.ok(!backend.voices.some((v) => v.id === "daily_reward"), "gecikmiş ödül sesi atlandı");
  clock.advance(FADE.resume + 50);
  assert.ok(backend.voices.find((v) => v.id === "main").playing);
});

test("satın alma: müzik ve ortam kısılır, efektler kısılmaz; bitince geri gelir", () => {
  const { engine, backend, clock } = rig();
  engine.setMusic("main");
  clock.advance(FADE.musicIn + 50);
  const main = backend.voices.find((v) => v.id === "main");
  const full = main.volume;
  engine.duck("purchase", 0.25);
  clock.advance(1000);
  assert.ok(Math.abs(main.volume - full * 0.25) < 1e-9);
  engine.play("purchase_success");
  assert.equal(backend.voices.find((v) => v.id === "purchase_success").volume, SHOTS.purchase_success.volume);
  engine.unduck("purchase");
  clock.advance(FADE.resume + 50);
  assert.ok(Math.abs(main.volume - full) < 1e-9);
});

test("ayar değişikliği anında uygulanır; tümünü kapatınca döngüler durur", () => {
  const { engine, backend, clock } = rig();
  engine.setMusic("main");
  engine.setLoop("amb_factory", true);
  clock.advance(3000);
  engine.setMix(mixFor({ ...DEFAULT_PREFS, muted: true }));
  clock.advance(500);
  assert.ok(backend.voices.every((v) => !v.playing));
  engine.setMix(mixFor(DEFAULT_PREFS));
  clock.advance(1500);
  assert.ok(backend.voices.find((v) => v.id === "main").playing);
});

// ---------------------------------------------------------------- bellek ve performans
test("bellek: oynatıcı sayısı sınırlı; kapatınca hepsi bırakılır", () => {
  const { engine, backend, clock } = rig();
  for (let round = 0; round < 3; round++)
    for (const id of SOUND_IDS) {
      engine.play(id);
      clock.advance(400);
    }
  assert.ok(engine.stats().shotPlayers <= MAX_SHOT_PLAYERS + 1, "tek seferlik oynatıcılar sınırda: " + engine.stats().shotPlayers);
  engine.setMusic("main");
  engine.setLoops({ loop_saw: 1, loop_conveyor: 1 }, MACHINE_LOOPS);
  engine.dispose();
  assert.ok(backend.voices.every((v) => v.removed), "sızıntı yok");
  assert.equal(engine.stats().created, engine.stats().removed);
  assert.equal(clock.active(), 0);
});

test("performans: 20.000 tetikleme ve 2.000 durum eşitlemesi hızlı ve oynatıcı büyümesiz", () => {
  const { engine, backend, clock } = rig();
  const t0 = performance.now();
  for (let i = 0; i < 20_000; i++) {
    engine.play(SOUND_IDS[i % SOUND_IDS.length]);
    clock.advance(7);
  }
  for (let i = 0; i < 2000; i++) {
    engine.setLoops(i % 2 ? { loop_saw: 1 } : { loop_saw: 1, loop_conveyor: 0.7 }, MACHINE_LOOPS);
    engine.setMusic(i % 3 ? "main" : "main");
    clock.advance(16);
  }
  const ms = performance.now() - t0;
  assert.ok(ms < 3000, "süre " + ms.toFixed(0) + " ms");
  assert.ok(backend.voices.filter((v) => !v.removed).length <= MAX_SHOT_PLAYERS + 1 + 4);
});

// ---------------------------------------------------------------- yönetmen: olay eşlemesi
test("her ses olayının bir sesi var; her ses en az bir olayda veya arayüzde kullanılıyor", () => {
  for (const e of AUDIO_EVENTS) assert.ok(SHOTS[EVENT_SOUND[e]], e);
  const used = new Set(Object.values(EVENT_SOUND));
  for (const id of SOUND_IDS) assert.ok(used.has(id), id + " kullanılmıyor");
});

test("ihale artık gerçek: planlı (üreticisiz) ses olayı kalmadı", () => {
  assert.deepEqual([...PLANNED_EVENTS], []);
});

test("planlı ses olayları listelenenler yalnız director.ts'de geçer", () => {
  const walk = (dir) =>
    readdirSync(new URL(dir, root), { withFileTypes: true }).flatMap((f) =>
      f.isDirectory() ? walk(dir + f.name + "/") : /\.(ts|tsx)$/.test(f.name) ? [dir + f.name] : [],
    );
  const offenders = [...walk("src/"), ...walk("app/")]
    .filter((f) => f !== "src/audio/director.ts")
    .filter((f) => PLANNED_EVENTS.some((e) => readFileSync(new URL(f, root), "utf8").includes(e)));
  assert.deepEqual(offenders, []);
});

test("oyun olayları → sesler: her olay türü kontrol edildi, ilerleme sessiz", () => {
  const mk = (type, data = {}) => ({ id: "1:" + type, type, rev: 1, at: 0, data });
  const expected = {
    PRODUCTION_STARTED: ["MACHINE_STARTED"],
    PRODUCTION_PROGRESS: [],
    PRODUCTION_COMPLETED: ["PRODUCTION_COMPLETED"],
    MATERIAL_PURCHASED: ["MONEY_SPENT"],
    PRODUCT_DELIVERED: ["MONEY_EARNED"],
    MACHINE_UPGRADED: ["MACHINE_PURCHASED"],
    MACHINE_BREAKDOWN: ["MACHINE_BREAKDOWN"],
    MACHINE_REPAIRED: ["MACHINE_REPAIRED"],
    FACTORY_UNLOCKED: ["FACTORY_EXPANDED"],
    LEVEL_UP: ["LEVEL_UP"],
    RESEARCH_STARTED: ["RESEARCH_STARTED"],
    RESEARCH_COMPLETED: ["RESEARCH_COMPLETED"],
    TIER_UP: ["LEVEL_UP"],
    BUILD_COMPLETED: ["FACTORY_EXPANDED"],
    COMPANY_ACQUIRED: ["MISSION_COMPLETED"],
    CONTRACT_COMPLETED: ["DELIVERY_SUCCESS"],
    CONTRACT_SHORT: ["DELIVERY_LATE"],
    TENDER_WON: ["TENDER_WON"],
    TENDER_LOST: ["TENDER_LOST"],
    MEGA_PHASE_COMPLETED: ["FACTORY_EXPANDED"],
    MEGA_COMPLETED: ["LEVEL_UP"],
    ECONOMY_EVENT_STARTED: ["NOTIFICATION"],
    CRISIS_WARNING: ["CRITICAL_ALERT"],
    AUCTION_WON: ["TENDER_WON"],
    AUCTION_LOST: ["TENDER_LOST"],
    FAIR_RESULT: ["NOTIFICATION"],
    AUDIT_FIXED: ["MACHINE_REPAIRED"],
    AUDIT_CLOSED: ["NOTIFICATION"],
  };
  assert.deepEqual(Object.keys(expected).sort(), [...EVENT_TYPES].sort());
  for (const type of EVENT_TYPES) assert.deepEqual(eventSounds(mk(type)), expected[type], type);
  assert.deepEqual(eventSounds(mk("PRODUCT_DELIVERED", { channel: "order" })), ["DELIVERY_SUCCESS"]);
  assert.deepEqual(eventSounds(mk("PRODUCT_DELIVERED", { channel: "market", cash: BIG_MONEY })), ["MONEY_EARNED_BIG"]);
  assert.deepEqual(eventSounds(mk("FACTORY_UNLOCKED", { name: "Masa" })), ["FEATURE_UNLOCKED"]);
});

test("komut ve ödül sesleri: başarısız işlem, teklif, teslimat, görev, günlük ödül, satın alma", () => {
  assert.equal(commandSound("accept", true), "OFFER_ACCEPTED");
  assert.equal(commandSound("decline", true), "OFFER_DECLINED");
  assert.equal(commandSound("deliver", true), "ORDER_SHIPPED");
  assert.equal(commandSound("reward", true), "MISSION_COMPLETED");
  assert.equal(commandSound("plantStart", true), "MACHINE_STARTED");
  assert.equal(commandSound("tenderBid", true), "TENDER_SUBMITTED");
  assert.equal(commandSound("offerAccept", true), "OFFER_ACCEPTED");
  assert.equal(commandSound("offerCounter", true), "OFFER_COUNTERED");
  assert.equal(commandSound("offerDecline", true), "OFFER_DECLINED");
  assert.equal(commandSound("tenderBid", false), "ACTION_FAILED");
  assert.equal(commandSound("actBid", true), "TENDER_SUBMITTED");
  assert.equal(commandSound("actWait", true), "TENDER_SUBMITTED");
  assert.equal(commandSound("actMarketBuy", true), "MACHINE_PURCHASED");
  assert.deepEqual(eventSounds({ id: "1:F", type: "FAIR_RESULT", rev: 1, at: 0, data: { rank: 1 } }), ["RESEARCH_COMPLETED"]);
  assert.equal(commandSound("buy", true), null, "malzeme alımı olay hattından gelir (çift ses yok)");
  for (const cmd of ["buy", "start", "accept", "sell", "upgrade"]) assert.equal(commandSound(cmd, false), "ACTION_FAILED");
  assert.equal(grantSound("daily"), "DAILY_REWARD");
  assert.equal(grantSound("iap"), "PURCHASE_SUCCESS");
  assert.equal(grantSound("ad"), "MONEY_EARNED_BIG");
});

test("aynı anda gelen olaylar: en önemli ikisi, aynı ses bir kez", () => {
  assert.deepEqual(pickEvents(["MONEY_EARNED", "LEVEL_UP", "MONEY_EARNED", "MONEY_SPENT"]), ["LEVEL_UP", "MONEY_EARNED"]);
  assert.deepEqual(pickEvents(["OFFER_ACCEPTED", "OFFER_COUNTERED"]), ["OFFER_ACCEPTED"], "aynı ses dosyası iki kez çalmaz");
  assert.deepEqual(pickEvents([]), []);
});

// ---------------------------------------------------------------- yönetmen: ekran ve makine
test("ekran sahnesi: fabrika ekranları aynı müzik (kesintisiz), ofis ekranlarında makine sesi yok", () => {
  const floor = ["/", "/uretim", "/fabrikam", "/depo", "/urun?id=chair"];
  assert.ok(floor.every((p) => sceneFor(p, false).music === "main"));
  for (const p of ["/finans", "/banka", "/piyasa", "/siparisler", "/ayarlar", "/magaza", "/gorevler", "/sirket"]) {
    const s = sceneFor(p, false);
    assert.equal(s.music, "office", p);
    assert.equal(s.machines, 0, p);
    assert.equal(s.ambience, 0, p);
  }
  assert.equal(sceneFor("/sanayi", false).music, "heavy");
  assert.equal(sceneFor("/finans", true).music, "main", "açılış menüsü ana tema");
  assert.equal(sceneFor("/", false).machines, 1);
});

test("makine sesleri yalnız çalışan makinelerde; durunca kapanır; arıza ikazı", () => {
  const prefs = { ambience: true, sound: true };
  const factory = sceneFor("/", false);
  let g = initial(0);
  assert.deepEqual(machineLoops(snapshot(g), factory, prefs, true), {}, "boştaki fabrika sessiz");
  for (const cmd of ["buy", "assign", "start"]) g = advance(g, cmd, 0);
  const running = machineLoops(snapshot(g), factory, prefs, true);
  assert.equal(running.loop_saw, 1, "atölyede kesim makinesi");
  assert.ok(running.loop_conveyor > 0);
  assert.deepEqual(machineLoops(snapshot(g), sceneFor("/finans", false), prefs, true), {}, "ofiste makine sesi yok");
  assert.deepEqual(machineLoops(snapshot(g), factory, prefs, false), {}, "arka planda yok");
  assert.deepEqual(machineLoops(snapshot(g), factory, { ambience: false, sound: true }, true), {}, "ortam kapalı");
  const done = advance(g, "finish", g.ready);
  assert.deepEqual(machineLoops(snapshot(done), factory, prefs, true), {}, "üretim bitince sustu");

  // Sanayi hattı: tekstil çalışırken motor sesi; arızalı hat ses vermez, ikaz çalar.
  const s = snapshot(g);
  const plant = { id: "textile", wear: 0, technology: 1, running: true, broken: false, queue: 1, qty: 0, startedAt: 0, readyAt: 1, worn: false, batch: 8 };
  assert.ok(machineLoops({ ...s, plants: [plant] }, sceneFor("/sanayi", false), prefs, true).loop_motor > 0);
  const broken = machineLoops({ ...s, status: "idle", plants: [{ ...plant, broken: true }], faults: 1 }, sceneFor("/sanayi", false), prefs, true);
  assert.equal(broken.loop_motor, undefined);
  assert.ok(broken.loop_alarm > 0);
});

test("fabrika durumu → motor: makine durunca döngü yumuşakça kapanır", () => {
  const { engine, backend, clock } = rig();
  const prefs = { ambience: true, sound: true };
  const scene = sceneFor("/", false);
  let g = initial(0);
  for (const cmd of ["buy", "assign", "start"]) g = advance(g, cmd, 0);
  engine.setLoops(machineLoops(snapshot(g), scene, prefs, true), MACHINE_LOOPS);
  clock.advance(1000);
  assert.deepEqual(engine.stats().playingLoops.sort(), ["loop_conveyor", "loop_saw"]);
  g = advance(g, "finish", g.ready);
  engine.setLoops(machineLoops(snapshot(g), scene, prefs, true), MACHINE_LOOPS);
  clock.advance(FADE.loopOut / 3);
  assert.ok(backend.voices.find((v) => v.id === "loop_saw").playing, "hemen kesilmez");
  clock.advance(FADE.loopOut);
  assert.deepEqual(engine.stats().playingLoops, []);
});

test("kayıt farkı: yeni teklif ve süresi geçen sipariş (geciken teslimat) sesi; aynı revizyon sessiz", () => {
  const g = initial(0);
  const next = { ...g, rev: g.rev + 1, offers: [...g.offers, { ...(g.offers[0] ?? {}), id: "yeni-teklif" }] };
  assert.deepEqual(stateSounds(g, next), ["OFFER_NEW"]);
  const late = { ...g, rev: g.rev + 1, penalties: g.penalties + 500 };
  assert.deepEqual(stateSounds(g, late), ["DELIVERY_LATE"]);
  assert.deepEqual(stateSounds(next, next), []);
  assert.deepEqual(stateSounds(null, g), [], "ilk açılışta ses yok");
});

test("sanayi tek seferlik sesleri: hat girdisi forklift, bitiş tamamlanma", () => {
  let g = initial(0);
  for (const cmd of ["buy", "assign", "start"]) g = advance(g, cmd, 0);
  g = advance(g, "finish", g.ready);
  const before = snapshot(g);
  const after = { ...before, rev: before.rev + 1, plants: [{ id: "textile", wear: 0, technology: 1, running: true, broken: false, queue: 1, qty: 0, startedAt: 0, readyAt: 1, worn: false, batch: 8 }] };
  const prev = { ...before, plants: [{ ...after.plants[0], running: false, queue: 0 }] };
  assert.ok(machineShots(prev, after).includes("WAREHOUSE_LOAD"));
  assert.deepEqual(machineShots(after, after), []);
});

test("uçtan uca: üretim döngüsünün olayları tekrar senkronda ikinci kez ses üretmez", () => {
  const { engine, clock } = rig();
  const bus = new GameEventBus();
  const played = [];
  bus.on("*", (e) => {
    for (const a of pickEvents(eventSounds(e))) {
      const r = engine.play(EVENT_SOUND[a]);
      if (r === "played") played.push(EVENT_SOUND[a]);
    }
  });
  let g = initial(0);
  bus.sync(g, 0);
  for (const cmd of ["buy", "assign", "start"]) {
    g = advance(g, cmd, 0);
    bus.sync(g, 0);
    clock.advance(2500);
  }
  g = advance(g, "finish", g.ready);
  bus.sync(g, g.ready);
  bus.sync(g, g.ready);
  bus.sync(g, g.ready + 1000);
  assert.deepEqual(played, ["coin_spend", "machine_start", "production_done"]);
});

// Ses kataloğu: her ses varlığının kanalı, seviyesi, önceliği ve tekrar koruması.
// Saf veri; React Native veya expo-audio bilmez (Node testleri doğrudan okur).
// Dosya yolları assets/audio/manifest.json ile aynıdır; süreler oradan alınmıştır
// (tests/audio.test.mjs uyuşmazlığı yakalar).

export const CHANNELS = ["music", "ambience", "machine", "sfx", "ui", "notify"] as const;
export type Channel = (typeof CHANNELS)[number];

export const MUSIC_IDS = ["main", "office", "heavy"] as const;
export type MusicId = (typeof MUSIC_IDS)[number];

export const LOOP_IDS = [
  "amb_factory",
  "loop_motor",
  "loop_conveyor",
  "loop_saw",
  "loop_metal",
  "loop_hydraulic",
  "loop_robot",
  "loop_alarm",
] as const;
export type LoopId = (typeof LOOP_IDS)[number];

export const SOUND_IDS = [
  "ui_tap",
  "ui_toggle",
  "ui_back",
  "ui_open",
  "ui_error",
  "coin_small",
  "coin_big",
  "coin_spend",
  "offer_new",
  "offer_accept",
  "offer_decline",
  "order_ship",
  "delivery_success",
  "delivery_late",
  "research_start",
  "research_complete",
  "machine_buy",
  "factory_expand",
  "level_up",
  "unlock",
  "mission_complete",
  "daily_reward",
  "purchase_success",
  "action_fail",
  "critical_alert",
  "notify",
  "machine_start",
  "machine_stop",
  "production_done",
  "machine_break",
  "machine_repair",
  "warehouse_load",
  "press_hit",
] as const;
export type SoundId = (typeof SOUND_IDS)[number];

export type AssetId = MusicId | LoopId | SoundId;

export type ShotDef = {
  channel: Channel;
  /** Temel seviye (0–1); kanal ve oyuncu ayarıyla çarpılır. */
  volume: number;
  /** Yüksek öncelik, eşzamanlılık sınırında düşük öncelikli sesi susturabilir. */
  priority: number;
  /** Aynı sesin bu süre içinde yeniden tetiklenmesi yok sayılır (ms). */
  cooldownMs: number;
  /** Aynı sesin aynı anda çalabilecek kopya sayısı. */
  maxVoices: number;
  /** Dosya süresi (ms); ses bu süre boyunca "meşgul" sayılır. */
  durationMs: number;
};

export type LoopDef = { channel: Channel; volume: number; priority: number; durationMs: number };

const shot = (channel: Channel, volume: number, priority: number, cooldownMs: number, maxVoices: number, durationMs: number): ShotDef => ({
  channel,
  volume,
  priority,
  cooldownMs,
  maxVoices,
  durationMs,
});

export const SHOTS: Record<SoundId, ShotDef> = {
  ui_tap: shot("ui", 0.55, 1, 45, 3, 479),
  ui_toggle: shot("ui", 0.55, 1, 60, 2, 485),
  ui_back: shot("ui", 0.5, 1, 60, 2, 466),
  ui_open: shot("ui", 0.45, 1, 120, 1, 680),
  ui_error: shot("ui", 0.6, 2, 250, 1, 760),
  coin_small: shot("sfx", 0.75, 4, 140, 2, 602),
  coin_big: shot("sfx", 0.85, 6, 900, 1, 1344),
  coin_spend: shot("sfx", 0.7, 3, 160, 2, 701),
  offer_new: shot("notify", 0.75, 5, 1500, 1, 1058),
  offer_accept: shot("sfx", 0.8, 5, 300, 1, 947),
  offer_decline: shot("sfx", 0.7, 3, 300, 1, 870),
  order_ship: shot("sfx", 0.8, 5, 600, 1, 2128),
  delivery_success: shot("sfx", 0.85, 6, 600, 1, 1394),
  delivery_late: shot("notify", 0.8, 6, 2000, 1, 1105),
  research_start: shot("sfx", 0.75, 5, 800, 1, 1472),
  research_complete: shot("sfx", 0.85, 7, 800, 1, 1556),
  machine_buy: shot("sfx", 0.85, 7, 800, 1, 2146),
  factory_expand: shot("sfx", 0.9, 8, 1500, 1, 3521),
  level_up: shot("sfx", 0.9, 9, 1500, 1, 3300),
  unlock: shot("sfx", 0.85, 8, 1200, 1, 2400),
  mission_complete: shot("sfx", 0.85, 7, 600, 1, 1389),
  daily_reward: shot("sfx", 0.9, 8, 1500, 1, 1825),
  purchase_success: shot("sfx", 0.9, 9, 1500, 1, 3096),
  action_fail: shot("sfx", 0.65, 4, 400, 1, 793),
  critical_alert: shot("notify", 0.75, 9, 20000, 1, 1945),
  notify: shot("notify", 0.7, 3, 800, 1, 801),
  machine_start: shot("machine", 0.8, 4, 500, 1, 2100),
  machine_stop: shot("machine", 0.75, 3, 500, 1, 1588),
  production_done: shot("sfx", 0.8, 6, 400, 1, 1272),
  machine_break: shot("machine", 0.9, 8, 1500, 1, 1383),
  machine_repair: shot("machine", 0.85, 6, 800, 1, 1969),
  warehouse_load: shot("machine", 0.7, 3, 700, 1, 1750),
  press_hit: shot("machine", 0.75, 3, 500, 1, 994),
};

export const LOOPS: Record<LoopId, LoopDef> = {
  amb_factory: { channel: "ambience", volume: 0.7, priority: 9, durationMs: 15999 },
  loop_motor: { channel: "machine", volume: 0.45, priority: 3, durationMs: 3994 },
  loop_conveyor: { channel: "machine", volume: 0.5, priority: 5, durationMs: 3994 },
  loop_saw: { channel: "machine", volume: 0.55, priority: 7, durationMs: 5991 },
  loop_metal: { channel: "machine", volume: 0.5, priority: 6, durationMs: 5991 },
  loop_hydraulic: { channel: "machine", volume: 0.55, priority: 6, durationMs: 5991 },
  loop_robot: { channel: "machine", volume: 0.5, priority: 4, durationMs: 5991 },
  loop_alarm: { channel: "notify", volume: 0.4, priority: 10, durationMs: 2392 },
};

export const MUSIC: Record<MusicId, { volume: number; durationMs: number }> = {
  main: { volume: 0.85, durationMs: 81711 },
  office: { volume: 0.85, durationMs: 72005 },
  heavy: { volume: 0.85, durationMs: 76812 },
};

/** Aynı anda çalabilecek tek seferlik ses sayısı (kanal başına). */
export const CHANNEL_SHOT_LIMIT: Record<Channel, number> = {
  music: 0,
  ambience: 0,
  machine: 3,
  sfx: 4,
  ui: 3,
  notify: 2,
};
/** Aynı anda çalan bütün tek seferlik sesler. */
export const GLOBAL_SHOT_LIMIT = 8;
/** Aynı anda çalan makine döngüsü sayısı (fazlası öncelik sırasıyla susar). */
export const MACHINE_LOOP_LIMIT = 4;
/** Bellekte tutulan tek seferlik ses oynatıcısı üst sınırı (en eski boştaki serbest kalır). */
export const MAX_SHOT_PLAYERS = 18;
/** Açılışta hazırlanan, sık kullanılan sesler (ilk dokunuşta gecikme olmasın). */
export const PRELOAD: SoundId[] = ["ui_tap", "ui_toggle", "coin_small", "action_fail", "notify"];

export function assetPath(id: AssetId): string {
  if ((MUSIC_IDS as readonly string[]).includes(id)) return `assets/audio/music/${id}.m4a`;
  if ((LOOP_IDS as readonly string[]).includes(id)) return `assets/audio/loops/${id}.m4a`;
  return `assets/audio/sfx/${id}.m4a`;
}

// Oyuncu tercihleri ve şirket profili: ekonomi kaydından ayrı tutulur (kv-store).
// Ad/amblem yalnızca görünümdür; değiştirmek oyun kaydını etkilemez veya sıfırlamaz.
export const EMBLEMS = ["factory", "gear", "crate", "machine", "energy", "crown"] as const;
export type Emblem = (typeof EMBLEMS)[number];
export const EMBLEM_COLORS = ["#F2A23A", "#5AA9FF", "#4FD08A", "#F4CE5B", "#E8742A", "#B7C3D3"] as const;

export type Prefs = {
  /** Şirket kuruldu mu (açılış ekranında "Şirketini kur" yerine "Devam et"). */
  founded: boolean;
  companyName: string;
  emblem: Emblem;
  emblemColor: number;
  sound: boolean;
  haptics: boolean;
  /** Oyuncunun animasyon tercihi; sistem "hareketi azalt" ayrıca uygulanır. */
  motion: boolean;
  notices: boolean;
  /** Atölye ortam sesi (sürekli döngü); varsayılan kapalı. */
  ambience: boolean;
};

export const DEFAULT_PREFS: Prefs = {
  founded: false,
  companyName: "",
  emblem: "factory",
  emblemColor: 0,
  sound: true,
  haptics: true,
  motion: true,
  notices: true,
  ambience: false,
};

export const NAME_MAX = 24;

/** Ad temizliği: kontrol karakterleri atılır, boşluk sadeleşir, uzunluk sınırlanır. */
export function cleanName(raw: string) {
  return raw
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, NAME_MAX);
}

/** Bozuk veya eski kayıttan güvenli tercih nesnesi. */
export function parsePrefs(raw: string | null): Prefs {
  let v: Record<string, unknown> = {};
  try {
    const parsed = raw ? JSON.parse(raw) : {};
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) v = parsed;
  } catch {
    v = {};
  }
  const bool = (k: keyof Prefs) => (typeof v[k] === "boolean" ? (v[k] as boolean) : (DEFAULT_PREFS[k] as boolean));
  const emblem = (EMBLEMS as readonly string[]).includes(v.emblem as string) ? (v.emblem as Emblem) : DEFAULT_PREFS.emblem;
  const colorIdx = Number.isInteger(v.emblemColor) && (v.emblemColor as number) >= 0 && (v.emblemColor as number) < EMBLEM_COLORS.length
    ? (v.emblemColor as number)
    : 0;
  return {
    founded: bool("founded"),
    companyName: typeof v.companyName === "string" ? cleanName(v.companyName) : "",
    emblem,
    emblemColor: colorIdx,
    sound: bool("sound"),
    haptics: bool("haptics"),
    motion: bool("motion"),
    notices: bool("notices"),
    ambience: bool("ambience"),
  };
}

/** Şirket kurma: yalnızca profil yazılır. Mevcut ekonomi kaydına dokunulmaz. */
export function found(p: Prefs, name: string, emblem: Emblem, emblemColor: number, fallback: string): Prefs {
  return { ...p, founded: true, companyName: cleanName(name) || fallback, emblem, emblemColor };
}

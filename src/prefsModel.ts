// Oyuncu tercihleri ve şirket profili: ekonomi kaydından ayrı tutulur (kv-store).
// Ad/amblem yalnızca görünümdür; değiştirmek oyun kaydını etkilemez veya sıfırlamaz.
import { cleanVolume } from "./audio/mixer.ts";
import { isLanguagePref, type LanguagePref } from "./i18n/core.ts";
export const EMBLEMS = ["factory", "gear", "crate", "machine", "energy", "crown"] as const;
export type Emblem = (typeof EMBLEMS)[number];
export const EMBLEM_COLORS = ["#F2A23A", "#5AA9FF", "#4FD08A", "#F4CE5B", "#E8742A", "#B7C3D3"] as const;

/** Ses ayarları şeması. */
export const AUDIO_V = 1;

export type Prefs = {
  /** Şirket kuruldu mu (açılış ekranında "Şirketini kur" yerine "Devam et"). */
  founded: boolean;
  companyName: string;
  /** Oyuncu şirket adını kendisi seçti mi (Hemen oyna ile gelenlere ilk satıştan sonra sorulur). */
  named: boolean;
  emblem: Emblem;
  emblemColor: number;
  sound: boolean;
  haptics: boolean;
  /** Oyuncunun animasyon tercihi; sistem "hareketi azalt" ayrıca uygulanır. */
  motion: boolean;
  notices: boolean;
  /** Fabrika ortamı ve makine sesleri (yalnız üretim ekranlarında). */
  ambience: boolean;
  /** Oyun müziği. */
  music: boolean;
  /** Bildirim sesleri (yeni teklif, geciken teslimat, kritik uyarı). */
  notifySounds: boolean;
  /** Tüm sesleri kapat; seviye ayarları korunur. */
  muted: boolean;
  /** Ses seviyeleri (0–1, 0,1 adımlı). */
  volMaster: number;
  volMusic: number;
  volSfx: number;
  volAmbience: number;
  /** Ses ayarları şema sürümü (0: Aşama 01 öncesi kayıt). */
  audioV: number;
  /** Üretim bitince yerel bildirim; açık onayla açılır, varsayılan kapalı. */
  notifyProduction: boolean;
  /** Fabrika ekranındaki günlük ödül kartının kapatıldığı yerel gün (0 = hiç). */
  dailyHintDay: number;
  /** Kalıcı olarak kapatılan premium teklifler. */
  offerDismissed: string[];
  /** Son teklifin gösterildiği yerel gün ve teklif (gün başına en fazla bir). */
  offerDay: number;
  offerShown: string;
  /** Oyun dili: "auto" cihaz diline bakar (Türkçe ise tr, değilse en). Oyun kaydını etkilemez. */
  language: LanguagePref;
  /** İlk 5 dakika rehberinde sıradaki adım (0..TUTORIAL_STEPS-1); TUTORIAL_DONE = bitti/atlandı. */
  tutorial: number;
  tutorialV: number;
  /** Threads paylaşım kartı "Sonra" ile ertelendiyse bu zamana (ms) kadar gösterilmez (0 = hiç). */
  shareSnoozeUntil: number;
  /** Açıldığında ana ekranda bir kez önerilmiş ürünler (yalnız arayüz; ekonomi kaydına yazılmaz). */
  introduced: string[];
};

export const TUTORIAL_STEPS = 12;
/** Rehber sürümü: değişince (yeni adımlar) her oyuncuya bir kez yeniden gösterilir. */
export const TUTORIAL_V = 2;
export const TUTORIAL_DONE = 99;

export const DEFAULT_PREFS: Prefs = {
  founded: false,
  companyName: "",
  named: false,
  emblem: "factory",
  emblemColor: 0,
  sound: true,
  haptics: true,
  motion: true,
  notices: true,
  ambience: true,
  music: true,
  notifySounds: true,
  muted: false,
  volMaster: 0.8,
  volMusic: 0.6,
  volSfx: 0.8,
  volAmbience: 0.7,
  audioV: AUDIO_V,
  notifyProduction: false,
  dailyHintDay: 0,
  offerDismissed: [],
  offerDay: 0,
  offerShown: "",
  language: "auto",
  tutorial: 0,
  tutorialV: TUTORIAL_V,
  shareSnoozeUntil: 0,
  introduced: [],
};

export const NAME_MAX = 24;

/** Ses ayarlarının varsayılanları ("Varsayılan ayarlara dön" yalnız bunları geri yükler). */
export const AUDIO_KEYS = ["sound", "haptics", "ambience", "music", "notifySounds", "muted", "volMaster", "volMusic", "volSfx", "volAmbience"] as const;
export function audioDefaults(): Pick<Prefs, (typeof AUDIO_KEYS)[number]> {
  return Object.fromEntries(AUDIO_KEYS.map((k) => [k, DEFAULT_PREFS[k]])) as Pick<Prefs, (typeof AUDIO_KEYS)[number]>;
}
/** Teklif kimlikleri (küçük harf ve alt çizgi). */
const ID = /^[a-z_]{1,40}$/;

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
  const day = (x: unknown) => (Number.isSafeInteger(x) && (x as number) >= 0 ? (x as number) : 0);
  const ids = (x: unknown) =>
    Array.isArray(x) ? [...new Set(x.filter((e): e is string => typeof e === "string" && ID.test(e)))].slice(0, 20) : [];
  const bool = (k: keyof Prefs) => (typeof v[k] === "boolean" ? (v[k] as boolean) : (DEFAULT_PREFS[k] as boolean));
  const emblem = (EMBLEMS as readonly string[]).includes(v.emblem as string) ? (v.emblem as Emblem) : DEFAULT_PREFS.emblem;
  // Aşama 01 öncesi kayıt: eski "atölye ortam sesi" varsayılan olarak kapalıydı ve ayrı bir
  // tercih olarak kaydediliyordu. Fabrika ortamı artık oyun deneyiminin parçası olduğundan eski
  // kayıtta bir kez açılır; ancak oyuncu efekt seslerini kapatmışsa (sessiz oynuyorsa) kapalı kalır.
  const legacy = !(Number.isSafeInteger(v.audioV) && (v.audioV as number) >= 1);
  const ambience = legacy && raw ? v.sound !== false : bool("ambience");
  const colorIdx = Number.isInteger(v.emblemColor) && (v.emblemColor as number) >= 0 && (v.emblemColor as number) < EMBLEM_COLORS.length
    ? (v.emblemColor as number)
    : 0;
  return {
    founded: bool("founded"),
    companyName: typeof v.companyName === "string" ? cleanName(v.companyName) : "",
    // Bu alan yokken kurulan şirketler adı formdan seçmişti.
    named: typeof v.named === "boolean" ? v.named : v.founded === true,
    emblem,
    emblemColor: colorIdx,
    sound: bool("sound"),
    haptics: bool("haptics"),
    motion: bool("motion"),
    notices: bool("notices"),
    ambience,
    music: bool("music"),
    notifySounds: bool("notifySounds"),
    muted: bool("muted"),
    volMaster: cleanVolume(v.volMaster, DEFAULT_PREFS.volMaster),
    volMusic: cleanVolume(v.volMusic, DEFAULT_PREFS.volMusic),
    volSfx: cleanVolume(v.volSfx, DEFAULT_PREFS.volSfx),
    volAmbience: cleanVolume(v.volAmbience, DEFAULT_PREFS.volAmbience),
    audioV: AUDIO_V,
    notifyProduction: bool("notifyProduction"),
    dailyHintDay: day(v.dailyHintDay),
    offerDismissed: ids(v.offerDismissed),
    offerDay: day(v.offerDay),
    offerShown: typeof v.offerShown === "string" && ID.test(v.offerShown) ? v.offerShown : "",
    language: isLanguagePref(v.language) ? v.language : DEFAULT_PREFS.language,
    // Rehber sürümü değiştiyse (yeni adımlar) mevcut oyuncu dahil herkese bir kez baştan gösterilir; yapılmış adımlar kendiliğinden geçer.
    tutorial: v.tutorialV === TUTORIAL_V && Number.isSafeInteger(v.tutorial) && (v.tutorial as number) >= 0
      ? Math.min(v.tutorial as number, TUTORIAL_DONE)
      : 0,
    tutorialV: TUTORIAL_V,
    shareSnoozeUntil: day(v.shareSnoozeUntil),
    introduced: ids(v.introduced),
  };
}

/** Şirket kurma: yalnızca profil yazılır. Mevcut ekonomi kaydına dokunulmaz. */
export function found(p: Prefs, name: string, emblem: Emblem, emblemColor: number, fallback: string): Prefs {
  return { ...p, founded: true, named: true, companyName: cleanName(name) || fallback, emblem, emblemColor };
}

// Ücretsiz ödül kuralları (giriş serisi, günlük paket, görevler, ödüllü reklam sınırları).
// Saf veri ve fonksiyonlar: motor (workshop.ts) ve testler kullanır. Tutarlar kuruştur.
import { monetization as s } from "../i18n/monetization.ts";

const TL = 100;
const MIN = 60_000;
export const DAY_MS = 86_400_000;

/** 7 günlük giriş serisi; 7. günden sonra başa döner. */
export const LOGIN_REWARDS = [1000, 1500, 2000, 2500, 3000, 4000, 8000].map((v) => v * TL);
export const FREE_PACK = 3000 * TL;
/** Threads paylaşım kartının tek seferlik hediyesi. Apple kuralı: ödül "Paylaş"a basınca verilir;
 * paylaşımın yapılıp yapılmadığı doğrulanmaz, kullanıcı adı istenmez. */
export const SHARE_REWARD = 200_000 * TL;
export const SHARE_GRANT_ID = "share:threads";

export type TaskId = "sell" | "deliver" | "batch";
export type Counters = { sold: number; delivered: number; cycles: number };
export const dailyTasks: Record<TaskId, { name: string; detail: string; goal: number; reward: number; key: keyof Counters }> = {
  sell: { get name() { return s.tasks.sell.name; }, get detail() { return s.tasks.sell.detail; }, goal: 20, reward: 2000 * TL, key: "sold" },
  deliver: { get name() { return s.tasks.deliver.name; }, get detail() { return s.tasks.deliver.detail; }, goal: 1, reward: 3000 * TL, key: "delivered" },
  batch: { get name() { return s.tasks.batch.name; }, get detail() { return s.tasks.batch.detail; }, goal: 2, reward: 2000 * TL, key: "cycles" },
};
export const taskIds = Object.keys(dailyTasks) as TaskId[];

export type AdKind = "coin" | "double" | "taskBonus" | "boost" | "speedup" | "efficiency";
/** Sınırsız reklam hakkı: sayaç tutulur ama pratikte dolmaz (kullanıcı kararı 2026-12-11). */
export const AD_UNLIMITED = 1_000_000;
export const adUnlimited = (cap: number) => cap >= AD_UNLIMITED;
/** Günlük sınırlar ve değerler. `cap`: bir yerel günde en fazla kaç ödül. Tekrarlanabilir ödüller sınırsız;
 * giriş ikiye katlama ve görev bonusu doğası gereği günde bir. */
export const adRules: Record<AdKind, { cap: number; amount?: number; minutes?: number; bps?: number; label: string; detail: string }> = {
  coin: { cap: AD_UNLIMITED, amount: 3000 * TL, get label() { return s.adRules.coin.label; }, get detail() { return s.adRules.coin.detail; } },
  double: { cap: 1, get label() { return s.adRules.double.label; }, get detail() { return s.adRules.double.detail; } },
  taskBonus: { cap: 1, get label() { return s.adRules.taskBonus.label; }, get detail() { return s.adRules.taskBonus.detail; } },
  boost: { cap: AD_UNLIMITED, minutes: 30, bps: 3000, get label() { return s.adRules.boost.label; }, get detail() { return s.adRules.boost.detail; } },
  speedup: { cap: AD_UNLIMITED, get label() { return s.adRules.speedup.label; }, get detail() { return s.adRules.speedup.detail; } },
  efficiency: { cap: AD_UNLIMITED, minutes: 30, get label() { return s.adRules.efficiency.label; }, get detail() { return s.adRules.efficiency.detail; } },
};
export const adKinds = Object.keys(adRules) as AdKind[];
/** Bütün ödüllü reklam türleri için günlük toplam üst sınır: yok (sınırsız). */
export const AD_DAILY_TOTAL = AD_UNLIMITED;
/** Ödüllü reklamın para ödülleri (sermaye, giriş ikiye katlama, görev bonusu) bu katsayıyla verilir. */
export const AD_CASH_MULT = 20;
/** İki ödül arası en az süre (ms): art arda tetiklemeyi engeller. */
export const AD_MIN_GAP = 20_000;
/** Üretim bonusu en fazla bu kadar süre biriktirilir. */
export const BOOST_MAX_MS = 60 * MIN;

export type Rewards = {
  /** Cihaz saat dilimi (dakika, UTC'den ileri +). Yerel gün sınırı için. */
  tz: number;
  /** Sayaçların ait olduğu yerel gün (epoch gün). */
  day: number;
  /** Son giriş ödülü günü ve seri (1–7). */
  loginDay: number;
  streak: number;
  /** Bugün: günlük paket alındı mı, giriş ödülü ikiye katlandı mı (0/1). */
  free: number;
  doubled: number;
  /** Bugünkü ödüllü reklam sayısı (tür bazında) ve son ödül zamanı. */
  ads: Partial<Record<AdKind, number>>;
  lastAdAt: number;
  /** Bugün alınan görev ödülleri ve gün başı sayaçları. */
  tasks: TaskId[];
  base: Counters;
  /** Geçici bonuslar: bitiş zamanı (ms). */
  boostUntil: number;
  effUntil: number;
  /** Satın alınmış, henüz kullanılmamış yönetici süresi (ms). Eski kayıtlarda yoktur (0 sayılır). */
  managerMs?: number;
  /** Threads paylaşım hediyesi alındı mı (0/1). Eski kayıtlarda yoktur (0 sayılır); göç gerekmez. */
  shared?: number;
};

export const initialRewards = (): Rewards => ({
  tz: 0,
  day: 0,
  loginDay: 0,
  streak: 0,
  free: 0,
  doubled: 0,
  ads: {},
  lastAdAt: 0,
  tasks: [],
  base: { sold: 0, delivered: 0, cycles: 0 },
  boostUntil: 0,
  effUntil: 0,
});

/** Yerel takvim günü numarası (epoch günü, cihaz saat dilimiyle). */
export const localDay = (at: number, tz: number) => Math.floor((at + tz * MIN) / DAY_MS);
export const adCount = (r: Rewards) => Object.values(r.ads).reduce((s, n) => s + (n ?? 0), 0);

/** Giriş ödülü: bugünkü seri gününe göre tutar (henüz alınmadıysa sıradaki). */
export function nextLogin(r: Rewards, today: number, table: readonly number[] = LOGIN_REWARDS) {
  const claimedToday = r.loginDay === today;
  const streak = claimedToday ? r.streak : r.loginDay === today - 1 ? (r.streak % table.length) + 1 : 1;
  return { claimedToday, streak, amount: table[streak - 1] };
}
/** Bu reklam türünden bugün kaç hak kaldı. */
export const adLeft = (r: Rewards, kind: AdKind) => Math.max(0, adRules[kind].cap - (r.ads[kind] ?? 0));

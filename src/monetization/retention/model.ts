// Elde tutma arayüzünün saf mantığı: günlük ödül görünümü, giriş serisi, ödüllü reklam uygunluğu.
// Hiçbir ekonomi kuralı burada yeniden yazılmaz: sayılar `rewards.ts` ve `grant.ts`'ten okunur.
// Motor (rollRewards/applyGrant) günlük sayaçları yalnız bir komut işlenince sıfırlar; ekran bu yüzden
// "bugün" için aynı sıfırlamayı kayda yazmadan gösterir (`projectRewards`).
import type { Game } from "../../workshop.ts";
import {
  adCount,
  adKinds,
  adLeft,
  adRules,
  AD_DAILY_TOTAL,
  AD_MIN_GAP,
  BOOST_MAX_MS,
  dailyTasks,
  FREE_PACK,
  LOGIN_REWARDS,
  localDay,
  nextLogin,
  taskIds,
  type AdKind,
  type Rewards,
  type TaskId,
} from "../rewards.ts";
import { counters, taskProgress } from "../grant.ts";

const MIN = 60_000;

/** Cihazın şu anki saat dilimi (dakika, UTC'den ileri +). Motor da aynı biçimi bekler. */
export const deviceTz = (at = Date.now()) => -new Date(at).getTimezoneOffset();

/** Yerel gün değiştiyse motorun yapacağı günlük sıfırlamanın görünümü (kayıt değişmez). */
export function projectRewards(g: Game, today: number): Rewards {
  const r = g.rewards;
  if (r.day >= today) return r;
  return { ...r, day: today, free: 0, doubled: 0, ads: {}, tasks: [], base: counters(g) };
}

export type LoginCell = { day: number; amount: number; state: "claimed" | "today" | "upcoming" };
/** first: hiç alınmadı; continue: dünkü seri sürüyor; wrapped: 7 gün bitti, yeniden başlıyor; broken: seri kırıldı; claimed: bugün alındı. */
export type LoginNote = "first" | "continue" | "wrapped" | "broken" | "claimed";

/** 7 günlük giriş serisi: hangi gün, bugünkü tutar ve dürüst seri notu. */
export function loginView(r: Rewards, today: number) {
  const login = nextLogin(r, today);
  const cells: LoginCell[] = LOGIN_REWARDS.map((amount, i) => {
    const day = i + 1;
    const state = day < login.streak || (day === login.streak && login.claimedToday) ? "claimed" : day === login.streak ? "today" : "upcoming";
    return { day, amount, state };
  });
  let note: LoginNote;
  if (login.claimedToday) note = "claimed";
  else if (r.loginDay === 0) note = "first";
  else if (r.loginDay === today - 1) note = r.streak >= LOGIN_REWARDS.length ? "wrapped" : "continue";
  else note = "broken";
  return { ...login, cells, note };
}

export type DailyTaskView = {
  id: TaskId;
  name: string;
  detail: string;
  goal: number;
  reward: number;
  /** Hedefle sınırlanmış gösterim ilerlemesi (motor `taskProgress`'ten). */
  progress: number;
  claimed: boolean;
  claimable: boolean;
};

export function dailyView(g: Game, now: number, tz: number) {
  const today = localDay(now, tz);
  const rewards = projectRewards(g, today);
  const view = { ...g, rewards } as Game;
  const login = loginView(rewards, today);
  const hasPlant = Object.keys(g.plants).length > 0;
  const tasks: DailyTaskView[] = taskIds
    // Sanayi vardiyası yalnız fabrikası olana gösterilir.
    .filter((id) => id !== "batch" || hasPlant)
    .map((id) => {
      const rule = dailyTasks[id];
      const raw = taskProgress(view, id);
      const claimed = rewards.tasks.includes(id);
      return {
        id,
        name: rule.name,
        detail: rule.detail,
        goal: rule.goal,
        reward: rule.reward,
        progress: Math.min(raw, rule.goal),
        claimed,
        claimable: !claimed && raw >= rule.goal,
      };
    });
  const freeTaken = rewards.free === 1;
  const claimable = (login.claimedToday ? 0 : 1) + (freeTaken ? 0 : 1) + tasks.filter((x) => x.claimable).length;
  const claimableAmount =
    (login.claimedToday ? 0 : login.amount) + (freeTaken ? 0 : FREE_PACK) + tasks.reduce((s, x) => s + (x.claimable ? x.reward : 0), 0);
  return { today, rewards, login, freeTaken, freeAmount: FREE_PACK, tasks, claimable, claimableAmount };
}

export type AdCode = "ok" | "cap" | "total" | "login" | "task" | "boost" | "nojob" | "gap" | "disabled" | "notready";

export type AdOption = {
  kind: AdKind;
  label: string;
  detail: string;
  left: number;
  cap: number;
  ok: boolean;
  code: AdCode;
  /** Kilit nedeni (ok ise boş). */
  reason: string;
  /** Bilinen para ödülü (kuruş); para vermeyen ödüllerde yok. */
  amount?: number;
};

export type AdEnv = { enabled: boolean; ready: boolean };

export const AD_REASONS: Record<Exclude<AdCode, "ok">, string> = {
  cap: "Bu ödülün bugünkü hakkı doldu. Yarın yenilenir.",
  total: "Bugünkü reklam ödülü sınırına ulaşıldı. Yarın yenilenir.",
  login: "Önce günlük giriş ödülünü al.",
  task: "Önce bir görev ödülü al.",
  boost: "Üretim bonusu zaten yeterince uzun sürüyor.",
  nojob: "Hızlandırılacak ve en az 1 dakikası kalan bir iş yok.",
  gap: "Birkaç saniye sonra tekrar dene.",
  disabled: "Reklam bu cihazda şu an kullanılamıyor. Ödül olmadan da oynayabilirsin.",
  notready: "Reklam hazırlanıyor. Biraz sonra tekrar dene.",
};

/** Motorun `applyGrant` önkoşullarının (grant.ts) arayüz karşılığı: reklam izletmeden önce reddedilecek durumu yakalar. */
export function adOption(g: Game, kind: AdKind, now: number, tz: number, env: AdEnv): AdOption {
  const today = localDay(now, tz);
  const r = projectRewards(g, today);
  const rule = adRules[kind];
  let amount: number | undefined;
  if (kind === "coin") amount = rule.amount;
  else if (kind === "double" && r.loginDay === today && r.streak >= 1) amount = LOGIN_REWARDS[r.streak - 1];
  else if (kind === "taskBonus" && r.tasks.length) amount = Math.floor(r.tasks.reduce((s, t) => s + dailyTasks[t].reward, 0) / 2);
  const runningMain = g.job > 0 && g.ready - now >= MIN;
  const runningPlant = Object.values(g.plants).some((p) => p && p.queue > 0 && p.ready - now >= MIN);
  let code: AdCode = "ok";
  if (adLeft(r, kind) < 1) code = "cap";
  else if (adCount(r) >= AD_DAILY_TOTAL) code = "total";
  else if (kind === "double" && r.loginDay !== today) code = "login";
  else if (kind === "taskBonus" && !r.tasks.length) code = "task";
  else if (kind === "boost" && r.boostUntil - now > BOOST_MAX_MS - (rule.minutes ?? 0) * MIN) code = "boost";
  else if (kind === "speedup" && !runningMain && !runningPlant) code = "nojob";
  else if (!env.enabled) code = "disabled";
  else if (r.lastAdAt && now - r.lastAdAt < AD_MIN_GAP) code = "gap";
  else if (!env.ready) code = "notready";
  return {
    kind,
    label: rule.label,
    detail: rule.detail,
    left: adLeft(r, kind),
    cap: rule.cap,
    ok: code === "ok",
    code,
    reason: code === "ok" ? "" : AD_REASONS[code],
    amount,
  };
}

export const adOptions = (g: Game, now: number, tz: number, env: AdEnv): AdOption[] => adKinds.map((k) => adOption(g, k, now, tz, env));

/** Bugünkü toplam reklam ödülü hakkından kalan. */
export const adTotalLeft = (g: Game, now: number, tz: number) => Math.max(0, AD_DAILY_TOTAL - adCount(projectRewards(g, localDay(now, tz))));

/** İşlem kimliği: her dokunuşta benzersiz (çift tıklama defteri); asıl tekrar koruması motorun gün kuralıdır. */
export const claimTxId = (id: string, today: number, nonce: string) => "daily:" + id + ":" + today + ":" + nonce;

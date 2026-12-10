// Üretim bildirimlerinin saf zamanlama mantığı (Node testli; yerel modül import etmez).
// Kurallar: sessiz saat 22:00–08:00 (yerel) sabaha ertelenir, günde en fazla 3 bildirim,
// metinler Türkçe ve baskıcı değildir. expo-notifications çağrıları `notify.ts` adaptöründe.
import { catalog, type Game } from "../workshop.ts";
import { monetization as s } from "../i18n/monetization.ts";
import { machines } from "../production/catalog.ts";
import { sectors } from "../industry.ts";

const MIN = 60_000;
const HOUR = 3_600_000;
const DAY = 86_400_000;

export const QUIET_START_HOUR = 22;
export const QUIET_END_HOUR = 8;
export const MAX_PER_DAY = 3;

/** Yerel saat (0–23). `tz`: dakika, UTC'den ileri +. */
export const localHour = (at: number, tz: number) => Math.floor((((at + tz * MIN) % DAY) + DAY) % DAY / HOUR);
/** Yerel gün numarası (epoch günü). */
export const dayOf = (at: number, tz: number) => Math.floor((at + tz * MIN) / DAY);
export const inQuietHours = (at: number, tz: number) => {
  const h = localHour(at, tz);
  return h >= QUIET_START_HOUR || h < QUIET_END_HOUR;
};

/** Sessiz saate düşen zamanı ilk sabah 08:00'e (yerel) erteler; dışındaysa değişmez. */
export function afterQuietHours(at: number, tz: number): number {
  if (!inQuietHours(at, tz)) return at;
  const start = Math.floor((at + tz * MIN) / DAY) * DAY;
  const morning = start + (localHour(at, tz) >= QUIET_START_HOUR ? DAY : 0) + QUIET_END_HOUR * HOUR;
  return morning - tz * MIN;
}

export type ProductionJob = { id: string; readyAt: number; name: string; kind: "main" | "plant" | "line" };

/** Süren işler: atölye hattı ve sanayi fabrikaları. Bitiş zamanı gelecekte olmayan işler dışarıda kalır. */
export function productionJobs(g: Pick<Game, "job" | "jobProduct" | "ready" | "plants"> & { net?: Game["net"] }, now: number): ProductionJob[] {
  const jobs: ProductionJob[] = [];
  if (g.job > 0 && g.ready > now) jobs.push({ id: "main", readyAt: g.ready, name: catalog[g.jobProduct || "chair"].name, kind: "main" });
  for (const [id, p] of Object.entries(g.plants)) {
    if (p && p.queue > 0 && p.ready > now && Object.hasOwn(sectors, id))
      jobs.push({ id: "plant:" + id, readyAt: p.ready, name: sectors[id as keyof typeof sectors].name, kind: "plant" });
  }
  // Üretim ağı: hattın kuyruğu bitince tek bildirim (her parti için değil).
  for (const l of g.net?.lines ?? []) {
    const last = l.jobs[l.jobs.length - 1];
    if (last && last.ready > now && Object.hasOwn(machines, l.machine))
      jobs.push({ id: "line:" + l.id, readyAt: last.ready, name: machines[l.machine].name, kind: "line" });
  }
  return jobs;
}

export type Scheduled = { fireAt: number; nid: string };
export type NotifyState = { scheduled: Record<string, Scheduled>; sent: number[] };
export const emptyNotifyState = (): NotifyState => ({ scheduled: {}, sent: [] });

/** Bozuk veya eski kayıttan güvenli durum. */
export function parseNotifyState(raw: string | null): NotifyState {
  const out = emptyNotifyState();
  try {
    const v = raw ? JSON.parse(raw) : null;
    if (!v || typeof v !== "object") return out;
    if (Array.isArray(v.sent)) out.sent = v.sent.filter((x: unknown) => Number.isSafeInteger(x) && (x as number) > 0).slice(-50);
    if (v.scheduled && typeof v.scheduled === "object")
      for (const [id, s] of Object.entries(v.scheduled as Record<string, Scheduled>))
        if (s && Number.isSafeInteger(s.fireAt) && s.fireAt > 0 && typeof s.nid === "string" && id.length <= 40) out.scheduled[id] = { fireAt: s.fireAt, nid: s.nid };
  } catch {
    return emptyNotifyState();
  }
  return out;
}

export type Plan = {
  /** Yeni zamanlanacaklar. */
  schedule: { id: string; fireAt: number; title: string; body: string }[];
  /** Artık gerekmeyen (iş bitti/iptal/zaman değişti) kayıtlı bildirimler. */
  cancel: string[];
  /** Gün sınırı yüzünden atlanan işler. */
  skipped: string[];
};

export const notificationText = (job: Pick<ProductionJob, "name" | "kind">) => ({
  title: s.notification.title,
  body:
    job.kind === "plant"
      ? s.notification.plant(job.name)
      : job.kind === "line"
        ? s.notification.line(job.name)
        : s.notification.batch(job.name),
});

/**
 * Şu anki işler ve kayıtlı bildirimlerden yapılacakları çıkarır.
 * `sent`: bugün zaten teslim edilmiş bildirim zamanları; günlük sınıra sayılır.
 * Sınır aşılan iş için bildirim atlanır (üretim yine de biter; yalnız haber verilmez).
 */
export function planSchedule(
  jobs: ProductionJob[],
  state: NotifyState,
  now: number,
  tz: number,
): Plan {
  const counts = new Map<number, number>();
  const bump = (at: number) => counts.set(dayOf(at, tz), (counts.get(dayOf(at, tz)) ?? 0) + 1);
  for (const at of state.sent) bump(at);
  const plan: Plan = { schedule: [], cancel: [], skipped: [] };
  const keep = new Set<string>();
  const wanted = jobs
    .map((j) => ({ j, fireAt: afterQuietHours(j.readyAt, tz) }))
    .filter((x) => x.fireAt > now)
    .sort((a, b) => a.fireAt - b.fireAt || a.j.id.localeCompare(b.j.id));
  for (const { j, fireAt } of wanted) {
    if ((counts.get(dayOf(fireAt, tz)) ?? 0) >= MAX_PER_DAY) {
      plan.skipped.push(j.id);
      continue;
    }
    bump(fireAt);
    keep.add(j.id);
    if (state.scheduled[j.id]?.fireAt !== fireAt) plan.schedule.push({ id: j.id, fireAt, ...notificationText(j) });
  }
  for (const id of Object.keys(state.scheduled)) {
    // Zamanı değişen kayıt önce iptal edilip yeniden zamanlanır.
    if (!keep.has(id) || plan.schedule.some((x) => x.id === id)) plan.cancel.push(id);
  }
  return plan;
}

/** Teslim zamanı geçmiş kayıtları "gönderildi" listesine taşır (günlük sınır için), eski kayıtları atar. */
export function settle(state: NotifyState, now: number): NotifyState {
  const sent = [...state.sent];
  const scheduled: Record<string, Scheduled> = {};
  for (const [id, s] of Object.entries(state.scheduled)) {
    if (s.fireAt <= now) sent.push(s.fireAt);
    else scheduled[id] = s;
  }
  return { scheduled, sent: sent.filter((at) => now - at < 3 * DAY).slice(-50) };
}

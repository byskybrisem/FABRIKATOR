// Europe/Istanbul yayın saati hesabı. Türkiye UTC+3 sabittir ama sapma Intl ile hesaplanır.
export const TZ = "Europe/Istanbul";
export const DEFAULT_PUBLISH_TIME = "04:00";
export const PUBLISH_TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });

function parts(ms) {
  const o = {};
  for (const p of fmt.formatToParts(new Date(ms))) if (p.type !== "literal") o[p.type] = Number(p.value);
  return o;
}
/** O anda TZ'nin UTC'den sapması (ms). */
export function offsetAt(ms) {
  const p = parts(ms);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000;
}
/** TZ duvar saatini UTC ms'ye çevirir. */
export function zonedToUtc(y, m, d, hh, mm) {
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const first = guess - offsetAt(guess);
  return guess - offsetAt(first);
}
/** `now`'dan sonraki ilk "HH:MM" (Europe/Istanbul) anı. */
export function nextSlot(now, hhmm = DEFAULT_PUBLISH_TIME) {
  const m = PUBLISH_TIME_RE.exec(hhmm) ?? PUBLISH_TIME_RE.exec(DEFAULT_PUBLISH_TIME);
  const p = parts(now);
  let t = zonedToUtc(p.year, p.month, p.day, Number(m[1]), Number(m[2]));
  if (t <= now) {
    const next = parts(now + 86_400_000);
    t = zonedToUtc(next.year, next.month, next.day, Number(m[1]), Number(m[2]));
  }
  return t;
}
export const isoDate = (ms) => new Date(ms).toISOString().slice(0, 10);

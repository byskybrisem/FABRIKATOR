// LiveOps arayüz metinleri: çeviriler locales/<dil>/screensB.json içindeki `liveops` bölümündedir.
// Sunucudan gelen başlık/açıklama olduğu gibi gösterilir. Okuma geç yapılır (dil değişince güncel kalır).
import { screensB } from "./screensB.ts";

const L = () => screensB.liveops;
export const liveops = {
  get banner() {
    return L().banner;
  },
  get kind() {
    return L().kind;
  },
  get special() {
    return L().special;
  },
  get specialNote() {
    return L().specialNote;
  },
  remaining: {
    get soon() {
      return L().remaining.soon;
    },
    minutes: (m: number) => L().remaining.minutes(m),
    hours: (h: number, m: number) => (m ? L().remaining.hoursMin(h, m) : L().remaining.hours(h)),
    days: (d: number, h: number) => (h ? L().remaining.daysHours(d, h) : L().remaining.days(d)),
  },
} as const;

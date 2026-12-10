// Etkinlik/duyuru arayüzünün saf mantığı (Node testinde çalışır).
import { liveops } from "../i18n/liveops.ts";
import { activeAnnouncements, activeEvents } from "./effective.ts";
import type { Announcement, LiveEvent } from "./schema.ts";

const MIN = 60_000;
/** "2 gün 3 sa kaldı", "45 dk kaldı", "Az kaldı". */
export function remainingText(to: number, now: number): string {
  const ms = to - now;
  if (ms < MIN) return liveops.remaining.soon;
  const total = Math.floor(ms / MIN);
  if (total < 60) return liveops.remaining.minutes(total);
  const hours = Math.floor(total / 60);
  if (hours < 24) return liveops.remaining.hours(hours, total % 60);
  return liveops.remaining.days(Math.floor(hours / 24), hours % 24);
}
export type BannerView = { announcements: Announcement[]; events: LiveEvent[] };
/** Ana menüde gösterilecek etkin duyuru ve etkinlikler (pencere içindekiler). */
export const bannerView = (now: number): BannerView => ({ announcements: activeAnnouncements(now), events: activeEvents(now) });

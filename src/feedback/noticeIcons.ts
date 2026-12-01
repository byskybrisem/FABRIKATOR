import type { IconName } from "../design/icons";
import type { NoticeIcon } from "../game/notifications";

/** Bildirim türü → oyun ikonu. */
export const NOTICE_ICON: Record<NoticeIcon, IconName> = {
  production: "production",
  crate: "crate",
  raw: "raw",
  truck: "truck",
  money: "money",
  machine: "machine",
  unlock: "unlock",
  level: "level",
  breakdown: "breakdown",
  maintenance: "maintenance",
  research: "research",
  time: "time",
  loan: "loan",
};

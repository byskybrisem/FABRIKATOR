// OTOMATİK ÜRETİLDİ: `npm run i18n:types shell` (scripts/i18n/gen-types.mjs). Elle düzenleme.
// Kaynak: src/i18n/locales/tr/shell.json ve _params*.json.

export type ShellStrings = {
  "notice": {
    "unread": string;
  };
  "hud": {
    "company": (level: number) => string;
    "cash": (amount: string) => string;
  };
  "a11y": {
    "unreadBadge": (badge: number) => string;
    "increase": (label: string) => string;
    "decrease": (label: string) => string;
  };
  "menu": {
    "saveSummary": (name: string, day: number, cash: string) => string;
    "colorN": (n: number) => string;
    "analytics": {
      "body": string;
      "share": string;
      "decline": string;
    };
  };
  "session": {
    "recoverNotFound": string;
    "recoverButton": string;
    "busy": string;
    "newDay": string;
    "saveFailed": string;
    "rewardFailed": string;
    "resetFailed": string;
  };
  "yard": {
    "title": string;
    "running": string;
    "idle": string;
    "runningLong": string;
    "idleLong": string;
    "a11y": (level: number, workers: number, state: string) => string;
    "caption": (level: number, workers: number) => string;
  };
  "scene": {
    "a11y": string;
    "overview": string;
  };
  "graphics": {
    "auto": string;
    "low": string;
    "medium": string;
    "high": string;
    "off": string;
  };
};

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
      "title": string;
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
  "tutorial": {
    "overline": (n: number, total: number) => string;
    "skip": string;
    "next": string;
    "go": string;
    "done": string;
    "restart": string;
    "restartHint": string;
    "steps": {
      "produce": {
        "title": string;
        "text": string;
      };
      "sell": {
        "title": string;
        "text": string;
      };
      "quests": {
        "title": string;
        "text": string;
      };
      "buy": {
        "title": string;
        "text": string;
      };
      "assign": {
        "title": string;
        "text": string;
      };
      "orders": {
        "title": string;
        "text": string;
      };
      "cash": {
        "title": string;
        "text": string;
      };
      "lines": {
        "title": string;
        "text": string;
      };
      "company": {
        "title": string;
        "text": string;
      };
      "tasks": {
        "title": string;
        "text": string;
      };
      "store": {
        "title": string;
        "text": string;
      };
      "upgrade": {
        "title": string;
        "text": string;
      };
    };
    "running": (time: string) => string;
    "show": string;
    "expand": string;
    "collapse": string;
  };
  "away": {
    "title": string;
    "made": (units: string, product: string) => string;
    "value": (value: string) => string;
    "rule": string;
    "sell": string;
    "ok": string;
    "managerTitle": string;
    "managerRan": (h: string) => string;
    "managerLeft": (h: string) => string;
    "halfTitle": string;
    "produced": string;
    "sold": string;
    "delivered": string;
    "stock": string;
    "cashIn": string;
    "cashOut": string;
    "net": string;
    "units": (n: string) => string;
    "orders": (n: string) => string;
    "managerRule": string;
  };
};

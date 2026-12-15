// OTOMATİK ÜRETİLDİ: `npm run i18n:types monetization` (scripts/i18n/gen-types.mjs). Elle düzenleme.
// Kaynak: src/i18n/locales/tr/monetization.json ve _params*.json.

export type MonetizationStrings = {
  "iap": {
    "loading": string;
    "priceLoading": string;
    "noStoreNative": string;
    "noStoreWeb": string;
    "connectFail": string;
    "noProducts": string;
    "priceMissing": string;
    "androidVerifyOff": string;
    "owned": string;
    "covered": string;
    "busy": string;
    "loadingGame": string;
    "pending": string;
    "cancelled": string;
    "network": string;
    "unknownError": string;
    "alreadyOwned": string;
    "verifyFail": string;
    "verifyRetry": string;
    "grantFail": string;
    "finishFail": string;
    "revokedAdvantage": string;
    "revokedCash": string;
    "unknownProduct": string;
    "restoreNone": string;
    "restoreDone": (n: number) => string;
    "restoreSame": string;
    "restoreFail": string;
    "doneTitle": string;
    "failTitle": string;
    "restoreTitle": string;
    "pendingTitle": string;
    "ok": string;
    "grantedCash": (amount: string) => string;
    "grantedAdvantage": string;
  };
  "store": {
    "title": string;
    "overline": string;
    "status": string;
    "balance": string;
    "connected": string;
    "connecting": string;
    "unavailable": string;
    "working": string;
    "packs": string;
    "packsHint": string;
    "advantages": string;
    "advantagesHint": string;
    "restore": string;
    "restoreSub": string;
    "restoreNote": string;
    "buy": string;
    "value": string;
    "valueOf": (pct: number) => string;
    "valueOver": (times: string) => string;
    "noSkip": string;
    "region": (r: string) => string;
    "legalTitle": string;
    "legal": readonly string[];
    "privacy": string;
  };
  "ad": {
    "unavailable": string;
    "starting": string;
    "loading": string;
    "loadFailed": string;
    "busy": string;
    "dismissed": string;
    "showError": string;
    "noResponse": string;
    "duplicate": string;
    "grantFailed": string;
    "watch": string;
    "preparing": string;
    "off": string;
    "left": (n: number, cap: number) => string;
    "disclosure": string;
    "rewardTitle": string;
    "failTitle": string;
    "privacyOptions": string;
    "privacyOptionsHint": string;
    "showFailedNow": string;
    "unavailableNow": string;
    "gate": {
      "kindCap": string;
      "total": string;
      "gap": string;
      "login": string;
      "doubled": string;
      "tasks": string;
      "boost": string;
      "noJob": string;
      "midnight": string;
    };
  };
  "retention": {
    "daily": {
      "overline": string;
      "title": string;
      "series": (day: number) => string;
      "loginTitle": string;
      "loginClaim": string;
      "loginClaimed": string;
      "loginDone": string;
      "freeTitle": string;
      "freeClaim": string;
      "freeClaimed": string;
      "freeDone": string;
      "tasks": string;
      "taskClaim": string;
      "taskClaimed": string;
      "taskDone": string;
      "taskLocked": (a: number, b: number) => string;
      "resets": string;
      "free": string;
      "dayLabel": (n: number) => string;
      "dayShort": (n: number) => string;
      "cellClaimed": string;
      "cellToday": string;
      "claimedToday": string;
    };
    "notes": {
      "first": string;
      "continue": (streak: number) => string;
      "wrapped": string;
      "broken": string;
      "claimed": (nextAmount: string) => string;
    };
    "ads": {
      "overline": string;
      "title": string;
      "optional": string;
      "totalLeft": (n: number) => string;
      "watch": string;
      "watching": string;
      "left": (a: number, b: number) => string;
      "given": (money: string) => string;
      "givenPlain": string;
      "speedupCompact": string;
      "speedupSub": string;
    };
    "steps": {
      "overline": string;
      "title": (a: number, b: number) => string;
      "now": string;
      "later": string;
      "go": string;
      "claim": string;
      "claimed": string;
      "note": string;
    };
    "hint": {
      "title": string;
      "sub": (n: number, amount: string) => string;
      "open": string;
      "close": string;
    };
    "offer": {
      "overline": string;
      "open": string;
      "dismiss": string;
      "note": string;
    };
    "notify": {
      "label": string;
      "hint": string;
      "confirmTitle": string;
      "confirmBody": string;
      "cancel": string;
      "ask": string;
      "denied": string;
      "unavailable": string;
      "systemOff": string;
    };
  };
  "catalog": {
    "cashDescription": (tl: string) => string;
    "name": {
      "cash_250k": string;
      "cash_750k": string;
      "cash_2500k": string;
      "cash_5000k": string;
      "cash_10000k": string;
      "premium_production": string;
      "luxury_factory": string;
      "premium_empire": string;
      "speed_50": string;
      "speed_75": string;
      "speed_100": string;
      "manager_12h": string;
      "manager_24h": string;
    };
    "description": {
      "premium_production": string;
      "luxury_factory": string;
      "premium_empire": string;
      "speed_50": string;
      "speed_75": string;
      "speed_100": string;
      "manager_12h": string;
      "manager_24h": string;
    };
  };
  "tasks": {
    "sell": {
      "name": string;
      "detail": string;
    };
    "deliver": {
      "name": string;
      "detail": string;
    };
    "batch": {
      "name": string;
      "detail": string;
    };
    "detailSell": (goal: number) => string;
    "detailDeliver": (goal: number) => string;
    "detailBatch": (goal: number) => string;
  };
  "adRules": {
    "coin": {
      "label": string;
      "detail": string;
    };
    "double": {
      "label": string;
      "detail": string;
    };
    "taskBonus": {
      "label": string;
      "detail": string;
    };
    "boost": {
      "label": string;
      "detail": string;
    };
    "speedup": {
      "label": string;
      "detail": string;
    };
    "efficiency": {
      "label": string;
      "detail": string;
    };
  };
  "adReasons": {
    "cap": string;
    "total": string;
    "login": string;
    "task": string;
    "boost": string;
    "nojob": string;
    "gap": string;
    "disabled": string;
    "notready": string;
  };
  "grant": {
    "adCap": string;
    "adTotal": string;
    "tooFast": string;
    "rewardNotFound": string;
    "badTimezone": string;
    "productNotFound": string;
    "restoreOnlyPermanent": string;
    "advantageNotFound": string;
    "loginClaimed": string;
    "freeClaimed": string;
    "taskNotFound": string;
    "taskDisabled": string;
    "taskClaimed": string;
    "taskNotDone": string;
    "loginFirst": string;
    "doubled": string;
    "taskFirst": string;
    "boostLong": string;
    "noJob": string;
    "shareClaimed": string;
    "shareTooEarly": string;
  };
  "firstSteps": {
    "hintFirstSale": string;
    "titleFirstSaleReward": string;
    "hintFirstSaleReward": string;
    "hintSecondWorker": string;
    "hintFirstOrder": string;
    "titleSupplierReward": string;
    "hintSupplierReward": string;
    "hintMachine2": string;
    "chain": {
      "starterSale": string;
      "firstSale": string;
      "starterOrder": string;
      "starterUpgrade": string;
      "starterDeposit": string;
      "starterLoan": string;
      "supplier": string;
      "starterBulk": string;
      "starterPlant": string;
      "title": string;
      "progress": (n: number, total: number) => string;
      "claim": string;
      "allDone": string;
    };
  };
  "notification": {
    "title": string;
    "plant": (name: string) => string;
    "line": (name: string) => string;
    "batch": (name: string) => string;
    "channel": string;
  };
};

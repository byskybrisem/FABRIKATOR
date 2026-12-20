// OTOMATİK ÜRETİLDİ: `npm run i18n:types screensB` (scripts/i18n/gen-types.mjs). Elle düzenleme.
// Kaynak: src/i18n/locales/tr/screensB.json ve _params*.json.

export type ScreensBStrings = {
  "gelir": {
    "events": {
      "first_open": string;
      "tutorial_complete": string;
      "first_production": string;
      "first_sale": string;
      "store_visit": string;
      "purchase_start": string;
      "purchase_complete": string;
      "purchase_fail": string;
      "restore_start": string;
      "restore_complete": string;
      "ad_offer_view": string;
      "ad_offer_start": string;
      "ad_offer_complete": string;
      "ad_offer_fail": string;
      "daily_login": string;
      "offer_view": string;
      "production_started": string;
      "sale_completed": string;
      "session_start": string;
    };
    "ret": {
      "tooEarly": string;
      "returned": string;
      "notReturned": string;
    };
    "title": string;
    "overline": string;
    "device": {
      "overline": string;
      "title": string;
      "note": string;
      "daysAgo": (n: number) => string;
      "activeToday": string;
      "yes": string;
      "no": string;
      "activeHint": (d7: number, d30: number) => string;
    };
    "retention": {
      "overline": string;
      "note": string;
    };
    "pay": {
      "overline": string;
      "title": string;
      "payer": string;
      "purchaseRate": string;
      "adRate": string;
      "purchaseVariant": (variant: string) => string;
    };
    "table": {
      "title": string;
      "hint": string;
      "empty": string;
    };
    "refresh": string;
  };
  "sirket": {
    "hub": {
      "orders": string;
      "ordersHintNew": (n: number) => string;
      "ordersHint": (open: number) => string;
      "sales": string;
      "salesHint": string;
      "supply": string;
      "supplyHint": (boards: number, kits: number) => string;
      "staff": string;
      "staffHint": (staff: number, level: number) => string;
      "industry": string;
      "industryHint": (owned: number, total: number) => string;
      "exchange": string;
      "exchangeHint": string;
      "finance": string;
      "financeHint": string;
      "bank": string;
      "bankHint": (score: number, debt: string) => string;
      "settingsHint": string;
    };
    "value": {
      "overline": string;
      "netProfit": string;
      "cashBank": string;
      "debt": string;
    };
  };
  "ayarlar": {
    "linkFail": {
      "title": string;
      "body": (url: string) => string;
    };
    "reset": {
      "title": string;
      "body": string;
      "cancel": string;
      "confirm": string;
    };
    "overline": string;
    "colorN": (n: number) => string;
    "saved": string;
    "feedback": string;
    "graphicsHint": string;
    "guide": {
      "overline": string;
      "title": string;
      "body": string;
    };
    "privacy": {
      "overline": string;
      "note": string;
      "policy": string;
      "counters": string;
      "countersHint": string;
      "analyticsLabel": string;
      "analyticsHint": string;
    };
    "newGame": string;
    "info": string;
    "font": string;
    "ota": {
      "line": (channel: string, state: string) => string;
      "update": (id: string) => string;
      "embedded": string;
    };
  };
  "index": {
    "panel": {
      "overline": string;
      "idle": string;
      "running": string;
      "waiting": string;
      "ready": string;
      "units": (n: string) => string;
      "progress": string;
      "progressLine": (value: number) => string;
      "recommended": string;
      "profitPerBatch": (amount: string) => string;
      "pickProduct": string;
      "inStorage": string;
      "sellable": (n: string) => string;
      "crew": string;
      "idleCount": (n: number) => string;
      "blockers": string;
      "produce": (product: string) => string;
      "productionScreen": string;
    };
    "nextStep": string;
    "quick": {
      "supply": string;
      "supplyValue": (n: number) => string;
      "sales": string;
      "salesValue": (n: string) => string;
      "orders": string;
      "ordersValue": (n: number) => string;
      "staff": string;
      "staffValue": (n: number) => string;
    };
    "nextGoal": string;
    "firstRun": {
      "overline": string;
      "startTitle": string;
      "startText": string;
      "startButton": string;
      "sellTitle": string;
      "sellText": string;
      "sellButton": (n: number) => string;
      "soldTitle": string;
      "soldText": string;
      "nameTitle": string;
      "nameText": string;
      "nameButton": string;
      "nameLabel": string;
      "sellTitleAny": string;
      "sellButtonAny": (n: number, name: string) => string;
      "sellSub": (amount: string) => string;
      "cashIn": string;
      "batchProfit": string;
      "nameLater": string;
      "nextBuy": string;
      "nextBuySub": (amount: string) => string;
      "nextStart": string;
      "nextBroke": string;
      "noDemandTitle": string;
      "noDemandText": (time: string) => string;
      "ordersButton": string;
      "questStart": string;
      "questStartHint": string;
      "questRunning": string;
      "questRunningHint": (time: string) => string;
      "questSell": string;
      "questSellHint": string;
      "acceptOrder": (n: number, name: string) => string;
      "acceptSub": (amount: string) => string;
      "deliverOrder": (n: number, name: string) => string;
      "deliverSub": (amount: string) => string;
      "waitOrdersText": (time: string) => string;
      "nextTitle": string;
      "otherProduct": string;
      "upgradeNow": (price: string) => string;
      "upgradeNowHint": (price: string) => string;
      "upgradeAfterJob": (price: string) => string;
      "upgradeNeed": (have: string, need: string) => string;
      "upgradeNeedLease": (have: string, need: string) => string;
      "upgradeNext": (price: string) => string;
      "upgradeNextSub": string;
      "sideHire": (price: string) => string;
      "sideHireSub": string;
      "sideDaily": string;
      "sideDailySub": (n: number, amount: string) => string;
      "sideDailyClaim": (amount: string) => string;
      "sideDailyClaimSub": string;
      "depositNow": (amount: string) => string;
      "depositHint": (amount: string) => string;
      "depositWait": (time: string) => string;
      "newProduct": (name: string) => string;
      "newProductSub": (profit: string) => string;
      "newProductTry": string;
      "newProductOpen": string;
      "newProductLater": string;
      "loanGo": string;
      "loanHint": string;
      "loanWait": (time: string) => string;
      "waitGoal": (level: number, amount: string) => string;
    };
    "share": {
      "overline": string;
      "title": string;
      "text": (amount: string) => string;
      "button": string;
      "later": string;
      "post": (company: string) => string;
      "claimed": (amount: string) => string;
    };
    "batch": {
      "qcTitle": string;
      "qcHint": (n: number, goal: number) => string;
      "qcDone": (pct: number) => string;
      "qcBad": string;
      "qcGood": string;
      "rushTitle": string;
      "rushText": (time: string) => string;
      "rushGood": (amount: string) => string;
      "rushOther": string;
      "jamTitle": string;
      "jamText": (sec: number, time: string) => string;
      "jamGood": string;
      "jamOther": string;
      "rivalTitle": string;
      "rivalText": (time: string) => string;
      "rivalGood": (amount: string) => string;
      "rivalOther": string;
      "goodRush": (amount: string) => string;
      "goodJam": (sec: number) => string;
      "goodRival": (amount: string) => string;
      "other": string;
    };
  };
  "gorevler": {
    "overline": string;
    "reputation": (rep: number, next: number, rest: string) => string;
    "unlockPct": (value: number) => string;
    "unlockProgress": string;
    "go": string;
    "sector": string;
    "open": string;
    "openA11y": string;
    "lockedA11y": string;
    "industry": {
      "overline": string;
      "title": (owned: number, total: number) => string;
      "hasPlant": string;
      "sales": (sold: number, need: number) => string;
      "built": string;
    };
    "goals": {
      "title": (done: number, total: number) => string;
      "doneA11y": string;
      "note": string;
    };
  };
  "gizlilik": {
    "title": string;
    "overline": string;
    "data": {
      "overline": string;
      "body": string;
    };
    "analytics": {
      "overline": string;
      "body": string;
    };
    "ads": {
      "overline": string;
      "body": string;
    };
    "purchases": {
      "overline": string;
      "body": string;
    };
    "manage": {
      "overline": string;
      "body": string;
    };
    "support": {
      "overline": string;
      "body": string;
    };
  };
  "uretim": {
    "onLine": string;
    "progress": string;
    "a11yProfit": (amount: string) => string;
    "recommended": string;
    "orderN": (n: number) => string;
    "why": string;
    "cost": string;
    "netRevenue": string;
    "profit": string;
    "time": string;
    "capacity": (cap: number, max: number) => string;
    "footnote": string;
  };
  "fuar": {
    "cashShort": string;
  };
  "hedefler": {
    "title": string;
    "overline": string;
  };
  "magaza": {
    "entitlement": {
      "production": string;
      "luxury": string;
      "empire": string;
      "speed50": string;
      "speed75": string;
      "speed100": string;
      "manager12": string;
      "manager24": string;
    };
    "pro": {
      "speedTitle": string;
      "speedHint": string;
      "managerTitle": string;
      "managerHint": string;
      "managerLeft": (h: string) => string;
      "managerDoes": string;
      "speedBadge": (n: number) => string;
      "hours": (n: number) => string;
    };
  };
  "milestones": {
    "overline": string;
    "title": (done: number, total: number) => string;
    "claimed": string;
    "claim": string;
    "toCash": (amount: string) => string;
    "rewardClaimed": string;
    "lockedDetail": (detail: string, value: number, goal: number) => string;
  };
  "lockSheet": {
    "need": (name: string, need: number, have: number) => string;
    "autoOpen": string;
    "goOrders": string;
    "upgradeMachine": string;
    "onUnlock": string;
  };
  "activities": {
    "usedBadge": (grade: string, life: number) => string;
    "ownsHighest": string;
  };
  "sanayi": {
    "title": string;
    "overline": (owned: number, total: number) => string;
    "a11y": {
      "hasPlant": string;
      "canBuild": string;
      "locked": string;
    };
    "stage": {
      "running": string;
      "canBuild": string;
      "locked": string;
    };
    "listPrice": string;
    "perUnit": string;
    "shiftCost": string;
    "crewIncluded": (n: number) => string;
    "invest": {
      "overline": string;
      "threshold": string;
      "thresholdShort": string;
      "buy": string;
      "built": string;
      "unlockAt": (n: number, sold: number) => string;
    };
    "cashNeeded": (amount: string) => string;
    "line": {
      "overline": string;
      "inProduction": (n: number) => string;
      "ready": string;
      "technology": (n: number) => string;
      "storage": string;
      "batchTime": string;
      "needService": (max: number) => string;
      "storageFull": string;
      "produce": (n: number) => string;
      "started": string;
    };
    "wholesale": {
      "overline": string;
      "perUnit": (price: string) => string;
      "demand": string;
      "sell": (n: number) => string;
      "nothing": string;
      "done": string;
      "demandFilled": string;
      "noStock": string;
    };
    "tech": {
      "overline": string;
      "wearTitle": (n: number, max: number) => string;
      "wear": string;
      "note": string;
      "service": string;
      "serviceDone": string;
      "noServiceWhileRunning": string;
      "freshlyServiced": string;
      "upgrade": string;
      "upgradeSub": (cost: string) => string;
      "upgradeDone": string;
      "noUpgradeWhileRunning": string;
      "max": string;
    };
  };
  "common": {
    "cashNeeded": (amount: string) => string;
    "maxLevel": string;
  };
  "urun": {
    "overline": string;
    "wholesalePrice": (price: string) => string;
    "openOrder": (n: number) => string;
    "why": string;
    "check": {
      "lineBusy": (time: string) => string;
      "lineFree": string;
      "lineBusyDetail": string;
      "lineFreeDetail": string;
      "watch": string;
      "machine": string;
      "machineDetail": (level: number, max: number) => string;
      "crew": string;
      "crewDetail": (workers: number, lots: number, need: number) => string;
      "staff": string;
      "material": string;
      "materialOk": (n: number) => string;
      "materialMissing": (list: string) => string;
      "buyMaterial": string;
      "energy": string;
      "energyDetail": (amount: string) => string;
      "sell": string;
    };
    "batch": {
      "overline": string;
      "label": string;
      "format": (n: number) => string;
      "info": (size: number, level: number, max: number) => string;
    };
    "result": {
      "overline": string;
      "profit": (amount: string) => string;
      "material": (boards: number, board: string, kits: number) => string;
      "energy": string;
      "freight": string;
      "revenue": (units: number, price: string) => string;
      "time": string;
      "perUnit": string;
    };
    "conditions": {
      "next": string;
      "title": string;
      "ready": string;
      "running": string;
      "missing": string;
    };
    "queue": {
      "overline": string;
      "title": (n: number, product: string) => string;
      "progress": string;
      "note": string;
    };
    "start": (units: number, product: string) => string;
    "started": string;
    "premium": {
      "label": string;
      "hint": (value: string) => string;
    };
    "stars": (stars: string) => string;
    "starsHint": string;
  };
  "fabrikam": {
    "title": string;
    "line": {
      "overline": string;
      "seatsFull": (workers: number, n: number) => string;
      "seat": (n: number) => string;
      "seatOn": (seat: string) => string;
      "seatOff": (seat: string) => string;
      "onLine": string;
      "empty": string;
      "note": string;
      "busy": string;
      "assign": string;
      "noIdle": string;
      "seatsAllFull": string;
      "unassign": string;
      "noWorkers": string;
    };
    "staff": {
      "overline": string;
      "title": (n: number, max: number) => string;
      "idle": string;
      "dailyWage": string;
      "perPerson": (amount: string) => string;
      "hire": string;
      "hireSub": (amount: string) => string;
      "hired": string;
      "maxStaff": (max: number) => string;
      "firstWage": (amount: string) => string;
      "fire": string;
      "fireLocked": string;
      "wageNote": (amount: string) => string;
    };
    "machine": {
      "overline": string;
      "title": (level: number) => string;
      "levelOf": (level: number, max: number) => string;
      "seats": string;
      "batches": string;
      "batchTime": string;
      "noCrew": string;
      "savings": string;
      "upgrade": string;
      "upgraded": string;
      "needSavings": (price: string, saved: string) => string;
      "finance": string;
      "financeSub": (amount: string) => string;
    };
  };
  "liveops": {
    "banner": {
      "events": string;
      "announcements": string;
    };
    "kind": {
      "event": string;
      "campaign": string;
    };
    "special": string;
    "specialNote": string;
    "remaining": {
      "soon": string;
      "minutes": (m: number) => string;
      "hours": (h: number) => string;
      "hoursMin": (h: number, m: number) => string;
      "days": (d: number) => string;
      "daysHours": (d: number, h: number) => string;
    };
  };
};

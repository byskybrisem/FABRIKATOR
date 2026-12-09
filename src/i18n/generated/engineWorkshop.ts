// OTOMATİK ÜRETİLDİ: `npm run i18n:types engineWorkshop` (scripts/i18n/gen-types.mjs). Elle düzenleme.
// Kaynak: src/i18n/locales/tr/engineWorkshop.json ve _params*.json.

export type EngineWorkshopStrings = {
  "store": {
    "previousUnreadable": string;
    "workshopMissing": string;
    "workshopRevisionMismatch": string;
    "noRecoverable": string;
    "backupMissingLast": string;
    "ledgerMismatch": string;
    "purchaseRewardOnly": string;
    "alreadyProcessed": string;
    "invalidTxId": string;
    "mirrorFailed": string;
    "workshopChanged": string;
  };
  "selection": {
    "faultyLines": (line: string, n: number) => string;
    "status": {
      "running": (value: number) => string;
      "broken": string;
      "blockedCrew": string;
      "blockedMaterial": string;
      "ready": string;
    };
    "labels": {
      "status": string;
      "level": string;
      "crew": string;
      "currentJob": string;
      "onBelt": string;
      "task": string;
      "line": string;
      "wear": string;
      "technology": string;
      "stock": string;
      "from": string;
      "unlock": string;
    };
    "machine": {
      "title": string;
    };
    "belt": {
      "benchTitle": string;
      "beltTitle": string;
      "flowing": (value: number) => string;
      "stalled": string;
      "empty": string;
    };
    "worker": {
      "title": (n: number) => string;
      "onLine": string;
      "onBreak": string;
      "producing": string;
      "waiting": string;
    };
    "raw": {
      "title": string;
    };
    "storage": {
      "title": string;
      "qty": (n: number) => string;
      "qtyReserved": (n: number, reserved: number) => string;
    };
    "plant": {
      "noRecord": string;
      "broken": string;
      "batchDone": string;
      "running": (value: number) => string;
      "readyWorn": string;
      "ready": string;
      "fallbackTitle": (id: string) => string;
      "unitFallback": string;
    };
    "plot": {
      "title": (name: string) => string;
      "available": string;
      "availableFrom": string;
      "locked": string;
      "unlockProgress": (sold: number, need: number) => string;
    };
    "factory": {
      "title": string;
    };
  };
  "consent": {
    "loanBody": (amount: string, interest: string, total: string, days: number) => string;
    "cancel": string;
    "confirm": string;
  };
  "exchange": {
    "issuers": {
      "pine": {
        "name": string;
        "sector": string;
      };
      "loom": {
        "name": string;
        "sector": string;
      };
      "forge": {
        "name": string;
        "sector": string;
      };
    };
    "portfolioUnreadable": string;
    "ledgerInconsistent": string;
  };
  "safeReason": {
    "unknown": string;
    "email": string;
    "path": string;
    "id": string;
    "number": string;
  };
  "buildInfo": {
    "format": (version: string, build: string, commit: string) => string;
  };
  "prefs": {
    "notReady": string;
  };
  "notifications": {
    "productFallback": string;
    "buildFallback": string;
  };
};

// OTOMATİK ÜRETİLDİ: `npm run i18n:types engineProduction` (scripts/i18n/gen-types.mjs). Elle düzenleme.
// Kaynak: src/i18n/locales/tr/engineProduction.json ve _params*.json.

export type EngineProductionStrings = {
  "modules": {
    "speed": {
      "name": string;
      "effect": string;
    };
    "size": {
      "name": string;
      "effect": string;
    };
    "power": {
      "name": string;
      "effect": string;
    };
    "yield": {
      "name": string;
      "effect": string;
    };
    "quality": {
      "name": string;
      "effect": string;
    };
    "care": {
      "name": string;
      "effect": string;
    };
  };
  "suppliers": {
    "yerel": {
      "name": string;
      "note": string;
    };
    "bolge": {
      "name": string;
      "note": string;
    };
    "ithal": {
      "name": string;
      "note": string;
    };
  };
  "block": {
    "branchFactory": (branch: string) => string;
    "branchExp": (branch: string, need: number, have: number) => string;
    "pickMachine": string;
    "noRoom": string;
    "cashMachine": string;
    "tierMax": string;
    "tierRuns": (level: number, need: number, have: number) => string;
  };
  "take": {
    "short": (item: string) => string;
    "noNetDepot": string;
  };
  "quote": {
    "notSold": (supplier: string) => string;
    "minQty": (supplier: string, min: number) => string;
    "maxQty": string;
  };
  "plan": {
    "notProduced": string;
    "pickLine": (machine: string) => string;
    "tierNeeded": (tier: number) => string;
    "maxLots": (n: number) => string;
    "queueFull": (n: number) => string;
    "needsMaintenance": string;
    "missing": (item: string, qty: number, unit: string) => string;
    "noRoom": string;
    "cashEnergy": string;
  };
  "fix": {
    "makeOrBuy": string;
    "buy": string;
    "upgradeLine": string;
    "seeLines": string;
    "doMaintenance": string;
    "growDepot": string;
    "sell": string;
    "industry": string;
    "buildLine": string;
  };
  "status": {
    "raw": string;
    "legacy": string;
    "factoryNeeded": (branch: string) => string;
    "buildLine": (machine: string) => string;
    "tierLow": (machine: string, tier: number) => string;
    "busy": string;
    "ready": string;
  };
  "cmd": {
    "lineNotFound": string;
    "upgradeQueue": string;
    "upgradeNo": string;
    "upgradeCash": string;
    "maintState": string;
    "maintCash": string;
    "pickProduct": string;
    "cannotStart": string;
    "cancelStarted": string;
    "pickSupplier": string;
    "maxDeliveries": (n: number) => string;
    "noRoomBuy": string;
    "supplyCash": string;
    "notSoldHere": string;
    "sellShort": string;
    "depotMax": string;
    "depotCash": string;
  };
  "validate": {
    "inconsistent": string;
  };
  "activities": {
    "audit": {
      "doneToday": string;
      "noAreas": string;
      "noActive": string;
      "areaNotAuditable": string;
      "areaDone": string;
      "noPoints": string;
      "findingHidden": string;
      "findingDetailed": string;
      "badDecision": string;
      "decided": string;
      "noActions": string;
      "noBudget": string;
      "cashFix": string;
    };
    "fair": {
      "badDesign": string;
      "pointLimit": string;
      "durability": string;
      "noCategory": string;
      "fairClosedThis": string;
      "fairClosed": string;
      "alreadyEntered": string;
      "cashBudget": string;
    };
    "market": {
      "listingInvalid": string;
      "alreadyInspected": string;
      "cashInspect": string;
      "notBuyable": string;
      "alreadyBought": string;
      "noVoucher": string;
      "voucherGrade": string;
      "auctionOver": string;
      "alreadyLeader": string;
      "noAuction": string;
      "cashBid": string;
      "noPendingAuction": string;
    };
    "state": {
      "inconsistent": string;
    };
  };
  "rivals": {
    "used": {
      "0": string;
      "1": string;
      "2": string;
      "3": string;
      "4": string;
      "5": string;
    };
    "fair": {
      "0": string;
      "1": string;
      "2": string;
      "3": string;
      "4": string;
      "5": string;
    };
  };
};

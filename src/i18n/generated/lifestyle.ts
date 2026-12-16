// OTOMATİK ÜRETİLDİ: `npm run i18n:types lifestyle` (scripts/i18n/gen-types.mjs). Elle düzenleme.
// Kaynak: src/i18n/locales/tr/lifestyle.json ve _params*.json.

export type LifestyleStrings = {
  "title": string;
  "overline": string;
  "linkHint": string;
  "linkLevel": (title: string, points: number) => string;
  "hero": {
    "overline": string;
    "points": (points: number) => string;
    "toNext": (n: number, title: string) => string;
    "max": string;
    "perk": (pct: number) => string;
    "perkNone": string;
    "value": string;
    "rent": string;
    "owned": string;
  };
  "levels": {
    "0": string;
    "1": string;
    "2": string;
    "3": string;
    "4": string;
    "5": string;
  };
  "kinds": {
    "car": string;
    "watch": string;
    "house": string;
  };
  "collection": {
    "title": string;
    "hint": string;
    "emptyTitle": string;
    "emptyText": string;
  };
  "card": {
    "points": (n: number) => string;
    "rent": (amount: string) => string;
    "resale": (amount: string) => string;
    "buy": string;
    "sell": string;
    "owned": string;
    "short": (amount: string) => string;
    "tier": (n: number) => string;
  };
  "confirm": {
    "buyTitle": (name: string) => string;
    "buyBody": (price: string, points: number) => string;
    "buyRent": (amount: string) => string;
    "sellTitle": (name: string) => string;
    "sellBody": (back: string, loss: string) => string;
    "yes": string;
    "cancel": string;
  };
  "done": {
    "bought": (name: string) => string;
    "sold": (name: string, amount: string) => string;
  };
  "how": string;
  "items": {
    "car1": {
      "name": string;
      "line": string;
    };
    "car2": {
      "name": string;
      "line": string;
    };
    "car3": {
      "name": string;
      "line": string;
    };
    "car4": {
      "name": string;
      "line": string;
    };
    "car5": {
      "name": string;
      "line": string;
    };
    "watch1": {
      "name": string;
      "line": string;
    };
    "watch2": {
      "name": string;
      "line": string;
    };
    "watch3": {
      "name": string;
      "line": string;
    };
    "watch4": {
      "name": string;
      "line": string;
    };
    "watch5": {
      "name": string;
      "line": string;
    };
    "house1": {
      "name": string;
      "line": string;
    };
    "house2": {
      "name": string;
      "line": string;
    };
    "house3": {
      "name": string;
      "line": string;
    };
    "house4": {
      "name": string;
      "line": string;
    };
    "house5": {
      "name": string;
      "line": string;
    };
  };
  "errors": {
    "unknown": string;
    "owned": string;
    "notOwned": string;
    "funds": string;
  };
};

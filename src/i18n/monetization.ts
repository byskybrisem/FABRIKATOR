// Metinler locales/<dil>/monetization.json içindedir. Tipler: npm run i18n:types monetization.
import { strings } from "./strings.ts";
import type { MonetizationStrings } from "./generated/monetization.ts";

export const monetization = strings<MonetizationStrings>("monetization");

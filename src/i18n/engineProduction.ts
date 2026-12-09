// Metinler locales/<dil>/engineProduction.json içindedir. Tipler: npm run i18n:types engineProduction.
import { strings } from "./strings.ts";
import type { EngineProductionStrings } from "./generated/engineProduction.ts";

export const engineProduction = strings<EngineProductionStrings>("engineProduction");

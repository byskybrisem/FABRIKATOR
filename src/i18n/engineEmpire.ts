// Metinler locales/<dil>/engineEmpire.json içindedir. Tipler: npm run i18n:types engineEmpire.
import { strings } from "./strings.ts";
import type { EngineEmpireStrings } from "./generated/engineEmpire.ts";

export const engineEmpire = strings<EngineEmpireStrings>("engineEmpire");

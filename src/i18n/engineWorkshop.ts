// Metinler locales/<dil>/engineWorkshop.json içindedir. Tipler: npm run i18n:types engineWorkshop.
import { strings } from "./strings.ts";
import type { EngineWorkshopStrings } from "./generated/engineWorkshop.ts";

export const engineWorkshop = strings<EngineWorkshopStrings>("engineWorkshop");

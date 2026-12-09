// Metinler locales/<dil>/names.json içindedir. Tipler: npm run i18n:types names.
import { strings } from "./strings.ts";
import type { NamesStrings } from "./generated/names.ts";

export const names = strings<NamesStrings>("names");

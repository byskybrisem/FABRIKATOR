// Metinler locales/<dil>/namesCorp.json içindedir. Tipler: npm run i18n:types namesCorp.
import { strings } from "./strings.ts";
import type { NamesCorpStrings } from "./generated/namesCorp.ts";

export const namesCorp = strings<NamesCorpStrings>("namesCorp");

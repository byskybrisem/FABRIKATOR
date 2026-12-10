// Metinler locales/<dil>/shell.json içindedir. Tipler: npm run i18n:types shell.
import { strings } from "./strings.ts";
import type { ShellStrings } from "./generated/shell.ts";

export const shell = strings<ShellStrings>("shell");

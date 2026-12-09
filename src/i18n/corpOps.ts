// Kurumsal operasyon (tesis, arazi, enerji, ekonomi) metinleri. Metinler locales/<dil>/corpOps.json içindedir.
import { strings } from "./strings.ts";
import type { CorpOpsStrings } from "./generated/corpOps.ts";

export const corpOps = strings<CorpOpsStrings>("corpOps");

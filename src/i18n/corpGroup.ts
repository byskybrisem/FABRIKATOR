// Kurumsal grup (holding, rakipler, ticaret, yatırım) metinleri. Metinler locales/<dil>/corpGroup.json içindedir.
import { strings } from "./strings.ts";
import type { CorpGroupStrings } from "./strings.generated.ts";

export const corpGroup = strings<CorpGroupStrings>("corpGroup");

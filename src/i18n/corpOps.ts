// Kurumsal operasyon (tesis, arazi, enerji, ekonomi) metinleri. Metinler locales/<dil>/corpOps.json içindedir.
import { strings } from "./strings.ts";
import type { CorpOpsStrings } from "./generated/corpOps.ts";
import type { TierReq } from "../empire/data.ts";

/** Derleme zamanı denetimi: kademe şartı etiketleri `TierReq` anahtarlarıyla birebir aynı olmalı (eksik ya da fazla etiket derlemeyi bozar). */
type SameKeys<A, B> = [keyof A] extends [keyof B] ? ([keyof B] extends [keyof A] ? true : never) : never;
export const reqLabelsCoverTierReq: SameKeys<CorpOpsStrings["req"], TierReq> = true;

export const corpOps = strings<CorpOpsStrings>("corpOps");

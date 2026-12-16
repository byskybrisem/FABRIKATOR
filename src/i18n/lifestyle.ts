// Lüks Yaşam (araba, saat, ev koleksiyonu) metinleri. Metinler locales/<dil>/lifestyle.json içindedir.
import { strings } from "./strings.ts";
import type { LifestyleStrings } from "./generated/lifestyle.ts";

export const lifestyle = strings<LifestyleStrings>("lifestyle");

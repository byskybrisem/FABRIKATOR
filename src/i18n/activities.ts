// Etkinlik merkezi (ikinci el pazar, fuar, denetim) metinleri. Metinler locales/<dil>/activities.json içindedir.
import { strings } from "./strings.ts";
import type { ActivitiesStrings } from "./strings.generated.ts";

export const activities = strings<ActivitiesStrings>("activities");

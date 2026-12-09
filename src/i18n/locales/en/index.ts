// İngilizce çeviri paketi. Anahtarlar tr ile aynı olmalı (tests/i18n.test.mjs denetler).
import common from "./common.json" with { type: "json" };
import ui from "./ui.json" with { type: "json" };
import activities from "./activities.json" with { type: "json" };
import corpGroup from "./corpGroup.json" with { type: "json" };
import corpOps from "./corpOps.json" with { type: "json" };

export const resources = { common, ui, activities, corpGroup, corpOps };

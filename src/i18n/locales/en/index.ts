// İngilizce çeviri paketi. Anahtarlar tr ile aynı olmalı (tests/i18n.test.mjs denetler).
import common from "./common.json" with { type: "json" };
import ui from "./ui.json" with { type: "json" };
import activities from "./activities.json" with { type: "json" };
import corpGroup from "./corpGroup.json" with { type: "json" };
import corpOps from "./corpOps.json" with { type: "json" };
import screensA from "./screensA.json" with { type: "json" };
import screensB from "./screensB.json" with { type: "json" };
import engineWorkshop from "./engineWorkshop.json" with { type: "json" };
import engineEmpire from "./engineEmpire.json" with { type: "json" };
import engineProduction from "./engineProduction.json" with { type: "json" };
import monetization from "./monetization.json" with { type: "json" };
import names from "./names.json" with { type: "json" };
import shell from "./shell.json" with { type: "json" };
import namesCorp from "./namesCorp.json" with { type: "json" };
import lifestyle from "./lifestyle.json" with { type: "json" };

export const resources = { common, ui, activities, corpGroup, corpOps, screensA, screensB, engineWorkshop, engineEmpire, engineProduction, monetization, names, shell, namesCorp, lifestyle };

// Türkçe (kaynak dil) çeviri paketi. Yeni ad alanı: JSON dosyası ekle, aşağıya bir satır yaz.
// `params`: parametreli iletilerin argüman sırası ve türü (yalnız kaynak dilde; çevirmen dokunmaz).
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
import params_base from "./_params.json" with { type: "json" };
import params_screensA from "./_params.screensA.json" with { type: "json" };
import params_screensB from "./_params.screensB.json" with { type: "json" };
import params_engineWorkshop from "./_params.engineWorkshop.json" with { type: "json" };
import params_engineEmpire from "./_params.engineEmpire.json" with { type: "json" };
import params_engineProduction from "./_params.engineProduction.json" with { type: "json" };
import params_monetization from "./_params.monetization.json" with { type: "json" };
import params_names from "./_params.names.json" with { type: "json" };
import params_shell from "./_params.shell.json" with { type: "json" };
import params_namesCorp from "./_params.namesCorp.json" with { type: "json" };
import params_lifestyle from "./_params.lifestyle.json" with { type: "json" };

export const resources = { common, ui, activities, corpGroup, corpOps, screensA, screensB, engineWorkshop, engineEmpire, engineProduction, monetization, names, shell, namesCorp, lifestyle };
export const params: Record<string, string[]> = { ...params_base, ...params_screensA, ...params_screensB, ...params_engineWorkshop, ...params_engineEmpire, ...params_engineProduction, ...params_monetization, ...params_names, ...params_shell, ...params_namesCorp, ...params_lifestyle };

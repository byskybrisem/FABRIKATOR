// Türkçe (kaynak dil) çeviri paketi. Yeni ad alanı: JSON dosyası ekle, aşağıya bir satır yaz.
// `params`: parametreli iletilerin argüman sırası ve türü (yalnız kaynak dilde; çevirmen dokunmaz).
import common from "./common.json" with { type: "json" };
import ui from "./ui.json" with { type: "json" };
import activities from "./activities.json" with { type: "json" };
import corpGroup from "./corpGroup.json" with { type: "json" };
import corpOps from "./corpOps.json" with { type: "json" };
import params from "./_params.json" with { type: "json" };

export const resources = { common, ui, activities, corpGroup, corpOps };
export { params };

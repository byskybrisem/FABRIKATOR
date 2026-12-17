// Ürün modelleri kaydı: kimlik -> parça listesi. Katalog yalnız okunur
// (aşama ve renk için); ekonomi fonksiyonu çağrılmaz.
import { items } from "../../../production/catalog.ts";
import { MODELS as automotive } from "./automotive.ts";
import { MODELS as building } from "./building.ts";
import { MODELS as electronics } from "./electronics.ts";
import { MODELS as fashion } from "./fashion.ts";
import { MODELS as food } from "./food.ts";
import { MODELS as furniture } from "./furniture.ts";
import { paletteFromColor, withStage, type ModelFn, type PartSpec, type Stage } from "./kit.ts";
import { MODELS as metal } from "./metal.ts";
import { MODELS as plastics } from "./plastics.ts";
import { MODELS as textile } from "./textile.ts";

export const PRODUCT_MODELS: Record<string, ModelFn> = {
  ...furniture,
  ...textile,
  ...plastics,
  ...food,
  ...fashion,
  ...metal,
  ...building,
  ...electronics,
  ...automotive,
};

let usedAsInput: Set<string> | null = null;
/** Aşama: hammadde (kind raw) -> raw; başka bir tarifin girdisi -> semi; diğerleri -> final. */
export function stageOf(id: string): Stage {
  if (!usedAsInput) {
    usedAsInput = new Set();
    for (const it of Object.values(items)) if (it.recipe) for (const i of it.recipe.inputs) usedAsInput.add(i.item);
  }
  if (Object.hasOwn(items, id) && items[id].kind === "raw") return "raw";
  return usedAsInput.has(id) ? "semi" : "final";
}

const CACHE = new Map<string, PartSpec[]>();
/** Aşama tabanı eklenmiş son parça listesi; modeli olmayan kimlik için boş dizi. */
export function productParts(id: string): PartSpec[] {
  const hit = CACHE.get(id);
  if (hit) return hit;
  if (!Object.hasOwn(PRODUCT_MODELS, id) || !Object.hasOwn(items, id)) return [];
  const parts = withStage(stageOf(id), PRODUCT_MODELS[id](paletteFromColor(items[id].color, id)));
  CACHE.set(id, parts);
  return parts;
}

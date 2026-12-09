// Oyun kataloğu kimlikleri: uzaktan yapılandırmadaki ürün/hammadde/makine kimlikleri bunlara karşı doğrulanır.
import { items, machineIds } from "../production/catalog.ts";
import { sectorIds } from "../industry.ts";
import type { Catalog } from "./schema.ts";

let cached: Required<Catalog> | undefined;
/** Ürün: ağ + atölye + sanayi ürünleri (özel sipariş ve fiyat hedefleri). Hammadde: ham maddeler + atölye malzemeleri. Makine: hat makineleri + sanayi fabrikaları. */
export function gameCatalog(): Required<Catalog> {
  if (cached) return cached;
  const all = Object.keys(items);
  cached = {
    items: new Set(all),
    raws: new Set(all.filter((id) => items[id].kind === "raw" || items[id].store === "material")),
    machines: new Set<string>([...machineIds, ...sectorIds]),
  };
  return cached;
}

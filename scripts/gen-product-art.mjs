// assets/products/net/*.png dosyalarından src/design/productArt.ts kaydını üretir.
// Metro statik `require` ister; kimlikler dosya adından gelir (sıralı, deterministik).
// Kullanım: node scripts/gen-product-art.mjs
import { readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const ids = readdirSync(join(root, "assets/products/net"))
  .filter((f) => f.endsWith(".png"))
  .map((f) => f.slice(0, -4))
  .sort();
const body = ids.map((id) => `  ${JSON.stringify(id)}: require("../../assets/products/net/${id}.png"),`).join("\n");
writeFileSync(
  join(root, "src/design/productArt.ts"),
  `// Otomatik üretildi: node scripts/gen-product-art.mjs (elle düzenleme). Üretim ağı ürün ve ham madde\n// görselleri, oyunun kendi 3B prefablarından (scene-harness/thumbs.ts) çizildi.\nimport type { ImageSourcePropType } from "react-native";\n\nexport const NET_ART: Record<string, ImageSourcePropType> = {\n${body}\n};\n`,
);
console.log(ids.length + " görsel kaydedildi");

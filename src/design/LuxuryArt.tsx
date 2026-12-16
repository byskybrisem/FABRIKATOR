// Lüks Yaşam ürün çizimi: src/design/luxuryArt.ts içindeki SVG metnini çizer.
import { memo, useMemo } from "react";
import { SvgXml } from "react-native-svg";
import { luxuryArtXml, type LuxArtId } from "./luxuryArt";

export const LuxuryArt = memo(function LuxuryArt({
  id,
  prefix,
  backdrop = true,
}: {
  id: LuxArtId;
  /** Aynı ekranda aynı ürünün ikinci çizimi için ayrı degrade kimliği. */
  prefix?: string;
  backdrop?: boolean;
}) {
  const xml = useMemo(() => luxuryArtXml(id, { backdrop, prefix: prefix ?? id }), [id, backdrop, prefix]);
  return <SvgXml xml={xml} width="100%" height="100%" />;
});

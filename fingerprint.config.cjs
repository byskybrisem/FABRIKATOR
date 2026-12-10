// @expo/fingerprint yapılandırması: runtimeVersion politikası "appVersion"; bu dosya YALNIZ OTA ön kontrolündeki
// native-uyum korumasında kullanılır (scripts/ota-preflight.mjs, docs/liveops/OTA.md).
// Build'e göre DEĞİŞEN, native'i etkilemeyen kaynaklar parmak izinden çıkarılır; aksi halde her commit farklı hash üretir.
//  - ExpoConfigExtraSection: extra.build.commit (CI damgası) her build'de değişir; extra güncelleme manifestinden okunur.
//  - EasJson: eas.json'daki kanal/env/profil alanları native projeyi değiştirmez.
const { SourceSkips } = require("@expo/fingerprint");

/** @type {import('@expo/fingerprint').Config} */
module.exports = {
  sourceSkips: SourceSkips.ExpoConfigExtraSection | SourceSkips.EasJson,
};

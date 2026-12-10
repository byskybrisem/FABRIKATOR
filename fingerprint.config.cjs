// @expo/fingerprint yapılandırması (runtimeVersion politikası "fingerprint"; docs/liveops/OTA.md).
// Yalnız native uyumu etkilemeyen, build'e göre DEĞİŞEN kaynaklar parmak izinden çıkarılır; aksi halde her commit/kanal
// farklı runtimeVersion üretir ve hiçbir OTA güncellemesi uygulanamaz.
//  - ExpoConfigExtraSection: extra.build.commit (CI damgası) her build'de değişir; extra güncelleme manifestinden okunur.
//  - EasJson: eas.json'daki kanal/env/profil alanları native projeyi değiştirmez.
//  - PackageJsonAndroidAndIosScriptsIfNotContainRun: Expo prebuild varsayılan iOS/Android komutlarını yeniden yazar.
const { SourceSkips } = require("@expo/fingerprint");

/** @type {import('@expo/fingerprint').Config} */
module.exports = {
  sourceSkips: SourceSkips.ExpoConfigExtraSection |
    SourceSkips.EasJson |
    SourceSkips.PackageJsonAndroidAndIosScriptsIfNotContainRun,
};

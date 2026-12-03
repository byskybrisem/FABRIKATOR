// Dinamik Expo yapılandırması: app.json'u DEĞİŞTİRMEDEN alır; yalnız ortamda GERÇEK AdMob uygulama
// kimlikleri varsa react-native-google-mobile-ads eklentisine yazar. Yoksa app.json'daki Google'ın
// resmi TEST uygulama kimlikleri kalır. Gerçek kimlikler repoya yazılmaz (EAS ortam değişkeni):
//   ADMOB_IOS_APP_ID=ca-app-pub-XXXXXXXXXXXXXXXX~NNNNNNNNNN
//   ADMOB_ANDROID_APP_ID=ca-app-pub-XXXXXXXXXXXXXXXX~NNNNNNNNNN
// Ayrıntı: docs/monetization/ADMOB_SETUP.md
const PLUGIN = "react-native-google-mobile-ads";
const APP_ID = /^ca-app-pub-\d{16}~\d{10}$/;

/** Ortamdaki değer geçerli bir AdMob uygulama kimliğiyse onu, yoksa undefined döner. */
const pick = (env, name) => {
  const v = env[name]?.trim();
  if (!v) return undefined;
  if (!APP_ID.test(v)) {
    console.warn("[app.config] " + name + " geçersiz biçimde; yok sayıldı (beklenen ca-app-pub-<16 hane>~<10 hane>).");
    return undefined;
  }
  return v;
};

export function withAdMobIds(config, env = process.env) {
  const iosAppId = pick(env, "ADMOB_IOS_APP_ID");
  const androidAppId = pick(env, "ADMOB_ANDROID_APP_ID");
  if (!iosAppId && !androidAppId) return config;
  const plugins = (config.plugins ?? []).map((entry) => {
    if (!Array.isArray(entry) || entry[0] !== PLUGIN) return entry;
    return [PLUGIN, { ...entry[1], ...(iosAppId ? { iosAppId } : {}), ...(androidAppId ? { androidAppId } : {}) }];
  });
  return { ...config, plugins };
}

export default ({ config }) => withAdMobIds(config);

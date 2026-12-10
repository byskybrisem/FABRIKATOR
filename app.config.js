// Dinamik Expo yapılandırması: app.json'u DEĞİŞTİRMEDEN alır; yalnız ortamda GERÇEK AdMob uygulama
// kimlikleri varsa react-native-google-mobile-ads eklentisine yazar. Yoksa app.json'daki Google'ın
// resmi TEST uygulama kimlikleri kalır. Gerçek kimlikler repoya yazılmaz (EAS ortam değişkeni):
//   ADMOB_IOS_APP_ID=ca-app-pub-XXXXXXXXXXXXXXXX~NNNNNNNNNN
//   ADMOB_ANDROID_APP_ID=ca-app-pub-XXXXXXXXXXXXXXXX~NNNNNNNNNN
// Ayrıntı: docs/monetization/ADMOB_SETUP.md
import { readFileSync } from "node:fs";
import { join } from "node:path";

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

const SHA = /^[0-9a-f]{40}$/;

/**
 * Sürüm bilgisi için commit SHA'sı: CI'ın build'den önce yazdığı `build-info.stamp.json` (EAS arşivi
 * çalışma dizinini kopyalar, .git işçiye gitmez) veya EAS'ın kendi ortam değişkeni. Yoksa yapılandırma
 * AYNEN döner (yerel geliştirme). Değer `Constants.expoConfig.extra.build.commit` olarak uygulamaya girer.
 */
export function withBuildInfo(config, env = process.env, read = readStamp) {
  const stamped = read();
  const sha = [stamped, env.EAS_BUILD_GIT_COMMIT_HASH].map((v) => (typeof v === "string" ? v.trim().toLowerCase() : "")).find((v) => SHA.test(v));
  if (!sha) return config;
  return { ...config, extra: { ...(config.extra ?? {}), build: { commit: sha } } };
}

function readStamp() {
  try {
    const file = join(process.cwd(), "build-info.stamp.json");
    return JSON.parse(readFileSync(file, "utf8")).commit;
  } catch {
    return undefined;
  }
}

const CHANNELS = ["staging", "testflight", "production"];

/** @expo/fingerprint yapılandırmayı kendi alt sürecinde yükler; kanal başlığı OTA ön kontrolündeki native parmak izine GİRMEMELİ (runtime artık app version; zararsız koruma). */
const fingerprintRun = (argv) => argv.some((a) => /[\\/]@expo[\\/]fingerprint[\\/]/.test(String(a)));

/**
 * OTA kanalı (EAS Update). EAS'ın kendi build'inde kanalı eas.json `channel` alanı gömer. EAS DIŞI/yerel build'de
 * (ör. ios-appstore-local.yml) kanal EXPO_UPDATES_CHANNEL ortam değişkeniyle `updates.requestHeaders["expo-channel-name"]`
 * olarak gömülür (eas.json `env` değerleri yerel build'de de ortama girer). Değişken yoksa/geçersizse yapılandırma AYNEN
 * döner (eski build davranışı değişmez). Ayrıntı: docs/liveops/OTA.md
 */
export function withUpdatesChannel(config, env = process.env, argv = process.argv) {
  const channel = env.EXPO_UPDATES_CHANNEL?.trim();
  if (!channel || fingerprintRun(argv)) return config;
  if (!CHANNELS.includes(channel)) {
    console.warn("[app.config] EXPO_UPDATES_CHANNEL geçersiz (" + CHANNELS.join("|") + "); yok sayıldı.");
    return config;
  }
  const updates = config.updates ?? {};
  return { ...config, updates: { ...updates, requestHeaders: { ...(updates.requestHeaders ?? {}), "expo-channel-name": channel } } };
}

export default ({ config }) => withUpdatesChannel(withBuildInfo(withAdMobIds(config)));

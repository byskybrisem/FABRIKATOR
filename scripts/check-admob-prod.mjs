#!/usr/bin/env node
// Üretim/TestFlight derlemelerinde Google TEST AdMob kimliği bulunursa derlemeyi engeller.
// iOS: ADMOB_IOS_APP_ID ve EXPO_PUBLIC_ADMOB_IOS_REWARDED gerçek olmalı; çözülen app.json eklenti kimliği test olmamalı;
// EXPO_PUBLIC_ADMOB_FORCE_TEST üretim profillerinde yok. (Çalışma zamanında TestFlight zaten StoreKit ortamından test reklamı alır.)
// Android bu görevin dışındadır: yalnız uyarı verilir.
import { readFileSync } from "node:fs";
import { withAdMobIds } from "../app.config.js";

const TEST_PUBLISHER = "ca-app-pub-3940256099942544";
const APP_ID = /^ca-app-pub-\d{16}~\d{10}$/;
const UNIT_ID = /^ca-app-pub-\d{16}\/\d{10}$/;
const PROFILES = ["production", "production-local-creds", "testflight", "testflight-local-creds"];

export function check(eas, app) {
  const errors = [];
  const warnings = [];
  for (const name of PROFILES) {
    const p = eas.build?.[name];
    if (!p) continue;
    const env = { ...(eas.build.production?.env ?? {}), ...(p.env ?? {}) };
    const where = `eas.json build.${name}`;
    const appId = env.ADMOB_IOS_APP_ID;
    const unit = env.EXPO_PUBLIC_ADMOB_IOS_REWARDED;
    if (!appId || !APP_ID.test(appId)) errors.push(`${where}: ADMOB_IOS_APP_ID eksik veya biçimi geçersiz`);
    else if (appId.startsWith(TEST_PUBLISHER)) errors.push(`${where}: ADMOB_IOS_APP_ID Google test kimliği`);
    if (!unit || !UNIT_ID.test(unit)) errors.push(`${where}: EXPO_PUBLIC_ADMOB_IOS_REWARDED eksik veya biçimi geçersiz`);
    else if (unit.startsWith(TEST_PUBLISHER)) errors.push(`${where}: ödüllü birim Google test kimliği`);
    if (env.EXPO_PUBLIC_ADMOB_FORCE_TEST === "1") errors.push(`${where}: EXPO_PUBLIC_ADMOB_FORCE_TEST=1 (test reklamı zorlanıyor)`);
    // Çözülen yapılandırma: env, app.json eklentisindeki test kimliğini gerçekle değiştirmeli.
    const out = withAdMobIds(app.expo ? { ...app.expo, plugins: app.expo.plugins } : app, env);
    const plugin = (out.plugins ?? []).find((e) => Array.isArray(e) && e[0] === "react-native-google-mobile-ads");
    const resolved = plugin?.[1]?.iosAppId;
    if (!resolved) errors.push(`${where}: çözülen iOS AdMob uygulama kimliği yok`);
    else if (resolved.startsWith(TEST_PUBLISHER)) errors.push(`${where}: çözülen iOS AdMob uygulama kimliği test kimliği`);
    if (plugin?.[1]?.androidAppId?.startsWith(TEST_PUBLISHER)) warnings.push(`${where}: Android AdMob kimliği test (kapsam dışı, iOS hedef)`);
  }
  return { errors, warnings };
}

if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) {
  const eas = JSON.parse(readFileSync(new URL("../eas.json", import.meta.url), "utf8"));
  const app = JSON.parse(readFileSync(new URL("../app.json", import.meta.url), "utf8"));
  const { errors, warnings } = check(eas, app);
  warnings.forEach((w) => console.warn("uyarı: " + w));
  if (errors.length) {
    errors.forEach((e) => console.error("HATA: " + e));
    process.exit(1);
  }
  console.log("AdMob üretim denetimi: temiz (test kimliği yok).");
}

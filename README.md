# Astro Kargo

Uzay istasyonunda akan kargoyu doğru renkteki gemilere toplatan özgün bir bulmaca oyunu (iOS, Expo + WebView).

- Oyun: `web/index.html` (tek dosya, canvas). Değişiklikten sonra `node scripts/build-html.mjs` ile `src/html.ts` üretilir.
- Deneme: `npm i --no-save @napi-rs/canvas` sonra `node tools/sim.mjs solve` (100 seviye botla) ve `node tools/sim.mjs shots /tmp/shots`.
- Simge ve açılış görseli: `node tools/icon.mjs`.
- iOS: bu dala push → GitHub macOS'ta derleme → TestFlight (`.github/workflows/astro-ios.yml`). Uygulama kaydı App Store Connect'te yoksa TestFlight adımı durur.
- iOS: yalnız kazanılan/kaybedilen turun sonunda, hazırsa ödülsüz tam ekran AdMob geçiş reklamı gösterilir. İki reklam arasında en az 3 tur ve 90 saniye gerekir. Reklam yoksa veya yüklenmemişse sonuç ekranı ve oynanış devam eder. Banner/ödül reklamı yoktur.
- Geliştirme ve TestFlight varsayılanında Google test reklamı kullanılır. Canlı App Store dağıtımı için mağaza ve AdMob uygulama onayı, varsa gerekli bölgesel izin mesajları ve App Privacy beyanları tamamlandıktan sonra, yalnız o dağıtım profilinde `EXPO_PUBLIC_ASTRO_LIVE_ADS=true` seçilir.

Bu dal FABRİKATÖR'den bağımsızdır, ana dala birleştirilmez.

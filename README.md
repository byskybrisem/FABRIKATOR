# Astro Kargo

Uzay istasyonunda akan kargoyu doğru renkteki gemilere toplatan özgün bir bulmaca oyunu (iOS, Expo + WebView).

- Oyun: `web/index.html` (tek dosya, canvas). Değişiklikten sonra `node scripts/build-html.mjs` ile `src/html.ts` üretilir.
- Deneme: `npm i --no-save @napi-rs/canvas` sonra `node tools/sim.mjs solve` (100 seviye botla) ve `node tools/sim.mjs shots /tmp/shots`.
- Simge ve açılış görseli: `node tools/icon.mjs`.
- iOS: bu dala push → GitHub macOS'ta derleme → TestFlight (`.github/workflows/astro-ios.yml`). Uygulama kaydı App Store Connect'te yoksa TestFlight adımı durur.
- Reklamlar şimdilik oyun içi TEST yer tutucusudur; gerçek AdMob bağlanınca `window.NATIVE_ADS` köprüsü kullanılacak.

Bu dal FABRİKATÖR'den bağımsızdır, ana dala birleştirilmez.

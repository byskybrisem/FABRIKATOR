# Ritim (iOS demo)

Fitness ve beslenme deneme uygulaması: `web/index.html` sayfası Expo + WebView içinde iPhone uygulaması olarak çalışır.
Bu dal FABRİKATÖR kodundan tamamen ayrıdır ve main'e birleştirilmez.

- Sayfayı değiştirdikten sonra: `node scripts/build-html.mjs` (src/html.ts'i günceller).
- Bu dala push → `.github/workflows/ritim-ios.yml`: EAS'te imzalı iOS build, ardından TestFlight'a yükleme. App Review'a gönderim yok.
- Paket kimliği: `com.lvstedy.ritim`. TestFlight adımı için App Store Connect'te bu kimlikle bir uygulama kaydı gerekir.

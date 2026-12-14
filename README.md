# Astro Kargo

Uzay istasyonunda akan kargoyu doğru renkteki gemilere toplatan özgün bir bulmaca oyunu (iOS, Expo + WebView).

- Oyun: `web/index.html` (tek dosya, canvas). Değişiklikten sonra `node scripts/build-html.mjs` ile `src/html.ts` üretilir.
- Deneme: `npm i --no-save @napi-rs/canvas` sonra `node tools/sim.mjs solve` (100 seviye botla) ve `node tools/sim.mjs shots /tmp/shots`.
- Simge ve açılış görseli: `node tools/icon.mjs`.
- iOS: bu dala push → GitHub macOS'ta derleme → TestFlight (`.github/workflows/astro-ios.yml`). Uygulama kaydı App Store Connect'te yoksa TestFlight adımı durur.
- iOS: yalnız kazanılan/kaybedilen turun sonunda, hazırsa ödülsüz tam ekran AdMob geçiş reklamı gösterilir. İki reklam arasında en az 3 tur ve 90 saniye gerekir. Reklam yoksa veya yüklenmemişse sonuç ekranı ve oynanış devam eder. Banner yoktur. Oyuncu isterse ödüllü reklam izler (kaybedince +1 rıhtımla devam, kazanınca 2 kat jeton, günlük hediye 2 katı, mağazada günde 5 kez +25 jeton); ödüllü düğmeler yalnız ilgili reklam hazırken görünür. Reklamları kaldır, Başlangıç veya Amiral paketi alınınca geçiş reklamı gösterilmez.
- Geliştirme ve StoreKit sandbox (TestFlight ve App Review) Google test reklamı kullanır. Canlı reklam için `EXPO_PUBLIC_ASTRO_LIVE_ADS=true`, doğrulanmış App Store üretim ortamı ve AdMob izin kontrolü gerekir. Ortam doğrulanamazsa dağıtım yapısı reklam istemez. Mağaza ve AdMob uygulama onayı, gerekli bölgesel izin mesajları ve App Privacy beyanları mağaza yayını öncesinde tamamlanmalıdır.

- iOS uygulama açılışında Google SDK için sınırlı reklam ayarı uygulanır ve yayıncı birinci taraf reklam kimliği kapatılır; UMP izin kontrolü korunur. Bu, reklam sunumunda SDK tarafından hiç veri işlenmediği anlamına gelmez.

Bu dal FABRİKATÖR'den bağımsızdır, ana dala birleştirilmez.

## App Store satın almaları (expo-iap)

`src/store.ts`. Ürünler (App Store Connect'te aynı kimlikle açılmalı):

| Ürün kimliği | Tür | Önerilen fiyat |
| --- | --- | --- |
| com.lvstedy.astrokargo.welcome | Non-Consumable (800 jeton + her güçlendiriciden 2) | 29,99 ₺ |
| com.lvstedy.astrokargo.noads | Non-Consumable | 99,99 ₺ |
| com.lvstedy.astrokargo.starter | Non-Consumable (reklamsız + 1.500 jeton + 3 Işınla) | 149,99 ₺ |
| com.lvstedy.astrokargo.admiral | Non-Consumable (reklamsız + 12.000 jeton + 20'şer güçlendirici) | 349,99 ₺ |
| com.lvstedy.astrokargo.boosters10 | Consumable (her güçlendiriciden 10) | 79,99 ₺ |
| com.lvstedy.astrokargo.captain | Consumable (6.000 jeton + her güçlendiriciden 10) | 199,99 ₺ |
| com.lvstedy.astrokargo.coins1000 | Consumable | 29,99 ₺ |
| com.lvstedy.astrokargo.coins3000 | Consumable | 79,99 ₺ |
| com.lvstedy.astrokargo.coins8000 | Consumable | 199,99 ₺ |
| com.lvstedy.astrokargo.coins15000 | Consumable | 349,99 ₺ |
| com.lvstedy.astrokargo.coins30000 | Consumable | 599,99 ₺ |

Fiyatlar mağazadan (`displayPrice`) gelir. Jeton işlem kimliği başına bir kez verilir; geri yükleme yalnız reklamsızlığı geri getirir, jeton vermez.

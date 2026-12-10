# OTA güncellemeleri (EAS Update)

FABRİKATÖR yalnız iOS/Android mobil oyunudur. Bu belge `expo-updates` ile hata düzeltmelerinin App Store build'i olmadan yayımlanmasını anlatır. Ekonomi/fiyat ayarları OTA değil **LiveOps verisidir** (`docs/liveops/API.md`).

## Kanallar

| Kanal | Build profilleri (`eas.json`) | Amaç |
|---|---|---|
| `staging` | development, preview, simulator | Dahili deneme |
| `testflight` | testflight, testflight-local-creds | TestFlight (test reklamlı) |
| `production` | production, production-local-creds | App Store |

`production-local-creds` kanalı `production`'dan, `simulator` `development`'tan miras alır. Kanal build'e gömülür; bir build yalnız kendi kanalındaki güncellemeleri alır.

## Yapılandırma ve runtime politikası

`app.json`: `updates.url`, `enabled: true`, `checkAutomatically: "NEVER"` (kontrolü uygulama kendisi yapar), `fallbackToCacheTimeout: 0` (açılışı hiç bekletmez); `runtimeVersion: { policy: "appVersion" }` (runtime = app `version`, ortamdan bağımsız ve deterministik; `eas build --local` ile EAS hesabı ayrışmaz). **KURAL:** native değişiklik (yeni native bağımlılık, native'i etkileyen plugin/config) mağaza build'inden ÖNCE `version` artırılmalı; aksi halde aynı runtime'a native uyumsuz OTA gider. Koruma: OTA ön kontrolü `@expo/fingerprint` ile native parmak izini hesaplar, `ota/store-builds.json` kayıtlarından farklıysa testflight/production OTA'yı engeller; ayrıca parmak izi ve app `version` AYNI kayıtta eşleşmelidir (`version` alanı zorunlu; sürümsüz kayıt kabul edilmez). `fingerprint.config.cjs` yalnız bu korumada kullanılır (`extra` = CI commit damgası, `eas.json` hariç).

### EAS dışı (yerel) build'de kanal

`ios-appstore-local.yml` `eas build --local --profile production` çalıştırır; EAS CLI kanalı `eas.json`'dan ekler. Ek güvence olarak `app.config.js` `EXPO_UPDATES_CHANNEL` (staging|testflight|production) ortam değişkeni varsa `updates.requestHeaders["expo-channel-name"]` yazar. Değişken yoksa yapılandırma aynen kalır (eski build etkilenmez). Başlık parmak izi hesabında eklenmez (kanaldan bağımsız). Workflow'a dokunmadan kullanmak için build ortamında değişkeni verin (ör. `EXPO_UPDATES_CHANNEL=production`). Build sonrası uygulamada Ayarlar'daki "kanal" satırıyla doğrulayın. **eas.json `env` içine koymayın.** Runtime app version olduğundan değişken runtime'ı etkilemez; yine de kanalın doğru gömüldüğünü ilk build'de teyit edin.

## İstemci davranışı (`src/ota/`)

- Oyun yüklendikten ~5 sn sonra, 6 saatte en fazla bir kez `checkForUpdateAsync` → varsa `fetchUpdateAsync` (30 sn zaman aşımı). `__DEV__` veya `Updates.isEnabled` false ise hiçbir şey yapılmaz. `OtaProvider` ön plana dönüşte de aynı 6 saat kuralıyla dener.
- **Oyun ortasında `reloadAsync` çağrılmaz.** İndirilen güncelleme bir sonraki soğuk açılışta uygulanır (test: `tests/ota-updates.test.mjs`).
- Hatalar yutulur; `onOtaStatus(cb)` ile `checked | none | downloaded | error | emergency` bildirilir. `otaInfo()`: kanal, runtimeVersion, updateId (8 karakter), `isEmbeddedLaunch`, `isEmergencyLaunch`. Ayarlar altında "Sürüm · build · commit · kanal · güncelleme" satırı gösterilir.
- Zamanlayıcı süreç belleğindedir: soğuk açılışta ilk kontrol yeniden yapılır (6 saat kuralı çalışan süreç için geçerlidir).
- Montaj: `app/_layout.tsx` içinde oyun sağlayıcılarının içine `<OtaProvider>` (`src/ota/OtaProvider.tsx`) sarılır.

## Kayıt koruması

Oyun kaydı SQLite/Documents'ta tutulur; OTA yalnız JS paketini/varlıkları değiştirir, kayda dokunmaz. Kayıt şeması değişikliği OTA ile gönderilmez (App Store build + göç gerekir).

## Hata kurtarma

expo-updates, yeni bir güncelleme başlatılırken çökerse bir sonraki açılışta önceki çalışan güncellemeye/gömülü sürüme otomatik döner; bu açılış `Updates.isEmergencyLaunch === true` olur ve `emergency` durumu bildirilir. Sorunlu güncelleme yine de kanalda durur: aşağıdaki geri almayı uygulayın.

## Yayın akışı

1. Değişiklik main'e alınır, `ota/store-builds.json` güncel tutulur.
2. Actions → **EAS Update (OTA)** (yalnız elle): önce `staging`.
3. `testflight` (TestFlight build'inde doğrula).
4. `production`: `confirm = YAYINLA`, varsayılan **%10** kademeli yayın; metrikler (hata kodları, `emergency` oranı) temizse `eas update:edit --rollout-percentage 100`.

Preflight (`npm run ota:preflight -- --channel <kanal>`): kanal geçerli, çalışma ağacı temiz, `npm test`, `npm run typecheck`, `npm run test:balance`, `expo export --platform ios`. production/testflight için geçerli iOS runtime parmak izi `ota/store-builds.json`'daki mağaza build'lerinden biriyle eşleşmelidir; değilse **"native değişiklik: App Store build gerekir"** ile reddedilir.

**store-builds.json nasıl doldurulur:** yeni bir mağaza build'i yüklendikten sonra o build'in kaynak commit'inde `npm run ota:fingerprint` çalıştırın ve çıktıyı `builds` listesine `{ "fingerprint": "...", "version": "1.2.1", "build": "NN" }` olarak ekleyin. Liste boşken production/testflight OTA reddedilir (ilk mağaza build'inden sonra kaydedin).

## Geri alma ve geçmiş

- Geçmiş: `eas update:list`, `eas update:view <group>`.
- Kademeyi durdur/artır/azalt: `eas update:edit --rollout-percentage <0-100>`.
- Önceki duruma dön: `eas update:rollback` (kanalı önceki güncellemeye ya da gömülü sürüme döndürür).
- Eski bir güncellemeyi yeniden yayımla: `eas update:republish`.
- Sonucu LiveOps paneline kaydetmek için repo secret'ı `LIVE_ADMIN_KEY` tanımlıysa workflow `POST /api/admin/ota` çağırır (yoksa atlar).

## Apple uyumu

OTA, Apple App Review Guidelines 2.5.2 ve Apple Developer Program License Agreement'ın yorumlanan kod indirmeye ilişkin hükmüne uygun kullanılır: yalnız hata düzeltmeleri ve uygulamanın temel amacını veya özellik setini değiştirmeyen uyumlu değişiklikler. Yeni özellik, native bağımlılık veya inceleme gerektiren her değişiklik **App Store build'i** ile gider. Güncelleme açıklamaları dürüst ve kısa tutulur.

## İlk kurulum notu

Bu altyapıyı içeren ilk mağaza build'i çıkana kadar mevcut build'ler OTA almaz. Expo'da kanal/branch eşlemesi (staging/testflight/production) ilk `eas update`'ten önce hesapta oluşturulmalıdır (bu repo bunu yapmaz).

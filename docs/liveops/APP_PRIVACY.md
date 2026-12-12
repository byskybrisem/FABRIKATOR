# App Store Connect → App Privacy cevap kâğıdı (isteğe bağlı analitik + LiveOps build'i)

Durum: taslak; kod ve mevcut metinlere dayanır (9 Aralık 2026). Hukuki danışmanlık değildir; son beyanı yayıncı onaylar. Genel arka plan ve AdMob dayanakları: `docs/monetization/PRIVACY_AND_APP_PRIVACY.md`. Arşivdeki SDK `PrivacyInfo.xcprivacy` dosyaları okunarak AdMob satırları son kez doğrulanmalı (`RELEASE_CHECKLIST.md`).

## 0. Koddan çıkan gerçekler

| Konu | Gerçek | Kaynak |
|---|---|---|
| Onay | Onay yokken hiçbir şey birikmez/gönderilmez. İlk açılışta seçim sorulur (`consent: null`). Kapatınca yerel analitik durumu silinir. | `analytics/live.ts` (`live()`, `setConsent`) |
| Kimlik | `POST /api/register` gövdesiz; sunucu günlük rastgele, imzalı belirteç verir (`GGGGG.hex32.hex64`). Gün değişince `token=""` ve yeniden kayıt; günler arasında eşleştirme yok. Reklam kimliği (IDFA), IDFV, hesap, kayıt dosyası, işlem kimliği gönderilmez. | `live.ts` (`roll`, `sync`) |
| Gönderilen | Sayaçlar (üretim, satış, mağaza, ödüllü reklam, satın alma başlat/tamam/hata, oturum, oynama saniyesi, reklam yükle/göster/ödül, hata sayısı, yapılandırma uygulandı/reddedildi, OTA indirildi/hata). `ctx`: uygulama sürümü, build, platform, kanal, runtime sürümü, güncelleme kimliği (8 hane), gömülü mü, yapılandırma sürümü, seviye (0-100), nakit kovası (log10, 0-15). Boyutlar: ürün/makine/komut kodu → miktar, gelir/gider kategorisi → tutar (en çok 40 anahtar). Olaylar: ≤80 karakter, kısıtlı alfabe: oturum, satın alma ürün kodu, reklam yerleşimi/hata kodu, hata adı/kodu, kilometre taşı. Serbest metin yok. | `live.ts`, `game-observer.ts`, `live-singleton.ts` |
| Forget | Onay geri çekilince bugünkü belirteçle `POST /api/forget` (bir kez hemen, başarısızsa bir kez daha). | `live.ts` (`sendForget`) |
| Saklama | Günlük kimliğe bağlı kayıtlar 30 gün, kimliksiz onay ve dönüş toplamları en çok 60 gün. Ortam, olay build sürümü, iptal ayrımı, rehber adımları, arka plana geçiş seviyesi ve onay sonrası süreler isteğe bağlı analitiğe dahildir. analitik veritabanı IP saklamaz. | `web/gizlilik.html` |
| LiveOps | `GET /v1/config?app=<sürüm>&p=<platform>&ch=<kanal>` + `If-None-Match` (ETag). Onaysız çalışır, kimlik yok. | `src/liveops/sync.ts` |
| OTA | `expo-updates` (`u.expo.dev`), `checkAutomatically: NEVER`, yalnız uygulama kodu elle yoklar. İstek: platform, runtime sürümü, kanal, güncelleme kimlikleri, IP (Expo'nun standart protokolü). | `app.json` → `updates`, `src/ota/updates.ts` |
| Reklam | AdMob + UMP (`AdsConsent`), iOS ATT (`requestTrackingPermissionsAsync`, `NSUserTrackingUsageDescription` eklentilerle yazılı), `delayAppMeasurementInit: true`, SKAdNetwork listesi. | `ads/adapter.ts`, `app.json` |

## 1. Birinci taraf analitik + LiveOps (bizim topladığımız veri)

Soru: "Siz veya üçüncü taraf ortaklar bu uygulamadan veri topluyor musunuz?" → Evet (zaten AdMob nedeniyle Evet).

Önerilen kural: günlük belirteç cihaz/hesap kimliği değildir (yenilenir, günler arası bağlanmaz, kimlikle eşlenmez) → Data Not Linked to You. Ek ihtiyat için "Linked" işaretlemek de güvenlidir (Apple fazla beyanı cezalandırmaz); yayıncı karar verir. Hiçbirinde izleme (tracking) yok: veri üçüncü taraf verisiyle birleştirilmez, reklam hedeflemede/veri komisyoncusuyla kullanılmaz.

| Apple kategorisi → tür | Toplanır | Kullanıcıya bağlı | İzleme | Amaçlar | Dayanak |
|---|---|---|---|---|---|
| Usage Data → Product Interaction | Evet | Hayır | Hayır | Analytics, App Functionality değil (yalnız Analytics) | üretim/satış/mağaza sayaçları, oturum, oynama süresi, ürün/makine kullanımı, kilometre taşları |
| Usage Data → Advertising Data | Evet | Hayır | Hayır | Analytics | ödüllü reklam teklifi/yükleme/ödül sayıları |
| Purchases → Purchase History | Evet | Hayır | Hayır | Analytics | satın alma başlat/tamam/hata sayıları ve ürün kodu (işlem kimliği/tutar yok). Yalnız toplu sayaç olduğu için "Hayır" savunulabilir; ihtiyatlı cevap Evet |
| Diagnostics → Other Diagnostic Data | Evet | Hayır | Hayır | Analytics | hata adı/kodu, hata sayısı, yapılandırma ve OTA durumu, uygulama sürümü/build/kanal/runtime |
| Diagnostics → Crash Data | Hayır | — | — | — | Çökme günlüğü/iz yığını toplanmaz; yalnız hata kodu (Other Diagnostic Data) |
| Diagnostics → Performance Data | Hayır | — | — | — | Açılış süresi, takılma, enerji ölçülmez. `played_seconds` kullanım verisidir, performans değil |
| Identifiers → Device ID | Hayır (birinci taraf) | — | — | — | IDFA/IDFV gönderilmez; günlük belirteç cihaz tanımlayıcısı değildir. İhtiyatlı alternatif: Evet, Not Linked, Analytics. AdMob nedeniyle bu tür zaten Evet kalır (bkz. §2) |
| Financial Info, Contact Info, Location, User Content, Health, Search/Browsing History, Sensitive Info, Contacts, Other Data | Hayır | — | — | — | Nakit kovası ve "gelir/gider" oyun içi kurgusal paradır, gerçek finansal bilgi değil. IP: analitik veritabanı saklamaz; Cloudflare yalnız bağlantı/hız sınırı için işler (Apple: anlık isteği karşılamak için işlenen IP "toplama" sayılmaz; yine de §4'e bakın) |

LiveOps `GET /v1/config`: uygulama sürümü, platform, kanal yalnız yapılandırma seçimi içindir; kimlik yok, saklanmaz → App Privacy'de ayrı satır gerekmez (App Functionality amaçlı, kimliksiz, geçici). İhtiyat için "Other Diagnostic Data" altında zaten kapsanır.

## 2. Üçüncü taraf SDK'lar (birinci taraftan AYRI)

### Google AdMob + UMP (mevcut cevaplar AYNEN kalmalı)
Bu build'de AdMob davranışı değişmedi; `docs/monetization/PRIVACY_AND_APP_PRIVACY.md` §4 tablosu geçerlidir ve silinmemelidir:

| Apple türü | Toplanır | Bağlı | İzleme | Amaç |
|---|---|---|---|---|
| Identifiers → Device ID | Evet | Evet | **Evet** | Third-Party Advertising, Analytics |
| Usage Data → Advertising Data | Evet | Evet | Hayır | Third-Party Advertising, Analytics |
| Usage Data → Product Interaction | Evet | Evet | Hayır | Third-Party Advertising, Analytics |
| Location → Coarse Location | Evet | Hayır | Hayır | Third-Party Advertising |
| Diagnostics → Crash Data | Evet | Hayır | Hayır | Analytics |
| Diagnostics → Performance Data | Evet | Evet | Hayır | Analytics, Third-Party Advertising |

Not: Product Interaction / Advertising Data / Diagnostics satırları hem AdMob hem birinci taraf veri içerir. ASC'de tür başına tek satır vardır; bağlı=Evet (AdMob) baskındır, amaç listesi birleşir (Analytics + Third-Party Advertising). Yani §1'deki "Hayır (bağlı değil)" ihtiyatla yazılsa da ASC'de bu türler AdMob satırıyla birleşerek Linked kalır. Yalnız birinci tarafa özgü türler (Purchase History, Other Diagnostic Data) Not Linked olarak ayrıca işaretlenebilir.
İzleme: Device ID (IDFA, ATT). Birinci taraf analitik izleme listesine eklenmez.

### Expo Updates (EAS Update)
Platform, runtime sürümü, kanal, güncelleme kimliği, IP (Expo sunucusu). Reklam/izleme yok, kullanıcıyla ilişkilendirilmez, hesap/cihaz reklam kimliği yok. App Privacy'ye yeni tür eklemez (Other Diagnostic Data zaten Evet). `checkAutomatically: NEVER`: yoklama yalnız uygulama mantığıyla.

## 3. Privacy manifest (`PrivacyInfo.xcprivacy`)

`app.json` içinde `ios.privacyManifests` YOK (yalnız `ios.bundleIdentifier`, `supportsTablet`, `infoPlist`). Repoda `*.xcprivacy` de yok; `ios/` klasörü yok (managed). Eklenti `NSUserTrackingUsageDescription` değerini yazıyor; izleme alan adları `NSPrivacyTrackingDomains` olarak SDK manifestlerinden gelir.

Zorunlu değişiklik: yok. Yeni kod yeni required-reason API kullanmıyor (`fetch` ve SQLite metin saklama). Apple, uygulama düzeyinde `NSPrivacyCollectedDataTypes` yazmayı zorunlu tutmaz; App Store Connect cevabı esastır. Üst düzey bir uyarı beklenirse (ITMS-91053) `STORE_CHECKLIST.md` §2'deki yol izlenir.

İsteğe bağlı tutarlılık için eklenebilecek anahtarlar (app.json'a yazılmadı; karar yayıncıda):

- `ios.privacyManifests.NSPrivacyTracking`: `true` (AdMob/ATT nedeniyle). Not: Expo bunu varsayılan yazmaz; AdMob SDK'sının kendi manifesti zaten bildirir.
- `NSPrivacyCollectedDataTypes` (birinci taraf, her biri: `NSPrivacyCollectedDataTypeLinked=false`, `NSPrivacyCollectedDataTypeTracking=false`, `NSPrivacyCollectedDataTypePurposes=["NSPrivacyCollectedDataTypePurposeAnalytics"]`):
  - `NSPrivacyCollectedDataTypeProductInteraction`
  - `NSPrivacyCollectedDataTypeAdvertisingData`
  - `NSPrivacyCollectedDataTypePurchaseHistory`
  - `NSPrivacyCollectedDataTypeOtherDiagnosticData`
- `NSPrivacyAccessedAPITypes`: değişiklik gerekmez; SQLite dosya erişimi için ITMS-91053 gelirse `NSPrivacyAccessedAPICategoryFileTimestamp` (`C617.1`) veya `NSPrivacyAccessedAPICategoryDiskSpace` gerekçesi o zaman eklenir (şimdi tahmin yazma).

## 4. `web/gizlilik.html` ile tutarlılık

Uyumlu: onaylı analitik, günlük kimlik, günler arası eşleştirme yok, 30 gün ham veri ve 60 gün kimliksiz kohort toplamı, forget (bugünün verisi silinir), IP saklanmaz, LiveOps kimliksiz (sürüm/platform/kanal), Expo OTA (sürüm, platform, kanal, runtime, IP), AdMob/UMP/ATT metinleri bu cevaplarla çelişmez.

Uyumsuzluklar:

1. İngilizce "Sharing" bölümü yalnız "ad (Google) and payment (Apple/Google)" diyor; Türkçe bölüm Cloudflare analitiğini de sayıyor. İngilizcede Cloudflare (ve Expo OTA) eksik. Düzeltin.
2. Satın alma: politika "ödeme işlem kimliği gönderilmez" diyor; kod `purchase_complete` olayında ürün kodu gönderiyor. Çelişki değil ama metin "satın alma olay sayıları" demeli (zaten diyor); "ürün kodu" ayrıca anılabilir.
3. Politika "Analitik ... Cloudflare üzerinde geliştiriciye iletilir" der; App Privacy'de Cloudflare ayrı SDK değil, birinci taraf sunucu altyapısıdır. Tutarlı, değişiklik gerekmez.
4. "Üçüncü taraf analitik veya çökme raporu kullanılmaz": doğru (Crash Data birinci tarafta Hayır). AdMob'un Crash Data'sı reklam yazılımı bölümünde "uygulama/performans tanılama" ile kapsanıyor.
5. Yayıncı adı/iletişim alanı (TR+EN) hâlâ yer tutucu; yayımlamadan önce doldurulmalı.
6. Eski `docs/monetization/PRIVACY_AND_APP_PRIVACY.md` §4 "Purchase History: Hayır" satırı yeni build için eskidir (belgenin kendi üst notu bunu söylüyor); §1'e göre güncellenmelidir. `docs/monetization/ANALYTICS.md` sink notu da bu belgeye işaret etmeli.

## 5. Kullanıcının tıklayacakları (ASC → App Privacy)

1. "Do you or your third-party partners collect data from this app?" → Yes.
2. Veri türlerinde işaretle: Identifiers → Device ID; Usage Data → Product Interaction, Advertising Data; Purchases → Purchase History; Diagnostics → Crash Data, Performance Data, Other Diagnostic Data; Location → Coarse Location. (Crash/Performance/Coarse yalnız AdMob nedeniyle.)
3. Her tür için "Linked" ve "Tracking" sorusunu §2 tablosuna göre: Device ID = Linked, Tracking; Advertising Data, Product Interaction, Performance Data = Linked, no tracking; Crash Data, Coarse Location = Not linked; Purchase History, Other Diagnostic Data = Not linked (ihtiyatla Linked seçilebilir).
4. Purposes: Device ID → Third-Party Advertising + Analytics; Advertising Data, Product Interaction → Third-Party Advertising + Analytics; Performance Data → Analytics + Third-Party Advertising; Crash Data → Analytics; Coarse Location → Third-Party Advertising; Purchase History ve Other Diagnostic Data → Analytics.
5. Tracking "Yes" yalnız Device ID için; başka tür için seçme.
6. Önizlemede "Data Used to Track You: Identifiers" ve diğer türlerin doğru gruplarda olduğunu kontrol et; Publish.
7. Yayından önce: `web/gizlilik.html` EN "Sharing" düzelt, yayıncı alanını doldur, Privacy Policy URL'sini ASC'de kontrol et, imzalı arşivdeki AdMob `PrivacyInfo.xcprivacy` ile §2'yi karşılaştır.

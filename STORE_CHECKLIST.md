# App Store / TestFlight gönderim kontrol listesi — FABRİKATÖR

Durum: ☑ doğrulandı · ☐ yapılacak · **doğrulanmalı** = teyit edilemedi.
Apple bilgileri 30 Kasım 2026'da resmî sayfalardan okundu (aşağıdaki linkler). **3 Aralık 2026 güncellemesi:** reklam (Google AdMob), uygulama içi satın alma ve ATT/UMP eklendi; §1 ve §4 buna göre değişti. Ayrıntılı belgeler: `docs/monetization/`.

## Resmî kaynaklar

- Yükleme gereksinimleri: https://developer.apple.com/news/upcoming-requirements/
- İnceleme Yönergeleri: https://developer.apple.com/app-store/review/guidelines/
- Gizlilik ayrıntıları: https://developer.apple.com/app-store/app-privacy-details/
- Ekran görüntüsü özellikleri: https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications
- Yaş derecelendirme değerleri: https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions
- İhracat uyumluluğu: https://developer.apple.com/documentation/security/complying-with-encryption-export-regulations

## 0. Apple yükleme gereksinimleri (resmî "Upcoming Requirements" sayfası)

- ☑ 28 Nisan 2026'dan beri App Store Connect'e yüklenen uygulamalar **Xcode 26 veya üzeri, iOS 26 SDK** ile derlenmeli.
- ☑ 9 Eylül 2026'dan beri iOS uygulamaları **iOS 13 veya üzerini hedeflemeli**.
- ☑ Yaş derecelendirme sistemi yenilendi (31 Ocak 2026); güncel sorulara cevap vermek gerekir.
- ☐ EAS bulut imajının Xcode 26+ kullandığı **doğrulanmalı**: `eas build` log'unda "Xcode" sürümüne bak. Expo SDK 58 için EAS varsayılan imajı seçer; `eas.json`'a imaj sabitlenmedi (tahmin edilmedi). Log'da Xcode < 26 görünürse `build.production.ios.image: "latest"` eklenmeli.

## 1. Gizlilik etiketleri (App Privacy)

**Eski cevap "Veri toplanmıyor (Data Not Collected)" artık geçerli değildir.** Google AdMob SDK'sı eklendi (monetization dalı); önerilen yeni cevaplar ve izleme kararı: `docs/monetization/PRIVACY_AND_APP_PRIVACY.md` §4. Aşağıdaki "ağ çağrısı yok" dayanağı yalnız main dalındaki **monetization öncesi** durumu anlatır:

Eski dayanak (ağ çağrısı yok; monetization öncesi):
- ☑ `app/` ve `src/` içinde `fetch(`, `XMLHttpRequest`, `WebSocket`, `axios`, `EventSource`, `sendBeacon` yok; tek `https://` `src/links.ts` içinde (kullanıcı dokunuşuyla Safari'de açılan gizlilik/destek bağlantıları).
- ☑ Kayıt `src/store.ts` içinde yerel `expo-sqlite` (web: `web/storage.ts`, IndexedDB).
- ☑ (monetization öncesi) `package.json`: reklam, analiz, çökme raporu, ödeme (IAP) paketi yok. Monetization dalı `expo-iap`, `react-native-google-mobile-ads`, `expo-tracking-transparency`, `expo-notifications` ekliyor → yukarıdaki dayanak artık geçersiz; imzalı arşivde ağ trafiği/SDK manifestleri yeniden denetlenmeli. `expo-dev-client` yalnızca development profilinde (release build'e girmez; **doğrulanmalı**: .ipa içinde `expo-dev-launcher` bulunmaması).
- ☑ Web tarafında tek `fetch(req)` `web/worker.template.js` (aynı site önbellek geri dönüşü).
- ☐ Gizlilik Politikası URL'si: `https://byskybrisem.github.io/FABRIKATOR/gizlilik.html`. Bu çalışma bitince main'e merge edilip Pages'e yayımlanınca canlı olmalı (30 Kasım'da kök sayfa 200, bu iki sayfa henüz 404'tü).

## 2. Gizlilik manifesti ve required-reason API

- ☑ Pakette gizlilik manifesti taşıyan modüller: `expo-file-system`, `expo-constants`, `react-native` (React, timing, cxxreact), `react-native-worklets`, boost/glog/RCT-Folly.
- ☑ Uygulama kodu kendi başına required-reason API (dosya zamanı, disk alanı, sistem açılış zamanı, UserDefaults, aktif klavye) çağırmıyor (`app/`, `src/` içinde yok; `Date.now`/`Intl` bu kategorilere girmez — **doğrulanmalı**).
- ☐ `expo-sqlite` kendi manifestini taşımıyor. SQLite dosya erişimi için manifest gerekip gerekmediği **doğrulanmalı**: TestFlight yüklemesinden sonra Apple'dan "ITMS-91053 Missing API declaration" e-postası gelirse `app.json` → `ios.privacyManifests` ile bildirim eklenir. Tahmini bildirim eklenmedi.

## 3. İhracat uyumluluğu (şifreleme)

- ☑ Kod kendi şifrelemesini uygulamıyor, ağ çağrısı yok (bkz. 1); yalnızca işletim sisteminin standart şifrelemesi.
- ☐ App Store Connect sorusunda "standart şifreleme / muaf" cevabı Apple'ın güncel sayfasına göre verilmeli (**doğrulanmalı**).
- ☐ İstersen `app.json` → `ios.infoPlist.ITSAppUsesNonExemptEncryption: false` ekleyerek her yüklemedeki soruyu kaldır. Hukuki beyan olduğu için **eklenmedi**; kararı sen ver.

## 4. Yaş derecelendirme cevapları (yeni sistem: 4+, 9+, 13+, 16+, 18+)

Güncel değerler sayfasından okunan kategoriler (Capabilities, Mature Themes, Medical/Wellness, Sexuality/Nudity, Violence, Chance-Based Activities) için dürüst cevaplar:

| Konu | Cevap |
| --- | --- |
| Şiddet (çizgi film, gerçekçi, silah) | Yok |
| Cinsel içerik / çıplaklık / suggestive tema | Yok |
| Küfür, korku, alkol/tütün/uyuşturucu | Yok |
| Tıbbi / sağlık bilgisi | Yok |
| Kumar, simüle kumar, loot box, yarışma | Yok (şans tabanlı ödül yok; teklifler gün tohumuyla belirlenir; IAP'ler sabit). *Simulated Gambling* tanımı ASC'de okunup Borsa için doğrulanmalı |
| Sosyal medya, kullanıcı içeriği, sohbet | Yok |
| Sınırsız web erişimi | Yok (gizlilik/destek bağlantıları dış tarayıcıda; uygulama içi serbest tarayıcı yok) |
| Reklam (Advertising) | **Evet** (isteğe bağlı ödüllü video; Apple tablosunda 4+ kademesi). Eski cevap "Yok" idi |
| Loot box / rastgele satılan öğe | Yok (tüm IAP paketleri sabit içerik) |
| Gerçek para ile uygulama içi satın alma | Anket sorusu değil; ürün sayfasında "In-App Purchases" görünür. Eski "Yok" cevabı artık geçersiz |

Kurgusal kredi/faiz için ayrı soru olup olmadığı gönderim sırasında bakılmalı; sorulursa "oyun içi, kurgusal, gerçek finansal hizmet yok" olarak yanıtla. Sonuç Apple tarafından hesaplanır (beklenen: 4+; **tahmindir**). Güncel soru listesi ve yeni cevapların gerekçesi: `docs/monetization/PRIVACY_AND_APP_PRIVACY.md` §6.

## 5. Ekran görüntüleri

- ☑ `store/screenshots/tr-iphone-6.9/` içinde 8 görüntü, **1290×2796** (dikey). Apple sayfası bu boyutu "iPhone with Dynamic Island (large display)" için kabul ediyor (1260×2736 ve 1320×2868 de kabul).
- ☑ `ios.supportsTablet: false`, yani iPad görüntüsü gerekmez (iPhone'a özel yükleme).
- ⚠ Görüntüler **web demosundan** (aynı oyun motoru, web arayüzü) alındı; mobil uygulama arayüzü farklıdır. İnceleme (Yön. 2.3) yanıltıcı görüntüyü sevmez: TestFlight'taki uygulamadan alınan gerçek iPhone görüntüleriyle değiştirmen önerilir (iPhone'da yan tuş + ses artır).
- Banka görüntüsünde "kurgusal" ibaresi üst kısımda yok; istersen Banka'yı kurgusal notun göründüğü şekilde kaydır.

## 6. Yapılandırma

- ☑ `eas.json`: development / preview / production; production iOS `autoIncrement`; `appVersionSource: remote`.
- ☑ `app.json`: `icon`, splash (`expo-splash-screen`), `bundleIdentifier: com.fabrikator.oyun` (değişmedi), `supportsTablet: false`.
- ☑ Gerçek ikon (`assets/icon.png`, 1024×1024, alfa yok) ve splash (`assets/splash.png`) entegre. İkon 629 px kaynaktan büyütüldü; 1024 px orijinal gelirse değiştir.
- ☐ `web/destek.html` e-posta yer tutucusu.
- ☐ Apple Developer / EAS / App Store Connect adımları: `TESTFLIGHT.md`.

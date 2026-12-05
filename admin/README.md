# FABRİKATÖR yönetim paneli

Panel Node.js 24 ile çalışır. Firebase Spark, GA4 Data API, Crashlytics Data API, AdMob Reporting API ve App Store Connect’in var olan raporlarını kullanır. BigQuery, ücretli sunucu paketi ve yeni faturalandırma gerekmez. Paneli kendi makinenizde veya mevcut bir HTTPS sunucunuzda çalıştırabilirsiniz.

## Erişim ve çalıştırma

1. `admin/.env.example` dosyasını `admin/.env` olarak kopyalayın. Panel şifresini güvenli saklayın. Örneğin `openssl rand -base64 32` ile rastgele bir şifre üretin. Tam metni sonuna satır sonu eklemeden SHA-256 ile özetleyip `ADMIN_PASSWORD_SHA256` değerine yazın.
2. Proje kökünde `ADMIN_LOCAL_HTTP=1 node --env-file=admin/.env admin/server.mjs` komutunu çalıştırın ve yerelde `http://127.0.0.1:3000` adresini açın. Yerel HTTP modu loopback’e bağlanır.
3. Uzak erişim için özel Node sunucusuna bir HTTPS ters vekil bağlayın ve `ADMIN_ORIGIN` değerini panelin dış HTTPS adresi olarak ayarlayın. Vekilin yerleşimine göre `ADMIN_HOST` değerini seçin. Sekiz saatlik oturum, `Secure`, `HttpOnly`, `SameSite=Strict` çereziyle korunur. Çıkış ve sunucu yeniden başlatma oturumu geçersiz kılar.
4. Her sağlayıcı bağımsızdır. Bağlantı eksikse ilgili bölüm kurulum durumunu gösterir. Kimlik bilgileri sunucunun ortamında veya izinleri kısıtlı dosyalarda kalır. GitHub Pages statik gizlilik ve destek sitesi olarak kalır.

## Kaynak bağlantıları

| Kaynak | Gerekli değerler ve erişim |
|---|---|
| Firebase Analytics | `GOOGLE_APPLICATION_CREDENTIALS` sunucudaki hizmet hesabı JSON yolu. Hesaba GA4 mülkünde Viewer verin. Google Analytics Data API’yi etkinleştirin. `GA4_PROPERTY_ID` sayısal mülk kimliği, `GA4_STREAM_ID` FABRİKATÖR iOS veri akışının sayısal kimliğidir. |
| Crashlytics | Aynı hizmet hesabına ilgili Firebase projesinde Crashlytics raporlarını okuyabilen IAM yetkisi verin. Crashlytics API’yi etkinleştirin. `FIREBASE_PROJECT` ve `FIREBASE_IOS_APP_ID` değerlerini girin. Panel rapor listesinden sorun grubu seçmeyi isterse gösterilen kimliği `CRASHLYTICS_ISSUES_REPORT` ile ayarlayın. Sürüm filtresi için `CRASHLYTICS_VERSIONS_JSON` değerinde pazarlama sürümlerini Crashlytics’in `1.1.0 (14)` biçimindeki tüm build adlarına eşleyin. |
| AdMob | AdMob API açık olmalı. Yayıncı hesabında rapor okuma erişimi olan kullanıcıdan `https://www.googleapis.com/auth/admob.report` kapsamlı OAuth yenileme belirteci alın. `ADMOB_PUBLISHER`, FABRİKATÖR’ün iOS `ADMOB_APP_ID`, istemci kimliği, istemci sırrı ve yenileme belirtecini panel sunucusunda tanımlayın. |
| App Store Connect | Sales and Trends okuyabilen ayrı bir Team API anahtarı kullanın. `ASC_API_KEY_FILE` sunucudaki `.p8` yolu, `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_VENDOR_NUMBER` ve `ASC_APP_SKU` gerekir. `ASC_APP_ID` örnekte dolduruldu. IAP ürün kimlikleri oyunun kataloğundan gelir. Tarihsel SKU varsa `ASC_IAP_SKUS` ile açıkça listeleyin. |

GA4 yönetiminde event-scope `category` özel boyutunu ve `cash_minor`, `balance_minor` adlı iki event-scope standart birimli özel metriği kaydedin. Firebase DebugView ile parametreleri ve sonraki gün Data API raporlarını kontrol edin. `cash_minor` mutlak kuruş tutarı, `balance_minor` işlem sonrası kuruş bakiyesi. Panel ortalama bakiyeyi ilgili hareket sayısıyla ağırlıklandırır.

- GA4, ölçüme izin veren iOS kurulumlarını kapsar. Oturum süresi GA4 ortalama oturum süresidir. D1, D7 ve D30 ilk ölçülen oturum tarihine göre hesaplanır. Her gün için kendi olgun kohortu kullanılır. Sıralı huni yalnız ilk adımların seçili aralık içindeki ilerleyişini ölçer.
- Satın alma ve ödüllü video tamamlama oranları aynı dönemdeki tamamlama ve başlatma olaylarına dayanır. StoreKit 2 satın alma geliri GA4’te her durumda otomatik raporlanmayabilir. Apple raporu ayrı gösterilir. AdMob tahmini kazancı ve Apple geliştirici payı kendi para birimlerinde okunur.
- Panelin Firebase önbelleği 30 dakika, AdMob ve Apple önbelleği 60 dakikadır. Yeni okuma sayfaya girildiğinde veya filtre uygulandığında yapılır. Son başarılı okuma panelde görünür. Kaynağın işleme gecikmesi bu aralıkların dışındadır.
- GA4 temel metrikleri tarih ve uygulama sürümüyle süzülür. Edinim kohortları, AdMob ağ raporu ve Apple satış özetleri sürüm filtresini desteklemez. Crashlytics son 90 günü ve hata türü başına ilk 25 sorunu gösterir. Rapor saat dilimleri sağlayıcıya göre değişebilir.

## iOS kurulumu

`com.fabrikator.oyun` için Firebase iOS uygulamasını kaydedin. Gelecekteki ayrı iOS derlemesinde `FABRIKATOR_FIREBASE_IOS_PLIST` değişkenini GoogleService-Info.plist dosyasının yoluna ayarlayın. EAS kullanılıyorsa dosya tipi ortam değişkeni kullanın ve değişkeni hedef yeni derleme için tanımlayın. Android, Expo Go ve Firebase dosyası verilmeyen derlemeler mevcut yerel sayaçları kullanır.

Yapılandırılmış iOS derlemesinde Analytics ve Crashlytics başlangıçta kapalıdır. Ayarlar’daki onay özel olaylara ve SDK ölçümüne izin verir. Reklam paylaşımı, IDFA, IDFV ve otomatik ekran ölçümü Firebase için kapalıdır. Crashlytics, SDK tanılama bilgileriyle native çökmeleri toplar. Yakalanan kritik kayıt sorunları sabit kodlar olarak raporlanır. Geri çekmede SDK koleksiyonu kapatılır, gönderilmemiş çökme raporları temizlenir ve Analytics yerel verisi sıfırlanır. Geçmiş sunucu verilerinin silinmesi destek üzerinden ele alınır.

1. macOS’ta yeni bir yerel iOS doğrulama derlemesinde SPM/CocoaPods çözümlemesini, reklam ve StoreKit duman testini yapın. Onay kapalı/açık/geri çekilmiş akışları DebugView’de kontrol edin. Test çökmesini yalnız bir test derlemesi/ayrı Firebase projesinde oluşturun, sonraki açılışta Crashlytics’e ulaştığını ve dSYM’lerin çözümlendiğini doğrulayın.
2. Yeni Xcode arşivinde Xcode Privacy Report oluşturun. `find APP_DIZINI -name PrivacyInfo.xcprivacy -print` ile Firebase Analytics/GoogleAppMeasurement, Crashlytics, Firebase Installations, AdMob ve geçişli SDK manifestlerini inceleyin. Binary manifestler için `plutil -p DOSYA` kullanın. Google veri açıklamalarına göre App Privacy yanıtlarını ve gerçek destek/veri silme iletişim kanalını tamamlayın.
3. Sunucu sağlayıcılarını ayrı ayrı bağlayıp raporları konsol sayılarıyla karşılaştırın. Firebase–AdMob otomatik veri paylaşımı veya reklam kişiselleştirmesi açılması gerekmez.

[GA4 Data API](https://developers.google.com/analytics/devguides/reporting/data/v1) · [Crashlytics API](https://firebase.google.com/docs/reference/crashlytics/rest) · [AdMob API](https://developers.google.com/admob/api/v1/reporting) · [Apple Sales and Trends](https://developer.apple.com/documentation/appstoreconnectapi/sales-and-trends) · [Apple gizlilik manifestleri](https://developer.apple.com/documentation/bundleresources/privacy_manifest_files)

# FABRİKATÖR devir notu

## Analitik ve yönetim paneli

- Çalışma dalı `feat/game-analytics-admin`, taban `main` / `dd84547`. Ana dalda HANDOFF.md yoktu. Gelişmiş üretim dalındaki `handoff.md` ve açık görsel yenileme PR #33 incelendi. Üretim hattı ve görsel güncelleme kendi dallarında gelişiyor.
- Mevcut SQLite sayaçları, `track` çağrıları, StoreKit, AdMob/UMP/ATT ve ödül defteri korunuyor. İzinli Firebase ölçümü SDK oturum metriklerini, StoreKit/AdMob olaylarını ve kaydedilmiş hareket defterini kullanıyor. `src/session.tsx` içindeki kritik hata kodlarını üretim dalı birleştirilirken koruyun. Tek bir devir dosyası için o daldaki küçük harfli `handoff.md` içeriğini birleştirin.
- Panel `admin/` altında. Firebase Analytics, Crashlytics, AdMob ve App Store Connect verisini salt okunur API’lerle çeker. Bağlantısız ve desteklenmeyen metrikler panelde belirtilir. Hesaba, izinli bir iOS derlemesine ve geçmiş rapora dayanmayan metrik üretilmez.
- Gizlilik metni, App Privacy değerlendirmesi ve arşiv doğrulaması için [panel kurulumu](admin/README.md) ve [iOS gizlilik notları](docs/monetization/PRIVACY_AND_APP_PRIVACY.md) geçerlidir.
- Apple App Store incelemesi, gönderilmiş sürüm, EAS ve devam eden derlemelere işlem yapılmadı. Faturalandırma açılmadı.

## Kalan erişim ve doğrulama

- Firebase iOS yapılandırma dosyası ve GA4/Crashlytics salt okunur hizmet hesabı. AdMob rapor erişimi ve ASC Sales and Trends anahtarı. Sunucu alanları `admin/.env.example` içinde. Mevcut kaynaklar yerel önizlemeye bağlanmadı.
- Firebase Crashlytics ve Firebase Installations 13.1.1 kaynak manifestleri, AdMob 13.10.0 iOS dağıtım manifesti ve Google Analytics dağıtım paketleri incelendi. FirebaseAnalytics ve GoogleAppMeasurement 13.0.1 SPM binary ZIP’lerinde bağımsız manifest bulunmadı. FABRİKATÖR kendi ölçüm olayları için uygulama manifestinin veri türlerini bildiriyor. Yeni iOS arşivindeki Firebase/Google ve geçişli manifestler, Xcode Privacy Report, dSYM, fiziksel cihaz/simülatör onayı ve Apple App Privacy beyanı için macOS ve yapılandırılmış iOS derlemesi gerekli.
- GA4’te özel ekonomi boyutu/metrikleri kaydedildikten sonra gerçek raporları konsol rakamlarıyla karşılaştırın. Crashlytics sorun raporu adı ve isteğe bağlı sürüm/build eşlemesini kaynaktan doğrulayın. Kaynakları bağlamak ve doğrulamak için herhangi bir App Store gönderimi gerekmez.

## Doğrulama

- Lint, TypeScript ve 292 Node testi geçti. Ekonomi denge simülasyonu geçti. Expo bağımlılık kontrolü ve Expo Doctor 20/20.
- Linux’ta iOS ve Android Hermes JavaScript paketleri üretildi. İzole Expo iOS prebuild, Firebase başlangıcını, IDFA’sız Analytics Podfile ayarını, plist eklenmesini ve dört uygulama analitik bildiriminin oluşturulmasını doğruladı. Bu kanıtlar imzalı iOS arşivi veya cihaz çalıştırması değildir.
- Chromium’da 1440×900 ve 375×812 giriş, yanlış şifre, bağlantısız veri durumları, filtre, çıkış ve yatay taşma testleri geçti. Cloud önizleme sunucusunda güvenli çerez ve kurulum durumları ayrıca doğrulandı.

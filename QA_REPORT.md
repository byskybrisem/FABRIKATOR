# Doğrulama kaydı

- Node 24 ile temiz npm kurulumu, lint, TypeScript, web derlemesi ve 46 otomatik test geçti. Testler yetersiz stok/bakiye, kredi, sipariş, kayıt taşıma, işlem tekrarı, açık onaylı sıfırlama ve kurtarmayı kapsıyor.
- Expo Doctor 20/20 geçti. İlk denemede Expo API ağına doğrudan erişim kesildi. Ortamın ağ vekiliyle tekrar çalıştırınca expo-audio için eksik expo-asset bağımlılığı bulundu ve eklendi.
- Web demosunun 20 Chromium ve 20 WebKit testi yerel tarayıcıda geçti. Yerel WebKit için sistem kitaplıkları sağlandı. Tarayıcı testlerinin güncel commit sonucu PR kontrollerinde ayrıca izlenir.
- iOS ve Android için Expo JS paketlemesi çalıştı. İmzalı App Store arşivi ve fiziksel cihaz ölçümü bekliyor.
- Dört strateji için 10.000 deterministik koşu 5 ve 30 dakika ile 1, 10 ve 100 saati kapsıyor. Her ziyaret sonunda bilanço denkliği doğrulanıyor. 3.622.829 durum geçişi gerçekleşti. İlk ölçümde 8,1 saniye ve 95.560 KiB tepe RSS görüldü. Bunlar Node simülatörünün değerleridir. Ayrıntılar qa/economy-simulation.json dosyasında. Eğlence ve uzun vadeli oyuncu tutma için gerçek oyun testi gerekir.
- Ayrı 30 günlük tekstil senaryosu, üretim sırasını, bakım ihtiyacını ve dönüş ziyaretlerinde nakit akışını kontrol ediyor.

- v5 kayıt güncellemesinde web tarayıcı paketi Chromium 21/21 ve WebKit 21/21 geçti. iOS ve Android yerel proje dosyaları Expo prebuild ile oluşturuldu. Simülatör için derleme, başlatma ve ekran görüntüsü kontrolleri eklendi. Sonuç GitHub Actions üzerinde izleniyor.

- 8f6329f simülatör koşusunda ana panel görüntüsü doğrulandı. Dış bağlantı sistem onayında kaldı ve ikinci ekran kontrolü hata verdi. Menü üzerinden gezinme testi aynı üç ekranı erişilebilir öğeler ve görüntüdeki metinlerle doğrular. [İlk simülatör koşusu](https://github.com/byskybrisem/FABRIKATOR/actions/runs/46378023902)

- Main 366e977 ile birleştirilen adayda lint uyarısız, TypeScript ve 46/46 test başarılı. Dört stratejiyle 10.000 ekonomi simülasyonu 3.622.829 durum geçişini doğruladı. iOS ve Android JS paketleri üretildi. Birleştirme sırasında web regresyonları Chromium 21/21 ve WebKit 21/21, Expo Doctor 20/20 geçti. Son main güncellemesi yalnız mobil arayüzü değiştirdi. Şirketim menüsü için gerçek iOS simülatörü sonucu PR kontrolünde izleniyor.

- 3893d47 simülatör kaydında "Ana Panel" doğrulaması geçti, ilk ekran görüntüsünde Maestro yol denetimi başarısız oldu. Düzeltme sonrasında yerelde akıştaki üç dosya adı, kabuk sözdizimi, lint, TypeScript ve 46/46 test doğrulandı. Doğrudan simülatör kanıtı yeni CI koşusundan bekleniyor. [Önceki iOS koşusu](https://github.com/byskybrisem/FABRIKATOR/actions/runs/46490611698)

# FABRİKATÖR çalışma durumu

**Sürüm geliştirme aşamasında.** Dal feat/production-tycoon, PR #11. Son sanayi paketi b16abc6. Bu dosyanın bulunduğu commit devam noktasını içerir. Güncel dal ucunu git rev-parse HEAD ile karşılaştır.

İlk paket sekiz sektörü, kuyrukları, bakım ve fireyi, doğrulanmış SQLite kopyasından kurtarmayı içeriyor. Sonraki paket sanal borsayı, görevleri, açık onaylı sıfırlamayı, yerel sesleri ve EAS profillerini ekliyor. Expo 58.1 ve Router 58.0.33 ile önceki CI sürüm uyuşmazlığı giderildi. Doğrudan expo-asset bağımlılığı Expo Doctor kontrolünde doğrulandı.

Son doğrulamalar QA_REPORT.md dosyasında. Bir sonraki koşu önce PR kontrol sonuçlarını ve devam eden işleri okumalı. CI hatası varsa kaynağını çözmeli. Başarılı paket ve inceleme sonrası sonraki geliştirme önceliği satın alma/geri yükleme ve yerelleştirme. Kalan ürün kapsamı ROADMAP.md içinde.

Apple hesabı, imza, yayıncı iletişimi ve gerçek cihaz testleri mağaza tesliminde gerekecek. Mevcut geliştirme bu girdileri beklemeden sürer. Tamamlandı bayrağı **hayır**.

92e3322 için GitHub web kontrolleri geçti. Bu pakette web kayıt şeması v5 oldu. v4 kayıtlarının kasa, stok ve hareket geçmişiyle taşınması Chromium ve WebKit üzerinde doğrulandı. macOS üzerinde imzasız iOS Release simülatör derlemesi ve üç ekranın görüntü doğrulaması PR kontrolüne eklendi. Devamda bu kontrolün sonucunu ve varsa ilk başarısız adımı incele.

8f6329f web CI geçti. iOS Release simülatör uygulaması derlendi, kuruldu ve ana panel açıldı. Sanayi ekranına dış bağlantıdan geçilirken iOS onay penceresi açıldığı için ekran testi başarısız oldu. Aynı PR'da bu akış gerçek menü düğmelerine dokunarak gezinmeye geçirildi. Güncel simülatör koşusunun üç görüntüsünü doğrula.

Main 366e977 ile entegrasyon yapıldı. Koyu ana panel ve alt sekmeler korundu. Sanayi, borsa, hedefler ve ayarlar Şirketim altında; animasyonlu atölye ve ses Fabrikam ekranında. Apple imzalama ve gönderim ayarları main sürümüyle eşleşiyor. Devam noktası bu commit için PR #11 simülatör sonucunu ve ekran görüntülerini kontrol etmek. Main gönderim sonucu PR adayını kapsamıyor.

3893d47 web CI geçti. iPhone 17 Pro Max (iOS 26.5) simülatöründe ana panel açıldı. Maestro ilk görüntüyü kendi çıktı dizini dışında kaydetmeyi reddetti. Akış artık üç göreli dosya adı kullanıyor. Devamda yeni CI koşusundaki menü geçişlerini ve görüntüleri incele.

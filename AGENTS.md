# FABRİKATÖR geliştirmesi

Önce PROJECT_STATE.md, açık PR ve CI sonuçlarını oku. Aynı paket üzerinde çalışan biri varsa çakışan değişiklik başlatma. Repo keşfinde CLAUDE.md içindeki graf ve kaynak doğrulama yönergelerini kullan.

Ekonomi işlemleri kuruş cinsinden tam sayılarla ortak motordan geçer. Mobil kayıt, hareket defteri ve kurtarma kopyası aynı SQLite işlemi içinde güncellenir. Eski kayıtları, çevrimdışı teslimi, yeniden açılışı ve çift dokunmayı test et. Web demosu aynı muhasebe kurallarını kullanır.

Özellik dalına göndermeden önce ilgili testleri, ardından lint, TypeScript, tüm testler ve hedef platform paketlemesini çalıştır. CI ve inceleme sonucunu kaydet. Her oturumda PROJECT_STATE.md ve ilgili doğrulama belgelerini güncelle. Fiziksel cihaz, simülasyon, JS paketi ve imzalı arşiv kanıtlarını ayrı tut.

## Kalıcı paralel CI standardı
- Bağımsız build, test, lint, QA ve doğrulama görevlerini GitHub Actions matrix/jobs ile izole biçimde paralelleştir. Üst sınır 20 eşzamanlı iş; hesap kotası, macOS limiti, maliyet ve mevcut iş sayısı daha düşükse gerçek sınırı uygula. 20'ye ulaşmak için boş veya tekrarlanan iş oluşturma.
- Önce görev bağımlılıklarını çıkar; paylaşılan mutable veritabanı, imzalama, migration, release, deployment ve yayın işlemlerini gerekli doğrulamalara bağla. Testleri ve kaliteyi azaltma. Matrix için fail-fast: false; sonunda tüm gerekli sonuçları kontrol eden gate kullan. Başarılı işleri gereksiz yeniden çalıştırma.
- Cache anahtarları içerik/lockfile temelli, artifact isimleri benzersiz, runner diskleri izole olsun. GitHub-hosted runner'ları ilgili yazılımın geliştirme, test, derleme ve dağıtım işleri için kullan. Bağımsız içerik üretimi için yetkili ve maliyeti onaylı self-hosted/harici altyapı kullan; otomatik ücretli kapasite açma, kota dolanma veya boş runner tüketme.
- Devam eden işi iptal etme/yeniden başlatma. Yeni değişiklikleri ayrı dalda test et. Main'e alma, production ve imzalama mevcut izin kurallarına bağlıdır. Gerçek CI sonuçları olmadan başarı iddia etme.

# CLAUDE.md

## Kod keşfi kuralları

- Kod keşfi için Graphify'ı öncelikli kullan. Önce kod grafiğinde ilgili fonksiyonları, bağımlılıkları ve çağrı ilişkilerini bul (`graphify_find`, `graphify_callers`, `graphify_node`, `graphify_file_neighbors`, `graphify_impact`, `graphify_tests_for`, `query_graph`).
- Yalnızca değişiklik veya doğrulama için gereken dosyaları oku. Gereksiz tam depo taraması yapma.
- İşe başlamadan indeks güncelliğini kontrol et: Graphify sonucundaki `commitSha` ile `git rev-parse HEAD` değerini karşılaştır. Farklıysa, `git diff --stat <commitSha> HEAD` ile o commit'ten sonra değişen dosyaları bul ve bunlar için grafiğe güvenmeyip dosyayı doğrudan oku.
- Graphify sonucu boş, kısmi (`coverage` notu) veya yetersizse normal dosya okumasına/metin aramasına geç. Sabit metinler, yapılandırma değerleri ve indekslenmemiş dosyalar için metin araması kullan.
- Gereksiz araç çağrılarını azalt, ancak test ve güvenlik doğrulamalarını asla atlama.

## Güncel kütüphane belgeleri (Context7)

- Kütüphane, framework veya platform API'sine bağlı bir işte (Expo, Expo Router, React Native, expo-sqlite, IndexedDB/Service Worker web API'leri, TypeScript, Playwright, GitHub Actions) güncel davranıştan emin değilsen önce Context7 ile belgeyi kontrol et: `resolve-library-id` ile kütüphaneyi bul, ardından `query-docs` ile tek bir konuyu sor.
- Özellikle sürüm yükseltme, yeni API kullanımı, yapılandırma (`app.json`, Expo SDK, Metro), SQLite işlem/sorgu davranışı ve derleme hatalarında kullan; projede kullanılan sürümü (`package.json`) sorguda belirt.
- Gereksiz yere çağırma: kütüphaneye dayanmayan oyun mantığı, ekonomi hesapları, yeniden düzenleme veya genel programlama soruları için kullanma. Bir soru için en fazla üç Context7 çağrısı yap.
- Sorgulara gizli bilgi, kişisel veri veya oyuncu kaydı koyma.

## Kalıcı paralel CI standardı
- Bağımsız build, test, lint, QA ve doğrulama görevlerini GitHub Actions matrix/jobs ile izole biçimde paralelleştir. Üst sınır 20 eşzamanlı iş; hesap kotası, macOS limiti, maliyet ve mevcut iş sayısı daha düşükse gerçek sınırı uygula. 20'ye ulaşmak için boş veya tekrarlanan iş oluşturma.
- Önce görev bağımlılıklarını çıkar; paylaşılan mutable veritabanı, imzalama, migration, release, deployment ve yayın işlemlerini gerekli doğrulamalara bağla. Testleri ve kaliteyi azaltma. Matrix için fail-fast: false; sonunda tüm gerekli sonuçları kontrol eden gate kullan. Başarılı işleri gereksiz yeniden çalıştırma.
- Cache anahtarları içerik/lockfile temelli, artifact isimleri benzersiz, runner diskleri izole olsun. GitHub-hosted runner'ları ilgili yazılımın geliştirme, test, derleme ve dağıtım işleri için kullan. Bağımsız içerik üretimi için yetkili ve maliyeti onaylı self-hosted/harici altyapı kullan; otomatik ücretli kapasite açma, kota dolanma veya boş runner tüketme.
- Devam eden işi iptal etme/yeniden başlatma. Yeni değişiklikleri ayrı dalda test et. Main'e alma, production ve imzalama mevcut izin kurallarına bağlıdır. Gerçek CI sonuçları olmadan başarı iddia etme.

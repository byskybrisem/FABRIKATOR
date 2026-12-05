# CLAUDE.md

## Platform kararı (kalıcı)

- FABRİKATÖR yalnız iOS ve Android mobil oyunudur. Web oyun sürümüyle zaman harcama: web'e özel render, tarayıcı ve arayüz testi geliştirme veya zorunlu CI'a ekleme.
- Ortak oyun motoru, ekonomi ve 3B mantık testlerini (`npm test`) koru; Android uyumluluğunu koru.
- GitHub Pages yalnız gizlilik ve destek sayfaları içindir; bozma.
- Öncelik iOS native performansı, gerçek cihaz uyumluluğu ve Maestro testleri. Testleri geçirmek için mobil kalite standardını düşürme.
- CI'ı periyodik sorgulama; PR olaylarını bekle.

## Devir dosyası (handoff.md)

- Her yeni geliştirme oturumunun başında kökteki `handoff.md`'yi oku; aktif görev, dal ve devam noktası oradadır.
- Önemli bir geliştirme adımı bitince ve bağlam sınırına yaklaşmadan önce `handoff.md`'yi güncelle; teslimatta son durumu (testler, PR, kalan işler) kaydet.
- `handoff.md` kısa ve güncel kalır: döküm, kod kopyası, gizli anahtar veya kişisel veri yok. Teknik dersler `.claude/napkin.md`'ye yazılır.

## Kod keşfi kuralları

- Kod keşfi için Graphify'ı öncelikli kullan. Önce kod grafiğinde ilgili fonksiyonları, bağımlılıkları ve çağrı ilişkilerini bul (`graphify_find`, `graphify_callers`, `graphify_node`, `graphify_file_neighbors`, `graphify_impact`, `graphify_tests_for`, `query_graph`).
- Yalnızca değişiklik veya doğrulama için gereken dosyaları oku. Gereksiz tam depo taraması yapma.
- İşe başlamadan indeks güncelliğini kontrol et: Graphify sonucundaki `commitSha` ile `git rev-parse HEAD` değerini karşılaştır. Farklıysa, `git diff --stat <commitSha> HEAD` ile o commit'ten sonra değişen dosyaları bul ve bunlar için grafiğe güvenmeyip dosyayı doğrudan oku.
- Graphify sonucu boş, kısmi (`coverage` notu) veya yetersizse normal dosya okumasına/metin aramasına geç. Sabit metinler, yapılandırma değerleri ve indekslenmemiş dosyalar için metin araması kullan.
- Gereksiz araç çağrılarını azalt, ancak test ve güvenlik doğrulamalarını asla atlama.

## Güncel kütüphane belgeleri (Context7)

- Kütüphane, framework veya platform API'sine bağlı bir işte (Expo, Expo Router, React Native, expo-sqlite, TypeScript, GitHub Actions) güncel davranıştan emin değilsen önce Context7 ile belgeyi kontrol et: `resolve-library-id` ile kütüphaneyi bul, ardından `query-docs` ile tek bir konuyu sor.
- Özellikle sürüm yükseltme, yeni API kullanımı, yapılandırma (`app.json`, Expo SDK, Metro), SQLite işlem/sorgu davranışı ve derleme hatalarında kullan; projede kullanılan sürümü (`package.json`) sorguda belirt.
- Gereksiz yere çağırma: kütüphaneye dayanmayan oyun mantığı, ekonomi hesapları, yeniden düzenleme veya genel programlama soruları için kullanma. Bir soru için en fazla üç Context7 çağrısı yap.
- Sorgulara gizli bilgi, kişisel veri veya oyuncu kaydı koyma.

## Opus + Sonnet iş akışı (kalıcı)

Opus ana yönetici ve mimardır; Sonnet (`uygulayici` alt ajanı, `.claude/agents/uygulayici.md`) uygulayıcıdır. Bu düzen kullanıcıdan rutin onay istenmeden uygulanır.

- **Opus:** görevi analiz eder, mimariyi belirler, işi kapsamı net parçalara bölüp `uygulayici`'ya dağıtır. Görevde dosyaları, beklenen davranışı, kabul ölçütünü ve çalıştırılacak testleri açıkça yazar. Ayrık dosya kümeleri paralel ajanlara verilebilir.
- **Sonnet:** mümkün olan bütün kod geliştirmelerini, arayüzleri, testleri, simülasyon/denge betiklerini ve hata düzeltmelerini yapar; ilgili testleri çalıştırır; kısa değişiklik özeti + test kanıtı (komut, geçen/kalan sayısı) döner. Commit/push yapmaz.
- **İnceleme döngüsü:** Opus bütünleşik farkı (`git diff`) ve kritik sistemleri inceler, sorunları belirler, düzeltmeyi yine Sonnet'e verir; Sonnet düzeltip testleri tekrar çalıştırır. Döngü temiz olana kadar sürer.
- **Son kalite kontrolü ve entegrasyon** Opus'tadır: son test/tsc doğrulaması, commit, push, PR ve CI olaylarını izleme.
- **Opus'ta kalan sorumluluklar (devredilmez):** kayıt (save) şeması ve göçü, kritik ekonomi kararları, satın alma, güvenlik, yayın/build/sürüm kararları. Sonnet bunlara dokunmaz, ihtiyaç görürse raporlar.
- **Opus doğrudan uygulama yapmaz,** yalnız gerçekten gerektiğinde yapar: tek satırlık işler, yukarıdaki devredilmez alanlar, alt ajanın çözemediği kritik düzeltmeler. Rutin dosya okuma, rutin test koşturma ve gereksiz kod yazımı Sonnet'e bırakılır.
- **Bağlam ekonomisi:** Graphify (kod keşfi), Napkin (`.claude/napkin.md` runbook'u, oturum başında okunur ve derslerle güncellenir), Caveman (kısa ara iletişim; kod, commit ve kullanıcı teslim metni normal dilde), RTK (kuruluysa; komut çıktısı sıkıştırma) ve uygun diğer skill'ler kullanılır. Gereksiz alt ajan açılmaz; aynı bağlamı tekrar türetecek iş için açık ajana `SendMessage` ile devam edilir.
- **Devir:** önemli ilerlemelerde `handoff.md` güncellenir (bkz. yukarıdaki devir kuralları).

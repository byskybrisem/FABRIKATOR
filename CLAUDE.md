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

## Opus + Sonnet iş akışı

- Ana oturum Opus 5.5 (High) iken plan, mimari ve kritik kararlar ana oturumda kalır.
- Kapsamı net ve birkaç dosyalık uygulama işlerini, test yazmayı ve log incelemeyi `uygulayici` alt ajanına (`.claude/agents/uygulayici.md`, Sonnet) devret. Görevde dosyaları, beklenen davranışı ve çalıştırılacak testleri açıkça belirt.
- Alt ajan yalnız değişiklik özetini ve test sonuçlarını döner; commit/push yapmaz. Ana oturum `git diff` ile farkı topluca inceler, son kararı verir ve commit eder.
- Tek satırlık işler için alt ajan açma; doğrudan yap.
- Kayıt (save) şeması, satın alma ve yayın/build kararları her zaman ana oturumda kalır; alt ajana devredilmez.

## Opus yönetici / Sonnet uygulayıcı çalışma düzeni (kalıcı)

- Opus ana beyin, mimar ve yöneticidir: mimariyi, ekonomik modeli (sabitler, fiyat eğrileri, değişmezler) ve görev dağılımını belirler; rutin kodlama ve uzun log incelemesiyle token harcamaz.
- Sonnet (`uygulayici`) mümkün olan bütün uygulama işlerini yapar: kod, arayüz, test, simülasyon, hata düzeltme. Sonuçları kısa ve kanıta dayalı raporlar (değişen dosyalar, komutlar, geçen/kalan sayıları).
- Paralel ajanlara ayrık dosya kümeleri verilir; ortak dosyanın tek sahibi olur.
- Opus bütünleşik farkı (`git diff`) inceler, sorunları listeler; düzeltmeleri Sonnet yapar; son doğrulama, commit, PR ve merge Opus'tadır.
- Kritik ekonomi, kayıt şeması, güvenlik ve satın alma kararları yukarıdaki kurallara göre ana oturumda kalır.

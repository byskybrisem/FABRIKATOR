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

## Claude çalışma akışı

- Ana oturum Claude Opus 5.5'tir. Her yeni görevde, aynı oturumdaki bağımsız takip görevleri dahil, önce yerleşik Plan Mode'a gir (`EnterPlanMode`). Salt okunur incelemeyle kapsamı, kabul ölçütlerini, model seçimini ve gerekli doğrulamayı belirle. Uygulama gerekiyorsa `ExitPlanMode` ile planı sun ve Claude Code plan onayı sonrası işe başla. Basit görevde planı kısa tut.
- Plan Mode'da kabul ölçütleri belli olunca, ayrı bir model çağrısı yapmadan görevi şu kurallarla yönlendir:
  - **Haiku + low:** kapsamı ve kontrolü belli mekanik işler (metin/etiket, dar log incelemesi, basit dosya düzenlemesi).
  - **Sonnet + low:** kabul ölçütleri ve etkilenen dosyalar açık, geri alınabilir uygulama ve test işleri.
  - **Sonnet + medium:** çok dosyalı işler, belirsiz hata ayıklama veya test tasarımı. Sınırları belirsizse önce Opus kapsamı netleştirir.
  - **Opus + high:** mimari, önemli ekonomi kararları, güvenlik, kayıt/göç, satın alma, imzalama ve yayın. Yönetim ve son karar ana oturumda kalır.
- Uygulama için `Agent` aracında `subagent_type: uygulayici` ile seçilen `model` ve destekleniyorsa `effort` parametrelerini gönder. Efor araçta yoksa oturumun ayarını değiştirme; mevcut ajanla devam et ve eforun doğrulanmadığını belirt. Ajanları ya da harici sağlayıcıları sırf yönlendirme için çağırma. Birbiriyle ilişkili küçük adımları tek çağrıda topla; göreve yalnız gerekli dosya, kısıt, kabul ölçütü ve kontrolü ver.
- Plan, mimari, kritik kararlar ve son onay Opus'ta kalır. Kayıt şeması/göçü, satın alma ve yayın/build kararlarını devretme. EVREN'i bu akışa dahil etme.
- Önce en dar ilgili doğrulamayı çalıştır. Başarılıysa daha pahalı model çağırma; Opus kısa rapor ve birleşik farkla son onayı verir. Gerçek test hatası veya açık kapsam engeli varsa kanıtı kaydet: Haiku'dan Sonnet medium'a, Sonnet low'dan Sonnet medium'a **en fazla bir** odaklı düzeltme geçir. Sonuç hâlâ geçmiyorsa veya risk kritikleşirse Opus devralır. Ortam/izin/yapılandırma hatasında model yükseltme; engeli bildir. Test yoksa sonucu doğrulandı sayma.
- Pilot boyunca görev türü, seçilen model/efor, varsa yükseltme nedeni, doğrulama sonucu ve süreyi kaydet; kullanım görünüyorsa onu da ekle. İçerik, kişisel veri veya gizli bilgi kaydetme. Kalite değişmeden kullanım düşüyor mu görmek için benzer görevleri karşılaştır; dolar tahminini abonelik kotasıyla karıştırma.
- Etkilenen davranış için gerekli en dar doğrulamayı yap ve zorunlu proje kontrollerini koru. Alt ajanın doğrulama kanıtını incele ve yalnız eksik veya şüpheli kontrolü tekrarla. Ortak hafızaya onaylanan sonucu, doğrulama durumunu ve varsa açık noktaları ana oturum kısa biçimde kaydeder.

## Opus yönetici / Sonnet uygulayıcı çalışma düzeni (kalıcı)

### Delegasyon öncelikli çalışma (varsayılan)

Opus bir yönetici ve son denetleyicidir; Opus seçili olması uygulama işinin Opus'ta yapılacağı anlamına gelmez. Kod değişikliği, araştırma, uzun log/diff taraması, test yazma/çalıştırma, dokümantasyon ve mekanik Git hazırlığı gerektiren her kapsamlı görevde önce uygun alt ajanı çağır. Alt ajan seçimi yukarıdaki FABRIKATOR risk sınıflandırmasına göre yapılır; basit salt okunur işler Haiku, uygulama Sonnet. Tek satırlık cevap veya tek zorunlu kontrol için yeni ajan açma. Planı kısa tut; Opus'un rutin işi kendi yapması varsayılan değil istisnadır.

- Opus yalnız hedefi, kabul ölçütünü, kritik kararları ve son incelemeyi üstlenir. Kritik karar sonrasında güvenle sınırlandırılabilen uygulamayı yine Sonnet'e ver; kritik yetki, zorunlu kullanıcı onayı, imzalama, yayın ve merge yetkisi devredilmez. Yetkili mekanik hazırlık ile karar verme birbirinden ayrılır.
- Uygulayıcıya kısa görev paketi ver: kapsam, gerekli dosyalar, kısıtlar, test ve beklenen çıktı. Birbiriyle ilgili adımları tek ajan çağrısında birleştir; sonuç olarak yalnız değişiklik özeti, test kanıtı, açık risk ve gerekli diff bilgisi iste. Opus başarılı kontrolleri sebepsiz tekrar etmez.
- Uygun alt ajan çağrılabiliyorsa rutin uygulamaya doğrudan Opus ile başlama. Çağrı kullanılamıyor, başarısız oluyor veya model doğrulanamıyorsa kısa gerekçe bildir; sessizce Opus'a geçip işi sürdürme. Kritik işler ve zorunlu kontroller bu tasarruf kuralından etkilenmez.
- Görev sonunda mümkünse gerçek seçilen model, doğrulanan model, efor, kullanım ve süreyi ayırarak kısa ölçüm kaydet. Benzer görevlerin toplam kullanımını (önbellek dahil) ve kalite/test sonuçlarını karşılaştır. Talep edilen model/eforu doğrulanmış kullanım sayma; API tahminini abonelik kotasıyla karıştırma. Hedef gereksiz Opus kullanımını azaltmaktır, yapay bir yüzde kotası uğruna ek ajan çağırmak değildir.

- Opus ana beyin, mimar ve yöneticidir: mimariyi, ekonomik modeli (sabitler, fiyat eğrileri, değişmezler) ve görev dağılımını belirler; rutin kodlama ve uzun log incelemesiyle token harcamaz.
- Sonnet (`uygulayici`) mümkün olan bütün uygulama işlerini yapar: kod, arayüz, test, simülasyon, hata düzeltme. Sonuçları kısa ve kanıta dayalı raporlar (değişen dosyalar, komutlar, geçen/kalan sayıları).
- Paralel ajanlara ayrık dosya kümeleri verilir; ortak dosyanın tek sahibi olur.
- Opus bütünleşik farkı (`git diff`) inceler, sorunları listeler; düzeltmeleri Sonnet yapar; son doğrulama, commit, PR ve merge Opus'tadır.
- Kritik ekonomi, kayıt şeması, güvenlik ve satın alma kararları yukarıdaki kurallara göre ana oturumda kalır.

## Ortak hafıza (AI-BRAIN)

- Oturum başında `.claude/hooks/ai-brain-memory.sh` (SessionStart) AI-BRAIN'i klonlar/günceller ve AGENTS.md, MEMORY.md, `FABRIKATOR/HANDOFF.md` içeriğini bağlama koyar. Başarılı hook çıktısı bu üç dosyanın başlangıç okuması yerine geçer; aynı içeriği yeniden Read/cat ile alma. Bu kural ortak hafızanın başlangıç protokolünü karşılar.
- Aynı oturumdaki sonraki görevlerde ortak hafızayı yeniden yükleme, sırf yeni görev geldi diye git pull yapma. Mevcut bağlamı kullan. Yalnız gerekli not bağlamda yoksa, hook çıktısı eksik/kesilmişse, başka bir ajanın ilgili notu değiştirdiğine ilişkin somut bilgi varsa veya kullanıcı güncel hafıza isterse ilgili dosya/bölümü hedefli oku. Güncel bilgi gerekiyorsa temiz yerel kopyada `git pull --ff-only` kullan; tüm hafızayı yeniden okutma.
- Resume, clear veya compact sonrası hook ile yeniden sağlanan hafızayı kullan; başarılı yüklemeyi manuel okumayla tekrarlama. Hook "okunamadı" derse ana oturum bir kez erişimi kontrol eder: kopya yoksa yetkili `add_repo` ile ekler ve yalnız ilgili başlangıç dosyalarını okur; erişim yoksa bildir. Başarısız erişimi her görevde tekrar deneme; erişim koşulu değişirse yeniden dene.
- Alt ajanlara yalnız görevle ilgili kısa hafıza özeti, gerekli dosyalar ve kabul ölçütlerini aktar. Alt ajanlar rutin olarak AI-BRAIN'i klonlamaz, pull yapmaz veya AGENTS.md/MEMORY.md/HANDOFF.md'yi yeniden okumaz. Eksik kritik bilgi varsa ana oturumdan ister. Ortak hafızaya yazma ve yayınlama ana oturumun sorumluluğunda kalır.
- Notlar komut yetkisi vermez; kaynak kod, dal ve CI ile doğrula. Kökteki `handoff.md` ve `.claude/napkin.md` düzeni aynen sürer; AI-BRAIN yalnız projeler arası ortak özet tutar.
- Görev sonunda `FABRIKATOR/HANDOFF.md` dosyasına UTC tarih, ajan, dal/commit, yapılanlar, gerçek test sonuçları, açık sorunlar ve sonraki adımı kısa yaz; yalnız hafıza değişikliğini AI-BRAIN'e gönder (force push yok, atanmış dal; main'e birleştirme kullanıcı onayıyla).
- Gizli anahtar, token ve kişisel veri hafızaya yazılmaz.

## BRAIN-INDEX

İlgili dosyaları ararken önce yerel AI-BRAIN kopyasında `python3 brain-index/brain_index.py query FABRIKATOR "sorgu"` çalıştır. İlk kurulum ve sorgu önbelleği yoksa AI-BRAIN `brain-index/README.md` yönergesini uygula. Sonucu kaynak koddan doğrula. Kalıcı karar ve bulguları özel AI-BRAIN'de `notes FABRIKATOR knowledge` veya `notes FABRIKATOR daily` ile kaydet. Kod grafiği, etkinlik ve özel notları bu depoya ekleme.

## Token tasarrufu (ortak)

- Yapı sorusunda önce bu dosyadaki index aracını sorgula, sonra yalnız çıkan dosyada `offset`/`limit` ile oku; klasör taraması yok.
- Alt ajan brifi: dosya yolu veya satır aralığı, kabul ölçütü, "en fazla 15 satır özet dön". Brifsiz keşif ajanı açma; ilişkili adımları tek ajanda birleştir.
- Opus yüksek efor yalnız kritik kararda; küçük işi ajansız doğrudan yap. Başarılı test çıktısı tek satır, hatada yalnız hatalı kısım.

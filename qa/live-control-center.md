# FABRİKATÖR · Live Control Center

12 Aralık 2026 · Yerel doğrulama · `codex/live-liquid-glass` · taban `0010c49`

## Kapsam ve sonuçlar

| Kontrol | Sonuç |
| --- | --- |
| `npm test` | 717 geçti, 0 başarısız, 0 atlandı |
| `server/live` içinde `npm run test:e2e` | 24 geçti, 0 başarısız. Chromium, 440 × 956 ve 1440 × 900 |
| `npm run typecheck` | Geçti |
| `npm run lint` | 0 hata, değişmeyen beş dosyada 14 uyarı |
| WebKit 26.5 | 440 × 956, izleyici rolünde 11 sekme, yatay sayfa taşması ve uygulama konsol hatası yok |
| Chromium 156 | 320, 390, 440, 768, 1024, 1440 piksel genişlikte 11 sekme, yatay sayfa taşması yok |
| Yetki ve güvenlik | Geçersiz anahtar, salt okunur izleyici, yönetici, CSP, oturum kapatma, LiveOps onayı ve geri alma kontrolleri geçti |
| Yerel veri | Worker kodu, geçici bellek içi SQLite ve D1 test adaptörü. Üretim verisi kullanılmadı |

Testler hem boş hem dolu ekranları kapsıyor. İstek hatası ve çevrimdışı durumda son başarılı sonuç işaretlenerek korunuyor. Başka bir kaynağın sonuçları yeni filtre altında gösterilmiyor. Grafikler dokunma, işaretçi ve klavye ile incelenebiliyor. Hareket azaltma ve saydamlık azaltma tercihleri destekleniyor.

WebKit ekran görüntüsü alırken Playwright'ın geçici stil enjeksiyonu CSP tarafından engellendi. Ekran görüntüsü alınmadan tekrarlanan 11 sekmelik kontrolde konsol hatası çıkmadı. CSP gevşetilmedi. WebKit ve mobil ekran boyutu fiziksel iPhone veya iOS Safari testi yerine geçmez.

## Sayıların doğrulanması

Ekran görüntüleri yalnızca yerel, sentetik veri içerir. Simülasyon saati 12 Aralık 2026 15.28.32 İstanbul olarak sabitlendi.

- 5 / 15 / 30 / 60 dakikada 184 / 298 / 396 / 547 kurulum. Bugün 1.248, yedi günlük üretim 58.658. Sayaçlar, çizginin son noktası ve eğitim grafiği Worker yanıtıyla karşılaştırıldı.
- Ayrı regresyon testinde 2 kurulum ve 11 oturum için aktif sayı 2 olarak doğrulandı. Production seçilince 1 oldu. Günlük kimlikler UTC gece yarısında değişir. Gece yarısını aşan pencereler boş, ana sayaç gün başından itibaren gösterilir. Arka plana geçiş sinyali dahil olduğundan bu sayı açık soket veya kesin kişi sayısı değildir.
- Aynı kurulum ve aynı günde 18 ve 19 numaralı build kayıtlarıyla eski olayın 18 olarak kaldığı, kaynağı belirsiz eski olayın sürümünün boş kaldığı doğrulandı. Günlük build dağılımı son rapordur. Olay karşılaştırmaları yalnız olay anında bilinen sürümleri kullanır ve sınırlı olay akışına dayanır.
- AdMob tarihleri Los Angeles takvimindeki ISO günleridir. 1,50 USD, 250 gösterim, 400 istek ve 300 eşleşme için eCPM 6,00 USD, fill rate %75. Aralık dışındaki farklı para birimi toplama alınmadı. Hesap geneli gelir yalnız tüm kaynaklarda gösterilir. Kazanç tahminidir.
- Uygulama içi satın alma girişimi, başarı, kullanıcı iptali, teknik hata ve sınıflandırılamayan işlemler ayrıdır. Yinelenen teslim başarı sayılmaz. Dönüşüm işlem sayılarının oranıdır. Apple geliri doğrulaması yapılmaz. Reklam başarısı ödül teslimi / gösterim girişimidir.
- D1, D3, D7, D30 ölçümü yeni onay grupları ve kapanmış günlerin anonim toplamlarını kullanır. Testte her yaş için 4 onay ve 1 dönüş %25 verdi. Kaynak filtresinde veya ölçülemeyen günlerde oran üretilmez. Oyun başlangıcı ile onay zamanı aynı olmayabilir. İlk hareket süreleri onaydan itibaren ölçülür. Günlük eğitim adımları ve bildirilen son arka plana geçiş seviyesi, kalıcı oyuncu kaybını kanıtlamaz.

## Performans ve güvenlik sınırları

24.606 günlük satır ve 88.736 olayla tek yerel örnekte yedi günlük ilk istek 11 SQL ifadesi, aynı kapsamda önbellek isabeti 0, ardından production filtresi 5 ve tekrarı 0 kullandı. Son 50 olay 1 sorgu kullandı. Bu okumalar 0 satır yazdı. Bu sayılar D1 faturalandırılan satır veya üretim CPU ölçümü değildir. Ana akış istatistik yanıtına dahildir. Yeni periyodik istek eklenmedi. Sekmeler arasında aynı kısa süreli yanıt paylaşılıyor. Arka planda panel yenilemesi duruyor.

iOS StoreKit, uygulama dağıtım türü ve geliştirme işaretleri kullanılır. TestFlight, Sandbox ve App Review birbirinden kesin ayrılamaz. Android mağaza dağıtımı doğrulanamıyorsa bilinmeyen grubunda kalır. Karışık günlük kayıtlar production dışında kalır. İstemci beyanı kriptografik uygulama doğrulaması değildir. Mağaza sürümüyle test yapan geliştiriciler analitik onayını kapatmalıdır. Yönetici yetkileri kaynağa bağlı değildir.

## Yayın durumu

Merge, uzaktan veritabanı işlemi, deploy, build, OTA yayını veya submit yapılmadı. NEXUS ayarları değiştirilmedi. CI, imzalı arşiv, simülatör ve fiziksel cihaz doğrulaması çalıştırılmadı. Yetkili bir yayında önce D1 0006 ve 0007, ardından Worker ve son olarak mobil istemci gerekir. Eski Worker yeni isteğe bağlı alanları reddeder. Sunucu eski v1/v2 gövdelerini kabul eder. Geçmiş veriler geriye dönük doldurulmaz.

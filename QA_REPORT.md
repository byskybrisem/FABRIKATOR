# Doğrulama kaydı

## Aşama 06: ileri ekonomi ve kurumsal imparatorluk

Yerel (Linux konteyner):
- `npx tsc --noEmit` temiz; `npx eslint app src tests scripts` 0 hata (13 uyarı, test/betik dosyalarında); `npm test` 477/477 (önceki 353 + kurumsal çekirdek, komutlar, 3B, arayüz modelleri, olay/ses/danışman, denge ve göç testleri).
- Kayıt göçü (`tests/migration-corp.test.mjs`): v1.2 (main aef476e ile gerçek komutlarla üretilmiş, premium + paket + kredi içeren) ve v1.1.0 kayıtları alanları aynen korunarak açılır; kurumsal katman kapalı eklenir, kâr/özkaynak bit bit aynı; 1 sn / 3 gün / 60 gün açılışta dönem işlenmez; eski kurtarma kopyasından kurtarma; bozuk kurumsal kayıtta hata gizlenmez ve kayıt silinmez.
- Simülasyon: 10.000 koşu (10 strateji) + açık araması; değişmez ihlali 0, kayıt gidiş-dönüş 10.000/10.000. Arsa değer artışı açığı düzeltildi ve 80 koşuyla yeniden doğrulandı (hata 0, ihlal 0). Ayrıntı `docs/EMPIRE.md` §21, `qa/empire-simulation.md`.
- `npx expo export --platform ios` derlendi (Hermes 14 MB).
- 3B: kurumsal yerleşim örnekli (instanced) ve kalite kademesine göre bütçeli; yazılım GL görüntüleri yerelde incelendi.

Doğrulanamayan: yeni 13 ekranın fiziksel iPhone/Android cihazda çizimi ve akıcılığı; Maestro akışının yeni kurumsal adımları (CI simülatöründe çalışır); gerçek oyuncuyla 6–12 aylık kurumsal ilerleme (yalnız bot simülasyonu).

## Aşama 05: gelişmiş üretim sistemi (üretim ağı)

Yerel (Linux konteyner, Node 22.23):
- `npm run typecheck` temiz, `npx eslint app src scripts tests` 0 hata / 0 uyarı, `npm test` 353/353 (önceki 287 + yeni: `tests/production.test.mjs` 37 motor testi, `tests/network-ui.test.mjs` 10, `tests/visuals.test.mjs` 10, `tests/migration-net.test.mjs` 9).
- Motor testleri: katalog bütünlüğü (≥100 ürün, kalıcı kimlik, döngüsüz), arbitraj yok, gerçek komutlarla zincirler (tomruk → tahta → MDF → masa; granül → plastik gövde; bakır/yonga → sensör → kontrol ünitesi), rezervasyon (iki kez satılamaz/kullanılamaz), muhasebe (20 tohum × 320 rastgele adım: her adımda varlık − borç = özkaynak, kasa/stok ≥ 0, reddedilen komut durumu değiştirmez), fire/kalite/aşınma, kapasite, tedarik ve ithal gecikmesi, günlük talep, siparişler, çevrimdışı 8 saat, kayıt (save → read birebir), ilerleme kuralları.
- Kayıt göçü: v1.1.0 gerçek kayıtları (eski kodla, main dd84547, gerçek komutlarla üretildi: süren atölye işi, sanayi kuyruğu, rezerveli sipariş, kredi, mevduat, görev ödülleri) yeni sürümde alanları aynen korunarak, boş ağla ve özkaynak değişmeden açılır; 1 sn / 3 gün / 60 gün sonra ve ikinci açılışta tutarlı; eski biçimli kurtarma kopyasından kurtarma; bozuk ağ kaydında hata gizlenmez ve kayıt silinmez.
- Denge (`npm run test:balance`, 10.000 ağ tohumu + 10.000 eski atölye tohumu, ~35 sn, deterministik): reddedilen komut 0, bütün değişmez denetimleri geçti. Açık arama a–f geçti (al→sat kârsız, en iyi −%9,8; kapalı kalma 8 saat = 30 gün; kuyruğa al/iptal sapma 0; talep aşımı, rezerveli satış ve 140 bozuk miktar reddedildi).
- İlerleme (`node scripts/balance.mjs --progress`, 64 tohum × 180 gün): her kolda ağ hattı 91–129. gün (medyan 120). Ayrıntı `docs/PRODUCTION.md`.
- `npx expo export --platform ios` derlendi (2.306 modül, Hermes 13 MB; 150 ağ ürün görseli toplam 2,6 MB, her biri < 25 KB).
- CI (PR #36, 78be080): `FABRIKATOR Mobile` yeşil; `iOS 3D Scene` **tam geçti** (Release simülatör derlemesi + Maestro). Genişletilen akış: Üretim → Hatlar (mobilya hızar hattı gerçek komutla satın alınır, hat kartı `line-L1` görünür) → Katalog → ilk ürün detayı → Ağ tedariki. Görüntüler: `docs/images/production/ios-ag-*.jpg`. Görüntüde bulunan sorun (varsayılan kâr sırasının tepesinde kilitli ürünler) giderildi: erişilebilir ürünler önce.

Doğrulanamayan: fiziksel iPhone/Android cihazda yeni ekranların akıcılığı ve 150 görselin bellek etkisi; gerçek oyuncuyla 3–6 aylık ilerleme (yalnız bot simülasyonu).

## Aşama 04: premium 3B varlıklar ve yaşayan sanayi dünyası

Yerel (Linux konteyner, Node 22.23, Blender 5.3 bpy, Chromium yazılım GL):
- `npm run typecheck` temiz, `npm run lint` 0 hata/0 uyarı, `npm test` 94/94 (önceki 82 + 12 yeni `tests/world.test.mjs`: varlık kaydı ve bütçe, model yükleme ve geometri paylaşımı, eksik paket/varlık, makine animasyon geçişleri ve andon, gerçek tekstil üretimi (`plantBuy` → `plantStart` → bitiş → `plantSell`) ile sahne bağı, parsel durumları, kalite profilleri, işçi kalabalığı, 100+ ürün ailesi, ses manzarası, gün/gece + temizlik/yeniden açma, sektör paket işaretleri), `npm run test:balance` geçti.
- `npm run test:scene` 10/10 (isteğe bağlı yerel görsel araç; platform kararıyla zorunlu CI'dan çıkarıldı) (8 önceki + gerçek sanayi üretimi/işçi/teslimat, bölge genel görünümü LOW/HIGH, gece, yedi sektör yakın çekimi). Temizlik: sahne geometrisi 0; doku LOW 0, PBR profillerinde three'nin paylaşılan DFG LUT dokusu 1 (PMREM ortam haritası bırakılıyor).
- `npx expo export --platform ios` derlendi (üç paketle 7,5 MB Hermes; bütün paketlerle CI çıktısına bakın).
- Blender: 11 paket, 48 varlık; hepsi `build-report.json`'da üçgen/düğüm/işaret/malzeme kaydıyla. Bütçeler testte (paket ≤ 30 bin üçgen).

Ölçüm (yazılım GL, telefon değil): atölye görünümü LOW 57 çizim çağrısı / 36,9 bin üçgen, MEDIUM/HIGH 119 / 145 bin. Bütün sanayi bölgesi genel bakış (7 fabrika): LOW 196 / 125 bin, HIGH 424 / 374 bin (gölge geçişi dahil). Kare hızları yazılım GL'dedir (LOW 30, MEDIUM 6,7, HIGH 3,3); telefon GPU'sunda ölçülmedi, 30/60 fps hedefleri doğrulanmış sayılmaz.

Ekran görüntüleri (gerçek WebGL çizimi, `docs/images/world/`): `before-after.jpg` (Aşama 02 → 04), `district-high.jpg`, `district-low.jpg`, `district-night.jpg`, `plant-running.jpg`, `plant-closeup.jpg` (işçiler), `logistics.jpg` (kamyon + forklift), `sector-*.jpg` (yedi sektör; gıda arızalı, metal aşınmış), `breakdown.jpg`, `focus-machine.jpg`, `completed.jpg`, `running-low.jpg`, `running-high.jpg`.

Görsel inceleme bulguları ve düzeltmeler: çatı makasları sahneyi kapatıyordu (kaldırıldı); atölye teslimat kamyonu sol duvarın arkasında kalıyordu (ön yola alındı); ayrıntı normal haritası betonda fazla gürültülüydü (azaltıldı); gece yeterince karanlık değildi (ortam ışığı ve gökyüzü rengi düzeltildi); genel bakışta çizim çağrısı yüksekti (parsel statikleri birleştirildi, uzak görünümde LOD1).

CI (PR #27):
- `FABRIKATOR Mobile` (lint, tip, 96 test, denge, expo check, doctor, iOS/Android paketleme) yeşil. Tarayıcı/WebGL testi platform kararıyla zorunlu CI'dan çıkarıldı (yalnız mobil).
- `iOS 3D Scene` 466b44d'de **tam geçti**: Release simülatör derlemesi, kurulum, Maestro oyuncu akışı (menü, şirket kurma, personel, tedarik, üretim başlatma, Fabrika 3B sahnesinde "Üretimde", grafik kalitesi değişimi, Görevler, Mağaza, Sanayi, Borsa) ve OCR denetimi. Görüntüler `docs/images/world/ios-*.jpg`.
- iOS akışında bulunan ve giderilen gerçek sorunlar: (1) açılış menüsü açıkken arkadaki 3B sahne kurulup çiziliyordu (JS iş parçacığı meşgul, menü formu gecikti; `sceneGate`), (2) GPU'suz CI simülatöründe otomatik HIGH profil JS iş parçacığını ~20 sn kilitliyordu; simülatör artık otomatik LOW başlar (fiziksel cihaz profili değişmez) ve `FrameGovernor` art arda aşırı yavaş karelerde hemen kademe düşürür, (3) Maestro'nun sayfa sonundaki butonu ortalayamaması (%90 görünürlük).
- CI görüntüsünde gece aydınlatmasının LOW profilde okunamayacak kadar koyu olduğu görüldü: gece okunaklılık tabanı yükseltildi, LOW'a gece dolgu ışığı eklendi, HIGH'ta ortam yansıması gece kısıldı (`night-low.jpg`, `night-high.jpg`).

Doğrulanamayan: fiziksel iPhone/Android cihazda kare hızı, ısınma, pil ve bellek (cihaz erişimi yok); ses karışımının gerçek hoparlörde dengesi; Android emülatör akışı (CI'da yalnız Android paketleme).

## Entegrasyon: PR #11 (sanayi üretimi) + Aşama 03 arayüzü

- `feat/production-tycoon` (PR #11) bu dala birleştirildi; Codex'in ekonomi, kayıt (v5, kurtarma, açık onaylı sıfırlama), sanayi, borsa, ödüllü görevler, ses ve EAS işleri korundu. PR #11 ekranları (Sanayi, Borsa, Hedefler, Gizlilik, Ayarlar) yeni tasarım sistemine taşındı; komutlar ve kurallar değişmedi.
- Yerel: `npm run lint` 0 hata/0 uyarı (PR #11 yapılandırması), `npm run typecheck` temiz, `npm test` 82/82, `npm run test:balance` (10.000 koşu) geçti, `npx expo install --check` temiz, `npm run doctor` 20/20.
- PR #11'in ayrı iOS iş akışı (`ios-simulator.yml`, "Ana Panel" metnine bağlı) yeni arayüzle geçersizdi; tek iOS iş akışında (`ios-scene.yml`) birleştirildi. Akış Sanayi ("Dokuma tezgâhı") ve Borsa ekranlarını da doğrular; PR #11'in OCR ekran denetimi (`scripts/ios/check-screen.swift`) korunarak bu akışa bağlandı.
- **iOS simülatör (616d090, PR #25 son head): tam geçti.** Release derleme, kurulum ve Maestro oyuncu akışı iOS 26.5 / iPhone 17 Pro'da uçtan uca geçti: açılış menüsü, şirket kurma, Personel'de çalışanı hatta atama, Tedarik'te ham madde alımı, ürün detayından üretim başlatma, Fabrika 3B sahnesinde "Üretimde" durumu, grafik kalitesi değişimi, Görevler, Mağaza, Sanayi ("Dokuma tezgâhı") ve Borsa. OCR denetimi Fabrika/Sanayi/Borsa görüntülerinde beklenen metni doğruladı. Görüntüler: `docs/images/ui/ios-*.jpg`. PR #25 bu head ile main'e birleştirildi (041454a); PR #11 de birleşmiş sayıldı.
- iOS akışındaki son engelin kök nedeni (tanı görüntüleriyle): Maestro alt kenardaki butonu görünür sayıp sekme çubuğuna dokunuyordu; uygulama hatası değildi. Kaydırılan öğeler ortalanarak (`centerElement`) giderildi.
- iOS simülatör kanıtı (Aşama 03 dalı, önceki koşular): Release derleme, kurulum, açılış menüsü, şirket kurma, Fabrika 3B sahnesi, Personel atama ve Tedarik alımı iOS 26.5 / iPhone 17 Pro'da geçti. iOS'a özgü iki hata bulundu ve giderildi: SVG geçişinde rgba alfasının uygulanmaması (butonlarda opak beyaz kutu) ve Maestro klavye/metin alanı adımlarının güvenilmezliği. GitHub macOS runner kapasitesi nedeniyle iki koşu hiç başlamadı (kod dışı).

## Aşama 03 (premium oyun arayüzü)

Yerel (Linux konteyner, Node 22.23):
- `npm run typecheck` temiz. `npm test` 71/71 (önceki 58 + 13 yeni: para/süre biçimleri, WCAG kontrastı, üretim danışmanının motorun `start` sınırı ve gerçek satış sonucuyla eşleşmesi, ilerleme koşulları, bildirim tekrar koruması/birleştirme/okundu, satış bildiriminde gerçek kasa farkı, kritik uyarılar, tercih ayrıştırma ve şirket kurmanın kaydı silmemesi).
- Lint (eslint-config-expo 58, depoya eklenmeden): 0 hata, 1 uyarı (`src/workshop.ts` kullanılmayan disable yorumu; PR #11 çakışmasını önlemek için dokunulmadı). Main'deki 9 hata giderildi.
- Emoji taraması (`app`, `src`, `web` metinleri): sistem emojisi yok.
- Gerçek etkileşim (react-native-web önizleme + Chromium yazılım GL, 393×852, gerçek SQLite web kaydı): açılış menüsü → şirket kur → çalışanı hatta ata → ham madde al → ürün detayından üretim başlat (bildirim, kasa −₺500, ilerleme, 3B durum "Üretimde") → 60 sn sonra mamul depoda → satış (+₺7.775 bildirimi) → tüm alt ekranlar, kilit açıklaması, bildirim merkezi. Görüntüler: `docs/images/ui/after-*.jpg`, önceki arayüz `before-*.jpg`.
- Bağımsız görsel inceleme 15 bulgu verdi (4 yüksek); hepsi giderildi ve yeniden görüntülendi.
- Bulunan ve giderilen mevcut hata: expo-router 58'de `href: null` rotayı erişilemez yapıyordu (main'de Siparişler, Finans, Banka açılmıyordu).
- Oyunun web sürümü olmayacak (kullanıcı kararı): web demo testleri (`tests/web_browser.py`) ve web oyununun Pages yayını kaldırıldı; Pages yalnız gizlilik/destek sayfalarını yayımlar. 3B sahne (motor) testi CI'da kalır. Yukarıdaki react-native-web önizlemesi yalnız ekran görüntüsü aracıydı, ürün değildir.

CI (PR #25): sonuçlar aşağıya işlenecek.

Doğrulanamayan: fiziksel iPhone'da görünüm, ses/titreşim hissi, kare hızı, pil ve ısınma; Dynamic Island'lı cihazda güvenli alan yalnız simülatör/önizlemeyle denetlendi.

## Aşama 02 (grafik motoru)

Yerel (Linux konteyner, Node 22.23):
- `npm run typecheck` geçti. `npm test` 58/58 (önceki 37 + 21 yeni: olaylar, sahne, kamera, etkileşim, kalite, prefab, GLB).
- Lint (eslint-config-expo 58, depoya eklenmeden): yeni hata yok. `main` üzerinde önceden var olan 9 hata / 4 uyarı aynen duruyor (`src/ui.tsx` ref erişimi, `src/session.tsx` effect içi setState).
- `npx expo install --check` temiz. `npx expo export --platform all` iOS ve Android paketlerini üretti. iOS Hermes paketi 2,85 MB'tan 5,30 MB'a çıktı (three.js).
- `npm run test:scene` (Chromium, yazılım WebGL/SwiftShader) 8/8: üç profil çizimi, dokunarak makine seçimi ve odak, sürükleme, iki parmak yakınlaştırma, boş sahnede çizimin durması, duraklat/sürdür, gerçek `finish` komutuyla ürünlerin depoya geçmesi ve `PRODUCTION_COMPLETED`, arıza ikazı, temizlik.
- Temizlik: dispose sonrası sahne geometrisi 0, sahne dokusu 0. PBR profillerinde three'nin paylaşılan DFG LUT dokusu (1) kalır, GL bağlamıyla silinir. three r187 gölge derinlik dokusu sızıntısı bulundu ve giderildi.
- Ölçüm (yazılım GL, 430x460, telefon değil): LOW 30 fps / 50 çizim çağrısı / 4.500 üçgen; MEDIUM 17 fps / 101 / 11.272; HIGH 5,3 fps / 99 / 11.080 (2x çözünürlük, MSAA, yazılım). Telefon GPU'sunda kare hızı ölçülmedi; 30/60 fps hedefleri doğrulanmış sayılmaz.

Ekran görüntüleri (gerçek WebGL çizimi): `docs/images/scene-running-high.jpg`, `scene-focus-machine.jpg`, `scene-breakdown.jpg`, `scene-running-low.jpg`.

iOS (`.github/workflows/ios-scene.yml`, macOS 26, iOS 26.5 simülatör, iPhone 17 Pro):
- Expo prebuild, CocoaPods ve expo-gl yerel modül bağlantısı geçti. İmzasız Release simülatör derlemesi iki koşuda başarılı (yaklaşık 50 dk), uygulama kuruldu ve açıldı.
- Fabrikam ekranında 3B sahne simülatörde çizildi: `docs/images/ios-sim-fabrikam.jpg` (açılış geçişi sırasında). Sekme ikonları SVG, emoji yok.
- Maestro akışı tam geçmedi: ilk koşuda sekme etiketi seçicisi, ikincisinde sekme çubuğundan başlayan kaydırma. İkisi de düzeltildi (790924c). Üçüncü koşu GitHub macOS runner kapasitesi nedeniyle başlamadı. Üretim başlatılmış sahnenin iOS görüntüsü bu yüzden yok.
- Simülatör GL'i CI'da yazılım çizimiyle yavaş; cihaz performansı hakkında bilgi vermez.

Doğrulanamayan: fiziksel iPhone'da çizim, pil tüketimi ve ısınma; imzalı App Store derlemesinde expo-gl (EAS iş akışı elle tetiklenir, bu aşamada çalıştırılmadı).

## PR #11 (sanayi üretimi) doğrulama geçmişi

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


## Gelir güncellemesi (monetization)

- `npm test` 216/216, `tsc`, `eslint`, `expo-doctor` 20/20, `expo export` (iOS+Android) ve `expo prebuild` (iOS+Android; Info.plist/Manifest'te AdMob, ATT, SKAdNetwork) geçti. `npm run test:balance` ekonomi değişmezi (`varlık − borç = özkaynak`) `grants` ile korunuyor.
- Mantık Node testleriyle doğrulandı: ödül defteri/idempotency, günlük/reklam sınırları, JWS zinciri (üretilmiş test zinciri + gerçek Apple Root G3 parmak izi), satın alma akış sırası, reklam kapısı, analitik KPI, bildirim zamanlama.
- Cihazda/simülatörde DOĞRULANMADI: StoreKit/Play, AdMob, bildirimler, mağaza ve lüks görünümün görseli. Bkz. `docs/monetization/SANDBOX_TEST_PLAN.md`.

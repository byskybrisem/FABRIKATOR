# Doğrulama kaydı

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

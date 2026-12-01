# Doğrulama kaydı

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

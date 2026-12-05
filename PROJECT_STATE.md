# FABRİKATÖR çalışma durumu

**Aşama 04 (premium 3B dünya):** Blender (bpy 5.3) varlık hattı, 11 model paketi (7 sektör fabrikası + teknoloji modülleri, mobilya atölyesi, eklemli işçi, forklift/transpalet/kamyonlar, bölge dekorları ve parsel durumları), sanayi bölgesi haritası (parseller kayıttan: kilitli / açılmaya hazır / sahip olunan), gerçek üretime bağlı makine animasyonları, instanced işçiler, olay tabanlı lojistik, gün/gece, sektör efektleri, sentez ses manzarası. Mimari: `docs/GRAPHICS.md`; varlık kaydı ve lisans: `assets/3d/manifest.json`, `assets/3d/README.md`; kanıt: `QA_REPORT.md`.

**Aşama 03 + PR #11 entegrasyonu tamamlandı.** PR #25 main'e birleştirildi (041454a); PR #11 (`feat/production-tycoon`, Codex) onunla birlikte main'de. Web CI ve iOS simülatör akışı yeşil. Devam noktası: `git log` ve `QA_REPORT.md`.

- Arayüz: tasarım sistemi `src/design/*` (tokenlar, Barlow OFL, 60 özgün SVG ikon, oyun bileşenleri, HUD, sekme çubuğu, açılış menüsü). Kullanım: `docs/DESIGN_SYSTEM.md`. Sistem emojisi yok.
- Navigasyon: 5 sekme (Fabrika, Üretim, Şirket, Görevler, Mağaza). Alt ekranlar: Tedarik, Satış, Siparişler, Personel ve makine, Finans, Banka, Sanayi bölgesi, Borsa, Hedefler, Ayarlar, Gizlilik, Ürün detayı. `href: null` kullanılmaz (expo-router 58'de rotayı erişilemez yapar).
- Oyun sistemleri (PR #11): yedi sanayi sektörü (satın alma, vardiya, bakım/aşınma, teknoloji, satış), sanal borsa ve temettü, ödüllü görevler (`reward`), kayıt v5, doğrulanmış yedekten kurtarma, açık onaylı sıfırlama, atölye ortam sesi, EAS profilleri, denge simülasyonu (`npm run test:balance`).
- Arayüz mantığı: üretim danışmanı (`src/game/advisor.ts`), ilerleme (`src/game/progression.ts`), bildirim merkezi (`src/game/notifications.ts`), tercihler (`src/prefsModel.ts`); hepsi Node testli.
- Geri bildirim: `GameButton` durumları, tek işlem kilidi, olay → toast + bildirim merkezi + ses + titreşim; kritik uyarılar kayıttan türetilir; "hareketi azalt" uygulanır.
- Main dalında mağaza yalnız vitrin (ödeme yok). `claude/fabrikator-monetization-x2vjqi` dalı IAP kataloğu, ödül defteri ve reklam/ATT bağımlılıklarını getiriyor; bu dal birleşince mağaza vitrin değil gerçek satın alma ve ödüllü reklam sunar. Yayın belgeleri, gizlilik metinleri ve sizden gereken işler: `docs/monetization/` (3 Aralık 2026). Oyunun web sürümü yok; Pages yalnız gizlilik/destek sayfalarını yayımlar.
- CI: `FABRIKATOR Web` (lint, denge, tip, testler, expo check, doctor, iOS/Android paketleme, 3B sahne testi) ve tek iOS iş akışı `iOS 3D Scene` (Release simülatör derlemesi, Maestro oyuncu akışı, OCR ekran denetimi).

Kalan (bu aşamanın dışında): gerçek ödeme ve geri yükleme, ikinci dil sözlükleri, fiziksel iPhone'da görsel/hız/pil ölçümü, imzalı App Store derlemesi (Apple hesabı ve imza girdileri gerekir).

Doğrulama kanıtları: `QA_REPORT.md`.

## Analitik ve geliştirici paneli (5 Aralık 2026)

`feat/game-analytics-admin` dalında, mevcut StoreKit/AdMob ve yerel analitiğe isteğe bağlı iOS Firebase ölçümü eklendi. Tek panel GA4, Crashlytics, AdMob ve ASC raporlarını ayrı bağlantılardan okur. Kurulum ve doğrulama durumu [HANDOFF.md](HANDOFF.md) dosyasında. Gönderilmiş App Store yapısına veya devam eden derlemelere işlem yapılmadı.

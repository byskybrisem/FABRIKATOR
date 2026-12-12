# FABRİKATÖR çalışma durumu

**2026-12-12 · Live Control Center** — `codex/live-liquid-glass`, taban `0010c49`. Cam arayüz, aktif kurulum pencereleri, olay anındaki build, kaynak ayrımı, anonim kohortlar, reklam ve satın alma doğruluğu. [Yerel doğrulama](qa/live-control-center.md) 717 proje ve 24 tarayıcı testi geçti. Yayın yok. 0006/0007 → Worker → mobil sırası korunmalı.

Aktif devam noktası ve görev listesi: `handoff.md` (her oturumun başında okunur).

**Aşama 06 (ileri ekonomi, kurumsal imparatorluk, oyun sonu; dal `claude/fabrikator-advanced-economy-c8msr6`):** `src/empire/*` — 7 kurumsal kademe, tesis genişletmeleri (9 tür), arazi (6 bölge, al/kirala), filo ve 3PL, enerji yatırımları, deterministik makro ekonomi (döngü, enflasyon, faiz, kur, olaylar 12 dönem önceden duyurulur), 16 kurgusal rakip, pay alımı/devralma/birleşme, holding ve bağlı şirket politikaları, sözleşme/ihale/ihracat (risk önizlemesi), Ar-Ge, sertifika, 11 mega proje, prestij, kriz kurtarma (gerçek para gerekmez), finans raporları ve değerleme. Kurumsal katman açık `corpFound` komutuna kadar kapalıdır; eski kayıtlar `g.corp = emptyCorp()` ile değişmeden açılır. 13 yeni ekran, 3B şirket görünümü, olay/ses/danışman. Sözleşme ve formüller: `docs/EMPIRE.md`; denge: `qa/empire-simulation.md`.

**Aşama 05 (gelişmiş üretim sistemi, bu dal):** ortak üretim ağı `src/production/*` — 8 kol, 32 makine tipi, 24 ham madde, 128 ağ tarifi (eski 10 ürünle 138 üretilebilir/satılabilir ürün), kollar arası gerçek zincirler (tomruk → tahta → panel → mobilya; pamuk → iplik → kumaş → giyim; buğday → un → gıda; granül → plastik parça; çelik → metal parça → otomotiv; bileşen → devre kartı → kontrol ünitesi → motor kontrol modülü), hatlar/kuyruk/rezervasyon/fire/kalite/aşınma/geliştirme, tedarikçiler ve depo kapasitesi, 8 saat çevrimdışı sınırı, kol/hat deneyimiyle ilerleme (bütün kollar ~3–4,3 ay). Ekranlar: Katalog, Ürün (kalem), Hatlar, Ağ tedariki; 150 ürün görseli ve 3B hat bağlama. Mimari ve denge: `docs/PRODUCTION.md`, `qa/economy-simulation.json`, `qa/progression.json`. Kayıt: `factory_save` JSON'una `net` alanı; eski kayıtlar boş ağla açılır (v1.1.0 fixture testleri).

**Aşama 04 (premium 3B dünya):** Blender (bpy 5.3) varlık hattı, 11 model paketi (7 sektör fabrikası + teknoloji modülleri, mobilya atölyesi, eklemli işçi, forklift/transpalet/kamyonlar, bölge dekorları ve parsel durumları), sanayi bölgesi haritası (parseller kayıttan: kilitli / açılmaya hazır / sahip olunan), gerçek üretime bağlı makine animasyonları, instanced işçiler, olay tabanlı lojistik, gün/gece, sektör efektleri, sentez ses manzarası. Mimari: `docs/GRAPHICS.md`; varlık kaydı ve lisans: `assets/3d/manifest.json`, `assets/3d/README.md`; kanıt: `QA_REPORT.md`.

**Aşama 03 + PR #11 entegrasyonu tamamlandı.** PR #25 main'e birleştirildi (041454a); PR #11 (`feat/production-tycoon`, Codex) onunla birlikte main'de. Web CI ve iOS simülatör akışı yeşil. Devam noktası: `git log` ve `QA_REPORT.md`.

- Arayüz: tasarım sistemi `src/design/*` (tokenlar, Barlow OFL, 60 özgün SVG ikon, oyun bileşenleri, HUD, sekme çubuğu, açılış menüsü). Kullanım: `docs/DESIGN_SYSTEM.md`. Sistem emojisi yok.
- Navigasyon: 5 sekme (Fabrika, Üretim, Şirket, Görevler, Mağaza). Alt ekranlar: Tedarik, Satış, Siparişler, Personel ve makine, Finans, Banka, Sanayi bölgesi, Borsa, Hedefler, Ayarlar, Gizlilik, Ürün detayı. `href: null` kullanılmaz (expo-router 58'de rotayı erişilemez yapar).
- Oyun sistemleri (PR #11): yedi sanayi sektörü (satın alma, vardiya, bakım/aşınma, teknoloji, satış), sanal borsa ve temettü, ödüllü görevler (`reward`), kayıt v5, doğrulanmış yedekten kurtarma, açık onaylı sıfırlama, atölye ortam sesi, EAS profilleri, denge simülasyonu (`npm run test:balance`).
- Arayüz mantığı: üretim danışmanı (`src/game/advisor.ts`), ilerleme (`src/game/progression.ts`), bildirim merkezi (`src/game/notifications.ts`), tercihler (`src/prefsModel.ts`); hepsi Node testli.
- Geri bildirim: `GameButton` durumları, tek işlem kilidi, olay → toast + bildirim merkezi + ses + titreşim; kritik uyarılar kayıttan türetilir; "hareketi azalt" uygulanır.
- Gelir sistemi main'de (PR #28, #30): StoreKit/Play satın alma (expo-iap), kalıcı ödül defteri (`reward_ledger`), ödüllü reklam (AdMob, ATT), günlük ödül ve analitik. Yayın belgeleri ve sizden gereken işler: `docs/monetization/`. Oyunun web sürümü yok; Pages yalnız gizlilik/destek sayfalarını yayımlar.
- CI: `FABRIKATOR Web` (lint, denge, tip, testler, expo check, doctor, iOS/Android paketleme, 3B sahne testi) ve tek iOS iş akışı `iOS 3D Scene` (Release simülatör derlemesi, Maestro oyuncu akışı, OCR ekran denetimi).

Kalan (bu aşamanın dışında): fiziksel cihazda satın alma/geri yükleme doğrulaması, fiziksel iPhone'da görsel/hız/pil ölçümü, imzalı App Store derlemesi (Apple hesabı ve imza girdileri gerekir).

**Çok dil (TR + EN, dal `claude/i18n-tr-en-3tgakq`):** i18next + JSON (`src/i18n/locales/<dil>/`), cihaz diline göre otomatik seçim ve ayarlardan elle değiştirme, Intl sayı/tarih biçimi (₺ sabit), içerik adları dahil çeviri; kimlikler ve ekonomi değişmedi. Rehber: `docs/i18n.md`.

Doğrulama kanıtları: `QA_REPORT.md`.

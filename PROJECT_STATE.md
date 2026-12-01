# FABRİKATÖR çalışma durumu

**Aşama 03: premium oyun arayüzü (UI/UX).** Dal `claude/fabrikator-ui-ux-overhaul-9pa27l`. Devam noktası için `git log` ve PR kontrollerini oku.

- Tasarım sistemi `src/design/*` (tokenlar, Barlow OFL fontları, 60 özgün SVG ikon, oyun bileşenleri, ekran iskeleti, sekme çubuğu, açılış menüsü). Kullanım: `docs/DESIGN_SYSTEM.md`. Eski `src/ui.tsx` API'si uyumluluk katmanı olarak duruyor.
- Navigasyon: 5 sekme (Fabrika, Üretim, Şirket, Görevler, Mağaza). Alt ekranlar (Tedarik, Satış, Siparişler, Personel ve makine, Finans, Banka, Ayarlar, Ürün detayı) üst sekmeyi aktif gösterir. `href: null` kaldırıldı (expo-router 58'de rotayı erişilemez yapıyordu; main'de Siparişler/Finans/Banka açılmıyordu).
- Açılış menüsü: tek şirket/tek kayıt. "Şirketini kur" yalnız ad ve amblem yazar (kv-store); ekonomi kaydı silinmez, sıfırlama yok.
- Üretim danışmanı (`src/game/advisor.ts`): ürün başına durum, engel, çözüm rotası, parti teklifi (maliyet/gelir/kâr/süre), sipariş ihtiyacı, öneri. Motorun `start` sınırıyla testte eşleşir.
- İlerleme (`src/game/progression.ts`): şirket seviyesi (itibar), sıradaki ürün hattı ve koşulları, gösterim amaçlı hedefler. Olmayan sektör gösterilmez.
- Geri bildirim: `GameButton` durumları (işleniyor/başarılı/başarısız/kilitli), oturumda tek işlem kilidi, olay → toast + bildirim merkezi (okundu, birleştirme, 40 kayıt) + ses (prosedürel WAV, expo-audio) + titreşim; kritik uyarılar kayıttan türetilir. Tercihler ve "hareketi azalt" uygulanır.
- Mağaza yalnız vitrin: ödeme yok, fiyat/satın alma/ödül gösterilmez.
- Ekonomi, SQLite kaydı, hareket defteri ve 3B motor değişmedi. Olay verisine yalnız `cash` farkı eklendi (satış bildirimi için).

Eşzamanlı geliştirme: Codex `feat/production-tycoon` (PR #11) açık ve birleştirilmedi. O dal birleşirken çakışma beklenen dosyalar: `package.json`/`package-lock.json` (ikisi de `expo-audio` ekliyor), `app/_layout.tsx`, `app/sirket.tsx`, `app/fabrikam.tsx`, `app/finans.tsx`, `app/uretim.tsx`, `src/ui.tsx`, `src/session.tsx`, `PROJECT_STATE.md`, `QA_REPORT.md`; `app/ayarlar.tsx` iki dalda da yeni. PR #11 ekranları (`sanayi`, `borsa`, `hedefler`, `gizlilik`) `src/ui.tsx` uyumluluk API'siyle derlenir; rotaları `_layout` HIDDEN listesine ve `TabBar.PARENT` eşlemesine eklenmeli, `href: null` kullanılmamalı.

Sonraki adım önerisi (başlatılmadı): fiziksel iPhone'da görsel/hız doğrulaması, PR #11 entegrasyonu, ikinci dil sözlüğü.

Doğrulama kanıtları: `QA_REPORT.md`.

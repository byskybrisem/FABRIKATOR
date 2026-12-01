# FABRİKATÖR çalışma durumu

**Aşama 02: hibrit oyun motoru ve 3B mimari.** Dal `claude/fabrikator-phase-02-engine-t47nth`. Devam noktası için `git log` ve PR kontrollerini oku.

- Grafik: three.js 0.187.0 + expo-gl ~58.0.4, zorunlu (imperative) sahne sınıfları. Ayrıntı ve kurallar: `docs/GRAPHICS.md`.
- Fabrikam ekranı üstünde etkileşimli izometrik 3B atölye: kamera (kaydır, iki parmak, odak, açılış, sınır), dokunarak seçim, kalite seçimi (Otomatik/Düşük/Orta/Yüksek/Kapalı).
- Sahne gerçek kaydı okur (`snapshot`); üretim süresi, bant, depo, ekip, ham madde ve makine seviyesi kayıttan gelir. Ekonomi, SQLite kaydı ve hareket defteri değişmedi.
- Olay hattı oturumda (`useAtolye().events`): 12 olay türü, revizyon kimliğiyle tekrarsız.
- Sistem emojileri kaldırıldı; sekme ve hedef ikonları özgün SVG (`src/icons.tsx`).
- Varlık kaydı ve lisanslar: `assets/3d/manifest.json`.

Eşzamanlı geliştirme: Codex `feat/production-tycoon` (PR #11) açık; sanayi hatları, bakım ve araştırma orada. Bu aşama o dalı birleştirmedi. Sahne `plants`/`research` alanlarını isteğe bağlı okur; PR #11 birleşince arıza ve araştırma olayları kendiliğinden çalışır. Birleştirmede `package-lock.json`, `PROJECT_STATE.md`, `QA_REPORT.md`, `app/_layout.tsx`, `app/fabrikam.tsx`, `src/session.tsx` çakışabilir; ikisinin içeriği korunmalı.

Aşama 03 devam noktası: Blender/GLB veya geliştirilmiş prosedürel modellerle görsel kalite, işçi çiziminde instancing (çizim çağrısının yarısı işçiler), sanayi hatları için ayrı sahne/harita, olaylara ses ve haptik aboneliği, fiziksel iPhone'da kare hızı ve pil ölçümü.

Açık iş: `ios-scene` Maestro akışının düzeltilmiş hâli (790924c) runner kapasitesi nedeniyle koşmadı; ilk iş olarak yeniden çalıştır ve üretim sahnesinin iOS görüntüsünü al.

Doğrulama kanıtları: `QA_REPORT.md`.

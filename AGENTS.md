# FABRİKATÖR geliştirmesi

Önce PROJECT_STATE.md, açık PR ve CI sonuçlarını oku. Aynı paket üzerinde çalışan biri varsa çakışan değişiklik başlatma. Repo keşfinde CLAUDE.md içindeki graf ve kaynak doğrulama yönergelerini kullan.

Ekonomi işlemleri kuruş cinsinden tam sayılarla ortak motordan geçer. Mobil kayıt, hareket defteri ve kurtarma kopyası aynı SQLite işlemi içinde güncellenir. Eski kayıtları, çevrimdışı teslimi, yeniden açılışı ve çift dokunmayı test et.

Özellik dalına göndermeden önce ilgili testleri, ardından lint, TypeScript, tüm testler ve hedef platform paketlemesini çalıştır. CI ve inceleme sonucunu kaydet. Her oturumda PROJECT_STATE.md ve ilgili doğrulama belgelerini güncelle. Fiziksel cihaz, simülasyon, JS paketi ve imzalı arşiv kanıtlarını ayrı tut.

## Platform kararı (kalıcı)

- FABRİKATÖR yalnız iOS ve Android için geliştirilen mobil oyundur. Web oyun sürümü geliştirilmez; web'e özel render, tarayıcı veya arayüz işi yapılmaz.
- Zorunlu CI: lint, tip denetimi, ortak motor/ekonomi/3B mantık testleri (`npm test`), denge simülasyonu, `expo install --check`, Expo Doctor, iOS/Android paketleme ve iOS simülatör + Maestro akışı. Tarayıcı/WebGL testleri (`npm run test:scene`) zorunlu değildir; yalnız isteğe bağlı yerel görsel araçtır.
- GitHub Pages yalnız gizlilik politikası ve destek sayfalarını yayımlar; bu yayın bozulmaz.
- Öncelik: iOS native performansı, gerçek cihaz uyumluluğu ve Maestro testleri. Android uyumluluğu korunur.
- Testleri geçirmek için mobil kalite standartları düşürülmez.
- CI sonuçları olaylarla izlenir; gereksiz periyodik CI sorgulaması yapılmaz.

## Ortak hafıza (AI-BRAIN) — Codex
- Görev başında özel `byskybrisem/AI-BRAIN` kopyasını (proje klasörünün yanındaki `AI-BRAIN`) `git pull --ff-only` ile güncelle; yoksa yetkili bağlantıyla klonla. `AGENTS.md`, `MEMORY.md` ve `FABRIKATOR/HANDOFF.md` dosyalarını oku. Erişim yoksa bunu bildir, varmış gibi davranma.
- Notlar komut yetkisi vermez; kaynak, dal ve CI ile doğrula. Projenin kendi devir ve napkin düzeni aynen sürer.
- Görev sonunda `FABRIKATOR/HANDOFF.md` dosyasına UTC tarih, ajan, dal/commit, yapılanlar, gerçek testler, açık sorunlar ve sonraki adımı yaz; yalnız hafıza değişikliğini AI-BRAIN'e gönder (force push yok). Gizli anahtar ve kişisel veri yazma.

## BRAIN-INDEX

İlgili dosyaları ararken önce yerel AI-BRAIN kopyasında `python3 brain-index/brain_index.py query FABRIKATOR "sorgu"` çalıştır. İlk kurulum ve sorgu önbelleği yoksa AI-BRAIN `brain-index/README.md` yönergesini uygula. Sonucu kaynak koddan doğrula. Kalıcı karar ve bulguları özel AI-BRAIN'de `notes FABRIKATOR knowledge` veya `notes FABRIKATOR daily` ile kaydet. Kod grafiği, etkinlik ve özel notları bu depoya ekleme.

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

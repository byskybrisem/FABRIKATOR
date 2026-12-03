# App Store hazırlık kararı

**PR #11 için mağaza gönderimi bekliyor.** Üretim, yerel kayıt, finans, görevler ve borsa kodu özellik dalında çalışıyor. Sektör, bakım, kayıt ve ekonomi test kanıtları QA_REPORT.md içinde. Mağaza metinleri ve destek taslakları docs/store altında.

**Build hazırlığı.** Development, simulator, preview ve store profilleri eas.json içinde. Expo Doctor 20/20, otomatik testler 46/46. Native JS paketleri üretildi. İmzalı production IPA, gerçek iPhone testi ve TestFlight bağlantısı henüz yok. FPS, pil ve açılış süresi gerçek cihazda ölçülmeli.

**Yayına engeller.** StoreKit ve ödüllü reklam entegrasyonunun doğrulanması (monetization dalı: katalog, ödül defteri ve sağlayıcı sözleşmeleri var; sağlayıcılar/arayüz sürüyor; bilgi `docs/monetization/`), tam dil desteği ve ROADMAP.md içindeki oyun mekanikleri devam ediyor. Uygulamaya ait gerçek iOS ekran görüntüleri, son arşivin privacy manifesti ve dışa aktarma beyanı kontrol edilmeli.

**Yayıncının işlemleri.** Son adayın imzasını ve sürüm numarasını doğrula, destek/iletişim ve gizlilik bilgisini onayla. Aday hazır olduğunda TestFlight üzerinde çevrimdışı oynanışı, sandbox satın alma ve geri yüklemeyi dene (`docs/monetization/SANDBOX_TEST_PLAN.md`). IAP ürünleri, inceleme notları, AdMob/ASC adımları ve gizlilik cevapları `docs/monetization/` altında; sizden gereken işler `ADMOB_ASC_CHECKLIST.md` §E içinde tek listede. Ayrıntılı Apple kontrolleri RELEASE_CHECKLIST.md içinde.

Expo proje bağlantısı ve App Store Connect gönderim profili main dalından alındı. Main üzerindeki 1bee597 için TestFlight gönderim adımı başarılı. PR #11 yeni bir aday içeriyor ve bu adaya ait TestFlight daveti veya fiziksel cihaz kabulü henüz doğrulanmadı. [Main gönderimi](https://github.com/byskybrisem/FABRIKATOR/actions/runs/46440881177)

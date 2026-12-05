# FABRİKATÖR gizlilik politikası taslağı / Privacy draft

Son güncelleme / Last updated: 2026-12-05. Canlı yayın: bu belgenin yayımlanan hâli `web/gizlilik.html`'dir; değişiklik PR main'e alındıktan sonra GitHub Pages'ten yayımlanır (`.github/workflows/web-demo.yml`). Ayrıntılı App Privacy / Data safety cevapları ve kaynaklar: `docs/monetization/PRIVACY_AND_APP_PRIVACY.md`.

## Türkçe

**Özet.** FABRİKATÖR kurgusal bir atölye simülasyon oyunudur. Hesap veya giriş gerektirmez. Oyun ücretsiz oynanır; isteğe bağlı ödüllü reklamlar ve isteğe bağlı uygulama içi satın almalar vardır.

**Cihazınızda kalan veriler.** Oyun ilerlemesi, ekonomi ve banka kayıtları, günlük ödül ve reklam sayaçları, satın alma kayıtları (işlem kimliği, ürün, tutar, zaman) ve ses/ayar tercihleri cihazın yerel depolamasında saklanır. Oyun bu kayıtları geliştiriciye göndermez. Cihaz içi sayaçlar bu kayıtlarla birlikte cihazda kalır.

**İsteğe bağlı iOS analitiği ve tanılama.** Özellik mevcutsa Ayarlar → Analitik ve hata raporlarını paylaş ile açılır. Firebase Analytics ve Crashlytics, uygulama kurulumuna özgü teknik tanımlayıcılar, oturum ve kullanım bilgileri, oyun adımları, sanal kasa hareketleri, reklam ve satın alma etkileşimleri ile çökmeleri ve teknik tanılamaları işleyebilir. Oyuncu adı, şirket adı, oyun kaydının tamamı, kart bilgisi ve satın alma işlem kimliği bu ölçümlere eklenmez. Firebase analitiği için reklam kimliği ve reklam kişiselleştirmesi devre dışıdır. Amaç oyunu iyileştirmek ve hataları gidermektir. İzin Ayarlar’dan geri alınabilir. Google’a daha önce gönderilen raporlar için destek sayfası üzerinden veri talebinde bulunabilirsiniz. [Firebase gizlilik açıklaması](https://firebase.google.com/support/privacy)

**Reklamlar (Google AdMob).** Uygulama isteğe bağlı ödüllü reklam gösterir; reklam yalnız siz düğmeye dokunursanız başlar. Reklamlar Google AdMob tarafından sunulur. Reklam sırasında Google'ın yazılım kitaplığı (SDK) cihazınızdan reklam kimliği (izin verirseniz), IP adresi (ve ondan türetilen yaklaşık konum), reklam etkileşimi ve uygulama/performans tanılama verisi gibi bilgileri işleyebilir; bunlar reklam sunmak, ölçmek, sahtekârlığı önlemek ve analiz için kullanılır. Ayrıntılar için [Google'ın bu verileri nasıl kullandığı](https://policies.google.com/technologies/partner-sites) sayfasına bakın. Geliştirici panelinde toplu gösterim ve gelir raporlarını okuyabiliriz.

**Onay ve izin.** iOS'ta reklam kimliği için sistemin "izleme izni" istemi gösterilir; reddederseniz oyun aynı çalışır, reklam kimliği paylaşılmaz. Avrupa Ekonomik Alanı, Birleşik Krallık ve İsviçre'de Google'ın onay formu (UMP) gösterilir; uygulama içindeki "Gizlilik seçenekleri" ile seçiminizi değiştirebilirsiniz (yalnız gerekli bölgelerde görünür). iOS'ta izni Ayarlar → Gizlilik ve Güvenlik → İzleme bölümünden istediğiniz zaman geri alabilirsiniz; reklam kimliğini cihaz ayarlarından sıfırlayabilirsiniz.

**Uygulama içi satın almalar.** Ödemeyi Apple App Store (Android'de Google Play) işler. Kart veya ödeme bilgilerinizi geliştirici görmez ve saklamaz. Satın alma kaydı yalnız cihazınızda tutulur; kalıcı ürünleri yeniden yüklemek için "Satın Alımları Geri Yükle" kullanılır. Oyun içi sanal para gerçek paraya çevrilemez. İade ve ödeme sorunları için mağaza kuralları geçerlidir.

**Saklama ve silme.** Oyun verisi cihazınızdadır: ayarlardaki "Yeni oyuna başla" ilerlemeyi sıfırlar, uygulamayı silmek yerel kayıtları kaldırır. Bulut yedeği yoktur; sistem yedekleri cihaz ayarlarınıza bağlıdır. Google'a giden reklam verisinin silinmesi için Google'ın hesap/reklam ayarlarını kullanın.

**Çocuklar.** Uygulama çocuklara yönelik değildir ve çocuklara özel hizmet olarak sunulmaz; çocuklardan bilerek kişisel veri toplamıyoruz.

**Haklarınız.** Bulunduğunuz ülkenin veri koruma mevzuatına (ör. KVKK; AB/Birleşik Krallık'ta GDPR) göre erişim, düzeltme, silme veya itiraz haklarınız olabilir. Yerel veriler, reklam verileri ve izinli ölçüm verileri hakkında destek sayfasına başvurabilirsiniz.

**Sorumlu yayıncı ve iletişim.** [Sorumlu yayıncının adı ve iletişim adresi — yayıncıdan gerekir; mağaza gönderiminden önce eklenmelidir.] Destek: [byskybrisem.github.io/FABRIKATOR/destek.html](https://byskybrisem.github.io/FABRIKATOR/destek.html) · hata bildirimleri GitHub'da herkese açık olabilir; kişisel bilgi, ödeme bilgisi veya cihaz yedeği eklemeyin: [Destek](https://github.com/byskybrisem/FABRIKATOR/issues)

**Değişiklikler.** Reklam, satın alma veya veri akışları değişirse bu metin ve tarih güncellenir.

## English

**Summary.** FABRİKATÖR is a fictional workshop simulation game. It needs no account or sign-in. The game is free to play and offers optional rewarded ads and optional in-app purchases.

**Data that stays on your device.** Game progress, economy and bank records, daily reward and ad counters, purchase records (transaction ID, product, amount, time) and sound/settings preferences are stored in the device's local storage. The game does not send these records to the developer. On-device counters stay on the device.

**Optional iOS analytics and diagnostics.** Where available, enable Share analytics and crash reports in Settings. Firebase Analytics and Crashlytics may process app-installation identifiers, session and usage information, game actions, virtual cash movements, ad and purchase interactions, crashes and technical diagnostics. The analytics payload excludes player and company names, full saves, card details and purchase transaction IDs. Advertising identifiers and ad personalization are disabled for Firebase Analytics. The data is used to improve the game and resolve errors. You can withdraw consent in Settings and submit a request for data already sent through the support page. [Firebase privacy information](https://firebase.google.com/support/privacy)

**Ads (Google AdMob).** The app shows optional rewarded ads; an ad starts only if you tap the button. Ads are served by Google AdMob. During an ad, Google's software library (SDK) may process information from your device such as the advertising identifier (if you allow it), IP address (and an approximate location derived from it), ad interactions, and app/performance diagnostics, for serving and measuring ads, preventing fraud and analytics. See [how Google uses information from apps that use its services](https://policies.google.com/technologies/partner-sites). The developer dashboard can read aggregate impression and revenue reports.

**Consent and permission.** On iOS the system tracking-permission prompt is shown for the advertising identifier; if you decline, the game works the same and the identifier is not shared. In the European Economic Area, the United Kingdom and Switzerland, Google's consent form (UMP) is shown; you can change your choice through "Privacy options" in the app (shown only where required). On iOS you can withdraw permission any time in Settings → Privacy & Security → Tracking, and reset the advertising identifier in device settings.

**In-app purchases.** Payments are processed by the Apple App Store (Google Play on Android). The developer does not see or store your card or payment details. The purchase record is kept only on your device; use "Restore Purchases" to bring back permanent items. In-game virtual money cannot be converted to real money. Store rules apply to refunds and payment problems.

**Retention and deletion.** Game data is on your device: "Start new game" in settings resets progress, and deleting the app removes local records. There is no cloud backup; system backups depend on your device settings. To delete advertising data held by Google, use Google's account/ad settings.

**Children.** The app is not directed to children and is not offered as a children's service; we do not knowingly collect personal data from children.

**Your rights.** Depending on your country's data-protection law (for example KVKK in Türkiye; GDPR in the EU/UK) you may have rights of access, correction, deletion or objection. Contact support about local data, advertising data or optional diagnostics and analytics.

**Responsible publisher and contact.** [Name and contact address of the responsible publisher — required from the publisher; must be added before store submission.] Support: [byskybrisem.github.io/FABRIKATOR/destek.html](https://byskybrisem.github.io/FABRIKATOR/destek.html). Issue reports on GitHub may be public; do not include personal details, payment details or device backups: [Support](https://github.com/byskybrisem/FABRIKATOR/issues)

**Changes.** If ads, purchases or data flows change, this text and the date are updated.

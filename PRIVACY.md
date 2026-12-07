# FABRİKATÖR gizlilik politikası taslağı / Privacy draft

Son güncelleme / Last updated: 2026-12-07. Canlı yayın: bu belgenin yayımlanan hâli `web/gizlilik.html`'dir; değişiklik PR main'e alındıktan sonra GitHub Pages'ten yayımlanır (`.github/workflows/web-demo.yml`). Ayrıntılı App Privacy / Data safety cevapları ve kaynaklar: `docs/monetization/PRIVACY_AND_APP_PRIVACY.md`.

## Türkçe

**Özet.** FABRİKATÖR kurgusal bir atölye simülasyon oyunudur. Hesap veya giriş gerektirmez. Oyun ücretsiz oynanır; isteğe bağlı ödüllü reklamlar ve isteğe bağlı uygulama içi satın almalar vardır.

**Cihazınızda kalan veriler.** Oyun ilerlemesi, ekonomi ve banka kayıtları, günlük ödül ve reklam sayaçları, satın alma kayıtları (işlem kimliği, ürün, tutar, zaman) ve ses/ayar tercihleri cihazın yerel depolamasında saklanır. Oyun bu kayıtları geliştiriciye göndermez. Aşağıda anlatılan reklam yazılımı dışında üçüncü taraf analitik veya çökme raporu hizmeti kullanılmaz; cihaz içi sayaçlar yalnız oyunun işleyişi içindir.

**İsteğe bağlı oyun analizi.** İsteğe bağlı oyun analizi: açık onayınızla günlük üretim, satış, mağaza, ödüllü reklam ve satın alma olay sayıları, oturum sayısı, yaklaşık ön planda oynama süresi ve son etkinlik zamanı Cloudflare üzerinde geliştiriciye iletilir. Günlük rastgele kimlik ertesi UTC günü yenilenir; günler arasında eşleştirilmez. Hesap, reklam/cihaz kimliği, oyun kayıt dosyası, ödeme işlem kimliği ve serbest metin gönderilmez. Ağ hizmeti bağlantı için IP adresini işler; analitik veritabanı IP saklamaz. Analitik verileri 30 gün tutulur. Ayarlar'dan paylaşımı kapatmak yeni gönderimleri durdurur; önceki kayıtlar süre sonunda silinir. Oyun izin vermeden de aynı çalışır.

**Reklamlar (Google AdMob).** Uygulama isteğe bağlı ödüllü reklam gösterir; reklam yalnız siz düğmeye dokunursanız başlar. Reklamlar Google AdMob tarafından sunulur. Reklam sırasında Google'ın yazılım kitaplığı (SDK) cihazınızdan reklam kimliği (izin verirseniz), IP adresi (ve ondan türetilen yaklaşık konum), reklam etkileşimi ve uygulama/performans tanılama verisi gibi bilgileri işleyebilir; bunlar reklam sunmak, ölçmek, sahtekârlığı önlemek ve analiz için kullanılır. Ayrıntılar için [Google'ın bu verileri nasıl kullandığı](https://policies.google.com/technologies/partner-sites) sayfasına bakın. Bu veriyi geliştirici olarak saklamayız veya görmeyiz.

**Onay ve izin.** iOS'ta reklam kimliği için sistemin "izleme izni" istemi gösterilir; reddederseniz oyun aynı çalışır, reklam kimliği paylaşılmaz. Avrupa Ekonomik Alanı, Birleşik Krallık ve İsviçre'de Google'ın onay formu (UMP) gösterilir; uygulama içindeki "Gizlilik seçenekleri" ile seçiminizi değiştirebilirsiniz (yalnız gerekli bölgelerde görünür). iOS'ta izni Ayarlar → Gizlilik ve Güvenlik → İzleme bölümünden istediğiniz zaman geri alabilirsiniz; reklam kimliğini cihaz ayarlarından sıfırlayabilirsiniz.

**Uygulama içi satın almalar.** Ödemeyi Apple App Store (Android'de Google Play) işler. Kart veya ödeme bilgilerinizi geliştirici görmez ve saklamaz. Satın alma kaydı yalnız cihazınızda tutulur; kalıcı ürünleri yeniden yüklemek için "Satın Alımları Geri Yükle" kullanılır. Oyun içi sanal para gerçek paraya çevrilemez. İade ve ödeme sorunları için mağaza kuralları geçerlidir.

**Saklama ve silme.** Oyun verisi cihazınızdadır: ayarlardaki "Yeni oyuna başla" ilerlemeyi sıfırlar, uygulamayı silmek yerel kayıtları kaldırır. Bulut yedeği yoktur; sistem yedekleri cihaz ayarlarınıza bağlıdır. Google'a giden reklam verisinin silinmesi için Google'ın hesap/reklam ayarlarını kullanın.

**Çocuklar.** Uygulama çocuklara yönelik değildir ve çocuklara özel hizmet olarak sunulmaz; çocuklardan bilerek kişisel veri toplamıyoruz.

**Haklarınız.** Bulunduğunuz ülkenin veri koruma mevzuatına (ör. KVKK; AB/Birleşik Krallık'ta GDPR) göre erişim, düzeltme, silme veya itiraz haklarınız olabilir. Talepleriniz cihazınızdaki veriyi, isteğe bağlı analitik verisini veya Google'ın reklam verisini ilgilendirebilir; sorularınız için destek adresine yazın.

**Sorumlu yayıncı ve iletişim.** [Sorumlu yayıncının adı ve iletişim adresi — yayıncıdan gerekir; mağaza gönderiminden önce eklenmelidir.] Destek: [byskybrisem.github.io/FABRIKATOR/destek.html](https://byskybrisem.github.io/FABRIKATOR/destek.html) · hata bildirimleri GitHub'da herkese açık olabilir; kişisel bilgi, ödeme bilgisi veya cihaz yedeği eklemeyin: [Destek](https://github.com/byskybrisem/FABRIKATOR/issues)

**Değişiklikler.** Reklam, satın alma veya veri akışları değişirse bu metin ve tarih güncellenir.

## English

**Summary.** FABRİKATÖR is a fictional workshop simulation game. It needs no account or sign-in. The game is free to play and offers optional rewarded ads and optional in-app purchases.

**Data that stays on your device.** Game progress, economy and bank records, daily reward and ad counters, purchase records (transaction ID, product, amount, time) and sound/settings preferences are stored in the device's local storage. The game does not send these records to the developer. Apart from the advertising software described below, no third-party analytics or crash-reporting service is used; on-device counters exist only for the game to work.

**Optional gameplay analytics.** Optional gameplay analytics: with your explicit consent, daily counts of production, sales, shop, rewarded ads and purchase events, session counts, approximate foreground play time and last activity time are sent to the developer via Cloudflare. A random daily identifier rotates on the next UTC day and is not linked across days. No account, advertising/device ID, saved game, payment transaction ID or free text is sent. The network provider processes IP addresses for connectivity and rate limiting; the analytics database does not store IP addresses. Analytics records are retained for 30 days. Disabling sharing in Settings stops new uploads; prior records expire on schedule. The game works the same without consent.

**Ads (Google AdMob).** The app shows optional rewarded ads; an ad starts only if you tap the button. Ads are served by Google AdMob. During an ad, Google's software library (SDK) may process information from your device such as the advertising identifier (if you allow it), IP address (and an approximate location derived from it), ad interactions, and app/performance diagnostics, for serving and measuring ads, preventing fraud and analytics. See [how Google uses information from apps that use its services](https://policies.google.com/technologies/partner-sites). As the developer we do not store or see this data.

**Consent and permission.** On iOS the system tracking-permission prompt is shown for the advertising identifier; if you decline, the game works the same and the identifier is not shared. In the European Economic Area, the United Kingdom and Switzerland, Google's consent form (UMP) is shown; you can change your choice through "Privacy options" in the app (shown only where required). On iOS you can withdraw permission any time in Settings → Privacy & Security → Tracking, and reset the advertising identifier in device settings.

**In-app purchases.** Payments are processed by the Apple App Store (Google Play on Android). The developer does not see or store your card or payment details. The purchase record is kept only on your device; use "Restore Purchases" to bring back permanent items. In-game virtual money cannot be converted to real money. Store rules apply to refunds and payment problems.

**Retention and deletion.** Game data is on your device: "Start new game" in settings resets progress, and deleting the app removes local records. There is no cloud backup; system backups depend on your device settings. To delete advertising data held by Google, use Google's account/ad settings.

**Children.** The app is not directed to children and is not offered as a children's service; we do not knowingly collect personal data from children.

**Your rights.** Depending on your country's data-protection law (for example KVKK in Türkiye; GDPR in the EU/UK) you may have rights of access, correction, deletion or objection. Such requests may concern data on your device, optional analytics, or advertising data held by Google; write to support with questions.

**Responsible publisher and contact.** [Name and contact address of the responsible publisher — required from the publisher; must be added before store submission.] Support: [byskybrisem.github.io/FABRIKATOR/destek.html](https://byskybrisem.github.io/FABRIKATOR/destek.html). Issue reports on GitHub may be public; do not include personal details, payment details or device backups: [Support](https://github.com/byskybrisem/FABRIKATOR/issues)

**Changes.** If ads, purchases or data flows change, this text and the date are updated.

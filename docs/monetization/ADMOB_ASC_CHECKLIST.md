# AdMob + App Store Connect kontrol listesi — FABRİKATÖR

**Durum: taslak / kaynaklar kısmen doğrulanmış.** Tarih: 3 Aralık 2026.

Bu belgedeki işlemlerin hepsi **hesap sahibine (sizin)** aittir: AdMob/Apple/Google hesaplarında oturum açmak gerekir, bulut oturumunda yapılamaz. Hiçbir adım sizin açık onayınız olmadan incelemeye gönderme, ücretli reklam kampanyası veya ödeme işlemi başlatmaz.

Sabit bilgiler (herkese açık): Bundle/paket `com.fabrikator.oyun`, ASC uygulama kimliği `6840945027`, AdMob yayıncı kimliği `pub-9601930001788206` (herkese açık `app-ads.txt` satırı). AdMob **uygulama ve reklam birimi kimlikleri henüz yok** → `ca-app-pub-9601930001788206~XXXXXXXXXX` (uygulama) ve `ca-app-pub-9601930001788206/XXXXXXXXXX` (birim) yer tutucudur. `app.json` şu an Google'ın **örnek/test** uygulama kimliklerini taşıyor (`ca-app-pub-3940256099942544~…`; "Google örnek kimliği" olduğu AdMob belgesinden bu çalışmada **doğrulanmadı**); yayından önce gerçek kimliklerle değişmeli.

## A. AdMob

1. **Hesap ve ödeme profili.** AdMob hesabı reklam sunabilmek için doğrulanmalı; bunun için ödeme bilgileri (ad, hesap türü bireysel/kurumsal, ödeme adresi) girilir; doğrulama genelde 24 saate kadar, nadiren 2 haftaya kadar sürer ([AdMob kayıt](https://support.google.com/admob/answer/7356219)). Vergi/ödeme PIN ayrıntıları bu çalışmada **doğrulanmadı**.
2. **Uygulama ekle (iOS).** AdMob → Apps → Add app → iOS → ad: FABRİKATÖR. Uygulama henüz mağazada değilse "yayımlanmadı" seçeneğiyle eklenir; yayımlandıktan sonra mağaza kaydıyla **bağlayın** (arayüz adımları **doğrulanmadı**). Çıkan **App ID**'yi (`~` biçimli) not edin.
3. **Uygulama ekle (Android)** aynı şekilde (paket `com.fabrikator.oyun`). Android sürümü iOS'tan sonra ise erteleyebilirsiniz.
4. **Ödüllü reklam birimi.** Her uygulama için Ad units → Add ad unit → **Rewarded** → ad: `FAB_iOS_Rewarded` / `FAB_Android_Rewarded`. Çıkan **Ad unit ID**'yi (`/` biçimli) not edin. Ödül ayarı (miktar/tür) arayüzde istenirse oyun ödülü kendi kuralıyla verdiği için herhangi bir değer girilebilir (arayüz alanları **doğrulanmadı**).
5. **Politika uyumu.** Ödüllü reklamlar **yalnız oyuncunun açıkça "evet" demesiyle** gösterilmeli; reddetmek uygulamayı engellememeli; "ödül sayısı belli" ise açıkça söylenmeli ([AdMob ödüllü politikası](https://support.google.com/admob/answer/7313578)). Oyun tasarımı bununla uyumlu (düğmeye dokunma, günde 8 sınır, ödül tamamlanınca). İlk kullanımda "tamam/evet" onayı açık olmalı; sayfa 4 yıllık, güncel metni kontrol edin (**kısmen doğrulanmadı**).
6. **app-ads.txt.** Dosya `store/app-ads/app-ads.txt` içinde hazır (tek satır: `google.com, pub-9601930001788206, DIRECT, f08c47fec0942fa0`; satır formatı AdMob örneğiyle uyumlu). AdMob dosyayı **alan adının kökünde** arar; GitHub Pages `FABRIKATOR` proje sitesi kök dizin sunamaz, bu yüzden kullanıcı sitesi deposu gerekir: `byskybrisem/byskybrisem.github.io` (genel depo). Adımlar `store/app-ads/README.md` içinde (depo oluştur → dosyayı ekle → Pages'i `main` `/` için aç → `curl -sIL https://byskybrisem.github.io/app-ads.txt` ile 200 ve `text/plain` doğrula). **Bu depo henüz yok; oluşturmak sizin işiniz.**
7. **Marketing URL = `https://byskybrisem.github.io`.** iOS'ta AdMob, mağazadaki **Marketing URL** alanının alan adını tarar; yol eklemeyin ([AdMob app-ads.txt](https://support.google.com/admob/answer/9363762)). Google Play'de karşılığı "Store listing contact details → website".
8. **Doğrulama.** AdMob → Apps → app-ads.txt → uygulamayı aç → "Check for updates". Tarama **24 saate kadar** sürebilir; mağaza bağlantısı değişince de 24 saat beklenir.
9. **Gizlilik ve mesajlaşma (UMP + IDFA).** AdMob → Privacy & messaging: (a) AB düzenlemeleri (GDPR) mesajı oluştur ve yayımla; (b) **IDFA mesajı** oluştur ve yayımla (UMP, Apple ATT istemi öncesinde gösterir; AB mesajı varsa önce o, sonra IDFA/ATT: [Google IDFA](https://developers.google.com/admob/ios/privacy/idfa), [UMP kurulumu](https://developers.google.com/admob/ios/privacy)); (c) uygulama kimliklerini seç. Hesap düzeyi ayrıntıları (ABD eyalet mesajı vb.) **kapsam dışı/doğrulanmadı**.
10. **Test cihazı.** Geliştirme sırasında **yalnız test kimlikleri/test cihazı** kullanın; kendi gerçek reklam birimlerinize tıklamak politika ihlali olabilir (genel AdMob ilkesi; bu çalışmada madde madde **doğrulanmadı**).

## B. ATT ve UMP davranışı (uygulama tarafı özeti)

| Konu | Kural | Kaynak |
|---|---|---|
| Ne zaman ATT | IDFA'ya erişmek veya izlemek için iOS 14.5+ ATT izni gerekir; verilmezse IDFA sıfırdır | [Apple](https://developer.apple.com/app-store/user-privacy-and-data-use/) |
| Zorlama yok | Uygulama ATT/izin vermeye zorlayamaz, işlev/ödül buna bağlanamaz | Yön. 5.1.2(i) |
| Metin | `NSUserTrackingUsageDescription` zorunlu. `app.json` metni: "Bu tanımlayıcı, size daha alakalı ödüllü reklamlar göstermek için kullanılır. İzin vermezseniz oyun aynı şekilde çalışır ve reklamlar yine isteğe bağlı kalır." — manipülatif değil, işlevi kısıtlamadığını söylüyor. İngilizce yerelleştirme eklenirse karşılık: "This identifier is used to show you more relevant rewarded ads. If you decline, the game works the same and ads remain optional." | Yön. 5.1.1(iv) |
| ATT reddi | Reklam istemeye devam edilir; SDK IDFA'yı göndermez | [Google IDFA](https://developers.google.com/admob/ios/privacy/idfa) |
| UMP | Her açılışta `requestConsentInfoUpdate`, sonra form gerekliyse göster, `canRequestAds` doğru olmadan reklam isteme | [Google UMP iOS](https://developers.google.com/admob/ios/privacy) |
| Gizlilik seçenekleri girişi | `privacyOptionsRequirementStatus` gerektiriyorsa uygulamada bir "Gizlilik seçenekleri" öğesi gösterilmeli (sözleşmede `privacyOptionsRequired`/`openPrivacyOptions` var) | aynı |
| Sıra | AB onay formu → IDFA mesajı → sistem ATT istemi (UMP, AdMob'da ikisi de yapılandırılınca otomatik yönetir) | [Google IDFA](https://developers.google.com/admob/ios/privacy/idfa) |

ATT istemi **UMP kapsamı dışındaki bölgelerde de** (IDFA kullanılıyorsa) gerekir; uygulama yalnız ATT istemini `expo-tracking-transparency` ile kendisi de tetikleyebilir. Uygulamadaki gerçek sıralama imzalı build'de doğrulanmalı (kod bu görevin dışında → doğrulanmadı).

## C. App Store Connect (reklam/IAP ile ilgili)

1. Sözleşmeler: Paid Apps Agreement + banka + vergi (`IAP_PRODUCTS.md` §6).
2. Uygulama Bilgileri → **Pazarlama URL'si** `https://byskybrisem.github.io` (AdMob taraması için); **Destek URL'si** `https://byskybrisem.github.io/FABRIKATOR/destek.html`; **Gizlilik politikası URL'si** `https://byskybrisem.github.io/FABRIKATOR/gizlilik.html` (PR main'e girip Pages yayımlanınca canlı olur).
3. **App Privacy** (veri türleri + izleme): `PRIVACY_AND_APP_PRIVACY.md`.
4. **Yaş derecelendirme anketi:** reklam = **Evet**; yeni cevaplar `STORE_CHECKLIST.md` §4 ve `PRIVACY_AND_APP_PRIVACY.md` §6.
5. 8 IAP'yi `IAP_PRODUCTS.md`'e göre oluştur; ekran görüntüleri; inceleme notu `APP_REVIEW_NOTES.md`.
6. Yeni sürüm oluştur (ilk IAP bu sürümle gitmeli), "Uygulama İnceleme" bilgisi, ihracat uyumluluğu cevabı.
7. **Göndermeden önce son onay:** **Sizden onay gerekir.** Hiçbir araç/ajan sizin yerinize incelemeye göndermez.

## D. Google Play (sonraki adım)

- **Ads declaration:** Play Console → App content → "Contains ads" **Evet** olmalı (reklam SDK'ları dahil); yanlış beyan politika ihlalidir ([Play Data safety yardım](https://support.google.com/googleplay/android-developer/answer/10787469)).
- **Data safety formu:** `PRIVACY_AND_APP_PRIVACY.md` §7 taslak.
- Hedef kitle ve içerik derecelendirmesi, IAP ürünleri (aynı 7 ID): Play kuralları bu çalışmada **doğrulanmadı**.

## E. SİZDEN GEREKEN BİLGİLER (tek liste)

Aşağıdaki liste bütün "sizden" işlerinin tek yerde toplanmış halidir. "Nereye" sütunu: `app.json` = yapılandırma dosyası (sır değildir, uygulamayla birlikte dağıtılır); EAS = Expo proje ortam değişkeni (expo.dev → proje → Environment variables; sır **olmayan** kimlikler için); GitHub Secret = depo Actions secret'ı (gerçek sırlar). Önerilen değişken adları **koda henüz bağlı değildir**: `AdsProvider` taslak olduğu için sahibi/ajanı ile adlar eşleştirilmelidir (doğrulanmadı).

| # | Ne | Nerede alınır | Ne zaman | Nereye gider |
|---|---|---|---|---|
| 1 | Paid Apps Agreement imzası, banka, vergi (Account Holder) | App Store Connect → Business | Ürünleri sandbox'ta test etmeden önce | Apple hesabı (repoya yazılmaz) |
| 2 | AdMob hesabı + ödeme profili doğrulaması | AdMob → Payments | Gerçek reklam beklenmeden önce | AdMob hesabı |
| 3 | AdMob **iOS App ID** `ca-app-pub-9601930001788206~…` | AdMob → Apps | Release build'den önce | **Tamam:** `eas.json` → `build.production.env.ADMOB_IOS_APP_ID` (`app.config.js` okur; dev/preview/simulator test kimliğinde kalır) |
| 4 | AdMob **Android App ID** | AdMob → Apps | Android build'den önce | `app.json` → `androidAppId`; önerilen `ADMOB_ANDROID_APP_ID` |
| 5 | **iOS rewarded ad unit ID** `ca-app-pub-9601930001788206/…` | AdMob → Ad units | Release build'den önce | **Tamam:** `eas.json` → `build.production.env.EXPO_PUBLIC_ADMOB_IOS_REWARDED` (herkese açık değer; sır değil). `EXPO_PUBLIC_ADMOB_TEST_DEVICES` için `ADMOB_SETUP.md` §7 |
| 6 | **Android rewarded ad unit ID** | AdMob → Ad units | Android build'den önce | Önerilen `EXPO_PUBLIC_ADMOB_ANDROID_REWARDED_UNIT_ID` |
| 7 | Test cihazı kimlikleri (isteğe bağlı) | Cihaz günlüğü/AdMob | Geliştirme | Yerel; repoya yazılmaz |
| 8 | `byskybrisem/byskybrisem.github.io` deposu + `app-ads.txt` yayını | GitHub (`store/app-ads/README.md`) | Gerçek reklamdan en az 24 saat önce | GitHub Pages kökü |
| 9 | ASC **Marketing URL** `https://byskybrisem.github.io` | ASC → Uygulama Bilgileri | AdMob taramasından önce | ASC alanı |
| 10 | AdMob → Privacy & messaging: GDPR + IDFA mesajı yayımı | AdMob | Release'ten önce | AdMob |
| 11 | Sorumlu yayıncı adı, adres, e-posta (kamuya açık) | Sizin | Gizlilik sayfası yayımlanmadan önce | `web/gizlilik.html` ve `PRIVACY.md` içindeki yer tutucu; `web/destek.html` e-postasını da doğrulayın (şu an `deneme5dy@gmail.com`) |
| 12 | 8 IAP: fiyat basamakları, bölgeler, Family Sharing kararı | ASC | IAP oluştururken | ASC |
| 13 | Gerçek iPhone ekran görüntüleri (mağaza + IAP incelemesi) | TestFlight cihazı | Gönderimden önce | ASC |
| 14 | App Privacy cevapları, yaş anketi, ihracat uyumluluğu | ASC | Gönderimden önce | ASC |
| 15 | İnceleme iletişim bilgisi (ad/telefon `+90…`/e-posta) | Sizin | Gönderimden önce | ASC (repoya yazılmaz) |
| 16 | İade kararı (consumable iadesi kasadan geri çekilmez) | Sizin | Sandbox testleri sırasında | `IAP_PRODUCTS.md` §4, `SANDBOX_TEST_PLAN.md` S11/S12; gerekirse koda talep |
| 17 | `ASC_API_KEY_P8`, `ASC_KEY_ID`, `ASC_ISSUER_ID`, `APPLE_TEAM_ID`, `APPLE_TEAM_TYPE`, `EXPO_TOKEN` | Zaten mevcut (TESTFLIGHT.md) | İmzalı build | GitHub Secret (yeni sır **gerekmez**; AdMob kimlikleri sır değildir) |
| 18 | Play Console (Android): Data safety, ads declaration, IAP ürünleri | Play Console | Android yayını | Play Console |
| 19 | **İncelemeye gönderme onayı** | Sizin | Hazır olduğunda | **Sizden onay gerekir.** |
| 20 | Ücretli reklam kampanyası (kullanıcı edinimi) | — | **Yok / başlatılmaz** | Başlatmak istenirse **Sizden onay gerekir** |

## F. Doğrulama özeti (bu belge)

- Resmî kaynakla doğrulandı: AdMob `app-ads.txt` taraması ve Marketing URL; ödüllü reklam opt-in kuralı; UMP/IDFA/ATT sıralaması; Apple ATT kuralları; Play "Contains ads" beyanı; ödeme profili gereksinimi.
- **Doğrulanmadı:** AdMob arayüz etiketleri, Google örnek kimliklerinin adı, hesap düzeyi vergi/PIN ayrıntıları, uygulamadaki gerçek ATT/UMP sırası, Play ürün kuralları.

**Sürüm:** mağazadaki sürüm 1.0 (iTunes sorgusu, 2026-12-02); bu güncelleme `1.1.0`. **TestFlight yapıları test reklamlıdır** (`testflight` profili); incelemeye gidecek yapı `channel: appstore` ile alınır.

**Güncel durum:** App Store Connect'te 8 IAP ürününün tamamı oluşturuldu (10 milyonluk paket korunuyor). iOS AdMob kimlikleri `eas.json` üretim profilinde. Apple incelemesine gönderim yapılmadı; onayınızı bekler.

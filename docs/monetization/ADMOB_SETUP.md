# AdMob ödüllü reklam kurulumu (FABRİKATÖR)

Bu belge kodun ne yaptığını, AdMob/App Store/Play tarafında **sizin** yapmanız gerekenleri ve gerçek reklama
geçiş kontrol listesini içerir. Doğrulanamayan her şey **"doğrulanmadı"** diye işaretlidir. Kaynaklar sonda.

Sürümler: `react-native-google-mobile-ads` 17.4.0, `expo-tracking-transparency` ~58, Expo SDK 58.

---

## 1. Kodda ne var

| Parça | Dosya | Görev |
| --- | --- | --- |
| Birim kimliği kuralı | `src/monetization/ads/config.ts` | Geliştirmede her zaman `TestIds.REWARDED`; üretimde gerçek kimlik yoksa reklamlar KAPALI |
| Yerel adaptör | `src/monetization/ads/adapter.ts` | UMP, ATT, `MobileAds`, `RewardedAd` çağrıları (tek yer). Yerel modül yoksa `null` |
| Denetleyici | `src/monetization/ads/controller.ts` | Başlatma sırası, yeniden deneme, tek reklam, "EARNED_REWARD olmadan ödül yok" |
| Kapı | `src/monetization/ads/gate.ts` | Reklamdan ÖNCE hak/ön koşul denetimi (motor kurallarının aynası) |
| Sağlayıcı | `src/monetization/AdsProvider.tsx` | `useAds()` sözleşmesi, `show(kind)` |
| Düğme | `src/monetization/AdRewardButton.tsx` | `<AdRewardButton kind="coin" />` (hak, kilit nedeni, geri bildirim) |
| Metinler | `src/monetization/ads/strings.ts` | Türkçe iletiler |
| Dinamik yapılandırma | `app.config.js` | Ortamdan gerçek AdMob **uygulama** kimliklerini eklentiye yazar |
| Testler | `tests/ads.test.mjs` | Saf mantık + sahte adaptörle denetleyici (cihaz gerekmez) |

### Akış

1. Oyun yüklenince AdsProvider bağlanır. Reklam servisi **4 sn gecikmeyle** (uygulama etkinken) başlar; menü bloklanmaz.
2. Birim kimliği yoksa (üretim) ya da yerel modül yoksa (Expo Go/test) hiçbir şey yapılmaz: ne onay formu, ne ATT, ne yükleme. `enabled:false`.
3. UMP: `requestInfoUpdate` (her açılışta) + `loadAndShowConsentFormIfRequired` (form yalnız gerekliyse). Hata olursa UMP'nin önceki oturum durumu (`getConsentInfo`) kullanılır.
4. `canRequestAds === false` ise reklamlar kapalı kalır (ATT sorulmaz, SDK başlatılmaz). Ayarlar'daki "Reklam gizliliği seçenekleri" ile sonradan açılabilir.
5. iOS: ATT durumu `undetermined` ise `requestTrackingPermissionsAsync()` (yalnız bir kez sorulabilir; verilmiş/reddedilmişse tekrar sorulmaz). Ret reklamı kapatmaz.
6. `setRequestConfiguration({ maxAdContentRating: PG, testDeviceIdentifiers? })` -> `MobileAds().initialize()` -> `RewardedAd.createForAdRequest(...).load()`.
7. Yükleme hatasında 5 sn, 10 sn, 20 sn ... (en çok 5 dk) üstel geri çekilme; art arda 6 hatadan sonra durur, oyuncu düğmeye dokununca ya da uygulama öne gelince yeniden başlar (en sık 30 sn'de bir).
8. `show(kind)`: önce oyun kapısı (`gate.ts`), sonra yerel `show()`. Ödül **yalnız** `EARNED_REWARD` ile, `grant("ad", nonce, "ad:<tür>")` çağrısıyla ve tek kullanımlık nonce'la verilir. Kapatma/hata = ödül yok, hak düşmez. `EARNED_REWARD` bazen `CLOSED`'dan hemen sonra gelebilir: 1,5 sn beklenir.
9. Reklam kapanınca (ya da hata olunca) yeni örnek oluşturulup sonraki reklam önyüklenir. Yüklü reklam 55 dk sonra bayat sayılıp yenilenir (Google ödüllü reklamların bir saat sonra süresinin dolduğunu belirtir; bu eşik güvenlik payıdır, **doğrulanmadı**: belge rakamı bu sayfada açıkça yazmıyor).

### Kararlar ve gerekçeleri

| Konu | Karar | Dayanak |
| --- | --- | --- |
| UMP reddi / onay yok | Reklam **kapalı** (kişiselleştirilmemiş "yine de dene" yok) | Kütüphane belgesi: reklam istemeden önce `canRequestAds` denetlenir; UMP SDK'nın gerekli onay alınmadıysa `false` döndürmesi bu içindir. AdMob AB onay politikası onaysız (Purpose 1) trafiği "sınırlı reklam" olarak ele alır; biz bunu hiç istemeyerek en güvenli yolu seçeriz |
| ATT reddi | Reklam **açık** kalır, IDFA gönderilmez | Google IDFA sayfası: kullanıcı ATT'yi reddederse reklam istemeye devam edilir, SDK IDFA göndermez. Apple: ATT'ye bağlı işlev kısıtlamak yasak (5.1.2(i)); zaten reklam ATT reddine rağmen çalışıyor |
| `requestNonPersonalizedAdsOnly` | **Kullanılmaz** | Kütüphane: AB'de kullanıcı yalnız kişiselleştirilmemiş reklama onay verdiyse `true` olmalı. Google TCF belgesi: istekteki NPA ile TC dizesindeki onay birlikte değerlendirilir, daha kısıtlayıcı olan uygulanır. UMP onayı SDK'ya kendisi ilettiği için ayrıca ayarlanmaz (bu çıkarım, cihazda **doğrulanmadı**) |
| İçerik derecesi | `maxAdContentRating = PG` (`CONTENT_RATING`) | Oyun kurgusal atölye/finans simülasyonu; App Store yaş derecesi **4+ beklenir (tahmin, STORE_CHECKLIST.md)**. `G` daha muhafazakârdır ama doluluk/gelir düşer; tek satırla değişir |
| Çocuklara yönelik | `tagForChildDirectedTreatment` / `tagForUnderAgeOfConsent` **ayarlanmaz** | Oyun çocuklara yönelik değil, yaş bilinmiyor. Çocuklara yönelik etiketi true olursa kişiselleştirme ve IDFA kapanır ve "Kids" kategorisi kuralları devreye girer. Bu bir **ürün/hukuk kararıdır**: yaş derecesi anketinde çocuklara yönelik seçilirse bu karar yeniden verilmeli |
| Tek ödüllü birim | **Platform başına 1 ödüllü birim yeterli** | Altı ödül türünün hepsi aynı biçim (ödüllü video) ve aynı oyuncu niyeti. Ödül içeriği oyun kurallarından gelir (`adRules`), AdMob'daki "reward" değeri kullanılmaz. Tür bazında gelir raporu isterseniz sonradan ayrı birimler eklenebilir (kod `unitId`'yi tek yerden okur) |
| SSV | Bu sürümde **zorunlu değil, kapalı** (bkz. bölüm 8) | |
| Nonce | Her reklam **örneği** için `ad-<zaman>-<rastgele>`; defterde idempotency anahtarı | Aynı gösterim iki kez ödül veremez; `EARNED` olayı tekrarlansa bile oturum başına bir `grant` |

---

## 2. Ortam değişkenleri

**Durum (iOS):** gerçek iOS kimlikleri `eas.json` → `build.production.env` içinde tanımlıdır (uygulama kimliği `ca-app-pub-9601930001788206~2024607966`, ödüllü birim `ca-app-pub-9601930001788206/4380354744`). Bunlar herkese açık tanımlayıcılardır (uygulama paketinde ve `Info.plist`'te zaten görünür), gizli anahtar değildir. `production-local-creds` bu profilden türediği için aynı kimlikleri alır. `development`, `preview` ve `simulator` profillerinde kimlik **yoktur**: Google test kimlikleri kalır ve geliştirme (`__DEV__`) yapısı her zaman `TestIds.REWARDED` kullanır. Bu bağlantı `tests/ads.test.mjs` içinde kilitlidir. Android kimlikleri verilmedi: Android üretim yapısında reklam KAPALI kalır (yukarıdaki kurallar).

Aşağıdaki tablo kimliklerin nereden okunduğunu gösterir. Başka bir hesap/uygulama için ya da Android için kimlikleri `eas.json`'a değil EAS ortam değişkeni olarak (bölüm "EAS'a verme") girebilirsiniz; `eas.json` `env` değeri EAS ortam değişkenine göre önceliklidir, aynı adı iki yerde tanımlamayın.

| Değişken | Nerede okunur | Ne zaman | Örnek biçim |
| --- | --- | --- | --- |
| `ADMOB_IOS_APP_ID` | `app.config.js` (derleme/prebuild) | Gerçek iOS **uygulama** kimliği | `ca-app-pub-XXXXXXXXXXXXXXXX~NNNNNNNNNN` |
| `ADMOB_ANDROID_APP_ID` | `app.config.js` | Gerçek Android uygulama kimliği | aynı biçim |
| `EXPO_PUBLIC_ADMOB_IOS_REWARDED` | JS (Metro derlemede gömer) | iOS ödüllü **birim** kimliği | `ca-app-pub-XXXXXXXXXXXXXXXX/NNNNNNNNNN` |
| `EXPO_PUBLIC_ADMOB_ANDROID_REWARDED` | JS | Android ödüllü birim kimliği | aynı biçim |
| `EXPO_PUBLIC_ADMOB_TEST_DEVICES` | JS (isteğe bağlı) | Virgülle ayrılmış test cihazı kimlikleri (QA) | `2077ef9a63d2b398840261c8221a0c9b,...` |
| `EXPO_PUBLIC_ADMOB_DEBUG_EEA` | JS, yalnız `__DEV__` | `1` ise UMP'yi AB bölgesi gibi test eder | `1` |
| `EXPO_PUBLIC_ADMOB_SSV` | JS (isteğe bağlı) | `1` ise her reklama `customData = nonce` eklenir (SSV kullanılacaksa) | `1` |

Kurallar (`config.ts`, testli):

- `__DEV__` iken kimlik ne olursa olsun **her zaman** `TestIds.REWARDED`.
- Üretimde birim kimliği **yoksa**, biçimi geçersizse (`~` yerine `/` olmalı) ya da Google'ın örnek yayıncısına (`ca-app-pub-3940256099942544`) aitse reklamlar **kapalı**: hiç yükleme/başlatma/onay formu yok. Canlı reklam gerçek kimlik olmadan açılmaz; üretime yanlışlıkla test birimi gömmek de reklamı açmaz.
- Uygulama kimliği verilmezse `app.json`'daki Google **test** uygulama kimlikleri kalır. Eşleşmeyen çift (gerçek uygulama kimliği + test birimi ya da tersi) AdMob'da "ad unit doesn't match app ID" hatası verir: ikisini birlikte ayarlayın.
- `EXPO_PUBLIC_*` değerleri JS paketine gömülür; `process.env.EXPO_PUBLIC_...` statik yazılmalıdır (kod öyle). `ADMOB_*_APP_ID` yalnız `app.config.js`'de, derleme ortamında okunur.

### EAS'a verme

Expo belgesine göre değişkenler `eas env:set` ile (veya expo.dev'den) oluşturulur; görünürlük `plaintext`/`sensitive`/`secret`. `EXPO_PUBLIC_*` istemci paketine girdiği için `secret` olmamalı (Expo belgesi bunu Hosting için açıkça söylüyor; mobil derleme için `EXPO_PUBLIC_` + `secret` birleşimi **doğrulanmadı**, `plaintext` kullanın). Kimlikler zaten gizli değildir.

```sh
eas env:set --name ADMOB_IOS_APP_ID                  --value "ca-app-pub-...~..." --environment production --visibility plaintext
eas env:set --name ADMOB_ANDROID_APP_ID              --value "ca-app-pub-...~..." --environment production --visibility plaintext
eas env:set --name EXPO_PUBLIC_ADMOB_IOS_REWARDED    --value "ca-app-pub-.../..." --environment production --visibility plaintext
eas env:set --name EXPO_PUBLIC_ADMOB_ANDROID_REWARDED --value "ca-app-pub-.../..." --environment production --visibility plaintext
```

`eas.json` üretim profili `"environment": "production"` kullanır (tanımlı). iOS için kimlikler ayrıca `env` ile profilde verildiğinden bu komutlar yalnız **Android** (ve isteğe bağlı `EXPO_PUBLIC_ADMOB_TEST_DEVICES`) için gerekir. Yerel derleme: değişkenleri kabukta dışa aktarıp `npx expo prebuild` / `eas build --local`.

Not: `app.config.js` yalnız **uygulama kimliklerini** ekler. Eklenti bunları iOS `Info.plist` (`GADApplicationIdentifier`) ve Android manifestine yazar, bu yüzden değişiklik sonrası yeni **native derleme** gerekir (OTA güncelleme yetmez).

---

## 3. AdMob hesabında yapılacaklar (sizde)

Yayıncı kimliği: `pub-9601930001788206` (`store/app-ads/app-ads.txt` içinde).

1. **Uygulama ekle** (iki kez): AdMob > Uygulamalar > Uygulama ekle.
   - iOS: "FABRIKATOR iOS", paket `com.fabrikator.oyun`, App Store'da yayında değilse "Hayır" seçip manuel ekleyin; yayından sonra mağaza kaydına bağlayın.
   - Android: "FABRIKATOR Android", paket `com.fabrikator.oyun`.
   - Çıkan `ca-app-pub-...~...` uygulama kimliklerini `ADMOB_IOS_APP_ID` / `ADMOB_ANDROID_APP_ID` yapın.
2. **Ödüllü reklam birimi** (her uygulamada bir tane), adımlar AdMob yardımına göre: Uygulamalar > uygulama > Reklam birimleri > Reklam birimi ekle > **Ödüllü**.
   - Ad: `FABRIKATOR iOS - Rewarded - Genel` / `FABRIKATOR Android - Rewarded - Genel`.
   - Ödül miktarı `1`, ödül öğesi `odul` (oyun bu değeri **kullanmaz**; gerçek ödül `adRules`'tan gelir). "Üçüncü taraf ödül ayarlarını geçersiz kıl" kutusu varsayılan işaretli kalabilir.
   - Gelişmiş ayarlar: SSV **kapalı** (bölüm 8), sıklık sınırı boş (oyun günlük sınırı kendisi uyguluyor), reklam podları varsayılan. eCPM tabanı **boş** bırakın.
   - Çıkan `ca-app-pub-...//...` birim kimliklerini `EXPO_PUBLIC_ADMOB_*_REWARDED` yapın.
3. **Ödeme ve vergi bilgisi**, **app-ads.txt** (bölüm 4) ve **UMP mesajı** (bölüm 5) tamamlanmadan canlı reklam dolmaz ya da politika sorunu olur.
4. Mağazaya yüklemeden önce yeni birimin reklam doldurması saatler sürebilir (yeni birimde "no fill" normaldir; **süre doğrulanmadı**).

---

## 4. app-ads.txt

- Dosya: `store/app-ads/app-ads.txt` -> `google.com, pub-9601930001788206, DIRECT, f08c47fec0942fa0`. Son alan Google'ın sertifika yetkilisi kimliğidir; AdMob > Uygulamalar > app-ads.txt > "Nasıl kurulur" ekranındaki kişisel kod parçacığıyla **birebir karşılaştırın** (bu alanın değeri AdMob yardım sayfasında yazmıyor, **doğrulanmadı**).
- Yayın: kök alan adı `https://byskybrisem.github.io/app-ads.txt`. Adımlar `store/app-ads/README.md`'de (GitHub Pages kullanıcı sitesi deposu gerekir; FABRIKATOR proje sitesi kökü sunamaz).
- AdMob, **geliştirici web sitesi** alanından kök alan adını bulur: App Store Connect > Pazarlama URL'si `https://byskybrisem.github.io`, Google Play Console > Mağaza ayarları > Mağaza kaydı iletişim bilgileri > Web sitesi (aynı adres). AdMob ana bilgisayarın `www.`/`m.` önekini yok sayar, en çok bir alt alan adı seviyesine bakar; `https` ve `http` denenir. Tarama/doğrulama 24 saati bulabilir; AdMob > Uygulamalar > app-ads.txt > "Güncellemeleri kontrol et".

---

## 5. UMP / GDPR mesajı (AB, Birleşik Krallık, İsviçre)

1. AdMob > **Gizlilik ve mesajlaşma** > **Avrupa düzenlemeleri** > **Mesaj oluştur**.
2. Uygulamaları seçin (iOS ve Android), varsayılan dil Türkçe (+ İngilizce önerilir), hedefleme **GDPR'ye tabi ülkeler (AEA, BK, İsviçre)**.
3. Kullanıcı seçenekleri: "Onaylamıyorum" düğmesi **açık** önerilir (Apple 5.1.1(iv): onayı zorlamayın), "Kapat (onaylamıyorum)" simgesi isteğe bağlı.
4. Gizlilik politikası URL'si: `https://byskybrisem.github.io/FABRIKATOR/gizlilik.html` (politika reklamı içerecek şekilde güncellenmeli, bölüm 9).
5. **Yayınla.** Yayınlanmış mesaj yoksa UMP formu göstermez ve bölgesel gereksinimleri karşılamazsınız.
6. Uygulamadaki "Reklam gizliliği seçenekleri" satırı (`Ayarlar`), `privacyOptionsRequirementStatus === REQUIRED` iken görünür; Google'ın "gizlilik seçenekleri giriş noktası" gereksinimini karşılar (kullanıcı onayı sonradan değiştirebilir/geri alabilir).
7. Test: `EXPO_PUBLIC_ADMOB_DEBUG_EEA=1` + `EXPO_PUBLIC_ADMOB_TEST_DEVICES=<UMP cihaz kimliği>` ile geliştirme yapısında AB formu zorlanır (iOS simülatörü otomatik test cihazı). Gerçek cihazın **UMP** test kimliğinin günlükte hangi satırda yazdığı **doğrulanmadı**; kütüphane belgesi `testDeviceIdentifiers`'ın "UMP hashed ID" olduğunu söyler. Onayı sıfırlamak için kütüphanenin `AdsConsent.reset()` yöntemi var (yalnız test aracında kullanın, kod tabanında çağrılmıyor).
8. Çıkışta test cihazı/coğrafya ayarını **kaldırın**.

## 6. ATT (iOS)

- Sistem istemi metni `app.json`'da iki yerde, aynı: `expo-tracking-transparency.userTrackingPermission` ve `react-native-google-mobile-ads.userTrackingUsageDescription` (`NSUserTrackingUsageDescription`). Metin: "Bu tanımlayıcı, size daha alakalı ödüllü reklamlar göstermek için kullanılır. İzin vermezseniz oyun aynı şekilde çalışır ve reklamlar yine isteğe bağlı kalır." Metin dürüst olmalı, izni karşılığında ödül vermek ya da işlevi kısıtlamak yasak (Apple).
- Kod ATT'yi **UMP'den sonra, yalnız `canRequestAds` iken, yalnız durum `undetermined` iken** ve SDK `initialize()`'dan önce sorar. Google, ATT callback'ini bekleyip sonra reklam yüklemeyi önerir ki IDFA reklam isteğinde kullanılabilsin; bu sırayla uyumludur.
- Alternatif: AdMob'da **IDFA mesajı** oluşturursanız UMP formu ATT'yi kendisi tetikler (durum `undetermined` ise). Bizim kod bu durumda ATT'yi tekrar sormaz (durum artık belirli). İki yolu birden **kullanmayın**; bu sürüm IDFA mesajı olmadan, doğrudan ATT ile çalışacak şekilde yazıldı. IDFA mesajı + ATT sırası gerçek cihazda **doğrulanmadı**.
- ATT yalnız izleme/IDFA için gereklidir. Reddedilirse IDFA sıfır döner, reklamlar yine gelir (bağlamsal, daha düşük gelir).

## 7. Test cihazı kaydı ve test reklamları

- Geliştirme yapısı test birimi kullanır (kayıt gerekmez); iOS simülatörü otomatik test cihazıdır.
- **TestFlight = test reklamı (güvenceli):** TestFlight için ayrı `testflight` (ve `testflight-local-creds`) EAS profili kullanılır; `EXPO_PUBLIC_ADMOB_FORCE_TEST=1` ile gerçek birim tanımlı olsa bile Google test birimi (`TestIds.REWARDED`) yüklenir, canlı reklam çağrılmaz. Nihai App Store yapısı `production` profilidir: gerçek kimlikler, test zorlaması YOK (ikisi de `tests/ads.test.mjs` içinde kilitli). GitHub Actions → **EAS iOS** → `channel: testflight` (varsayılan) / `appstore`. **İncelemeye göndereceğiniz yapı `channel: appstore` ile alınan yapı olmalıdır**; `testflight` yapısı mağazaya çıkarsa gelir kaybı olur (reklam kaybolmaz ama test reklamı gösterir). Test reklamlarında "Test Ad" etiketi görünür; gerçek reklam akışını (doluluk, UMP) yalnız `appstore` yapısında, test cihazı kaydıyla deneyin.
- Gerçek birim kimliğiyle QA yapacaksanız cihazı kaydedin, **kendi canlı reklamınıza tıklamayın** (hesap "geçersiz etkinlik" ile işaretlenebilir). iOS: konsolda "To get test ads on this device, set:" satırındaki kimlik; Android: logcat `I/Ads` satırındaki `setTestDeviceIds(...)` kimliği. Kimliği `EXPO_PUBLIC_ADMOB_TEST_DEVICES` ile verin, yayın yapısında **kaldırın**. Test reklamında "Test mode / Test Ad" etiketi görünür.
- Reklam denetçisi: AdMob > Ayarlar > Test cihazları (hesap arayüzünde de cihaz eklenebilir; **adımlar doğrulanmadı**).

---

## 8. Sunucu tarafı ödül doğrulaması (SSV): karar

**Karar: bu sürümde SSV kullanılmaz ve zorunlu kılınmaz.** Ödül, istemci `EARNED_REWARD` olayıyla verilir (Google da SSV'nin isteğe bağlı olduğunu, istemci geri çağırmasıyla hemen ödüllendirip SSV ile sonradan doğrulamanın olağan yol olduğunu belirtir).

Gerekçe:

1. Oyun **hesapsız, çevrimdışı, tek oyunculu**; kayıt cihazdaki SQLite'ta. SSV'nin korumak istediği şey "sahte `EARNED_REWARD`" ile sunucuda tutulan bir ekonomi/liderlik tablosudur. Burada sunucu ekonomisi yok; oyuncu kendi cihazındaki kaydı zaten değiştirebilecek biriyse SSV onu durdurmaz.
2. Ödüller küçük ve **cihazda sınırlıdır**: günlük en fazla 8 ödül, tür başına 1-3, ödüller arası en az 20 sn, ön koşullar motorda (`applyGrant`). Kötüye kullanım tavanı sınırlıdır.
3. SSV callback'i Google sunucusundan **sizin sunucunuza** gelir; cihaza bağlamak için bir kanal (anlık bildirim, yoklama) ve hesap/cihaz kimliği gerekir. Bu, "ağ çağrısı yok, hesap yok" ilkesini ve gizlilik beyanını bozar.
4. Ödül gecikmesi (callback gelene kadar bekleme) çevrimdışı oyunda kötü deneyimdir.

Ücretsiz seçenek (gerekirse sonraya): **Cloudflare Workers ücretsiz katmanı** SSV alıcısı için yeterlidir: günde 100.000 istek, istek başına 10 ms CPU, çağrı başına 50 alt istek (Cloudflare limits sayfası). İmza doğrulaması (ECDSA P-256, SHA-256, DER; anahtarlar gstatic'te JSON, en çok 24 saat önbelleğe alınabilir; imza ve `key_id` her zaman son iki parametre; 200 dönülmezse Google 1 sn aralıkla 5 kez dener) 10 ms CPU'ya sığar. Ama KV/D1 ücretsiz kotaları ve CPU süresinin ECDSA için yeterliliği bu çalışmada **doğrulanmadı**; `transaction_id`'yi tekrar kullanıma karşı saklamak için ek bir depolama (KV/D1) gerekir. Hazırlık: `EXPO_PUBLIC_ADMOB_SSV=1` her reklam örneğine `serverSideVerificationOptions.customData = nonce` ekler (nonce zaten `grant` defterindeki anahtardır), böylece sunucu sonradan "bu nonce için Google gerçekten ödül kaydetti mi" diye sorgulanabilir. Bu yolu açmadan önce gizlilik politikası/App Privacy güncellenmeli. Hiçbir ücretli servis açılmadı, hiçbir şey dağıtılmadı.

---

## 9. Apple App Privacy (beslenme etiketi) ve diğer beyanlar

**Mevcut belgeler reklam YOK diyor ve güncellenmeli** (bu görevin dosyaları dışında): `PRIVACY.md`, `STORE_LISTING.md` ("Satın alma, reklam ve izleme yoktur", App Review notu), `web/gizlilik.html`, `STORE_CHECKLIST.md`, `RELEASE_CHECKLIST.md`. Reklam açıldığında bu beyanlar yanlış olur.

Google'ın Apple için veri açıklama sayfasına göre Google Mobile Ads SDK (Apple kategorileri, sayfadaki eşleme):

| Apple veri türü | Neden toplanır (sayfaya göre) |
| --- | --- |
| Tanımlayıcılar > Cihaz Kimliği (IDFA veya uygulama/geliştirici sınırlı kimlik) | Üçüncü taraf reklamcılık, analitik |
| Kullanım Verileri > Reklam Verisi (görülen reklamlar) | Analitik, üçüncü taraf reklamcılık |
| Kullanım Verileri > Ürün Etkileşimi (açılış, dokunma, video izleme) | Üçüncü taraf reklamcılık |
| Tanılama > Çökme Verisi (kullanıcıyla ilişkisiz) | Uygulama işlevselliği, analitik, reklamcılık |
| Tanılama > Performans Verisi (kullanıcıyla ilişkili) | Analitik, üçüncü taraf reklamcılık |
| Konum > Kaba Konum (IP'den ya da Yaklaşık Konum Hizmetleri) | Sayfada amaç belirtilmiyor; SDK denetimiyle kapatılabilir |

- "Kullanıcıyla bağlantılı" ve "izleme için kullanılıyor" işaretleri sayfada çoğu satır için **belirtilmiyor**; Google'ın ve Apple'ın güncel yönergesine göre ve **arşivdeki SDK gizlilik manifestosuna (Xcode "Privacy Report") bakarak** işaretleyin (doğrulanmadı). IDFA kullanımı (ATT ile) "izleme" sayılır: App Privacy'de "Veriler sizi izlemek için kullanılır" > Cihaz Kimliği işaretlenir ve `NSUserTrackingUsageDescription` zorunludur. SDK 11.2.0+ gizlilik manifestosunu destekler; kullandığınız sürümde (react-native-google-mobile-ads 17.4.0 ile gelen iOS SDK sürümü **doğrulanmadı**) denetleyin.
- Apple, üçüncü taraf reklam SDK'larının topladığı veriyi sizin açıklamanızı şart koşar.
- Google Play: **Veri güvenliği** formunda reklam SDK'sı için IP adresi, kullanıcı ürün etkileşimleri, tanılama bilgisi, cihaz/hesap tanımlayıcıları (Android reklam kimliği, uygulama grubu kimliği) "toplanır ve paylaşılır" olarak, amaç reklam/analitik/dolandırıcılık önleme (Google SDK sayfası). Play Console eşlemesi ve **Reklam Kimliği beyanı** adımları bu çalışmada **doğrulanmadı**. Not: eklenti `com.google.android.gms.permission.AD_ID` iznini manifeste ekliyor (`npx expo config` çıktısında görüldü).
- Yaş derecesi: reklam içeriği uygulamanın derecesine uygun olmalıdır (PG seçildi). Apple'ın reklamlar için yaş uygunluğu kuralının tam metni **doğrulanmadı**. Yaş derecelendirme anketinde reklam sorusu varsa "evet" yanıtlayın (STORE_CHECKLIST.md güncellenmeli).
- Politika: ödüllü reklam, kullanıcı **açıkça kabul ettikten sonra** gösterilmelidir; ödül ve gerekli eylem reklamdan önce açıkça yazılmalıdır; reklam atlanabilir/kapatılabilir olmalıdır (AdMob ödüllü reklam politikaları). `AdRewardButton` bunu sağlar: dokunuş = kabul, ödül metni (`adRules.label/detail`) ve günlük sınır düğmede yazılı, zorunlu/otomatik reklam, banner ve sahte kapatma yoktur.

---

## 10. Gerçek reklama geçiş kontrol listesi

Kod tarafı hazırdır. Sizde yapılacaklar sırayla:

- [ ] AdMob hesabı, ödeme ve vergi bilgileri tamam; yayıncı kimliği `pub-9601930001788206` doğru.
- [ ] iOS ve Android uygulamaları AdMob'a eklendi; her biri için bir **Ödüllü** birim oluşturuldu (bölüm 3).
- [x] iOS: App ID ve ödüllü birim kimliği `eas.json` üretim profilinde (bölüm 2). [ ] Android: App ID ve birim kimliği EAS ortamına girilecek (verilmedi; o zamana dek Android üretimde reklam kapalı).
- [ ] `EXPO_PUBLIC_ADMOB_TEST_DEVICES`, `EXPO_PUBLIC_ADMOB_DEBUG_EEA`, `EXPO_PUBLIC_ADMOB_SSV` üretim ortamında **tanımlı değil** (SSV kullanılmıyorsa).
- [ ] UMP "Avrupa düzenlemeleri" mesajı **yayında**; Türkiye dışı bir test cihazında/EEA coğrafya simülasyonunda form ve "Reklam gizliliği seçenekleri" satırı denendi.
- [ ] ATT metni son haliyle onaylandı; gerçek iOS cihazda: ilk açılışta (gecikmeden sonra) önce onay (AB ise), sonra ATT istemi; reddedince oyun ve reklam çalışıyor; tekrar sorulmuyor.
- [ ] app-ads.txt yayında ve AdMob'da **doğrulandı**; App Store Pazarlama URL'si ve Play web sitesi kök alan adını gösteriyor.
- [ ] App Store Connect **App Privacy** ve Play **Veri güvenliği** formları reklam SDK'sına göre güncellendi; `PRIVACY.md`, `web/gizlilik.html`, `STORE_LISTING.md`, App Review notu "reklam/izleme yok" ifadelerinden arındırıldı; gizlilik politikası reklamı ve UMP'yi anlatıyor.
- [ ] Yaş derecelendirme anketi reklamla uyumlu; `CONTENT_RATING` kararı (PG/G) gözden geçirildi.
- [ ] Gerçek cihazda **üretim yapısı** (TestFlight/internal test): birim kimliği ile reklam yükleniyor (yeni birimde ilk saatlerde "no fill" normal olabilir), izleyince ödül, kapatınca ödül yok, hak sayacı doğru, uçak modunda oyun takılmıyor. Test cihazı kaydı olmadan **kendi reklamlarınıza tıklamayın**.
- [ ] Google Mobile Ads SDK'nın iOS/Android birleştirilmiş sürümleri ve gizlilik manifestosu arşivde denetlendi (`RELEASE_CHECKLIST.md` maddesi).
- [ ] Maestro/cihaz testi: `AdRewardButton` ekranlara yerleştirildikten sonra (başka iş) kilit nedenleri ve geri bildirim görsel olarak denendi.

### Bu çalışmada doğrulananlar / doğrulanamayanlar

- Doğrulandı (Node testi, `npm test`): birim kimliği seçimi, `app.config.js`, kapı kurallarının motorla tutarlılığı, denetleyici akışı (sahte adaptörle: onay/ATT sırası, geri çekilme, EARNED olmadan ödül yok, çift ödül yok, tek reklam, ön koşul reddi, bayat reklam, güvenlik zaman aşımı), `tsc` ve `eslint` temiz.
- Doğrulandı (tür tanımları ve resmi belge): `RewardedAd.createForAdRequest`, `RewardedAdEventType.LOADED/EARNED_REWARD`, `AdEventType.CLOSED/ERROR`, `TestIds.REWARDED`, `AdsConsent.requestInfoUpdate/loadAndShowConsentFormIfRequired/getConsentInfo/showPrivacyOptionsForm`, `setRequestConfiguration`, `serverSideVerificationOptions`, `requestTrackingPermissionsAsync/getTrackingPermissionsAsync`.
- **Doğrulanmadı** (cihaz/AdMob hesabı gerekir): gerçek iOS/Android cihazda reklam yükleme-gösterim, UMP formunun görünüşü ve ATT sırası, native derlemede `app.config.js` kimliklerinin Info.plist/manifeste yazılması, AdMob doldurma oranı, App Privacy/Play formlarının son hali.

---

## Kaynaklar

- react-native-google-mobile-ads v17.4.0 belgeleri: [Rewarded](https://github.com/invertase/react-native-google-mobile-ads/blob/v17.4.0/docs/ad-formats/rewarded.mdx), [AB kullanıcı onayı](https://github.com/invertase/react-native-google-mobile-ads/blob/v17.4.0/docs/european-user-consent.mdx), [Yapılandırma](https://github.com/invertase/react-native-google-mobile-ads/blob/v17.4.0/docs/configuration.mdx), [Test](https://github.com/invertase/react-native-google-mobile-ads/blob/v17.4.0/docs/testing.mdx), [Başlatma](https://github.com/invertase/react-native-google-mobile-ads/blob/v17.4.0/docs/initialization.mdx) (Context7 üzerinden okundu; `node_modules/react-native-google-mobile-ads/src` tür tanımlarıyla teyit edildi)
- UMP iOS hızlı başlangıç: https://developers.google.com/admob/ump/ios/quick-start
- IDFA/ATT mesajı: https://developers.google.com/admob/ios/privacy/idfa
- iOS gizlilik stratejileri (ATT): https://developers.google.com/admob/ios/privacy/strategies
- Hedefleme (içerik derecesi, çocuk, onay yaşı): https://developers.google.com/admob/ios/targeting
- Test reklamları: https://developers.google.com/admob/ios/test-ads , https://developers.google.com/admob/android/test-ads
- Ödüllü reklam SSV: https://developers.google.com/admob/android/rewarded-video-ssv
- Ödüllü birim oluşturma: https://support.google.com/admob/answer/7311747
- AB mesajı oluşturma: https://support.google.com/admob/answer/10113207
- AdMob ödüllü reklam politikaları: https://support.google.com/admob/answer/7313578
- app-ads.txt: https://support.google.com/admob/answer/9363762 , https://developers.google.com/admob/ios/app-ads
- Apple, kullanıcı gizliliği ve ATT: https://developer.apple.com/app-store/user-privacy-and-data-use/
- Google Mobile Ads SDK Apple veri açıklaması: https://developers.google.com/admob/ios/privacy/data-disclosure
- Google Mobile Ads SDK Play veri açıklaması: https://developers.google.com/admob/android/privacy/play-data-disclosure
- Cloudflare Workers limitleri: https://developers.cloudflare.com/workers/platform/limits/
- EAS ortam değişkenleri: https://docs.expo.dev/eas/environment-variables/

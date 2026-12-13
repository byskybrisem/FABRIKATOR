# Gizlilik ve App Privacy cevapları — FABRİKATÖR

> 12 Aralık 2026. Açık onaya bağlı olay bağlamı, mağaza ortamı, rehber adımları, ilk üretim/satış süreleri, satın alma iptal ve hata ayrımı ile onay sonrası D1/D3/D7/D30 dönüşleri eklenmiştir. Kimlik içermeyen günlük kohort toplamları 60 gün, ham kayıtlar 30 gün tutulur. Mobil yayın öncesinde mağaza beyanı kontrol edilmelidir.

> 7 Aralık 2026: isteğe bağlı birinci taraf canlı analitik eklendi. Product Interaction, Advertising Data, Purchase History (olay sayıları) ve günlük rastgele kurulum kimliği için Identifiers/Device ID değerlendirmesi gerekir; amaç Analytics, bu akış reklam hedefleme veya uygulamalar arası izleme için kullanılmaz. Günlük kimlikle ilişkili ölçümleri ihtiyatlı olarak bağlantılı kabul edip Apple tanımlarına göre son beyanı doğrulayın. Mevcut AdMob beyanları ayrı kalır. Aşağıdaki eski tablodaki satın alma geçmişi 'Hayır' cevabı yeni build için geçerli değildir. Yayıncı App Store Connect App Privacy beyanını ve yayınlanan gizlilik politikasını yeni build incelemesinden önce güncellemelidir.

**Durum: taslak / kaynaklar kısmen doğrulanmış.** Tarih: 3 Aralık 2026. Bu belge hukuki danışmanlık değildir; yayıncı olarak beyanların doğruluğunu **siz** onaylarsınız (**Sizden onay gerekir**). Eski cevap "Veri toplanmıyor (Data Not Collected)" (`STORE_CHECKLIST.md` §1) Google AdMob eklendiği için **artık geçerli değildir**.

## 1. Resmî tanımlar (Apple)

[Apple App Privacy ayrıntıları](https://developer.apple.com/app-store/app-privacy-details/) sayfasından:

- **Collect (toplamak):** verinin cihaz dışına, sizin ve/veya üçüncü taraf ortaklarınızın gerçek zamanlı isteği karşılamak için gereken süreden **daha uzun** erişebileceği biçimde iletilmesi. **Yalnız cihazda işlenen veri toplanmış sayılmaz** ve bildirilmez.
- **Tracking (izleme):** uygulamanızdan toplanan kullanıcı/cihaz verisini, hedefli reklam veya reklam ölçümü için üçüncü taraf verisiyle ilişkilendirmek veya veri komisyoncusuyla paylaşmak. Uygulamaya, **aynı kullanıcı verisini başka geliştiricilerin uygulamalarındaki verilerle birleştirip reklam hedefleyen/ölçen** bir üçüncü taraf SDK koymak da, SDK'yı bu amaçla kullanmasanız bile izleme sayılır.
- **Üçüncü taraf ortaklar** (reklam ağları, SDK'lar) topladığı veriyi **siz** bildirirsiniz; Apple'ın kendi topladığı veriyi bildirmezsiniz.
- Veri türü tanımları: *Purchase History* "bir hesabın/kişinin satın alımları veya satın alma eğilimleri"; *Device ID* "cihazın reklam tanımlayıcısı veya başka cihaz düzeyi kimlik"; *Advertising Data* "kullanıcının gördüğü reklamlara dair bilgi"; *Product Interaction* "uygulama açılışları, dokunuşlar, tıklamalar… uygulamayla etkileşim bilgisi"; *Coarse Location* "üç veya daha fazla ondalık haneli enlem/boylamdan daha düşük çözünürlüklü konum".
- Amaç (purpose) listesinde **Third-Party Advertising**: "uygulamada üçüncü taraf reklam göstermek veya reklam gösteren kuruluşlarla veri paylaşmak".

## 2. Uygulamada ne olur (kod/araç gerçekleri)

| Bileşen | Veri akışı | Kaynak |
|---|---|---|
| Oyun kaydı, banka/kredi, borsa, ses tercihi | Yalnız cihazdaki SQLite; sunucuya gitmez | `src/store.ts`, `PRIVACY.md` |
| Satın alma kaydı (`reward_ledger`: işlem kimliği, ürün/ödül kimliği, tutar, tarih) | Yalnız cihazda; geliştiriciye gitmez | `src/store.ts` (dal `claude/fabrikator-monetization-x2vjqi`) |
| Ödemeyi Apple (App Store) işler | Kart/ödeme bilgisini geliştirici görmez | Apple |
| Günlük sayaçlar (giriş serisi, reklam sayısı, görev) | Yalnız cihazda (`rewards`) | `src/monetization/rewards.ts` |
| Analitik (`track`) | Cihaz içi SQLite ve yalnız onayla birinci taraf Worker. Üçüncü taraf analitik SDK'sı yok | `src/monetization/analytics.ts`, `package.json` |
| Google Mobile Ads SDK (`react-native-google-mobile-ads`) + UMP | Cihaz→Google: reklam isteği, reklam kimliği (izinle), IP, etkileşim, tanılama | Google belgeleri, §3 |
| `expo-notifications` | Yalnız yerel bildirim varsayımı; uzak (push) belirteci alınıyorsa ayrıca bildirilmeli → **doğrulanmadı** (kod bu görevde incelenmedi) | `package.json`, `app.json` |

## 3. Google'ın kendi beyanı (AdMob SDK veri toplama)

[Google AdMob iOS: App Store veri açıklaması](https://developers.google.com/admob/ios/privacy/data-disclosure) (SDK **13.12.0** için güncel) şunları sayıyor; **Apple kategorileriyle eşleştirmeyi Google yapmıyor ve "izleme/bağlantılı mı" bilgisini vermiyor**:

| Google'ın verdiği veri | Google'ın açıklaması |
|---|---|
| Crash logs | kullanıcıyla ilişkisiz çökme günlükleri; sorun tanısı ve SDK iyileştirme; reklam/analitik de olabilir |
| Performance data | kullanıcıyla **ilişkili** performans verisi (açılış süresi, takılma, enerji); davranış değerlendirme, özellik planlama, reklam gösterme |
| Device ID | reklam tanımlayıcısı veya uygulama/geliştirici sınırlı kimlik; üçüncü taraf reklam ve analitik |
| Advertising data | kullanıcının gördüğü reklamlar; analitik ve reklam özellikleri |
| Coarse location | IP adresinden veya Apple'ın Yaklaşık Konum Hizmetleri'nden, **kullanıcı izin verirse**; SDK denetimleriyle kapatılabilir |
| Other product interactions | uygulama açılış dokunuşları, video izleme gibi etkileşim; reklam performansı |

Google ayrıca "gizlilik manifestini kontrol etmek ve beyanlarınızı güncel tutmak sizin sorumluluğunuzdur" diyor; manifest desteği SDK 11.2.0'dan itibaren var. Projedeki sarmalayıcı `react-native-google-mobile-ads ^17.4.0`'ın taşıdığı SDK sürümü bu çalışmada **doğrulanmadı**; imzalı arşivdeki `PrivacyInfo.xcprivacy` dosyalarını okuyup aşağıdaki tabloyu **bire bir** onaylayın (`RELEASE_CHECKLIST.md` zaten arşiv denetimini istiyor).

## 4. App Store Connect — önerilen App Privacy cevapları

Soru 1 — "Siz veya üçüncü taraf ortaklar bu uygulamadan veri topluyor musunuz?" → **Evet** (Google AdMob).

| Apple veri türü | Toplanır mı | Kullanıcıya bağlı mı | İzleme (tracking) için mi | Amaç | Gerekçe |
|---|---|---|---|---|---|
| Identifiers → **Device ID** | Evet | Evet (ihtiyatlı; **doğrulanmadı**) | **Evet** | Third-Party Advertising (+ Analytics) | Reklam kimliği (IDFA) ATT izniyle gelir; Google'ın cihaz kimliği reklam/analitik için kullanılır |
| Usage Data → **Advertising Data** | Evet | Evet (ihtiyatlı) | Hayır önerilir (**doğrulanmadı**) | Third-Party Advertising, Analytics | Görülen reklam bilgisi |
| Usage Data → **Product Interaction** | Evet | Evet (ihtiyatlı) | Hayır önerilir (**doğrulanmadı**) | Third-Party Advertising, Analytics | Reklam etkileşimi/uygulama açılışı |
| Location → **Coarse Location** | Evet | Hayır (**doğrulanmadı**) | Hayır | Third-Party Advertising | IP'den türetilen yaklaşık konum; uygulama konum izni **istemiyor** |
| Diagnostics → **Crash Data** | Evet | Hayır | Hayır | Analytics | Google "kullanıcıyla ilişkisiz" diyor |
| Diagnostics → **Performance Data** | Evet | Evet | Hayır | Analytics (+ Third-Party Advertising) | Google "kullanıcıyla ilişkili" diyor |
| Purchases → **Purchase History** | **Hayır** | — | — | — | Satın alma Apple tarafından işlenir (Apple'ın verisini bildirmezsiniz); uygulama yalnız cihazda yerel defter tutar, geliştirici veya Google'a göndermez. Sunucu/analitik/üçüncü taraf satın alma verisi alırsa **Evet** olur |
| Diğer türler (iletişim, finans, konum hassas, kullanıcı içeriği, sağlık, kişisel kimlik…) | Hayır | — | — | — | Hiç toplanmıyor. Oyundaki banka/kredi **kurgusaldır**, cihazdan çıkmaz |

İzleme kararı — **Evet (izleme var)**; gerekçe:
1. Apple'ın tanımı: üçüncü taraf SDK'nın kullanıcı verisini diğer uygulamalardaki verilerle birleştirip reklam hedeflemesi/ölçmesi, siz bu amaçla kullanmasanız bile izlemedir. Google'ın SDK'sının kapsamını resmî olarak **"izleme değildir" diye doğrulayan** bir kaynak bulunamadı (Google belgesi tracking konusunda sessiz; Google topluluk başlığında SDK 13.11.0 manifestinin Device ID'yi izleme olarak bildirdiği bildirilmiş, **resmî cevap yok → doğrulanmadı**).
2. IDFA'yı kullanmak ATT iznini zorunlu kılar ([Apple](https://developer.apple.com/app-store/user-privacy-and-data-use/)); biz ATT istemini zaten gösteriyoruz.
3. İhtiyatlı beyan, eksik beyan nedeniyle reddedilme/kaldırılma riskinden daha az risklidir. Kesin karar için arşivdeki SDK manifestine bakın; "izleme yok" demek ancak manifest ve Google bunu açıkça desteklerse mümkündür.

Sonuç: ASC'de *Data Used to Track You* = Device ID; *Data Linked to You* = Device ID, Advertising Data, Product Interaction, Performance Data; *Data Not Linked to You* = Coarse Location, Crash Data. Google'ın "bağlantılı mı" kararı yayımlanana kadar bu dağılım **taslaktır**.

Gizlilik politikası şartı (Yön. 5.1.1(i)): hangi verinin toplandığı, üçüncü tarafların aynı korumayı sağlaması, saklama/silme ve onayın nasıl geri alınacağı politikada anlatılmalı → `web/gizlilik.html` ve `PRIVACY.md` güncellendi.

## 5. ATT metni ve UMP ile uyum

- **ATT sistem istemi metni** (`app.json` → `userTrackingPermission`/`userTrackingUsageDescription`): "Bu tanımlayıcı, size daha alakalı ödüllü reklamlar göstermek için kullanılır. İzin vermezseniz oyun aynı şekilde çalışır ve reklamlar yine isteğe bağlı kalır." Uygun: amacı söylüyor, reddin işlevi kısıtlamadığını belirtiyor (5.1.1(iv), 5.1.2(i)). Önerilen önbilgi (UMP IDFA mesajı, AdMob'da yazılır): "Reklamlarınızı kişiselleştirmek için sonraki ekranda izin isteyeceğiz. İzin vermezseniz oyun tamamen aynı çalışır." (**metin sizin onayınıza açıktır**).
- **UMP:** AB/BK/İsviçre için onay formu; `canRequestAds` doğru olmadan reklam istenmez; gerekli bölgelerde uygulama içi "Gizlilik seçenekleri" girişi bulunmalı ([Google UMP iOS](https://developers.google.com/admob/ios/privacy)).
- **Sıra:** AB onay mesajı → IDFA mesajı → sistem ATT istemi ([Google](https://developers.google.com/admob/ios/privacy/idfa)); ATT reddinde reklam isteği sürer, IDFA gönderilmez.
- **Tutarlılık kuralları:** (a) ATT cevabı, UMP cevabıyla çelişse de **ATT'ye uyulur** (Apple); (b) ATT reddi ödül, oyun veya ödeme işlevini kısıtlamaz; (c) çocuk modu/yaş ayarı gerekiyorsa SDK etiketleri (`tagForChildDirectedTreatment` vb.) **doğrulanmadı**, bkz. §8.
- **Gizlilik manifesti:** Google SDK ≥11.2.0 manifest taşır; ancak uygulama kodunun kendi bildirimi gerekip gerekmediği (`expo-sqlite` dosya erişimi, ITMS-91053 uyarısı) `STORE_CHECKLIST.md` §2'de olduğu gibi TestFlight yüklemesinden sonra bakılacak.

## 6. Yaş derecelendirme anketi — eski cevaplardan değişenler

Apple'ın güncel soru listesi ([yaş derecelendirme değerleri](https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions)): Parental Controls, Age Assurance, Unrestricted Web Access, User-Generated Content, Social Media, Messaging and Chat, Shared Location, **Advertising**, Profanity, Horror, Alcohol/Tobacco/Drugs, Dating, Medical, Health/Wellness, Sexual/Nudity (3), Violence (4), Gambling, **Simulated Gambling**, Contests, **Loot Boxes**.

| Soru | Eski cevap (`STORE_CHECKLIST.md` §4) | Yeni cevap | Neden |
|---|---|---|---|
| **Advertising** ("uygulama içi ücretli ürün/hizmet tanıtımı: afiş, video, oynanabilir…") | "Gerçek para/reklam: Yok" | **Evet** (ödüllü video reklam) | Google AdMob. Apple tablosunda Advertising **4+ kademesinde**; tek başına derecelendirmeyi yükseltmez |
| **Loot Boxes** (rastgele sanal öğe satışı → 9+) | Yok | **Hayır** | Tüm paketler sabit içerik; olasılık/rastgelelik yok |
| **Gambling / Contests** | Yok | **Hayır** | Gerçek para/ödül yarışması yok |
| **Simulated Gambling** | Yok | **Hayır** (tanım **okunmadı → doğrulanmadı**) | Borsa kurgusal alım-satımdır; şans oyunu değildir. Tam tanımı ASC anketinde okuyup onaylayın |
| **Unrestricted Web Access** (16+) | Yok (yalnız gizlilik/destek bağlantısı) | **Hayır** | Uygulama içi serbest tarayıcı yok; gizlilik/destek bağlantıları dış tarayıcıda açılır; reklam tıklamaları kendi içerik akışıdır (siz karar verin: **doğrulanmadı**) |
| Parental Controls / Age Assurance | Yok | **Hayır** | Uygulamada bu mekanizmalar yok |
| User-Generated Content / Social / Chat / Shared Location | Yok | **Hayır** | — |
| **Gerçek para ile satın alma** | "Yok" | (anket sorusu değil) — mağaza sayfasında "In-App Purchases" görünür | Apple IAP'yi ürün sayfasında otomatik gösterir (**doğrulanmadı**, Apple Support sayfası "In-App Purchases" notunu anlatıyor) |

Sonuç derece Apple'ın hesabıdır; beklenen **4+** ama **tahmindir**. Bu belgede "Yön. 2.3.2" gereği açıklama ve ekran görüntüleri ek satın alma gerektiren öğeleri açıkça belirtmeli.

**Reklam beyanı gereksinimi:** Apple'ın mağaza sayfasında "reklam içerir" etiketi bulunmuyor (Apple tarafında reklam yalnız yaş anketindeki *Advertising* sorusunda); **Google Play'de ise "Contains ads" beyanı zorunlu** ve mağazada etiket gösterilir ([Play yardım](https://support.google.com/googleplay/android-developer/answer/10787469)). Apple için açıklamada "isteğe bağlı ödüllü reklam" ifadesi güvenli bir şeffaflık adımıdır (zorunlu olduğu **doğrulanmadı**).

## 7. Google Play Data safety taslağı

Kaynak: [Google AdMob Android veri açıklaması](https://developers.google.com/admob/android/privacy/play-data-disclosure) (Google Mobile Ads SDK **25.5.0** için; sarmalayıcı sürümü **doğrulanmadı**) ve [Data safety yardımı](https://support.google.com/googleplay/android-developer/answer/10787469). Play'in veri kategorisi eşlemesi Google sayfasında verilmiyor; eşleme taslaktır (**doğrulanmadı**).

| Play veri kategorisi | Toplanır | Paylaşılır | Amaç | Not |
|---|---|---|---|---|
| Device or other IDs (Android reklam kimliği, app set ID) | Evet | Evet (Google) | Reklam/pazarlama, analitik, sahtekârlık önleme | Reklam kimliği isteğe bağlı; kullanıcı sıfırlayabilir |
| App activity → App interactions | Evet | Evet | aynı | SDK "ürün etkileşimi" topluyor |
| App info and performance → Diagnostics | Evet | Evet | analitik, sahtekârlık önleme | |
| Approximate location (IP'den) | Evet | Evet | reklam | Google "IP adresi genel konum tahmini için kullanılabilir" diyor |
| Purchase history | **Hayır** | — | — | Satın alma Play Faturalandırma'da; yerel defter geliştiriciye gitmez |
| Kişisel bilgi, finans, mesaj, fotoğraf, sağlık vb. | Hayır | — | — | — |

- Aktarım sırasında şifreleme: Google SDK verisi TLS ile şifreli ([Google](https://developers.google.com/admob/android/privacy/play-data-disclosure)). Kullanıcıya silme talebi: geliştirici verisi yok; reklam kimliği cihaz ayarlarından sıfırlanır.
- Play'de ayrıca: **Contains ads = Evet**; politika URL'si `https://byskybrisem.github.io/FABRIKATOR/gizlilik.html`; form tüm sürümler için tek küresel beyandır (Play yardımı).
- **Hedef kitle** (13 yaş altı dahil mi) kararı Play Families politikasını tetikler → §8.

## 8. Çocuklar — karar gerekli

- Uygulama **çocuklara yönelik değil**, Kids Category'de değil (Yön. 1.3'e göre Kids Category'de üçüncü taraf reklam/analitik yoktur; bu uygulamada AdMob olduğu için Kids Category **seçilmemeli**).
- Yaş derecesi 4+ çıksa bile (Apple 4+ kademesinde reklam olabilir) hedef kitle tanımı **yetişkin/genç** olmalı. AdMob'da çocuklara yönelik muamele etiketi uygulanmaz; Google Play hedef kitlesine 13 yaş altı eklenirse Families politikası ve sertifikalı reklam SDK'ları gerekir (**doğrulanmadı**).
- **Sizden onay gerekir:** hedef kitle (ör. 13+ veya 18+) ve ASC/Play'deki karşılık gelen seçimler.

## 9. SİZDEN GEREKEN (bu belge)

1. App Privacy tablosunu imzalı arşivin SDK manifestlerine göre onayla; izleme kararını ver.
2. Sorumlu yayıncı adı/adresi/iletişim (politikada yer tutucu bırakıldı).
3. Hedef kitle/çocuk kararı (§8); AdMob Privacy & messaging mesajlarını yayımla (`ADMOB_ASC_CHECKLIST.md` A.9).
4. Play Data safety formunu doldur (Android yayınında).
5. Politika sayfaları PR sonrası **GitHub Pages'ten yayımlanır**; ASC'ye URL girmeden önce canlıda 200 döndüğünü kontrol et.

## 9 Aralık 2026 eki: genişletilmiş analitik alanları ve OTA (EAS Update)

Kaynak: `docs/liveops/OTA.md`, `docs/monetization/ANALYTICS.md`. Bu ek, mevcut AdMob beyanlarına dokunmaz; yeni build öncesi App Store Connect'te doğrulanmalıdır (**Sizden onay gerekir**).

- **Yeni isteğe bağlı analitik alanları (yalnız açık onayla):** uygulama sürümü/build, platform, güncelleme kanalı, güncelleme kimliği kısaltması (8 karakter), LiveOps yapılandırma sürümü, ilerleme kademesi, nakit kovası, ürün/makine kullanım sayıları, kazanç/harcama kategorileri, teknik hata kodları ve olay akışı. Günlük rastgele kimlik, IP saklanmaz, 30 gün saklama; onay geri çekilince o günün verisi silinir.
- **LiveOps yapılandırma isteği:** onaysız yapılır ama kimlik içermez (yalnız sürüm/platform/kanal).
- **OTA indirmesi:** Expo sunucularından (sürüm, platform, kanal, runtime sürümü; ağ gereği IP). Oyun kaydı cihazda kalır, OTA'dan etkilenmez.
- **App Privacy önerisi (yeni alanlar için):** Usage Data → **Product Interaction** (Analytics; kullanıcıya bağlı: **Hayır**; izleme: **Hayır**) ve Diagnostics → **Other Diagnostic Data** (Analytics; kullanıcıya bağlı: **Hayır**; izleme: **Hayır**). Gerekçe: günlük rastgele kimlik günler arası eşleştirilmez, hesap/cihaz kimliği ve IP saklanmaz. Apple tanımına göre son beyan yayıncıda doğrulanmalıdır; yukarıdaki tablodaki reklam SDK'sı beyanları (Device ID, Advertising Data, izleme: Evet vb.) değişmez.

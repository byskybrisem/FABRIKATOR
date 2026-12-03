# Uygulama içi satın alma (IAP) ürünleri — FABRİKATÖR

**Durum: taslak / kaynaklar kısmen doğrulanmış.** Tarih: 3 Aralık 2026. Doğrulanmayan her şey "doğrulanmadı" diye işaretli.

Ürün listesinin tek kaynağı `src/monetization/catalog.ts` (dal `claude/fabrikator-monetization-x2vjqi`). Product ID (`sku`) değerleri oradan birebir alındı. **Product ID kaydedildikten sonra değiştirilemez ve silinse bile aynı uygulamada yeniden kullanılamaz** ([Apple: In-App Purchase information](https://developer.apple.com/help/app-store-connect/reference/in-app-purchases-and-subscriptions/in-app-purchase-information)). Yazım hatasına yer yok: aşağıdaki değerleri kopyalayıp yapıştırın.

## 1. Doğrulanmış Apple kuralları (özet)

| Kural | Değer | Kaynak |
|---|---|---|
| Product ID | harf, rakam, tire, nokta, alt çizgi; en çok 100 karakter; sonradan düzenlenemez | [IAP information](https://developer.apple.com/help/app-store-connect/reference/in-app-purchases-and-subscriptions/in-app-purchase-information) |
| Reference Name | en çok 64 karakter; istediğiniz zaman, incelemesiz değiştirilir; mağazada görünmez | aynı sayfa |
| Görünen ad (Display Name) | 2–30 karakter, dil başına | aynı sayfa |
| Açıklama (Description) | en çok **45** karakter, dil başına | aynı sayfa |
| İnceleme notu (ürün başına) | en çok 4000 karakter | aynı sayfa |
| İnceleme ekran görüntüsü | zorunlu; "ürünü açıkça gösteren" görüntü; yüklendikten sonra güncellenir ama silinemez; boyutlar uygulamanın desteklediği ekran görüntüsü özellikleriyle aynı | aynı sayfa + [ekran görüntüsü özellikleri](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications) |
| Tanıtım görseli (Image) | yalnız ürünü mağaza sayfasında öne çıkaracaksanız: 1024×1024, JPG/PNG, RGB, düz, köşesiz | IAP information |
| İlk IAP | Her türün (consumable, non-consumable) **ilk** ürünü yeni bir uygulama sürümüyle birlikte incelemeye gönderilmeli; o türden ilki onaylandıktan sonra sonrakiler sürümsüz gönderilebilir | [Submit an In-App Purchase](https://developer.apple.com/help/app-store-connect/manage-submissions-to-app-review/submit-an-in-app-purchase/) |
| Sandbox gecikmesi | Ürün üstverisi değişikliği sandbox'ta görünmek için 1 saate kadar sürebilir | [Create consumable or non-consumable IAP](https://developer.apple.com/help/app-store-connect/manage-in-app-purchases/create-consumable-or-non-consumable-in-app-purchases) |
| Fiyat | Ürün başına fiyat programı (Price Schedule); taban ülke/bölge seçilir, diğer mağaza fiyatları otomatik üretilir; varsayılan olarak 800 fiyat basamağı | [Set a price](https://developer.apple.com/help/app-store-connect/manage-in-app-purchases/set-a-price-for-an-in-app-purchase) |
| Family Sharing | yalnız non-consumable ve otomatik yenilenen abonelikler; ASC'de bir kez açılınca **kapatılamaz** | [Turn on Family Sharing](https://developer.apple.com/help/app-store-connect/configure-in-app-purchase-settings/turn-on-family-sharing-for-in-app-purchases/) |
| Para birimi/oyun parası | "Satın alınan kredi veya oyun içi para birimleri **sona ermemeli**; geri yüklenebilir her satın alma için geri yükleme mekanizması olmalı" (Yön. 3.1.1) | [Review Guidelines](https://developer.apple.com/app-store/review/guidelines/) |
| Loot box | rastgele sanal öğe satan paketlerde olasılık açıklanmalı (3.1.1). Bu oyunda rastgelelik yok; tüm paketler sabit | aynı |
| Eksiksizlik | IAP'ler "tam, güncel, incelemecinin görebileceği ve çalışır" olmalı; uygulamada bulunamayan ürün varsa nedenini inceleme notunda açıklayın (2.1(b)) | aynı |
| Ücretli Uygulamalar Sözleşmesi | IAP satmak için Account Holder'ın Paid Apps Agreement'ı imzalaması, banka ve vergi bilgisini girmesi gerekir | [ASC yardım: IAP yapılandırma](https://developer.apple.com/help/app-store-connect/configure-in-app-purchase-settings/overview-for-configuring-in-app-purchases/) ve [sözleşmeler](https://developer.apple.com/help/app-store-connect/manage-agreements/sign-and-update-agreements/) |

Tür tanımları (Apple): **Consumable** "bir kez kullanılır, tükenir, yeniden satın alınmalı"; **Non-Consumable** "bir kez satın alınır, sona ermez veya kullanımla azalmaz" ([türler](https://developer.apple.com/help/app-store-connect/reference/in-app-purchases-and-subscriptions/in-app-purchase-types/)).
Consumable'ların StoreKit ile geri yüklenmediği Apple geliştirici forumlarında Apple mühendisine atfen aktarılıyor; resmî yardım sayfasında bu cümleyi **bulamadım → doğrulanmadı (forum kaynaklı)**. Bu yüzden tasarım: sanal para paketleri anında oyuncunun yerel kaydına yazılır; "Geri Yükle" yalnız kalıcı ürünler içindir.

## 2. Ürün tablosu (7 ürün)

Fiyat sütunu `catalog.ts` içindeki `targetTRY` hedefidir. Oyun içinde gösterilen fiyat her zaman App Store'dan gelir; fiyat kodda yoktur.

| # | Product ID (`sku`, birebir) | Apple türü | Reference Name (≤64) | TR görünen ad (≤30) | TR açıklama (≤45) | EN görünen ad (≤30) | EN açıklama (≤45) | Hedef fiyat (TL) |
|---|---|---|---|---|---|---|---|---|
| 1 | `com.fabrikator.oyun.cash.250k` | Consumable | FAB Cash 250K | Atölye Sermayesi | 250.000 sanal TL kasaya eklenir. | Workshop Capital | Adds 250,000 virtual TL to your cash. | 49,99 |
| 2 | `com.fabrikator.oyun.cash.750k` | Consumable | FAB Cash 750K | Sanayi Sermayesi | Kasaya 750.000 sanal TL eklenir. | Industrial Capital | Adds 750,000 virtual TL to your cash. | 99,99 |
| 3 | `com.fabrikator.oyun.cash.2500k` | Consumable | FAB Cash 2500K | Holding Sermayesi | Kasaya 2.500.000 sanal TL eklenir. | Holding Capital | Adds 2,500,000 virtual TL to your cash. | 249,99 |
| 4 | `com.fabrikator.oyun.cash.10000k` | Consumable | FAB Cash 10000K | İmparatorluk Sermayesi | Kasaya 10.000.000 sanal TL eklenir. | Empire Capital | Adds 10,000,000 virtual TL to your cash. | 599,99 |
| 5 | `com.fabrikator.oyun.premium.production` | Non-Consumable | FAB Premium Production | Premium Üretim | Tüm hatlarda kalıcı %25 hız avantajı. | Premium Production | Permanent 25% production speed boost. | 199,99 |
| 6 | `com.fabrikator.oyun.luxury.factory` | Non-Consumable | FAB Luxury Factory | Lüks Fabrika | Altın detaylı fabrika görünümü. Oynanış aynı. | Luxury Factory | Gold-detail factory look. Gameplay unchanged. | 149,99 |
| 7 | `com.fabrikator.oyun.premium.empire` | Non-Consumable | FAB Premium Empire | Premium İmparatorluk | Hız, lüks görünüm ve 5.000.000 sanal TL. | Premium Empire | Speed, luxury look and 5,000,000 virtual TL. | 499,99 |

Karakter denetimi (Python `len`): ad ≤ 22, açıklamalar 32–45 karakter, hepsi sınır içinde.

> **Uyarı (koddaki metin ≠ ASC metni).** `catalog.ts` içindeki uzun açıklamalar 47–73 karakterdir (ör. Premium İmparatorluk: 73). Apple sınırı 45 olduğu için **ASC'ye yukarıdaki kısa metinler girilmeli**; oyun içi kartlarda `catalog.ts` metni kalabilir. Kod/metin eşleştirmesi için IAP ajanına/sahibine bildirin (bu görevde kod değiştirilmedi).

### Ek alanlar

| # | Cleared for Sale / Availability | Family Sharing önerisi | Vergi kategorisi | İnceleme ekran görüntüsü |
|---|---|---|---|---|
| 1–4 | Evet (satışa açık), hedef bölgeler: Türkiye + istediğiniz diğerleri | Uygulanamaz (consumable) | ASC'de seçin (varsayılan uygulama kategorisi) | Mağaza ekranı, ilgili paket kartı ve App Store fiyatı görünür (§5) |
| 5–7 | Evet | **Kapalı başlayın** (gerekçe §3) | aynı | Mağaza ekranı, ilgili kalıcı ürün kartı ve fiyatı görünür; mümkünse satın alım sonrası "Sahip" durumu ayrı görüntü |

"Cleared for Sale" deyimi güncel Apple yardım sayfalarında **geçmiyor**; güncel arayüzde "Availability" (bölge/ülke) ve fiyat programı var. **Doğrulanmadı:** ASC arayüzünde tam etiket. Kural: ürün Türkiye (ve seçtiğiniz bölgelerde) satışa açık, fiyatı ayarlı olmalı.

## 3. Family Sharing gerekçesi

- Resmî bilgi: yalnız non-consumable ve abonelik; ASC'de açıldıktan sonra kapatılamaz.
- Oyunun sunucusu yok; kalıcı avantaj cihazdaki kayıtta tutulur. Aile üyesinin paylaşılan ürünü geri yüklemesinin uygulamada nasıl işleneceği (expo-iap davranışı, `ownershipType`) bu çalışmada **doğrulanmadı**.
- Premium İmparatorluk'un tek seferlik 5.000.000 sanal TL'si aile üyesi başına yeniden verilebilir (bkz. §4).
- Öneri: v1'de üç ürün için de **kapalı**; kapalıyken sonradan açmak mümkündür (geri dönüşü olmayan yön "açmak"). Karar sizin: **Sizden onay gerekir.**

## 4. Premium İmparatorluk: 5.000.000 sanal TL bonusu

Koddaki davranış (`src/monetization/grant.ts`, `catalog.ts`, `tests/monetization.test.mjs`):

- Ürün üç hakkı verir: `production`, `luxury`, `empire`. Bonus (`EMPIRE_BONUS` = 5.000.000 TL) yalnız oyuncunun kaydında `empire` hakkı **henüz yokken** ve ilk işlemde eklenir.
- Aynı mağaza işlem kimliği ikinci kez ödül vermez (`reward_ledger`, işlem kimliği birincil anahtar). Aynı kayıtta aynı ürünün ikinci işlemi (örn. geri yükleme) bonusu tekrar vermez (test: `tx-e1` sonra `tx-e2`, toplam hâlâ `EMPIRE_BONUS`).
- "Yeni oyuna başla" kalıcı avantajları korur; bonus yeniden verilmez.
- Önceden Premium Üretim veya Lüks Fabrika alan oyuncu Premium İmparatorluk'u tam fiyattan alır (Apple'da yükseltme fiyatı kavramı bu ürünlerde yok); bonus yine verilir. Oyuncuya mağaza metninde açık söyleyin (**karar: Sizden onay gerekir**).

> **AÇIK RİSK (kod incelemesinden):** Bonus kontrolü yerel kayıttaki `owned` listesine ve yerel deftere bağlıdır; sunucu yoktur. **Uygulama silinip yeniden kurulduğunda veya yeni cihazda "Geri Yükle" çalıştırıldığında yerel kayıt/defter boştur; mevcut mantıkla ürün geri yüklenirken 5.000.000 sanal TL bonusu tekrar verilir.** "Geri yüklemede tekrarlanmaz" ifadesi bu nedenle **yalnız aynı kurulum/kayıt içinde** doğrudur. Çözüm seçenekleri (kod gerektirir, bu görevin dışında):
> 1. Geri yükleme yolunda ayrı hak kimliği kullan (ör. yalnız `entitlements`, bonus yok).
> 2. Mevcut davranışı bilinçli kabul et ("her yeni kayıt için bir kez") ve inceleme notunda/ürün metninde öyle yaz.
> Karar verilene kadar `APP_REVIEW_NOTES.md` ve ürün metinleri bonus için "satın alma sırasında tek seferlik" der, "geri yüklemede asla tekrarlanmaz" demez.

## 5. İnceleme ekran görüntüsü (hangi ekran, nasıl alınır)

**Hangi ekran:** Mağaza sekmesi (`testID: screen-store`; paket kartları için planlanan kimlikler `store-pack-cash_250k` … — **bu kimlikler okuduğum dallarda henüz yok**, mağaza ekranını başka bir ajan değiştiriyor → doğrulanmadı). Her ürün için kartın adı, açıklaması ve App Store fiyatı görünmelidir. Sadece "Yakında" vitrinini gösteren görüntü **kabul edilmez** (bugünkü `app/magaza.tsx` yalnız vitrin).

**Mevcut Maestro akışı ne yapıyor?** `scripts/ios-scene/fabrikam.yaml` sonlarında `tab-magaza` dokunuşu ve `takeScreenshot: magaza` var; `.github/workflows/ios-scene.yml` bunu `qa/ios-scene/` altında **`fabrikator-ios-scene`** artifact'ine yükler (görüntü adı `magaza.png`). Sınırlar:
1. Akış `screen-store` görünürlüğünü **beklemiyor/assert etmiyor**; görüntü sekmeye dokunduktan hemen sonra alınıyor.
2. `scripts/ios-scene/run.sh` OCR denetimi yalnız `fabrika-running`, `sanayi`, `borsa` için; `magaza` doğrulanmıyor.
3. Simülatör CI'ında StoreKit ürünleri/fiyatları yüklenmez (App Store'dan gelen fiyat olmadan ürün satılmıyor); görüntü fiyatsız/"kullanılamıyor" olur. **Bu nedenle mevcut artifact IAP incelemesi için kullanılamaz.**
4. `store-pack-*` kartlarını açıkça gezmiyor; satın alma kartlarını görüntülemiyor.

**Önerilen (yazılmadı) akış:** mağaza ekranı bitince `tab-magaza` → `extendedWaitUntil screen-store` → her paket için `scrollUntilVisible` (`store-pack-<id>`, `centerElement: true`) → `takeScreenshot: iap-<id>`; ayrıca `assertVisible` ile fiyat metni (`₺`) doğrulaması ve OCR listesine `magaza:Mağaza`. Fiyat için Xcode **StoreKit yapılandırma dosyası (.storekit)** simülatör çalıştırmasına bağlanmalı (bu CI'da kurulu değil; yeni iş).

**Gerçek görüntü nasıl alınır (sizden):**
1. TestFlight'a kurulu imzalı build'i gerçek iPhone'da açın (sandbox fiyatları görünür; TestFlight build'leri sandbox'ta çalışır, tester ücret ödemez: [Apple sandbox sayfası](https://developer.apple.com/documentation/storekit/testing-in-app-purchases-with-sandbox), [ASC yardım](https://developer.apple.com/help/app-store-connect/test-in-app-purchases/overview-of-testing-in-sandbox/)).
2. Mağaza sekmesinde her kartı ekrana ortalayın; yan tuş + ses artırma ile ekran görüntüsü alın.
3. Boyutu denetleyin: iPhone 6,9" sınıfı için 1290×2796, 1320×2868 veya 1260×2736 kabul ([özellikler](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications)); alfa kanalı olmamalı. AirDrop/Dosyalar ile Mac'e alın.
4. ASC → ürün → App Review Screenshot alanına yükleyin. 7 ürün için ayrı görüntü önerilir (aynı ekranı paylaşmak mümkün ama "ürünü açıkça gösteren" şartı için her kart görünür olmalı).
Sahte veya üretilmiş görüntü kullanmayın; bu çalışmada da oluşturulmadı.

## 6. App Store Connect'te oluşturma sırası

1. **Sözleşmeler:** Account Holder → Paid Apps Agreement imzala → banka ve vergi (ABD vergi formu zorunlu; hesap türüne göre W-8 vb. — [kaynak](https://developer.apple.com/help/app-store-connect/manage-tax-information/provide-tax-information/)). Sözleşme "Active" olmadan sandbox testi çalışmaz.
2. **Uygulama kaydı:** FABRİKATÖR, bundle `com.fabrikator.oyun`, Apple ID `6840945027` (`eas.json → submit.production.ios.ascAppId`).
3. **Apps → FABRİKATÖR → Monetization → In-App Purchases → +:** tür seç, Reference Name ve Product ID gir → Create. Önce 4 consumable, sonra 3 non-consumable (§2 tablosundan kopyala).
4. **Yerelleştirme:** Türkçe + İngilizce görünen ad/açıklama (§2).
5. **Fiyat:** Price Schedule → Add Pricing → taban ülke **Türkiye** → `targetTRY`'ye en yakın fiyat basamağını seç; diğer ülkeler otomatik eşitlenir. **Doğrulanmadı:** 49,99 / 99,99 / 149,99 / 199,99 / 249,99 / 499,99 / 599,99 TL'nin TRY fiyat basamağı olarak bulunduğu; Apple TRY basamak listesini herkese açık sayfada yayımlamıyor (ASC içinde "All Prices and Currencies"te görünür). Basamak yoksa en yakın alt/üst değeri seçin; `catalog.ts` fiyat tutmadığı için kod değişmez.
6. **Availability** (satışa açık bölgeler) ve **vergi kategorisi** ayarla.
7. **Family Sharing:** §3 kararına göre (öneri: kapalı).
8. **İnceleme ekran görüntüsü + inceleme notu** (§5; not: `APP_REVIEW_NOTES.md` içindeki ürün notu).
9. Durum "incelemeye gönderilebilir" olana kadar eksik alanları tamamla (durum adlarının tam metni **doğrulanmadı**).
10. **Yeni uygulama sürümü oluştur** (TestFlight'ta test edilmiş build'i seç), sürüm sayfasındaki In-App Purchases bölümüne 7 ürünü ekle: Ürün → **Add for Review** → aynı taslak gönderime sürümü ve ürünleri ekle. İlk consumable ve ilk non-consumable bu sürümle gönderilmek zorunda. Gönderim yalnız **sizin açık onayınızla** yapılır: **Sizden onay gerekir.**
11. Onay sonrası: sürüm yayımlanınca IAP'ler satışa çıkar; sandbox/TestFlight testleri `SANDBOX_TEST_PLAN.md` ile yapılır (üstveri değişikliği sandbox'ta 1 saat gecikebilir).

## 7. Android (Google Play) notu

Aynı 7 Product ID Play Console'da tek seferlik ürün olarak açılabilir. Play'in ürün adı/açıklama karakter sınırları ve ID biçimi kuralları bu çalışmada **doğrulanmadı** (resmî sayfaya ulaşılamadı). Consumable/non-consumable ayrımı Play'de uygulamanın tüketme/onaylama çağrısıyla yönetilir (doğrulanmadı). Android sürümü iOS onayından sonra ele alınır.

## 8. SİZDEN GEREKEN (bu belgeye ait)

- Paid Apps Agreement, banka, vergi (Account Holder).
- §4 bonus kararı (geri yüklemede bonus), §3 Family Sharing kararı, fiyat basamaklarının ASC'de seçimi.
- TestFlight'tan gerçek ekran görüntüleri (§5).
- İncelemeye gönderme: **Sizden onay gerekir.**

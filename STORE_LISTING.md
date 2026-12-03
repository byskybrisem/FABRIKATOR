# Mağaza metinleri — FABRİKATÖR

Tüm metinler taslaktır; gönderimden önce App Store Connect'te alan sınırlarına göre kontrol edilmelidir (sınırlar **doğrulanmalı**: alt başlık 30, tanıtım metni 170, açıklama 4000 karakter bilinen değerlerdir).

## Kısa açıklama

Alt başlık (≤ 30 karakter):

> Kurgusal mobilya atölyesi

Kısa açıklama / tanıtım metni (≤ 170 karakter):

> Kurgusal bir atölyeyi büyüt: üret, sat, çalışan al, oyun içi bankadan kurgusal kredi kullan. Oynaması ücretsiz; isteğe bağlı satın alma ve reklam.

## Uzun açıklama

FABRİKATÖR, küçük bir mobilya atölyesini yönettiğiniz kurgusal bir simülasyon oyunudur. Temel oyun çevrimdışı çalışır (mağaza ve reklam için bağlantı gerekir); hesap açmanız veya giriş yapmanız gerekmez.

Oyuna 150.000 TL'lik oyun parasıyla başlarsınız. Malzeme alın, çalışanları montaj hattına yerleştirin, sandalye, masa ve raf üretin, depoyu yönetin ve ürünlerinizi toptancıya ya da kurgusal müşterilerin siparişlerine satın. Makinenizi geliştirip atölyenizi büyütün.

Neler yapabilirsiniz:
• Malzeme alın ve depoyu yönetin
• Çalışan işe alın, hatta atayın, günlük maaşları karşılayın
• Üretimi başlatın; uygulama kapalıyken bile bitiş zamanı işlenir
• Kurgusal şirketlerden gelen siparişleri kabul edin, reddedin ya da karşı teklif verin
• Kâr ve zarar tablonuzu Finans ekranından izleyin
• Oyun içi bankada kasanızla hesabınız arasında para aktarın, kredi notunuzu takip edin ve oyun içi kredi kullanın

Önemli bilgi: FABRİKATÖR kurgusal bir oyundur. Oyundaki banka, kredi, faiz, kredi notu, TL tutarları ve şirketler tamamen kurgusaldır. Gerçek bir finansal hizmet sunulmaz, gerçek kredi verilmez ve oyun içi para gerçek paraya çevrilemez. Oyun ücretsiz oynanır; isteğe bağlı uygulama içi satın almalar (sanal para paketleri, Premium Üretim, Lüks Fabrika, Premium İmparatorluk) ve isteğe bağlı ödüllü reklamlar vardır. Hiçbiri oyunu tamamlamak için zorunlu değildir. Hesap yoktur.

Gizlilik: Oyun ilerlemesi yalnızca cihazınızda saklanır ve geliştiriciye gönderilmez. Reklamlar Google AdMob ile sunulur; Google reklam için cihaz kimliği ve benzeri verileri işleyebilir. iOS'ta izleme izni, Avrupa'da onay formu istenir; reddederseniz oyun aynı çalışır.

## Anahtar kelimeler (taslak, ≤ 100 karakter — doğrulanmalı)

`simülasyon,atölye,fabrika,mobilya,yönetim,üretim,strateji,çevrimdışı`

## İnceleme notu (App Review Notes)

Merhaba, FABRİKATÖR kurgusal bir atölye simülasyon oyunudur. Giriş veya hesap yoktur; bu yüzden demo hesabı verilmemiştir. İlerleme cihazdaki yerel SQLite veritabanında tutulur. Uygulama ağı yalnız App Store (isteğe bağlı satın alma) ve Google AdMob/UMP (isteğe bağlı ödüllü reklam ve onay) için kullanır. Uygulama içi satın alma ve reklamın nerede olduğu, geri yükleme ve ATT/UMP davranışı için docs/monetization/APP_REVIEW_NOTES.md içindeki güncel not kullanılmalıdır.

Test için: Depo → ham madde alın, Fabrikam → çalışanı hatta atayın, Üretim → üretimi başlatın (ilk çevrim 60 saniye), Piyasa → ürünü satın, Finans → kâr ve zararı görün.

Kredi ve faiz içeriği hakkında: Oyundaki Banka ekranı, kredi, faiz, taksit ve kredi notu yalnızca oyun içi mekaniklerdir. Tüm tutarlar oyun parasıdır; gerçek para, gerçek banka hesabı, gerçek kredi veya gerçek bir finansal kurum yoktur. Oyuncudan kişisel veya finansal bilgi istenmez, hiçbir gerçek ödeme alınmaz ya da yapılmaz ve oyunda elde edilen hiçbir değer gerçek paraya çevrilemez. Banka ekranının üstünde "Kurgusal oyun bankası; gerçek bankacılık hizmeti değildir." uyarısı yer alır. Kredi kullanımından önce gösterilen onay penceresi tutarı, faizi ve vadeyi (oyun günü cinsinden) gösterir.

Gizlilik politikası ve destek bağlantıları Finans ekranının altında bulunur.

## Mağaza gönderiminden önce yapılacaklar

- Destek sayfasındaki e-posta yer tutucusu (`web/destek.html`) doldurulmalı.
- Satın alma ve reklam artık vardır (`expo-iap`, `react-native-google-mobile-ads`); açıklama, tanıtım metni ve inceleme notu bunu belirtir. IAP ürün metinleri, fiyat, ekran görüntüsü ve inceleme notları için `docs/monetization/` altındaki belgelere bakın.
- Yaş derecelendirme anketinin cevapları STORE_CHECKLIST.md'ye göre verilmeli.

---

# English (en-US) — App Store listing

Subtitle (≤ 30):

> Fictional furniture workshop

Promotional text (≤ 170):

> Grow a fictional furniture workshop: produce, sell, hire workers, use in-game bank credit. Free to play; optional purchases and ads.

Keywords (≤ 100):

`simulation,workshop,factory,furniture,management,production,strategy,offline,tycoon,idle`

Description:

FABRİKATÖR is a fictional simulation game in which you run a small furniture workshop. Core play works offline (the store and ads need a connection); there is no account and no sign-in.

You start with 150,000 TL of in-game money. Buy materials, assign workers to the assembly line, produce chairs, tables and shelves, manage your warehouse, and sell to the wholesaler or to orders from fictional customers. Upgrade your machine and grow your workshop.

What you can do:
• Buy materials and manage your warehouse
• Hire workers, assign them to the line and cover daily wages
• Start production; finishing times are processed even while the app is closed
• Accept, decline or counter orders from fictional companies
• Follow your profit and loss on the Finance screen
• Move money between your cash and your in-game bank account, track your credit score and use in-game credit

Important: FABRİKATÖR is a fictional game. The bank, credit, interest, credit score, TL amounts and companies in the game are entirely fictional. It provides no real financial service, no real credit is offered and in-game currency cannot be converted to real money. The game is free to play; it offers optional in-app purchases (virtual money packs, Premium Production, Luxury Factory, Premium Empire) and optional rewarded ads, and none is required to complete the game. There are no accounts.

Privacy: Game progress is stored only on your device and is not sent to the developer. Ads are served by Google AdMob, which may process device identifiers and similar data for ads. iOS asks for tracking permission and Europe shows a consent form; the game works the same if you decline.

App Review notes (English):

Hello, FABRİKATÖR is a fictional workshop simulation game. There is no login or account, so no demo account is provided. Progress is kept in a local SQLite database. The app uses the network only for the App Store (optional purchases) and Google AdMob/UMP (optional rewarded ads and consent). For where purchases and ads are, Restore Purchases and ATT/UMP behaviour, use the current note in docs/monetization/APP_REVIEW_NOTES.md.

To test: Depo (Warehouse) → buy raw materials, Fabrikam → assign the worker to the line, Üretim (Production) → start production (first cycle takes 60 seconds), Piyasa (Market) → sell the product, Finans (Finance) → see profit and loss.

About credit and interest: the Banka (Bank) screen, loans, interest, installments and credit score are in-game mechanics only. All amounts are game money; there is no real money, real bank account, real loan or real financial institution. The user is never asked for personal or financial information, no real payment is taken or made, and nothing earned in the game can be converted to real money. The Bank screen shows the notice "Kurgusal oyun bankası; gerçek bankacılık hizmeti değildir." (Fictional game bank; not a real banking service), and a confirmation dialog shows the amount, interest and term (in game days) before any loan is taken.

Privacy policy and support links are at the bottom of the Finance screen.

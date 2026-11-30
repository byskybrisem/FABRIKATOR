# Mağaza metinleri — FABRİKATÖR

Tüm metinler taslaktır; gönderimden önce App Store Connect'te alan sınırlarına göre kontrol edilmelidir (sınırlar **doğrulanmalı**: alt başlık 30, tanıtım metni 170, açıklama 4000 karakter bilinen değerlerdir).

## Kısa açıklama

Alt başlık (≤ 30 karakter):

> Kurgusal mobilya atölyesi

Kısa açıklama / tanıtım metni (≤ 170 karakter):

> Kurgusal bir atölyeyi büyüt: üret, sat, çalışan al, oyun içi bankadan kurgusal kredi kullan. Çevrimdışı, giriş yok, gerçek para yok.

## Uzun açıklama

FABRİKATÖR, küçük bir mobilya atölyesini yönettiğiniz kurgusal bir simülasyon oyunudur. Oyun tamamen çevrimdışı çalışır; hesap açmanız veya giriş yapmanız gerekmez.

Oyuna 150.000 TL'lik oyun parasıyla başlarsınız. Malzeme alın, çalışanları montaj hattına yerleştirin, sandalye, masa ve raf üretin, depoyu yönetin ve ürünlerinizi toptancıya ya da kurgusal müşterilerin siparişlerine satın. Makinenizi geliştirip atölyenizi büyütün.

Neler yapabilirsiniz:
• Malzeme alın ve depoyu yönetin
• Çalışan işe alın, hatta atayın, günlük maaşları karşılayın
• Üretimi başlatın; uygulama kapalıyken bile bitiş zamanı işlenir
• Kurgusal şirketlerden gelen siparişleri kabul edin, reddedin ya da karşı teklif verin
• Kâr ve zarar tablonuzu Finans ekranından izleyin
• Oyun içi bankada kasanızla hesabınız arasında para aktarın, kredi notunuzu takip edin ve oyun içi kredi kullanın

Önemli bilgi: FABRİKATÖR kurgusal bir oyundur. Oyundaki banka, kredi, faiz, kredi notu, TL tutarları ve şirketler tamamen kurgusaldır. Gerçek bir finansal hizmet sunulmaz, gerçek para kazanılmaz veya harcanmaz, gerçek kredi verilmez. Oyunda satın alma, reklam ya da hesap yoktur.

Gizlilik: Oyun ilerlemesi yalnızca cihazınızda saklanır. Uygulama veri toplamaz ve dışarıya veri göndermez.

## Anahtar kelimeler (taslak, ≤ 100 karakter — doğrulanmalı)

`simülasyon,atölye,fabrika,mobilya,yönetim,üretim,strateji,çevrimdışı`

## İnceleme notu (App Review Notes)

Merhaba, FABRİKATÖR kurgusal, çevrimdışı bir atölye simülasyon oyunudur. Giriş veya hesap yoktur; bu yüzden demo hesabı verilmemiştir. Uygulama ağ çağrısı yapmaz; ilerleme cihazdaki yerel SQLite veritabanında tutulur. Satın alma, reklam ve izleme yoktur.

Test için: Depo → ham madde alın, Fabrikam → çalışanı hatta atayın, Üretim → üretimi başlatın (ilk çevrim 60 saniye), Piyasa → ürünü satın, Finans → kâr ve zararı görün.

Kredi ve faiz içeriği hakkında: Oyundaki Banka ekranı, kredi, faiz, taksit ve kredi notu yalnızca oyun içi mekaniklerdir. Tüm tutarlar oyun parasıdır; gerçek para, gerçek banka hesabı, gerçek kredi veya gerçek bir finansal kurum yoktur. Oyuncudan kişisel veya finansal bilgi istenmez, hiçbir gerçek ödeme alınmaz ya da yapılmaz ve oyunda elde edilen hiçbir değer gerçek paraya çevrilemez. Banka ekranının üstünde "Kurgusal oyun bankası; gerçek bankacılık hizmeti değildir." uyarısı yer alır. Kredi kullanımından önce gösterilen onay penceresi tutarı, faizi ve vadeyi (oyun günü cinsinden) gösterir.

Gizlilik politikası ve destek bağlantıları Finans ekranının altında bulunur.

## Mağaza gönderiminden önce yapılacaklar

- Destek sayfasındaki e-posta yer tutucusu (`web/destek.html`) doldurulmalı.
- Açıklamada geçen "oyun içi satın alma yoktur" ifadesi kodla doğrulandı (StoreKit/IAP bağımlılığı yok); bu durum değişirse güncellenmeli.
- Yaş derecelendirme anketinin cevapları STORE_CHECKLIST.md'ye göre verilmeli.

---

# English (en-US) — App Store listing

Subtitle (≤ 30):

> Fictional furniture workshop

Promotional text (≤ 170):

> Grow a fictional furniture workshop: produce, sell, hire workers and use in-game bank credit. Offline, no sign-in, no real money.

Keywords (≤ 100):

`simulation,workshop,factory,furniture,management,production,strategy,offline,tycoon,idle`

Description:

FABRİKATÖR is a fictional simulation game in which you run a small furniture workshop. It works fully offline; there is no account and no sign-in.

You start with 150,000 TL of in-game money. Buy materials, assign workers to the assembly line, produce chairs, tables and shelves, manage your warehouse, and sell to the wholesaler or to orders from fictional customers. Upgrade your machine and grow your workshop.

What you can do:
• Buy materials and manage your warehouse
• Hire workers, assign them to the line and cover daily wages
• Start production; finishing times are processed even while the app is closed
• Accept, decline or counter orders from fictional companies
• Follow your profit and loss on the Finance screen
• Move money between your cash and your in-game bank account, track your credit score and use in-game credit

Important: FABRİKATÖR is a fictional game. The bank, credit, interest, credit score, TL amounts and companies in the game are entirely fictional. It provides no real financial service; no real money is earned or spent and no real credit is offered. There are no purchases, ads or accounts in the game.

Privacy: Game progress is stored only on your device. The app collects no data and sends nothing out.

App Review notes (English):

Hello, FABRİKATÖR is a fictional, offline workshop simulation game. There is no login or account, so no demo account is provided. The app makes no network calls; progress is kept in a local SQLite database. There are no purchases, ads or tracking.

To test: Depo (Warehouse) → buy raw materials, Fabrikam → assign the worker to the line, Üretim (Production) → start production (first cycle takes 60 seconds), Piyasa (Market) → sell the product, Finans (Finance) → see profit and loss.

About credit and interest: the Banka (Bank) screen, loans, interest, installments and credit score are in-game mechanics only. All amounts are game money; there is no real money, real bank account, real loan or real financial institution. The user is never asked for personal or financial information, no real payment is taken or made, and nothing earned in the game can be converted to real money. The Bank screen shows the notice "Kurgusal oyun bankası; gerçek bankacılık hizmeti değildir." (Fictional game bank; not a real banking service), and a confirmation dialog shows the amount, interest and term (in game days) before any loan is taken.

Privacy policy and support links are at the bottom of the Finance screen.

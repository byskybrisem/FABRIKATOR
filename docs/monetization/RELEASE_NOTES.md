# Sürüm notları ve mağaza metni beyanları — FABRİKATÖR

**Durum: taslak / kaynaklar kısmen doğrulanmış.** Tarih: 3 Aralık 2026.

## 1. Apple alan sınırları (doğrulanmış)

[Apple platform sürüm bilgisi](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information): **What's New** 4000 karakter ve **ilk sürümden sonraki her sürümde zorunlu** (ilk sürümde gerekmez; `app.json` sürümü 1.1.0; mağazada 1.0 yayında olduğundan bu bir güncellemedir ve What's New **zorunludur**); **Promotional Text** 170; **Description** 4000, yalnız düz metin; **Keywords** 100 **bayt**; **Support URL** zorunlu ve gerçek iletişim bilgisine götürmeli; **Marketing URL** isteğe bağlı. Alt başlık (30) ve ad sınırı bu sayfada yok → önceki belgedeki 30 değeri **doğrulanmadı** olarak kalır.

## 2. Yenilikler (What's New) — Türkçe (823 karakter)

```
Yenilikler
• Sanayi bölgesi: yedi sektörde fabrika kur, vardiya, bakım ve teknoloji yönet; 3B fabrika sahnesi gün/gece ve hareketli kamyon, forklift ve çalışanlarla canlandı.
• Günlük giriş ödülü (7 günlük seri), günlük ücretsiz paket ve günlük görevler.
• İsteğe bağlı ödüllü reklamlar: izlemek isterseniz sanal para veya geçici üretim bonusu kazanırsınız. Zorunlu reklam yoktur.
• İsteğe bağlı uygulama içi satın almalar (Mağaza sekmesi): sanal para paketleri, Premium Üretim, Lüks Fabrika ve Premium İmparatorluk. Kalıcı ürünler "Satın Alımları Geri Yükle" ile geri getirilir. Oyun satın alma olmadan da tamamen oynanır.
• Gizlilik: Avrupa'da Google onay formu, iOS'ta izleme izni istemi ve uygulama içi gizlilik seçenekleri. Oyun verileriniz cihazınızda kalır.
• Çeşitli hata düzeltmeleri ve performans iyileştirmeleri.
```

## 3. What's New — English (808 characters)

```
What's New
• Industrial district: build plants in seven sectors and manage shifts, maintenance and technology; the 3D factory scene now has a day/night cycle and moving trucks, forklifts and workers.
• Daily login reward (7-day streak), a free daily pack and daily tasks.
• Optional rewarded ads: watch one if you like to earn virtual money or a temporary production boost. There are no forced ads.
• Optional in-app purchases (Store tab): virtual money packs, Premium Production, Luxury Factory and Premium Empire. Permanent items can be restored with "Restore Purchases". The game is fully playable without buying anything.
• Privacy: Google consent form in Europe, tracking permission prompt on iOS and in-app privacy options. Your game data stays on your device.
• Bug fixes and performance improvements.
```

Yayımdan önce her maddeyi **imzalı build'de** doğrulayın (özellikle 3B sahne ayrıntıları, "Gizlilik seçenekleri" konumu). Çalışmayan veya gönderilmeyen bir özellik notta yazılmamalı (Yön. 2.3.1(a): özellikler somut ve erişilebilir olmalı). İlk sürümse bu metin gerekmez; açıklama (`STORE_LISTING.md`) yeterlidir.

## 4. Mağaza metinlerindeki IAP/reklam beyanları

Apple'ın şartı: "uygulama içi satın alma varsa açıklama, ekran görüntüleri ve önizlemeler öne çıkan öğelerin ek satın alma gerektirip gerektirmediğini açıkça belirtmeli" (Yön. 2.3.2); yanıltıcı fiyat/hizmet vaadi yasak (2.3.1(a)) — [Review Guidelines](https://developer.apple.com/app-store/review/guidelines/). Apple ürün sayfasında "In-App Purchases" notunu sistem gösterir; reklam için ayrı bir "contains ads" etiketi **Apple'da yoktur** (Apple tarafında yalnız yaş anketindeki *Advertising* sorusu; bkz. `PRIVACY_AND_APP_PRIVACY.md` §6). Google Play'de "Contains ads" beyanı zorunludur ([Play yardım](https://support.google.com/googleplay/android-developer/answer/10787469)).

Bu nedenle `STORE_LISTING.md` ve `docs/store/listing.md` içindeki "satın alma, reklam ve hesap yoktur", "gerçek para yok" ve "veri toplamaz" ifadeleri **yanlış hâle geldi** ve güncellendi. Güncel metin:

| Alan | Türkçe | English |
|---|---|---|
| Tanıtım metni (≤170) | Kurgusal bir atölyeyi büyüt: üret, sat, çalışan al, oyun içi bankadan kurgusal kredi kullan. Oynaması ücretsiz; isteğe bağlı satın alma ve reklam. (146) | Grow a fictional furniture workshop: produce, sell, hire workers, use in-game bank credit. Free to play; optional purchases and ads. (132) |
| Açıklamada tek paragraf | Önemli bilgi: FABRİKATÖR kurgusal bir oyundur. Oyundaki banka, kredi, faiz, kredi notu, TL tutarları ve şirketler tamamen kurgusaldır; gerçek bir finansal hizmet sunulmaz. Oyun ücretsiz oynanır. İsteğe bağlı uygulama içi satın almalar (sanal para paketleri, Premium Üretim, Lüks Fabrika, Premium İmparatorluk) ve isteğe bağlı ödüllü reklamlar vardır; hiçbiri oyunu tamamlamak için zorunlu değildir. Oyun içi para birimi gerçek paraya çevrilemez. | Important: FABRİKATÖR is a fictional game. The bank, credit, interest, credit score, TL amounts and companies in the game are entirely fictional; no real financial service is provided. The game is free to play. It offers optional in-app purchases (virtual money packs, Premium Production, Luxury Factory, Premium Empire) and optional rewarded ads; none is required to complete the game. In-game currency cannot be converted to real money. |
| Gizlilik paragrafı | Gizlilik: Oyun ilerlemesi yalnızca cihazınızda saklanır; geliştiriciye gönderilmez. Reklamlar Google AdMob ile sunulur; reklam için Google cihaz kimliği ve benzeri verileri işleyebilir. iOS'ta izleme izni, Avrupa'da onay formu istenir; reddederseniz oyun aynı çalışır. | Privacy: Game progress is stored only on your device and is not sent to the developer. Ads are served by Google AdMob, which may process device identifiers and similar data for ads. iOS asks for tracking permission and Europe shows a consent form; the game works the same if you decline. |
| "Çevrimdışı" iddiası | "Temel oyun çevrimdışı çalışır" (mağaza ve reklam için bağlantı gerekir) | "Core play works offline" (store and ads need a connection) |

Fiyat vaadi yok: açıklamada TL fiyat yazmayın (fiyatlar bölgeye göre App Store'dan gelir).

Anahtar kelimeler (≤100 bayt) değişmez; "idle" gibi sapmalara dikkat edin, rakip veya şirket adı yok.

## 5. Yaş derecelendirme etkisi (özet)

Ayrıntı `PRIVACY_AND_APP_PRIVACY.md` §6: *Advertising* **Evet** (4+ kademesinde, derecelendirmeyi tek başına yükseltmez); *Loot Boxes* **Hayır**; *Gambling/Contests* **Hayır**; *Simulated Gambling* **Hayır** (tanım doğrulanmalı, Borsa kurgusal); *Unrestricted Web Access* **Hayır**. Beklenen sonuç 4+ (**tahmin**).

## 6. SİZDEN GEREKEN

- Özelliklerin imzalı build'de çalıştığını doğrulayıp metni onaylamak; ASC'ye yapıştırmak (**Sizden onay gerekir**).
- İlk sürümde What's New alanının istenip istenmediğini ASC'de görmek.

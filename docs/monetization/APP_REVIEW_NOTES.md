# Apple inceleme notları (App Review Notes) — FABRİKATÖR

**Durum: taslak / kaynaklar kısmen doğrulanmış.** Tarih: 3 Aralık 2026. Eski `STORE_LISTING.md` notu ("satın alma, reklam ve izleme yoktur") artık yanlıştır; bu belge onun yerine geçer.

Apple kuralları: inceleme notları sürüm/özellik değişikliklerini **somut** anlatmalı, genel ifade reddedilir (2.3.1(a)); IAP'ler incelemecinin görebileceği ve çalışır olmalı, bulunamayan ürün varsa notta nedeni açıklanmalı (2.1(b)); hesap yoksa demo hesap gerekmez (2.1(a) yalnız giriş varsa) — [Review Guidelines](https://developer.apple.com/app-store/review/guidelines/). Uygulama incelemesi notu sınırı **4000 bayt**, herhangi bir dilde yazılabilir ([platform sürüm bilgisi](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information)). Aşağıdaki iki blok bu sınırın altındadır (§4 sonundaki bayt denetimine bakın).

## 1. Göndermeden önce doldurulacak yer tutucular

Köşeli parantezli üç yer, mağaza ekranı ve ayarlar imzalı build'de bittiğinde **gerçek etiketlerle** değiştirilmeli (bu çalışmada arayüz koduna bakılamadı; başka ajan değiştiriyor → doğrulanmadı):

| Yer tutucu | Ne yazılacak |
|---|---|
| `[STORE_TAB]` | Mağaza sekmesinin alt çubuktaki adı (şu an "Mağaza", `tab-magaza`) |
| `[RESTORE_LABEL]` | "Satın Alımları Geri Yükle" düğmesinin tam etiketi ve yeri |
| `[REWARD_TAB]` | Günlük ödül / ödüllü reklam tekliflerinin yeri (muhtemelen Görevler sekmesi, `tab-gorevler`; doğrulanmadı) |
| `[PRIVACY_OPTIONS]` | AB/UMP "Gizlilik seçenekleri" girişinin yeri (yalnız gerekli bölgelerde görünür) |

## 2. App Store Connect → App Review Information → Notes (İngilizce, yapıştır)

```
FABRIKATOR is a single-player, offline-capable furniture/industry simulation. There is NO account, login or sign-in, so no demo account is needed. All money in the game (TL, bank, loans, interest, credit score, shares) is fictional game currency and cannot be withdrawn or converted into real money. Progress is stored only on the device (local SQLite).

HOW TO REACH THE NEW FEATURES (iPhone, no purchase required to review):
1) In-app purchases: open the [STORE_TAB] tab. 7 products are listed with prices loaded from the App Store:
 - Consumable (virtual cash, added to the cash register immediately): com.fabrikator.oyun.cash.250k, .cash.750k, .cash.2500k, .cash.10000k (250,000 / 750,000 / 2,500,000 / 10,000,000 virtual TL).
 - Non-consumable: com.fabrikator.oyun.premium.production (permanent +25% production speed), com.fabrikator.oyun.luxury.factory (cosmetic gold look, no gameplay effect), com.fabrikator.oyun.premium.empire (both of the above + one-time 5,000,000 virtual TL).
 Every purchase is optional; the whole game is playable for free. Virtual cash never expires. There are no random items/loot boxes: every pack has a fixed content.
2) Restore Purchases: [RESTORE_LABEL]. It restores the non-consumable items (production speed, luxury look, empire). Consumable cash packs are credited at purchase time and are not restorable by design. A transaction ID is recorded locally so the same transaction can never credit twice.
3) Rewarded ads (Google AdMob): [REWARD_TAB] offers optional rewarded videos (e.g. +3,000 virtual TL, 30-min production boost). They only start after the player taps the offer button; no forced, interstitial or banner ads. Daily limits apply (max 8 rewarded ads per local day, min 20 s apart). The reward is given only after the ad is completed.
4) Consent: on first launch the app may show Google's UMP consent form (EEA/UK/CH users only) and then Apple's App Tracking Transparency prompt. The game works identically if the player declines; declining ATT only means the advertising identifier is not shared. [PRIVACY_OPTIONS] reopens the consent form where required.
5) Free rewards (no ads): daily login reward (7-day cycle), a free daily pack and daily tasks. They are earned in-game only.

TESTING QUICK PATH: tab Sirket > Depo: buy raw materials; Sirket > Fabrikam: assign a worker; Uretim: start production (first run 60 s); Piyasa: sell. Then open [STORE_TAB].

The app makes network calls only for the App Store (purchases) and Google AdMob/UMP (ads, consent). Game data is never sent to the developer. Privacy policy: https://byskybrisem.github.io/FABRIKATOR/gizlilik.html (also linked in the app). Support: https://byskybrisem.github.io/FABRIKATOR/destek.html
```

## 3. Aynı not, Türkçe (isteğe bağlı: aynı alana İngilizce yerine ya da ek olarak)

```
FABRİKATÖR, tek oyunculu ve çevrimdışı oynanabilen kurgusal bir mobilya/sanayi simülasyonudur. Hesap, giriş veya oturum açma YOKTUR; demo hesap gerekmez. Oyundaki tüm para (TL, banka, kredi, faiz, kredi notu, paylar) kurgusal oyun parasıdır; gerçek paraya çevrilemez veya çekilemez. İlerleme yalnız cihazda (yerel SQLite) tutulur.

YENİ ÖZELLİKLERE ULAŞIM (iPhone; incelemek için satın alma gerekmez):
1) Uygulama içi satın almalar: [STORE_TAB] sekmesi. 7 ürün App Store'dan gelen fiyatla listelenir:
 - Tüketilebilir (sanal para, kasaya anında eklenir): com.fabrikator.oyun.cash.250k, .cash.750k, .cash.2500k, .cash.10000k (250.000 / 750.000 / 2.500.000 / 10.000.000 sanal TL).
 - Tüketilmeyen: com.fabrikator.oyun.premium.production (kalıcı %25 üretim hızı), com.fabrikator.oyun.luxury.factory (yalnız görünüm, oynanışı değiştirmez), com.fabrikator.oyun.premium.empire (ikisi + tek seferlik 5.000.000 sanal TL).
 Hepsi isteğe bağlıdır; oyun tamamen ücretsiz oynanır. Sanal para süresiz geçerlidir. Rastgele öğe/loot box yoktur; her paketin içeriği sabittir.
2) Satın Alımları Geri Yükle: [RESTORE_LABEL]. Tüketilmeyen ürünleri geri getirir. Sanal para paketleri satın alma anında yerel kayda yazılır ve tasarım gereği geri yüklenmez. İşlem kimliği cihazda kaydedilir; aynı işlem ikinci kez ödül vermez.
3) Ödüllü reklam (Google AdMob): [REWARD_TAB] içinde isteğe bağlı ödüllü videolar (ör. +3.000 sanal TL, 30 dk üretim bonusu). Reklam yalnız oyuncu düğmeye dokununca başlar; zorunlu, geçiş (interstitial) veya afiş reklam yoktur. Günlük sınır: yerel günde en çok 8 reklam, aralarında en az 20 sn. Ödül reklam tamamlanınca verilir.
4) Onay: ilk açılışta (yalnız AB/BK/İsviçre kullanıcılarında) Google UMP onay formu, ardından Apple Uygulama İzleme Şeffaflığı (ATT) istemi görünebilir. Oyuncu reddederse oyun aynı çalışır; ATT reddi yalnız reklam tanımlayıcısının paylaşılmaması demektir. [PRIVACY_OPTIONS] gerekli bölgelerde onay formunu yeniden açar.
5) Ücretsiz ödüller (reklamsız): günlük giriş ödülü (7 günlük döngü), günlük ücretsiz paket, günlük görevler.

HIZLI TEST: Şirket > Depo: ham madde al; Şirket > Fabrikam: çalışanı ata; Üretim: başlat (ilk tur 60 sn); Piyasa: sat. Sonra [STORE_TAB].

Uygulama ağı yalnız App Store (satın alma) ve Google AdMob/UMP (reklam, onay) için kullanır. Oyun verisi geliştiriciye gönderilmez. Gizlilik politikası: https://byskybrisem.github.io/FABRIKATOR/gizlilik.html (uygulamada da bağlantılı). Destek: https://byskybrisem.github.io/FABRIKATOR/destek.html
```

## 4. Ürün başına inceleme notu (ASC → her IAP → Review Notes, ≤4000 karakter)

Her ürün için kısa, aynı kalıpta:

- **Consumable (1–4):** "Virtual cash pack for the fictional TL in the single-player game. Open [STORE_TAB] tab, the card named '<TR ad> / <EN ad>' shows the item and price. Purchase credits <miktar> virtual TL to the in-game cash register immediately; virtual cash does not expire and cannot be converted to real money. No account needed."
- **Premium Üretim (5):** "Permanent +25% production speed on all lines. Open [STORE_TAB], card 'Premium Üretim'. Visible effect: production timers on the Üretim screen shorten. Restorable via [RESTORE_LABEL]."
- **Lüks Fabrika (6):** "Cosmetic gold look for the factory; no gameplay effect. Open [STORE_TAB], card 'Lüks Fabrika'; after purchase the factory view uses the gold detail (verify in signed build). Restorable via [RESTORE_LABEL]."
- **Premium İmparatorluk (7):** "Bundle: Premium Üretim + Lüks Fabrika + one-time 5,000,000 virtual TL granted at purchase. Restorable via [RESTORE_LABEL] (restores the permanent items; see IAP_PRODUCTS.md §4 for the bonus decision). Open [STORE_TAB], card 'Premium İmparatorluk'."

> Premium İmparatorluk bonusu için son cümleyi, `IAP_PRODUCTS.md` §4'teki karar verildikten sonra netleştirin; "geri yüklemede asla tekrarlanmaz" yazmayın (yeni cihazda tekrar verilebilir riski doğrulanmadı/açık).

## 5. Neden bu içerik? (Apple kural eşlemesi)

| Konu | Kural | Notlarda nasıl karşılandı |
|---|---|---|
| Sanal para/kalıcı avantaj IAP ile | 3.1.1 | Tüm satışlar StoreKit; harici ödeme yok |
| Para süresiz, restore var | 3.1.1 | "never expires"; Geri Yükle düğmesi |
| Rastgele öğe yok | 3.1.1 (loot box) | "no random items" |
| IAP görünür/işleyen | 2.1(b) | Mağaza sekmesi yolu + ekran görüntüleri |
| Metadata'da ek satın alma belirtilmesi | 2.3.2 | `STORE_LISTING.md` güncellendi |
| Veri/izin/izleme | 5.1.1(ii), 5.1.2(i) | ATT/UMP açıklandı; ATT reddi oyunu kısıtlamaz |
| ATT'ye bağlı ödeme/işlev olmamalı | 5.1.2(i) | "works identically if declined" |
| Gizlilik politikası bağlantısı | 5.1.1(i) | URL + uygulama içi bağlantı |
| Çocuk kategorisi değil | 1.3 | Kids Category seçilmedi (bkz. `PRIVACY_AND_APP_PRIVACY.md`) |

Kaynak: [App Store Review Guidelines](https://developer.apple.com/app-store/review/guidelines/), [Kullanıcı gizliliği ve veri kullanımı](https://developer.apple.com/app-store/user-privacy-and-data-use/).

## 6. Göndermeden önce son kontrol (SİZDEN GEREKEN)

- [ ] Yer tutucuları (§1) imzalı build'e göre doldur, notu ASC'ye yapıştır; bayt sınırını kontrol et (aşağıdaki not).
- [ ] 7 ürün için TestFlight'tan gerçek ekran görüntüsü (`IAP_PRODUCTS.md` §5).
- [ ] İnceleme iletişim bilgisi (ad, telefon uluslararası biçim `+90…`, e-posta) — gerçek kimlik bu repoya yazılmaz.
- [ ] **İncelemeye gönderme yalnız sizin açık onayınızla: Sizden onay gerekir.**

Bayt denetimi: §2 ve §3 blokları ayrı ayrı `wc -c` ile 4000 bayt altında doğrulandı (yer tutucular doldurulunca yeniden sayın).

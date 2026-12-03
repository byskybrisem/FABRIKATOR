# Sanal para paketleri: ekonomi dengesi değerlendirmesi

Kapsam: `src/monetization/catalog.ts` içindeki 5 sanal para paketinin (250 bin / 750 bin / 2,5 milyon / 5 milyon / 10 milyon TL)
oyunun gerçek harcama kalemlerine göre değerlendirmesi. **Tutarlar değiştirilmedi**; bu belge öneridir.
Sayılar `src/industry.ts`, `src/exchange.ts` ve `src/workshop.ts` verisinden hesaplandı
(`src/monetization/iap/economy.ts` aynı hesabı çalışma anında yapar; `tests/iap.test.mjs` değerleri doğrular).

## 1. Paranın harcanabileceği yerler (sinks)

| Kalem | Kuralın kaynağı | Toplam |
|---|---|---|
| 7 sektör fabrikası | `sectors[*].purchase` | **820.000 TL** |
| Teknoloji araştırması (her fabrikada seviye 1 → 3) | `researchCost` = alış bedeli × teknoloji / 4 | **615.000 TL** |
| Borsa pay kapasitesi (3 ihraççı × 1.000 pay, başlangıç fiyatıyla) | `issuers`, `floatShares` | **1.270.000 TL** (fiyat tepesinde ≈ 1.550.000 TL) |
| **Toplam kalıcı yatırım kalemi** | | **2.705.000 TL** |
| Vardiya işletme sermayesi (7 fabrika, 3 parti; üretimle geri döner) | `shiftCost × 3` | ≈ 247.000 TL (devridaim) |

Başlangıç sermayesi 150.000 TL'dir (`CAPITAL`).

Harcama olmayan veya para ile atlanamayan kalemler:

- **Satış kapıları** (`unlockSales`: 10, 50, 75, 110, 150, 200, 260 ürün satışı): fabrikayı açan şey para değil
  satış sayısıdır. Hiç para yetmese de en pahalı fabrika (otomotiv) ancak 260 ürün satıldıktan sonra alınabilir.
- **Atölye geliştirme** (`upgradePrice`, 3.000 / 6.000 TL): kasa **ve** `workshopUpgradeFunds` (birikmiş kâr) ister;
  satın alınan para kâr sayılmadığı için bu kapıyı atlatmaz.
- **Kredi limiti** `CAPITAL + profit` üzerinden hesaplanır; `grants` limite girmez. Paket parası ile kaldıraç kurulamaz.
- **Banka mevduatı** faizi `min(bank, CAPITAL)` ile sınırlıdır (günlük %0,20); fazla para faiz getirmez.
- **Temettü** payların başlangıç fiyatının haftalık %0,2'sidir (kapasite dolu iken yaklaşık 2.540 TL/hafta): ihmal edilebilir getiri.

## 2. Paketlerin karşılığı

| Paket | Tutar | Yatırım toplamına oranı | Hedef fiyatla 100 bin sanal TL başına maliyet (TL) |
|---|---|---|---|
| Atölye Sermayesi | 250.000 | %9 | 20,00 |
| Sanayi Sermayesi | 750.000 | %28 | 13,33 |
| Holding Sermayesi | 2.500.000 | %92 | 10,00 |
| Büyük Holding Sermayesi | 5.000.000 | %185 (1,85 katı) | 8,00 |
| İmparatorluk Sermayesi | 10.000.000 | **%370 (3,7 katı)** | 6,00 |

Premium İmparatorluk (299,99 TL) para vermez; yalnız kalıcı avantajdır, bu tabloya girmez.

Doğal ilerleme için referans: `npm run test:balance` (yalnız sandalye hattı, fabrika yatırımı yapmayan 4 strateji)
100 saatlik simüle oyunda ortalama özkaynağı ≈ 315.000 TL'ye (başlangıç 150.000 TL) taşıyor. Yani 250 bin TL'lik
paket, tek hatla yaklaşık 100 saatlik kârdan büyüktür; ancak fabrikalı oyuncu daha hızlı kazanır, bu sayı alt sınırdır.

## 3. 10 milyon TL paketin kullanım alanı

- 2,5 milyon TL (%92) zaten bütün fabrikaları, bütün araştırmaları ve neredeyse bütün borsa kapasitesini karşılar.
  İşletme sermayesi (≈ 0,25 milyon TL) eklense bile tüm sinkler ≈ 2,95 milyon TL'dir.
- 10 milyon TL paketinin yaklaşık **7 milyon TL'si harcanabilecek hiçbir yere sahip değil**: sinkler bittikten sonra
  para kasada boşta durur (mevduat faizi sınırlı, temettü ihmal edilebilir, kredi limitini artırmaz).
- Ek 7,3 milyon TL için oyuncu gerçek para öder ve oyunda karşılığı yoktur. Bu hem oyuncu memnuniyeti (şikâyet, iade
  talebi) hem de mağaza denetimi açısından risktir ("değer sunmayan sanal para" iadeleri).
- Birim fiyat en düşük pakette en ucuzdur (100 bin için 6,00 vs 20,00): dürüst ekranda "3,7 katı" yazsa da fiyat
  yapısı oyuncuyu ihtiyacından büyük pakete iter.
- 5 milyon TL paketi (%185) tüm sinkleri, işletme sermayesini ve güvenlik payını zaten karşılar; 10 milyon TL paketi
  bunun iki katıdır ve fazlası kullanılamaz.

## 4. Öneriler

**Karar verildi:** 10 milyon TL paketi korunuyor (ASC'de oluşturuldu); aşağıdaki seçenekler bilgi amaçlıdır, kod değiştirilmedi.

1. **Mağaza ekranı bugünkü hâliyle dürüst:** her kartta "oyun içi karşılığı" yazar (%9 / %28 / %92 / "yaklaşık 3,7 katı;
   fazlası kasada kalır") ve "satış ve seviye kapılarını açmaz" notu vardır. Bu, kararınız ne olursa olsun korunmalı.
2. **Seçenek A (önerilen): 10 milyon TL paketini listeden çıkarın** (5 milyon TL paketi artık ayrı ürün olarak var ve
   ihtiyacı karşılıyor). Ürün App Store Connect'e eklenmeden çıkarmak bedavadır; eklendikten sonra yalnız "satışa kapalı"
   yapılabilir. Kimlik değişmez.
3. **Seçenek B: tutarı koruyun, yeni sinkler ekleyin.** 10 milyonun anlam kazanması için ≈ 7 milyon TL'lik yeni kalıcı
   harcama gerekir (ör. yeni sektörler, ikinci fabrika hattı, ek borsa ihraççıları, itibar/prestij yatırımları).
   Bu bir oyun tasarımı işidir; ekonomi testleri (`npm test`, `npm run test:balance`) yeniden doğrulanmalıdır.
4. **Seçenek C: pakete para dışı değer ekleyin** (ör. kalıcı kozmetik). Para fazlasının boşluğu kapanmaz ama fiyat
   yalnız para karşılığı olmaktan çıkar.
5. **Koruma (her seçenekle uyumlu):** mağazada "kalan yatırım ihtiyacın" hesabı gösterin: kalan fabrika + araştırma +
   pay kapasitesi, kasadan fazla paket seçilirse onay penceresinde "Bu paket ihtiyacının üstünde" uyarısı verin.
   Bu, şikâyet/iade riskini düşürür ve dürüstlük ilkesiyle uyumludur. (`economy.ts` bu hesabın temelini içerir.)
6. **Fiyat ladder:** 250 bin → 750 bin → 2,5 milyon arası birim fiyat düşüşü (%33, %25) makul; son basamaktaki %40'lık düşüş
   (10,00 → 8,00 → 6,00) 5 milyon basamağı ile yumuşadı; seçenek A ile tamamen kalkar.

## 5. Sınırlar

- Başlangıç fiyat hedefleri (`targetTRY`) yalnız App Store Connect girişi içindir; kullanıcıya gösterilen fiyat
  her zaman mağazadan gelir.
- Borsa kapasitesi başlangıç fiyatıyla hesaplandı; fiyat dalgalanmasıyla ≈ %22 yukarı çıkabilir.
- `test:balance` fabrika yatırımı yapan oyuncuyu simüle etmez; gerçek oyuncu gelir hızı bu tabloda alt sınırdır.

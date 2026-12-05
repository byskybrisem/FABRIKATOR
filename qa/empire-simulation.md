# Kurumsal katman ekonomi simülasyonu

Koşu: **180** (18 / strateji), ufuklar (gün): 14, 60, 180, 365; süre: 160.4 sn (4 işçi); açık araması: 3.6 sn.
Para birimi tabloda **mn TL** (özkaynak, değer, kasa); ayrıntı `qa/empire-simulation.json`. Değişmez ihlali: **0**; kayıt gidiş-dönüş: 180/180.

## Kademe ulaşma (koşu sayısı)

| ufuk | K2 | K3 | K4 | K5 | K6 | K7 |
|---|---|---|---|---|---|---|
| 14 g | 10/100 | 0/100 | 0/100 | 0/100 | 0/100 | 0/100 |
| 60 g | 50/50 | 5/50 | 5/50 | 0/50 | 0/50 | 0/50 |
| 180 g | 20/20 | 20/20 | 16/20 | 0/20 | 0/20 | 0/20 |
| 365 g | 10/10 | 10/10 | 8/10 | 0/10 | 0/10 | 0/10 |

## Ufuk 14 gün

| strateji | koşu | özkaynak med (min–maks) | değer med | kademe med | kasa med | atıl % | yatırım med | pay yat/op/str/pre % | geri dönüş (basit) | pazar payı med (bps) | rakip | bağlı | mega aşama | darboğaz % |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| ucretsiz | 10 | 2.85 (2.78–3.11) | 2.85 | 1 | 0.83 | 0 | 0 | 0/0/0/0 | - | 0 | 16 | 0 | 0 | 0 |
| duzenli | 10 | 8.7 (8.39–8.92) | 8.7 | 1 | 6.4 | 100 | 0 | 0/0/0/0 | - | 0 | 16 | 0 | 0 | 0 |
| tek-sektor | 10 | 2.78 (2.69–2.83) | 2.78 | 1 | 0.78 | 0 | 0 | 0/0/0/0 | - | 0 | 16 | 0 | 0 | 0 |
| cok-sektor | 10 | 8.61 (8.29–8.89) | 8.61 | 1 | 6.36 | 100 | 0 | 0/0/0/0 | - | 0 | 16 | 0 | 0 | 0 |
| lojistik | 10 | 2.77 (2.47–2.88) | 2.77 | 1 | 0.76 | 0 | 0 | 0/0/0/0 | - | 0 | 16 | 0 | 0 | 0 |
| enerji | 10 | 8.58 (8.32–8.97) | 8.58 | 1 | 6.33 | 100 | 0 | 0/0/0/0 | - | 0 | 16 | 0 | 0 | 0 |
| borclu | 10 | 2.81 (2.67–2.85) | 2.81 | 1 | 0.8 | 0 | 0 | 0/0/0/0 | - | 0 | 16 | 0 | 0 | 0 |
| satin-alan | 10 | 8.7 (8.37–9.11) | 8.7 | 1 | 6.4 | 100 | 0 | 0/0/0/0 | - | 0 | 16 | 0 | 0 | 0 |
| holding | 10 | 2.72 (2.6–2.86) | 2.72 | 1 | 0.71 | 0 | 0 | 0/0/0/0 | - | 0 | 16 | 0 | 0 | 0 |
| yuksek-sermaye | 10 | 183.46 (168.91–203.67) | 255.24 | 2 | 59.56 | 0 | 135 | 75/9/0/15 | 135 | 802 | 16 | 0 | 0 | 0 |

Kademe ulaşma günleri (medyan; ulaşan/koşu):

| strateji | K2 | K3 | K4 | K5 | K6 | K7 |
|---|---|---|---|---|---|---|
| ucretsiz | - | - | - | - | - | - |
| duzenli | - | - | - | - | - | - |
| tek-sektor | - | - | - | - | - | - |
| cok-sektor | - | - | - | - | - | - |
| lojistik | - | - | - | - | - | - |
| enerji | - | - | - | - | - | - |
| borclu | - | - | - | - | - | - |
| satin-alan | - | - | - | - | - | - |
| holding | - | - | - | - | - | - |
| yuksek-sermaye | 11 (10/10) | - | - | - | - | - |

## Ufuk 60 gün

| strateji | koşu | özkaynak med (min–maks) | değer med | kademe med | kasa med | atıl % | yatırım med | pay yat/op/str/pre % | geri dönüş (basit) | pazar payı med (bps) | rakip | bağlı | mega aşama | darboğaz % |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| ucretsiz | 5 | 32.82 (31.95–37.15) | 34.75 | 2 | 12.33 | 35 | 9.8 | 51/49/0/0 | 346.8 | 589 | 16 | 0 | 0 | 0 |
| duzenli | 5 | 162.42 (145.63–200.23) | 193.37 | 2 | 42.97 | 26 | 127.47 | 88/12/0/0 | 301.23 | 2703 | 16 | 0 | 0 | 0 |
| tek-sektor | 5 | 29.96 (28.09–31.71) | 29.96 | 2 | 12.34 | 43 | 5 | 0/100/0/0 | - | 0 | 16 | 0 | 0 | 0 |
| cok-sektor | 5 | 178.59 (174.63–187.28) | 231.55 | 2 | 51.14 | 27 | 136.99 | 90/10/0/0 | 189.94 | 2169 | 16 | 0 | 0 | 0 |
| lojistik | 5 | 33.41 (28.74–38.32) | 36.03 | 2 | 9.25 | 28 | 12.8 | 60/40/0/0 | 398 | 707 | 16 | 0 | 0 | 0 |
| enerji | 5 | 145.47 (135.38–158.03) | 180.17 | 2 | 39.05 | 27 | 122.9 | 88/12/0/0 | 292.57 | 2540 | 16 | 0 | 0 | 0 |
| borclu | 5 | 32.33 (29.89–38.06) | 34.9 | 2 | 8.68 | 26 | 12.8 | 58/42/0/0 | 354.02 | 631 | 16 | 0 | 0 | 0 |
| satin-alan | 5 | 153.12 (146.71–183.06) | 183.49 | 2 | 40.43 | 26 | 122.9 | 89/11/0/0 | 307.02 | 2545 | 16 | 0 | 0 | 0 |
| holding | 5 | 33.49 (27.04–36.45) | 36.78 | 2 | 10.68 | 30 | 12.8 | 56/44/0/0 | 307 | 644 | 16 | 0 | 0 | 0 |
| yuksek-sermaye | 5 | 6.9k (6.5k–7.1k) | 8.1k | 4 | 311.99 | 4 | 8.2k | 55/12/22/11 | 485.78 | 9978 | 14 | 2 | 2 | 0 |

Kademe ulaşma günleri (medyan; ulaşan/koşu):

| strateji | K2 | K3 | K4 | K5 | K6 | K7 |
|---|---|---|---|---|---|---|
| ucretsiz | 53 (5/5) | - | - | - | - | - |
| duzenli | 32 (5/5) | - | - | - | - | - |
| tek-sektor | 54 (5/5) | - | - | - | - | - |
| cok-sektor | 32 (5/5) | - | - | - | - | - |
| lojistik | 54 (5/5) | - | - | - | - | - |
| enerji | 32 (5/5) | - | - | - | - | - |
| borclu | 54 (5/5) | - | - | - | - | - |
| satin-alan | 32 (5/5) | - | - | - | - | - |
| holding | 54 (5/5) | - | - | - | - | - |
| yuksek-sermaye | 11 (5/5) | 18 (5/5) | 41 (5/5) | - | - | - |

## Ufuk 180 gün

| strateji | koşu | özkaynak med (min–maks) | değer med | kademe med | kasa med | atıl % | yatırım med | pay yat/op/str/pre % | geri dönüş (basit) | pazar payı med (bps) | rakip | bağlı | mega aşama | darboğaz % |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| ucretsiz | 2 | 16.9k (15.2k–18.6k) | 18.8k | 4 | 11.8k | 100 | 7.4k | 65/26/9/0 | 286 | 6028 | 16 | 0 | 0 | 0 |
| duzenli | 2 | 29.3k (29k–29.5k) | 30.8k | 3 | 21.5k | 100 | 7.7k | 90/9/0/1 | 358 | 9844 | 16 | 0 | 0 | 0 |
| tek-sektor | 2 | 14.6k (14.6k–14.7k) | 15.7k | 4 | 11.7k | 100 | 5.2k | 53/34/13/0 | 349 | 3048 | 16 | 0 | 0 | 0 |
| cok-sektor | 2 | 34.9k (34.1k–35.6k) | 36.7k | 4 | 30.2k | 100 | 9.2k | 49/44/7/0 | 365 | 5144 | 16 | 0 | 0 | 0 |
| lojistik | 2 | 17.5k (17.2k–17.7k) | 19.5k | 4 | 10.6k | 100 | 9k | 73/20/7/0 | 343 | 6745 | 16 | 0 | 0 | 0 |
| enerji | 2 | 32.2k (32.1k–32.2k) | 34.5k | 4 | 24k | 100 | 16k | 49/47/4/0 | 502 | 6858 | 16 | 0 | 0 | 0 |
| borclu | 2 | 805.97 (596.59–1k) | 869.07 | 3 | 371.94 | 0 | 522.24 | 80/20/0/0 | 835 | 3632 | 16 | 0 | 0 | 0 |
| satin-alan | 2 | 39.2k (37.5k–40.9k) | 41.3k | 4 | 30.9k | 100 | 12.6k | 59/31/10/0 | 422 | 9985 | 14 | 2 | 0 | 0 |
| holding | 2 | 18.9k (18.4k–19.5k) | 20.8k | 4 | 1.5k | 0 | 19.8k | 26/10/60/4 | 734 | 9980 | 14 | 2 | 11 | 0 |
| yuksek-sermaye | 2 | 68.3k (68.1k–68.5k) | 71.1k | 4 | 40.2k | 100 | 43.8k | 26/36/36/2 | 1.2k | 9981 | 14 | 2 | 15 | 0 |

Kademe ulaşma günleri (medyan; ulaşan/koşu):

| strateji | K2 | K3 | K4 | K5 | K6 | K7 |
|---|---|---|---|---|---|---|
| ucretsiz | 54 (2/2) | 105 (2/2) | 133 (2/2) | - | - | - |
| duzenli | 33 (2/2) | 69 (2/2) | - | - | - | - |
| tek-sektor | 55 (2/2) | 94 (2/2) | 120 (2/2) | - | - | - |
| cok-sektor | 32 (2/2) | 68 (2/2) | 91 (2/2) | - | - | - |
| lojistik | 54 (2/2) | 100 (2/2) | 129 (2/2) | - | - | - |
| enerji | 33 (2/2) | 72 (2/2) | 98 (2/2) | - | - | - |
| borclu | 51 (2/2) | 117 (2/2) | - | - | - | - |
| satin-alan | 32 (2/2) | 67 (2/2) | 90 (2/2) | - | - | - |
| holding | 54 (2/2) | 103 (2/2) | 129 (2/2) | - | - | - |
| yuksek-sermaye | 12 (2/2) | 17 (2/2) | 39 (2/2) | - | - | - |

## Ufuk 365 gün

| strateji | koşu | özkaynak med (min–maks) | değer med | kademe med | kasa med | atıl % | yatırım med | pay yat/op/str/pre % | geri dönüş (basit) | pazar payı med (bps) | rakip | bağlı | mega aşama | darboğaz % |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| ucretsiz | 1 | 119.7k (119.7k–119.7k) | 122.2k | 4 | 110.8k | 93 | 20k | 41/56/3/0 | 576.1 | 6966 | 16 | 0 | 0 | 0 |
| duzenli | 1 | 99.8k (99.8k–99.8k) | 101.3k | 3 | 90.8k | 91 | 9k | 90/9/0/1 | 420.3 | 9518 | 16 | 0 | 0 | 0 |
| tek-sektor | 1 | 101.7k (101.7k–101.7k) | 103.6k | 4 | 96k | 94 | 13.8k | 39/56/5/0 | 531.86 | 4136 | 16 | 0 | 0 | 0 |
| cok-sektor | 1 | 134.5k (134.5k–134.5k) | 136.8k | 4 | 127.3k | 95 | 18.3k | 37/59/4/0 | 578.47 | 4590 | 16 | 0 | 0 | 0 |
| lojistik | 1 | 126k (126k–126k) | 128.8k | 4 | 114.9k | 91 | 22.2k | 47/50/3/0 | 620.83 | 4739 | 16 | 0 | 0 | 0 |
| enerji | 1 | 133.6k (133.6k–133.6k) | 136k | 4 | 123.5k | 92 | 32.9k | 28/70/2/0 | 988.72 | 6519 | 16 | 0 | 0 | 0 |
| borclu | 1 | 3.7k (3.7k–3.7k) | 3.8k | 3 | 2.8k | 78 | 1.6k | 74/26/0/0 | 1.3k | 8297 | 16 | 0 | 0 | 1 |
| satin-alan | 1 | 141.8k (141.8k–141.8k) | 144.2k | 4 | 132.3k | 93 | 17.6k | 46/45/9/0 | 556.35 | 9992 | 14 | 2 | 0 | 0 |
| holding | 1 | 118k (118k–118k) | 120.6k | 4 | 92.3k | 78 | 39.4k | 21/34/43/2 | 1.1k | 9992 | 14 | 2 | 15 | 0 |
| yuksek-sermaye | 1 | 179.1k (179.1k–179.1k) | 182.1k | 4 | 150.7k | 84 | 58.1k | 20/51/28/2 | 1.5k | 6438 | 14 | 2 | 15 | 0 |

Kademe ulaşma günleri (medyan; ulaşan/koşu):

| strateji | K2 | K3 | K4 | K5 | K6 | K7 |
|---|---|---|---|---|---|---|
| ucretsiz | 53 (1/1) | 103 (1/1) | 129 (1/1) | - | - | - |
| duzenli | 32 (1/1) | 69 (1/1) | - | - | - | - |
| tek-sektor | 55 (1/1) | 95 (1/1) | 120 (1/1) | - | - | - |
| cok-sektor | 32 (1/1) | 70 (1/1) | 93 (1/1) | - | - | - |
| lojistik | 54 (1/1) | 101 (1/1) | 130 (1/1) | - | - | - |
| enerji | 32 (1/1) | 70 (1/1) | 95 (1/1) | - | - | - |
| borclu | 53 (1/1) | 125 (1/1) | - | - | - | - |
| satin-alan | 33 (1/1) | 69 (1/1) | 94 (1/1) | - | - | - |
| holding | 54 (1/1) | 105 (1/1) | 134 (1/1) | - | - | - |
| yuksek-sermaye | 11 (1/1) | 16 (1/1) | 42 (1/1) | - | - | - |

## Harcama seçenekleri tükenmesi, ufuk 180 gün

| strateji | tükenen koşu | tükenme günü (med) | uygulanabilir (adet) | uygulanabilir bedel med | kademe kilidi | kalan sonlu yatırım bedeli med |
|---|---|---|---|---|---|---|
| ucretsiz | 0/2 | - | 94 | 52.2k | 21 | 377.9k |
| duzenli | 0/2 | - | 54 | 1.9k | 51 | 376.8k |
| tek-sektor | 0/2 | - | 133 | 50.6k | 21 | 377.9k |
| cok-sektor | 0/2 | - | 99 | 52.7k | 21 | 380.4k |
| lojistik | 0/2 | - | 98 | 52.7k | 21 | 377.7k |
| enerji | 0/2 | - | 85 | 61.2k | 21 | 384.2k |
| borclu | 0/2 | - | 104 | 2.8k | 51 | 376.9k |
| satin-alan | 0/2 | - | 64 | 8.8k | 21 | 380k |
| holding | 0/2 | - | 66 | 5k | 21 | 376.2k |
| yuksek-sermaye | 0/2 | - | 44 | 14.9k | 21 | 387.1k |

## Harcama seçenekleri tükenmesi, ufuk 365 gün

| strateji | tükenen koşu | tükenme günü (med) | uygulanabilir (adet) | uygulanabilir bedel med | kademe kilidi | kalan sonlu yatırım bedeli med |
|---|---|---|---|---|---|---|
| ucretsiz | 0/1 | - | 68 | 99.5k | 21 | 387.8k |
| duzenli | 0/1 | - | 40 | 936.63 | 51 | 376.8k |
| tek-sektor | 0/1 | - | 93 | 100.4k | 21 | 384.4k |
| cok-sektor | 0/1 | - | 84 | 105k | 21 | 387.8k |
| lojistik | 0/1 | - | 67 | 94.9k | 21 | 387.8k |
| enerji | 0/1 | - | 67 | 95k | 21 | 387.6k |
| borclu | 0/1 | - | 101 | 3.6k | 50 | 377.2k |
| satin-alan | 0/1 | - | 54 | 12.3k | 21 | 384.2k |
| holding | 0/1 | - | 42 | 14.3k | 21 | 386.3k |
| yuksek-sermaye | 0/1 | - | 35 | 8.5k | 21 | 380.5k |

## Kriz ve kurtarma

| strateji | ufuk | krizli koşu | dönem | toparlanan | kaybeden | açık | kilitlenme | kredi | kurtarma | yapılandırma |
|---|---|---|---|---|---|---|---|---|---|---|
| borclu | 180 | 2/2 | 21 | 20 | 1 | 0 | 0 | 35 | 4 | 26 |
| borclu | 365 | 1/1 | 22 | 16 | 6 | 0 | 0 | 26 | 16 | 40 |

## Makro (saatlik izleme, 168 dönem, bot eylemi yok)

İzlenen koşu: 30; en büyük tek dönem özkaynak düşüşü: **0.01 %**.

| faz/olay | dönem | gelir endeksi | özkaynak değişimi / dönem (bps) |
|---|---|---|---|
| dengeli | 2139 | 0.9596 | 17.75 |
| buyume | 1225 | 1.0047 | 18.19 |
| durgunluk | 1142 | 0.9081 | 16.87 |
| olay:enerjiKrizi | 208 | 0.914 | 14.47 |
| olay:kurSoku | 135 | 1.6693 | 31.54 |
| olay:tedarik | 93 | 1.5263 | 26.24 |
| olay:sektorKrizi | 76 | 1.685 | 35.29 |
| olay:ihracatPatlamasi | 22 | 1.5506 | 29.5 |

## Çevrimdışı

Kontrol edilen koşu: 30; 8 saat ve 30 gün sonunda işlenen dönem sayısı eşleşmeyen: **0**; due zinciri en çok 2 / 2 komut.

## Komut reddi

Çalışan kurumsal komut: 12530; motor engel işlevi serbest dediği halde reddedilen: **0** (oran 0).

## Açık araması

| deneme | karar | en iyi net getiri | not |
|---|---|---|---|
| stake-loop | sınırlı | anında al-sat -3.9 %; 168 saat tutma 19.7 % | anında döngü 2 % x2 fark yüzünden zararda; tutma getirisi rakibin kâr payıdır (rakip başına en çok %49 pay, alış fiyatı payla artar) ve genişletme geri dönüşüyle aynı mertebede; 56 deneme |
| stake-takeover | sınırlı | -12.4 % | kademeli alım doğrudan devralmadan en çok 20.6 % ucuz (kontrol primi düşer) ama satış değerin %90'ı |
| takeover-loop | sınırlı | anında döngü -26.6 %; 168 saat büyütüp çekme 10.3 % (bedel başına) | varyantlar: sellNow -30.8 %, sweepSell -26.6 %, injectSweepSell -26.6 %, injectSell -31.6 %, injectGrowWeekSweepSell 10.3 % |
| takeover-merge | sınırlı | özkaynak -4.1 % / bedel; kapasite maliyeti en çok 2.68x yeni hat | 11/11 birleşti; reddedilen nedeni: - |
| land-loop | sınırlı | 131.2 % / 30 gün (liman); anında al-sat -2.2 % | Getiri doğrusal osb 0.06%/dönem, liman 0.04%/dönem, koridor 0.05%/dönem, teknopark 0.07%/dönem, serbest 0.05%/dönem, uluslararasi 0.06%/dönem; tavan +%150 (104-104 gün), %5 satış komisyonu; bölge parsel sınırı ve basamaklı fiyat (+%10/parsel) toplam sermayeyi sınırlar. Dönemsel arsa getirisi genişletme getirisinden yüksek olabilir (denge gözlemi). |
| energy-surplus | sınırlı | -260.858 TL / dönem net (12 güneş seviyesi) | satış 51.142 TL / dönem, bakım 312.000 TL; satış tavanı üretimin %30'u x piyasa fiyatının %40'ı; yatırım 1.731.600.000 TL → geri dönüş yok |
| contract-counter | sınırlı | karşı teklif başarılı 14/47, ortalama artış 8.0 %; ihalede rakip en iyi teklif / fiyat 1.002 | karşı teklif bir kez; reddedilirse teklif silinir (kayıp 33); ihale taban fiyatı değişken maliyetin %70'i: 4/4 ihalede taban < değişken maliyet (kazanan taban fiyatlı teklif zarar yazar, kâr değil); aynı teklif ikinci kez kabul/karşı teklif ihlali: yok |
| expansion-cycle | sınırlı | -60.0 % / çevrim (en iyi; söküm %40 geri) | denenen makine -4.161.600 TL, ekipman -3.888.000 TL, paket -5.832.000 TL, iklim -2.268.000 TL; yapım sürerken söküm engelli |
| fleet-cycle | sınırlı | -38.7 % / çevrim (24 saat işletme dahil) | satış %50 geri; kamyonet -43.3 %, kamyon -40.3 %, tir -38.7 % |
| repeat-rewards | sınırlı | ikinci deneme hep reddedildi | login:1, free:1, corpFound:0, offerAccept:1, takeover:0, loanRestructure:1; kurtarma kredisi toplam 285.801.000 TL ≤ teminat 714.504.404 TL, özkaynak değişimi 0 TL |
| big-numbers | sınırlı | komutlardaki büyük tutarlar reddedildi veya güvenle işlendi; BULGU: grant MONEY_MAX üstüne taşırır (erişilemez) | fleetBuy qty 1e15=ret; fleetBuy qty 400=ret; takeover price 1e15=ret; stakeBuy qty 1e15=ret; rescueLoan 1e15=ret; tenderBid price 1e15=ret; expBuild NaN arg=ok; subInject 1e15=ok; grant 3.9e15=BOZUK; tavanda 48 dönem tik: ok; tl(1e15)=10.000.000.000.000 TL |

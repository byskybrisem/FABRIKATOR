# Kurumsal katman ekonomi simülasyonu

Koşu: **10000** (1000 / strateji), ufuklar (gün): 14, 60, 180, 365; süre: 1590 sn (4 işçi); açık araması: 3.9 sn.
Para birimi tabloda **mn TL** (özkaynak, değer, kasa); ayrıntı `qa/empire-simulation.json`. Değişmez ihlali: **0**; kayıt gidiş-dönüş: 10000/10000.

## Kademe ulaşma (koşu sayısı)

| ufuk | K2 | K3 | K4 | K5 | K6 | K7 |
|---|---|---|---|---|---|---|
| 14 g | 383/7670 | 0/7670 | 0/7670 | 0/7670 | 0/7670 | 0/7670 |
| 60 g | 2000/2000 | 200/2000 | 200/2000 | 0/2000 | 0/2000 | 0/2000 |
| 180 g | 300/300 | 299/300 | 250/300 | 30/300 | 0/300 | 0/300 |
| 365 g | 30/30 | 30/30 | 25/30 | 3/30 | 0/30 | 0/30 |

## Ufuk 14 gün

| strateji | koşu | özkaynak med (min–maks) | değer med | kademe med | kasa med | atıl % | yatırım med | pay yat/op/str/pre % | geri dönüş (basit) | pazar payı med (bps) | rakip | bağlı | mega aşama | darboğaz % |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| ucretsiz | 767 | 8.26 (2.59–9.51) | 8.26 | 1 | 6.01 | 72 | 0 | 0/0/0/0 | - | 0 | 16 | 0 | 0 | 0 |
| duzenli | 767 | 8.15 (2.34–9.23) | 8.15 | 1 | 5.86 | 71 | 0 | 0/0/0/0 | - | 0 | 16 | 0 | 0 | 0 |
| tek-sektor | 767 | 8.15 (2.38–9.31) | 8.15 | 1 | 5.9 | 72 | 0 | 0/0/0/0 | - | 0 | 16 | 0 | 0 | 0 |
| cok-sektor | 767 | 8.21 (2.42–9.34) | 8.21 | 1 | 5.88 | 72 | 0 | 0/0/0/0 | - | 0 | 16 | 0 | 0 | 0 |
| lojistik | 767 | 8.11 (2.3–9.29) | 8.11 | 1 | 5.86 | 72 | 0 | 0/0/0/0 | - | 0 | 16 | 0 | 0 | 0 |
| enerji | 767 | 8.12 (2.41–9.15) | 8.12 | 1 | 5.84 | 72 | 0 | 0/0/0/0 | - | 0 | 16 | 0 | 0 | 0 |
| borclu | 767 | 8.21 (2.42–9.3) | 8.21 | 1 | 5.88 | 72 | 0 | 0/0/0/0 | - | 0 | 16 | 0 | 0 | 0 |
| satin-alan | 767 | 8.26 (2.41–9.38) | 8.26 | 1 | 5.97 | 72 | 0 | 0/0/0/0 | - | 0 | 16 | 0 | 0 | 0 |
| holding | 767 | 8.07 (2.41–9.09) | 8.07 | 1 | 5.75 | 71 | 0 | 0/0/0/0 | - | 0 | 16 | 0 | 0 | 0 |
| yuksek-sermaye | 767 | 144.49 (144.08–221.07) | 144.49 | 1 | 141.65 | 98 | 0 | 76/12/0/12 | 159.24 | 0 | 16 | 0 | 0 | 0 |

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
| yuksek-sermaye | 11 (383/767) | - | - | - | - | - |

## Ufuk 60 gün

| strateji | koşu | özkaynak med (min–maks) | değer med | kademe med | kasa med | atıl % | yatırım med | pay yat/op/str/pre % | geri dönüş (basit) | pazar payı med (bps) | rakip | bağlı | mega aşama | darboğaz % |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| ucretsiz | 200 | 77.59 (28.1–175.74) | 88.95 | 2 | 19.68 | 0 | 56.79 | 85/15/0/0 | 307.73 | 1483 | 16 | 0 | 0 | 0 |
| duzenli | 200 | 76.14 (26.61–160.68) | 85.18 | 2 | 18.37 | 0 | 55.36 | 85/15/0/0 | 333 | 1930 | 16 | 0 | 0 | 0 |
| tek-sektor | 200 | 85.23 (26.29–211.53) | 95.25 | 2 | 29.4 | 0 | 40.05 | 78/22/0/0 | 143 | 301 | 16 | 0 | 0 | 0 |
| cok-sektor | 200 | 89.25 (28.06–206.05) | 104.01 | 2 | 25.89 | 0 | 60 | 88/12/0/0 | 267 | 1344 | 16 | 0 | 0 | 0 |
| lojistik | 200 | 81.78 (26.59–209.98) | 92.9 | 2 | 21.06 | 0 | 58.16 | 87/13/0/0 | 306.56 | 1441 | 16 | 0 | 0 | 0 |
| enerji | 200 | 78.52 (26.37–173.14) | 90.26 | 2 | 19.52 | 0 | 58.06 | 85/15/0/0 | 322.81 | 1466 | 16 | 0 | 0 | 0 |
| borclu | 200 | 62.21 (26.88–156.23) | 64.07 | 2 | 11.67 | 0 | 51.64 | 85/15/0/0 | 316.2 | 1070 | 16 | 0 | 0 | 0 |
| satin-alan | 200 | 76.06 (24.72–165.88) | 86.11 | 2 | 19.94 | 0 | 53.36 | 85/15/0/0 | 314.05 | 1467 | 16 | 0 | 0 | 0 |
| holding | 200 | 69.96 (26.75–162.31) | 76.84 | 2 | 6.1 | 0 | 57.77 | 82/18/0/0 | 499.28 | 1116 | 16 | 0 | 0 | 0 |
| yuksek-sermaye | 200 | 4.6k (2k–9.4k) | 5.7k | 4 | 304.4 | 0 | 5.4k | 63/15/18/4 | 368 | 9978 | 14 | 2 | 1 | 0 |

Kademe ulaşma günleri (medyan; ulaşan/koşu):

| strateji | K2 | K3 | K4 | K5 | K6 | K7 |
|---|---|---|---|---|---|---|
| ucretsiz | 42 (200/200) | - | - | - | - | - |
| duzenli | 42 (200/200) | - | - | - | - | - |
| tek-sektor | 42 (200/200) | - | - | - | - | - |
| cok-sektor | 42 (200/200) | - | - | - | - | - |
| lojistik | 42 (200/200) | - | - | - | - | - |
| enerji | 42 (200/200) | - | - | - | - | - |
| borclu | 42 (200/200) | - | - | - | - | - |
| satin-alan | 42 (200/200) | - | - | - | - | - |
| holding | 42 (200/200) | - | - | - | - | - |
| yuksek-sermaye | 18 (200/200) | 25 (200/200) | 46 (200/200) | - | - | - |

## Ufuk 180 gün

| strateji | koşu | özkaynak med (min–maks) | değer med | kademe med | kasa med | atıl % | yatırım med | pay yat/op/str/pre % | geri dönüş (basit) | pazar payı med (bps) | rakip | bağlı | mega aşama | darboğaz % |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| ucretsiz | 30 | 26.8k (15.8k–38.4k) | 28.8k | 4 | 20.6k | 100 | 9.6k | 62/31/7/0 | 344 | 7061 | 16 | 0 | 0 | 0 |
| duzenli | 30 | 21.1k (11.6k–29.9k) | 22.5k | 3 | 14.8k | 100 | 6.4k | 90/9/0/1 | 342 | 9838 | 16 | 0 | 0 | 0 |
| tek-sektor | 30 | 20.9k (13.5k–28.5k) | 22.2k | 4 | 17.7k | 100 | 6.7k | 49/41/10/0 | 362 | 3773 | 16 | 0 | 0 | 0 |
| cok-sektor | 30 | 24.4k (16.3k–36.6k) | 26.2k | 4 | 20.6k | 100 | 7.2k | 52/38/9/0 | 319 | 4819 | 16 | 0 | 0 | 0 |
| lojistik | 30 | 27.7k (12.6k–41.6k) | 29.9k | 4 | 19.7k | 100 | 10.3k | 69/25/6/0 | 362 | 6339 | 16 | 0 | 0 | 0 |
| enerji | 30 | 24.6k (13.5k–36.8k) | 26.6k | 4 | 17.2k | 100 | 13.6k | 55/41/5/0 | 461 | 6489 | 16 | 0 | 0 | 0 |
| borclu | 30 | 1.2k (262.17–26.6k) | 1.3k | 3 | 447.28 | 0 | 751.43 | 63/22/9/7 | 849.36 | 6458 | 16 | 0 | 0 | 1 |
| satin-alan | 30 | 26.4k (16.9k–39k) | 28.4k | 4 | 19.5k | 100 | 10.2k | 59/29/12/0 | 362 | 9980 | 14 | 2 | 0 | 0 |
| holding | 30 | 26.1k (1.8k–35.3k) | 29k | 4 | 1.1k | 0 | 30.8k | 42/20/35/3 | 1.1k | 9980 | 14 | 2 | 10 | 0 |
| yuksek-sermaye | 30 | 112.7k (73.5k–149k) | 130.4k | 5 | 10.4k | 0 | 158.6k | 12/19/65/3 | 742 | 10000 | 0 | 0 | 26 | 0 |

Kademe ulaşma günleri (medyan; ulaşan/koşu):

| strateji | K2 | K3 | K4 | K5 | K6 | K7 |
|---|---|---|---|---|---|---|
| ucretsiz | 42 (30/30) | 88 (30/30) | 114 (30/30) | - | - | - |
| duzenli | 42 (30/30) | 88 (30/30) | - | - | - | - |
| tek-sektor | 43 (30/30) | 79 (30/30) | 113 (30/30) | - | - | - |
| cok-sektor | 43 (30/30) | 88 (30/30) | 111 (30/30) | - | - | - |
| lojistik | 42 (30/30) | 83 (30/30) | 111 (30/30) | - | - | - |
| enerji | 43 (30/30) | 88 (30/30) | 114 (30/30) | - | - | - |
| borclu | 43 (30/30) | 114 (29/30) | 153 (10/30) | - | - | - |
| satin-alan | 43 (30/30) | 87 (30/30) | 114 (30/30) | - | - | - |
| holding | 43 (30/30) | 86 (30/30) | 112 (30/30) | - | - | - |
| yuksek-sermaye | 18 (30/30) | 25 (30/30) | 47 (30/30) | 132 (30/30) | - | - |

## Ufuk 365 gün

| strateji | koşu | özkaynak med (min–maks) | değer med | kademe med | kasa med | atıl % | yatırım med | pay yat/op/str/pre % | geri dönüş (basit) | pazar payı med (bps) | rakip | bağlı | mega aşama | darboğaz % |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| ucretsiz | 3 | 117.7k (115.8k–139.9k) | 120.1k | 4 | 108.8k | 92 | 19.9k | 41/56/3/0 | 600.25 | 6340 | 16 | 0 | 0 | 0 |
| duzenli | 3 | 84.3k (83.8k–99.9k) | 85.7k | 3 | 75.3k | 89 | 9k | 90/9/0/1 | 470.65 | 9844 | 16 | 0 | 0 | 0 |
| tek-sektor | 3 | 115k (101.2k–115.8k) | 117.2k | 4 | 109.1k | 95 | 13.7k | 36/59/5/0 | 509.38 | 3932 | 16 | 0 | 0 | 0 |
| cok-sektor | 3 | 116k (115.5k–134.4k) | 118.5k | 4 | 108.8k | 94 | 18.3k | 38/59/4/0 | 571.38 | 7085 | 16 | 0 | 0 | 0 |
| lojistik | 3 | 126.9k (124.9k–143.5k) | 129.8k | 4 | 115.8k | 91 | 22.2k | 45/52/3/0 | 602.14 | 7619 | 16 | 0 | 0 | 0 |
| enerji | 3 | 109.6k (109.4k–129.3k) | 112.1k | 4 | 99.4k | 91 | 33k | 29/69/2/0 | 983.92 | 8597 | 16 | 0 | 0 | 0 |
| borclu | 3 | 3.2k (567.56–124.2k) | 3.3k | 3 | 2.3k | 74 | 2.7k | 41/54/2/3 | 1.5k | 8816 | 16 | 0 | 0 | 1 |
| satin-alan | 3 | 123.6k (122.9k–141.7k) | 126k | 4 | 114k | 93 | 17.5k | 46/46/8/0 | 539.93 | 9984 | 14 | 2 | 0 | 0 |
| holding | 3 | 101.6k (99.3k–126.8k) | 106k | 4 | 68.4k | 67 | 67.4k | 23/51/25/1 | 1.9k | 9992 | 14 | 2 | 15 | 0 |
| yuksek-sermaye | 3 | 861.7k (854.4k–876.5k) | 876.2k | 5 | 745.8k | 87 | 179.6k | 10/19/69/3 | 827.32 | 10000 | 0 | 0 | 30 | 0 |

Kademe ulaşma günleri (medyan; ulaşan/koşu):

| strateji | K2 | K3 | K4 | K5 | K6 | K7 |
|---|---|---|---|---|---|---|
| ucretsiz | 52 (3/3) | 106 (3/3) | 134 (3/3) | - | - | - |
| duzenli | 54 (3/3) | 107 (3/3) | - | - | - | - |
| tek-sektor | 52 (3/3) | 93 (3/3) | 118 (3/3) | - | - | - |
| cok-sektor | 53 (3/3) | 102 (3/3) | 127 (3/3) | - | - | - |
| lojistik | 52 (3/3) | 101 (3/3) | 130 (3/3) | - | - | - |
| enerji | 53 (3/3) | 106 (3/3) | 135 (3/3) | - | - | - |
| borclu | 51 (3/3) | 126 (3/3) | 108 (1/3) | - | - | - |
| satin-alan | 53 (3/3) | 100 (3/3) | 126 (3/3) | - | - | - |
| holding | 55 (3/3) | 105 (3/3) | 131 (3/3) | - | - | - |
| yuksek-sermaye | 11 (3/3) | 17 (3/3) | 42 (3/3) | 137 (3/3) | - | - |

## Harcama seçenekleri tükenmesi, ufuk 180 gün

| strateji | tükenen koşu | tükenme günü (med) | uygulanabilir (adet) | uygulanabilir bedel med | kademe kilidi | kalan sonlu yatırım bedeli med | tükenme sonrası kasa x / özkaynak x (med) |
|---|---|---|---|---|---|---|---|
| ucretsiz | 0/30 | - | 83 | 52.4k | 21 | 379.1k | - |
| duzenli | 0/30 | - | 55 | 2.5k | 51 | 376.8k | - |
| tek-sektor | 0/30 | - | 115 | 53.7k | 21 | 379.1k | - |
| cok-sektor | 0/30 | - | 99 | 53k | 21 | 379.1k | - |
| lojistik | 0/30 | - | 85 | 52.8k | 21 | 378.8k | - |
| enerji | 0/30 | - | 86 | 55.8k | 21 | 382k | - |
| borclu | 0/30 | - | 96 | 3.1k | 50 | 376.9k | - |
| satin-alan | 0/30 | - | 66 | 8.4k | 21 | 378.9k | - |
| holding | 0/30 | - | 20 | 5k | 20 | 380.4k | - |
| yuksek-sermaye | 4/30 | 178 | 2 | 9.1k | 14 | 375.1k | 2x / 1x (2 gün) |

## Harcama seçenekleri tükenmesi, ufuk 365 gün

| strateji | tükenen koşu | tükenme günü (med) | uygulanabilir (adet) | uygulanabilir bedel med | kademe kilidi | kalan sonlu yatırım bedeli med | tükenme sonrası kasa x / özkaynak x (med) |
|---|---|---|---|---|---|---|---|
| ucretsiz | 0/3 | - | 64 | 100.8k | 21 | 387.8k | - |
| duzenli | 0/3 | - | 36 | 929.81 | 51 | 376.8k | - |
| tek-sektor | 0/3 | - | 88 | 103.4k | 21 | 384.4k | - |
| cok-sektor | 0/3 | - | 79 | 102.2k | 21 | 387.8k | - |
| lojistik | 0/3 | - | 63 | 101.5k | 21 | 387.8k | - |
| enerji | 0/3 | - | 61 | 95.4k | 21 | 387.6k | - |
| borclu | 0/3 | - | 82 | 3.6k | 50 | 377.3k | - |
| satin-alan | 0/3 | - | 48 | 12.3k | 21 | 384.2k | - |
| holding | 0/3 | - | 14 | 624.6 | 20 | 372.9k | - |
| yuksek-sermaye | 3/3 | 190 | 0 | 0 | 14 | 366k | 144.8795x / 7.9382x (175 gün) |

## Kriz ve kurtarma

| strateji | ufuk | krizli koşu | dönem | toparlanan | kaybeden | açık | kilitlenme | kredi | kurtarma | yapılandırma |
|---|---|---|---|---|---|---|---|---|---|---|
| borclu | 60 | 40/200 | 59 | 54 | 0 | 5 | 0 | 1500 | 17 | 85 |
| borclu | 180 | 30/30 | 277 | 234 | 43 | 0 | 0 | 1131 | 167 | 505 |
| borclu | 365 | 3/3 | 80 | 57 | 23 | 0 | 0 | 221 | 77 | 200 |
| holding | 180 | 1/30 | 2 | 2 | 0 | 0 | 0 | 0 | 1 | 2 |

## Makro (saatlik izleme, 168 dönem, bot eylemi yok)

İzlenen koşu: 300; en büyük tek dönem özkaynak düşüşü: **2.42 %**.

| faz/olay | dönem | gelir endeksi | özkaynak değişimi / dönem (bps) |
|---|---|---|---|
| dengeli | 20028 | 1.1012 | 55.95 |
| durgunluk | 12308 | 0.871 | 43.82 |
| buyume | 12010 | 0.9433 | 45.71 |
| olay:tedarik | 1415 | 1.2598 | 63.2 |
| olay:sektorKrizi | 1348 | 0.4766 | 23.31 |
| olay:ihracatPatlamasi | 1226 | 2.0175 | 110.79 |
| olay:kurSoku | 1124 | 0.5224 | 24.42 |
| olay:enerjiKrizi | 941 | 0.8619 | 37.06 |

## Çevrimdışı

Kontrol edilen koşu: 300; 8 saat ve 30 gün sonunda işlenen dönem sayısı eşleşmeyen: **0**; due zinciri en çok 3 / 3 komut.

## Komut reddi

Çalışan kurumsal komut: 263451; motor engel işlevi serbest dediği halde reddedilen: **0** (oran 0).

## Açık araması

| deneme | karar | en iyi net getiri | not |
|---|---|---|---|
| stake-loop | sınırlı | anında al-sat -3.9 %; 168 saat tutma 14.4 % | anında döngü 2 % x2 fark yüzünden zararda; tutma getirisi rakibin kâr payıdır (rakip başına en çok %49 pay, alış fiyatı payla artar) ve genişletme geri dönüşüyle aynı mertebede; 56 deneme |
| stake-takeover | sınırlı | -12.4 % | kademeli alım doğrudan devralmadan en çok 20.6 % ucuz (kontrol primi düşer) ama satış değerin %90'ı |
| takeover-loop | sınırlı | anında döngü -25.8 %; 168 saat büyütüp çekme 1.2 % (bedel başına) | varyantlar: sellNow -30.8 %, sweepSell -25.8 %, injectSweepSell -25.8 %, injectSell -31.0 %, injectGrowWeekSweepSell 1.2 % |
| takeover-merge | sınırlı | özkaynak -4.6 % / bedel; kapasite maliyeti en çok 3.05x yeni hat | 11/11 birleşti; reddedilen nedeni: - |
| land-loop | sınırlı | 40.4 % / 30 gün (serbest); anında al-sat -2.2 % | Getiri doğrusal osb 0.06%/dönem, liman 0.04%/dönem, koridor 0.05%/dönem, teknopark 0.07%/dönem, serbest 0.05%/dönem, uluslararasi 0.06%/dönem; tavan +%150 (104-104 gün), %5 satış komisyonu; bölge parsel sınırı ve basamaklı fiyat (+%10/parsel) toplam sermayeyi sınırlar. Dönemsel arsa getirisi genişletme getirisinden yüksek olabilir (denge gözlemi). |
| energy-surplus | sınırlı | -260.858 TL / dönem net (12 güneş seviyesi) | satış 51.142 TL / dönem, bakım 312.000 TL; satış tavanı üretimin %30'u x piyasa fiyatının %40'ı; yatırım 3.693.000.000 TL → geri dönüş yok |
| contract-counter | sınırlı | karşı teklif başarılı 15/46, ortalama artış 8.0 %; ihalede rakip en iyi teklif / fiyat 1.005 | karşı teklif bir kez; reddedilirse teklif silinir (kayıp 31); ihale taban fiyatı değişken maliyetin %70'i: 10/10 ihalede taban < değişken maliyet (kazanan taban fiyatlı teklif zarar yazar, kâr değil); aynı teklif ikinci kez kabul/karşı teklif ihlali: yok |
| expansion-cycle | sınırsız | -60.0 % / çevrim (en iyi; söküm %40 geri) | denenen makine -7.074.720 TL, ekipman -6.998.400 TL; yapım sürerken söküm AÇIK |
| fleet-cycle | sınırlı | -Infinity % / çevrim (24 saat işletme dahil) | satış %50 geri;  |
| repeat-rewards | sınırlı | ikinci deneme hep reddedildi | login:1, free:1, corpFound:0, offerAccept:1, takeover:0, loanRestructure:1; kurtarma kredisi toplam 729.493.000 TL ≤ teminat 1.823.733.156 TL, özkaynak değişimi 0 TL |
| big-numbers | sınırlı | komutlardaki büyük tutarlar reddedildi veya güvenle işlendi; BULGU: grant MONEY_MAX üstüne taşırır (erişilemez) | fleetBuy qty 1e15=ret; fleetBuy qty 400=ret; takeover price 1e15=ret; stakeBuy qty 1e15=ret; rescueLoan 1e15=ret; tenderBid price 1e15=ret; expBuild NaN arg=ret; subInject 1e15=ok; grant 3.9e15=BOZUK; tavanda 48 dönem tik: ok; tl(1e15)=10.000.000.000.000 TL |

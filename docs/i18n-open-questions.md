# İngilizce çeviri: terim kararları

Taslak çeviri sırasında belirsiz kalan terimler. Yazılan karşılıklar geçicidir; karar verilince
`docs/i18n-glossary.md` güncellenir ve ilgili JSON'lar düzeltilir.

| Türkçe | Şu anki İngilizce | Soru |
|---|---|---|
| kol / sektör (üretim kolu) | branch (ui, corpOps), sector (corpGroup) | İki ad aynı kavram: tek karşılık seçilmeli (öneri: "sector" ya da "branch"). |
| Fabrikatör (kademe adı) | the Fabrikatör tier | Kademe adları çevrilsin mi? |
| makine kolu | machine branch | Ekran adı mı, kavram mı? |
| Ağ / Üretim ağı / Ağ deposu | Production network / Network warehouse | Sistem adı sabit mi? |
| Sanayi bölgesi | Industrial zone | "Region" ile karışmasın. |
| kredi notu | credit score | |
| nihai (ürün) | Final / Final product | "Finished product" daha doğal olabilir. |
| Kaynak çek / Sermaye koy | Sweep funds / Inject capital | Finans terimi onayı. |
| Büyü / Koru / Küçült (politika) | Grow / Hold / Shrink | "Koru" için Hold/Preserve/Maintain. |
| Sök (genişletmeyi geri al) | Dismantle | |
| Adet | pcs / units | Birim kısaltması tercihi. |
| Alan (tesis yuvası) | slot | |
| Yanaşma sınırı | Dock limit | |
| Kadro düzeyi | Staffing level | |
| Santral / Şebeke | Power plant / Grid | |
| Hızlandırıcı | Boosts | "Boosters"? |
| Premium altın | Premium gold | Mağaza para adı. |
| Hat seviyesi kısaltması (S) | L | |
| Bakım takviyesi | maintenance boost | Ödül adı olarak sabit mi? |
| TL zayıf / güçlü | weak / strong lira | |
| Kule (genel merkez) | tower | Oyundaki yapının adı. |
| Fabrikatör (kademe adı) tutarlılığı | Manufacturer / Fabricator / Fabrikatör karışık | Tek karşılık seçilmeli; tüm EN dosyalarında aynı yapılır. |
| Rakip şirket adları | çoğu özel ad olarak bırakıldı | Çevrilsin mi, yerelleştirilsin mi? |
| kasa | vault / cash | Bağlama göre; tek terim seçilmeli. |
| stok satın (olası TR yazım hatası) | Buy stock | Kaynak metin doğrulanmalı. |
| Hukuki metin (gizlilik EN) | taslak çeviri | Yayımlanmadan önce hukuki gözden geçirme gerekir. |


## Karar (2026-12-09): kasa = cash, kalan terimler asistan kararı

Sahibi "kasa = cash" dedi ve kalanı bana bıraktı. Kararlar (hepsi taslak; cihazda tur sonrası değişebilir):

- kasa → **cash** (her yerde; "vault" kaldırıldı). Plastik "kasa" ürünü ayrı: **Crate**.
- kol / sektör → **sector** (tüm EN metinlerde; "branch" kaldırıldı, makine kolu = "machine sector" dışında kalan özel ad değil).
- Fabrikatör kademesi → **Manufacturer** (tier 2 adıyla aynı; üç metinde tutarlı).
- Rakip şirket adları → özel ad, çevrilmez.
- Ağ / Üretim ağı → **Production network** (sabit sistem adı); Sanayi bölgesi → **Industrial zone**.
- Adet → **pcs** (kısa etiket), cümle içinde "units".
- Premium altın → **Premium gold**; Kule → **tower**; nihai → **Final**; Büyü/Koru/Küçült → **Grow / Hold / Shrink**.
- "stok satın" yazım hatası düzeltildi: TR "stoktan satış yapın", EN "sell stock". Gizlilik EN metni: hukuki gözden geçirme gerekir.

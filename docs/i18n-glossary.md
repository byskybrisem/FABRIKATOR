# FABRİKATÖR terim sözlüğü (TR → EN) — TASLAK

Durum: **taslak**. İngilizce metinler ana dili İngilizce olan biri tarafından gözden geçirilmedi.
Yeni çeviri yaparken ve içerik adı eklerken bu tabloyu izle; yeni bir terim eklenince buraya da yaz.
Kimlikler (`id`) hiçbir dilde değişmez; yalnız görünen metin çevrilir.

## Genel kurallar

- Kaynak dil Türkçedir (`src/i18n/locales/tr/`). Anahtarlar ve `{{değişken}}` adları her dilde aynıdır.
- Arayüz metinleri kısa tutulur (mobil, dar buton/etiket). İngilizce karşılık Türkçenin yaklaşık %130'unu aşmamalı.
- Cümle düzeni (sentence case): "Start production". Büyük harfli başlıklar (overline) kodda büyütülür; metin küçük harfle yazılır.
- Para: oyun içi para birimi **₺** her dilde kalır; kur dönüşümü yoktur. "TL" sözcüğü İngilizcede "₺" ya da "lira" olur, bağlama göre: "150.000 TL ile başlayacaksın" → "You will start with ₺150,000".
- Yüzde: Türkçe `%25`, İngilizce `25%`. Metin içinde `%{{x}}` → `{{x}}%`.
- Hitap: Türkçedeki "sen/siz" karışıklığı İngilizcede "you" olur.
- Çoğul: İngilizcede sayıya bağlı çoğul gerekiyorsa `anahtar_one` / `anahtar_other` kullanılır (ilk sayısal argüman `count` olur).

## Oyun terimleri

| Türkçe | İngilizce | Not |
|---|---|---|
| fabrika | factory | |
| atölye | workshop | mobilya atölyesi = furniture workshop |
| şirket | company | |
| holding | holding company | kısa: "Holding" |
| bağlı şirket | subsidiary | |
| ana şirket | parent company | |
| rakip | rival | |
| devralma | takeover | |
| birleşme | merger | |
| pay (hisse) | share / stake | oran olarak "stake", adet olarak "shares" |
| temettü | dividend | |
| özkaynak | equity | |
| borç | debt | |
| kredi | loan | banka kredisi; "credit" kullanılmaz |
| faiz | interest | |
| taksit | installment | |
| nakit / kasa | cash | "kasa" = cash balance; mağaza "sanal para" = virtual cash |
| bakiye | balance | |
| gelir | revenue | gelir tablosu = income statement |
| gider | expense | |
| kâr / zarar | profit / loss | |
| maliyet | cost | |
| fiyat | price | |
| defter değeri | book value | |
| bilanço | balance sheet | |
| yatırım | investment | |
| dönem | period | 1 oyun dönemi = 1 saat; "turn" kullanılmaz |
| seviye | level | hat/makine/depo seviyesi |
| kademe | tier | kurumsal kademe |
| vardiya | shift | |
| çalışan | employee | oyunda "worker" yalnız saha işçisi |
| personel | staff | |
| hat (üretim hattı) | line | production line |
| parti | batch | |
| ham madde | raw material | |
| yarı mamul / ara mamul | intermediate (semi-finished) | |
| ürün | product | |
| tarif | recipe | |
| makine | machine | |
| tesis | facility | |
| tesis genişletmesi | facility expansion | |
| depo | warehouse / storage | |
| stok | stock | |
| tedarik | supply / procurement | ekran adı: "Supply" |
| sipariş | order | |
| sözleşme | contract | |
| ihale | tender | fuar/pazar bağlamında "auction": ikinci el pazar ihalesi = auction |
| ihracat / ithalat | export / import | |
| navlun | freight | |
| gümrük | customs | |
| filo | fleet | |
| lojistik | logistics | |
| 3PL | 3PL | üçüncü taraf lojistik |
| enerji | energy | |
| arazi / arsa / parsel | land / plot / parcel | bölge = region |
| mega proje | megaproject | |
| itibar | reputation | |
| prestij | prestige | |
| sertifika | certificate | |
| Ar-Ge | R&D | |
| ekonomik / standart / premium | economy / standard / premium | tesis modları |
| talep | demand | |
| kapasite | capacity | |
| kalite | quality | |
| fire | scrap | üretim kaybı |
| aşınma | wear | |
| bakım | maintenance | |
| arıza | breakdown | |
| denetim turu | inspection tour | |
| bulgu | finding | |
| ekspertiz | appraisal | ikinci el makine |
| ikinci el pazarı | second-hand market | |
| fuar | trade fair | |
| ilan | listing | |
| kupon | voucher | |
| ödül | reward / prize | fuar derecesi = prize; görev/reklam = reward |
| görev | task | |
| hedef | goal | |
| agresif / dengeli / temkinli / blöfçü | aggressive / balanced / cautious / bluffer | strateji |
| konsolide | consolidated | |
| kriz | crisis | |
| piyasa / borsa | market / stock exchange | |
| Atölye A.Ş. | Workshop Co. | varsayılan şirket adı |

## Çevrilmeyen / özel

- Marka: **FABRİKATÖR** her dilde aynı (Türkçe harflerle).
- Para birimi simgesi **₺**.
- Kimlikler, kayıt anahtarları, ses/görsel dosya adları.

## Açık sorular (sahibinin kararı gerekir)

Çeviri sırasında belirsiz kalan terimler `docs/i18n-open-questions.md` içinde toplanır; tahmin edilmez.

# Üretim ağı (gelişmiş üretim sistemi)

Kaynak: `src/production/data.ts` (veri), `src/production/catalog.ts` (katalog ve türetilmiş fiyatlar), `src/production/engine.ts` (motor). Entegrasyon: `src/workshop.ts` (`g.net`, `advance`, `validate`, siparişler).

## Neden ayrı bir katman
Eski iki model birbirinden farklıydı: atölye (chair/table/shelf) çalışan + makine seviyesiyle iki malzemeden (board, kit) üretir; sanayi fabrikaları (7 sektör) malzemeyi parayla içeren sabit bir vardiya üretir. İkisi de çalışır ve kayıtlarda yaşar, bu yüzden yeniden yazılmadı. Üretim ağı ikisinin üstüne genel bir **ürün + tarif + hat** modeli kurar ve depoları adaptörle paylaşır:

| Depo (`Item.store`) | Nerede | Örnek |
| --- | --- | --- |
| `net` | `g.net.stock[id]` (qty, cost, reserved, qp=kalite puanı) | mdf, sensör, komple motor |
| `material` | `g.materials` (atölye) | board, kit — ağda da üretilir |
| `goods` | `g.goods` (atölye mamulü) | chair, table, shelf |
| `plant` | `g.plants[sektör]` stoğu | kumaş topu, un çuvalı, mil yatağı… |

Ağ tarifleri her depodan girdi çekebilir (eski sanayi ürünleri yalnız aynı kolun tariflerinde), çıktıyı `net` veya `material` deposuna yazar. Böylece tomruk → tahta → atölye sandalyesi ve granül → plastik gövde → elektronik → otomotiv zincirleri gerçek stokla çalışır.

## Katalog
- 8 kol (mobilya, tekstil, plastik, gıda, metal, inşaat, elektronik, otomotiv), 32 makine tipi, 24 ham madde, 128 ağ tarifi. Eski 10 ürünle birlikte 138 üretilebilir ve satılabilir ürün.
- Kimlikler kalıcıdır; yayımlanmış kimlik değiştirilmez/yeniden kullanılmaz. Katalog kurulurken tanımsız girdi, çift kimlik ve döngü hata verir.
- **Fiyat türetimi**: `ref` = (girdilerin ref maliyeti + enerji + işçilik) / çıktı. Parti kârı = kol kâr hızı (kuruş/sn) × süre × seviye çarpanı (1 / 1.22 / 1.48) × kimlikten ±%14 sapma. Fiyat = (maliyet + kâr) / 0,93 / çıktı. Sonuç: hızlı ürünlerde düşük birim kâr, yavaş ürünlerde yüksek birim kâr; hat dakikası başına kazanç kol içinde benzer, ileri kollarda daha yüksek.
- **Talep**: ürün başına günlük talep ≈ 2–4 parti; 5 günlük fiyat (%96–110) ve talep (%80–140) döngüsü, ürüne göre kaydırılmış. Aynı ürüne sonsuz hat kurmak kazandırmaz; çeşitlendirme gerekir.

## Hat mekaniği
- Hat = sahip olunan koldaki bir makine örneği (`lineBuy`). Kol başına en çok 6, toplam 32 hat. Mobilya kolu her zaman açık; diğerleri sanayi bölgesinden fabrika alınınca.
- Hat seviyesi 1–3 (`lineUpgrade module:"tier"`, makine fiyatının %150/%300'ü) tarifleri açar, hız (+%10) ve kalite (+8) verir.
- Modüller (0–3, bedel makine fiyatının %25/50/100'ü): hız (+%20), kapasite (paralel parti +1), enerji (−%15), fire (−0,8 puan), kalite (+6), bakım (aşınma ve bakım bedeli azalır).
- İş: `lineQueue` (1..2×paralel parti). Kuyruk en çok 4 iş; işler ardışık zamanlanır. Kuyruğa alınırken girdiler depodan **çekilir** (rezervasyon = fiziksel ayırma; başka işte veya satışta kullanılamaz), enerji+işçilik peşin ödenir. Başlamamış son iş `lineCancel` ile aynen iade edilir.
- Bitiş (`netTick`, otomatik): fire oranı = 3% + seviye farkı − fire modülü + aşınma; kesir `frac` ile birikir (küçük partilerde de deterministik). Kalite = %70 hat kalitesi + %30 girdi kalitesi; satış fiyatı kaliteyle %83–100.
- Aşınma (binde): parti başına 20–40 (bakım modülüyle azalır); 500 üstü hız düşer, kuyruk sonunda 900'e ulaşacaksa yeni iş alınmaz. `lineService` sıfırlar (gider).

## Tedarik ve depo
- Tedarikçiler: yerel (20 sn, ×1,15), bölge (2,5 dk, ×1,00), ithal (10 dk, ×0,85, en az 100, %15 deterministik gecikme; yalnız ham madde). 500+ ham maddede %5 toplu indirim.
- Ara mamuller yerel/bölgeden alınabilir (her zaman kendi üretiminden pahalı); böylece çözülemeyen bağımlılık yoktur, kendi zincirini kurmak maliyet ve kalite avantajıdır.
- Depo hacmi 2.000–24.000 (`depotUpgrade`). Stok + yoldaki tedarik + kuyruktaki işlerin çıktısı kapasiteye sayılır.
- Satış: `netSell` (günlük talep sınırı, siparişe ayrılmış stok satılamaz). Ağ ürünleri müşteri tekliflerine de girer (oyuncu üretebiliyorsa).

## Muhasebe ve değişmez
`assets = kasa + banka + atölye stokları + sanayi WIP/stok + pay defter değeri + atölye WIP + yatırım + ağ (stok + iş WIP + yoldaki tedarik)`; her `advance` sonunda `assets = CAPITAL + kâr + borç + dış kaynaklı para` doğrulanır. Ağ, mevcut gelir/SMM/vergi/nakliye/bakım/zarar yazımı alanlarını kullanır; yeni kâr kalemi yoktur.

## Zaman
Oyun günü 5 dk. Kapalı süre 8 saati aşarsa ağ kuyruğu aşan süre kadar ertelenir (`shiftOffline`): en çok 8 saatlik üretim sayılır, bitmiş işler ve yoldaki tedarik kaybolmaz. Eski atölye/sanayi kuralları değişmedi.

## Kayıt
Yeni SQLite tablosu yok. `factory_save` JSON'una `net` eklendi; `upgradeGame` eski kayıtta boş ağ oluşturur. Göç testleri: `tests/migration-net.test.mjs` (v1.1.0 fixture'ları eski kodla gerçek komutlarla üretildi), `tests/migration.test.mjs` (Build 11).

## Otomasyon için altyapı
`planJob`, `bestLine`, `itemStatus`, `estimate`, `upgradeQuote` saf fonksiyonlardır; arayüz ve denge botları aynı kuralları kullanır. İleride stratejik otomasyon (ör. hat başına "stok X altına düşünce kuyruğa al" kuralı) bu planlayıcıyı çağırıp `lineQueue`/`supply` komutlarını üretebilir; motor değişmeden eklenir.

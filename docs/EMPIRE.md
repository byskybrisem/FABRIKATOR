# Kurumsal imparatorluk (ileri ekonomi) — tasarım sözleşmesi

Kaynak: `src/empire/` (saf, deterministik TypeScript; node testleri `.ts` içe aktarır — `import type`, enum yok, `.ts` uzantılı içe aktarma). Veri ve sabitler `data.ts`, kayıt şeması `types.ts`, para aritmetiği `money.ts`. Entegrasyon: `src/workshop.ts` (`g.corp`, `advance`, `due`, `assets`, `profit`, `validate`, `upgradeGame`).

Bu belge uygulayıcılar için bağlayıcıdır. Belirsizlikte en basit, deterministik ve muhasebe değişmezini koruyan yorumu seç; ekonomik sabit değiştirme (sabitler `data.ts`'de, Opus kararı).

## 1. Neden ve katmanlar
Geç oyunda (180. gün özkaynak ≈ 300 mn TL) atıl nakit birikir. Kurumsal katman üretimi üçüncü ölçeğe taşır: **atölye → üretim ağı (elle hat yönetimi) → kurumsal tesisler (yönetilen kapasite, pazar, rakipler, holding)**. Eski sistemler aynen kalır ve çalışır; kurumsal katman yalnız oyuncu `corpFound` ile kurumsal yapıya geçince dönem işler. Geçmeyen oyuncunun ekonomisi bit bit aynıdır.

## 2. Zaman
- **Dönem** = 1 saat (`PERIOD_MS`). `period(g, t) = 1 + floor((t − g.born) / PERIOD_MS)`.
- `corp.pd` işlenen son dönem. `corpTick` bekleyen dönemleri işler; kapalı süre için en çok `CORP_CATCHUP = 8` dönem (üretim ağının 8 saat sınırıyla aynı): işlemeden önce `pd = max(pd, now − 8)` (atlanan dönemlerde dünya durur: rakipler, sözleşme süreleri ve yapımlar da ilerlemez; yapım `done` değerleri atlanan kadar ileri kaydırılır — `shiftOffline` mantığı).
- Makro göstergeler dönem başına değişir; döngüler 1–25 gün, olaylar 24–48 dönem sürer ve 12 dönem önceden duyurulur.

## 3. Muhasebe (değişmez)
`assets(g) = … mevcut … + corpAssets(g.corp)` ve `profit(g) = … mevcut … + corpProfit(g.corp)`; değişmez `assets = CAPITAL + profit + debt + grants` her `advance` sonunda doğrulanır.

- `corpAssets(c)` = Σ tesis (`book + cost`) + Σ parsel (`paid + bbook`) + `fbook + ebook + hqbook + pbook` + Σ mega `book` + Σ rakip (`paid + inj`).
- `corpProfit(c)` = `rev + con + exp + div + esale + gain − cogs − tax − opex − logi − rent − emaint − res − cert − restr − pen − loss`.
- Kurallar: yatırım (genişletme, arsa, yapı, araç, enerji, holding, mega, prestij, pay/şirket alımı, sermaye koyma) = nakit → defter değeri, kâr değişmez. Gider (Ar-Ge, sertifika, pazar girişi, yeniden yapılandırma, kira, işletme) = nakit ↓ + gider kalemi ↑. Satış = nakit ↑, defter ↓, fark `gain` veya `loss`. Amortisman yok (mevcut `investment` gibi tarihi maliyet). Piyasa değeri (arsa artışı, şirket değerlemesi) yalnız raporda ve şirket değerinde görünür; satışta gerçekleşir.
- Üretim: dönem değişken maliyeti (malzeme + işçilik + satın alınan enerji payı) ödenir ve tesis stok maliyetine (`cost`) yazılır; sevk edilen adetlerin ortalama maliyeti `cogs`'a geçer. Nakliye ve ihracat navlunu `logi`, gümrük `tax`'a yazılır.
- Ödeme: `cash`'ten, yetmezse `bank`'tan (`workshop.ts pay` ile aynı mantık). Kasa/banka hiçbir zaman eksiye düşmez. Komutlarda yetersiz bakiye → hata (`need`). Dönem işlemede ödenemeyen sabit gider atlanır ve bedeli uygulanır (aşağıda), borç birikmez.
- Bütün tutarlar güvenli tam sayı; `tutar × oran` için `mulDiv`/`bps`/`scale` (`money.ts`). Kayan nokta yalnız ara çarpan olarak, sonuç `Math.round`/`floor` ile tam sayıya. Her para alanı `isMoney` (≤ 40 trilyon TL); dönem kârları `isSignedMoney`. Gelir eklenirken `room(cash)` sınırı.

## 4. Kademeler
`tierMetrics(g)` → { value, produced, profit, employees, factories, tech, rep, share, subs, markets, megas } ve `meets(g, tier)`. Kademe `corp.tier` ratchet'tir (düşmez); `corpFound` öncesi kademe canlı hesaplanır (1 veya 2).
- **value (şirket değeri)** = `equity(g)` + Σ (arsa piyasa − `paid`) + Σ bağlı şirket (değerleme − `paid − inj`) + Σ azınlık payı (`own × hisse fiyatı − paid`) + `EARN_MULT × max(0, son 24 dönem kurumsal faaliyet kârı ortalaması)` (yalnız `on`).
- produced = `g.sold` + `g.net.made` + Σ sanayi `cycles × batch` (varsa) + `corp.made`.
- employees = atölye `staff` + Σ sanayi tesisi `crew × 6` + ağ hatları × 8 + Σ tesis çalışanı + Σ bağlı şirket (`cap / q × 25`) + araç × 1,5 + `hq × 150` + tamamlanan mega × 400. Tesis çalışanı = `round((hat×30 + robot×(−6) + kalite×10 + depo×4 + lojistik×8 + acq/q×25) × staff/100)`, en az 0.
- factories = sahip olunan kol sayısı (`branchOwned`). tech = Σ Ar-Ge seviyeleri + floor(Σ genişletme seviyeleri / 10). rep = `corp.rep` (`on` değilse `300 + 2 × g.rep`). share = holdingin en yüksek sektör payı (bps, son dönem `mkt[b].h × 10000 / d`).
- Terfi: her `corpTick` döneminde ve her kurumsal komuttan sonra `while (tier < 7 && meets(tier+1)) tier++`. Terfi itibar +25.

## 5. Makro ekonomi (`macro.ts`)
`macro(seed, pd): Macro` saf, dönem ve tohumdan; durum tutmaz. Tohum `corpSeed(g) = g.born` karması. Bütün endeksler baz puan (10000 = 1,0), tam sayı.
- Faz değişkenleri s1..s5 ∈ [0, 2π) tohumdan. Döngü `c = 0,6 sin(2πp/216 + s1) + 0,3 sin(2πp/552 + s2) + 0,1 sin(2πp/37 + s3)`. Faz: c ≥ 0,35 "buyume", c ≤ −0,35 "durgunluk", aksi "dengeli". `growth = round(300c)` bps (yıllık değil, gösterge).
- Talep_b = `1 + 0,12c + 0,06 sin(2π(p + 15i)/120)` (i = kol sırası; mevsim). Enflasyon (malzeme) infl_b = `1 + 0,08 sin(2πp/312 + s4 + i) + 0,04c`. Satış fiyatı endeksi price_b = `1 + 0,7(infl_b − 1) + 0,03c` (enflasyonun %70'i fiyata geçer: yüksek enflasyonda marj daralır).
- Enerji = `1 + 0,18 sin(2πp/312 + s5) + 0,06 sin(2πp/53)`; işçilik = `1 + 0,05c + 0,03 sin(2πp/600 + s2)`; faiz = clamp(`1 + 0,6(ort. infl − 1) + 0,15c`, 0,8, 1,4); kur (fx; > 1 TL zayıf: ihracat TL geliri ↑, ithal malzeme ↑) = `1 + 0,12 sin(2πp/408 + s3) + 0,04 sin(2πp/71 + s1)`; ihracat talebi = `1 + 0,1c`.
- **Olaylar**: her hafta w = floor(p/168) için h = karma(tohum, w); h mod 100 < 55 ise bir olay: tür = floor(h/100) mod 5 ∈ [sektorKrizi, tedarik, enerjiKrizi, ihracatPatlamasi, kurSoku], kol = (h >> 8) mod 8, başlangıç = w·168 + 24 + ((h >> 12) mod 96), süre = 24 + ((h >> 16) mod 25). Etkiler: sektör krizi talep_b ×0,75; tedarik sorunu infl_b +0,20; enerji krizi enerji +0,40; ihracat patlaması ihracat talebi ×1,3; kur şoku fx ±0,12 (işaret (h >> 20) & 1). Duyuru: başlangıçtan 12 dönem önce `upcoming` listesinde.
- Sınırlar: talep 0,6–1,4; enflasyon/fiyat 0,8–1,4; enerji 0,7–1,8; fx 0,75–1,3. Olaylar yalnız akışları etkiler; varlığa el koyan veya serveti silen olay yoktur.
- `Macro = { pd, phase, cycle (bps, işaretli), demand, infl, price: Record<Branch, number>, energy, wage, rate, fx, exportDemand, events: MacroEvent[], upcoming: MacroEvent[] }`, `MacroEvent = { kind, branch: Branch | "", start, end, label }`. `forecast(seed, pd, n)` sonraki n dönemin özetini verir (grafik).

## 6. Kurumsal tesis (`facility.ts`)
Kol sahipliği `branchOwned(g, b)` (mobilya her zaman). `corpFound` ve her dönem sahip olunan her kol için tesis yoksa boş tesis açılır (`lv` hepsi 0, staff 100, mode "standart").
- **Alan**: `slotsUsed = Σ lv[e] × EXPANSIONS[e].slots` (+ süren yapımların alanı); `slotsFree = BASE_SLOTS + FACTORY_SLOTS × Σ (kola bağlı tamamlanmış fabrika parseli lv)` − kullanılan.
- **Genişletme bedeli** `expCost(b, e, lv) = round(FAC[b].line × costRatio × growth^lv)`; süre `ceil(build × (1 + lv/2))` dönem; kademe şartı `EXPANSIONS[e].tier`.
- **Kapasite** (adet/dönem) `capOf(g, b)` = `round((q × hat + acq) × capMult × staff/100 × uptime)`; kapalıysa 0. `capMult = 1 + 0,12 makine + 0,30 robot + 0,06 paket + 0,35 [megafabrika bu kol] + 0,10 [entegre] + 0,20 [sanayisehri] + 0,04 × Σ kompleks lv`; premium modda ×0,95. `uptime = 0,95 + 0,01 iklim` (≤ 0,99).
- **Kalite** `qualityOf = clamp(70 + 3 ekipman + 5 kalite + 2 Ar-Ge kalite + 6 [kampus] + (premium +8 / ekonomik −10), 40, 100)`.
- **Birim fiyat** = `price × price_b × (1 + 0,03 kalite + 0,015 Ar-Ge urun + 0,03 [kampus] + 0,04 [iatf ve otomotiv] + mod (premium +0,12 / ekonomik −0,08))`.
- **Birim maliyet** (temel = fiyatın payı):
  - malzeme = `price × 0,46 × infl_b × (1 − 0,25 + 0,25 fx) × max(0,5; 1 − 0,05 ekipman − 0,02 Ar-Ge malzeme − entegrasyon − 0,08 [entegre]) × (ekonomik 0,88 / premium 1,10)`
  - işçilik = `price × 0,16 × wage × max(0,2; 1 − 0,22 robot − 0,10 paket − 0,03 Ar-Ge otomasyon − 0,15 [megafabrika bu kol])`
  - enerji kWh = `kwh × max(0,4; 1 − 0,10 iklim − 0,05 verim − 0,03 Ar-Ge enerji − 0,04 [iso50001])`; parası şirket enerji dengesinden (bölüm 8) kWh başına ortalama satın alma maliyetiyle.
  - Entegrasyon (fabrikalar arası malzeme): üst kol tesisi kapasitesi varsa alt kolun malzemesi `−0,10 × min(1, cap_üst / cap_alt)`. Çiftler: tekstil→mobilya, plastik→elektronik, metal→otomotiv, metal→inşaat, elektronik→otomotiv. İç taşıma hacmi = bu oran × alt kol üretimi × alt kol `vol` × 0,5 (lojistiğe eklenir).
- **Stok kapasitesi** = `cap × STOCK_PERIODS[depo]` × (1 + 0,10 × Σ depo parseli lv).
- **Sabit gider** (dönem) = `book × FAC_OPEX_BPS / 10000` (kapalıyken %20) → `opex`.
- `expansionQuote(g, b, e)`: bedel, süre, alan, kademe engeli, kapasite etkisi (adet), dönemlik sabit gider, tahmini marjinal kâr/dönem (bugünkü makro ve pazar payıyla, yeni kapasitenin satış oranı = son dönem kullanım oranı) ve geri dönüş (dönem; kâr ≤ 0 ise null).
- **Engel fonksiyonları** (komut, arayüz ve botlar ortak): `expBlock(g, b, e)`, `parcelBlock`, `useBlock`, `fleetBlock`, `energyBlock`, `researchBlock`, `megaBlock`, `stakeBlock`, `takeoverBlock` … boş dize = serbest, aksi Türkçe neden.

## 7. Dönem işleme sırası (`tick.ts`, `corpTick(g)`)
Her dönem p için:
1. `m = macro(seed, p)`.
2. `done ≤ p` yapımlar tamamlanır (seviye artışı; mega aşaması; enerji adedi; Ar-Ge seviyesi). Tamamlanan genişletmede kalite +5 itibar (yalnız kalite), prestij puanı itibar olarak.
3. Sahip olunan kollar için tesis açılır.
4. **Sabit giderler** (sırayla, her biri karşılanabiliyorsa): kira (ödenemezse parsel `missed++`, 3 olunca kira biter, üstündeki yapıların `bbook`'u zarar yazılır, parsel silinir; ödenince `missed = 0`), sertifika bakımı (`cert`; ödenemezse itibar −1), enerji tesisi bakımı (`emaint`; ödenemezse o dönem kendi üretim yok), tesis sabit gideri (`opex`; ödenemezse itibar −1), araç sabit gideri (`logi`; ödenemezse filo o dönem çalışmaz), holding genel merkezi `hqbook × 1 / 10000` (`opex`).
5. **Üretim ve satış** (her kol): kapasite → sözleşmeler (eskiden yeniye, dönem kotası; toplu siparişte kalan miktar) → iç pazar payı (bölüm 9) → ihracat (bölüm 10, net fiyatı yüksek pazardan başlayarak) → kalan stok kapasitesine. `made = sevk + yeniStok − eskiStok` (0 ≤ made ≤ cap). Nakit yetmezse made, ödenebilen adede düşürülür (sevk de stok + made ile sınırlanır). Enerji ve lojistik şirket düzeyinde hesaplanıp kollara hacim/kWh oranında dağıtılır.
6. **Rakipler ve bağlı şirketler** (bölüm 11).
7. **Sözleşmeler**: kota eksiği → ceza (`eksik × fiyat × penalty / 10000`, ödenebildiği kadar, `pen`), itibar −2; güvenilirlik gecikmesi: `floor(teslim × (10000 − rel) / 10000)` adet için cezanın %25'i; `left−−`; biten sözleşme eksiksizse itibar +10 (ihale/ihracat +20), eksikliyse −10.
8. Teklif yenileme (`p ≥ offPd + OFFER_EVERY`): süresi geçen teklifler silinir, yeni teklifler üretilir, `offPd = p`.
9. `hist` (tesis ve şirket faaliyet kârı), `flow`, `mkt`, `made` güncellenir; terfi kontrolü.

## 8. Enerji (`energy.ts`)
Şirket düzeyi, dönem başına. Talep E = Σ made_b × kWh_b.
- Güneş = Σ güneş parseli lv × 12.000 × `solar(p)`, `solar = π × max(0, sin(π(h − 6)/12))`, h = (p + saat kaydırması) mod 24 (ortalama 1). Rüzgâr = Σ rüzgâr lv × 22.000 × `0,4 + 1,2 × karma(tohum, p)/2^32` (ortalama 1). Bölge `energyBps` verimi ekler.
- Depolama yumuşatması: s = min(1, 0,25 × depolama); kullanılabilir yenilenebilir = `(1 − s) × anlık + s × ortalama`.
- Santral: `santral × 320.000` (+ enerji kompleksi 1.500.000) kWh kapasite, yalnız açığı kapatacak kadar çalışır; yakıt = kWh × enerji fiyatı × `PLANT_FUEL_PERCENT` (kompleks %35).
- Şebeke: kalan açık × `ENERGY_PRICE × energy`.
- Fazla yenilenebilir: `FEED_IN_PERCENT` fiyatla, dönem üretiminin en çok `FEED_IN_CAP_PERCENT`'i satılır (`esale`), kalanı boşa gider. Santral fazla üretmez → enerji satışı sınırsız para açığı oluşturamaz.
- Bakım: depolama ve santral `maint`; güneş/rüzgâr parselleri `bbook × 3 / 10000` (`emaint`).
- `energyReport(g)`: talep, kaynak dağılımı, kWh başı maliyet, tasarruf, satış, öz üretim oranı.

## 9. Pazar ve pazar payı (`market.ts`)
Sektör iç talebi `D_b = round(D0_b × demand_b × (1 + 0,10 [sanayisehri]))`, `D0_b = round(0,95 × Σ (data.ts RIVALS kolu b: lines × FAC[b].q))` (sabit).
- Rakipler: o koldaki oyuncu tesisi (arz = stok + kapasite − sözleşme teslimi), bağımsız rakipler ve bağlı şirketler (arz = cap). Çekicilik `A = (kalite/70)² × r`; oyuncu tesisinde `r = 0,85 + rep/2000` × (ekonomik 1,10 / premium 0,92); rakipte 1, bağlı şirkette 1 + 0,02 × hq.
- Dağıtım: `w = arz × A`; pay `floor(D × w / Σw)`, arzla sınırlı; artan talep bir tur daha kalan arzı olanlara w oranında dağıtılır. Tam sayı, deterministik sıra (oyuncu, sonra RIVALS sırası).
- Sonuç `mkt[b] = { d, p (oyuncu tesisi), h (oyuncu + bağlı şirketler) }`. Doygunluk: oyuncu kapasitesi pazarı aşarsa satamaz → ihracat, sözleşme, satın alma veya başka kol gerekir.

## 10. Kurumsal ticaret ve ihracat (`contracts.ts`)
- Teklif üretimi (tohum ⊕ p): kapasitesi olan kollardan `OFFER_COUNT` teklif. Tür: tedarik %55, toplu %15, özel %10, ihale %12 (kademe ≥ 3), ihracat %8 (girilmiş pazar varsa). qty = kapasite × (0,10–0,45) (toplu: toplam kapasite × 2–6, süre 6–12); süre 24–96; fiyat = birim fiyat × (0,95–1,15) × (1 + bias) (özel ×1,25 ve kalite ≥ 80 ister; ihale ×0,92); ceiling = fiyat × (1,02–1,12); penalty 1000–2500 bps; minRep 200–700; sertifika: tedarik %50 iso9001, ihale iso9001 (ve %40 iso14001), otomotivde %50 iatf; ihracatta pazarın sertifikası. `expires = p + 6`.
- `offerAccept`: kademe sınırı `MAX_CONTRACTS[tier]`, itibar, sertifika, pazar. `offerCounter` (bir kez): fiyat × 1,08 ≤ ceiling ise sözleşme o fiyatla başlar, aksi halde müşteri çekilir (teklif silinir). `tenderBid {id, price}`: rakip en düşük teklif = fiyat × (0,90 + 0,12 × karma(id)/2^32); oyuncu ≤ rakip ve ≥ birim maliyet × 0,7 ise kazanır, sözleşme oyuncu fiyatıyla; aksi halde teklif silinir.
- `contractRisk(g, offer)`: mevcut kapasite, bağlı kota, yeni kullanım oranı, dönemlik beklenen eksik, beklenen toplam ceza, işletme sermayesi (3 dönem değişken maliyet), ek nakliye hacmi ve filo kapasitesi, güvenilirlik, karar ("guvenli" / "riskli" / "asiri"). Kabul ekranında gösterilir.
- İhracat: girilmiş pazar m için kol b'de ek talep `X = D_b × demandP% × exportDemand × (1 + 0,25 [uluslararasibolge] + 0,30 [ihracatmerkezi]) × (kureselag 2)`. Fiyat = birim fiyat × priceP% × fx × (kureselag 1,06). Navlun = fiyat × freightP% × (1 − bölge exportBps − 0,35 [ihracatmerkezi]) → `logi`; gümrük tariffP% → `tax`. İhracat sözleşmesinde fiyat teslim dönemi fx'iyle çarpılır.
- Lojistik (`logistics.ts`): hacim V = Σ sevk × vol + iç taşıma. Filo kapasitesi F = Σ araç cap × (1 + min(0,6; 0,10 × Σ dağıtım lv) + min(0,45; 0,05 × Σ lojistik genişletme lv)); filo sabit gideri ödenmediyse F = 0. Kendi taşınan = min(V, F), kalan üçüncü taraf. Maliyet = araç sabit + kendi × ort. yakıt × (0,5 + 0,5 enerji) + 3. taraf × `FREIGHT_3PL` × (0,5 + 0,5 enerji); hepsi × (1 − indirimler: Ar-Ge lojistik 0,03/lv, lojistik genişletme 0,08 × ort. lv, dağıtım 0,06/lv en çok 0,30, kompleks 0,05/lv, lojistikmerkezi 0,20, en iyi bölge freightBps), en az ×0,4. Güvenilirlik = (kendi × 9700 + 3. taraf × 9200)/V + 100 × Σ dağıtım lv + 150 [lojistikmerkezi], ≤ 9950. Araç yanaşma sınırı: araç sayısı ≤ 10 + 15 × Σ lojistik genişletme lv + 25 × Σ dağıtım lv. `logisticsReport(g)`: kendi filo ve 3. taraf karşılaştırması (bu dönem ve "tamamen 3. taraf olsaydı").

## 11. Rakipler, satın alma, holding (`rivals.ts`, `holding.ts`)
`emptyCorp` 16 rakibi `RIVALS`'tan kurar: cap = lines × q, q = spec.q, varlık = cap × birim varlık (`FAC[b].line / FAC[b].q × RIVAL_ASSET_MULT`), borç = varlık × lev / 10000, kasa = varlık × %5.
- **Dönem** (birleşmemiş her rakip): satış pazardan; birim maliyet oranı = `(0,46 infl + 0,16 wage + 0,08 enerji + 0,06) × verim` (agresif 1,02, dengeli 1,00, temkinli 0,98; bağlı şirkette × (1 − 0,06 restr − 0,02 hq − 0,03 [genelmerkez])); kâr = hasılat × price_b − maliyet − sabit (varlık × 3 bps) − faiz (borç × 4 bps × rate) − vergi %5. Kâr kasaya; zarar kasadan, yetmezse borca. Bağımsız rakip pozitif kârın %30'unu temettü dağıtır: oyuncuya `× own / SHARES` (`div`). Bağlı şirket `payout` oranında temettü öder (`div`).
- **Büyüme/küçülme** (6 dönemde bir, `(p + seed) mod 6 = 0`): kullanım u = sold/cap. Agresif: u ≥ 0,75 → cap ×1,05 (bedel kasadan, yetmezse borç; borç/varlık < 0,8 iken). Dengeli: u ≥ 0,85 ve kasa yeterli → ×1,04. Temkinli: u ≥ 0,9 ve kasa ≥ 2× bedel → ×1,03. Durgunlukta büyüme yalnız karma tek ise. Son 12 dönem kâr toplamı < 0 → cap ×0,96, serbest kalan varlığın yarısı kasaya. Kasa > 48 dönem sabit gider → fazlanın yarısıyla borç ödenir. Kapasite (gelir kapasitesi = cap × fiyat) başlangıcın `RIVAL_CAP_MIN..RIVAL_CAP_MAX` katı içinde.
- **Tepki**: oyuncu holding payı o kolda ≥ %40 → agresif kalite +1 (en çok 95, sabit gider +%2); temkinli ve pay ≥ %50 ve pivots < 2 → kâr/talep oranı en iyi başka kola geçer, `cap = round(cap × price_eski / price_yeni)`, bedel varlığın %10'u. Bağlı şirket politikası: büyü (agresif kuralı, yalnız kendi kasası), koru (büyüme yok, borç öder), küçült (6 dönemde %4 küçülür, varlığın yarısı kasaya).
- **Değerleme** `rivalValue(r, m)`: NA = cap × birim varlık + kasa − borç; E = son 24 dönem kâr ortalaması; değer = max(1, max(NA/2, NA + EARN_MULT × max(0, E)) − (E < 0 ? 24 × |E| : 0)). Hisse fiyatı `pps = max(1, floor(değer / SHARES))`. Sıkıntılı: borç/varlık > 0,7 veya son 12 dönemden 8'i zarar.
- **Pay alım-satım** (kademe ≥ 3): ask = `ceil(pps × (10000 + SPREAD_BPS)/10000 × (1 + own/SHARES/2))`, bid = `floor(pps × (10000 − SPREAD_BPS)/10000)`; `quote` (birim) değiştiyse reddedilir. `stakeBuy` en çok `MARKET_STAKE_MAX`. Satışta ortalama maliyet `mulDiv(paid, qty, own)`; fark gain/loss.
- **Devralma** (`takeover {rival, price}`, kademe ≥ 4, bağlı şirket sınırı `MAX_SUBS[hq] (+3 genelmerkez)`): kalan pay × price ödenir. Rezervasyon `r = pps × (1 + prim)`, prim bps = CONTROL_PREMIUM − 2000 [sıkıntılı] − 500 × floor(own/100000) + 1000 [agresif] − 1000 [durgunluk], en az 500. price ≥ r → kabul: status "bagli", own = SHARES, paid += toplam, policy "koru", payout 5000. price ≥ 0,85 r → karşı fiyat `ask = r, askUntil = p + 6`. Aksi red. 24 dönemde en çok 3 deneme (`tries/triesPd`). Şirketin borcu şirkette kalır (oyuncu bilançosunda değil; özkaynak yöntemi; konsolide raporda gösterilir).
- **Holding** (`holdingFound`, kademe 5; seviye 2 kademe 6, seviye 3 kademe 7): `HQ_COST[hq+1]` → `hqbook`. Etkiler: bağlı şirket sınırı, sinerji.
- `subPolicy {rival, policy, payout}`; `subInject {rival, amount}` (nakit → şirket kasası, `inj +=`); `subSweep {rival, amount}` (holding şart; şirket kasasında 24 dönem sabit gider kalır; önce `inj` geri döner — gelir değil, defter ↓ — kalanı `div`); `subRestructure` (değerin %4'ü gider `restr`; en çok 3; maliyet −%6, cap −%8); `subSell` (değer × %90; fark gain/loss; şirket bağımsız döner, own/paid/inj = 0); `subMerge` (holding şart, aynı kolda tesis şart, şirket borcu 0 şart): bedel değer × %5 (`restr`); tesis `acq += cap × %80`; şirket kasası oyuncuya; tesis `book += max(0, paid + inj − kasa)`, kasa > paid + inj ise fark `gain`; status "birlesti", cap 0 (pazardan kalıcı çıkar).
- Sonsuz para önlemi: alış ≥ değer × (1 + prim), satış = değer × 0,9; değerleme kazancın en çok 72 dönemini sayar; sermaye koyma değeri en çok 1:1 artırır; çekme önce sermayeyi iade eder. Simülasyon açık aramasıyla doğrulanır.

## 12. Arazi (`land.ts`)
- `parcelBuy {region}` (kademe, bölge sınırı `max` (+6 uluslararası bölge mega projesiyle), toplam `MAX_PARCELS`): fiyat = `price × (1 + 0,10c)`. `parcelLease {region}`: kira `rent` her dönem (`rent`), defter yok. Yalnız `leaseOk` yapılar kiralık arsaya.
- Piyasa değeri `parcelValue(p, pd, m) = paid × (1 + min(APPRECIATION_CAP_BPS, apprBps × (pd − since))/10000) × (1 + 0,10c)`.
- `parcelBuild {parcel, use, branch}`: boş parselde kullanım seçilir (fabrika için sahip olunan kol), sonra seviye 1..3; bedel `USES[use].cost[lv]` → `bbook`; süre `USES[use].build × (1 + lv/2)`; kullanım değiştirilemez.
- `parcelSell {parcel}`: satın alınmışsa satış = piyasa × (1 − %5) + `bbook × %50`; fark (− `paid − bbook`) gain/loss. Kiralıksa kira sona erer, `bbook × %30` geri alınır, kalanı zarar. Süren yapımı olan parsel satılamaz; fabrika parselinin alanı kullanılıyorsa (alan eksiye düşecekse) satılamaz.

## 13. Filo ve enerji yatırımı
`fleetBuy {vehicle, qty}` (kademe, `MAX_VEHICLES`, yanaşma sınırı) → `fbook += price × qty`; `fleetSell` → nakit `price × resale%`, defter `price × qty` düşer, fark zarar. `energyBuild {energy}` (kademe, `max`) → `ebook`; yapım süresi: depolama 4, santral 36, verim 2 dönem; adet yapım bitince artar. `energySell` → %60 geri, kalanı zarar.

## 14. Ar-Ge, sertifika, pazar, prestij, mega proje
- `research {research}`: bedel `base × growth^lv × (1 − 0,25 [arastirma])` → gider `res`; süre `build × (1 + lv/2) × (1 − 0,3 [arastirma]) × (1 − en iyi bölge researchBps)`; seviye bitince artar; aynı alanda tek yapım; en çok `RESEARCH_MAX`.
- `certBuy {cert}` → gider `cert`, itibar +40 (ce +30), dönemlik bakım. `marketEnter {market}` (kademe, sertifika) → gider `cert`, itibar +20.
- `prestigeBuy {prestige}` → `pbook` (satılamaz), itibar + puan; 3B dünyada görünür.
- `megaStart {mega, branch?}`: kademe; sıradaki aşama (ph); bedel `cost × costP%`, süre `time × timeP%`; `MEGA_SLOTS` eşzamanlı; aşama bitince `ph++`; 5 aşama bitince etki ve itibar + prestij/2. Aşama bedeli `mega[id].book`'a.
- Eşzamanlı yapım (mega hariç) `BUILD_SLOTS[tier]`.

## 15. Kriz ve kurtarma
- `loanRestructure`: kredi varsa, 24 dönemde bir: her kredide `left = min(60, left × 2)`, `interestLeft += balance × %8` (gelecek faiz; borç değil), `missed = 0`. Kredi notuna etkisi: geciken taksit sayacı korunur.
- `rescueLoan {qty}`: kredi sayısı < `MAX_LOANS`; teminat = Σ satın alınmış parsel piyasa değeri + (Σ tesis book + fbook + ebook)/2; en çok teminatın %40'ı − açık kurtarma kredisi bakiyesi. Kredi türü `kurtarma` (catalog.ts; normal `borrow` ile kullanılamaz).
- Varlık satışı (parsel, genişletme sökme `expSell` %40, araç %50, enerji %60, pay, bağlı şirket), `facClose/facOpen` (kapalıyken sabit gider %20), `facStaff {branch, qty: 60|80|100}` (kapasite ve işçilik birlikte düşer), `facMode` (ekonomik: ucuz, düşük kalite, daha çok talep; premium: pahalı, kalite ister — kalite merkezi ≥ 1).
- Oyun kurtarılamaz olmaz: atölye ve ağ her zaman çalışır, maaş ve cezalar kasayı eksiye düşürmez, kurumsal sabit giderler ödenemezse borç birikmez, gerçek para hiçbir kurtarma yolunun şartı değildir.

## 16. Finans raporları (`finance.ts`)
`balanceSheet(g)` (varlık kalemleri ayrı ayrı, kredi borcu, özkaynak = sermaye + birikmiş kâr + dış kaynak; toplam eşitliği), `incomeStatement(g)` (bölüm bazında: atölye, ağ, sanayi, sipariş, kurumsal iç pazar/sözleşme/ihracat, temettü, enerji, finans; giderler), `cashFlow(g)` (son 24 dönem `flow`: faaliyet, yatırım, varlık satışı), `segments(g)` (kol bazında kapasite, kullanım, pazar payı, son dönem ve 24 dönem kârı, birim maliyet dağılımı), `workingCapital(g)` (dönen varlıklar − 24 dönemlik taksit), `roi(g)` (yatırım türü bazında defter değeri, 24 dönem kârı, geri dönüş), `consolidated(g)` (ana şirket + bağlı şirketler: hasılat, kâr, varlık, borç), `valuation(g)` (şirket değeri kalemleri). Hepsi saf ve yalnız okur.

## 17. Görsel ve olaylar
`empireView(g)` (`view.ts`, saf; bozuk/eksik kayıtta boş görünüm döner): kademe; kol başına tesis (hat, robot, depo, kalite, paket, lojistik seviyeleri, kapalı, kullanım oranı); parseller (bölge, kullanım, seviye); filo adetleri; enerji (güneş lv, rüzgâr lv, depolama, santral); hq; mega projeler (ph); prestij kimlikleri; süren yapımlar. `src/engine` yalnız bunu okur; ekonomi komutu çağırmaz.

## 18. Kayıt
Yeni SQLite tablosu yok; `factory_save` JSON'una `corp` alanı. `upgradeGame` eksikse `emptyCorp()` ekler (`on: false`); `upgradeCorp` gelecekte eksik alanları doldurur. `validateCorp(g)` bütün alanları, aralıkları, kimlikleri, durum tutarlılığını (bagli ⇒ own = SHARES; birlesti ⇒ cap = 0; stok qty=0 ⇔ cost=0; seviyeler ≤ max; alan; yapım kimlikleri benzersiz; `on` ise yapımlar `done > pd`) denetler.

## 19. Fiyat eğrisi (Opus kararı, simülasyonla ayarlanır)
Ölçüm noktası: 180. günde özkaynak ≈ 300 mn TL, gün başına ≈ 2 mn TL. Hedef yatırım basamakları:
- Tesis genişletme: 3–60 mn TL ilk hat; seviye ×1,55–1,9. İlk hat ≈ 150 dönemde, 4. hat ≈ 600 dönemde kendini öder.
- Arsa ve yapılar: 6 mn – 2 mr TL parsel; fabrika binası 8–48 mn; dağıtım merkezi 25–140 mn; kompleks 1,2–7 mr.
- Lojistik filo: 1,2–7,5 mn araç; tam dolulukta 3. tarafın ~%45 maliyeti (≈ 170–300 dönem geri dönüş).
- Enerji: güneş/rüzgâr 30–300 mn; santral 650 mn; geri dönüş 400–700 dönem, fiyat şokuna karşı sigorta.
- Rakip devralma: 50 mn (küçük mobilya) – 5 mr TL (büyümüş otomotiv); holding 1,5–20 mr.
- Mega projeler: 4 mr – 900 mr TL; uluslararası sanayi ağı 900 mr.
- Prestij: 20 mn – 150 mr.
Simülasyon sonuçları ve ayarlamalar: `qa/empire-simulation.json` ve bu belgenin "Denge" eki.

## 20. API (modül sahipliği)
- `state.ts`: `emptyCorp()`, `cloneCorp(c)`, `upgradeCorp(raw)`, `validateCorp(g)`, `corpAssets(c)`, `corpProfit(c)`, `corpOf(g)`, `period(g, t)`, `corpSeed(g)`, `pay(g, amount)` (kasa→banka), `need(ok, msg)`.
- `macro.ts`: `macro`, `forecast`, `phaseName`, `eventLabel`.
- `facility.ts`: `branchOwnedCorp` (= production `branchOwned`), `ensureFacilities`, `expCost`, `buildTime`, `slotsFree`, `capOf`, `qualityOf`, `unitPrice`, `unitCosts`, `stockCap`, `expansionQuote`, `expBlock`, `employeesOf`.
- `energy.ts`: `energyBalance(g, m, demandKwh)`, `energyReport`, `energyBlock`.
- `logistics.ts`: `fleetCap`, `logisticsCost(g, m, volume)`, `reliability`, `dockLimit`, `fleetBlock`, `logisticsReport`.
- `market.ts`: `D0`, `demandOf(g, b, m)`, `allocate(D, entries)`.
- `rivals.ts`: `initRivals`, `stepRivals(g, m, p)`, `rivalValue`, `sharePrice`, `quoteStake`, `reservation`, `distressed`, `stakeBlock`, `takeoverBlock`.
- `contracts.ts`: `generateOffers(g, p)`, `contractRisk(g, offer)`, `exportDemand`, `exportPrice`, `deliverContracts`.
- `land.ts`: `parcelPrice`, `parcelValue`, `parcelBlock`, `useBlock`, `useCost`.
- `tier.ts`: `tierMetrics`, `meets`, `currentTier`, `promote`, `companyValue`.
- `tick.ts`: `corpDue(g, now)`, `corpTick(g)`.
- `commands.ts`: `corpCommand(g, cmd, arg)` — bütün komutlar; `researchBlock`, `megaBlock`, `certBlock`, `marketBlock`, `prestigeBlock`, `holdingBlock`, sözleşme ve holding komut kuralları.
- `finance.ts`: bölüm 16.
- `view.ts`: `empireView`.
- `index.ts`: dışa aktarım toplayıcısı.

## 21. Denge sonuçları (simülasyon eki)
Kaynak: `qa/empire-simulation.{json,md}` (10.000 deterministik koşu, 10 strateji × 14/60/180/365 gün, 4 işçi, 1.590 sn) ve
düzeltme sonrası 80 koşuluk doğrulama (`--plan=60:5,180:3`).
- Değişmez ihlali 0; kayıt gidiş-dönüş 10.000/10.000; çevrimdışı 8 saat / 30 gün eşleşmesi 0 sapma; motor engeli "serbest" dediği halde reddedilen komut 0 / 263.451.
- Kademe: K2 ≈ 42–55. gün, K3 ≈ 80–107, K4 ≈ 111–135 (borçlu strateji daha geç); yüksek sermaye K5'e ≈ 132–137. günde. K6/K7 365 günde kimse: bağlı şirket, pazar ve mega şartları uzun oyun hedefidir.
- Makro: en büyük tek dönem özkaynak düşüşü %2,42; servet silen olay yok. Kriz yaşayan borçlu koşularda kilitlenme 0 (kurtarma kredisi ve yapılandırma her zaman açık).
- Açık araması: pay al-sat (−%3,9 anında), devralma döngüsü (−%25,8), birleşme, enerji fazlası satışı (net negatif), filo ve genişletme söküm döngüleri (−%60) zararlı; tekrar ödül reddedilir; büyük tutarlar reddedilir. Ödül (`grant`) MONEY_MAX üstüne taşabilir ama gerçek satın alma tutarlarıyla erişilemez.
- **Opus düzeltmesi:** arsa değer artışı 4–7 bps/dönem idi; al-tut-sat döngüsü risksiz %40/30 gün getiriyle geç oyunda üretimden üstündü. `REGIONS.apprBps` 1–3 bps'e indirildi (osb 2, liman 1, koridor 2, teknopark 3, serbest 2, uluslararası 2); döngü en iyi %20/30 gün.
- Geç oyun: 180+ günde atıl nakit yüksek, ama uygulanabilir yatırım (≈ 50 mr TL) ve sonlu yatırım bedeli (≈ 380 mr TL) tükenmiyor; yalnız yüksek sermaye stratejisi ≈ 180–190. günde kademe kilitli olmayan sonlu seçenekleri bitiriyor (sonraki adım: K6 şartlarına yönelik bot davranışı ve yeni yutaklar).


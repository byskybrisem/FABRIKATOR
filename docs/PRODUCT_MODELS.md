# Ürün 3B modelleri — bağlayıcı sözleşme

Bu belge ağ ürünlerinin ve ham maddelerinin (katalogda `store === "net"`, 150 kimlik) 3B
modellerinin kurallarıdır. Modeller hem oyundaki 3B sahnede (bant, sanayi parseli, lojistik)
hem de arayüz küçük görsellerinde (`assets/products/net/<id>.png`) kullanılır.

## Neden
Önceki sürümde ağ ürünleri katalogdaki `family` alanından 19 jenerik arketipten (koli, levha,
blok, silindir…) kimlik karmasıyla türetiliyordu: yatak "blok", iç kapı "levha", ofis koltuğu
"sandalye", tişört/gömlek/kot pantolon "koli" görünüyordu. Bu sürümde her net kimliğin kendine
özgü, elle tasarlanmış bir modeli vardır.

## Değişmeyenler
- Ekonomi ve katalog verisi (`src/production/*`) değişmez; `family` alanı yalnız geriye dönük
  uyum için kalır, model seçiminde kullanılmaz.
- Kayıt şeması değişmez (model yalnız kimlikten çizilir; kayda bir şey yazılmaz).
- Eski prefablar (`PREFABS`: chair, table, shelf, board, kit, pallet, roller, `<sektör>:product`,
  `<sektör>:material`) ve arketipleri (`ARCHETYPES`) yerinde kalır; bunların arayüz görselleri
  ayrı WebP dosyalarıdır.
- 3B motor ekonomiyi okumaz/yazmaz; modeller saf veri + geometri üretimidir.

## Dosya düzeni
- `src/engine/models/products/kit.ts` — yardımcılar, ortak malzeme renkleri, aşama tabanları.
  Katalog içe aktarmaz.
- `src/engine/models/products/<kol>.ts` — kol başına `MODELS: Record<string, ModelFn>`;
  `furniture, textile, plastics, food, metal, building, electronics, automotive`. Bir kimlik
  katalogdaki `branch` alanına göre tek dosyadadır (ham maddeler dahil).
- `src/engine/models/products/index.ts` — birleşik kayıt `PRODUCT_MODELS`, `stageOf(id)`,
  `productParts(id)` (aşama tabanı eklenmiş son parça listesi).
- `ModelFn = (c: Palette) => PartSpec[]`; `c = paletteFromColor(item.color, id)`. `c.main`
  ürünün baskın gövde rengidir (katalog rengi); diğer renkler gerçekçi sabitlerdir.

## Geometri ilkelleri (`PartSpec`)
`shape`: `box | cyl | cone | sph | tor`. `size` daima parçanın eksen hizalı sınır kutusudur
(döndürmeden önce): x genişlik, y yükseklik, z derinlik.
- `cyl`: y ekseninde silindir (10 dilim), çap x/z, boy y.
- `cone`: y ekseninde kesik koni, `taper` = üst yarıçap / alt yarıçap (0–1, 0.05 adımlı önbellek).
- `sph`: küre/elipsoid (12×8).
- `tor`: XY düzleminde halka (z'ye bakar), `tube` = halka kalınlığı / dış çap (0.1–0.5);
  dış çap x/y, derinlik z. Lastik, conta, kulp, direksiyon vb.
- `rot`: Euler (radyan). `tile`: parçanın atlas dokusu (aşağıda). `tag`: isteğe bağlı alt
  montaj adı (çizimde kullanılmaz; testler zorunlu parçaları bununla denetler).

## Malzeme ve renk
Tek paylaşılan malzeme (köşe rengi + doku atlası, `woodMaterial`); parça başına atlas döşemesi:
- `wood`: ahşap damarı (masif ahşap, kontrplak kenarı, palet).
- `steel`: fırçalanmış metal (çelik, alüminyum, krom, bakır, cam).
- `concrete`: ince mat gren — plastik, kumaş, sünger, seramik, kâğıt/karton, gıda, boya.
- `hazard`: sarı-siyah ikaz şeridi (yalnız küçük vurgular).
Ortak renk sabitleri `kit.ts`'te (`COL`): ahşap açık/koyu, çelik, koyu çelik, krom, kauçuk,
siyah plastik, cam, karton, kâğıt beyazı, etiket kırmızısı vb. Aynı malzeme her üründe aynı
renk sabitini kullanır.

## Ölçek ve yerleşim
- Birim metre, "bant ölçeği": model sınır kutusu x ≤ 1.0, z ≤ 1.0, y ≤ 1.0 (aşama tabanı
  dahil ≤ 1.1); en büyük kenar ≥ 0.22. Model içi oranlar gerçekçidir (büyük mobilya küçültülür,
  küçük parçalar birkaç adetlik grup/karta dizilir).
- Taban y = 0'da, x/z merkezi orijinde (±0.06).
- Ön yüz +z yönüne bakar (kamera +x/+z köşesinden bakar): kapı kolu, koltuk önü, ekran,
  etiket, düğmeler +z (gerekirse +x) yüzünde.
- Bütçe: model başına ≤ 60 parça ve ≤ 4000 köşe (birleşik, indekssiz).

## Aşama dili (hammadde / yarı mamul / nihai)
`stageOf(id)`: `kind === "raw"` → `raw`; başka bir tarifin girdisi → `semi`; diğerleri → `final`.
Model fonksiyonu yalnız ürünün kendisini çizer; taban `productParts` tarafından otomatik eklenir:
- **raw — hammadde:** dökme/ambalajlı ham hâl (çuval, big-bag, varil, kütük, külçe istifi, balya)
  ve altında **ahşap palet** (`COL.pallet*`, ~0.07 m).
- **semi — yarı mamul:** işlenmiş ara ürün (levha, iplik bobini, kumaş topu, devre kartı,
  dişli…) ve altında **çelik taşıma tepsisi** (`COL.tray*`, ~0.03 m, ön kenarda sarı işaret).
- **final — nihai:** tabansız, serbest duran gerçek ürün (mobilya, giysi, ambalajlı gıda,
  cihaz, oto parçası).

## Zorunlu parçalar (testle denetlenir, `tag`)
- `yatak`: `mattress` (şilte), `base` (baza), `headboard` (başlık).
- `ic-kapi`: `frame` (kasa), `leaf` (kapı kanadı), `handle` (kol).
- `ofis-koltugu`: `casters` (tekerlekli yıldız ayak), `gasLift` (amortisör), `seat`, `backrest`,
  `armrest`.

## Görsel kontrol
- Küçük görseller: `npm run build:scene && node scripts/render-thumbs.mjs net` — tek model,
  sabit stüdyo ışığı, sabit kamera açısı, sınır küresine sabit oranlı kadraj.
- Önizleme kataloğu: `node scripts/render-catalog.mjs` → `qa/model-catalog/<kol>.png`
  (kol başına, aşamaya göre sıralı, ad + kimlik + aşama etiketiyle) ve `all.png`.
  Teslimden önce bütün sayfalar gözle denetlenir; kod testleri yeterli sayılmaz.

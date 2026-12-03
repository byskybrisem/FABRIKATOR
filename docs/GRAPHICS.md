# Grafik motoru ve yaşayan sanayi dünyası (Aşama 04)

Durum: **premium yarı gerçekçi izometrik 3B**. Aşama 02 motoru (three.js 0.187.0 + expo-gl ~58.0.4) korunarak üstüne Blender tabanlı varlık hattı, sanayi bölgesi, sektör fabrikaları, eklemli işçiler, lojistik araçları, gün/gece ve ses manzarası eklendi.

## Varlık hattı

```
scripts/blender/*.py  --(bpy 5.3, build.py)-->  assets/3d/glb/*.glb  (yerel, yeniden üretilebilir)
                                                assets/3d/previews/*.png, assets/3d/build-report.json
assets/3d/glb/*.glb   --(scripts/assets/pack.mjs)-->  src/engine/models/data/*.ts  (FBM1, depoda)
build-report.json     --(scripts/assets/manifest.mjs)-->  assets/3d/manifest.json (kaynak + lisans)
```

- **Blender kiti** (`scripts/blender/kit.py`): pahlı kutu, silindir, torna profili, prizma, boru; I profil, kolon, pano, motor, andon, raf, palet, konveyör, merdiven, korkuluk, çit, levha, sarmal kapı, pencere şeridi, sandviç duvar, silo, kanal. Bütün varlıklar deterministik betiklerdir (elle modelleme yok).
- **finish()**: parçaları birleştirir, animasyon düğümlerinin pivotlarını kurar, keskin kenar yumuşatma, dünya ölçekli kutu UV, **BVH ışın izlemeyle köşe başına ortam kapanması (AO)**, köşe rengi = palet rengi x AO, malzemeyi sınıfa indirger, **LOD1** üretir (küçük ayrıntılar çıkarılır + sadeleştirme).
- **Malzeme modeli**: yedi sınıf (metal, paint, matte, plastic, wood, glass, light). Renk köşe renginde olduğu için bütün varlıklar yedi materyali paylaşır. MEDIUM/HIGH profilde sınıf başına prosedürel normal + pürüzlülük ayrıntı dokusu (fırçalanmış metal, boya, beton tanesi, ahşap damarı), metal yansıması için tek PMREM ortam haritası (RoomEnvironment). LOW: Lambert, doku yok.
- **FBM1 paket biçimi** (`src/engine/models/format.ts`): konum uint16 (primitif sınır kutusunda), oktahedral normal 2 bayt, renk 3 bayt (gama 2), indis 16/32 bit; UV çözücüde üretilir. GLB'ye göre ~3 kat küçük. Base64 TS modülü: Metro tek pakette taşır, **dinamik import ile tembel çözülür**; sahibi olunmayan sektörün modeli belleğe girmez.
- **Artımlı derleme**: kit + paket kaynağının özeti değişmediyse paket atlanır; rapor her paketten sonra yazılır.

## Dünya düzeni

`src/engine/world/district.ts`: 20 m aralıklı parseller. Merkez (0,0) mobilya atölyesi; çevresinde açılış sırasına göre tekstil (20,0), plastik (0,20), gıda (20,20), metal (-20,0), inşaat malzemeleri (0,-20), elektronik (-20,20), otomotiv parçaları (20,-20); (-20,-20) lojistik sahası. Yollar x/z = ±10, ±30 (asfalt, kaldırım, bordür, şerit ve yaya geçidi tek birleşik geometri), kavşaklarda sokak lambaları, kenarda ağaçlar (InstancedMesh).

Parsel durumu kayıttan (`plotsOf`): **sahip olunan** (sektör fabrikası), **açılmaya hazır** (toplam satış ≥ açılış eşiği: inşaat sahası modeli), **kilitli** (çitli boş parsel). Haritadan satın alma yoktur; satın alma yalnız mevcut Sanayi ekranındaki gerçek komuttur.

## Sektör kimlikleri

Her sektör paketi: `hall` (yapı + dış ekipman), `line` (ana hat, animasyonlu), `tech2`, `tech3` (teknoloji seviyesinde görünür). Ayrıntı: `assets/3d/manifest.json` ve `assets/3d/previews/*.png`.

| Sektör | Yapı kimliği | Ana makine ve hareketler |
|---|---|---|
| Mobilya (atölye) | tuğla/ahşap atölye | panel ebatlama (bıçak), bant, seviye 2 matkap, seviye 3 CNC |
| Tekstil | tuğla, testere dişi çatı, nemlendirme santrali | dokuma tezgâhları: çözgü levendi, gücü çerçeveleri, tefe, kumaş levendi |
| Plastik | açık panel, granül siloları | enjeksiyon presi: vida, kalıp kapanması, robot alıcı |
| Gıda | beyaz hijyenik panel, un siloları | paketleme hattı: dolum, dikiş, çuval bandı |
| Metal | koyu oluklu çelik, baca | kesim presi: volan, koç vuruşu, bobin açıcı |
| İnşaat malzemeleri | beton, çimento siloları | blok presi: titreşimli hazne, tokmak, karıştırıcı |
| Elektronik | temiz oda, cam bölme | dizgi hattı: portal + kafa, reflow fırını ışıması |
| Otomotiv parçaları | mavi-gri panel, robot hücresi | CNC hücresi: kapı, iş mili, 6 eksenli robot |

## Oyun durumu -> görüntü

| Kayıt | Görüntü |
|---|---|
| `plants[s].queue > 0` | makine çalışır (animasyon sözlüğü), bant ürünü gerçek süreyle akar (`plantProgress`), sektör ekibi (`sectors[s].crew`) operatör/panel klibinde, hammadde paleti, süreç efekti, yeşil andon |
| süre doldu, kayıt kapanmadı | "bitti": ürünler bant ucunda toplanır, sarı andon yanıp söner, operatör boşaltır; raf **dolmaz** |
| `qty` artışı | raf dolar (2 adet = 1 görünür birim), kıvılcım, tamamlanma sesi |
| `qty` düşüşü (satış) | sevkiyat kamyonu + forklift |
| parti başlangıcı | girdi teslim kamyonu |
| `wear ≥ 8` | çalışırken titreşim, sürekli sarı andon (boşta) |
| `wear ≥ 10` | makine durur, kırmızı andon yanıp söner, duman, bakımcı makine başında inceler |
| `MACHINE_REPAIRED` | 5 sn bakım klibi + kıvılcım (bakım oyunda anlıktır; süren bir "bakımda" durumu gösterilmez) |
| `technology` 2/3 | `tech2`/`tech3` ekipmanı görünür, hareket hızı artar |
| atölye `level` 2/3 | matkap ünitesi / CNC kabini |
| `MATERIAL_PURCHASED` | atölyeye teslim kamyonu, forklift paletleri hammadde alanına taşır |
| atölye deposu düşüşü | atölyeden sevkiyat |

Animasyon sözlüğü (`src/engine/models/motion.ts`, `scripts/blender/README.md`): düğüm adının son eki hareketi belirler (warp, cloth, roll, spin, shaft1/2, sley, ram, clamp, slide, lift, shake, base/shoulder/elbow/wrist, door, belt, glow, lamp_*). Duran makine son pozunda kalır; hareket yalnız gerçek faza bağlıdır.

## İşçiler

`scripts/blender/assets/characters.py`: eklemli işçi (17 parça: kalça, gövde, yelek, baş, kask, kol/ön kol/eldiven, uyluk/baldır/bot). İş kıyafeti, reflektif şeritler, kask, eldiven, çelik burunlu bot, lojistikte fosforlu yelek. Görev renkleri kopya rengiyle (operatör, bakım, lojistik, sorumlu, temiz oda).

`src/engine/world/crowd.ts`: her parça türü tek **InstancedMesh** — bütün işçiler 17 çizim çağrısı, işçi sayısından bağımsız. Klipler: bekleme, yürüme, makine kullanma, pano, taşıma, bakım, depo kaldırma, inceleme (ileri kinematik, deri/kemik yok). Vardiya ekibi rampadan yürüyerek gelir, vardiya bitince ayrılır.

## Lojistik

`src/engine/world/logistics.ts`: kamyon (kapalı kasa / sal kasa; metal, inşaat, otomotiv sal kasa) yoldan gelir, rampada durur, parsel forklifti paletleri taşır (direk ve çatal kalkar), kamyon ayrılır. Yalnız gerçek olaylarla başlar; ekonomiye yazmaz, süreyi etkilemez. Eşzamanlı sefer sınırı profile göre (LOW 1, MEDIUM 2, HIGH 3).

## Gün/gece, ışık, efektler

- `daylight(hour)`: güneş açısı ve rengi, ortam ışığı, gökyüzü/sis rengi; gece hol ve sokak lambaları (ışıma materyali), HIGH'ta sıcak nokta ışıklar. Yerel saat dakikada bir uygulanır.
- Tek gölgeli anahtar ışık; gölge kamerası görünen bölgeyi izler (sabit maliyet).
- Parçacıklar (tek tampon): tekstil hav, plastik/otomotiv buhar, gıda un tozu, metal kıvılcım, inşaat tozu; arıza dumanı. LOW profilde sürekli efektler kapalı, arıza dumanı açık.

## Ses

`scripts/make-factory-sounds.py` (özgün sentez): sanayi uğultusu (döngü), pres darbesi, arıza ikazı (döngü), forklift, tamamlanma. `src/game/soundscape.ts` saf işlevle gerçek durumdan döngüleri ve tek seferlik sesleri türetir; `src/WorkshopAudio.tsx` yalnız Fabrika ekranı açık ve uygulama öndeyken, "Ortam sesi" ve "Efektler" tercihlerine uyarak çalar; arka planda durur.

## Performans

| Önlem | Uygulama |
|---|---|
| Instanced rendering | işçiler (parça başına), ürünler (bant/raf/hammadde), sokak lambası, ağaç |
| LOD | LOW profilde LOD1 gövdeler; yakınlık 0,9 altında küçük ayrıntılar gizlenir |
| Frustum culling | three varsayılanı; parsel ağları sınır küreleriyle |
| Materyal paylaşımı | yedi sınıf materyali + ayrıntı dokuları sahne başına bir kez |
| Geometri tekrar kullanımı | düğüm geometrisi örnekler arasında paylaşılır; statik gövdeler sınıf başına birleşir |
| Lazy loading | sektör paketi yalnız sahip olunduğunda dinamik import ile çözülür |
| Kaynak temizleme | `AssetManager` tek nokta; PMREM ortam haritası `SceneManager.dispose` ile bırakılır |
| Uyku | boşta sahne kare çizmez; yerinde bekleyen işçi sahneyi uyandırmaz |
| Arka plan | `AppState` / odak: çizim ve sesler durur; açılış menüsü açıkken sahne hiç kurulmaz (`sceneGate`) |
| Profil seçimi | Otomatik: cihaz sınıfı + `FrameGovernor` (3 sn yavaşlık veya art arda 3 aşırı yavaş kare: bir kademe düşer). Simülatörde (CI sanal makinesi, GPU garanti değil) otomatik LOW; fiziksel cihazlar etkilenmez |

Kare hızı: konteyner ve CI yazılım GL'dir (SwiftShader). Telefon GPU'sunda ölçüm yapılmadı; 30/60 fps hedefleri doğrulanmış sayılmaz. Ölçümler `QA_REPORT.md`.

## Lüks Fabrika görünümü (satın alınabilir, kozmetik)

`FactorySnapshot.luxury` kayıttaki `owned` listesinde `"luxury"` varsa açıktır (`luxuryOf`; alan yok/bozuksa kapalı). Sahne yalnız `snapshot` okur; ekonomiye yazmaz, oynanışı ve hızı değiştirmez. Yeni GLB/Blender varlığı yoktur: her şey çalışma zamanında prosedürel geometri, `DataTexture` ve malzeme parametresiyle kurulur.

![Normal ve lüks karşılaştırma](images/world/luxury-compare.jpg)

*Görüntü: yerel yazılım GL (SwiftShader) ile HIGH profil; gerçek cihaz görüntüsü değildir.*

| Öğe | Uygulama | Maliyet |
|---|---|---|
| Pirinç makine ve donanım | `metal` sınıfı materyalinin rengi/metalik/pürüzlülüğü yerinde değişir (`applyLuxuryMetal`): makine çerçevesi, korkuluk, sokak lambası direkleri | yeni materyal/çizim çağrısı yok |
| Parlatılmış zemin | atölye zemininin üstüne mermer dama (krem/koyu, altın derz), PBR'de pürüzlülük 0,1 / metalik 0,4; eski sarı yürüme yolu altına dönüşür | 1 çizim |
| Altın şeritler | korniş, lambri çıtası (sarmal kapıda kesilir), köşe pilastrı, zemin çerçevesi ve eşik | 1 çizim (birleşik, köşe rengi) |
| Premium tabela ve flamalar | koyu panel, altın çerçeve, dişli amblem; "FABRİKATÖR" piksel yazısı; arka duvarda iki asılı flama | tabela yazısı 1 çizim |
| Işıma şeritleri | korniş, tabela ve flama çubukları altında MeshBasic ışıma (ışık kaynağı değil) | 1 çizim (yalnız MEDIUM/HIGH) |
| Altın anahtar ışık | anahtar ışık ve hemisfer rengi sıcak altına karışır; gece ay ışığına yerini bırakır (`keyTintMix`) | sıfır |
| Vurgu lambaları | tabela önü ve zemin üstünde en fazla 2 gölgesiz PointLight | yalnız HIGH (`extraLights`) |

Kalite katmanları (`luxuryStyle(luxury, tier)`, saf işlev, `src/engine/luxury.ts`):

| Katman | Davranış |
|---|---|
| LOW | yalnız renk ve doku farkı: pirinç tonu, dama zemin (Lambert), altın ışık tonu. Yansıma, ışıma şeridi ve ek ışık **kapalı** (süs: 3 çizim) |
| MEDIUM | + parlatılmış metalik zemin, metalik pirinç, ışıma şeritleri (süs: 4 çizim), ek ışık yok |
| HIGH | + en fazla 2 vurgu lambası |

Bütçe: süsler en fazla `MAX_DECOR_DRAWS` (4) çizim çağrısı, ek ışık en fazla `MAX_ACCENT_LIGHTS` (2); süsler gölge atmaz. Lüks yokken süs hiç kurulmaz (bellek/çizim maliyeti sıfır).

Yaşam döngüsü: `FactoryScene.apply` bayrak değişince `setLuxury` ile sahneyi yeniden kurmadan açar/kapatır. Kapanışta süsler (`LuxuryDecor.dispose`) geometri, doku ve materyaliyle bırakılır, metal materyali ve ışık eski haline döner; vurgu lambaları `visible = false` olur (ışık sayısına girmez). Açılış/kapanışta ışık sayısı değiştiği için shader bir kez yeniden derlenir (satın alma anında tek seferlik). Sahne boştayken uyuma korunur (süsler animasyon istemez). Uygulanan doğrulama: `tests/engine.test.mjs` (bayrak, saf parametre seçimi, bütçe, aç/kapat, sızıntı) ve yerel `npm run test:scene` harness'inde `?luxury=1` + `__scene.setLuxury()` ile aç/kapat sonrası GPU geometri/doku sayıları başlangıçla birebir aynıdır.

Not: Sektör fabrikalarına altın şerit/süs eklenmedi; yalnız atölye (ana fabrika) süslenir, sektör makinelerinin metal kısımları pirinç tonu alır. Süsler atölye duvarlarının iç yüzüne (arka z = -7, sol x = -7) göre yerleşir; Blender kabuğu ve yedek prosedürel kabuk aynı yerleşimi paylaşır. Yedek prosedürel makine (`MachineRenderer`) pirinç tonu almaz.

## Yeni ürün, makine, sektör

- Ürün: `src/engine/prefabs.ts` `PREFABS` satırı veya `FAMILIES` ailesi (`familyPrefab(aile, kimlik)`: aynı kimlik her cihazda aynı model). Küçük görsel: `scene-harness/thumbs.ts` + `node scripts/render-thumbs.mjs`.
- Sektör/makine: `scripts/blender/assets/<sektör>.py` (`_hall.py` ortak yapı) -> `build.py` -> `pack.mjs` -> `manifest.mjs`. Animasyon için sözlükteki son ekler, yerleşim için işaretler (`mk.*`).

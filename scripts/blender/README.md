# Blender varlık hattı

Blender 5.3 (`pip install bpy==5.3.0`, Python 3.13; ücretsiz, GPL araç — üretilen modeller projenindir).
Bütün 3B modeller bu klasördeki deterministik Python betikleriyle üretilir; elle modelleme, harici veya ücretli varlık yoktur.

```
python scripts/blender/build.py [paket ...] [--force] [--previews]
node scripts/assets/pack.mjs          # GLB -> src/engine/models/data/*.ts (kompakt, tembel yüklenir)
```

- `kit.py`: palet (renk = sınıf + sRGB), temel biçimler (pahlı kutu, silindir, torna profili, prizma, boru), endüstriyel bileşenler (I profil, kolon, pano, motor, andon, raf, palet, konveyör, merdiven, korkuluk, çit, levha, sarmal kapı, pencere şeridi, sandviç duvar, depo/silo, havalandırma kanalı, kablo kanalı) ve `finish()`.
- `finish()`: parçaları birleştirir, animasyon düğümlerinin pivotunu kurar, keskin kenar yumuşatma, dünya ölçekli kutu UV, BVH ışın izlemeyle köşe başına ortam kapanması (AO), köşe rengi = palet rengi x AO, malzemeyi sınıf adına indirger (metal, paint, matte, plastic, wood, glass, light), LOD1 (lod=1 ayrıntılar çıkarılır + sadeleştirme).
- `build.py`: artımlı (kit + paket özeti), GLB dışa aktarma, Cycles önizleme, `assets/3d/build-report.json`.

## Koordinatlar

Blender Z yukarı. Oyun kamerası +x / -y tarafından bakar (glTF'te Blender +y = oyun -z).
Arka duvarlar +y ve -x tarafında, ön (kamera) -y ve +x.

Sanayi parseli 16 x 16 m, merkez (0,0). Hol x [-5.2, 7.6], y [-3.2, 5.2]; arka şerit y [5.6, 8], sol şerit x [-8, -5.6], ön avlu y [-8, -3.2]. Ortak hol `assets/_hall.py`.

## Paket ve varlık adları

Sektör paketi (`textile`, `plastics`, `food`, `metal`, `building`, `electronics`, `automotive`):
- `<s>.hall` statik yapı, `<s>.line` ana hat (her zaman), `<s>.tech2`, `<s>.tech3` teknoloji seviyesinde görünen ek ekipman.
- `<s>.line` işaretleri (`a.marker`): `belt0`, `belt1` (ürün yolu), `stock` (raf; dönüş = raf yönü), `raw` (hammadde paleti), `crew0..crew3` (operatör yeri; dönüş = bakış yönü, Blender XY açısı), `service` (bakım yeri), `fx` (süreç efekti), `smoke` (arıza dumanı). Hol işaretleri `dock`, `ramp`, `office` ortak.

Diğer paketler: `workshop` (mobilya atölyesi), `vehicles`, `district`, `characters`.

## Animasyon sözlüğü (düğüm adının son eki)

Motor parçayı adının son ekine göre oyun durumundan canlandırır (`src/engine/models/motion.ts`). Önek serbest (`a.sley`, `b.sley`).

| Ek | Hareket (Blender eksenleri) | Ne zaman |
|---|---|---|
| `warp`, `cloth`, `roll`, `roller` | X ekseni etrafında yavaş dönüş | çalışırken |
| `spin` / `spinx` / `spiny` | Z / X / Y etrafında hızlı dönüş | çalışırken |
| `shaft1`, `shaft2` | düşey ±0,06 m, ters faz | çalışırken |
| `sley` | X etrafında ±0,22 rad salınım | çalışırken |
| `ram` | düşey vuruş −0,3 m (hızlı iniş, yavaş çıkış) | çalışırken |
| `clamp` | X boyunca −0,35 m açılıp kapanma | çalışırken |
| `slide` / `slidey` | X / Y boyunca ±0,6 m / ±0,4 m | çalışırken |
| `lift` | düşey 0..0,5 m | çalışırken |
| `shake` | küçük titreşim | çalışırken |
| `base`, `shoulder`, `elbow`, `wrist` | robot kolu döngüsü (Z, X, X, X) | çalışırken |
| `door` | X boyunca +0,8 m açık (boşta), kapalı (çalışırken) | duruma göre |
| `belt` | bant yüzeyi doku kayması | çalışırken |
| `glow` | ışıma (fırın, ısıtıcı) | çalışırken |
| `lamp_red`, `lamp_amber`, `lamp_green` | andon: arıza / aşınma-bekleme / çalışma | duruma göre |
| `wheel` | Y etrafında dönüş (araç ilerlerken) | araç |
| `mast`, `forks` | düşey kaldırma (forklift) | araç |

Gerçekte olmayan durum gösterilmez: her hareket oyun kaydından okunur.

## Bütçe

Hol <= 9.000 üçgen, hat <= 8.000, teknoloji modülü <= 4.000, araç <= 2.500, işçi parçaları toplam <= 3.500 (17 parça, ~17 çizim çağrısı; 2026-12-06 anatomi düzeltmesinde 3.456).
Doku yok (renk köşe renginde); çalışma zamanı sınıf başına paylaşılan materyal + prosedürel ayrıntı dokusu kullanır.

## Lisans

Bütün çıktılar bu depoda üretilmiş özgün varlıklardır (`assets/3d/manifest.json`, lisans `original`). Üçüncü taraf model, doku veya ses yoktur.

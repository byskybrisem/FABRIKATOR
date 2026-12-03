# 3B varlıklar

`manifest.json` oyundaki her 3B varlığın kaydıdır: kimlik, tür, kaynak, paket, üretim betiği, üçgen sayısı, animasyon düğümleri ve lisans. `node scripts/assets/manifest.mjs` Blender kayıtlarını `build-report.json`'dan yeniler. `tests/engine.test.mjs` ve `tests/world.test.mjs` kaydı, paketleri ve bütçeleri doğrular.

## Kaynaklar

- `blender`: `scripts/blender/assets/<paket>.py` deterministik bpy betiği (Blender 5.3). Çıktı `glb/<paket>.glb` yerel derlemedir (depoda değil, `build.py` ile yeniden üretilir); çalışma zamanı paketi `src/engine/models/data/<paket>.ts` (FBM1). Önizleme `previews/<paket>.png`.
- `procedural`: kodda üretilir (`src/engine/prefabs.ts` ürün/ham madde aileleri, `src/engine/world/district.ts` yollar, kutu yedek görünüm).
- `synth`: sentez sesler (`scripts/audio/build.py`; ayrıntılı kayıt `assets/audio/manifest.json`).
- `svg`: arayüz ikonları.

## Blender paketleri

| Paket | Varlıklar | Üçgen (LOD0 + hareketli) | LOD1 | Hareketli düğüm |
|---|---|---|---|---|
| `automotive` | automotive.hall, automotive.line, automotive.tech2, automotive.tech3 | 14516 | 3814 | 19 |
| `building` | building.hall, building.line, building.tech2, building.tech3 | 14084 | 4348 | 10 |
| `characters` | worker | 3520 | 0 | 17 |
| `district` | bench, bollard, cones, depot, locked, site, streetlight, tree | 11828 | 3814 | 1 |
| `electronics` | electronics.hall, electronics.line, electronics.tech2, electronics.tech3 | 13040 | 3758 | 12 |
| `food` | food.hall, food.line, food.tech2, food.tech3 | 15824 | 4490 | 13 |
| `metal` | metal.hall, metal.line, metal.tech2, metal.tech3 | 15636 | 4884 | 12 |
| `plastics` | plastics.hall, plastics.line, plastics.tech2, plastics.tech3 | 18738 | 6466 | 9 |
| `textile` | textile.hall, textile.line, textile.tech2, textile.tech3 | 20134 | 4934 | 19 |
| `vehicles` | forklift, palletjack, truck_box, truck_flat | 9432 | 1604 | 24 |
| `workshop` | workshop.hall, workshop.line, workshop.lvl2, workshop.lvl3 | 11532 | 3792 | 10 |

FBM1 toplam ~4,9 MB (base64 ~6,3 MB, Hermes paketine girer). Sektör paketi yalnız o fabrika sahiplenildiğinde çözülür.

## Lisans

Bütün varlıklar bu depoda üretilmiş özgün çalışmalardır (lisans `original`). Üçüncü taraf model, doku, ses veya marka yoktur; araçlarda kurgusal/nötr renkler kullanılır. Blender yalnız üretim aracıdır (GPL); çıktı modeller araç lisansından bağımsızdır. Ücretli veya lisansı belirsiz varlık eklenmez.

# Varlık kaynakları

Uygulama ikonu ve açılış görseli main dalında kabul edilen mağaza varlıklarıdır. Mobil sahne depodaki web/workshop.png çizimini kullanır. İki özgün dosyanın ilk kaynağı ve yayın hakkı mağaza tesliminde yayıncı tarafından teyit edilmelidir.

audio/workshop.wav, audio/conveyor.wav ve audio/switch.wav bu geliştirmede sinüs dalgalarıyla sentezlendi. Harici kayıt, melodi veya sample kullanılmadı.

## Aşama 04: premium 3B dünya

- 3B modeller (`assets/3d/`, `src/engine/models/data/`): `scripts/blender/` altındaki özgün Blender Python betikleriyle bu depoda üretildi. Harici model, doku, tarama veya marka kullanılmadı. Kayıt: `assets/3d/manifest.json`.
- Sanayi ürün/ham madde görselleri (`assets/products/<sektör>-*.png`): oyundaki prosedürel prefablardan `scripts/render-thumbs.mjs` ile çizildi.
- `audio/industry.wav`, `press.wav`, `alarm.wav`, `forklift.wav`, `complete.wav`: `scripts/make-factory-sounds.py` ile sinüs/gürültü sentezi. Harici kayıt veya sample yok.

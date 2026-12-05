# Varlık kaynakları

Uygulama ikonu ve açılış görseli main dalında kabul edilen mağaza varlıklarıdır. Mobil sahne depodaki web/workshop.png çizimini kullanır. İki özgün dosyanın ilk kaynağı ve yayın hakkı mağaza tesliminde yayıncı tarafından teyit edilmelidir.

## Ses (Aşama 01: endüstriyel ses deneyimi)

`assets/audio/{music,loops,sfx}/*.m4a` (3 müzik, 8 döngü, 33 efekt) `scripts/audio/` altındaki özgün numpy/scipy sentez koduyla bu depoda üretildi (`python3 scripts/audio/build.py`). Harici kayıt, sample, ses kütüphanesi, telifli oyun sesi veya ücretli servis kullanılmadı. Her dosyanın kaynak işlevi, süresi, boyutu, SHA-256 özeti ve lisansı `assets/audio/manifest.json` içindedir. Önceki WAV sesleri (Aşama 04 ve öncesi) bu sentezle değiştirildi ve kaldırıldı.

## Aşama 04: premium 3B dünya

- 3B modeller (`assets/3d/`, `src/engine/models/data/`): `scripts/blender/` altındaki özgün Blender Python betikleriyle bu depoda üretildi. Harici model, doku, tarama veya marka kullanılmadı. Kayıt: `assets/3d/manifest.json`.
- Sanayi ürün/ham madde görselleri (`assets/products/<sektör>-*.png`): oyundaki prosedürel prefablardan `scripts/render-thumbs.mjs` ile çizildi.
- Sesler: yukarıdaki "Ses" bölümüne bakın.

## Üretim ağı ürün görselleri

`assets/products/net/<kimlik>.png` (150 ağ ürünü ve ham maddesi): oyunun kendi prosedürel prefablarından (`src/engine/prefabs.ts`, katalog ailesi ve renginden türetilir) `scene-harness/thumbs.ts` + `scripts/render-thumbs.mjs` ile çizildi; kayıt `scripts/gen-product-art.mjs` ile `src/design/productArt.ts` olarak üretilir. Harici görsel, doku, stok malzeme veya marka kullanılmadı.

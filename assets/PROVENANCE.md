# Varlık kaynakları

Uygulama ikonu ve açılış görseli main dalında kabul edilen mağaza varlıklarıdır. Mobil sahne depodaki web/workshop.png çizimini kullanır. İki özgün dosyanın ilk kaynağı ve yayın hakkı mağaza tesliminde yayıncı tarafından teyit edilmelidir.

## Ses (Aşama 01: endüstriyel ses deneyimi)

`assets/audio/{music,loops,sfx}/*.m4a` (3 müzik, 8 döngü, 33 efekt) `scripts/audio/` altındaki özgün numpy/scipy sentez koduyla bu depoda üretildi (`python3 scripts/audio/build.py`). Harici kayıt, sample, ses kütüphanesi, telifli oyun sesi veya ücretli servis kullanılmadı. Her dosyanın kaynak işlevi, süresi, boyutu, SHA-256 özeti ve lisansı `assets/audio/manifest.json` içindedir. Önceki WAV sesleri (Aşama 04 ve öncesi) bu sentezle değiştirildi ve kaldırıldı.

## Aşama 04: premium 3B dünya

- 3B modeller (`assets/3d/`, `src/engine/models/data/`): `scripts/blender/` altındaki özgün Blender Python betikleriyle bu depoda üretildi. Harici model, doku, tarama veya marka kullanılmadı. Kayıt: `assets/3d/manifest.json`.
- Sanayi ürün/ham madde görselleri (`assets/products/<sektör>-*.png`): oyundaki prosedürel prefablardan `scripts/render-thumbs.mjs` ile çizildi.
- Sesler: yukarıdaki "Ses" bölümüne bakın.

## Aşama 05: görsel yükseltme (Higgsfield)

- `assets/brand/hero-factory.jpg` (açılış), `assets/art/buildings/*.webp` (8 izometrik fabrika), `assets/art/finance/*.webp` (6 para/finans ikonu), `assets/art/banners/*.jpg` (4 sahne kartı) ve `assets/products/*.webp` (19 ürün/ham madde) Higgsfield `gpt_image_2_6` ile 6 sayfa olarak üretildi (kullanıcı hesabı, 12 kredi) ve bir sayfada arka plan temizleme kullanıldı (1 kredi). Toplam 13 kredi.
- Sayfalar `scripts/assets/process_art.py` ile ızgaradan bölünüp WebP/JPEG olarak küçültüldü (toplam ≈ 1,7 MB). Üretim kayıtları: Higgsfield iş kimlikleri `f29a88fe`, `0add14fd`, `16c242ba`, `6fcd47ca`, `fec68601`, `5492f045`, arka plan temizleme `ff55cdfe`.
- Eski prosedürel `assets/products/*.png` küçük resimleri (scripts/render-thumbs.mjs) ve `assets/brand/menu-factory.jpg` bu görsellerle değiştirildi; `render-thumbs.mjs` artık ürün görsellerini üretmez.
- Görsellerde metin, logo veya gerçek marka yoktur.

## Üretim ağı ürün görselleri

`assets/products/net/<kimlik>.png` (150 ağ ürünü ve ham maddesi): oyunun kendi prosedürel prefablarından (`src/engine/prefabs.ts`, katalog ailesi ve renginden türetilir) `scene-harness/thumbs.ts` + `scripts/render-thumbs.mjs net` ile çizildi (render-thumbs yalnız bu ağ görsellerini üretir; yukarıdaki Higgsfield görsellerine dokunmaz); kayıt `scripts/gen-product-art.mjs` ile `src/design/productArt.ts` olarak üretilir. Harici görsel, doku, stok malzeme veya marka kullanılmadı.

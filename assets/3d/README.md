# 3B varlıklar

`manifest.json`, oyundaki her 3B varlığın kaydıdır: kimlik, tür, kaynak ve lisans. `tests/engine.test.mjs` kaydı doğrular (geçerli tür, lisans, prefab, katalog ürünlerinin tamamı).

Türler ve klasörler (Blender/GLB dosyaları geldikçe):

```
machines/  factories/  vehicles/  characters/  products/
materials/  animations/  textures/  icons/  props/
```

Kaynaklar:
- `procedural`: kodda üretilir (`src/engine/prefabs.ts`, `src/engine/renderers.ts`). Ürünler arketip + parametre + palet tanımıdır; yeni ürün tek satırdır.
- `blender`: özgün Blender modeli, GLB olarak ilgili klasöre konur ve `src/engine/gltf.ts` ile yüklenir.
- `svg`: arayüz ikonları (`src/icons.tsx`).

Ücretli veya lisansı belirsiz varlık eklenmez. Üçüncü taraf varlık eklenirse `licenses` alanına lisans metni ve kaynak adresi yazılır.

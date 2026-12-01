# Grafik motoru (Aşama 02)

Durum: **çalışan prototip**. Nihai görsel kalite değildir; sonraki aşamalar aynı mimari üzerinde modelleri, ışığı ve efektleri geliştirir.

## Seçim ve gerekçe

| Seçenek | Karar | Kanıt |
|---|---|---|
| three.js 0.187.0 | Kullanıldı | Node'da test edilebilir (sahne, raycast, prefab), tarayıcıda gerçek WebGL ile çizildi (`tests/scene_browser.py`), iOS/Android Metro paketi derlendi. |
| expo-gl ~58.0.4 | Kullanıldı | `npx expo install` SDK 58 sürümünü seçti, `expo install --check` temiz. Expo Go'da da bulunur; proje zaten `expo-dev-client` kullanıyor. Yerel bağlantı iOS CI'da `Podfile.lock` ile denetlenir. |
| @react-three/fiber | Kullanılmadı | Ek uzlaştırıcı (reconciler) katmanı ve `expo-asset`/`expo-file-system` eş bağımlılıkları getirir. Sahne zorunlu (imperative) sınıflarla daha az yeniden çizim ve daha net kaynak temizliği sağlar. |
| expo-three 8.0.0 | Kullanılmadı | Tek işlevi (GL bağlamı yaması, doku yükleme) `FactoryView3D.patchContext` ve prosedürel `DataTexture` ile karşılandı. |
| Reanimated | Kullanılmadı | 3B animasyon GL döngüsünde; arayüz animasyonları mevcut `Animated` ile yeterli. |
| SVG ikonlar | Kullanıldı | `src/icons.tsx`; sistem emojileri kaldırıldı. |
| GLB/glTF | Destekli, şimdilik kullanılmıyor | `src/engine/gltf.ts` (`parseGLB`), testte Blender biçimindeki GLB çözülür. Çalışan paketten ayrı tutuldu (≈94 KB tasarruf). |

Paket etkisi: iOS Hermes paketi 2,85 MB → 5,30 MB (three.js; Metro ağaç sallaması kapalı).

## Katmanlar

```
Ekonomi (src/workshop.ts, src/store.ts, SQLite)     ← değişmedi
   │ kayıtlı Game
   ▼
Oyun görünümü (src/game/)                          ← saf TS, grafik bilmez
   factoryState.ts  snapshot(g): makine durumu, ilerleme, stok, sanayi hatları
   events.ts        GameEventBus: kayıt farkından tekrarsız olaylar
   selection.ts     seçilen nesnenin açıklaması (arayüz kartı)
   │
   ▼
Motor (src/engine/)                                 ← three.js, platformdan bağımsız
   sceneManager.ts  WebGLRenderer, isteğe bağlı çizim döngüsü, duraklat/sürdür, dispose
   factoryScene.ts  sahne bileşimi, snapshot uygulama, seçim, LOD
   camera.ts        izometrik ortografik kamera (kaydır, yakınlaştır, sınır, odak, açılış)
   interaction.ts   dokunma → seçim/kaydırma/yakınlaştırma
   renderers.ts     MachineRenderer, ConveyorRenderer, WorkerRenderer, ResourceRenderer, PlantRenderer, ortam
   particles.ts     ParticleEffects (talaş, duman, kıvılcım; tek tampon)
   lighting.ts      LightingSystem (tek gölgeli anahtar ışık)
   animation.ts     AnimationController (tek saat, hareket yoksa uyku)
   quality.ts       QualityManager: LOW/MEDIUM/HIGH, cihaz tahmini, FrameGovernor
   assets.ts        AssetManager (önbellek + temizlik), doku atlası, parça birleştirme
   prefabs.ts       parametrik ürün/malzeme modelleri
   gltf.ts          GLB yükleme (isteğe bağlı)
   │
   ▼
React Native köprüsü (src/scene/)
   FactoryView3D.tsx   GLView + dokunma + AppState/odak + temizlik + yedek görünüm
   FactoryStage.tsx    Fabrikam üst alanı: sahne, seçim kartı, grafik ayarı
   graphicsSettings.ts tercih (expo-sqlite/kv-store; oyun kaydından ayrı)
```

Kurallar:
- Motor ekonomiyi çağırmaz, değiştirmez. `snapshot` ve `deriveEvents` saf işlevdir; testte dondurulmuş nesnelerle doğrulanır.
- Grafik kapalıyken (`Kapalı`) veya GL açılamazsa oturum, kayıt, üretim ve olaylar aynen sürer; 2B çizim gösterilir.
- Olay hattı oturumda yaşar (`useAtolye().events`), sahneye bağlı değildir. Ses, haptik ve bildirim aynı hatta abone olabilir.

## Olaylar

`PRODUCTION_STARTED`, `PRODUCTION_PROGRESS` (%10 adım), `PRODUCTION_COMPLETED`, `MATERIAL_PURCHASED`, `PRODUCT_DELIVERED` (sipariş/toptancı), `MACHINE_UPGRADED`, `MACHINE_BREAKDOWN`, `MACHINE_REPAIRED`, `FACTORY_UNLOCKED`, `LEVEL_UP`, `RESEARCH_STARTED`, `RESEARCH_COMPLETED`.

- Kimlik `rev:TÜR:anahtar`; aynı geçiş tekrar türetilse de bir kez yayımlanır. Eski veya aynı revizyon olay üretmez (kurtarma kopyası, yeniden açılış, yeniden çizim).
- Olaylar bildirimdir; ödül/teslim yalnızca SQLite işleminde bir kez yazılır.
- Kaynak alanları: atölye (`main`) için üretim, alım, satış, teslim, makine seviyesi, ürün kilidi, itibar seviyesi (`LEVEL_UP`, 10 itibar puanı). Arıza/bakım/araştırma isteğe bağlı `plants` (sanayi paketi, PR #11: `wear`, `technology`) ve `research.active` alanlarından okunur. Bu alanlar `main` kaydında henüz yok; olaylar testte gerçek biçimdeki kayıtla doğrulandı.

## Sahne ve oyun durumu bağı

| Kayıt | Sahne |
|---|---|
| `job > 0` | Bıçak döner, bant dokusu kayar, ürünler bantta gerçek süreye göre ilerler (`progress = (now − start)/(ready − start)`), ekip çalışır, talaş çıkar, yeşil ikaz |
| `finish` | Bant boşalır, raf `goods` sayısıyla dolar, kıvılcım; döngü uyur |
| hatta çalışan yok / malzeme yok | Sarı ikaz, animasyon yok |
| `plants[x].wear ≥ 10` | İlgili hatta kırmızı yanıp sönen ikaz, kırmızı zemin halkası, duman |
| `level` | Makineye seviye modülleri (2: matkap ünitesi, 3: CNC kabini) |
| `boards`, `kits`, `goods` | Paletlerde tahta, koli; raflarda ürün (görünür kopya sınırlı) |

## Performans ve pil

- Çizim isteğe bağlı: hareket yoksa `requestAnimationFrame` döngüsü tamamen durur (`sleeping: true`). Durum değişikliği, dokunuş ve olay yeni kare ister.
- Arka plan / sekme değişimi: `AppState` ve `useIsFocused` ile `stop()`; dönüşte saat sıçraması olmadan `resume()`.
- Profil: LOW 30 fps, 1x çözünürlük, gölge yok, Lambert; MEDIUM 30 fps, 1,5x, 512 gölge; HIGH 60 fps, 2x, 1024 gölge, MSAA, ek ışık. Düşük çözünürlük GLView'ı küçük çizip ölçekleyerek uygulanır.
- `FrameGovernor`: sürekli çizimde hedefin %80'i altında 3 sn kalırsa bir kademe düşürür (Otomatik modda).
- Paylaşım: birim kutu/silindir tüm sahnede ortak; statik ortam iki birleştirilmiş çizim çağrısı; ürün ve malzemeler `InstancedMesh` (kopya sayısı sabit sınırlı); prosedürel 256² doku atlası.
- LOD: yakınlık 0,9 altında küçük ayrıntılar gizlenir; LOW profilde ayrıntılar hiç kurulmaz.
- Temizlik: `AssetManager.dispose()` + `SceneManager.dispose()`; tarayıcı testinde sahneye ait geometri ve doku sayısı 0'a iner. Kalan tek doku three r187'nin paylaşılan DFG LUT dokusudur (PBR profilleri), GL bağlamıyla silinir.
- Görünmeyen nesneler: three frustum culling açık; seçim kutuları sahneye eklenmez (çizilmez).

## Yeni ürün, makine, sektör

- Ürün: `src/catalog.ts` kimliğiyle `PREFABS` içine bir satır (`archetype` + `params` + `palette`). Tanımsız ürün otomatik renkli koli olur; 120 ürünlük test önbelleği doğrular. Yeni biçim gerekiyorsa `ARCHETYPES` içine parça listesi döndüren bir işlev.
- Makine/hat: `renderers.ts` içinde çizici sınıfı (`set(durum)`, `update(t, dt): boolean`), `FactoryScene` içinde yerleşim (`LAYOUT`) ve seçim kutusu.
- Varlık kaydı: `assets/3d/manifest.json` (tür, kaynak, lisans). Testler kaydı doğrular.
- Blender: bu ortamda yok. Blender modeli GLB olarak `assets/3d/<tür>/` altına konur, kayda `source: "blender"` ile eklenir, `parseGLB` ile yüklenir. Lisanssız veya ücretli varlık kullanılmaz.

## Doğrulama

- `npm test`: olaylar (gerçek SQLite oturumu), snapshot, kamera, etkileşim, kalite, prefab, atlas, kayıt, sahne, GLB.
- `npm run test:scene`: Chromium WebGL'de aynı motor; profiller, dokunma seçimi, sürükleme, iki parmak, uyku, duraklatma, üretim bitişi, arıza, temizlik; görüntüler `qa/scene/`.
- `.github/workflows/ios-scene.yml`: iOS prebuild, CocoaPods (expo-gl), imzasız Release simülatör derlemesi, kurulum ve Maestro ile Fabrikam akışı; görüntüler artefakt olarak.
- Kare hızı: konteyner ve CI yazılım GL'dir (SwiftShader). Telefon GPU'sunda ölçüm yapılmadı; 30/60 fps hedefleri doğrulanmış değildir.

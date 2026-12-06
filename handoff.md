# FABRİKATÖR — devir notu (handoff)

Sonraki oturum buradan başlar. Kısa ve güncel tutulur; uzun döküm ve kod kopyası yok.
Teknik dersler ve tekrarlanan hatalar `.claude/napkin.md`'de; bu dosya aktif durum ve devam noktasıdır.

## Proje durumu
- Yalnız iOS/Android mobil oyun (Expo 58, RN 0.88, expo-sqlite). Web oyun sürümü geliştirilmez; Pages yalnız gizlilik/destek.
- main: v1.2.1 (ürün 3B modelleri PR #52; önceki: gelir sistemi, StoreKit/AdMob, ödül defteri, ses motoru, premium 3B dünya birleşik).
- Bu oturumun görevi: **Ürün 3B modelleri** (her ürüne özgün model, aşama dili, görsel katalog) + TestFlight 1.2.1. Önceki görev (kurumsal imparatorluk) main'de.

## Aktif görev: Ürün 3B modelleri (docs/PRODUCT_MODELS.md bağlayıcı sözleşme)
Dal `claude/fabrikator-3d-model-fixes-9vohk7`, sürüm 1.2.1 (TestFlight; 1.2.0 App Store incelemesindeki yapıya dokunulmadı).

Tespit edilen sorunlar:
- 150 ağ ürünü/ham maddesi katalog `family` alanından 19 jenerik arketipe kimlik karmasıyla eşleniyordu: yatak "blok" (tuğla/koli), iç kapı "levha", ofis koltuğu sıradan "sandalye"; tişört/gömlek/kot/çanta/makarna/bisküvi vb. "koli". Küçük kopyalar 2–4 adet rastgele dizildiğinden ölçek ve kadraj tutarsızdı; hammadde/yarı mamul/nihai ayrımı yoktu.
- Eski 3B prefablarda çuval arketipi kutu yığını, `kit` (bağlantı seti) düz ahşap kutu gibiydi.
Yapılanlar:
- [x] Altyapı: koni/küre/halka ilkelleri, parça başına atlas dokusu (ahşap/metal/mat), `src/engine/models/products/` (kit, kayıt, kol başına model dosyası). Eski prefab geometrisi birebir aynı (sha1 karşılaştırması).
- [x] 150 kimliğin her birine özgün model (yatak: şilte+baza+başlık; iç kapı: kasa+kanat+kol; ofis koltuğu: tekerlekli yıldız ayak+amortisör+kolçak+sırtlık — testle zorunlu).
- [x] Aşama dili: hammadde ahşap palet üstünde, yarı mamul çelik tepside, nihai tabansız (`stageOf`, otomatik `withStage`).
- [x] Ortak stüdyo ışığı/kamera, tek model + sabit kadraj; 150 küçük görsel yeniden üretildi (12–25 KB).
- [x] Önizleme kataloğu: `node scripts/render-catalog.mjs` → `qa/model-catalog/*.png` (gitignore'lu, yerel). Opus bütün sayfaları gözle denetledi; 16 maddelik düzeltme turu yapıldı.
- [x] Eski prefablardan çuval arketipi ve `kit` yenilendi (yalnız 3B dünya; arayüz WebP görselleri değişmedi).
- [x] Doğrulama: `npm test` 487/487, tsc temiz, eslint 0 hata, `test:balance` geçti, `expo export --platform ios` derlendi. Ekonomi, üretim ve kayıt şeması değişmedi.
- [x] TestFlight 1.2.1 (18): EAS `sign-and-build`/`testflight` run 47653029310 (ccec873) başarılı; `submit` run 47654566565 başarılı (App Store Connect'e yüklendi). App Store incelemesindeki 1.2.0'a dokunulmadı.
- [ ] PR #52 → main (kullanıcı onaylı birleştirme; CI bekleniyor).
Açık noktalar: en zayıf görseller far-grubu, bugday/kakao başak-kakao detayları, kaucuk (koyu); çuval arketipi örnek başına ~700 köşe (önce ~180) — cihazda performans izlenmeli; fiziksel cihaz doğrulaması yok. Render için `PLAYWRIGHT_MODULE=/opt/node-tools/node_modules/playwright/index.mjs`.
Ajan ölçümü (transcript'ten doğrulandı): Opus 5.5 high yönetici + 7 Sonnet 5.5 medium `uygulayici` (altyapı, 4 sektör, NEXUS, düzeltme); istenen = gerçek.

## Son görev: işçi anatomisi ve pozları (2026-12-06, dal `claude/modest-maxwell-dvgo4x`)
- Kök neden: `crowd.ts` FK'da X açısı ters işaretliydi (`-r[0]`): "öne" kollar arkaya gidiyor, dizler ters bükülüyordu. Düzeltildi; bütün klipler (idle, walk, operate, panel, carry, repair, lift, inspect) yeniden ayarlandı, bot yere paralel (`flat`).
- Model `scripts/blender/assets/characters.py` parametrik (`WORKER_VARIANT=A|B|C`, varsayılan **B dengeli stilize**): baş x1,11, el x1,15, yassı gövde (derinlik 0,7), deltoid/dirsek/diz kapakları, kollar gövdeden açık, boy ~1,80 m. 17 parça ve çizim çağrısı aynı; 3.520 → 3.456 üçgen.
- Görsel doğrulama yerel katalog sayfası + sahne görüntüleriyle (önce/A/B/C); katalog araçları commit edilmedi. Ölçek bant/tezgâh/ürünlerle uyumlu.
- Testler: `npm test` 477/477, tsc temiz, eslint 0 hata, `expo export --platform ios` derlendi.
- Kalan: iOS simülatör/Maestro CI ve TestFlight build'inde cihaz üstü görsel kontrol; submit kullanıcıda.

## Önceki görev özeti (üretim ağı, main'de)
- Üretim ağı: `src/production/*`, 8 kol, 128 tarif, denge `qa/economy-simulation.json`, ayrıntı `docs/PRODUCTION.md`.

## Önemli kararlar
- Çalışan sistemler yeniden yazılmadı: atölye hattı (chair/table/shelf) ve 7 sanayi fabrikasının kendi hattı aynen durur. Ağ bunların üstüne kuruldu; depolar adaptörle ortak (board/kit = atölye malzeme deposu, sanayi ürünleri = fabrika stoğu, diğerleri = ağ deposu).
- Kimlikler kalıcıdır (`data.ts`); yayımlanmış kimlik değişmez.
- Fiyatlar tariften türetilir: referans maliyet + kol kâr hızı × süre × seviye çarpanı × kimlik sapması (±%14). Ara mamul tedarik fiyatı ≥ max(maliyet×1,15, satış×1,05): dışarıdan almak her zaman kendi üretmekten pahalı, al-sat arbitrajı yok (tedarik malı kalite 70).
- İlerleme: kol açılışı = sanayi fabrikası + toplam ağ deneyimi (`BRANCH_EXP`); hat seviyesi = hat deneyimi (`TIER_RUNS`); ek hat %60 artan bedel. Kural fonksiyonları motor/arayüz/bot ortak.
- Eski sanayi fabrikası ekonomisi değiştirilmedi (mevcut oyuncular): kısa vadede fabrika genişlemesi önde, uzun vadede entegre ağ önde.
- Muhasebe: kuyruğa alınca malzeme+enerji+işçilik yarı mamule, bitince stok maliyetine (fire maliyeti sağlam ürüne), satışta SMM'ye. Hat/geliştirme/depo = yatırım; bakım = gider; tamamen fire olan iş = zarar yazımı.
- Çevrimdışı: kapalı süre 8 saati aşınca ağ kuyruğu aşan kadar ertelenir (`shiftOffline`); bitmiş işler kaybolmaz.
- Kayıt şeması: yeni tablo yok; `factory_save` JSON'una `net` alanı. Eski kayıt `upgradeGame` ile boş ağla açılır.

## Kullanılan ajan ve araçlar
- Opus (ana oturum): mimari, katalog/ekonomi, motor, kayıt göçü, inceleme, commit.
- Sonnet `uygulayici`: arayüz, motor testleri, denge betiği, görseller (paralel, ayrık dosya kümeleri).
- Graphify (indeks kontrolü), napkin, Context7 gerektiğinde.

## Doğrulama kanıtları
- Başlangıç: 287/287 test, tsc temiz.
- Teslim öncesi: `npm test` 353/353, tsc ve lint temiz, `test:balance` geçti (deterministik), `expo export --platform ios` derlendi.

## Bilinen sorunlar / teknik borç
- Gerçek cihaz yok: iOS performansı, 128 görselin bellek etkisi ve Maestro akışı CI simülatöründe doğrulanacak; fiziksel cihaz doğrulanmadı.
- `web/game.ts` (eski web demosu) yalnız tip uyumu için minimal düzeltildi; geliştirilmez.
- Geç oyunda atıl nakit yüksek (180. gün ~210–250 mn TL); botlar modül geliştirmesi kullanmıyor. Yeni para yutağı (otomasyon, kol lisansı vb.) sonraki iş.
- Bütün 128 tarif 180 günde bot tarafından açılmıyor (110–118); seviye-3 tarifler hat başına 400 parti ister (imkânsız değil, testli).

## Devam noktası
Ürün 3B modelleri PR #52 ile main'e birleştiriliyor; TestFlight 1.2.1 (18) gönderildi. Sonraki: build'i fiziksel cihazda dene (çuval köşe sayısı, far/buğday/kakao/kauçuk görselleri).
İşçi anatomisi PR #53 → main → `sign-and-build` (testflight); submit kullanıcıda.

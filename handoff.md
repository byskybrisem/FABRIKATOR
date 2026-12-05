# FABRİKATÖR — devir notu (handoff)

Sonraki oturum buradan başlar. Kısa ve güncel tutulur; uzun döküm ve kod kopyası yok.
Teknik dersler ve tekrarlanan hatalar `.claude/napkin.md`'de; bu dosya aktif durum ve devam noktasıdır.

## Proje durumu
- Yalnız iOS/Android mobil oyun (Expo 58, RN 0.88, expo-sqlite). Web oyun sürümü geliştirilmez; Pages yalnız gizlilik/destek.
- main: v1.1.0 (gelir sistemi, StoreKit/AdMob, ödül defteri, ses motoru, premium 3B dünya birleşik).
- Bu oturumun görevi: **Gelişmiş üretim sistemi** (üretim ağı). Dal: `claude/fabrikator-production-expansion-mntkde`.

## Aktif görev: Gelişmiş üretim sistemi
Tamamlanan:
- [x] Ortak üretim mimarisi: `src/production/{data,catalog,engine}.ts` (ayrıntı `docs/PRODUCTION.md`).
- [x] Katalog: 8 kol, 32 makine tipi, 24 ham madde, 128 ağ tarifi; eski 3 mobilya + 7 sanayi ürünüyle 138 üretilebilir/satılabilir ürün.
- [x] Motor: hatlar, 4 işlik kuyruk, paralel parti, malzeme rezervasyonu, enerji/işçilik, fire (deterministik birikim), kalite, aşınma/bakım, 6 geliştirme modülü + 3 hat seviyesi, 3 tedarikçi, yoldaki tedarik, depo kapasitesi, günlük talep, 8 saat çevrimdışı sınırı.
- [x] `workshop.ts` entegrasyonu: `g.net`, kayıt yükseltmesi (eski kayıt → boş ağ), doğrulama, varlık = özkaynak + borç eşitliği, ağ ürünlü müşteri siparişleri (reserve/deliver/expire).
- [x] Olaylar (`src/game/events.ts`) ve üretim bildirimleri (`notifyModel.ts`) ağ hatlarını kapsar.
- [x] Göç testleri: `tests/migration-net.test.mjs` + gerçek v1.1.0 fixture'ları `tests/fixtures/v110-saves.json` (eski kodla üretildi).
Süren / kalan:
- [ ] Arayüz: `app/katalog.tsx`, `app/kalem.tsx`, `app/hatlar.tsx`, `app/tedarik.tsx`, üretim/depo girişleri (Sonnet uygulayıcı).
- [ ] Motor testleri `tests/production.test.mjs` (Sonnet).
- [ ] Denge simülasyonu: `scripts/balance.mjs` ağ stratejileri + 10.000 tohum + `--progress` (Sonnet), sonra Opus ayarı.
- [ ] Görseller: prefab aileleri, `assets/products/net/*.png`, `src/design/productArt.ts`, 3B hat bağlama (Sonnet).
- [ ] Belgeler: PROJECT_STATE.md, QA_REPORT.md, docs/PRODUCTION.md; PR, CI, merge.

## Önemli kararlar
- Çalışan sistemler yeniden yazılmadı: atölye hattı (chair/table/shelf) ve 7 sanayi fabrikasının kendi hattı aynen durur. Ağ bunların üstüne kuruldu; depolar adaptörle ortak (board/kit = atölye malzeme deposu, sanayi ürünleri = fabrika stoğu, diğerleri = ağ deposu).
- Kimlikler kalıcıdır (`data.ts`); yayımlanmış kimlik değişmez.
- Fiyatlar tariften türetilir: referans maliyet + kol kâr hızı × süre × seviye çarpanı × kimlik sapması (±%14). Ara mamul tedarik fiyatı ≥ max(maliyet×1.25, satış×1.12): dışarıdan almak her zaman kendi üretmekten pahalı, al-sat arbitrajı yok.
- Muhasebe: kuyruğa alınca malzeme+enerji+işçilik yarı mamule, bitince stok maliyetine (fire maliyeti sağlam ürüne), satışta SMM'ye. Hat/geliştirme/depo = yatırım; bakım = gider; tamamen fire olan iş = zarar yazımı.
- Çevrimdışı: kapalı süre 8 saati aşınca ağ kuyruğu aşan kadar ertelenir (`shiftOffline`); bitmiş işler kaybolmaz.
- Kayıt şeması: yeni tablo yok; `factory_save` JSON'una `net` alanı. Eski kayıt `upgradeGame` ile boş ağla açılır.

## Kullanılan ajan ve araçlar
- Opus (ana oturum): mimari, katalog/ekonomi, motor, kayıt göçü, inceleme, commit.
- Sonnet `uygulayici`: arayüz, motor testleri, denge betiği, görseller (paralel, ayrık dosya kümeleri).
- Graphify (indeks kontrolü), napkin, Context7 gerektiğinde.

## Doğrulama kanıtları
- Başlangıç: 287/287 test, tsc temiz.
- Ağ + göç sonrası: `npm test` 296/296 (arayüz ajanı tamamlanınca güncellenecek).

## Bilinen sorunlar / teknik borç
- Gerçek cihaz yok: iOS performansı, 128 görselin bellek etkisi ve Maestro akışı CI simülatöründe doğrulanacak; fiziksel cihaz doğrulanmadı.
- `web/game.ts` (eski web demosu) yalnız tip uyumu için minimal düzeltildi; geliştirilmez.

## Devam noktası
Dal `claude/fabrikator-production-expansion-mntkde`; son commit `git log -1`. Uygulayıcı çıktılarını `git diff` ile incele, `npm run typecheck && npm test && npm run test:balance && npm run lint` çalıştır, denge raporuna göre `src/production/data.ts` oranlarını ayarla, belgeleri güncelle, PR aç.

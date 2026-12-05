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
- [x] Arayüz: Katalog (arama, kol, 8 kategori, 4 sıralama, sayfalama), Ürün (maliyet/süre/kâr, engel + çözüm, zincir, satış), Hatlar (kurma, geliştirme + geri dönüş, bakım, kuyruk), Ağ tedariki (3 tedarikçi, depo).
- [x] Motor testleri (37), ekran mantığı testleri (10), görsel testleri (10).
- [x] Görseller: 150 ağ ürün görseli (`assets/products/net`), katalog prefabları, parsel/atölye bandında çalışan hattın ürünü.
- [x] Denge: 8 ağ stratejisi × 10.000 tohum, açık arama, 180 günlük ilerleme. İlerleme kuralı: kol deneyimi + hat deneyimi + artan hat bedeli.
- [x] Danışman: boştaki hat ve satışa hazır nihai ağ ürünü adımları; Maestro akışı ağ ekranlarını gezer.
Süren / kalan: yok (aşama tamamlandı).
- [x] PR #36 main'e birleştirildi (35bd71d): FABRIKATOR Mobile ve iOS 3D Scene (Release simülatör + Maestro ağ ekranları) yeşil.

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
- Kalıcı düzen: CLAUDE.md "Opus + Sonnet iş akışı (kalıcı)" — Opus planlar/inceler/entegre eder, Sonnet `uygulayici` kod/arayüz/test/simülasyon/düzeltme yapar (2026-12-05, dal `claude/opus-sonnet-workflow-j6fys2`).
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
Gelişmiş üretim sistemi main'de. Sonraki adaylar: geç oyun para yutağı (180. gün atıl nakit ~210–250 mn TL), otomasyon kuralları (`planJob`/`bestLine` üstüne "stok X altına düşünce kuyruğa al"), fiziksel iPhone'da yeni ekranların akıcılık/bellek ölçümü.

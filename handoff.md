# FABRİKATÖR — devir notu (handoff)

Sonraki oturum buradan başlar. Kısa ve güncel tutulur; uzun döküm ve kod kopyası yok.
Teknik dersler ve tekrarlanan hatalar `.claude/napkin.md`'de; bu dosya aktif durum ve devam noktasıdır.

## Proje durumu
- Yalnız iOS/Android mobil oyun (Expo 58, RN 0.88, expo-sqlite). Web oyun sürümü geliştirilmez; Pages yalnız gizlilik/destek.
- main: v1.1.0 (gelir sistemi, StoreKit/AdMob, ödül defteri, ses motoru, premium 3B dünya birleşik).
- Bu oturumun görevi: **İleri ekonomi, kurumsal imparatorluk ve oyun sonu**. Dal: `claude/fabrikator-advanced-economy-c8msr6`. Önceki görev (üretim ağı, PR #36) main'de.

## Aktif görev: Kurumsal imparatorluk (docs/EMPIRE.md bağlayıcı sözleşme)
Tamamlanan:
- [x] Mimari (Opus): `src/empire/{types,data,money}.ts`, `docs/EMPIRE.md`. Kayıtta tek yeni alan `g.corp` (types.ts = kayıt sözleşmesi). Zaman birimi dönem = 1 saat, çevrimdışı 8 dönem. Yatırım = defter değeri, gider = kâr kalemi; `assets/profit`'e `corpAssets/corpProfit` eklenecek.
- [x] v1.2 göç fixture'ları main koduyla üretildi: `tests/fixtures/v120-saves.json` (üreteç `scripts/sim/gen-v120-fixtures.mjs <main-worktree> <çıktı>`).
- [x] Çekirdek motor (Sonnet E1) + workshop.ts entegrasyonu (Opus): `g.corp`, `due → corpTick`, `assets/profit`, kurtarma kredisi türü (`catalog.ts kurtarma`), kredi hesabı `mulDiv`, kurumsal yapıda makro faiz. Döngüsel içe aktarma yok: `state.ts setLedger` (workshop.ts sonunda bağlanır).
- [x] Komutlar + finans (Sonnet E2): `src/empire/{commands,finance}.ts`, 37 komut, engel işlevleri, `investmentOptions`, `crisisStatus`. Opus düzeltmesi: devralınan kasa `inj`'e (sweep önce sermaye iadesi).
- [x] 3B: `src/engine/world/empire.ts`, `snapshot.empire = empireView(g)`. Görsel: `qa/scene/empire-high-*.png` (gitignore'lu, yerel).
- [x] Arayüz 1: kurumsal, tesisler, arazi, lojistik, enerji, ekonomi (`src/screens/empireOps.ts`, `src/design/charts.tsx`, `src/i18n/corpOps.ts`).
- [x] Göç testleri `tests/migration-corp.test.mjs` (v1.2 + v1.1.0 gerçek kayıtlar).
- [x] Arayüz 2 (commit eee2fc5): yatirim, ticaret, rakipler, holding, megaprojeler, raporlar, gelisim + olay/ses/bildirim + danışman `corpStep` + Maestro akışı (`scripts/ios-scene/fabrikam.yaml`, çalıştırılmadı).
Yarım kalan (limit nedeniyle durduruldu):
- [ ] Sonnet simülasyon ajanı tamamlanmadan durdu. Dosyalar ara commit'lerde: `scripts/empire-balance.mjs`, `scripts/sim/empire*.mjs`, `tests/empire-balance.test.mjs` (son koşu 3/3 geçti), `qa/empire-simulation.{json,md}` (ara rapor, kesin değil).
Sonraki adım (sırayla):
1. `npm run test:empire-balance` ile simülasyonu tamamla/yeniden koştur; `qa/empire-simulation.md`'yi oku (10 strateji, açık arama).
2. Opus denge kararı (`src/empire/data.ts` sabitleri) → Sonnet düzeltme → yeniden koşu.
3. `npm test`, `npx tsc --noEmit`, `npx eslint app src tests`.
4. Belgeler: PROJECT_STATE.md, QA_REPORT.md, docs/EMPIRE.md denge eki, napkin dersleri.
5. PR (şablonu izle), CI'ı PR olaylarıyla bekle, kritik sorun yoksa main'e merge. Son rapor "ADVANCED ECONOMY & CORPORATE EMPIRE COMPLETE" ile biter.
Açık noktalar: ihale kaybı olayı kayıt farkından sezgisel (komut sonucu kayda yazılmıyor); ekranlar cihazda/simülatörde doğrulanmadı.
Testler (son tam koşu, eee2fc5): `npm test` 474/474, tsc temiz, eslint 0 hata (3 eski uyarı).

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
Kurumsal imparatorluk görevi ~%80: yukarıdaki "Sonraki adım" listesinin 1. maddesinden devam et.

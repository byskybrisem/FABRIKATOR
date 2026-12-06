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
- [x] Simülasyon: 10.000 koşu raporu korundu (`qa/empire-simulation.{json,md}`); kullanıcı isteğiyle tam yeniden koşu iptal. Kritik inceleme: yalnız arsa değer artışı düzeltildi (`REGIONS.apprBps` 1–3), 80 koşuyla doğrulandı (hata 0, ihlal 0).
- [x] Belgeler: EMPIRE.md §21 denge eki, PROJECT_STATE.md Aşama 06, QA_REPORT.md Aşama 06.
- [x] Son kontroller: `npm test` 477/477, tsc temiz, eslint 0 hata, `expo export --platform ios` derlendi.
- [x] PR #41 main'e birleşti (`58e7af1`): CI `verify` ve `iOS 3D Scene / simulator` (Release derleme + Maestro, yeni kurumsal adımlar dahil) yeşil.
Sürüm 1.2.0 (PR #43). TestFlight imzalama kalıcı düzeltildi (ayrıntı `TESTFLIGHT.md` "Codespaces olmadan imzalama"):
- PR #48: `asc_signing.py` (her build'de yeni sertifika → Apple 409) kaldırıldı; `scripts/ios_signing.py ensure` EAS'te anahtarı saklı mevcut sertifikayı (Apple G59Z46AK2C) yalnız FABRIKATOR'a bağlar, FABRIKATOR profili 4J2YSALULU. eas-cli 28.1.1'e sabit (non-interactive yalnız bağlı sertifikayı kullanır). Sertifika iptali yok, PAYTIME değişmedi.
- PR #49: EAS build `PREPARE_CREDENTIALS` "could not verify the PKCS#12 MAC" ile düştü (p12 OpenSSL 3 biçimi). `ensure` p12'yi bellekte SHA-1 MAC + 3DES'e çevirip yeni EAS kaydı açar. Başarısız build tanısı: `inspect` + `build_id`.
- Depo herkese açık → Actions günlükleri açık: kişi adı/kimlik yazdırılmaz; ad içeren tanı run'ları silindi.
- **TestFlight 1.2.0 (17) gönderildi (2026-12-05):** sign-and-build 47568490629 (main `8855c47`, EAS build `1c2733b4-72ac-4a36-b3d7-9ab5a3a71faf`, verify_ipa geçti) → submit 47571989940 başarılı ("successfully uploaded to App Store Connect"). Bu yapı TEST reklamlı (`testflight` profili).
Sonraki adım: App Store Connect işlemeyi bitirince TestFlight'ta iç test grubuna ata, cihazda dene (export compliance sorusu: `ITSAppUsesNonExemptEncryption` app.json'da yok). İncelemeye gidecek nihai yapı: `sign-and-build` / `appstore` → submit.
Açık noktalar: ihale kaybı olayı kayıt farkından sezgisel; ekranlar fiziksel cihazda doğrulanmadı; `grant` MONEY_MAX taşması erişilemez ama korumasız.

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
İşçi anatomisi PR'ı → main → `sign-and-build` (testflight). Submit kullanıcıda.
Kurumsal imparatorluk main'de (PR #41). Sürüm 1.2.0; sıradaki: TestFlight build (EAS iOS iş akışı).

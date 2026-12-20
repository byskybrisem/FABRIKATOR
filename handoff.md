# FABRİKATÖR — devir notu (handoff)

Sonraki oturum buradan başlar. Kısa ve güncel tutulur; uzun döküm ve kod kopyası yok.
Teknik dersler ve tekrarlanan hatalar `.claude/napkin.md`'de; bu dosya aktif durum ve devam noktasıdır.

## Proje durumu
- Yalnız iOS/Android mobil oyun (Expo 58, RN 0.88, expo-sqlite). Web oyun sürümü geliştirilmez; Pages yalnız gizlilik/destek.
- main: v1.2.1 (ürün 3B modelleri PR #52; önceki: gelir sistemi, StoreKit/AdMob, ödül defteri, ses motoru, premium 3B dünya birleşik).
- Bu oturumun görevi: **Ürün 3B modelleri** (her ürüne özgün model, aşama dili, görsel katalog) + TestFlight 1.2.1. Önceki görev (kurumsal imparatorluk) main'de.

## Süreç kuralı (Eren, 2026-12-20)
- Her build yüklemesinden önce 8 oyuncu tipi (A–H) gerçek tarayıcıda 10'ar dk oynatılır ve "nerede sıkıldı / neyi anlamadı / neyi sevdi" yorumları rapora yazılır; sonra yüklenir.

## İlk dakika düzeltmeleri (2026-12-19)
Dal `claude/project-thread-hcbsez`. Kaynak: 1.3.1 tarayıcı oyuncu testi (8 profil) + 9 maddelik liste. Ekonomi değişmedi.
- Rehber kartı (`TutorialCoach`): üretim/satış adımında işlem düğmesi kartın içinde (`tutorial-action`, `tutorial-running`); kart yüksekliği ölçülür (`src/design/focusReveal.ts`), `Screen` alt boşluğu ona göre; "Göster"/"Git" hedefi kaydırır. Sayaç kendiliğinden geçen buy/assign adımlarını saymaz (1/10…; prefs indeksi aynı).
- `quickStart.ts`: `firstLoopStage` (start/running/sell/noDemand/manual), `firstSale` her ürün, `quickStartPlan` gider kontrolü, `nextBatch` (malzeme al → başlat), `demandRenewIn`.
- Kayıt: isteğe bağlı `g.jobAt` (göç yok; bozuksa `upgradeGame` düşürür); `snapshot.startedAt` onu kullanır. `startSpan`/`quickStartEligible`; ürün ekranı `first: true` gönderir.
- `saleQuote` (sell komutu, Satış ekranı ve ilk satış düğmesi aynı hesap). İsim kartı isteğe bağlı ("Sonra"), kutlama kartı ona bağlı değil.
- `store.applySeq`: hızlı başlangıç tek SQL işlemi.
- Analitik: `first_loop_complete` (eski türetme), `tutorial_complete` yalnız rehber bitince, `tutorial_skip` (yalnız cihazda). Canlı panel sunucusu değişmedi/dağıtılmadı; panelde tutorial_complete anlamı artık gerçek bitiş.
- Maestro: `scripts/ios-scene/ilk-dakika.yaml` (rehber açık, kaydırmasız) + OCR.
- Rehber açıkken ilk satıştan sonra ikinci partiye tek adım da rehber kartında (`NextBatchAction`); işlem karttayken "Git" gizli. Rehber bitişi/atlaması canlı panele `milestone` olayı (sunucu değişmedi, dağıtım yok).
- Doğrulama: tsc temiz, `npm test` 738/738, `test:balance` temiz, eslint 0 hata. Web derlemesi (geçici `platforms: web` + react-native-web, metro'da reklam modülü saplaması, depoya girmedi) gerçek Chromium'da 8 profil (A–H) 42/42. iOS simülatörü Maestro `ilk-dakika.yaml`. Sürüm 1.3.2.
- Teslim 2026-12-19: main 18bef97, `ios-appstore-local.yml` ile 1.3.2 (40) App Store Connect'e yüklendi; App Review'a gönderilmedi. Canlı panel sunucusu değişmedi.
- Açık: CI `expo install --check` 4 yama sürümü istiyor (expo ~58.1.4, expo-notifications ~58.1.12, expo-router ~58.1.1, expo-updates ~58.0.24; bu işle ilgisiz, ayrıca güncellenmeli). Kısa ekranda 3B sahne + rehber kartı kaydırma alanını daraltıyor (rehber açıkken sahneyi küçültme planı). Maestro betikleri hızlı ilk partiye göre güncellendi; son simülatör koşusu sonucu bekleniyor.
- 2026-12-19 akşam: 1.3.2 (40) hatası düzeltildi: ilk satıştan sonra `nextBatch` önce satışı önerir; toptancı dolu ve depoda bir partilik satılmamış ürün varsa yeni parti yerine bekle/siparişler (`kind: wait`); `nextStep` aynı koruma (`marketFull`). Web 8 profil 42/42, 10 dk sonunda kasa 151-157 bin (önce 112-117 bin). Hedef build 1.3.2 (41).
- 2026-12-19 gece (41 yorum turu → 42): rehber `quests` adımı görev ödülü alınınca geçer; bilgi adımları 10 sn sonra tek satıra iner (`tutorial-toggle` açar). `nextBatch`: önce teslim (`deliver`), sipariş stoğu toptancıya önerilmez (`orderNeed`/surplus), beklemede en kârlı teklif tek dokunuşla (`wait.offer`, `next-batch-accept`), eksik sipariş için üretim. `NextBatchButton` rehber ve ilk satış kartında ortak. Üretim paneli sat/teslim/marketFull adımında oraya götürür (`home-stock-step`); ilk satış ve isim kartı 1 dk sonra kapanır. `npm test` 742/742; web 44/44; 8 profil 10 dk: kasa 153,8-166,4 bin, en uzun boşluk ≤64 sn (41: ~260 sn). Hedef build 1.3.2 (42).
- 2026-12-20 (42 yorum turu → 43): üretim paneli üretim yokken `NextBatchButton` (al/başlat/sat/teslim/bekle-sipariş) + "Başka ürün seç"; görev şeridi makine yükseltmede kâr/fiyat ve yetiyorsa `quest-upgrade` (aynı `upgrade` komutu; fiyat ₺3.000, kâr şartı aynı). `npm test` 743/743; web 44/44; 8 profil 10 dk kasa 162,9-183,2 bin, ekran arası gidip gelme yok. Hedef 1.3.2 (43).
- 2026-12-20 (43 yorum turu → 44, yüklenmedi): üretim sürerken panelde yan adım (`SideStep`: günlük ödül günde bir kez → Görevler, sonra boş koltuğa `hire`); `nextBatch` ilk turdan sonra karşılanabilirse önce `upgrade`, başlatırken boştaki çalışanlar `assign` (executeSeq); rehber ilk satıştan sonra küçülen bilgi adımını 20 sn'de geçirir (biterse `tutorial_skip` placement auto). `npm test` 743/743, web 45/45 (günlük giriş tanısı dahil). Açık: web turunda 2 oyuncu Görevler'de günlük ücretsiz pakete art arda bastı, kasaya girmedi (motor testinde giriyor); telefonda doğrulanmalı. 44 Eren onayı bekliyor.
- 2026-12-20 (44 yorum turu → 44b, yüklenmedi): `SideStep` giriş ödülü + ücretsiz paketi ana ekranda tek dokunuşla alır (aynı ödül defteri); görev şeridinde İlk faiz için `quest-deposit` (₺10.000) ve faiz süresi; `NewProduct` açılan ürünü bir kez önerir (Dene = buy+assign+start), `prefs.introduced`. Web'de ücretsiz paket kasaya giriyor (tanı 151.000→154.000; önceki takılma test betiğindendi). `npm test` 744/744, web 46/46; 8 profil: hepsi yükseltti, çalışan aldı, mevduat yaptı, yeni ürün denedi; 7'si görev 6/9 Kredi geçmişi'nde. 44 Eren onayı bekliyor.
- Web testini yeniden kurmak için: commit 17d1306'daki (son), c475f71'deki, f99fded'deki, 7f26d0e'deki (son) ya da 8335fc3'teki `qa/webtest/` (play.mjs, explore.mjs) ve `.github/workflows/web-playtest-temp.yml` (main'e alınmadı).

## Moda kolu (2026-12-17)
Dal `claude/project-thread-lkk1ew`. Oyuncu yorumu (daha çok ürün, giyim) üzerine Eren ayrı Moda kolunu seçti.
- `fashion` 9. kol (branchIds'te food ile metal arasında, branchRate 3700, BRANCH_EXP 6.500). Ham madde `yun`; makineler yun-hatti, orme, moda-atolyesi; 13 tarif (yün ipliği/kumaş, örme kumaş, çorap … takım elbise). Eski sanayi: `industry.ts` sona `fashion`, LEGACY `koleksiyon-kolisi`. İmparatorluk: FAC, 2 rakip (nakishan, ilmekpark), entegrasyon textile→fashion. TR/EN adlar i18n'de.
- Sanayi bölgesi: doğuya yeni sütun (x=40, yol x=50); imparatorluk doğu halkası 20 m kaydırıldı (`coordX`).
- 3B: `scripts/blender/assets/fashion.py` (hall 8726 / line 2680 tris), 14 ürün modeli `src/engine/models/products/fashion.ts`. İkonlar Playwright indirilemediği için Blender ile çizildi; bina ve sektör webp'leri Blender çıktısı (diğer binalar gibi resimli değil, Higgsfield ile yenilenebilir).
- Test beklentileri güncellendi (rakip 16→18, kol 8→9, IAP yatırım toplamı 270,5M→287,1M; 10M paket oranı eşiği 3,5→3,4, paket fiyatı değişmedi). econ-ref yeniden üretildi.
- Doğrulama: tsc temiz, `npm test` 730/730, `test:balance` hatasız. Doğrulanmadı: cihaz/simülatör/Maestro.
- 2026-12-17 Eren'in isteğiyle main'e alındı (bcc3a56, [skip ci]); build, TestFlight ve OTA yapılmadı. Sonraki: build Eren'in onayıyla.

## Lüks Yaşam (2026-12-16)
Dal `claude/project-thread-iz7hpz`. Kullanıcı isteği: oyuncu araba, saat, ev alabilsin. Şirket > Lüks Yaşam (`app/luks.tsx`, rota `/luks`).
- Saf modül `src/lifestyle.ts`: 15 tekil ürün (kategori başına 5 kademe, 25K–950M TL). Kayıt alanı `g.lux?` (isteğe bağlı, göç yok; bozuksa `upgradeGame` düşürür). Komutlar `luxBuy`/`luxSell` (`arg.id`).
- Ekonomi: alış kasadan/bankadan, varlıklara alış bedeliyle eklenir (`assets` + `luxValue`). Satış zararlı (araba %70, saat %80, ev %92 geri alım), zarar `profit`'ten düşer. Ev kirası günde binde 0,8 (mevduattan düşük), kapalı süre en çok 3 gün. Prestij (kademe puanı 1/3/8/20/50, eşikler 1/8/30/80/180) teklif fiyat çarpanına seviye başına +0,02 (en çok +0,10); koleksiyon yoksa teklif dizisi değişmez.
- Görseller `src/design/luxuryArt.ts` (SVG metni, özgün; gerçek marka yok), RN'de `SvgXml` (`src/design/LuxuryArt.tsx`). i18n ad alanı `lifestyle`.
- Doğrulama: tsc temiz, `npm test` 730/730 (`tests/lifestyle.test.mjs`). Maestro akışına Lüks Yaşam adımları ve OCR denetimi eklendi (`scripts/ios-scene`).
- Simülatör (ios-scene): Şirket kartı, vitrin, saat alımı, onay ve koleksiyon çalıştı (koşu 49791393017); rehber paneli sekmeleri örttüğü için akışa `tutorial-skip` eklendi (94743b5). `test:balance` istismar denetimleri temiz.
- Sonraki: main'e alma (kullanıcı onayı) ve TestFlight build (`ios-appstore-local.yml`, yalnız main); App Review kullanıcıda.

## Threads paylaşım kartı (2026-12-15)
Dal `claude/project-thread-dk5n5g`, 2026-12-15 main'e alındı (03910f3); build veya OTA yüklenmedi. Ana ekranda `ShareCard`: ilk teslim + 10 satıştan sonra çıkar (`src/game/shareCard.ts`, saf). "Threads'te paylaş" = önce `grant("daily", …, "share:threads")` 200K (tek sefer, `rewards.shared` isteğe bağlı alan, göç yok, `validateRewards` 0/1), sonra Threads web intent (hazır metin + App Store bağlantısı); açılmazsa sistem paylaşım sayfası. Apple kuralı: paylaşım doğrulanmaz, kullanıcı adı yok. "Sonra" = `prefs.shareSnoozeUntil` 24 saat. Yalnız JS: yeni build veya OTA ile çıkabilir. tsc temiz, `npm test` 720/720 (`tests/share-card.test.mjs`). Doğrulanmadı: cihaz/simülatör, Threads'in gerçekten açılması.

## Suay toka kaldırıldı (2026-12-15)
Kullanıcı isteğiyle `suay-toka` ürünü, modeli, görseli, adları ve econ-ref kaydı silindi (IAP yoktu). Canlı sürümde olduğu için `upgradeGame` içinde `RETIRED_ITEMS` geçişi var: kayıttaki stok/yarı mamul/yoldaki tedarik maliyetle nakde döner, sipariş/teklif/satış sayacı/hat seçimi düşer (`tests/retired-items.test.mjs`). tsc temiz, `npm test` 713/713. main (9f6dd2e), `ios-appstore-local.yml` ile 1.3.1 (38) App Store Connect'e yüklendi. Canlıda uzaktan kapatma yok (LiveOps ürün kapatmaz, `ota/store-builds.json` boş). App Review + hızlandırılmış inceleme kullanıcıda.

## Aktif görev: İlk dakika (2026-12-15)
Dal `claude/project-thread-mjd6hz`. Neden: canlı panelde ortalama oturum 18 sn, ilk adım tamamlayan 0.
- Menü: yeni oyuncuya "Hemen oyna" (varsayılan adla kurar, girer); "Şirketini özelleştir" eski forma gider (Maestro `menu-found` aynı).
- Ana ekran `FirstRunPanel` (`src/game/quickStart.ts`, saf): taze kayıtta tek dokunuş = buy+assign+start (`executeSeq`, her komut ayrı satır); `start` `arg.first` + `firstRun(g)` iken ilk parti `FIRST_CYCLE_MS` 15 sn. Bitince tek dokunuşla ilk satış; sonra `FirstSaleCard` (kapalıyken üretim hatırlatması + coin reklamı).
- Rehber sırası: produce, sell, quests, buy, assign, ... (TUTORIAL_V=2 korunur; biten oyunculara yeniden çıkmaz).
- Analitik bağlam kanalı `audienceChannel`: iOS StoreKit ortamı production→`production`, sandbox/xcode→`testflight`, okunamazsa `unverified`, __DEV__→`staging`. Sunucu yönlendirmesi değişmedi. Panel KPI'ları hâlâ tüm kanalları toplar; yalnız mağaza filtresi sunucu değişikliği + deploy ister (yapılmadı).
- Sahiplik: Hemen oyna ile gelen oyuncuya ilk satıştan sonra `NameCard` ("Fabrikana isim ver", ad hazır, tek dokunuş) çıkar; `Prefs.named` (eski kayıtta `founded` ise true). Ad HUD'da ve ilk satış kartının başlığında görünür.
- Doğrulama: tsc temiz, `npm test` 710/710, eslint 0 hata. Doğrulanmadı: cihaz/simülatör/Maestro.
- Teslim: 2026-12-15 main'e alındı (419e1c4), `ios-appstore-local.yml` ile 1.3.1 (37) App Store Connect'e yüklendi; App Review'a gönderilmedi. İlk denemede GitHub macOS kapasitesi yüzünden iş alınmadı, yeniden çalıştırınca geçti.
- Sonraki: Eren TestFlight'ta 37'yi dener; canlı panelde kanal ayrımı yeni build'le gelir.

## Sınırsız ödüllü reklam (2026-12-11)
- Kullanıcı kararı: sermaye, üretim bonusu, hızlandırma ve verimlilik reklamları sınırsız (`AD_UNLIMITED`); günlük toplam sınır yok. Giriş ikiye katlama ve görev bonusu günde bir.
- Korunanlar: reklamlar arası 20 sn, bonus birikimi en fazla 60 dk.
- Ekonomi riski: sermaye reklamı her izlemede 60.000 TL; pratikte sınırsız para. İzlenecek.
- Suay toka (`suay-toka`): metal-pres sv1, 12 adet/30 sn, çelik sac+tel; satış ~117 TL/adet. Görsel `render-thumbs.mjs` ile oyun prefabından (tezgâha i18next importmap ve JSON MIME eklendi).
- Sonraki: PR 67 CI → kullanıcı onayıyla birleştir ve build 34 (App Review yok).

## Küçük düzeltme: mağaza kart çerçevesi (2026-12-11)
Dal `claude/project-thread-f8e7lp`. Mağaza kartlarının alt koyu bandı kaldırıldı (sarı/yeşil çerçeve tam görünür); kilitli/pasif `GameButton` düz 1px çerçeveyle çizilir. Doğrulanmadı: cihaz görüntüsü.
- Panel ve artPlate koyu alt bandı da kaldırıldı (renkli çerçeve kesik görünmesin).
- Yönetici artık KALICI (non-consumable): entitlement `manager12`/`manager24`, `permanentManagerMs` (en yükseği). Kapalıyken her dönüşte tam hız 12/24 saat; eski `rewards.managerMs` havuzu yalnız eski kayıtlar için korunur.
- Yeni ASC kimlikleri (non-consumable): `com.fabrikator.oyun.manager.permanent.12h`, `.permanent.24h`. Eski consumable `manager.12h/.24h` kullanılmaz. `server/purchase-verify` listesi güncellendi, sunucu ayrıca dağıtılmalı.
- Yerelde bağımlılık kurulu değil; test/tsc CI'da.

## Aktif görev: Kalite · marka · karaborsa · izin penceresi (2026-12-11)
Dal `claude/project-thread-6ue7wd`. Kullanıcı merge + TestFlight'ı önceden onayladı; App Store gönderimi yok. Şubeler/şehirler ertelendi.
- `src/brand.ts` (saf): yıldız 1–5 = 1 + makine (seviye−1) + tam kadro (işçi ≥ seviye+1) + kaliteli malzeme (start `premium`, malzeme maliyetinin %25'i ek nakit → wip). `Goods.qs` yıldız puanı (isteğe bağlı; yoksa 1★). Toptan fiyat 1★ liste, her yıldız +%6.
- Marka `g.brand` (onda bir, 0–1000): yasal satış/teslimde parti × yıldız × 5; kademeler 20/45/75 puan → teklif +1, parti +kademe, fiyat +%5/kademe. Kademe 0'da teklifler birebir eski.
- Karaborsa `blackSell` (`g.bm`): 2× fiyat, vergisiz, nakliye var, ≤3 parti; risk +6+6/parti, günde −20; baskın ihtimali %3 + (risk−30)×0,8 (≤%75), tohumlu zar; baskın kasanın %40'ı (`bm.lost` gider, operatingProfit'te), marka −%30 (en az 10 puan), risk 20.
- Arayüz: `Popup` (components.tsx) ortalı pencere; ana menü analitik izni artık Popup. Satış ekranında yıldız, marka paneli, karaborsa paneli + onay ve baskın pencereleri; ürün ekranında kaliteli malzeme anahtarı.
- `app.json` `ITSAppUsesNonExemptEncryption: false` (Missing Compliance beklemesin). Build numarası EAS remote autoIncrement.
- Not: karaborsa/polis teması App Store yaş derecelendirmesi anketinde değişiklik gerektirebilir.

## Aktif görev: Rehber · görevler · dönüş ekranı · TR/EN · mağaza hız/yönetici · reklam ×20 (2026-12-11)
Dal `claude/project-thread-xbfe7y`, PR #64. Merge ve TestFlight kullanıcı onaylı; App Store gönderimi onaysız.
- Analitik izni: sabit alt kart (iki eşit düğme). Ayarlardaki anahtar aynı.
- Rehber (`src/game/tutorial.ts`, `TutorialCoach.tsx`): 12 adım (görev şeridi, tedarik, işçi, üretim, satış, siparişler, kasa, Üretim/Şirket/Görevler/Mağaza sekmeleri, yükseltme); ana ekran ve sekme çubuğunda vurgu; atlanabilir; Ayarlar'dan yeniden başlar. `prefs.tutorialV` (TUTORIAL_V=2) değişince herkese bir kez gösterilir; yapılmış adımlar atlanır.
- Başlangıç zinciri `STARTER_CHAIN` (9 görev) ana ekranın üstünde.
- Kapalıyken (`src/game/away.ts`): yarı hız, en çok 4 saat. Yönetici varsa (`rewards.managerMs`, isteğe bağlı alan, göç yok) süresi kadar tam hız: ham madde alır, üretir, satar, stoğu yeten siparişi teslim eder; harcanan süre düşer. "Sen yokken" ekranı kartlı (üretilen, satılan, teslim, giren/çıkan, net).
- Mağaza (üstte): kalıcı hız %25 (`premium_production`) / %50 / %75 / %100 (`speed_50/75/100`, en yükseği sayılır), yönetici 12 sa (`manager_12h`) ve altın 24 sa (`manager_24h`, birikir, en çok 7 gün). Her üründe açıklama. Görseller `assets/art/store/*.webp`, betik `scripts/blender/store_art.py` (pip bpy 5.3).
- Reklam nakit ödülleri ×20 (`AD_CASH_MULT`, coin/double/taskBonus; liveops sınırından sonra çarpılır).
- App Store Connect'te açılması gereken ürünler: `com.fabrikator.oyun.speed.50/.75/.100` (non-consumable), `com.fabrikator.oyun.manager.12h/.24h` (consumable). `server/purchase-verify` SKU listesi güncellendi; sunucu ayrıca dağıtılmalı.
- Ekonomi riski: reklam 60.000 TL/izleme (başlangıç sermayesi 150.000 TL); hız 2 kata kadar kalıcı; yönetici tam hızda 24 saate kadar.
- Doğrulama: tsc temiz, `npm test` 696/696, lint 0 hata. Doğrulanmadı: simülatör/cihaz, ekran görüntüsü, Maestro.

## Aktif görev: TR + EN çok dil desteği (2026-12-09)
Dal `claude/i18n-tr-en-3tgakq` (main'e PR yok; kullanıcı onayıyla). Rehber: `docs/i18n.md`; terimler: `docs/i18n-glossary.md`; karar bekleyen terimler: `docs/i18n-open-questions.md`.
- Altyapı: i18next + expo-localization (yeni native modül: yeni EAS derlemesi gerekir). `src/i18n/core.ts` (`translate`, dil durumu), `strings.ts` (Proxy; eski `t.a.b` çağrı yerleri değişmedi), `lazy.ts` (`localized`: veri tablolarında görünen ad çağrı anında çevrilir; kimlikler aynı). Metinler `src/i18n/locales/<dil>/*.json` (14 ad alanı, ~3.400 metin); tipler `npm run i18n:types` ile üretilir.
- Dil: ayarlarda Otomatik/Türkçe/English; Otomatik = cihaz Türkçe ise TR, değilse EN. Tercih `prefs` içinde (kayıt v5 değişmedi). Yeni dil = `locales/<kod>/` klasörü + `languages.ts`'e tek satır.
- Biçim: `src/design/format.ts` Intl ile; ₺ her dilde kalır, kur dönüşümü yok. Ekonomi hesabı değişmedi; yalnız gösterim.
- Test ortamı TR sabit; TR çıktısı eski sözlükle 2.068 yaprakta birebir doğrulandı. `tests/i18n.test.mjs` (eşlik, değişken, tip güncelliği, TR/EN örnekleri, Türkçe kalıntı, modül düzeyi yakalama taraması `scripts/i18n/check-captures.mjs`).
- Doğrulama: typecheck temiz, `npm test` 556/556, lint 0 hata (14 uyarı = başlangıç), `gen-types --check` temiz, `expo export --platform ios` fazlar 1-2'de geçti.
- Doğrulanmadı: simülatör/cihaz/Maestro, görsel taşma (uzun EN etiketler kod incelemesiyle), `expo export` son halde, `test:balance`.
- Gizlilik (2026-12-09): `web/gizlilik.html` ve `PRIVACY.md` TR+EN, gerçek davranışa göre: cihazda SQLite, AdMob (UMP/ATT), yerel bildirim (push belirteci yok), cihaz içi analitik (ağ yok). Hukuki inceleme gerektirenler: yayıncı adı/adresi, hedef kitle, ASC "Data Used to Track You", Play Data safety, GDPR/KVKK hakları ve iletişim, Apple/Google SDK manifest doğrulaması.
- Durum (dokunulmadı, onay yok): AdMob `app.json` içinde Google TEST kimlikleri (gerçek kimlik sahibinden); analitik main'de yalnız cihaz içi. Açık PR'lar: #61 LIVE CONTROL (taslak, #57'yi içerir; opt-in canlı analitik, Cloudflare D1, OTA) gizlilik metnini ve veri akışını değiştirir ve `gizlilik.tsx`/`PRIVACY.md`/`handoff.md` ile çakışır; #54 kapatılması önerilir; #47 NEXUS alt ajan modeli; #59 token tasarrufu. Merge/deploy/build/submit yapılmadı.
- Sonraki: cihazda TR/EN tur; açık terim kararları; Maestro akışlarının dil sabitlemesi; EN gizlilik sayfası hukuki gözden geçirme; PR kullanıcı onayıyla.

## Aktif görev: Oynanış çeşitliliği — Pazar · Fuar · Denetim (2026-12-07)

## Aktif görev: LIVE CONTROL CENTER — analitik · LiveOps · gece yayını · OTA (2026-12-09)
Dal `claude/fabrikator-live-control-ocx8x8` (PR #57 birleştirildi; #54 gereksiz → kapatılması önerildi). Merge/deploy/EAS/build yok.
- Sözleşme: `src/liveops/schema.ts` (tek kaynak, sınırlar), `docs/liveops/API.md`; rehber `docs/liveops/README.md`.
- Sunucu `server/live/` (Worker + D1, migrations 0001–0003, staging/production env, cron */15, roller ADMIN/VIEWER, audit, otomatik geri alma). Eski `server/analytics/` kaldırıldı.
- Panel `server/live/public/` (statik, 11 sekme, SVG grafik); yerel önizleme `node server/live/dev/preview.mjs`.
- İstemci: `src/liveops/*` (ayrı `fabrikator-liveops.db` önbellek), motor bağlama (workshop/industry/production engine), özel sipariş (`g.lo`, `Offer.special` isteğe bağlı alanlar), analitik v2 `src/monetization/analytics/*`, OTA `src/ota/*` (expo-updates ~58.0.23, fingerprint runtime).
- Doğrulama: `npm test` 630/630 (başlangıç 542), tsc temiz, eslint 0 hata (16 eski uyarı), `test:balance` main ile birebir (yalnız süre farkı), `expo export --platform ios` derlendi, `export-econ-ref --check` güncel; Worker yerel `wrangler dev --local --test-scheduled` uçtan uca (register→heartbeat→stats→taslak→onay→cron→`/v1/config` 200/304→geri alma); panel Playwright ile 430×932 ve 1440×900, konsol hatası/taşma yok (CI'a eklenmedi).
- Doğrulanamayan: cihaz/simülatör/Maestro, gerçek Cloudflare dağıtımı, gerçek AdMob raporu, gerçek EAS Update.
- PR #61 tur 2 (2026-12-09): `expo install --check` kök nedeni Expo yama sürümleri (main de kırık) → b3230f5 düzeltildi, CI verify yeşil. Kayıtta parti bedeli tam eşitlik (`Plant.wipBps` isteğe bağlı; eski kayıt değişmez). Ekonomi sınırları simülasyonla (`npm run sim:limits`, `qa/liveops-limits.json`): reklam ≤35.000 TL, ≤2 özel sipariş, ≤50 adet, prim ≤1,3× (birleşik uç 1,85× erken hızlanma, eşik 2×). Panel Playwright CI (`.github/workflows/live-panel.yml`). D1 maliyeti yerel ölçüldü (`server/live/dev/measure.mjs`, README): ETag/304, isolate önbelleği, migration 0004 (indeks); ücretsiz planda sınırlayıcı yazma ≈155 satır/oyuncu/gün → ~650 DAU (heartbeat 300 sn ile ~1.500). AdMob gereksinimleri `docs/liveops/ADMOB_REPORTING.md`; dağıtım planı `docs/liveops/DEPLOY.md`. Testler: `npm test` 648/648, tsc temiz, eslint 0 hata, panel e2e geçti, iOS export derlendi.
- Açık: `admob.mjs` düzeltmeleri (LA saat dilimi günü, son 3–7 gün yeniden çekme, 429 geri çekilme, para birimi, boş yanıt) uygulanmadı — belgede listeli. Heartbeat aralığı yazma maliyetinin ana kaldıracı (istemci kararı). `live-analytics` "revoking consent" testi aralıklı kırılabiliyor (önceden de vardı).
- Sonraki (kullanıcı onayıyla): staging D1 + deploy, production binding karşılaştırması + VIEWER_KEY + deploy, yeni App Store build (expo-updates) → `ota:fingerprint`, App Privacy güncellemesi.

## Önceki görev: Oynanış çeşitliliği — Pazar · Fuar · Denetim (2026-12-07)
Dal `claude/lucid-davinci-xgp6ft`. Plan onaylı (Opus); uygulama Sonnet `uygulayici` (A1, A2+B, C+D, E+F). Merge/EAS/TestFlight yok.
- Motor `src/activities/` (types, state, data, commands, market, fair, audit). Kayıt: yeni tablo yok; `g.act` (v1) `upgradeAct` ile eski kayıtlara boş eklenir; `Line.used?` (grade, risk, life, defect) yalnız 2. el hatlarda. `operatingProfit` act.costs/prizes içerir.
- Pazar: günlük deterministik 3 ilan + 1 tur tabanlı ihale (+ prestij), ekspertiz, kupon, geri satış yok. 2. el hat: ömür, kusur, arıza riski `netTick`'te; bakım bedeli riskle artar.
- Fuar: 3 günlük takvim, 5 tema ağırlığı, tasarım puan tavanı, 4 rakip, sonuç kapanışta; ödül 1./2./3. = 3,0/1,0/0,5 × bütçe[L][1]; tema ödülleri (modül, takviye, kupon, itibar). EV testi: tema uyumlu 2–3. kademe > 0, genel maksimum < 0.
- Denetim: ana 3B sahnede `AuditOverlay` (tek GLView); bulgular yalnız sahip olunan varlıklardan; 6 gözlem, 3 eylem, bütçe; kapanışta düzeltilmeyenlerin deterministik sonuçları.
- Arayüz: `app/{etkinlikler,pazar,fuar}.tsx`, `src/screens/activities.ts`, `src/i18n/activities.ts`, bildirim/ses/danışman bağlandı.
- Doğrulama: `npm test` 539/539, typecheck temiz, lint 0 hata, `test:balance` geçti, `expo export --platform ios` derlendi.
- Doğrulanamayan: simülatör/cihaz/Maestro (konteynerde yok); ekranlar yalnız derleme + seçici testleriyle. Alan çipleri kamerayı odaklamıyor (sahnede alan koordinatı yok); 3B dokunma→alan eşlemesi en iyi çaba.
- Sonraki: cihazda oynanış turu, Maestro akışı (pazar/fuar/denetim), denge ince ayarı; PR kullanıcı onayıyla.

## Önceki görev: Ürün 3B modelleri (docs/PRODUCT_MODELS.md bağlayıcı sözleşme)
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
LIVE CONTROL CENTER PR #61 incelemede; iOS 3D Scene/Maestro sonucu ve tüm CI yeşili teyit edilecek, ardından (yukarıdaki "Sonraki"). Önceki açık: 3B modeller ve işçi anatomisi build'lerinin fiziksel cihazda denenmesi.

### Parti sırası oyun (Eren'in seçimi 2-3, 2026-12-20) — 44 onay bekliyor
- Sürpriz olaylar (acil sipariş / makine tekledi / rakip ucuz) partilerin yaklaşık yarısında; doğru seçim ₺200 (grants) ya da 5 sn kısalma. Kalite bandı: 5 kusurlu yakala → +1 yıldız (+%6 fiyat), parti başı bir kez.
- Dosyalar: src/game/batchPlay.ts, src/design/BatchPlay.tsx, workshop.ts komutları qc/jobEvent, tests/batch-play.test.mjs.
- Doğrulama: npm test 747/747, web 46/46 denetim (run 50609857525). Kasalar 163,4-199,9 bin. Olay 0-5 kez/oyuncu.
- Açık: kimse bir partide 5/5'e ulaşmadı (yıldız hiç verilmedi); A ve H'nin uzun partide ~2 dk boşluğu sürüyor. Yükleme Eren'in onayını bekliyor.
- 44d (QC_GOAL 3, run 50616872320): 46/46 denetim, 747/747 test, kasalar 171,6-195,4 bin. Yıldız 3 partide geldi (C x2, G). Asıl boşluk 3.-5. dakikada: toptancı talebi dolu + sipariş yok, 5 oyuncu 59-144 sn bekledi (uzun parti değil). 7/8 görevlerde 6/9 "Kredi geçmişi"nde. Yükleme Eren'in onayını bekliyor.
- 44e (Eren: "oynatma yeniden build al", yorum turu istemedi): talep dolunca açılmış başka ürünün boş talebi varsa bekleme yerine o ürün; bekleme kartında sıradaki hedef (makine seviyesi, kalan kâr); kredi görevi şeridinde Banka düğmesi + açıklama (kredi oyuncunun kararı); kalite kontrol tamam yazısı +%6 satış fiyatı. Testler 748/748, denge OK. Main'e alındı, TestFlight'a gönderildi (inceleme yok).

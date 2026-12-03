# FABRİKATÖR ses sistemi (Aşama 01: endüstriyel ses deneyimi)

Tester geri bildirimi: oyun "sessiz bir işletme uygulaması" gibi hissettiriyordu. Bu aşama
merkezi bir ses motoru, özgün oyun müziği, üretim durumuna bağlı makine sesleri ve oyun
olaylarının seslendirilmesini ekler. Ekonomi, kayıt (SQLite), IAP, AdMob ve 3B sistemlerine
dokunulmadı; ses katmanı yalnız gerçekleşmiş olayları ve kayıtlı durumu dinler.

## Mimari

```
prefs (kv-store) ──► mixer.ts ──► kanal kazançları ─┐
AppState / AdMob phase / StoreKit status ──────────┤
expo-router yolu + açılış menüsü ──► sceneFor() ────┤        ┌────────────────────┐
kayıt (g) ──► snapshot() ──► machineLoops() ────────┼──────► │  AudioEngine       │──► expo-audio
GameEventBus ──► eventSounds() ─┐                   │        │  (engine.ts, saf)  │    AudioPlayer
CommandFeed ──► commandSound() ─┼► pickEvents() ────┘        └────────────────────┘
kayıt farkı ──► stateSounds() ──┘
```

| Dosya | Görev |
|---|---|
| `src/audio/catalog.ts` | Ses kimlikleri, kanal, seviye, öncelik, tekrar koruması, süre, sınırlar (saf veri). |
| `src/audio/mixer.ts` | Oyuncu ayarı → kanal kazancı; algısal (kare) eğri; "tümünü kapat". |
| `src/audio/engine.ts` | Platformdan bağımsız motor: havuz, öncelik, sınırlar, fade/crossfade, askıya alma, kısma, bellek. |
| `src/audio/director.ts` | Oyun olayı / komut / ekran / fabrika durumu → ses olayları ve döngüler (saf). |
| `src/audio/runtime.ts` | expo-audio arka ucu, iOS ses oturumu, uygulama ömürlü tek motor örneği. |
| `src/audio/AudioDirector.tsx` | Bütün bağlantılar (ayarlar, AppState, reklam, satın alma, ekran, kayıt, olaylar). |
| `src/audio/sources.ts` | Paket kaynakları (`require`), uygulamaya gömülü. |
| `src/game/commandFeed.ts` | Komut sonucu (başarılı/başarısız) bildirimi; ekonomiyi değiştirmez. |

### Kanallar ve kurallar

| Kanal | İçerik | Ayar | Eşzamanlı tek seferlik |
|---|---|---|---|
| music | 3 parça | Oyun müziği + seviye | – (tek parça, geçişte 2) |
| ambience | fabrika salonu | Makine ve ortam + seviye | – |
| machine | 6 makine döngüsü + makine olayları | Makine ve ortam + seviye | 3 (döngü en fazla 4) |
| sfx | para, teslimat, görev, seviye… | Ses efektleri + seviye | 4 |
| ui | dokunma, seçim, geri, sekme | Ses efektleri + seviye | 3 |
| notify | yeni teklif, gecikme, kritik uyarı, arıza ikazı | Bildirim sesleri (efekt seviyesi) | 2 |

- **Ön yükleme**: sık sesler (`PRELOAD`) açılışta; diğerleri ilk kullanımda. Oynatıcılar yeniden
  kullanılır, React çizimleriyle yeniden oluşturulmaz. Kazancı 0 olan kanal oynatıcı açmaz.
- **Tekrar koruması**: her sesin `cooldownMs` süresi; aynı ses kopya sınırı (`maxVoices`), hepsi
  meşgulse en eski kopya baştan başlar (üst üste binme yok).
- **Yorgunluk**: aynı ses 6 sn içinde tekrarlandıkça %15 kısılır (en fazla yarıya); ara verince
  tam seviyeye döner. Para sesleri tatmin edici kalır ama sürekli satışta kulak yormaz.
- **Anlık yoğunluk**: 120 ms içinde en fazla 2 oyun sesi başlar; fazlası öncelik sırasıyla elenir
  (`pickEvents` aynı ses dosyasını bir kez çalar).
- **Öncelik**: kanal/genel sınır doluysa daha düşük öncelikli ses susturulur, eşit/üstüyse yeni
  ses düşer.
- **Fade**: döngü açılışı 700 ms, kapanışı 600 ms; müzik ilk açılış 2,5 sn, parça değişimi 1,8 sn
  çapraz geçiş. Hızlı zamanlayıcı (40 ms) yalnız fade sürerken çalışır.
- **Bellek**: tek seferlik oynatıcılar en fazla 18 (en uzun süredir kullanılmayan boştaki bırakılır);
  kullanılmayan döngü 20 sn, müzik 120 sn sonra bırakılır; `dispose()` hepsini kaldırır.
- **Hata dayanıklılığı**: eksik/bozuk dosya veya yerel hata oyunu durdurmaz; varlık 2 başarısız
  denemeden sonra bir daha açılmaz, diğer sesler çalışmaya devam eder.

## Müzik

Üç özgün, sözsüz endüstriyel elektronik parça (`scripts/audio/music.py`):

| Parça | Ekranlar | Tempo / ton | Uzunluk | Karakter |
|---|---|---|---|---|
| `main` "Fabrika" | açılış menüsü, Fabrika, Üretim, Fabrikam, Depo, Ürün | 94 BPM, Re minör | 81,7 sn (32 ölçü) | derin bas, yumuşak mekanik ritim, arp, altın çan parıltısı |
| `office` "Yönetim" | Finans, Banka, Piyasa, Siparişler, Şirket, Görevler, Mağaza, Ayarlar… | 80 BPM, Fa lidya | 72 sn (24 ölçü) | sakin pad, saat tıkırtısı, seyrek elektrikli piyano |
| `heavy` "Sanayi" | Sanayi bölgesi | 100 BPM, Do minör | 76,8 sn (32 ölçü) | nabız gibi bas, hidrolik nefes, örs vuruşları |

- Aynı parçayı kullanan ekranlar arasında geçişte müzik hiç kesilmez (motor aynı parçayı yok sayar).
- Parça değişince 1,8 sn çapraz geçiş; eski parça **duraklatılır ve konumunu korur**, geri
  dönüldüğünde kaldığı yerden sürer (120 sn kullanılmazsa bellekten bırakılır).
- Kusursuz döngü: parçalar dairesel render edilir (reverb/yankı kuyrukları başa sarılır), uzunluk
  AAC çerçevesinin (1024 örnek) tam katıdır, kodlayıcıya döngünün sonu ön dolgu olarak verilir
  ve mp4 edit list ile atlatılır. Derleme, kodlanmış dosyada dikişi ölçer ve bozuksa durur.
- Uzun dinleme: melodi seyrek; her 8 ölçüde doku değişir; 2–8 kHz bölgesi yumuşatıldı;
  telefon hoparlöründe duyulsun diye bas, 140–1100 Hz armoniklerle desteklendi.

## Fabrika ve makine sesleri

Yalnız gerçekten çalışan makinelerin döngüleri açılır ve yalnız üretim sahnesi görünen
ekranlarda (`/`, `/sanayi` tam; Üretim/Fabrikam/Depo/Ürün kısık). Durum, 3B sahnenin okuduğu
`snapshot()` görünümünden alınır: sahne bir hattı çalışıyor gösterdiğinde sesi de açılır, iş
bitince ikisi birlikte durur (ses 600 ms'de yumuşakça kapanır).

| Döngü | Kaynak durum |
|---|---|
| `loop_saw` ahşap kesim + `loop_conveyor` bant | atölyede üretim sürüyor |
| `loop_motor` | Tekstil (dokuma tezgâhı) |
| `loop_hydraulic` | Plastik, Metal, İnşaat malzemeleri (presler) |
| `loop_conveyor` | Gıda (paketleme hattı) |
| `loop_robot` | Elektronik (dizgi hattı) |
| `loop_metal` | Otomotiv (CNC hücresi) |
| `loop_alarm` | bakım bekleyen (arızalı) hat; arızalı hattın kendi sesi susar |
| `amb_factory` | fabrika salonu ortamı (fabrika ekranları) |

Tek seferlik makine sesleri: makine başlatma/durdurma, üretim tamamlandı, arıza, tamir, depo
yükleme (forklift), pres darbesi.

## Oyun olayları

| Olay | Ses | Kaynak |
|---|---|---|
| Para kazanma / büyük kazanç (≥15.000 TL) | `coin_small` / `coin_big` | satış olayı, kredi/mevduat çekme, hisse satışı |
| Para harcama | `coin_spend` | malzeme alımı, ödeme, mevduat, hisse alımı |
| Yeni iş teklifi | `offer_new` | kayıtta yeni teklif kimliği |
| İş kabul / reddetme / pazarlık | `offer_accept` / `offer_decline` / `offer_accept` | komut |
| Sipariş gönderme / başarılı teslimat | `order_ship` / `delivery_success` | komut / teslim olayı |
| Geciken teslimat | `delivery_late` | süresi geçen sipariş cezası (kayıt farkı) |
| AR-GE başlatma / tamamlama | `research_start` / `research_complete` | olay ve komut |
| Yeni makine (seviye/teknoloji) | `machine_buy` | olay |
| Fabrika genişletme (yeni sanayi parseli) | `factory_expand` | olay |
| Seviye atlama | `level_up` | olay |
| Yeni özellik (ürün hattı) açılması | `unlock` | olay |
| Görev tamamlama | `mission_complete` | görev ödülü komutu |
| Günlük ödül | `daily_reward` | ödül (yinelenen işlemde ses yok) |
| Başarılı satın alma (IAP) | `purchase_success` | doğrulanmış mağaza ödülü |
| Başarısız işlem | `action_fail` | reddedilen komut |
| Kritik şirket uyarısı | `critical_alert` | yeni ortaya çıkan kritik uyarı (20 sn'de en fazla bir) |
| Menü/buton | `ui_tap`, `ui_toggle`, `ui_back`, `ui_open` | bileşenler |

İhale başvurusu/kazanma/kaybetme (`TENDER_*`) oyunda henüz yok: olaylar ve sesleri tanımlı,
üretici kod yok (test bunu denetler). Mekanik eklendiğinde `emitAudio("TENDER_WON")` yeterli.

## Ayarlar ve kalıcılık

Ayarlar → **Ses**: tümünü kapat, ana ses, oyun müziği (+seviye), ses efektleri (+seviye), makine
ve ortam (+seviye), bildirim sesleri, titreşim, varsayılan ses ayarları. Seviye çubuğu %10
adımlı; sürüklenebilir, dokunulabilir ve VoiceOver'da "ayarlanabilir" öğedir.

Ayarlar mevcut tercih kaydında (`ui.prefs.v1`, kv-store) saklanır; ekonomi kaydına (SQLite)
dokunulmaz. Eski kayıtlar: yeni alanlar varsayılanla gelir; profil, teklif ve titreşim tercihi
korunur. Aşama 01 öncesi "atölye ortam sesi" varsayılan kapalıydı; eski kayıtta bir kez açılır
(efekt sesini kapatmış oyuncuda kapalı kalır). Sonraki tercihler aynen korunur (`audioV`).

## iOS davranışları

| Durum | Davranış |
|---|---|
| Ses oturumu | `ambient` kategori (`playsInSilentMode:false`, `mixWithOthers`): sessiz anahtarda oyun sesleri çalmaz, oyuncunun kendi müziği kesilmez. |
| Arka plan izni | Yok: `expo-audio` eklentisinde `enableBackgroundPlayback:false` (UIBackgroundModes'a `audio` eklenmez). |
| Arka plan / inactive | Bütün sesler anında durur (fade beklenmez; zamanlayıcı durabilir). Öne dönüşte ses oturumu yeniden kurulur, müzik kaldığı yerden yumuşakça döner. |
| Telefon görüşmesi, Siri, alarm | expo-audio kesintide oynatıcıları duraklatır; uygulama "inactive"e geçtiği için motor da askıya alır; dönüşte motor oturumu ve istenen döngüleri yeniden başlatır. |
| Kulaklık/Bluetooth çıkarılması | expo-audio oynatıcıları duraklatır (iOS kuralı). Bir sonraki ekran/durum değişikliğinde veya uygulama öne döndüğünde motor döngüleri sürdürür; sessiz anahtar kuralı geçerli kalır. |
| AdMob ödüllü reklam | `phase === "showing"` boyunca oyun sesi tamamen susar; reklam kapanınca ses oturumu yeniden kurulur, önceki seviye ve müzik konumu geri gelir; reklam sırasında verilen ödülün sesi dönüşte (8 sn içinde) çalar. |
| StoreKit satın alma | Satın alma/geri yükleme sürerken müzik ve ortam %25'e kısılır; sayfa açıkken uygulama "inactive" olursa ses ayrıca durur. Başarı sesi doğrulanmış ödülden sonra çalar. |

## Varlıklar, kaynak ve lisans

- 44 dosya: 3 müzik, 8 döngü, 33 efekt (`assets/audio/{music,loops,sfx}/*.m4a`).
- Kaynak: `scripts/audio/{dsp,music,sfx}.py` (numpy/scipy sentezi) → `scripts/audio/build.py`
  (ffmpeg yerleşik AAC kodlayıcı). Harici kayıt, sample, ses kütüphanesi, telifli oyun sesi,
  ücretli servis veya API kullanılmadı.
- Lisans: özgün, projeye ait; üçüncü taraf hakkı yok. Her dosyanın kaynak işlevi, süresi,
  boyutu, tepe/RMS seviyesi, SHA-256 özeti ve lisansı `assets/audio/manifest.json` içinde.
- Biçim: AAC-LC (m4a), 44,1 kHz; müzik stereo 96 kbps, döngü/efekt mono 64 kbps. Hepsi uygulamaya
  gömülü; internet gerekmez.
- Boyut: 3,53 MB (müzik 2,69 MB, döngü 0,40 MB, efekt 0,45 MB). Kaldırılan eski WAV sesler
  0,71 MB; net artış ≈ 2,8 MB.
- Yeniden üretim: `pip install numpy scipy` + ffmpeg, `python3 scripts/audio/build.py`
  (`--only id,id` ile seçili sesler). Derleme her döngüde kodlama öncesi/sonrası dikiş ve
  başlangıç bozulması denetimi yapar.

## Testler

`tests/audio.test.mjs` (sahte oynatıcı + sahte saat): varlık/lisans/manifest tutarlılığı, döngü
uzunlukları, boyut bütçesi, ayar kalıcılığı ve eski kayıt uyumluluğu, karıştırıcı, oynatıcı
yeniden kullanımı, tekrar koruması, yorgunluk, eşzamanlılık ve öncelik, kapalı kanal, eksik/bozuk
dosya, müzik sürekliliği ve çapraz geçiş, döngü fade ve bellek bırakma, makine döngüsü sınırı,
arka plan/ön plan, reklam sonrası geri gelme, reklam + arka plan, satın alma kısması, ayar
değişikliği, bellek sızıntısı, performans (20.000 tetikleme), olay/komut eşlemesi, planlı
olayların üreticisizliği, ekran sahnesi, makine durumuna göre döngüler, uçtan uca tekrar senkronu.

Maestro (`scripts/ios-scene/fabrikam.yaml`): gerçek iOS Release simülatör derlemesinde ses
paneli çizilir, seviye çubuğuna dokunulur, varsayılana dönülür; ekran görüntüsü OCR ile denetlenir.
Akışın tamamı boyunca gerçek expo-audio modülü müzik ve makine seslerini çalar.

## Gerçek cihazda doğrulanacaklar

Bu ortamda ses dinlenemez ve fiziksel iPhone yoktur. Aşağıdakiler kodla/testle hazırlanmış,
ancak **cihazda duyularak doğrulanmamıştır**:

1. Müzik ve döngülerde dikişin duyulmaması (AVQueuePlayer + AAC edit list). Derleme kodlanmış
   veride dikişi ölçer, ancak AVFoundation'ın döngü geçişindeki zamanlaması cihazda dinlenmeli.
2. iPhone hoparlöründe miks dengesi (müzik ↔ makine ↔ efekt seviyeleri) ve uzun süre
   dinlemede yorgunluk; gerekirse `catalog.ts` seviyeleri ayarlanır.
3. Sessiz anahtar: anahtar açıkken hiçbir oyun sesi çalmamalı.
4. Telefon araması / Siri / alarm kesintisi sonrası müziğin geri gelmesi.
5. AirPods/Bluetooth bağlanma-ayrılma ve kablolu kulaklık çıkarma.
6. AdMob ödüllü reklam: reklam sırasında oyun sesi olmamalı, sonrasında müzik ve ödül sesi gelmeli
   (AdMob SDK'nın ses oturumunu değiştirmesi dahil).
7. StoreKit satın alma sayfası açıkken ses çakışması olmaması.
8. Oyuncunun kendi müziği (Spotify/Apple Music) çalarken oyun müziğinin üst üste binmesi:
   `ambient` kategori karıştırır; oyun müziği ayarlardan kapatılabilir. (iOS'un "başka ses
   çalıyor" ipucu expo-audio'da açık değil; otomatik susturma yok.)
9. Uzun oturumda bellek ve CPU (Instruments: Allocations, Time Profiler); tek seferlik
   oynatıcı sayısı 18 ile sınırlı.
10. Android: aynı varlıklar ExoPlayer ile çalar; edit list ve döngü davranışı Android cihazda da
    dinlenmeli.

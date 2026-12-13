# Canlı FABRİKATÖR analitiği

Canlı ölçüm açık onay gerektirir. Ön planda iki dakikada bir, ayrıca arka plana geçerken hız sınırına uyan bir son sinyal gönderilir. Günlük sayaçlar, sınırlı olay kuyruğu ve teknik bağlam için ayrıntılar `docs/liveops/API.md` dosyasındadır. Onay öncesi sayaçlar paylaşılmaz. Kimlik her UTC gününde yenilenir. Çevrimiçi sayı son beş dakikada bildirilen kurulumları ölçer. Oturum veya indirme sayısı değildir.

- **Kaynak.** iOS StoreKit ortamı kullanılır. Sandbox, TestFlight ve App Review'u kapsayabilir. Simülatör, geliştirme, kurumsal ve ad hoc imzalı yapılar geliştirici olarak işaretlenir. Android mağaza kaynağı doğrulanamıyorsa bilinmiyor gösterilir. OTA kanalından çıkarım yapılmaz. App Store'dan yüklenmiş kişisel cihazda testten önce Ayarlar'dan paylaşımı kapatın. Kimlik veya cihaz listesi ile test cihazı eşleştirilmez.
- **Davranış.** Yeni onay verenlerde D0 sinyali kabul edildiyse sonraki 1, 3, 7 ve 30. UTC günlerindeki aktiflik işareti iletilir. Bu ölçüm kurulum tarihinden değil, onay gününden başlar. İlk üretim ve satış süreleri onaydan itibaren geçen gerçek süredir ve eski kayıtlardan doldurulmaz. İlk ve en yüksek rehber adımı, bitiş ve açıkça atlama eylemi gün bazında ölçülür. Eski `tutorial_complete` sayacı yalnız ilk üretim ve satışın yapıldığını belirtir.
- **Güven.** App Attest doğrulaması yoktur. Kaynak ve olaylar istemci beyanıdır. Satın alma bildirimleri gelir kanıtı oluşturmaz. Gerçek gelir App Store Connect ve AdMob raporlarından izlenir. Kimlikli kayıtlar 30 gün, kimliksiz günlük kohort toplamları 60 gün saklanır. Paylaşım kapatıldığında yerel kayıt sıfırlanır ve o günün sunucu kaydı için silme isteği gönderilir.

Panel: https://fabrikator-live-analytics.deneme5dy.workers.dev — anahtar yalnız sunucuda ve geliştiricide tutulur. Yeni build öncesi App Privacy beyanı güncellenmelidir. Eski sürümlerde yalnız cihaz içi sayaçlar bulunur.

---

## Önceki cihaz içi tasarım (tarihsel)

# FABRİKATÖR gizlilik uyumlu analitik

Durum: cihaz içi sayaç altyapısı hazır; ağ gönderimi yok, hiçbir servis açık değil.

## 1. Tasarım kararı

**Karar:** Analitik yalnızca cihaz içinde, toplu sayaç olarak tutulur. Hiçbir ağ çağrısı yapılmaz. Gerçek pazarlama ve gelir ölçümü Apple ve Google'ın resmi raporlarından okunur. Cihaz içi sayaç bu raporların göstermediği ya da gecikmeli gösterdiği oyun içi davranışı tamamlar.

| Karar | Gerekçe |
|---|---|
| SQLite tablosu `analytics_event(event, day, variant, count)` | Oyun hesapsız, çevrimdışı ve tek oyunculu. Kimlik gerekmeyen en küçük veri. |
| Kullanıcı kimliği, IDFA/IDFV, cihaz modeli, IP, serbest metin YOK | Gereksiz kişisel veri toplanmaz. Kullanıcı kuralı ve PRIVACY.md ile uyumlu: veri cihazdan çıkmaz. |
| Gün = UTC gün numarası, saat/dakika YOK | Saat dilimi sapması olmaz; veri tek başına bir kişiyi ayırt etmez. |
| "İlk açılış günü" ve "aktif gün listesi" cihaz içinde (`first_open` satırı, `daily_login` satırları) | Kohort/tutma hesabı sunucusuz yapılır. |
| `AnalyticsSink` yalnız arayüz, varsayılan kapalı | Ağ gönderimi ileride gerekirse tek noktadan, açık rıza ve ayarla açılır. Rıza ve kayıtlı uygulama birlikte yoksa `activeSink()` her zaman `null`. |
| Ücretli analitik servisi açılmadı | Onaysız ücretli servis açmama kuralı. Bu pakette SDK, anahtar ve ağ çağrısı yok. |
| Ayrı dosya `fabrikator-analytics.db` | Oyun kaydının `BEGIN IMMEDIATE` kilidiyle çakışmaz; "Yeni oyuna başla" analitik sayaçlarını silmez; analitik hatası oyun kaydına dokunamaz. |

### Sink sınırı (ileride)

`AnalyticsSink.send({ rows, schema: 1 })` yalnızca toplu satırları taşır. Bir sink eklenirse: açık rıza ekranı, ayarlarda kapatma, PRIVACY.md ve mağaza gizlilik beyanının güncellenmesi, ücretli servisse ayrı onay gerekir. Reklam SDK'sı (AdMob) kendi başına reklam kimliği ve izleme izni (ATT) gerektirebilir; bu ayrı bir gizlilik incelemesidir ve bu paketin kapsamında değildir.

## 2. KPI kaynak tablosu

Rakam uydurulmaz. Aşağıdaki tablo hangi göstergenin nereden okunacağını söyler. Resmi arayüzlerdeki ad ve gün aralıkları değişebilir; yayından önce ilgili arayüzde doğrula.

| KPI | Asıl kaynak (tüm oyuncular) | Cihaz içi sayaç ne yapar |
|---|---|---|
| İndirme (ilk kez indirme) | App Store Connect, App Analytics (App Units) ve Satışlar ve Trendler | Yok. |
| Oturum, aktif cihaz | App Store Connect, App Analytics. Yalnızca verisini geliştiriciyle paylaşmayı kabul eden kullanıcılar sayılır. | Bu cihaz için bugün aktif mi (DAU 0/1), son 7 ve 30 günde aktif gün sayısı. Paylaşım onayı gerekmez ama yalnız tek cihazdır. |
| Tutma (D1/D7/D30) | App Store Connect, App Analytics tutma/kohort raporu (paylaşan kullanıcılar). Gösterilen gün aralıkları ASC'ye bağlıdır. | Bu cihaz için D1/D7/D30: ilk açılıştan tam N gün sonraki UTC günü aktif mi. Kesin sayı değil, geliştirici testi ve QA için gösterge. |
| Ödeme yapan oyuncu sayısı ve oranı | App Store Connect, App Analytics (ödeme yapan kullanıcılar) ve Satışlar ve Trendler | Bu cihaz için `purchase_complete` en az bir mi: 0/1. Toplam ve oran ASC'den. |
| Satın alma geliri, ödeme yapan başına gelir | App Store Connect, Satışlar ve Trendler ve Ödemeler/Finansal raporlar (komisyon ve vergi sonrası da buradan) | YOK. Cihaz mağaza fiyatını, kuru, vergiyi ve komisyonu bilmez. Yalnız `purchase_complete` sayısı ve ürün kırılımı (`product:<kimlik>`). |
| Reklam geliri | AdMob raporları (tahmini kazanç, gösterim, eCPM). Kazanç değerleri kesinleşmeden önce tahmindir. | YOK. Yalnız `ad_offer_view/start/complete/fail` sayıları ve tamamlama oranı. |
| Oyuncu başına gelir (ARPU) | ASC proceeds + AdMob kazancı, aktif/indirme sayısına ASC'den bölünür | YOK. Cihazda sahte gelir göstergesi üretilmez. |
| Dönüşüm hunisi (teklif, mağaza, satın alma) | Yok (ASC bunu oyun içi görmez) | `offer_view`, `store_visit`, `purchase_start`, `purchase_complete`, `purchase_fail`, geri yükleme sayaçları. Cihaz içi sayaç burada asıl kaynaktır. |
| Oyun içi aktivasyon | Yok | `first_production`, `first_sale`, `tutorial_complete` ilk gün bilgisiyle. Cihaz içi sayaç asıl kaynaktır. |
| Çökme | App Store Connect, Xcode Organizer ve Android Vitals (kullanıcı paylaşımıyla) | Yok. |

`ad_offer_complete` sayısı "ödül verildi" demektir, gelir değildir. Geliri AdMob'dan oku.

## 3. Olay sözleşmesi

`track(event, params?)` (`src/monetization/analytics.ts`) senkron çağrılır, asla fırlatmaz, kuyruğa yazar ve toplu işler.

| Olay | Tür | Not |
|---|---|---|
| `first_open`, `first_production`, `first_sale`, `tutorial_complete` | Bir kez | Cihazda yalnız ilk görüldüğü gün yazılır. Budamaya girmez (tek satır). |
| `daily_login` | Günde bir | Aktif gün işareti. Açılış, öne gelme ve oyun olayında çağrılır. |
| `store_visit`, `purchase_*`, `restore_*`, `ad_offer_*`, `offer_view` | Gün başına sayaç | İsteğe bağlı varyant: `params.product`, `params.placement` veya `params.offer` (en çok 48 karakter, `[a-z0-9_.-]`). Başka parametreler atılır. Aynı olay-gün için en çok 24 varyant, fazlası `other`. |

Sınırlar: en fazla 400 gün sayaç tutulur (tek-seferlik satırlar hariç). Sayaç üst sınırı 1.000.000. Kuyruk üst sınırı 200. 2024-01-01'den önceki saat damgası olan olaylar yazılmaz. Yazma hatasında o parti sessizce atılır, oyun etkilenmez.

Bilinen sınır: cihaz saati ileri alınırsa o günün 400 gün gerisindeki sayaçlar silinebilir. Tek-seferlik satırlar ve oyun kaydı etkilenmez.

### "tutorial_complete" ne demek

Oyunda gerçek bir öğretici yok. Ana ekrandaki "Sıradaki adım" kartı (`nextStep`) oyuncuyu işe alma, malzeme alma, üretim başlatma ve satış/teslim adımlarından geçirir. Bu olay uydurma bir öğretici adımı değil, bu ilk-oyun yolunun sonunu temsil eder: **ilk üretim başlatıldı VE ilk satış ya da sipariş teslimi yapıldı.** Kayıt katmanı bu iki tek-seferlik olay varken `tutorial_complete` satırını kendisi yazar. Ayrı bir öğretici eklenirse bu tanım güncellenmelidir.

### Olay kaynakları

- `first_open`, `daily_login`: `AnalyticsProvider` (soğuk açılış ve `AppState` `active`).
- `first_production`: `GameEventBus` `PRODUCTION_STARTED`.
- `first_sale`: `GameEventBus` `PRODUCT_DELIVERED` (pazar satışı veya sipariş teslimi).
- Geri doldurma: analitik eklenmeden önce oynanmış kayıtlarda (`g.job > 0`, `g.sold > 0` veya `g.delivered > 0`) bu iki olay analitiğin ilk çalıştığı güne yazılır. Mevcut oyuncuların ilk açılış günü de güncelleme günü olur; bu yüzden eski oyuncuların D1/D7/D30 değeri gerçek kurulum gününe göre değildir.
- Mağaza, satın alma, geri yükleme ve reklam olayları ilgili özelliklerin kendi kodundan `track` ile çağrılır.

## 4. Cihaz içi KPI formülleri (`analytics/kpi.ts`)

- DAU: bugün `daily_login` var mı (0/1).
- D-N tutma: `ilk açılış günü + N` günü `daily_login` var mı. Bugün bu günden önceyse "ölçülemez" (`eligible=false`).
- Ödeme yapan: tutulan günlerde `purchase_complete` toplamı en az 1 ise 1, değilse 0.
- Tamamlama oranları: `purchase_complete / purchase_start` ve `ad_offer_complete / ad_offer_start` (olay sayısı oranı, para değil). Payda 0 ise gösterilmez.
- Gelir, ARPU, ARPPU: hesaplanmaz.

## 5. Yönetici ekranı

`app/gelir.tsx` bu cihazın sayaçlarını gösterir. Oyuncu menüsünde yoktur; Ayarlar'daki gizli bölümden bağlanması gerekir (bağlantı satırı geliştirme notunda).

---

## Genişletilmiş alanlar ve OTA bağlamı (9 Aralık 2026)

İsteğe bağlı canlı analitik, açık onayla şu ek alanları taşıyabilir: uygulama sürümü/build, platform, güncelleme kanalı, güncelleme kimliği kısaltması (8 karakter; `src/ota/updates.ts` `otaInfo()`), LiveOps yapılandırma sürümü, ilerleme kademesi, nakit kovası, ürün/makine kullanım sayıları, kazanç/harcama kategorileri, teknik hata kodları ve olay akışı. OTA durumları (`onOtaStatus`: checked/none/downloaded/error/emergency) yalnız bu onayla ve yalnız durum/kod olarak (serbest metin yok) olay akışına yazılabilir. Değişmezler: günlük rastgele kimlik, IP saklanmaz, 30 gün saklama, onay geri çekilince bugünkü verinin silinmesi. LiveOps yapılandırma isteği onaysız yapılır ve kimlik içermez (yalnız sürüm/platform/kanal). App Privacy önerisi: Product Interaction + Other Diagnostic Data, kullanıcıya bağlı değil, izleme yok (`PRIVACY_AND_APP_PRIVACY.md`).

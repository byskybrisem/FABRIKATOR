# AdMob Reporting API – Doğrulama Notları (admob.mjs)

Durum: yalnız resmî belgelerden derlendi; gerçek hesapla DOĞRULANMADI. Tarih: 2026-12-09.
Kaynak kısaltmaları: [GS] https://developers.google.com/admob/api/v1/getting-started · [AUTH] https://developers.google.com/admob/api/v1/how-tos/authorizing · [NR] https://developers.google.com/admob/api/reference/rest/v1/accounts.networkReport/generate · [MR] https://developers.google.com/admob/api/v1/reference/rest/v1/accounts.mediationReport/generate · [MD] https://developers.google.com/admob/api/v1/report-metrics-dimensions · [OV] https://developers.google.com/admob/api/v1/report-overview · [FT] https://developers.google.com/admob/api/reference/rest/v1/ReportFooter · [ACC] https://developers.google.com/admob/api/reference/rest/v1/accounts · [ERR] https://developers.google.com/admob/api/v1/errors · [Q] https://developers.google.com/admob/api/quotas · [TOK] https://developers.google.com/identity/protocols/oauth2#expiration · [TZ] https://support.google.com/admob/answer/7276705 · [FR] https://support.google.com/admob/answer/13291097 · [EST] https://support.google.com/admob/answer/6147072

## 1. Etkinleştirme ve OAuth
- Google Cloud projesinde AdMob API etkinleştirilir (API Library > AdMob API > Enable) [GS]. Etkin değilse 403 "Permission Denied" [ERR].
- Servis hesabı: belgelerde YOK; "başka yetkilendirme protokolü desteklenmez", yalnız OAuth 2.0 [AUTH]. Servis hesabı desteği doğrulanmadı; varsayma, kullanıcı OAuth'u kullan.
- Kapsam (biri yeter) [NR]: `https://www.googleapis.com/auth/admob.readonly` (ödeme/kampanya hariç tüm veri) veya `https://www.googleapis.com/auth/admob.report` (rapor + yayıncı kimliği, saat dilimi, para birimi) [GS]. En dar uygun: `admob.report`.
- İstemci türü: Desktop app (tek makineden yerel yetkilendirme, tek yönetici hesabı için en uygunu) veya Web app (callback gerekirse) [GS]. Önerilen: Desktop app.
- İlk yetkilendirmede AdMob erişimi olan Google hesabıyla girilir [GS]. Yenileme belirteci adımları AdMob belgesinde anlatılmıyor [AUTH]; genel OAuth akışı (access_type=offline, prompt=consent) bu belgede doğrulanmadı.
- Izin ekranı: User type External; durum Published veya Testing+test kullanıcısı [GS].
- RİSK: Testing durumundaki harici uygulamada yenileme belirteci 7 günde dolar (yalnız ad/e-posta/profil kapsamları muaf) [TOK]. Çözüm: izin ekranını "In production" yap. Doğrulama (verification) gerekliliği AdMob belgesinde belirtilmiyor; admob.* kapsamlarının "hassas/kısıtlı" sayılıp sayılmadığı doğrulanmadı (yayınlanmış ama doğrulanmamış uygulamada "unverified app" uyarısı çıkabilir – doğrulanmadı).
- Diğer ölme nedenleri [TOK]: kullanıcı iptali, 6 ay kullanılmama, istemci başına 100 belirteç sınırı, yönetici politikası, GCP oturum denetimi (invalid_grant).

## 2. Yayıncı kimliği ve networkReport:generate
- Biçim: `pub-1234567890` (belgedeki örnek); kaynak ad `accounts/{publisherId}` [ACC]. Ek: hesap listesi için `accounts.list` var (kimliği API'den almak için kullanılabilir, kapsam yeterli – bu sayfada ayrıntı doğrulanmadı).
- İstek: `POST https://admob.googleapis.com/v1/accounts/{pub}/networkReport:generate`, gövde `{ "reportSpec": { dateRange{startDate,endDate}, dimensions[], metrics[], dimensionFilters[], sortConditions[], localizationSettings, maxReportRows(1..100000), timeZone } }` [NR].
- Boyutlar [NR][MD]: DATE, MONTH, WEEK, AD_UNIT (APP'i otomatik ekler), APP, AD_TYPE, COUNTRY, FORMAT, PLATFORM, MOBILE_OS_VERSION, GMA_SDK_VERSION, APP_VERSION_NAME, SERVING_RESTRICTION. En çok bir zaman boyutu. AD_TYPE; AD_REQUESTS/MATCH_RATE/IMPRESSION_RPM ile uyumsuz. MOBILE_OS_VERSION, GMA_SDK_VERSION, APP_VERSION_NAME; ESTIMATED_EARNINGS ile uyumsuz (400).
- Metrikler [NR]: AD_REQUESTS, CLICKS, ESTIMATED_EARNINGS, IMPRESSIONS, IMPRESSION_CTR, IMPRESSION_RPM, MATCHED_REQUESTS, MATCH_RATE, SHOW_RATE. Tamsayı: istek/tıklama/gösterim/eşleşen; mikro: ESTIMATED_EARNINGS, IMPRESSION_RPM; ondalık: CTR/oranlar [MD]. Alan adlarının (integerValue/microsValue/doubleValue) ve int64'ün JSON'da string gelmesi bu sayfalarda doğrulanmadı (Number() her ikisini de kabul eder).
- Yanıt: sunucu akışı; her mesajda tam olarak biri: `header` (ilk), `row`, `footer` (son; `matchingRowCount`, `warnings`) [NR][FT]. REST'te bunun JSON dizisi olarak gelmesi belgede açıkça yazılmıyor: doğrulanmadı (gerçek çağrıyla bakılmalı).
- DATE değeri `YYYY-MM-DD` [MD]. Boyutsuz rapor tüm hesap için tek satır döner [NR].
- Saat dilimi: `timeZone` yalnız `America/Los_Angeles` destekleniyor; verilmezse hesap varsayılanı [NR]. Uygulama raporları AdSense saat dilimine göre; kesinleşmiş kazanç/ödeme America/Los_Angeles [TZ]. Saat dilimi değişirse footer `DATA_BEFORE_ACCOUNT_TIMEZONE_CHANGE` uyarısı [FT].
- Para birimi: `localizationSettings.currencyCode` ile; verilmezse hesap para birimi [NR][ACC]. İstenen farklıysa `REPORT_CURRENCY_NOT_ACCOUNT_CURRENCY` uyarısı, kur dalgalanması [FT]. Ödeme para birimi değiştirilemez [TZ]. Tutar mikro birim (6,5 = 6500000) [NR].
- Gecikme/güncelleme: gösterim/tıklama ~4 saat gecikmeli; üçüncü taraf waterfall 8–24 saat [FR]. Tahminler kesin değildir; geçersiz trafik nedeniyle aşağı yönlü düzeltme olur, ay sonu kesinleşir (ayın 3'ü) [EST][FR]. Sonuç: son N günü (öneri 3–7, ay başında önceki ayın tamamı) yeniden çekip UPSERT etmek gerekir; tam N sayısı belgede yok (doğrulanmadı). `DATA_DELAYED` uyarısı gecikmeyi bildirir [FT].
- Kota: raporlama okuma 900 istek/dk/proje; ek arka uç maliyet sınırları var [Q]. Hata sayfası 100 sn/kullanıcı limiti örneği veriyor [ERR] (tutarsızlık, doğrulanmadı). Satır üst sınırı 100.000 [NR].
- Hatalar [ERR]: 400 (geçersiz hesap kimliği, maxReportRows, uyumsuz metrik/boyut), 401 (geçersiz kimlik/yanlış hesap), 403 (API kapalı veya yetki yok), 429 (kota; üstel geri çekilme+jitter önerilir). 404/500/503 AdMob sayfasında yok: doğrulanmadı.

## 3. Mediation vs ağ raporu; ödüllü filtre
- Ağ raporu: yalnız AdMob Network/bidding'in kendi verisi, arayüzdeki ağ raporuyla eşleşir. Mediation raporu: üçüncü taraf kaynakları da içerir; ek boyut AD_SOURCE, AD_SOURCE_INSTANCE, MEDIATION_GROUP, ek metrik OBSERVED_ECPM, AD_LOAD_LATENCY; AD_TYPE/IMPRESSION_RPM/SHOW_RATE ağ raporuna özgü [OV][MR][MD]. Mediation/üçüncü taraf geliri toplam gelir için gerekir; ağ raporu bunu eksik gösterebilir (çıkarım; belge bunu doğrudan söylemiyor, doğrulanmadı).
- Ödüllü reklam birimi: FORMAT boyutu "banner", "native" örnekleri veriyor; "rewarded" değeri doğrulanmadı [MD]. Güvenli yol: AD_UNIT boyutuyla çek (AD_UNIT adı döner) ve kendi ödüllü birim kimliklerinle `dimensionFilters` (matchesAny) uygula [OV][NR]. Birim kimliği/filtre değer biçimi doğrulanmadı.

## 4. admob.mjs incelemesi
**Uygulanan düzeltmeler (2026-12-09, sahte fetch testleri `tests/live-server-admob.test.mjs`; gerçek hesapla DOĞRULANMADI):**
- [x] Rapor günü America/Los_Angeles (Intl, yaz saati dahil); isteğe `timeZone:"America/Los_Angeles"` eklendi.
- [x] Her çalışmada LA "dün" dahil son 3 gün çekilir ve `admob_daily` (PK `day`) UPSERT edilir; idempotent. Günde bir kez (`lastAdmob` = LA dünü).
- [x] 429/5xx/ağ hatasında en çok 2 yeniden deneme (400 ms, 1200 ms); cron'a hiç fırlatmaz, hata `publish_runs`/`audit_log`'a `admob_error` olarak yazılır.
- [x] Boş rapor (yalnız header/footer) geçerli 0; satırı olmayan gün 0 yazılır. Dizi olmayan/başlıksız yanıt hata sayılır.
- [x] Para birimi rapor başlığındaki `localizationSettings.currencyCode`'dan okunur, `admob_daily.currency` (migrasyon 0005) kolonuna yazılır; `/api/stats` `admob.days[].currency` döner. Gelen yanıtta birim yoksa mevcut birim silinmez.
- [x] AdMob geliri oyun içi sanal ödülden (`ads.reward_virtual_kurus`) ayrı kalır; sırlar yalnız env'de, log/yanıta girmez.
- Açık: `invalid_grant` ayırt etme, footer `warnings`, hata sonrası bekleme (`admobRetryAt`), mediation raporu, ödüllü birim filtresi, gerçek yanıt biçimi doğrulaması.

Aşağıdaki maddeler düzeltme ÖNCESİ bulgulardır (satır numaraları eski koda aittir):
- :7-8 Uç nokta ve yol doğru (`v1/accounts/{pub}/networkReport:generate`). `encodeURIComponent("pub-…")` zararsız. Boş/yanlış `ADMOB_PUBLISHER_ID` (örn. `ca-app-pub-…` uygulama kimliği) 400 verir; `pub-` önekini doğrula.
- :11-21 Belirteç yenileme standart OAuth (form gövdesi, `grant_type=refresh_token`): uyumlu. Eksik: hata gövdesi okunmuyor; `invalid_grant` (7 günlük Testing süresi, iptal) ayırt edilmiyor, mesajda yalnız "AdMob OAuth 400". Öneri: `error`/`error_description` alanını kısaltıp logla (gizli değer yazma).
- :39 `isoDate(now - DAY)` UTC günü kullanıyor; AdMob raporu hesap/Los Angeles saat dilimine göre. Cron UTC'de PT gününü kapatmadan "dün" yanlış/eksik çıkabilir ve gün kayması olur. Öneri: PT'de "dün" hesapla (Intl ile America/Los_Angeles), isteğe `timeZone:"America/Los_Angeles"` ekle, günü PT'nin ~12+ saat sonrasına ertele (waterfall gecikmesi).
- :44-48 Gövde şekli doğru (`reportSpec.dateRange` Date nesneleri, tek DATE boyutu, metrikler geçerli). Eksik: `localizationSettings.currencyCode` (para birimi sabitlenmemiş; hesabın birimi gelir, tabloda birim saklanmıyor, çoklu birimde toplamlar karışır) ve `maxReportRows`. Öneri: para birimi kolonu ekle veya currencyCode'u sabitle.
- :49-50 Eksik: 429/5xx için yeniden deneme/geri çekilme yok; hata gövdesi okunmuyor (403 "API kapalı" ile 401 ayırt edilmiyor).
- :24-35 `parseReport` dizi bekliyor (header/row/footer); akışın REST'te dizi olması doğrulanmadı, dizi değilse (örn. NDJSON) sessizce 0 satır → "satır yok" hatası. `microsValue`/`integerValue` Number() ile uygun (int64 string olsa da). Footer `warnings` (DATA_DELAYED, REPORT_CURRENCY_NOT_ACCOUNT_CURRENCY) okunmuyor. Number() 2^53 üstünde kesinlik kaybı: pratikte sorun değil.
- :52 Satır yok = hata: gün gerçekten gelirsiz ise (yeni hesap) sonsuz hata döngüsü; DATE boyutlu raporda veri yoksa satır dönmeyebilir. Öneri: header/footer varsa 0 yaz.
- :37-41,53-59 Yalnız tek gün (dün) yazılıyor, yeniden çekme yok: gecikmeli/düzeltilen tahminler ve eksik günler (cron/izin kesintisi) kalıcı eksik kalır. Öneri: son 3–7 günü çek, günlük satırları UPSERT et (şema `ON CONFLICT` zaten uygun); her çalışmada 7 günlük `dateRange` + DATE boyutu, satırı gün başına ayır.
- :40-41 `lastAdmob` yalnız başarıda yazılır; hata durumunda her 15 dk'da yeniden deniyor (scheduler `*/15`), günde ~96 çağrı + 96 denetim/koşu kaydı (kota 900/dk için sorun değil ama log kirliliği). Öneri: hata sonrası bekleme (kv'de `admobRetryAt`).
- :48 Boyut yalnız DATE: app/format/ülke kırılımı yok; ihtiyaç varsa APP/FORMAT/COUNTRY ekle (satır sayısı artar, tabloda kolon yok).
- Tablo: `admob_daily` (migrations/0002_liveops.sql:47); para birimi kolonu 0005 ile eklendi (eski satırlarda NULL).

## 5. Worker gizli değerleri ve kullanıcı adımları
Gizli değerler (`wrangler secret put`; değer yazma): `ADMOB_CLIENT_ID`, `ADMOB_CLIENT_SECRET`, `ADMOB_REFRESH_TOKEN`, `ADMOB_PUBLISHER_ID` (`pub-…`). Dördü de yoksa Worker hiçbir şey yapmaz (admob.mjs:9).
Kullanıcı adımları:
1. Google Cloud'da proje aç/seç; AdMob API'yi etkinleştir.
2. OAuth izin ekranı: External; kapsam `admob.report`; durumu "In production" yap (Testing ise belirteç 7 günde ölür). Doğrulama/uyarı durumunu kontrol et.
3. OAuth istemcisi oluştur (Desktop app); client id/secret'ı al.
4. Yerelde tek seferlik yetkilendirme yap (AdMob erişimli hesapla, offline erişim); yenileme belirtecini al (adım ayrıntıları AdMob belgesinde yok: genel OAuth belgesine bak).
5. Yayıncı kimliğini AdMob > Ayarlar > Hesap bilgisinden (veya `accounts.list`) al.
6. Dört değeri `wrangler secret put` ile Worker'a ekle; dağıt; bir gün sonra `admob_daily` ve `/stats` `admob.connected` kontrol et.
7. Gerçek yanıt biçimini (dizi, microsValue) ve saat dilimini bir kez elle doğrula.
Gizlilik: yalnız hesap düzeyinde toplu gelir/gösterim/istek sayıları çekilir; kullanıcı veya cihaz verisi yok; belirteçler Worker secret'ında kalır, log/commit'e yazılmaz.

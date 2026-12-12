# FABRİKATÖR LIVE CONTROL CENTER (Cloudflare Worker + D1)

Oyunun anonim canlı analitiği, uzaktan yapılandırma (LiveOps), OTA kayıtları ve yönetim paneli tek Worker'dadır.
API sözleşmesi: `docs/liveops/API.md`. Yapılandırma şeması ve güvenli sınırlar: `src/liveops/schema.ts` (tek kaynak, Worker bunu paketler).

> **DAĞITILMADI.** Aşağıdaki Cloudflare komutlarını (D1 oluşturma, secret, deploy) siz çalıştırırsınız. Bu depodaki hiçbir betik hesabınızda kaynak oluşturmaz.

## Dizin

| Yol | Açıklama |
|---|---|
| `src/worker.mjs` | wrangler `main`: `createWorker(panel-files)`; `src/index.mjs` yönlendirme, hata eşleme, `fetch` + `scheduled` (düz Node testleri `index.mjs` varsayılanını, panelsiz, kullanır) |
| `src/http.mjs`, `src/auth.mjs` | güvenli başlıklar, sınırlı gövde, sabit süreli karşılaştırma, roller, günlük belirteç |
| `src/ingest.mjs` | `/api/register`, `/api/heartbeat` (v1+v2), `/api/forget` |
| `src/stats.mjs` | `/api/stats`, `/api/events`, `/api/health` |
| `src/liveops.mjs`, `src/sim.mjs`, `src/time.mjs` | taslak/onay/yayın/geri alma, simülasyon, Europe/Istanbul slotları |
| `src/scheduler.mjs`, `src/admob.mjs`, `src/ota.mjs` | cron akışı, AdMob özeti, OTA kayıtları |
| `src/econ-ref.json` / `.mjs` | oyun kataloğu referansı (`node ../../scripts/export-econ-ref.mjs` ile üretilir; katalog değişince yenileyin, test uyarır) |
| `migrations/` | D1 göçleri (0001 analitik v2, 0002 LiveOps, 0003 özetler, 0004 indeks düzeni, 0005 AdMob para birimi, 0006 olay bağlamı, 0007 kaynak ve kohort özetleri) |
| `src/measure.mjs`, `dev/measure.mjs` | yalnız ölçüm modu (`MEASURE=1`) ve maliyet ölçüm betiği; üretimde çalışmaz (aşağıdaki "Ölçüm" bölümü) |
| `public/`, `src/panel.mjs`, `src/panel-files.mjs` | panel: dosyalar `wrangler.toml` `[[rules]]` (Text) ile Worker paketine gömülür ve `panel.mjs` sunar (`_headers` değerleri, ETag/304); `[assets]` yüklemesi yoktur |
| `legacy-schema.sql` | eski (PR #57) tek tablo; canlı veritabanında zaten vardır, 0001 onu bozmadan genişletir |

## Yerel çalıştırma (hesap gerekmez)

```bash
cd server/live
npm install
printf 'TOKEN_KEY=yerel-uzun-rastgele\nADMIN_KEY=yerel-yonetici\nVIEWER_KEY=yerel-izleyici\n' > .dev.vars   # gitignore'lu
npx wrangler d1 migrations apply DB --local
npx wrangler dev --local --test-scheduled --port 8799
curl "http://127.0.0.1:8799/__scheduled?cron=*/15+*+*+*+*"     # cron'u elle tetikler
```

Testler (Worker + D1 shim, ağ yok): kökte `npm test`.

## Kurulum: STAGING (önce bunu)

```bash
cd server/live
npx wrangler d1 create fabrikator-live-staging                  # çıktıdaki database_id'yi wrangler.toml [[env.staging.d1_databases]] içine yazın
npx wrangler d1 migrations apply DB --env staging --remote
npx wrangler secret put TOKEN_KEY  --env staging                 # uzun rastgele (ör. openssl rand -hex 32)
npx wrangler secret put ADMIN_KEY  --env staging
npx wrangler secret put VIEWER_KEY --env staging
npx wrangler deploy --env staging
```

## Kurulum: PRODUCTION (mevcut `fabrikator-live-analytics`)

Mevcut Worker, D1 (`4d06afd1-…`) ve `TOKEN_KEY`/`ADMIN_KEY` gizlileri korunur; adresler değişmez, v1 heartbeat çalışmaya devam eder.

```bash
cd server/live
npx wrangler d1 migrations apply DB --remote                     # 0001 mevcut daily_activity'yi bozmadan ALTER eder
npx wrangler secret put VIEWER_KEY                               # yeni: salt okunur panel anahtarı
npx wrangler deploy
```

Canlı veritabanına geçmeden önce yedek alın: `npx wrangler d1 export fabrikator-live-analytics --remote --output yedek.sql`.

### İsteğe bağlı: AdMob

Dört gizli değer birden varsa cron günde bir kez son 3 günün (America/Los_Angeles günü) özetini `admob_daily`'ye yazar; yoksa hiçbir şey yapmaz ve panelde "AdMob bağlı değil" görünür.

```bash
npx wrangler secret put ADMOB_CLIENT_ID
npx wrangler secret put ADMOB_CLIENT_SECRET
npx wrangler secret put ADMOB_REFRESH_TOKEN     # scope: https://www.googleapis.com/auth/admob.report
npx wrangler secret put ADMOB_PUBLISHER_ID      # pub-… (accounts/ öneki olmadan)
```

Not: AdMob akışı yalnız sahte `fetch` ile test edildi; gerçek hesapla ilk çalıştırmada `publish_runs` (`admob` / `admob_error`) kaydını kontrol edin. Rapor günü America/Los_Angeles saat dilimine göre "dün"dür ve son 3 gün her seferinde yeniden çekilir (AdMob revize eder); para birimi `admob_daily.currency` kolonundadır (migrasyon 0005).

## Güvenlik modeli

- **Onay ve anonimlik:** istemci yalnız analitiğe onay verildikten sonra konuşur. Kimlik, günlük rastgele belirteçten (HMAC imzalı) türeyen tek günlük değerdir; günler arası eşleşmez. IP, cihaz modeli, reklam kimliği **saklanmaz** (IP yalnız kenar hız sınırlayıcıda anlık kullanılır). `/api/forget` bugünkü kimliğin bütün satırlarını siler. Analitik satırları 30 gün sonra silinir (cron).
- **Roller:** `ADMIN_KEY` yazar, `VIEWER_KEY` okur (`Authorization: Bearer …`); karşılaştırma SHA-256 üzerinden sabit sürelidir. İstemci belirteci veya yönetici anahtarı istemci uç noktalarında özel yetki vermez. Başarısız kimlik denemeleri IP başına `AUTH_RATE` (10/dk) ile sınırlanır.
- **Sıkı girdi:** heartbeat gövdesi ≤ 8 KB, bilinmeyen alan reddedilir, sayılar aralık denetimlidir, dims anahtarları kalıplıdır, olaylar ≤ 20. CORS yoktur; JSON yanıtlara `nosniff`, `no-referrer`, `frame-ancestors 'none'`, HSTS eklenir.
- **LiveOps değişmezleri:** yapılandırma sınırları `schema.ts`'te sabittir; sunucu sınır dışını reddeder, istemci aynı doğrulamayı yapar. Yayın için sırayla: şema + katalog + simülasyon (zarar eden ürün ve tedarik/arbitraj değişmezi engelleyicidir) → yönetici onayı (`confirm: "ONAY"`) → zamanı gelince cron'da yeniden doğrulama → atomik etkinleştirme → okuma yoluyla doğrulama (hata = otomatik önceki sürüme dönüş) → 2 saatlik `config_rejected` koruması (≥ max(5, %20) → otomatik geri alma). Onaysız hiçbir şey yayımlanmaz. Yönetici anahtarı ele geçirilse bile ekonomi `LIMITS` dışına çıkamaz.
- **Denetim:** her yazma işlemi `audit_log`'a (rol, eylem, hedef, ayrıntı), her cron adımı `publish_runs`'a yazılır. Gizli değer hiçbir kayda girmez.

## Ölçülen / ölçülmeyen

Panel yalnız gerçek ölçülen alanları gösterir. "Şu an aktif" = son 5 dakikada sinyal gönderen (arka plana geçiş dahil), onay vermiş kurulum. Haftalık/aylık değerler "günlük aktif kurulumların toplamı (kişi-gün) ve günlük ortalama"dır; günler arası kimlik eşleştirmesi olmadığından benzersiz haftalık/aylık oyuncu ölçülmez. D1, D3, D7 ve D30, yalnız yeni onay gruplarının anonim günlük toplamlarından hesaplanır. Reklam ödülü oyunun sanal parasıdır; gerçek gelir yalnız AdMob bağlıysa görünür.

## Ücretsiz plan maliyeti (ÖLÇÜLDÜ: yerel workerd + yerel D1, gerçek Cloudflare DEĞİL)

Sınırlar (günlük): Worker 100.000 istek, D1 5.000.000 satır okuma, 100.000 satır yazma; istek başına 10 ms CPU. Rakamlar `dev/measure.mjs` ile `wrangler dev --local` üzerinde, D1'in `meta.rows_read/rows_written` değerlerinden toplandı (`MEASURE=1` iken Worker `X-D1-Rows: read=…;written=…;stmts=…` ve ifade dökümü başlığı ekler; üretimde `env.MEASURE` yoktur, ek maliyet sıfırdır). Satır sayacı yerel D1'inkidir: `GROUP BY` sıralaması ve dizin+tablo okumalarını Cloudflare faturası ile birebir aynı saymayabilir, bu yüzden sonuçlar **göreli karşılaştırma ve büyüklük mertebesi** içindir. CPU/süre yerel makine ölçümüdür (kesin değil; workerd işleminin /proc CPU süresi ÷ istek ≈ 4,5–5,5 ms/istek, limit 10 ms). Hesaba hiçbir şey yazılmaz.

```bash
cd server/live && npm install
node dev/measure.mjs --label after --sizes 50,300,1000      # ~8 dk; dev/measure-report.json'a yazar (runs[label])
node dev/measure.mjs --label after@hb300 --hb 300 --sizes 300   # duyarlılık: heartbeat aralığı (sn), --churn 0.3: dims değişim oranı
```

Model: N sanal oyuncu, günde ~30 dk ön plan (1–2 oturum, 120 sn heartbeat v2 → 15 heartbeat), yalnız değişen dims (anahtarlar zamanla büyür, ~22 dims satırı/oyuncu), ~5 olay/oyuncu, oturum başı `/v1/config` (ETag 304), %4 forget; gün sahte saat başlığıyla (`x-measure-now`, yalnız ölçüm modunda) sıkıştırılır. 29 kapanmış gün önceden üretilmiş `rollup_*` satırlarıyla simüle edilir (oyuncu sayısından bağımsız şekil). Panel: her sekme bir kez + 30 sn otomatik yenileme × 1 saat (aralık 1/7/30); saatlik senaryo gerçek zamanda koşturulmaz, ölçülen birim maliyetlerden hesaplanır.

### İstek başına ve oyuncu/gün başına (ingest; N'den bağımsız)

| Kalem | Önce | Sonra |
|---|---|---|
| İstek / oyuncu / gün | 16,9 | 16,9 |
| Yazma / oyuncu / gün (satır) | **141,5** | **119,5** (N=300; N=50/1000: 118,1 / 118,2) |
| Okuma / oyuncu / gün | 168 (157–199) | 155 (154 / 155 / 153) |
| `/api/heartbeat` (ort.) | 10,7 okuma, 9,8 yazma | 10,7 okuma, 8,2 yazma |
| `/api/register`, `/v1/config` | 0 / ~0 okuma | 0 / 0 |
| `/api/forget` (ort., N=50 / 300 / 1000) | 103 / 489 / 1.523 okuma (tüm günün `hourly_presence`'ı taranıyordu) | 53 / 56 / 58 (24 anahtar araması, N'den bağımsız) |

Yazma kalemi `daily_dims` baskındır (değişen her anahtar değeri 1 satır): model ≈ 14 (`daily_activity`) + ~100 (dims: ~22 yeni satır + güncellemeler) + ~5 (olay; olay indeksi dahil ~2 satır/olay). `idx_daily_dims_kind` kaldırıldı (0004): her yeni dims satırında fazladan yazıyordu (−22/oyuncu/gün). Cron temizliği (30 gün öncesi) silinen satırları da yazma sayar: bugünkü tablo satırlarından türetilen tahmin **+~35 satır/oyuncu/gün** (ölçülmedi). Duyarlılık (N=300): dims değişim oranı ×0,3 → 73 yazma/oyuncu/gün; **heartbeat 300 sn → 39 yazma, 8,2 istek/oyuncu/gün** (hedef ≤ 40 yalnız bu durumda tutuyor, temizlik hariç).

### Panel (okuma; N=50 / 300 / 1000, gün sonu = en kötü durum)

| Kalem | Önce | Sonra |
|---|---|---|
| `/api/health` (her yenilemede) | 301 satır (publish_runs taraması) | 2 satır; istemci 4 yenilemede bir sorar |
| Bugünkü `range=1` soğuk yükleme | 2.414 / 14.554 / 47.934 (≈ 48 × günlük aktif) | aynı (soğuk hesap), ama nadiren yapılır |
| Bugünkü sekme yenilemesi, 30 sn aralık, ort./yenileme | 45,5 / 47,0 / 46,3 × günlük aktif | **8,9 / 8,8 / 8,6 × günlük aktif** (hedef ≤ 10) |
| 30 günlük yükleme (`range=30`) | 11.403 / 23.543 / 56.923 | aynı; **özet kısmı 8.989 satır, N=50/300/1000'de aynı** (+ bugün) |
| Her sekme bir kez (11 sekme, aralık 7), gün sonu | 35.097 / 120.582 / 355.642 | 5.137 / 17.782 / 52.562 |
| 1 saat otomatik yenileme `range=1`, N=1000 (workers.dev: Cache API yok) | 5,79 M okuma | 1,03 M |
| aynı, `range=7` / `range=30`, N=1000 | 6,03 M / 6,87 M | 0,29 M / 0,24 M |
| `/api/audit`, `/api/publish-runs` (limit 100) | 201 satır | 100 satır |

Önbellek notu: Cache API Cloudflare belgelerine göre `workers.dev` alan adında çalışmaz (işlem yapmaz; bu ortamda doğrulanmadı), bu yüzden eski "yanıt 15–120 sn önbellekte" varsayımı bu dağıtımda geçerli olmayabilir. Artık iki bellek içi (isolate) katman vardır: yanıt (15/60/120 sn) ve yavaş değişen pahalı okumalar (bugünün dims taraması ve kapanmış gün özetleri, 300 sn; `STATS_SLOW_TTL_S`). Sayaçlar (aktif/bugün/online) her hesapta canlıdır, üst/ekonomi listeleri ≤ 5 dk eski olabilir. `STATS_TTL_S=0` hepsini kapatır. Isolate yeniden başlarsa/başka isolate'a düşerse önbellek boştur (en iyi çaba). Panelde sunucu `ETag`/`If-None-Match` (304) ile değişmeyen yanıtlar yeniden indirilmez; 304 D1 okumasını azaltmaz (onu önbellek azaltır).

### Ücretsiz plan kapasitesi (ölçüme dayalı tahmin)

- **İstek:** 16,9/oyuncu/gün → 100.000 / 16,9 ≈ **5.900 günlük aktif oyuncu** (panel yüzlerce istek).
- **Yazma (sınırlayıcı):** 119,5 (ingest) + ~35 (temizlik, tahmin) ≈ 155 satır/oyuncu/gün → **≈ 650 günlük aktif oyuncu** (yalnız ingest sayılırsa ≈ 840). Hedef ≤ 40 **tutmuyor**. Kaldıraçlar: heartbeat 300 sn (ölçülen 39 + ~25–35 temizlik ≈ 1.500 DAU) veya dims'i ayrı/seyrek göndermek (istemci tarafı, bu görevin kapsamı dışı). Aşılırsa Workers Paid.
- **Okuma:** ingest ≈ 155 satır/oyuncu/gün (1.000 DAU'da ≈ 0,16 M). Panel `range=1` otomatik yenileme açıkken 1.000 DAU'da ≈ 1,0 M/saat → günde ≈ 4 saat; `range=7` ≈ 0,29 M/saat (≈ 15 saat); 300 DAU'da `range=1` ≈ 0,32 M/saat. Önceki kodda 1.000 DAU'da tek saatlik `range=1` yenileme (5,6–5,8 M) günlük 5 M sınırını aşıyordu.
- **CPU:** ortalama ≈ 4,5–5,5 ms/istek (yerel, kesin değil); stats hesabı yerelde 17–44 ms duvar saati (D1 gecikmesi dahil; CPU değil).
- Panel kapalıyken maliyet yalnız ingest + cron (cron `*/15`: günde 96 çalışma, kapanmış günün özeti ≈ 48 × aktif okuma, günde bir kez; ölçülmedi).

Ulaşılamayan / açık: oyuncu/gün yazma ≤ 40 (yukarıda); bugünkü soğuk hesap hâlâ ≈ 48 × aktif okuma (canlı kesinlik için günün dims satırları taranmalı; önbellek sıklığı düşürür, maliyeti değil).

## Bilinen sınırlar

- Saatlik varlık UTC saatidir; "gün" UTC günüdür (istemci belirteci de UTC gününe bağlıdır).
- `config_rejected` koruması günlük kümülatif sayaç ve `ctx.config` ile yaklaşıktır (yeni sürümü uygulayan istemciler sayılmaz).
- Cache API Cloudflare kenarında veri merkezi başınadır; yayın sonrası diğer bölgeler `/v1/config`'i en çok 60 sn eski görür (aynı bölge hemen yenilenir).

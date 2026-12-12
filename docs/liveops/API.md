# FABRİKATÖR LIVE CONTROL CENTER — API sözleşmesi (v2)

Bağlayıcı sözleşme: Worker (`server/live/`), panel (`server/live/public/`) ve oyun istemcisi bu belgeye uyar.
Yapılandırma şeması ve güvenli sınırlar `src/liveops/schema.ts` dosyasındadır (tek kaynak).

## Ortamlar

| Ortam | Worker | D1 | Kullanan |
|---|---|---|---|
| production | `fabrikator-live-analytics` (mevcut URL korunur) | `fabrikator-live-analytics` (EU) | App Store / TestFlight sürümleri |
| staging | `fabrikator-live-analytics-staging` | `fabrikator-live-staging` (oluşturulması kullanıcı onayıyla) | geliştirme, simülatör, `staging` OTA kanalı |

İstemci tabanı: kanal `production`/`testflight` → production; diğerleri ve `__DEV__` → staging.

## Rol ve yetki

- Oyun istemcisi: yalnız `/api/register`, `/api/heartbeat`, `/api/forget`, `/v1/config`. Yönetici anahtarı kabul edilmez.
- Panel: `Authorization: Bearer <anahtar>`. `ADMIN_KEY` = yönetici (yazma), `VIEWER_KEY` = izleyici (salt okunur).
  Karşılaştırma sabit sürelidir. Başarısız kimlik denemeleri IP başına hız sınırına tabidir (IP saklanmaz).
- Gizli değerler yalnız `wrangler secret put` ile: `TOKEN_KEY`, `ADMIN_KEY`, `VIEWER_KEY`, isteğe bağlı AdMob OAuth.

## Oyun istemcisi uç noktaları

`POST /api/register` → `{ day, token }` (günlük rastgele, imzalı; değişmedi).

`POST /api/heartbeat` — gövde ≤ 8 KB. v1 gövdesi (`{token, counts}` ve eski 15 metrik) kabul edilmeye devam eder. v2:

```json
{ "v": 2, "token": "…", "counts": { "<METRIC>": 0 },
  "ctx": { "app": "1.2.1", "build": "18", "platform": "ios", "channel": "production",
           "runtime": "…≤64", "update": "8 hex | null", "embedded": true, "config": 0,
           "level": 0, "cash": 0 },
  "dims": { "produce": {"id": n}, "sell": {"id": n}, "machine": {"id": n},
            "earn": {"source": kuruş}, "spend": {"sink": kuruş}, "err": {"code": n} },
  "insights": { "source": "production", "purchase_cancel": 0, "purchase_technical": 0,
                "cohort_age": 1, "tutorial_first_step": 2, "tutorial_step": 4, "first_sale_seconds": 120 },
  "events": [ { "seq": 1, "at": 1765300000000, "type": "purchase_complete", "detail": "≤80",
                "app": "1.2.1", "build": "18", "platform": "ios", "source": "production" } ] }
```

- `counts` (v2, hepsi zorunlu, günlük kümülatif, 0–1e6; `played_seconds` 0–86400): v1'in 15 metriği +
  `ad_load`, `ad_load_fail`, `ad_show`, `ad_reward`, `error_count`, `config_applied`, `config_rejected`,
  `ota_downloaded`, `ota_error`.
- `ctx.level`: ilerleme kademesi 0–100; `ctx.cash`: nakit kovası = ⌊log10(TL)⌋, 0–15. Kimlik/IP/cihaz modeli yok.
- `dims`: günlük kümülatif; her harita ≤ 40 anahtar, anahtar `^[a-z0-9][a-z0-9_.-]{0,39}$`; sayılar 0–1e6, para 0–1e13.
  Sunucu `MAX` ile birleştirir (tekrar gönderim güvenli). İstemci yalnız değişen anahtarları gönderir.
- `insights` isteğe bağlıdır. Varsa `source`, `purchase_cancel` ve `purchase_technical` gerekir.
  - Kaynak istemcinin bildirdiği `production`, `testflight` (iOS Sandbox, App Review dahil), `developer` veya `unknown` değeridir.
    Dağıtım kanalı kaynak kanıtı sayılmaz. Gün içinde çelişen kaynakların günlük sayaçları `mixed` kalır.
  - Günlük iptal ve teknik hata toplamı `counts.purchase_fail` değerini aşamaz. Geri kalanlar sınıflandırılmamıştır.
  - İsteğe bağlı `cohort_age` yalnız onay gününde 0 ve izleyen 1, 3, 7, 30. UTC günlerinde ilgili gün sayısıdır.
    `first_production_seconds` ve `first_sale_seconds` onaydan ilk harekete kadar geçen süreyi belirtir (0–31.536.000 sn).
    `tutorial_first_step` ve `tutorial_step` günün ilk ve en ileri adımlarıdır (1–12, tamamlandıysa 13).
    `background_level` bildirilen son arka plana geçişteki şirket seviyesidir (1–100).
    `tutorial_skip` açıkça atlanan adımı belirtir (1–12). Ölçülmeyen alanlar gönderilmez.
- `events` en çok 20 kayıt içerir. `seq` belirteç başına artar. `(day,id,seq)` tekrarı yok sayılır.
  - Türler `session_start, purchase_start, purchase_complete, purchase_fail, purchase_cancel, purchase_technical,
    production_started, sale_completed, first_production, first_sale, tutorial_complete, ad_reward, ad_fail,
    error, config_applied, config_rejected, ota_downloaded, ota_error, milestone`.
  - Olay anındaki `app`, `build`, `platform`, `source` aynı kurallarla kabul edilir. Eksik build ve kaynak NULL kalır.
    Sunucu bunları gönderim anındaki `ctx` ile doldurmaz. Eski kayıtlarda uygulama sürümü de belirsiz kabul edilir.
- İstemci ön plandayken 120 sn'de bir ve arka plana geçişte gönderir. Sunucu günlük etkinlik ve boyutları kimlik başına
  en sık 60 sn'de bir günceller. Olay tekrarlarını sıra numarasıyla, saatlik kayıtları saat ve günlük kimlikle eler.

`POST /api/forget {token}` → bugünkü kimliğe ait bütün satırları siler (onay geri çekilince).

`GET /v1/config?app=1.2.1&p=ios&ch=production` → `200 {config, etag}` (+ `ETag`, `Cache-Control: public, max-age=60`),
`304` (If-None-Match eşleşirse), `204` (etkin yapılandırma bu sürümle uyumsuz). Onay gerektirmez; kimlik içermez.

## Panel uç noktaları (izleyici okur, yönetici yazar)

- `GET /api/admin/me` → `{ role: "admin" | "viewer" }`
- `GET /api/stats?range=1|7|30&source=all` → `{ now, range, source, definitions, online, activity, recentEvents[], today, days[], hourly[{day,hour,players}],
  top:{produce[],sell[],machine[]}, econ:{earn[],spend[]}, ads:{load,load_fail,show,complete,reward,fail,offer_view,offer_start},
  purchases:{start,complete,fail,cancel,technical,unknown,store_visit}, behavior, builds[], buildEvents[], versions[{app,platform,players}], channels[], updates[{update,channel,runtime,players}],
  configs[{version,players}], progress[{level,players}], cash[{bucket,players}], errors[{code,count}],
  admob:{connected:false} | {connected:true, days[{day,earnings_micros,impressions,requests,matched,currency}]} }`
  Liste öğeleri `{key, value}`. Veri yoksa diziler boş; panel "veri yok" yazar.
- `GET /api/events?limit=50&before=<ts>&source=all` → `{ source, events: [{at,type,detail,app,platform,build?,source?}] }`. Kimlik döndürülmez. Olay anındaki sürümü bilinmeyen eski kayıtlarda `app` boş kalır. Günün son build bilgisi olaya atanmaz.
- `GET /api/admin/liveops` → `{ active:{version,config,publishedAt}|null, previous, drafts[], scheduled[], history[],
  settings:{publishTime:"04:00", tz:"Europe/Istanbul"}, limits, defaults, nextSlot }`
- `POST /api/admin/liveops/drafts {config, note}` / `PUT /api/admin/liveops/drafts/:id` →
  `{ id, status, validation:{ok,errors,warnings}, diff:[{path,from,to}], sim }`
- `POST /api/admin/liveops/drafts/:id/approve {scheduledFor: ms|null, confirm:"ONAY"}` → `scheduled` (null = sıradaki yayın saati)
- `POST /api/admin/liveops/drafts/:id/cancel`
- `POST /api/admin/liveops/rollback {confirm:"GERİ AL"}` → önceki yayımlanmış içeriği yeni sürüm numarasıyla hemen etkinleştirir.
- `PUT /api/admin/settings {publishTime:"HH:MM"}` (Europe/Istanbul)
- `GET /api/admin/audit?limit=100` → değişiklik geçmişi `{at, role, action, target, detail}`
- `GET /api/admin/publish-runs` → zamanlanmış yayın sonuçları `{at, version, result, detail}`
- `GET /api/admin/ota` / `POST /api/admin/ota {channel, group, runtime, platform, message, rollout, commit}`
- `GET /api/health` → `{ ok, schema, db, activeConfig, lastCron, lastPublishRun }` (kimlik doğrulama gerektirmez, gizli veri yok)

Durumlar: `draft` → (doğrulama+simülasyon) → `invalid` | `validated` → (yönetici onayı) `scheduled` → (cron) `published` →
`superseded` | `rolled_back`; hata: `failed`. Onaylanmamış taslak hiçbir zaman yayımlanmaz.

### Analitik alanları

- İki okuma da `source=all|production|testflight|developer|mixed|unknown` kabul eder. Varsayılan `all`. Geçersiz kaynak HTTP 400 döndürür. Kaynak istemci beyanıdır, sunucuda doğrulanmış mağaza belgesi değildir. Gün içinde kaynaklar karışırsa o kimliğin günlük sayaçları, saatleri ve boyutları `mixed` olur. Olaylar ise ayrı ayrı kendi kaynağında kalır. Eski özetler `unknown` grubundadır. AdMob hesap raporu yalnız `all` ile sunulur.
- `activity` içinde 5, 15, 30 ve 60 dakikada son sinyali görülen farklı günlük kurulum sayısı bulunur. Pencere UTC gün sınırını aşıyorsa değer `null` olur. `online` son 5 dakikanın bugünkü bölümünü, `today.installations` bugünkü tüm kurulumları sayar. Oturum sayısı bu iki hesapta kullanılmaz. `recentEvents` seçilen kaynağın son 8 olayını verir.
- `builds` son bildirilen uygulama, platform, build ve kaynak başına kişi-gün dağılımıdır. `buildEvents` yalnız sürümü kaydedilmiş olayları kendi uygulama, platform, build ve kaynaklarına göre sayar. İki liste en büyük 20 grubu gösterir. Olay akışı sınırlı olduğundan olay sayıları tüm kümülatif sayaçların yerini tutmaz.
- `purchases.fail` eski toplamı korur. İptaller `cancel`, bilinen teknik hatalar `technical`, kalanlar `unknown` alanındadır. Sınıflandırma bildiren cihaz yoksa ilk iki alan `null` olur. Tamamlanma sinyali mağaza geliri kanıtı değildir.
- `behavior.firstProductionSeconds` ve `firstSaleSeconds` onaydan ilk eyleme kadar ölçülen sürelerin ortalamasıdır. İlgili `firstProductionSamples` ve `firstSaleSamples` sıfırsa süreler `null` olur. `tutorial[{step,reached,skipped}]` gün içinde bildirilen ilk ve son adım arasındaki kişi-gün sayısını ve açık atlamaları gösterir. Otomatik geçişler dahil olabilir. Oyunu bırakma kanıtı değildir.
- `behavior.backgroundLevels[{level,players}]` son arka plana geçişteki şirket seviyesine göre kişi-gün dağılımıdır. Kesin terk ölçümü değildir.
- `behavior.retention[{day,cohort,returned,rate}]` için son `range` kapanmış UTC günü değerlendirilir. D1, D3, D7 ve D30 dönüşleri, aynı sayıda gün önce onay verenlerin toplamına bölünür. Özet veya payda eksikse ya da dönen sayısı paydayı aşıyorsa ilgili gün dışlanır. Hesaplanabilir örnek yoksa veya kaynak filtresi açıksa `rate` değeri `null` olur. Günler arası kimlik eşleştirmesi yapılmaz.

## Zamanlanmış yayın (Cron `*/15 * * * *`)

1. Zamanı gelmiş `scheduled` kayıtları sırayla: şemayla yeniden doğrula → D1 `batch` ile atomik etkinleştir.
2. Yayın sonrası doğrulama: `/v1/config` ile aynı okuma yolu, şema doğrulaması, içerik özeti eşleşmesi.
3. Hata → önceki sürüm geri yüklenir, `failed` + `publish_runs` + `audit`.
4. Koruma: yayından sonraki 2 saatte istemcilerden gelen `config_rejected` sayısı ≥ max(5, raporlayanların %20'si) ise otomatik geri alma.
5. Günlük kimliğe bağlı kayıtlar ve standart özetler 30 günlük temizlik kapsamındadır. Yalnız kimliksiz günlük onay ve dönüş sayıları (`cohort_totals`) D30 hesabı için son 60 kapanmış günle sınırlıdır.

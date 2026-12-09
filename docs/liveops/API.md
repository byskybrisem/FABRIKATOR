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
  "events": [ { "seq": 1, "at": 1765300000000, "type": "purchase_complete", "detail": "≤80" } ] }
```

- `counts` (v2, hepsi zorunlu, günlük kümülatif, 0–1e6; `played_seconds` 0–86400): v1'in 15 metriği +
  `ad_load`, `ad_load_fail`, `ad_show`, `ad_reward`, `error_count`, `config_applied`, `config_rejected`,
  `ota_downloaded`, `ota_error`.
- `ctx.level`: ilerleme kademesi 0–100; `ctx.cash`: nakit kovası = ⌊log10(TL)⌋, 0–15. Kimlik/IP/cihaz modeli yok.
- `dims`: günlük kümülatif; her harita ≤ 40 anahtar, anahtar `^[a-z0-9][a-z0-9_.-]{0,39}$`; sayılar 0–1e6, para 0–1e13.
  Sunucu `MAX` ile birleştirir (tekrar gönderim güvenli). İstemci yalnız değişen anahtarları gönderir.
- `events`: ≤ 20; `seq` belirteç başına artan; tür ∈ `session_start, purchase_complete, purchase_fail, ad_reward, ad_fail,
  error, config_applied, config_rejected, ota_downloaded, ota_error, milestone`. `(day,id,seq)` tekrarında yok sayılır.
- Sıklık: ön plandayken 120 sn'de bir ve arka plana geçişte. Sunucu aynı kimlikten 60 sn'den sık yazımı yok sayar.

`POST /api/forget {token}` → bugünkü kimliğe ait bütün satırları siler (onay geri çekilince).

`GET /v1/config?app=1.2.1&p=ios&ch=production` → `200 {config, etag}` (+ `ETag`, `Cache-Control: public, max-age=60`),
`304` (If-None-Match eşleşirse), `204` (etkin yapılandırma bu sürümle uyumsuz). Onay gerektirmez; kimlik içermez.

## Panel uç noktaları (izleyici okur, yönetici yazar)

- `GET /api/admin/me` → `{ role: "admin" | "viewer" }`
- `GET /api/stats?range=1|7|30` → `{ now, range, definitions, online, today, days[], hourly[{day,hour,players}],
  top:{produce[],sell[],machine[]}, econ:{earn[],spend[]}, ads:{load,load_fail,show,complete,reward,fail,offer_view,offer_start},
  purchases:{start,complete,fail,store_visit}, versions[{app,platform,players}], channels[], updates[{update,channel,runtime,players}],
  configs[{version,players}], progress[{level,players}], cash[{bucket,players}], errors[{code,count}],
  admob:{connected:false} | {connected:true, days[{day,earnings_micros,impressions,requests,matched}]} }`
  Liste öğeleri `{key, value}`. Veri yoksa diziler boş; panel "veri yok" yazar.
- `GET /api/events?limit=50&before=<ts>` → `{ events: [{at,type,detail,app,platform}] }` (kimlik döndürülmez)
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

## Zamanlanmış yayın (Cron `*/15 * * * *`)

1. Zamanı gelmiş `scheduled` kayıtları sırayla: şemayla yeniden doğrula → D1 `batch` ile atomik etkinleştir.
2. Yayın sonrası doğrulama: `/v1/config` ile aynı okuma yolu, şema doğrulaması, içerik özeti eşleşmesi.
3. Hata → önceki sürüm geri yüklenir, `failed` + `publish_runs` + `audit`.
4. Koruma: yayından sonraki 2 saatte istemcilerden gelen `config_rejected` sayısı ≥ max(5, raporlayanların %20'si) ise otomatik geri alma.
5. Günde bir kez 30 günden eski analitik satırları silinir.

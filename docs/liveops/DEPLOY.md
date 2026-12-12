# LIVE CONTROL CENTER — staging ve production dağıtım planı

**12 Aralık 2026 · Henüz uygulanmadı.** Yeni panel için 0006 ve 0007 eklemeli göçleri Worker değişikliğinden önce gerekir. Mobil istemci en son güncellenir. Önceki Worker yeni alanları kabul etmez. Yerel testler [doğrulama raporunda](../../qa/live-control-center.md).

Durum: **plan**. Bu dalda Cloudflare hesabında hiçbir şey değiştirilmedi. Her aşama kullanıcının açık onayıyla,
kullanıcının kendi `wrangler` oturumunda (veya onaylı bir iş akışında) çalıştırılır. Komutlar `server/live/` içindendir.

## 0. Ön koşullar (değişiklik yapmaz)

- [ ] PR #61 CI tamamen yeşil (FABRIKATOR Mobile, iOS 3D Scene/Maestro, Live Panel).
- [ ] `npx wrangler whoami` doğru hesap; `npx wrangler deployments list --name fabrikator-live-analytics` ile mevcut
      production sürümü not edilir (geri dönüş noktası).
- [ ] Dashboard → Workers → `fabrikator-live-analytics` → Settings → Bindings: mevcut `RATE` (rate limit) binding'inin
      `namespace_id`, limit/period değerleri ve secret adları (`TOKEN_KEY`, `ADMIN_KEY`) not edilir.
      `wrangler.toml` production bloğu bunlarla eşitlenir (`RATE` için mevcut `namespace_id`; yeni `AUTH_RATE` için
      hesapta kullanılmayan bir kimlik). Değer yazılmaz, yalnız ad/kimlik.
- [ ] Ücretsiz plan cron sayısı: hesapta toplam ≤ 5 (bu proje production + staging = 2). Dashboard'dan mevcut cron'lar sayılır.

## 1. Staging (yeni kaynaklar — onay 1)

| Adım | Komut | Geri alma |
|---|---|---|
| D1 oluştur (EU) | `npx wrangler d1 create fabrikator-live-staging --jurisdiction eu` → çıktıdaki `database_id` `wrangler.toml` `[env.staging]`'e | `wrangler d1 delete fabrikator-live-staging` |
| Migrations | `npx wrangler d1 migrations apply fabrikator-live-staging --env staging --remote` | veritabanı yeni; sil-yeniden oluştur |
| Secrets | `npx wrangler secret put TOKEN_KEY --env staging` (+ `ADMIN_KEY`, `VIEWER_KEY`; production'dan **farklı** rastgele değerler, ≥ 32 karakter) | `wrangler secret delete` |
| Deploy | `npx wrangler deploy --env staging` | `wrangler delete --env staging` |

Staging kabul testi (yaklaşık 30 dk):
- [ ] `GET /api/health` 200; panel girişi admin ve viewer; viewer yazamaz.
- [ ] Simülatör/geliştirme sürümü (staging kanalı) analitiğe onay verir → panelde "şu an aktif" 1, ürün/sürüm satırları.
- [ ] LiveOps: reklam ödülü 4.000 TL taslağı → doğrula → onay, `scheduledFor` = şimdi+1 dk → bir sonraki cron sonrası
      `/v1/config` yeni sürüm; uygulama yeniden açılınca reklam ödülü metni 4.000 TL.
- [ ] Geri al → önceki sürüm; uygulama varsayılana döner. Değişiklik Geçmişi ve Yayın Takvimi kayıtları görünür.
- [ ] Onay geri çekme → `/api/forget` → panelde o kurulumun bugünkü satırı kalkar.
- [ ] 24 saat: Cloudflare dashboard D1 metrics (rows read/written) `server/live/README.md` ölçümüyle karşılaştırılır.

## 2. Production (mevcut Worker'ı yerinde güncelleme — onay 2)

Risk: mevcut Worker'ın kaynağı PR #57 tek dosyasıdır; yeni sürüm aynı adla, aynı D1 ile dağıtılır. Uygulamanın mağazadaki
sürümleri henüz bu Worker'a veri göndermiyor (analitik/LiveOps istemcisi yeni build ile gelecek); bu yüzden kesinti
etkisi yalnız panele ve TestFlight denemelerine sınırlıdır.

1. [ ] D1 geri dönüş noktası: `npx wrangler d1 time-travel info fabrikator-live-analytics` (zaman damgasını not et).
2. [ ] Migrations: `npx wrangler d1 migrations apply fabrikator-live-analytics --remote`
       (0001 mevcut `daily_activity`'yi korur, yalnız `ALTER`/yeni tablo; 0002–0003 yeni tablolar, 0004 yalnız indeks değişikliği).
3. [ ] Secrets: mevcut `TOKEN_KEY` ve `ADMIN_KEY` korunur (dönmek gerekirse aynı); yeni `VIEWER_KEY` eklenir.
       Önerilen: dağıtımdan sonra `ADMIN_KEY` yenilenir (eski anahtar sohbet/not geçmişinde paylaşılmış olabilir).
4. [ ] `npx wrangler deploy` (production). Hemen: `/api/health` 200, panel girişi, `/v1/config` 204 (henüz yayın yok).
5. [ ] İlk LiveOps yayını yalnız varsayılan değerlerin aynısıyla (no-op) yapılır → zinciri canlıda doğrular.
6. [ ] İzleme 48 saat: Sistem Sağlığı (son cron ≤ 15 dk), D1 metrics, hata kodları.

Geri dönüş: `npx wrangler rollback <önceki-sürüm-id>` (kod), D1 için `wrangler d1 time-travel restore
fabrikator-live-analytics --timestamp <1. adımdaki zaman>` (yalnız gerekirse; analitik verisi o noktaya döner).
Yeni tablolar eski Worker'ı bozmaz (eski kod onları kullanmaz).

## 3. Uygulama tarafı (onay 3 — build/App Store)

1. [ ] PR #61 main'e birleştirme (kullanıcı onayı). `web/gizlilik.html` Pages'e çıkar: production Worker dağıtımıyla
       aynı gün yapılır.
2. [ ] App Store Connect App Privacy: Usage Data → Product Interaction; Diagnostics → Other Diagnostic Data;
       kimliğe bağlı değil; izleme yok (`docs/monetization/PRIVACY_AND_APP_PRIVACY.md`).
3. [ ] Expo: `staging`, `testflight`, `production` kanallarını oluştur ve branch'lere bağla (EAS hesabı).
4. [ ] Yeni build (expo-updates native modül içerir): önce `testflight` profili → TestFlight → cihazda: açılış süresi,
       analitik onayı, LiveOps 30 dk eşitleme, çevrimdışı oyun, OTA staging denemesi.
5. [ ] Native değişiklik varsa build öncesi `version` artırıldı (runtime = app version).
6. [ ] Build commit'inde `npm run ota:fingerprint` → `ota/store-builds.json`'a kayıt (OTA ön kontrolü için).
7. [ ] App Store sürümü kullanıcı onayıyla gönderilir. OTA yalnız uyumlu düzeltmeler için (`docs/liveops/OTA.md`).

## Panel (statik) sunumu

Panel `[assets]` ile yüklenmez: `public/*.html|css|js` dosyaları `wrangler.toml` `[[rules]]` (type Text) ile Worker paketine gömülür
(`src/panel-files.mjs`) ve `src/panel.mjs` sunar (`public/_headers` değerleriyle, ETag/304). Paket ~246 KiB (gzip ~63 KiB; ücretsiz plan sınırı 3 MB sıkıştırılmış).
`public/` altına yeni dosya eklenirse `src/panel-files.mjs`'e de ekleyin (test dosya kümesini denetler).

## Smoke test (uçtan uca)

> `wrangler secret put` sonrası en az 60 sn bekleyin: yeni gizli değer tüm uç noktalara birkaç saniyede yayılır; erken istekler eski değerle 401 alabilir (staging'de 2026-12-10'da yeniden üretildi; kod hatası değil).

`server/live/dev/smoke.mjs` dağıtılmış Worker'a (staging) ya da yerel `wrangler dev --local --test-scheduled`'e karşı koşar. Anahtarlar yalnız
ortam değişkeninden okunur ve yazdırılmaz. Depo kökünden:

```
SMOKE_ADMIN_KEY=… SMOKE_VIEWER_KEY=… node server/live/dev/smoke.mjs --base https://fabrikator-live-analytics-staging.<hesap>.workers.dev \
  --admin-key-env SMOKE_ADMIN_KEY --viewer-key-env SMOKE_VIEWER_KEY --mode empty --shots ./smoke-shots
```

- `--mode empty` (varsayılan, salt okunur, her yerde güvenli): sağlık, roller (401/403), tüm panel uç noktaları, `/v1/config` 204, ayrıca
  Playwright ile panel (430x932, viewer anahtarı, 11 sekme: konsol hatası/yatay taşma yok, "Henüz veri yok"). Boş D1 bekler;
  önceki bir `full` koşusundan sonra etkin (varsayılan) yapılandırma kalır, o zaman `/v1/config` 200 beklenir.
- `--mode full` (oyuncu verisi YAZAR): yalnız ana makine adında `staging`, `localhost` veya `127.0.0.1` geçiyorsa çalışır; production
  (`fabrikator-live-analytics.deneme5dy.workers.dev`) ve diğer ana makineler exit 2 ile reddedilir. Gerçek `LiveAnalytics`/`createLiveOps`
  sınıflarıyla: onay → kayıt → heartbeat v2 → stats → onay geri çekme + `/api/forget`; reddedilen onay; LiveOps taslak (adCoin 5000 TL) →
  doğrula/önizle → ONAY → yayın → istemci sync 200/304 → uyumsuz sürüm 204 → GERİ AL → denetim kaydı; sonda test kimlikleri unutulur ve
  LiveOps önceki içeriğe geri alınır.
- Yayın yolu: API'de anında yayın yoktur; onay `scheduledFor = şimdi` ile verilir ve bir sonraki cron (`*/15`) yayımlar. Staging'de test
  en çok 17 dk yoklar (toplam süre ~1–17 dk). Yerelde `/cdn-cgi/handler/scheduled` otomatik çağrılır (`--cron-url none` ile kapatılır).
- Stats önbellekleri: sayaçlar canlı, üst/ekonomi listeleri ~5 dk eski olabilir; test bu yüzden 5 dk'ya kadar yoklar. Yerelde `--var STATS_TTL_S:0` ile hızlanır.
- Çıkış kodu: 0 hepsi geçti, 1 kontrol kaldı, 2 kullanım/güvenlik reddi. Her kontrol `PASS`/`FAIL` satırı basar.
- Not: sunucu `ch` (kanal) parametresiyle yapılandırmayı ayırmaz, yalnız uygulama sürümü (`minApp`/`maxApp`) uyumu denetlenir.

## Sorumluluk ve onay noktaları

| Onay | Kapsam | Kim çalıştırır |
|---|---|---|
| 1 | Staging D1 + Worker + secrets | Kullanıcı (veya kullanıcının açıkça yetkilendirdiği oturum) |
| 2 | Production migrations + deploy + VIEWER_KEY | Kullanıcı |
| 3 | main merge, EAS kanalları, build, TestFlight/App Store, App Privacy | Kullanıcı |

## Dağıtım kaydı
- 2026-12-10 staging: `fabrikator-live-analytics-staging` (D1 `fabrikator-live-staging`, EU, 0001–0005), sürüm `aaac1573`; smoke empty 37/37, full 19/19 (gerçek istemci sınıfları, cron yayını, 304, geri alma, denetim, temizlik).
- 2026-12-10 production: migrations 0001–0005 uygulandı, `VIEWER_KEY` eklendi (ADMIN_KEY/TOKEN_KEY korunmuş), sürüm `066b52a0`, cron `*/15`. Geri dönüş: `wrangler rollback 94f44ffd-0523-454a-b691-6090bda97cac`; D1 yer imi dağıtım öncesi alındı (`wrangler d1 time-travel info`). Salt okunur kontroller: health 200, `/v1/config` 204, panel 200, `/me` anahtarsız 401 / izleyici `viewer`, stats boş (sahte veri yazılmadı).

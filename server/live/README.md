# FABRİKATÖR LIVE CONTROL CENTER (Cloudflare Worker + D1)

Oyunun anonim canlı analitiği, uzaktan yapılandırma (LiveOps), OTA kayıtları ve yönetim paneli tek Worker'dadır.
API sözleşmesi: `docs/liveops/API.md`. Yapılandırma şeması ve güvenli sınırlar: `src/liveops/schema.ts` (tek kaynak, Worker bunu paketler).

> **DAĞITILMADI.** Aşağıdaki Cloudflare komutlarını (D1 oluşturma, secret, deploy) siz çalıştırırsınız. Bu depodaki hiçbir betik hesabınızda kaynak oluşturmaz.

## Dizin

| Yol | Açıklama |
|---|---|
| `src/index.mjs` | giriş: yönlendirme, hata eşleme, `fetch` + `scheduled` |
| `src/http.mjs`, `src/auth.mjs` | güvenli başlıklar, sınırlı gövde, sabit süreli karşılaştırma, roller, günlük belirteç |
| `src/ingest.mjs` | `/api/register`, `/api/heartbeat` (v1+v2), `/api/forget` |
| `src/stats.mjs` | `/api/stats`, `/api/events`, `/api/health` |
| `src/liveops.mjs`, `src/sim.mjs`, `src/time.mjs` | taslak/onay/yayın/geri alma, simülasyon, Europe/Istanbul slotları |
| `src/scheduler.mjs`, `src/admob.mjs`, `src/ota.mjs` | cron akışı, AdMob özeti, OTA kayıtları |
| `src/econ-ref.json` / `.mjs` | oyun kataloğu referansı (`node ../../scripts/export-econ-ref.mjs` ile üretilir; katalog değişince yenileyin, test uyarır) |
| `migrations/` | D1 göçleri (0001 analitik v2, 0002 LiveOps) |
| `public/` | panel (statik varlıklar, ayrı sahip) |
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

Dört gizli değer birden varsa cron günde bir kez dünün özetini `admob_daily`'ye yazar; yoksa hiçbir şey yapmaz ve panelde "AdMob bağlı değil" görünür.

```bash
npx wrangler secret put ADMOB_CLIENT_ID
npx wrangler secret put ADMOB_CLIENT_SECRET
npx wrangler secret put ADMOB_REFRESH_TOKEN     # scope: https://www.googleapis.com/auth/admob.report
npx wrangler secret put ADMOB_PUBLISHER_ID      # pub-… (accounts/ öneki olmadan)
```

Not: AdMob akışı yalnız sahte `fetch` ile test edildi; gerçek hesapla ilk çalıştırmada `publish_runs` (`admob` / `admob_error`) kaydını kontrol edin. Rapor günü UTC'ye göre "dün"dür; AdMob hesabınızın saat dilimine göre ±1 gün kayabilir.

## Güvenlik modeli

- **Onay ve anonimlik:** istemci yalnız analitiğe onay verildikten sonra konuşur. Kimlik, günlük rastgele belirteçten (HMAC imzalı) türeyen tek günlük değerdir; günler arası eşleşmez. IP, cihaz modeli, reklam kimliği **saklanmaz** (IP yalnız kenar hız sınırlayıcıda anlık kullanılır). `/api/forget` bugünkü kimliğin bütün satırlarını siler. Analitik satırları 30 gün sonra silinir (cron).
- **Roller:** `ADMIN_KEY` yazar, `VIEWER_KEY` okur (`Authorization: Bearer …`); karşılaştırma SHA-256 üzerinden sabit sürelidir. İstemci belirteci veya yönetici anahtarı istemci uç noktalarında özel yetki vermez. Başarısız kimlik denemeleri IP başına `AUTH_RATE` (10/dk) ile sınırlanır.
- **Sıkı girdi:** heartbeat gövdesi ≤ 8 KB, bilinmeyen alan reddedilir, sayılar aralık denetimlidir, dims anahtarları kalıplıdır, olaylar ≤ 20. CORS yoktur; JSON yanıtlara `nosniff`, `no-referrer`, `frame-ancestors 'none'`, HSTS eklenir.
- **LiveOps değişmezleri:** yapılandırma sınırları `schema.ts`'te sabittir; sunucu sınır dışını reddeder, istemci aynı doğrulamayı yapar. Yayın için sırayla: şema + katalog + simülasyon (zarar eden ürün ve tedarik/arbitraj değişmezi engelleyicidir) → yönetici onayı (`confirm: "ONAY"`) → zamanı gelince cron'da yeniden doğrulama → atomik etkinleştirme → okuma yoluyla doğrulama (hata = otomatik önceki sürüme dönüş) → 2 saatlik `config_rejected` koruması (≥ max(5, %20) → otomatik geri alma). Onaysız hiçbir şey yayımlanmaz. Yönetici anahtarı ele geçirilse bile ekonomi `LIMITS` dışına çıkamaz.
- **Denetim:** her yazma işlemi `audit_log`'a (rol, eylem, hedef, ayrıntı), her cron adımı `publish_runs`'a yazılır. Gizli değer hiçbir kayda girmez.

## Ölçülen / ölçülmeyen

Panel yalnız gerçek ölçülen alanları gösterir. "Şu an aktif" = son 5 dakikada ön planda sinyal gönderen, onay vermiş kurulum. Haftalık/aylık değerler "günlük aktif kurulumların toplamı (kişi-gün) ve günlük ortalama"dır; günler arası kimlik eşleştirmesi olmadığından benzersiz haftalık/aylık oyuncu ve **retention ölçülmez**. Reklam ödülü oyunun sanal parasıdır; gerçek gelir yalnız AdMob bağlıysa görünür.

## Ücretsiz plan maliyet tahmini

Cloudflare ücretsiz plan sınırları (günlük): Worker 100.000 istek, D1 100.000 satır yazma, 5.000.000 satır okuma; istek başına ≤ 10 ms CPU. Varsayım: oyuncu günde ~30 dk ön planda, 120 sn'de bir heartbeat → ~15 heartbeat + 1 register + 1 config = **~17 istek/oyuncu/gün**.

| Kalem | Oyuncu başına/gün | Not |
|---|---|---|
| İstek | ~17 | 100.000 / 17 ≈ **5.800 günlük aktif oyuncu** |
| D1 yazma | ~30–45 satır | 1 etkinlik satırı (+1 saatlik) × 15, dims yalnız değişince (`MAX`, değişmezse yazılmaz), olaylar tekrar yok sayılır; **sınırlayıcı kalem** |
| D1 okuma | ~0 | ingest okumaz (koşullu yazım tek ifadede); `/v1/config` 60 sn Cache API; panel kapanmış günleri `rollup_*` özet tablolarından okur (oyuncu sayısından bağımsız); yalnız bugün canlı tablolardan hesaplanır; yanıt 15–120 sn önbelleğe alınır |

Sonuç: ücretsiz planda **~2.000–3.000 günlük aktif oyuncuya** kadar rahat (yazma kalemi bağlar); panel okuması artık oyuncu sayısıyla büyümez. Kapanmış günler (UTC `day < bugün`) cron'da (`*/15`, her çalışmada en fazla 3 gün, en yeni önce; gün kapandıktan 10 dk sonra, idempotent `INSERT OR REPLACE`) bir kez `rollup_day` / `rollup_dim` / `rollup_hour` tablolarına özetlenir; 30 gün temizliği özetleri de siler. `/api/stats` kapanmış günleri özetten, bugünü (ve henüz özetlenmemiş günleri) canlı tablolardan okur; yanıt iki yolda birebir aynıdır. Maliyet: 30 günlük yükleme ≈ özet satırları (≈ 1–3 bin, oyuncu sayısından bağımsız; testle doğrulanır) + **yalnız bugünün** `daily_activity`/`daily_dims`/`hourly_presence` taraması (≈ bugünkü aktif × ~10–15 satır; gün sonunda 1.000 DAU'da ≈ 10–15 bin, gün ortalaması ≈ 7 bin satır). Özet öncesi aynı yükleme 30 gün için ≈ 100–200 bin satırdı (≈ 15–30 kat fazla). Önbellekli (120 sn) 30 günlük panel gün boyu sürekli yenilense ≈ 720 yükleme × ≈ 7 bin ≈ **5 milyon** satır: 1.000 DAU'da sınıra yakın, ~500 DAU'ya kadar rahat; panel yalnız gerektiğinde açılırsa çok altındadır. Özet yazma maliyeti: gün başına 1 `rollup_day` + birkaç yüz `rollup_dim`/`rollup_hour` satırı (yazma kalemine ihmal edilebilir). Aşılırsa: istemci heartbeat aralığını 300 sn'ye çıkarın (yazma ~%60 düşer) veya Workers Paid ($5/ay) planına geçin. Depolama: ~30 gün × oyuncu başına birkaç KB; ücretsiz 5 GB'ın çok altında.

## Bilinen sınırlar

- Saatlik varlık UTC saatidir; "gün" UTC günüdür (istemci belirteci de UTC gününe bağlıdır).
- `config_rejected` koruması günlük kümülatif sayaç ve `ctx.config` ile yaklaşıktır (yeni sürümü uygulayan istemciler sayılmaz).
- Cache API Cloudflare kenarında veri merkezi başınadır; yayın sonrası diğer bölgeler `/v1/config`'i en çok 60 sn eski görür (aynı bölge hemen yenilenir).

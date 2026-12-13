# FABRİKATÖR LIVE CONTROL CENTER — kurulum ve kullanım

Tek yönetim merkezi: canlı oyuncu analitiği, build gerektirmeyen LiveOps içerik yönetimi, zamanlanmış gece yayını,
OTA (EAS Update) izleme. Ayrıntılı belgeler:

| Konu | Belge |
|---|---|
| API sözleşmesi (istemci, panel, cron) | `docs/liveops/API.md` |
| Yapılandırma şeması ve güvenli sınırlar (tek kaynak) | `src/liveops/schema.ts` |
| Worker kurulumu, gizli değerler, maliyet | `server/live/README.md` |
| OTA politikası, kanallar, geri alma | `docs/liveops/OTA.md` |
| Gizlilik ve App Privacy | `PRIVACY.md`, `docs/monetization/PRIVACY_AND_APP_PRIVACY.md` |

## Mimari

```
Oyun (iOS/Android)                         Cloudflare (ücretsiz plan)
 ├─ LiveOps: GET /v1/config ─────────────▶ Worker fabrikator-live-analytics ── D1 (EU)
 │   doğrula → SQLite önbellek → atomik uygula     ├─ /api/* (analitik alımı, panel API)
 ├─ Analitik (yalnız açık onayla) ───────▶          ├─ statik panel (server/live/public)
 │   günlük rastgele belirteç, 120 sn                └─ Cron */15: zamanlanmış yayın, doğrulama,
 └─ OTA: expo-updates ◀──── Expo EAS Update             geri alma koruması, 30 gün temizlik
```

- Production ve staging ayrı Worker + ayrı D1. İstemci kanal `production`/`testflight` → production, diğerleri ve geliştirme → staging.
- Oyun hiçbir ağ isteğini beklemez; internetsiz oyun aynen çalışır (son geçerli yapılandırma yerel önbellekte).

## Panel

Adres: `https://fabrikator-live-analytics.deneme5dy.workers.dev` (yeni sürüm dağıtıldıktan sonra).
Giriş: yönetici anahtarı (`ADMIN_KEY`, yazma) veya izleyici anahtarı (`VIEWER_KEY`, salt okunur). Anahtarlar yalnız
`wrangler secret put` ile verilir; depoda ve istemcide yoktur.

Sekmeler: Genel Bakış · Canlı Oyuncular · Oyun Analizleri · Ekonomi · Reklamlar · LiveOps · OTA Güncellemeleri ·
Etkinlikler · Yayın Takvimi · Sistem Sağlığı · Değişiklik Geçmişi.

### Metrik tanımları (panelde de yazar)

- **Şu an aktif:** son 5 dakikada sinyal gönderen (arka plana geçiş dahil), analitiğe onay vermiş kurulum.
- **Günlük aktif:** o UTC gününde en az bir sinyal gönderen onaylı kurulum.
- **Haftalık/aylık:** günlük aktiflerin toplamı (kişi-gün) ve günlük ortalama. Kimlik her gün yenilendiği için
  **benzersiz haftalık/aylık oyuncu ölçülmez**. Onay gününe göre anonim D1, D3, D7 ve D30 ölçümü kapanmış günlerden hesaplanır.
- Yalnız analitiğe onay veren oyuncular sayılır; gerçek oyuncu sayısı bundan fazladır.
- **Reklam geliri:** yalnız AdMob Reporting API bağlanırsa (gizli değerler) gösterilir; aksi halde "AdMob bağlı değil".
  Oyun içi reklam ödülü (sanal TL) ayrı karttadır ve gelir değildir.

## LiveOps — değişiklik akışı

1. Panel → LiveOps: alanı değiştir (mevcut → yeni değer görünür; sınır dışı giriş anında işaretlenir).
2. **Taslak kaydet / Doğrula:** sunucu şemayı ve katalog kimliklerini doğrular, farkı ve ekonomi simülasyonunu
   (kol bazında marj, zarar eden ürün, al-sat değişmezi, reklam ödülünün erken oyun saatlik kâra oranı) gösterir.
   Engelleyici bulgu varsa onay verilemez.
3. **Onayla ve zamanla:** `ONAY` yazılır; yüksek risk uyarısı (ör. reklam ödülü ≥ 5×) ayrıca işaretlenir.
   Varsayılan yayın zamanı Türkiye saatiyle **04:00** (Yayın Takvimi'nden değiştirilebilir) ya da seçilen tarih-saat.
4. Cron (15 dk'da bir) zamanı gelen onaylı kaydı atomik yayımlar, yayın sonrası doğrular; hata → önceki sürüm.
5. Yayından sonraki 2 saatte istemcilerin reddettiği sürüm eşiği aşarsa otomatik geri alma.
6. **Önceki sürüme geri al:** `GERİ AL` yazılır, hemen etkin olur. Her adım Değişiklik Geçmişi'ne yazılır.

Onaylanmamış hiçbir değişiklik yayımlanmaz; yapay zekâ veya otomasyon kod/yapılandırma üretip canlıya göndermez.

Örnek: reklam ödülü 3.000 → 30.000 TL. Şema bunu kabul eder (sınır 500–35.000 TL) ama "5 kat" uyarısı verir;
yayın yalnız yönetici onayıyla ve zamanlanan saatte olur. Bu değer otomatik uygulanmadı.

### Yönetilebilen alanlar

Reklam ödülü, 7 günlük giriş serisi, günlük paket, günlük görevler (hedef/ödül/aktiflik), ürün satış fiyatı
(tümü/kol/ürün), hammadde maliyeti (tümü/hammadde), üretim süresi (tümü/kol, yalnız yeni işler), yeni makine/hat/tesis
fiyatı (tümü/makine), bakım maliyeti, özel siparişler (mevcut ürünler, en fazla 2 sipariş, ≤ 50 adet, ≤ 1,3× prim, her biri bir kez), haftalık
etkinlik ve sınırlı süreli kampanyalar (fiyat/maliyet/süre/reklam ödülü/giriş ödülü etkileri, ≤ 14 gün), duyurular,
uygulama sürüm aralığı.

Kapsam dışı (normal App Store build gerekir): yeni ürün/3B model/görsel, yeni görev türü, yeni mekanik, App Store
fiyatları ve satın alma hakları, imparatorluk tesis/arazi ve geliştirme bedelleri.

### Güvenlik sınırları

Çarpanlar 0,5×–2×; ödüller 0–50.000 TL; reklam ödülü 500–35.000 TL; özel sipariş en fazla 2 adet, ≤ 50 adet/sipariş, prim ≤ 1,3× (simülasyon: `npm run sim:limits`). Sınırlar istemcide de aynı koddan uygulanır:
geçersiz belge bütünüyle reddedilir ve son geçerli yapılandırma kalır. Oyuncunun kaydı, parası, satın alınmış
varlıkları ve satın alma hakları değişmez; yapılandırma kayda yazılmaz.

## OTA

`docs/liveops/OTA.md`. Özet: runtime = app `version` (native değişiklikte `version` artır; preflight fingerprint koruması); kanallar staging → testflight → production (%10 → %100);
yalnız elle tetiklenen `EAS Update` iş akışı; indirilen güncelleme bir sonraki soğuk açılışta uygulanır.
**İlk OTA için expo-updates içeren yeni bir App Store build'i gerekir.**

## Kurulum sırası (kullanıcı onayıyla, bu dalda yapılmadı)

1. Staging D1 oluştur, `wrangler.toml` staging `database_id`'yi doldur, migrations + secrets + staging deploy.
2. Staging'de panel ve TestFlight/simülatörle uçtan uca dene.
3. Production: mevcut Worker'ın dashboard binding'lerini (RATE) `wrangler.toml` ile karşılaştır, `VIEWER_KEY` ekle,
   migrations (D1 yedeği/Time Travel noktası alarak), deploy.
4. Expo: kanalları oluştur; yeni App Store build'inden sonra `npm run ota:fingerprint` ile `ota/store-builds.json`.
5. App Store Connect App Privacy beyanını `docs/monetization/PRIVACY_AND_APP_PRIVACY.md`'ye göre güncelle.

## Tahmini altyapı maliyeti

Cloudflare Workers Free + D1 Free + Workers Static Assets: **0 TL/ay**. Sınırlayıcı kalem D1 satır yazma
(100.000/gün) → yaklaşık **2.000–3.000 günlük aktif onaylı oyuncu**ya kadar ücretsiz (varsayıma dayalı tahmin,
ölçülmedi; ayrıntı `server/live/README.md`). Aşılırsa heartbeat aralığı 300 sn'ye çıkarılır veya Workers Paid
(5 USD/ay) planına geçilir. Panel okuması: kapanmış günler özet tablolarından gelir; panel gün boyu açık kalırsa ~500 günlük aktif oyuncuya kadar okuma sınırının rahat altında, ~1.000'de sınıra yaklaşır (o ölçekte yenileme aralığını uzatın). Cron: hesap başına 5 sınırından production + staging için 2 kullanılır.
Expo EAS Update: ücretsiz katman aylık güncelleme kullanıcı kotasıyla sınırlıdır (Expo planına bağlı; doğrulanmadı).

# Gelir güncellemesi: dizin ve durum

| Konu | Kod | Belge |
|---|---|---|
| Gerçek uygulama içi satın alma (StoreKit 2 / Play Billing) | `src/monetization/iap/*`, `IapProvider.tsx`, `app/magaza.tsx` | `IAP_PRODUCTS.md`, `SANDBOX_TEST_PLAN.md`, `ECONOMY_BALANCE.md`, `server/purchase-verify/README.md` |
| Satın alma/ödül defteri (idempotency) | `src/store.ts` (`grantReward`, `reward_ledger`), `src/monetization/grant.ts` | `tests/monetization.test.mjs` |
| Ödüllü reklam (AdMob, UMP, ATT) | `src/monetization/ads/*`, `AdsProvider.tsx`, `app.config.js` | `ADMOB_SETUP.md`, `ADMOB_ASC_CHECKLIST.md` |
| Elde tutma (günlük ödül, görevler, bildirim, teklif) | `src/monetization/DailyPanel.tsx`, `retention/*`, `notify*.ts` | — |
| Cihaz içi analitik | `src/monetization/analytics*`, `app/gelir.tsx` | `ANALYTICS.md` |
| Lüks Fabrika görünümü | `src/engine/luxury.ts`, `src/engine/world/luxury.ts` | `docs/GRAPHICS.md` |
| Yayın hazırlığı | — | `APP_REVIEW_NOTES.md`, `PRIVACY_AND_APP_PRIVACY.md`, `RELEASE_NOTES.md`, `ADMOB_ASC_CHECKLIST.md` (§E: sizden gerekenler) |

Para modeli: satın alınan ve ödül olarak verilen sanal para `Game.grants` ile ayrı muhasebelenir (kâr sayılmaz,
kredi limitini şişirmez, süresi dolmaz); kayıt doğrulaması bu sayaçla dengelenir. Kalıcı avantajlar `Game.owned`
içindedir ve "Yeni oyuna başla" ile silinmez. Fiyatlar kodda yoktur; yalnız App Store'dan gelen yerel fiyat gösterilir.
Gerçek AdMob kimlikleri repoda yoktur: EAS ortam değişkenleriyle verilir; yokluğunda üretimde reklamlar kapalıdır.

Cihaz ve hesap gerektiren, burada DOĞRULANMAMIŞ olanlar: gerçek StoreKit/Play davranışı (sandbox/TestFlight),
gerçek reklam yükleme/gösterim, UMP/ATT sırası, bildirimler, mağaza ve lüks görünümün gerçek cihaz görseli/performansı.

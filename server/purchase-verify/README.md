# FABRİKATÖR satın alma doğrulama Worker'ı

Küçük, bağımsız ve **bağımlılıksız** bir Cloudflare Worker'ıdır. **Dağıtılmamıştır**; hesap açma, dağıtım ve
gizli anahtar yükleme sizin adımınızdır.

## Neden gerekli?

| Platform | Doğrulama | Sunucu gerekir mi? |
|---|---|---|
| iOS | StoreKit 2 imzalı işlem (JWS) cihazda, Apple Root CA - G3'e sabitlenmiş zincirle doğrulanır (`src/monetization/iap/jws.ts`). | Hayır (isteğe bağlı ek güvence). |
| Android | Play satın alma jetonu cihazda **güvenle doğrulanamaz**. | **Evet.** Sunucu yoksa uygulama Android'de ödül VERMEZ ve satışı açmaz ("Android satın alma doğrulaması yapılandırılmadı"). |

Worker, jetonu Google Play Developer API `purchases.products.get` ile doğrular. İsteğe bağlı olarak iOS işlemini
App Store Server API (`GET /inApps/v1/transactions/{id}`) ile de doğrular.

## Uç nokta sözleşmesi

`POST /` — gövde:

```json
{ "v": 1, "platform": "android", "productId": "com.fabrikator.oyun.cash.250k",
  "transactionId": "GPA.1234-5678", "token": "<play purchaseToken | iOS JWS>", "appId": "com.fabrikator.oyun" }
```

Yanıt:

| Durum | Gövde | İstemci davranışı |
|---|---|---|
| 200 | `{ "valid": true, "productId", "transactionId", "orderId", "revoked": false }` | Ödül verilir, işlem bitirilir. |
| 200 | `{ "valid": true, ..., "revoked": true }` | İade yolu: kalıcı avantaj kaldırılır, tüketilebilir paket parası geri çekilmez. |
| 200 | `{ "valid": false, "reason" }` | Ödül verilmez, işlem bitirilmez (sahte/bekleyen/bulunamayan). |
| 400 | bozuk istek / bilinmeyen ürün | Ret. |
| 501 | platform yapılandırılmamış | Android'de ret; iOS'ta atlanır (yerel JWS zaten doğrulandı). |
| 502/503 | Google/Apple geçici hata | İşlem bitirilmez, otomatik yeniden denenir. |

## Kurulum (sizin yapacağınız adımlar)

1. Cloudflare hesabı (ücretsiz plan yeterli) ve `npx wrangler@4 login`.
2. **Google Play erişimi**
   - Google Cloud'da bir proje ve **Google Play Android Developer API**'yi etkinleştirin.
   - Servis hesabı oluşturun, JSON anahtarı indirin.
   - Play Console → Kullanıcılar ve izinler → servis hesabını davet edin; yalnız **"Finansal verileri görüntüle"
     ve "Siparişleri ve abonelikleri yönet"** düzeyi gerekir (en az yetki).
3. Bu klasörde:
   ```sh
   cd server/purchase-verify
   npx wrangler@4 secret put GOOGLE_SERVICE_ACCOUNT_JSON   # servis hesabı JSON'unun tamamını yapıştırın
   # İsteğe bağlı iOS ek doğrulaması (App Store Connect → Kullanıcılar ve Erişim → Entegrasyonlar → Uygulama İçi Satın Alma):
   npx wrangler@4 secret put APPLE_KEY_ID
   npx wrangler@4 secret put APPLE_ISSUER_ID
   npx wrangler@4 secret put APPLE_PRIVATE_KEY             # .p8 dosyasının tamamı
   npx wrangler@4 deploy
   ```
4. Dağıtım adresini (ör. `https://fabrikator-purchase-verify.<hesap>.workers.dev/`) derleme ortamına verin:
   `EXPO_PUBLIC_PURCHASE_VERIFY_URL=https://.../` (EAS: `eas env:create` veya `eas.json` `env`). Bu adres gizli değildir
   ve gizli bir değer içermez; güvenlik, Worker'ın Google/Apple'a sorması ile sağlanır.

> Gizli anahtarlar repoya ASLA yazılmaz: `wrangler.toml` içinde yalnız herkese açık kimlikler (paket adı) bulunur.

## Maliyet ve gizlilik

- **Maliyet:** Workers ücretsiz planı günde 100.000 istek verir. Bir satın alma bir istektir; oyun için fazlasıyla
  yeterlidir. Google Play Developer API ve App Store Server API kullanımı ücretsizdir. KV/D1/Durable Object
  **kullanılmaz** (ek maliyet yok). Ücretli plana geçmek gerekmez.
- **Gizlilik:** Worker yalnız ürün kimliği, işlem kimliği ve jetonu alır; oyuncu kimliği, e-posta, cihaz bilgisi veya
  oyun kaydı almaz. Jeton günlüğe yazılmaz, hiçbir yerde saklanmaz (durumsuz). Google'a jeton ve ürün kimliği gider
  (Play Billing'in zaten bildiği bilgi). Gizlilik politikasına "satın alma doğrulaması için işlem kimliği
  güvenilir bir sunucu üzerinden mağazaya sorulur" notu eklenmelidir.
- **Kötüye kullanım:** Ürün kimliği ve paket adı beyaz listeyle sınırlıdır; geçersiz jeton Google'dan reddedilir.
  İsteğe bağlı olarak Cloudflare panelinden hız sınırı kuralı ekleyebilirsiniz (ücretsiz).

## İade ve iptal politikası

- **Kalıcı avantaj** (Premium Üretim, Lüks Fabrika, Premium İmparatorluk): iade/iptal edilirse yalnız `owned`
  avantajı kaldırılır. İmparatorluk para vermediğinden kasaya dokunulmaz.
- **Tüketilebilir sanal para:** iade edilse bile kasadan para **geri çekilmez** (oyuncunun kaydını ve bakiye
  değişmezini bozmamak için); yalnız ödül defterine not düşülür. Bu, geliştirici tercihidir ve istenirse değiştirilebilir.
- Android iadesi uygulama içinde yalnız oyuncu yeniden doğrulama tetikleyen bir işlem yaptığında görülür (ör.
  geri yükleme); mağaza iade bildirimlerini (RTDN / Server Notifications) dinleyen otomatik bir akış **kurulmamıştır**.

## Yerel test

`npm test` (kök dizin) Worker'ı sahte `fetch` ile sınar (`tests/iap.test.mjs`). Canlı Google/Apple çağrısı gerektirmez.
Dağıtmadan çalıştırmak için: `npx wrangler@4 dev`.

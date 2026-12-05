# TestFlight'a kurulum — sırayla

Bu adımlar hesap girişi gerektirir; bulut oturumunda yapılamaz. Kimlik bilgilerini GitHub'a koyma.

## Bilgisayarda (bir kez)
1. `git checkout main && git pull && npm ci`
2. `npx eas-cli login` (Expo hesabı) ve `npx eas-cli init` → `app.json`'a `extra.eas.projectId` ve `owner` yazılır; bu değişikliği commit et.
3. `npx eas-cli build --platform ios --profile testflight` (TestFlight denemeleri; **test reklamı** zorlanır). İncelemeye gidecek nihai yapı: `--profile production` (gerçek reklam kimlikleri)
   - İlk seferde Apple Developer girişi, dağıtım sertifikası ve provisioning profile'ı EAS'e oluşturtmayı kabul et.
   - Log'da Xcode sürümünün 26+ olduğunu kontrol et (STORE_CHECKLIST.md §0).
4. `npx eas-cli submit --platform ios --profile production --latest` (App Store Connect'te uygulama kaydı yoksa EAS oluşturmayı önerir).

## App Store Connect (tarayıcı veya iPhone'da App Store Connect uygulaması)
5. Apps → FABRİKATÖR → bundle ID `com.fabrikator.oyun`. İşlendikten sonra (≈10–30 dk) TestFlight → build görünür; "Export compliance" sorusunu cevapla.
6. TestFlight → Internal Testing → grup oluştur → kendi Apple ID'ni ekle → build'i ata.

## iPhone'da
7. App Store'dan **TestFlight** uygulamasını kur, davet e-postasındaki bağlantıdan veya TestFlight'tan FABRİKATÖR'ü kur.
8. Kontrol: üretim başlat → uygulamayı kapat → 1 dk sonra aç → mamul depoda; Finans altından Gizlilik ve Destek bağlantıları; uçak modunda oynanış.
9. Sorun yoksa App Store Connect'te mağaza metinleri (`STORE_LISTING.md`), ekran görüntüleri, gizlilik/destek URL'leri, yaş anketi, App Privacy → incelemeye gönder. **Herkese açık yayın yalnızca TestFlight testinden sonra.**

## GitHub Actions ile (EXPO_TOKEN secret'ı tanımlıysa)
`.github/workflows/eas-ios.yml` elle çalışır (Actions → **EAS iOS** → Run workflow; GitHub mobil uygulamasından da olur):
1. `action: init` (hesap adı girdisi: kişisel `lvstedy`) → projeyi Expo hesabına bağlar, `app.json` değişikliğini `chore/eas-project-link` dalına yollar. PR açıp main'e al.
2. **İlk imzalama bir kez bilgisayarda, etkileşimli yapılmalı:** `npx eas-cli login` sonra `npx eas-cli credentials -p ios` (veya ilk `eas build -p ios --profile production`) ile Apple girişi yapıp sertifika/provisioning profile'ı EAS'e kaydettir. `--non-interactive` Actions build'i bu kayıt yokken hata verir.
3. `action: sign-and-build` → typecheck + test, Apple API ile imzalama, sonra build (EAS'te kayıtlı sertifika gerekmez; eski `build` action'ı kaldırıldı, çünkü kayıtlı kimlik olmadan "Credentials are not set up" hatası veriyordu). `channel: testflight` (varsayılan) test reklamlı; `channel: appstore` gerçek reklam kimlikli nihai yapı (App Store incelemesi için bunu seçin).
4. `action: submit` → son build'i TestFlight'a gönderir. Otomatik gönderim için EAS'te App Store Connect API anahtarı tanımlı olmalı (EAS credentials sihirbazı sorar); yoksa adım 4'ü bilgisayarda `eas submit` ile yap.
Token hiçbir adımda yazdırılmaz.

## Bilgisayarsız imzalama (yalnızca iPhone + GitHub)
1. App Store Connect (Safari, "Masaüstü Web Sitesi İste") → Users and Access → Integrations → App Store Connect API → anahtar oluştur (rol: App Manager veya Admin). `.p8` dosyası **bir kez** indirilir; Key ID ve Issuer ID'yi not et.
2. Apple Developer → Membership details → **Team ID**; hesap türü (Individual / Company).
3. GitHub → Settings → Secrets and variables → Actions → New repository secret (Safari masaüstü modu):
   `ASC_API_KEY_P8` (.p8 dosyasının tüm metni, BEGIN/END satırlarıyla), `ASC_KEY_ID`, `ASC_ISSUER_ID`, `APPLE_TEAM_ID`, `APPLE_TEAM_TYPE` (`INDIVIDUAL` veya `COMPANY_OR_ORGANIZATION`).
4. Workflow bu secret'ları `EXPO_ASC_*` ortam değişkenlerine çevirir (değerler yazdırılmaz) ve `sign-and-build` imzalamayı etkileşimsiz yapar (profil onarımı için ASC anahtarı kullanılır).
5. `submit` için App Store Connect'te uygulama kaydı (Bundle ID `com.fabrikator.oyun`) açılmalı ve `eas.json` → `submit.production.ios.ascAppId` doldurulmalı.

## Codespaces olmadan imzalama: `sign-and-build`
Actions → **EAS iOS** → `action: sign-and-build`. İmza EAS uzak kimlik deposundan gelir; build **sertifika üretmez ve hiçbir sertifikayı iptal etmez**.
1. `scripts/ios_signing.py ensure`: FABRIKATOR'ın EAS App Store build kimliğinde Apple'da geçerli bir dağıtım sertifikası bağlıysa hiçbir şey yapmaz. Bağlı değilse, özel anahtarı EAS'te saklı ve Apple'da geçerli **mevcut** bir sertifikayı seçer (başka projeye bağlı olmayan EAS kaydı önce), yalnız `com.fabrikator.oyun` için yeni bir App Store profili açar ve ikisini FABRIKATOR'a bağlar. Başka projelerin (PAYTIME) EAS kimlikleri ve Apple profilleri değişmez.
2. `eas build --profile testflight|production --non-interactive`: EAS CLI (iş akışında 28.1.1'e sabit) non-interactive modda yalnız bağlı sertifikayı kullanır; bağlı sertifika yoksa hata verir, yenisini üretmez (`SetUpDistributionCertificate.runNonInteractiveAsync`). Profil geçersizse ASC API anahtarıyla yalnız FABRIKATOR profilini onarır.
   - p12 macOS uyumu: EAS build makinesi p12'yi macOS anahtarlığına alır; OpenSSL 3 varsayılan biçimi (PBES2/AES + SHA-256 MAC) orada "could not verify the PKCS#12 MAC" hatası verir. `ensure` bağlı kaydın biçimini bellekte denetler; uyumsuzsa aynı sertifika ve anahtarı SHA-1 MAC + 3DES biçimine çevirip yeni bir EAS kaydı açar ve yalnız FABRIKATOR'a bağlar (Apple'da yeni sertifika yok; eski kayıt ve PAYTIME değişmez). p12/parola diske veya günlüğe yazılmaz.
3. Kullanılabilir sertifika yoksa `ensure` durur ve iptal adayını (EAS'te anahtarı olmayan, başka uygulamaya bağlı olmayan en eski sertifika) raporlar. İptal yalnız hesap sahibinin onayıyla, elle yapılır.
- `action: inspect`: Apple ve EAS'teki dağıtım sertifikalarını (ID, son kullanma, seri, EAS'te anahtar, bağlı bundle'lar) ve FABRIKATOR'a bağlı p12'nin biçimini salt okunur listeler. p12, parola ve anahtar yazdırılmaz. `build_id` verilirse o build'in hata nedenini (EAS hata kodu, günlükteki hata satırları) de yazar; yeni build başlatmaz. Depo herkese açık olduğundan iş günlükleri de açıktır: kişi adı yazdırılmaz.
- EAS CLI sürümünü yükseltirken bu davranışı yeni sürümün kaynağında yeniden doğrula.
- Sonra `action: submit` ile TestFlight'a gönderilir.

### Eski yöntem (kaldırıldı)
`scripts/asc_signing.py` her build'de yeni sertifika üretip özel anahtarı atıyordu; Apple sertifika sınırı (HTTP 409) bu yüzden doldu. Kaldırıldı; `*-local-creds` profilleri yalnız elle `credentials.json` ile kullanım için duruyor.

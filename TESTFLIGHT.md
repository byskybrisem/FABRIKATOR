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
4. Workflow bu secret'ları `EXPO_ASC_*` ortam değişkenlerine çevirir (değerler yazdırılmaz) ve `sign-and-build` imzalamayı etkileşimsiz yapar. İlk sertifika oluşturmada bunun yeterli olup olmadığı **doğrulanmalı**.
5. `submit` için App Store Connect'te uygulama kaydı (Bundle ID `com.fabrikator.oyun`) açılmalı ve `eas.json` → `submit.production.ios.ascAppId` doldurulmalı.

## Codespaces olmadan imzalama: `sign-and-build`
Actions → **EAS iOS** → `action: sign-and-build`. `scripts/asc_signing.py` App Store Connect API ile Bundle ID'yi (yoksa) kaydeder, dağıtım sertifikası ve App Store provisioning profile'ı oluşturur, geçici `credentials.json` yazar ve `production-local-creds` profiliyle build alır. Dosyalar yalnızca CI çalıştırıcısında kalır, repoya girmez, parola yazdırılmaz.
- API anahtarı rolü sertifika oluşturabilmeli (Admin; **doğrulanmalı**). Yetersizse Apple API HTTP 403 döner ve log'da görünür.
- Her çalıştırma yeni bir dağıtım sertifikası üretir; Apple hesap başına sertifika sayısını sınırlar (**doğrulanmalı**). Başarılı olan ilk imzalamadan sonra gereksiz tekrar çalıştırma.
- Sonra `action: submit` ile TestFlight'a gönderilir.

### Sertifika sınırı (HTTP 409)
Apple hesap başına dağıtım sertifikası sayısını sınırlar. `sign-and-build` 409 alırsa betik önce **kendi oluşturduğu** (ad/displayName içinde "FABRIKATOR" veya "Created via API") sertifikaları iptal eder, sonra yenisini açar; başka sertifikalara dokunmaz. Apple, API ile açılan sertifikaya kendi adını verdiği için bizimkileri addan ayırt edemeyiz; bu yüzden `revoke_all` varsayılan **açık**tır: 409 gelince hesaptaki dağıtım sertifikaları iptal edilip yenisi açılır. Bu hesapta yalnızca bu boru hattı imzaladığı sürece güvenlidir. Mac'te kendi Xcode sertifikanı kullanmaya başlarsan `revoke_all`'ı kapat (kalıcı çözüm: sertifikayı bir kez `eas credentials` ile EAS'e kaydet). İptal edilen sertifika, TestFlight'a yüklenmiş build'leri etkilemez; yalnızca yeni imzalamayı etkiler.

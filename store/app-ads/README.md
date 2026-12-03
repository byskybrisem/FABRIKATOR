# app-ads.txt yayını (AdMob doğrulaması)

`app-ads.txt` kök alan adında yayımlanmalıdır: `https://byskybrisem.github.io/app-ads.txt`.
GitHub Pages bunu yalnız `byskybrisem/byskybrisem.github.io` (kullanıcı sitesi) deposundan sunar;
`byskybrisem/FABRIKATOR` proje sitesi (`/FABRIKATOR/…`) kök dizin sunamaz. Mevcut gizlilik ve destek
sayfaları FABRIKATOR deposunda kalır ve kullanıcı sitesi oluşturulunca da çalışmaya devam eder.

Genel (public) depo gerekir: ücretsiz hesapta özel depoda Pages yoktur.

```sh
gh repo create byskybrisem/byskybrisem.github.io --public --description "GitHub Pages kök sitesi: app-ads.txt"
cd "$(mktemp -d)" && git init -b main && cp <FABRIKATOR>/store/app-ads/app-ads.txt .
touch .nojekyll
git add . && git commit -m "app-ads.txt" && git remote add origin https://github.com/byskybrisem/byskybrisem.github.io.git && git push -u origin main
gh api -X POST repos/byskybrisem/byskybrisem.github.io/pages -f "source[branch]=main" -f "source[path]=/"
curl -sIL https://byskybrisem.github.io/app-ads.txt   # HTTP 200, content-type: text/plain
```
App Store Connect → Uygulama Bilgileri → **Pazarlama URL'si**: `https://byskybrisem.github.io`
(AdMob alan adının kökünü tarar; yol eklemeyin). AdMob → Uygulamalar → app-ads.txt → Doğrula,
tarayıcının işlemesi 24 saatten uzun sürebilir.

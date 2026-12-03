# Sandbox / TestFlight satın alma test planı — FABRİKATÖR

**Durum: taslak / kaynaklar kısmen doğrulanmış.** Tarih: 3 Aralık 2026. Beklenen sonuçlar `src/monetization/{grant,rewards,catalog}.ts`, `src/store.ts` (`grantReward`, `reward_ledger`) ve `tests/monetization.test.mjs` içindeki davranıştan çıkarıldı. Mağaza/reklam sağlayıcıları (`IapProvider`, `AdsProvider`) bu dalda henüz taslak olduğu için **arayüz ve StoreKit adımları imzalı build'de doğrulanmalıdır** (doğrulanmadı).

## 1. Ön koşullar

| Ön koşul | Nasıl | Kaynak |
|---|---|---|
| Paid Apps Agreement "Active" | ASC → Business/Agreements; sandbox testi için sözleşme aktif olmalı | [IAP yapılandırma](https://developer.apple.com/help/app-store-connect/configure-in-app-purchase-settings/overview-for-configuring-in-app-purchases/) |
| 8 ürün oluşturuldu, fiyatlı, metadata tam | `IAP_PRODUCTS.md` §6; değişiklik sandbox'a 1 saate kadar gecikebilir | [Apple](https://developer.apple.com/help/app-store-connect/manage-in-app-purchases/create-consumable-or-non-consumable-in-app-purchases) |
| Sandbox hesabı | ASC → Users and Access → Sandbox → + : ad, **kullanılmamış e-posta** (gerçek Apple Account olamaz), parola, mağaza bölgesi (Türkiye seçin: TRY fiyatı görmek için). Ad/e-posta/parola sonradan düzenlenemez; hesap başına bölge düzenlenebilir | [Sandbox hesabı oluştur](https://developer.apple.com/help/app-store-connect/test-in-app-purchases/create-a-sandbox-apple-account) |
| Cihaz | Gerçek iPhone; TestFlight build'i her zaman sandbox'ta çalışır, test ödemesi alınmaz. Sandbox kontrolleri için Medya ve Satın Alımlar'dan gerçek hesabı çıkıp Ayarlar'daki **Developer → Sandbox Apple Account** bölümünde sandbox hesabıyla oturum açılır (Apple sayfası; menü adı **iOS sürümüne göre doğrulanmadı**) | [Sandbox testi](https://developer.apple.com/documentation/storekit/testing-in-app-purchases-with-sandbox), [Genel bakış](https://developer.apple.com/help/app-store-connect/test-in-app-purchases/overview-of-testing-in-sandbox/) |
| Build | `eas build --profile production` + TestFlight (`TESTFLIGHT.md`). Sandbox/TestFlight denemeleri için `testflight` profili (Actions: `channel: testflight`): **test reklamı** zorlanır, canlı reklam çağrılmaz. İnceleme/yayın için ayrı `channel: appstore` yapısı (gerçek kimlikler; `ADMOB_SETUP.md` §7) | — |

Notlar:
- Forumlarda TestFlight satın alma sayfasının sandbox hesabı yerine gerçek Apple ID'yi gösterdiği bildirilmiş; çözüm olarak App Store'dan çıkış yapıp sandbox ile girmek öneriliyor. Bu **resmî değil, topluluk bilgisi** (doğrulanmadı). Satın alma sayfasında "[Environment: Sandbox]" ifadesine bakın.
- Yalnız bu geliştirici hesabında oluşturulan sandbox hesabı bu hesabın uygulamalarında çalışır.

## 2. Yerel durumu sıfırlama

| Amaç | Yol |
|---|---|
| Aynı sandbox hesabıyla ürünü tekrar "ilk kez" almak | Non-consumable bir kez alınabilir. Tekrar için yeni sandbox hesabı açın (hesap başına bir kez satın alınır). Consumable'lar tekrarlanabilir |
| Oyun kaydını sıfırlama | Ayarlar → Yeni oyuna başla (kalıcı avantajlar ve günlük ödül sayaçları **korunur**); tam temizlik için uygulamayı silip yeniden kurun (kayıt ve ödül defteri silinir) |
| Reklam/gün sayaçları | Yerel gün cihaz saat dilimiyle hesaplanır; cihaz saatini ileri almak sınır testini gösterir (test sonrası geri alın) |

## 3. Senaryolar

Her satır bir test; ürün matrisi §4'tedir. "Beklenen" = kod davranışı + Apple akışı.

| ID | Senaryo | Adımlar | Beklenen sonuç |
|---|---|---|---|
| S1 | Başarılı satın alma (consumable) | Mağaza → `cash.250k` → onay → sandbox parolası | Kasa tam `250.000 TL` artar (`grant` hareketi "Ödül / satın alma"), işlem kimliği `reward_ledger`'a yazılır, Finans'ta bir grant satırı; çift ödül yok. Tekrar satın alma ikinci kez ödül verir (farklı işlem kimliği) |
| S2 | Başarılı satın alma (non-consumable) | `premium.production` | `owned` içine `production`; üretim süresi `ceil(span×10000/12500)` yani %25 hızlı (süreler 0,8×); kasa değişmez |
| S3 | Lüks Fabrika | `luxury.factory` | `owned` içine `luxury`; yalnız görünüm; oynanış sayıları değişmez |
| S4 | Premium İmparatorluk | `premium.empire` | `owned` = production+luxury+empire; kasa DEĞİŞMEZ (para yok); hız avantajı ve lüks görünüm etkin |
| S4b | 5.000.000 sanal TL | `cash.5000k` | Kasa tam `5.000.000 TL` artar; işlem kimliği deftere yazılır; ikinci satın alma ikinci kez ödüllendirilir; aynı işlem kimliği tekrar gelirse ödül yok |
| S5 | Kullanıcı iptali | Satın alma sayfasında İptal | Kasa/`owned` değişmez, hata değil sakin iletisi, mağaza tekrar tıklanabilir (`status` `ready`'ye döner), defter satırı yok |
| S6 | Ask to Buy / bekleyen | Sandbox hesabında Ask to Buy açık (cihaz ayarı) → satın al → onay beklet | `pending` iletisi; ödül **verilmez**; onay sonrası uygulama açılır/ön plana gelirse işlem işlenir ve ödül bir kez verilir; ret edilirse hiçbir şey olmaz. Ask to Buy sandbox'ta test edilebilir (Apple sayfası); eski forumlar çelişiyor → sonuç belirsizse Xcode StoreKit testing ile tekrarlayın (**kısmen doğrulanmadı**) |
| S7 | Ağ kesintisi | Uçak modunda satın alma dene; sonra satın alma sırasında bağlantıyı kes | Mağaza ürün/fiyat yüklemezse ürün satılmaz ("kullanılamıyor"), tuş pasif; ağ gelince ürünler yüklenir. Kesinti satın alma ortasındaysa işlem tamamlanmazsa ödül **yok**; bağlantı gelince bekleyen işlem işlenir ve **bir kez** ödül verilir |
| S8 | Geri yükleme (aynı cihaz, kayıt var) | `owned` ürünler varken Geri Yükle | Hiçbir ek para yok; `owned` değişmez; "geri yüklendi" iletisi; consumable'lar geri yüklenmez |
| S9 | Aynı işlem iki kez | Satın alma sonrası uygulamayı öldür ve aynı bekleyen işlem tekrar teslim edilsin (Geri Yükle'ye veya yeniden açılışa basarak) | `rewarded(txId)` doğru → işlem yalnız bitirilir (finish), kasa artmaz. `grantReward` aynı `tx_id` için `duplicate:true` döner ve tutarı geri bildirir ama eklemez (birim testi karşılığı: `tests/monetization.test.mjs`) |
| S10 | Satın alma ortasında uygulamayı kapatma | Ödeme onaylandı, kasa güncellenmeden uygulamayı sonlandır | Yeniden açılışta bekleyen işlem alınır; ödül **bir kez** verilir; kayıt+defter tek SQL işleminde yazıldığı için "yarım yazılmış" durum yok (ya ikisi ya hiçbiri) |
| S11 | İade | Sandbox'ta iade **test edilemez/doğrulanmadı**; Xcode StoreKit testing → Transaction Manager "Refund" ile deneyin (doğrulanmadı). Üretimde iade Apple tarafında | **Karar gerekli:** uygulamada sunucu yok; iade bildirimi (iptal/`revocationDate`) uygulamaya ulaşırsa kalıcı hakkın geri alınıp alınmayacağı ve verilmiş sanal paranın geri alınıp alınmayacağı tanımlanmamış. Varsayılan (şu an kodda): hiçbir geri alma yok. Karar: **Sizden onay gerekir**; sonuç belgeye yazılsın |
| S12 | Yeni cihaz / yeniden kurulum + Geri Yükle | Uygulamayı sil → yeniden kur → Geri Yükle | `owned` Apple geçmişinden geri gelir (kalıcı ürünler). **Para ASLA verilmez** (Geri Yükle yalnız avantajları yazar); kasa değişmemeli. Consumable paketler geri gelmez (yerel kayıt zaten silinmiştir) |
| S13 | Yeni oyuna başla sonrası | Ürünler varken Yeni oyuna başla | Kalıcı avantajlar korunur (`resetWorkshop`), günlük ödül sayaçları sıfırlanıp ücretsiz yeniden alınamaz (gün/`ads` korunur) |
| S14 | Reklam limitleri | Ödüllü reklamları sırayla izle | `coin` günde en çok 2, `boost` 2, `speedup` 3, `efficiency` 2, `double` 1, `taskBonus` 1; **toplam 8**; iki ödül arası en az 20 sn ("Çok hızlı…"); sınır dolunca reklam gösterilmez/ödül yok; sonraki yerel günde sıfırlanır |
| S15 | Reklam ön koşulları | `double`: önce giriş ödülü; `taskBonus`: önce bir görev ödülü; `speedup`: ≥1 dk kalan iş; `boost`: zaten 60 dk dolu | Önkoşul sağlanmazsa reklam sonrası değil **reklam öncesi** hata; hak tüketilmez (kod: önkoşullar `adGate`'ten önce) |
| S16 | Reklam yarıda bırakma | Reklamı erken kapat | Ödül yok (yalnız tamamlanınca); sayaç artmaz |
| S17 | Günlük giriş / ücretsiz paket / görevler | Gün içinde al; tekrar dene; gün değiştir | Giriş serisi 1.000…8.000 TL (7. günden sonra başa döner), ücretsiz paket 3.000 TL günde bir; aynı gün ikinci talep reddedilir; görev tamamlanmadan ödül yok |
| S18 | Onay akışı | Yeni kurulum (AB hesabı/simüle) | UMP formu (gerekliyse) → ATT istemi; ATT reddi → oyun ve reklam teklifi çalışır; ATT'siz IDFA gönderilmez; "Gizlilik seçenekleri" gerekli bölgede görünür |
| S19 | Tam çevrimdışı oyun | Uçak modu, 5 dk oyna | Üretim, satış, kayıt çalışır; mağaza/reklam "kullanılamıyor"; çökme yok |
| S20 | Kayıt bütünlüğü | Satın alma sonrası uygulamayı yeniden aç, "kurtarma" gerekmedi | Bakiye değişmezi (kasa+varlık = sermaye+kâr+borç+`grants`) tutar; kurtarma ekranı çıkmaz |

## 4. Ürün × senaryo matrisi (sonuç tablosu — BOŞ BIRAKILDI)

Her hücre: **G** (geçti) / **K** (kaldı) / **-** (uygulanamaz); tarih ve build numarasını yazın.

| Ürün | S1/S2–S4 başarılı | S5 iptal | S6 bekleyen | S7 ağ | S8 geri yükle | S9 çift işlem | S10 yarıda kapat | S11 iade | S12 yeni cihaz | S13 sıfırla | Not / build |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `cash.250k` | | | | | - | | | | - | | |
| `cash.750k` | | | | | - | | | | - | | |
| `cash.2500k` | | | | | - | | | | - | | |
| `cash.5000k` | | | | | - | | | | - | | |
| `cash.10000k` | | | | | - | | | | - | | |
| `premium.production` | | | | | | | | | | | |
| `luxury.factory` | | | | | | | | | | | |
| `premium.empire` | | | | | | | | | | | |

Genel senaryolar (ürüne bağlı olmayan):

| ID | Senaryo | Geçti | Kaldı | Tarih | Build | Not |
|---|---|---|---|---|---|---|
| S14 | Reklam limitleri | | | | | |
| S15 | Reklam ön koşulları | | | | | |
| S16 | Reklam yarıda bırakma | | | | | |
| S17 | Giriş / ücretsiz paket / görev | | | | | |
| S18 | UMP + ATT akışı | | | | | |
| S19 | Çevrimdışı oyun | | | | | |
| S20 | Kayıt bütünlüğü | | | | | |

## 5. Çıkış ölçütü

- Tüm satırlar G; S11 (iade) ve S12 (yeni cihazda parasız geri yükleme) için **sonuç yazılı** ve gerekiyorsa kod değişikliği ayrı iş olarak açılmış olmalı.
- Doğrulanmayan her sonuç (özellikle S6, S11) ASC incelemesi öncesi bir kez daha denenmelidir.
- Test sırasında gerçek kimlik, parola veya sandbox hesabı bilgisi repoya/PR'a yazılmaz.

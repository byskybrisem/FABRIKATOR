# Sürüm kontrolü

- [x] iOS uygulama kimliği ve Android paketi com.fabrikator.oyun olarak korunuyor.
- [x] EAS development, simulator, preview ve production profilleri eklendi. Production mağaza dağıtımı ve uzaktan otomatik build numarası kullanıyor.
- [x] Opak 1024 × 1024 RGB ikon ve yerel açılış görseli tanımlandı.
- [x] Expo projesi ve App Store Connect uygulama kimliği main üzerinden bağlandı.
- [ ] PR adayının imzası ve provisioning profilini imzalı arşivde doğrula.
- [ ] Arşivde SDK manifestleri, Required Reason API kullanımı, şifreleme, izinler ve gerçek veri toplama davranışını denetle. App Privacy ve yaş derecelendirmesi yanıtlarını bu arşive göre imzala.
- [ ] Xcode ve SDK sürümlerini yükleme gününde yeniden kontrol et. Apple’ın erişilen şartı 28 Nisan 2026 itibarıyla Xcode 26+ ve iOS 26+ SDK. Xcode/iOS 27 uyumluluğu denenmedi.
- [ ] TestFlight üzerinde çevrimdışı açılış, küçük/büyük iPhone, VoiceOver, iş kesintisi, ses, bellek ve FPS ölçümü yap.
- [ ] Gerçek iOS oyun ekranlarını çek. Apple 6,9 inç portre için 1320 × 2868 ve 1290 × 2796 dahil boyutlar listeliyor. Web görüntülerini mağaza görseli olarak kullanma.
- [ ] Yayıncı, özel destek kanalı, kamuya açık gizlilik adresi, varlık hakları ve mağaza metinlerini onaylasın. Ücretsiz temel oyunu, 7 StoreKit ürününü (`docs/monetization/IAP_PRODUCTS.md`), geri yüklemeyi ve ödüllü reklamı son adayda dene (`SANDBOX_TEST_PLAN.md`).
- [ ] Kullanıcı izniyle imzalı build ve TestFlight yüklemesi. Nihai inceleme gönderimi ayrıca onay gerektirir.
- [ ] Gizlilik: App Privacy cevapları (reklam/izleme dahil), ATT metni, UMP mesajları ve yaş anketi `docs/monetization/PRIVACY_AND_APP_PRIVACY.md` ile uyumlu mu; arşivdeki Google SDK `PrivacyInfo.xcprivacy` okundu mu.
- [ ] AdMob: gerçek uygulama/birim kimlikleri, `app-ads.txt` yayını, ASC Marketing URL (`docs/monetization/ADMOB_ASC_CHECKLIST.md`). `app.json` test kimlikleri release'te kalmamalı.
- [ ] İnceleme: IAP ekran görüntüleri ve notları (`APP_REVIEW_NOTES.md`); ilk IAP yeni sürümle gönderilecek.

[Apple gereksinimleri](https://developer.apple.com/news/upcoming-requirements/) · [İnceleme kuralları](https://developer.apple.com/app-store/review/guidelines/) · [App Privacy](https://developer.apple.com/app-store/app-privacy-details/) · [SDK listesi](https://developer.apple.com/support/third-party-SDK-requirements/) · [Ekran görüntüleri](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/) · [Expo iOS gönderimi](https://docs.expo.dev/submit/ios/)

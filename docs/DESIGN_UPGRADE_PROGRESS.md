# Görsel yükseltme ilerleme notu (otonom oturum)

Durum (güncel):
- [x] Higgsfield: 6 sayfa üretildi (12 kredi) + 1 arka plan temizleme (1 kredi) = 13 kredi; kalan 4,01. Daha fazla harcama yok.
- [x] `scripts/assets/process_art.py` ile sayfalar bölündü → `assets/art/*`, `assets/products/*.webp`, `assets/brand/hero-factory.jpg`.
- [ ] Kod entegrasyonu: `src/design/art.tsx` (ScreenBanner, ArtIcon), menü, HUD (kasa ikonu + kazanç uçuşu), panel, mağaza, şirket, sanayi, banka/borsa/finans/depo.
- [ ] typecheck + npm test + lint; sürüm/build; commit; PR/birleştirme; EAS testflight; IPA doğrulama; submit.
- Önce ekran görüntüleri: iOS 3D Scene run 47171182310 (artifact fabrikator-ios-scene).

## Güncelleme
- [x] Kod entegrasyonu tamam; typecheck/test/lint/expo export temiz; PR #33 açıldı (dal claude/fabrikator-design-testflight-dp4vpn), PR olayları bekleniyor.
- Sıradaki: CI yeşil → PR'ı birleştir (merge commit) → EAS iOS `sign-and-build` (channel=testflight) dispatch → IPA doğrulama → `submit` (build_id) → sonucu doğrula.
- Higgsfield: 13 kredi harcandı, 4,01 kaldı.

## Güncelleme 2
- [x] PR #33 birleşti (3ca31d6). iOS 3D Scene "sonrası" ekran görüntülerinde menü hero üst kenarı sert çizgi ve borsa banner'ında bina kırpması görüldü → düzeltme PR'ı (hero üst solma, banner görsel geometrisi).
- Sıradaki: düzeltme PR'ı CI → birleştir → EAS iOS `sign-and-build` (testflight) → IPA doğrulama → `submit`.

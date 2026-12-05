# FABRİKATÖR tasarım sistemi

Bütün oyuncu ekranları `src/design/*` bileşenleriyle kurulur. Ekranlarda sabit renk kodu, yazı tipi adı veya sistem emojisi yazılmaz.

## Katmanlar

| Dosya | İçerik |
| --- | --- |
| `src/design/tokens.ts` | Palet (`palette`), anlam renkleri (`color`), tonlar (`tone`: neutral/accent/good/bad/tech/gold), yazı ölçeği (`type`), boşluk (`space`), köşe (`radius`), dokunma alanı (`touch`), hareket süreleri (`motion`), WCAG `contrast()` |
| `src/design/format.ts` | `money` (₺150.000), `moneyShort` (₺1,25 Mn / ₺2,5 Mr), `moneyDelta` (+₺500 / −₺1.200), `count`, `duration` (2 dk 05 sn), `clock` (02:05). Tutarlar kuruş |
| `src/design/icons.tsx` | 60 özgün SVG ikon, tek çizgi dili (24 px ızgara, 1,9 çizgi, pahlı köşe, isteğe bağlı `accent` dolgu). `Icon({ name, color, accent, size })` |
| `src/design/components.tsx` | `Txt`, `AnimatedNumber`, `Panel`, `Section`, `Pill`, `Resource`, `Stat`/`StatGrid`, `Row`, `Meter`, `GameButton`, `IconButton`, `Chip`, `Stepper`, `ToggleRow`, `ProductArt`, `Emblem`, `GuideCard`, `Empty`, `Note`, `Sheet` |
| `src/design/Screen.tsx` | `Screen` iskeleti (güvenli alan, başlık veya oyun HUD'u, hata şeridi, kaydırma), `GameHud`, `NoticeBell` (bildirim merkezi) |
| `src/design/TabBar.tsx` | Alt sekme çubuğu (5 bölüm) ve alt ekran → üst sekme eşlemesi (`PARENT`) |
| `src/design/MainMenu.tsx` | Açılış menüsü ve şirket kurma formu |
| `src/i18n/` | Metin sözlüğü (`t`). Yeni dil = aynı `Strings` biçiminde yeni dosya |
| `src/feedback/` | Ses/titreşim ipuçları (`cues.ts`), olay → bildirim/toast katmanı (`FeedbackProvider`) |
| `src/prefs.tsx`, `src/prefsModel.ts` | Ses, titreşim, animasyon, bildirim tercihleri ve şirket profili (kv-store; ekonomi kaydından ayrı) |

Uyumluluk: `src/ui.tsx` eski API'yi (`Page`, `Card`, `Action`, `Stat`, `Badge`…) yeni bileşenlere yönlendirir; yeni kod doğrudan `src/design` kullanır.

## Renk ve yazı

- Zemin koyu lacivert/grafit (`bg`, `surface`, `surfaceHi`), ana eylem amber (`accent`), premium altın (`gold`), kâr yeşil (`good`), zarar kırmızı (`bad`), teknoloji mavi (`tech`).
- Bütün metin renkleri üç zemin üzerinde en az 4,5:1 kontrast sağlar (`tests/ui.test.mjs`).
- Yazı tipi: Barlow / Barlow Condensed (SIL OFL 1.1, `assets/fonts/OFL.txt`). Başlıklar condensed, rakamlar `tabular-nums`.
- Büyük tutarlar `moneyShort` ile kısaltılır; tam tutar finans satırlarında `money`.

## Butonlar (`GameButton`)

Durumlar: normal, basılı (çökme + ölçek), devre dışı, işleniyor (gösterge), başarılı (yeşil + onay), başarısız (kırmızı + sallanma + neden metni), kilitli (`locked="neden"`: kilit ikonu, dokununca neden gösterilir), tehlikeli (`variant="danger"`).

```tsx
<GameButton
  label="10 sandalye üret"
  sub="₺500 · 1 dk 00 sn"
  icon="production"
  successLabel="Üretim başladı"
  locked={ready ? undefined : "Hatta çalışan yok"}
  onPress={() => execute("start", { product: "chair", qty: 1 })}
/>
```

`onPress` ekonomi işleminin sonucunu (`{ ok, error }`) döndürür; başarı yalnızca işlem kayda yazıldıysa gösterilir. Buton işlem sürerken ve sonuç gösterilirken yeni dokunuşu yok sayar; oturum (`useAtolye().execute`) da aynı anda tek işlem yürütür ve revizyon denetimi ikinci yazımı reddeder. Onay penceresine devreden işlemler `"dialog"` döndürür (başarı gösterilmez).

## Olay → geri bildirim

`GameEventBus` olayları `noticeFor` ile bildirime çevrilir: kısa animasyonlu toast, bildirim merkezi kaydı (okundu/okunmadı, en fazla 40, aynı kimlik bir kez, aynı işlemin parçaları birleşir), ses ve titreşim. Kayıttan türetilen kritik uyarılar (`alerts`: son günü bugün olan teslim edilemeyecek sipariş, geciken taksit, maaşa yetmeyen nakit) çözülene kadar durur. Sahte olay, para veya ödül üretilmez.

## Erişilebilirlik ve hareket

- `reduceMotion` = sistem "Hareketi azalt" veya oyuncunun animasyon tercihi kapalı. Açıkken sayaç, ilerleme akışı, toast ve sekme animasyonları kapanır.
- Dokunma alanları en az 44 pt; ana buton 54 pt.
- Bileşenler `accessibilityRole`, etiket ve değer taşır; dekoratif görseller erişilebilirlik ağacından gizlenir.
- Metin ölçeği `maxFontSizeMultiplier` 1,35 ile sınırlanır; satırlar sarar veya kısalır, taşmaz.
- Yön: düzenler flex satırlarıyla kurulur (RN, RTL'de satırları kendiliğinden çevirir). Mutlak konumlu birkaç süs öğesi (panel kenar şeridi, rozet) RTL eklenirken `I18nManager.isRTL` ile gözden geçirilmeli.

## Görseller

- Ürün/ham madde küçük görselleri oyundaki 3B prefablardan üretilir: `npm run build:scene && node scripts/render-thumbs.mjs` → `assets/products/*.png`.
- Açılış arka planı aynı motorun yüksek kalite çiziminden (`assets/brand/menu-factory.jpg`).
- Sesler özgün sentezdir: `python3 scripts/audio/build.py` → `assets/audio/{music,loops,sfx}/*.m4a` (ayrıntı: `docs/AUDIO.md`).

## Yeni ekran eklerken

1. `Screen` ile başla (`back` alt ekranlarda üst bölüm rotası).
2. Bilgiyi `Panel` + `Stat`/`Row` ile kur; aynı koyu kartı tekrarlamak yerine `kind` (hero, accent, gold, tech, danger, inset) ile hiyerarşi ver.
3. Eylemleri `GameButton`; engel varsa `locked` ile nedenini yaz, çözüm ekranına `GameButton variant="secondary"` ile yönlendir.
4. Metinleri `src/i18n/tr.ts` sözlüğüne ekle.
5. Rotayı `app/_layout.tsx` `HIDDEN` listesine ve gerekiyorsa `TabBar.PARENT` eşlemesine ekle (`href: null` kullanma; expo-router 58'de rotayı erişilemez yapar).


## Görsel yükseltme (Aşama 05)

- `src/design/art.tsx`: `ScreenBanner` (banka, borsa, finans, depo üstü sahne kartı), `ArtStage` (mağaza paketleri, sanayi binası), `ArtIcon` (HUD kasa ikonu). Kaynak: Higgsfield görselleri (`assets/PROVENANCE.md`).
- Panel, kart, üretim altlığı: alt kenarda 3 pt koyu "kalın" kenar; sekme çubuğunda etkin sekme parlak hap.
- Geri bildirim: kasa değişince HUD'da `+₺ / −₺` uçuşu (`CashPop`), üretimdeki ürün görseli nefes alır (`ProductArt pulse`), ekran odaklanınca içerik süzülerek belirir. Hareketi azalt açıkken üçü de kapalıdır.

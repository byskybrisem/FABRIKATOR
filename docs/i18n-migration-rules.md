# Metin taşıma kuralları (ajanlar için, bağlayıcı)

Amaç: Türkçe gömülü kullanıcı metinlerini çeviri dosyalarına taşı ve İngilizce taslağını yaz. Önce `docs/i18n.md` ve
`docs/i18n-glossary.md` oku. Yalnız sana atanan **dosyalara** ve **ad alanına** dokun.

## Neyi taşırsın
- Kullanıcıya görünen tüm Türkçe metin: etiket, başlık, buton, ipucu, hata/ret iletisi, Alert, erişilebilirlik etiketi, bildirim metni, mağaza/reklam metni, boş durum metni.
- Taşımazsın: kimlikler (`id`, anahtar, route), kayıt/veritabanı anahtarları, günlük/debug metni, yorumlar, analitik olay adları, dosya/URL, test verisi, yalnız geliştirici görecek `throw new Error(...)` (kullanıcıya gösterilmiyorsa; emin değilsen taşı ve raporla).
- Taşıyacağın bir metin başka dosyada da kopyaysa (aynı cümle) o dosya sana atanmamışsa dokunma, raporla.

## Nasıl
1. Metni `src/i18n/locales/tr/<adAlanı>.json` içine anlamlı, iç içe anahtarlarla koy (ekran/bölüm → anahtar). **Türkçe metin karakter karakter aynı kalmalı** (mevcut testler Türkçe çıktıyı bekler).
2. İngilizce karşılığı `src/i18n/locales/en/<adAlanı>.json` içine AYNI anahtarlarla yaz (sözlüğe uy; kısa mobil metin; sentence case).
3. Değişkenli metin: `{{ad}}` kullan. Argüman sırası/türünü `src/i18n/locales/tr/_params.<adAlanı>.json` içine yaz: `"adAlanı.yol.anahtar": ["n:number", "ad:string"]` (anahtar adı = `<adAlanı>.` + JSON yolu). Değişkenler önceden biçimlenmiş değer taşır (`money()`, `count()` vb. çıktısı); metin içine sabit "₺", "%" ekleme.
4. Yüzde: kaynak `%{{value}}`, İngilizce `{{value}}%`. Sabit "%90" gibi sayılar da dile göre yazılır (en: "90%").
5. Koşullu cümle (ternary/if ile iki metin seçimi): tek metne gömme; iki ayrı anahtar yaz, kodda seç. Sayıya bağlı çoğul gerekiyorsa en dosyasında `anahtar_one` ve `anahtar_other` (ilk sayısal argüman `count` olur; kaynak anahtar da en'de kalır). Sayıdan kaçınabiliyorsan ("Items: {{n}}") çoğuldan kaçın.
6. `npm run i18n:types <adAlanı>` çalıştır; `src/i18n/<adAlanı>.ts` hazır nesneyi verir: `import { <adAlanı> as s } from "…/i18n/<adAlanı>"`. Kodda `s.bolum.anahtar` / `s.bolum.anahtar(arg1, arg2)`. React'siz motor kodunda da aynı nesne kullanılır; fonksiyon imzaları ve dönüş türleri DEĞİŞMEZ.
7. Modül düzeyinde (dosya yüklenirken çalışan sabit/tablo) çevrilmiş metin saklama: dil değişince eskir. Fonksiyon, getter veya render içinde oku. Modül düzeyinde tablo gerekiyorsa değeri `() => s.x.y` ile geciktir.
8. Veri tablolarındaki görünen adlar (ürün, ham madde, makine, kol, rakip, mega proje, tesis, bölge…): kimlik ve tablo şekli değişmez. Satır nesnesinin `name` (veya benzeri görünen metin) alanını `localized(row, "name", "<adAlanı>:<tür>.<id>.name")` ile (`src/i18n/lazy.ts`) okunduğunda çevrilen alana dönüştür; Türkçe metni JSON'a taşı. Böylece `row.name` kullanan tüm tüketiciler değişmeden çalışır. Ad üreten birleştirmeler (ör. "X " + birim) varsa JSON'da tam ifadeyi anahtarla ver.
9. Tarih/sayı/para: `src/design/format.ts` yardımcılarını ve `intlLocale()` kullan; sabit "tr-TR" kullanma.
10. Belirsiz oyun terimini tahmin etme: en makul çeviriyi yaz, raporda "Belirsiz terimler" altında listele.

## Doğrulama (zorunlu, her biri raporlanır)
- `npm run i18n:types <adAlanı>` ve ardından `npm run typecheck`: **yalnız senin dosyalarındaki** hataları düzelt. Diğer ajanlar paralel çalışıyor; başka dosyalardaki geçici hataları yok say ve raporla.
- `npm test`: tr çıktısı değişmediği için testler geçmeli. Başarısız testin senin dosyalarınla ilgisi varsa düzelt (testi değil kodunu), ilgisi yoksa raporla.
- `npm run lint`: senin dosyalarında yeni uyarı/hata bırakma.
- Kendi dosyalarında kalan Türkçe metni ara (`grep -nE "[çğıöşüÇĞİÖŞÜ]"`), kalanları raporla (taşımadığın her biri için neden).
- En/tr anahtar ve `{{değişken}}` eşitliği: `node --test tests/i18n.test.mjs`.

## Yasaklar
`git commit/push` yok (ana oturum yapar). package.json, `src/i18n/core.ts`, `languages.ts`, dizin dosyaları, testler, başka ad alanları, ekonomi/denge sayıları, kayıt şeması, satın alma/doğrulama mantığı, AdMob, eas.json, app.config.js'e dokunma. Yalnız metin taşınır; mantık değişmez.

## Rapor (kısa)
Değişen dosyalar, TR/EN anahtar sayısı, doğrulama çıktıları (geçen/kalan sayıları), taşınmayan metinler ve nedeni, belirsiz terimler, riskler (modül düzeyi yakalama, kalan sabit "%"/"₺", taşma olasılığı olan uzun İngilizce etiketler).

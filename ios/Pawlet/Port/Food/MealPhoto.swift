import UIKit
import Vision

/// MealPhoto.java: fotoğrafla öğün tahmini (Max). ML Kit yerine Apple Vision VNClassifyImageRequest: cihazda, internetsiz çalışır.
/// Tahmin yalnızca öneridir; kullanıcı yemeği ve porsiyonu onaylar.
/// Swift farkları: Context düştü. Galeri, ActivityHost'un PHPicker'ı ile açılır (izin metni gerekmez).
/// BitmapFactory(inSampleSize=2) → UIImage yarı boyuta çizilir (uzun kenar en çok 2048; EXIF yönü uygulanır).
/// ML Kit eşiği 0.45 → Vision güveni >= CONF (0.3); Vision kimlikleri küçük harf, "_" → boşluk yapılır, güvene göre sıralanır.
/// MAP: Java'daki eşlemeler aynen + Vision sınıflandırma adları için ek satırlar (sonda).
enum MealPhoto {
    static let REQ = 4751
    static let CONF: Float = 0.3
    static var MAP: [[String]] = [["pizza", "pizza"], ["bread", "ekmek"], ["cake", "kek"], ["cookie", "kurabiye"], ["egg", "yumurta"], ["rice", "pilav"], ["pasta", "makarna"], ["noodle", "makarna"], ["soup", "çorba"], ["salad", "salata"],
        ["meat", "köfte"], ["steak", "et"], ["chicken", "tavuk"], ["fish", "balık"], ["seafood", "balık"], ["hamburger", "hamburger"], ["hot dog", "sosis"], ["french fries", "patates"], ["fries", "patates"], ["cheese", "peynir"], ["sandwich", "tost"],
        ["coffee", "kahve"], ["tea", "çay"], ["juice", "meyve suyu"], ["milk", "süt"], ["yogurt", "yoğurt"], ["apple", "elma"], ["banana", "muz"], ["orange", "portakal"], ["fruit", "meyve"], ["vegetable", "sebze"], ["dessert", "tatlı"],
        ["ice cream", "dondurma"], ["chocolate", "çikolata"], ["bean", "fasulye"], ["lentil", "mercimek"], ["olive", "zeytin"], ["tomato", "domates"], ["potato", "patates"], ["cucumber", "salatalık"], ["baked goods", "börek"], ["pastry", "börek"], ["sushi", "balık"],
        // Vision (VNClassifyImageRequest) sınıf adları için ek eşlemeler
        ["hotdog", "sosis"], ["omelet", "omlet"], ["spaghetti", "makarna"], ["kebab", "kebap"], ["skewer", "şiş"], ["meatball", "köfte"], ["burrito", "dürüm"], ["wrap", "dürüm"],
        ["dumpling", "mantı"], ["flatbread", "pide"], ["pita", "pide"], ["bagel", "simit"], ["croissant", "poğaça"], ["pancake", "pişi"], ["oatmeal", "yulaf"], ["porridge", "yulaf"], ["cereal", "yulaf"],
        ["watermelon", "karpuz"], ["strawberry", "çilek"], ["grape", "üzüm"], ["tangerine", "mandalina"], ["citrus", "portakal"], ["apricot", "kayısı"], ["walnut", "ceviz"], ["almond", "badem"], ["hazelnut", "fındık"],
        ["peanut", "fıstık"], ["chickpea", "nohut"], ["hummus", "nohut"], ["legume", "fasulye"], ["eggplant", "karnıyarık"], ["bell pepper", "dolma"], ["broccoli", "brokoli"], ["spinach", "ıspanak"], ["leek", "pırasa"],
        ["honey", "bal"], ["butter", "tereyağı"], ["pudding", "sütlaç"], ["baklava", "baklava"], ["cola", "kola"], ["soda", "kola"], ["lemonade", "limonata"], ["salmon", "somon"], ["tuna", "ton"], ["beef", "biftek"]]

    static func pick(_ a: MainActivity) {
        if !Tier.at(2) { Tier.need(a, 2, "Fotoğrafla öğün tahmini"); return }
        a.startActivityForResult(Intent(Intent.ACTION_GET_CONTENT).setType("image/*").addCategory(Intent.CATEGORY_OPENABLE), REQ)
    }

    /// BitmapFactory.decodeStream(inSampleSize=2) karşılığı
    static func decode(_ u: Uri) -> Bitmap? {
        guard let url = u.url, let data = try? Data(contentsOf: url), let img = UIImage(data: data) else { return nil }
        var w = max(1, ji(img.size.width * img.scale) / 2), h = max(1, ji(img.size.height * img.scale) / 2)
        let big = max(w, h)
        if big > 2048 { w = max(1, w * 2048 / big); h = max(1, h * 2048 / big) }
        let b = Bitmap(w, h)
        UIGraphicsPushContext(b.ctx)
        img.draw(in: CGRect(x: 0, y: 0, width: CGFloat(w), height: CGFloat(h)))
        UIGraphicsPopContext()
        return b
    }

    static func onResult(_ a: MainActivity, _ u: Uri) {
        a.toast("Fotoğraf inceleniyor…")
        guard let bm = decode(u) else { a.toast("Resim okunamadı"); return }
        guard let cg = bm.makeImage() else { Crash.log("mealphoto", nil); a.toast("Tahmin yapılamadı"); return }
        DispatchQueue.global(qos: .userInitiated).async {
            let req = VNClassifyImageRequest()
            let handler = VNImageRequestHandler(cgImage: cg, options: [:])
            do {
                try handler.perform([req])
                let obs = (req.results ?? []).filter { $0.confidence >= MealPhoto.CONF }.sorted { $0.confidence > $1.confidence }
                let en = obs.map { $0.identifier.lowercased().replacingOccurrences(of: "_", with: " ") }
                DispatchQueue.main.async { MealPhoto.show(a, bm, en) }
            } catch {
                let msg = error.localizedDescription
                DispatchQueue.main.async { a.toast("Tahmin yapılamadı: " + msg) }
            }
        }
    }

    static func show(_ a: MainActivity, _ bm: Bitmap, _ en: [String]) {
        var cand: [Int] = []
        var seen: [String] = []
        for e in en {
            for m in MAP where e.contains(m[0]) && !seen.contains(m[1]) {
                seen.append(m[1])
                var k = 0
                for i in Food.search(m[1]) {
                    if !cand.contains(i) { cand.append(i) }
                    k += 1
                    if k >= 4 { break }
                }
            }
        }
        let l = Ui.col()
        l.setPadding(Ui.dp(18), Ui.dp(4), Ui.dp(18), Ui.dp(18))
        let sv = ScrollView()
        sv.addView(l)
        var dg: Dialog? = nil
        let iv = ImageView()
        iv.setImageBitmap(bm)
        iv.setScaleType(ImageView.ScaleType.CENTER_CROP)
        iv.setClipToOutline(true)
        iv.setBackground(Ui.bg(Ui.TILE, 0, 16))
        l.addView(iv, LinearLayout.LayoutParams(-1, Ui.dp(180)))
        l.addView(Habit.pad(Ui.text(cand.isEmpty ? "🤔 Emin olamadım" : "🍽 Bu hangisi?", 19, Ui.TEXT, true)))
        l.addView(Ui.text(cand.isEmpty ? "Fotoğraftan yemeği tanıyamadım. Listeden arayarak ekleyebilirsin."
                          : "Tahmin: " + seen.joined(separator: ", ") + ". Doğru olanı seç, porsiyonu sonra ayarlarsın.", 12.5, Ui.SUB, false))
        let meal = FoodUi.hourMeal()
        for i in cand {
            let t = Ui.btn(FoodUi.emo(i) + "  " + Food.N[i] + " · \(jround(Food.KC[i])) kcal", {
                dg?.dismiss()
                FoodUi.detail(a, i, meal, { a.render() })
            })
            t.setGravity(Gravity.START | Gravity.CENTER_VERTICAL)
            let lp = LinearLayout.LayoutParams(-1, -2)
            lp.topMargin = Ui.dp(6)
            l.addView(t, lp)
        }
        let bl = LinearLayout.LayoutParams(-1, -2)
        bl.topMargin = Ui.dp(12)
        l.addView(Ui.primary("Listeden ara", { dg?.dismiss(); FoodUi.open(a) }), bl)
        l.addView(Ui.text("Tahmin cihazında yapılır, fotoğraf hiçbir yere gönderilmez. Kalori değerleri yaklaşıktır.", 11.5, Ui.MUTED, false))
        let d = Sheet.sheet(a, sv)
        dg = d
        d.show()
    }
}

import UIKit

/// Grocery.java: haftalık menüden market listesi (Pro): 7 günlük öneri menüsündeki tariflerin malzemeleri toplanır.
/// Swift farkları: Context düştü; getSharedPreferences("grocery",0) → Grocery.GROCERY_SP. TreeMap sırası Java String.compareTo (UTF-16) ile aynı.
/// Intent.createChooser yok: ACTION_SEND doğrudan iOS paylaşım sayfasını açar.
enum Grocery {
    static let GROCERY_SP = SharedPreferences(UserDefaults(suiteName: "group.com.pawlet.islandpet") ?? .standard, "grocery.")
    static func sp() -> SharedPreferences { GROCERY_SP }
    static let Q = #"^((yarım|bir|iki|üç|dört|beş|[0-9½¼¾,./\-]+)\s*)+(su bardağı|çay bardağı|yemek kaşığı|tatlı kaşığı|çay kaşığı|kahve fincanı|adet|tane|gram|gr|g|kg|ml|litre|lt|demet|diş|dilim|paket|kase|avuç|tutam|küçük|orta boy|büyük|kutu)?\s*"#
    static func key(_ s: String) -> String {
        let k = FoodRx.trim(FoodRx.replaceAll(FoodRx.replaceAll(s.lowercased(with: Locale(identifier: "tr")), #"\(.*?\)"#, ""), Q, ""))
        return k.isEmpty ? FoodRx.trim(s) : k
    }
    /// Java String.hashCode
    static func jhash(_ s: String) -> Int32 {
        var h: Int32 = 0
        for u in s.utf16 { h = h &* 31 &+ Int32(u) }
        return h
    }
    /// malzeme → kaç tarifte geçtiği (sıralı); [(ad, sayı)]
    static func build() -> [(String, Int)] {
        var m: [String: Int] = [:]
        let d0 = Sport.day()
        for i in 0..<7 {
            for e in Food.plan((d0 + i) * 7) {
                let n = Food.N[e[0]]
                guard let r = Recipe.M[n] else {
                    let k = FoodRx.trim(FoodRx.replaceAll(n, #"\s*\(.*\)"#, ""))
                    m[k, default: 0] += 1
                    continue
                }
                for x in FoodRx.split(r[1], #", (?![^()]*\))"#) {
                    var k = key(x)
                    if FoodRx.matches(k, "tuz|su|sıcak su|karabiber|pul biber|kimyon|kekik|nane|kuru nane") { k = "baharat ve tuz" }
                    m[k, default: 0] += 1
                }
            }
        }
        let keys = m.keys.sorted { $0.utf16.lexicographicallyPrecedes($1.utf16) }
        return keys.map { ($0, m[$0] ?? 0) }
    }
    static func open(_ a: MainActivity) {
        if !Tier.at(1) { Tier.need(a, 1, "Haftalık market listesi"); return }
        if !Diet.has() { a.toast("Önce Beslenme'de bilgilerini gir"); return }
        let m = build()
        let w = (Sport.day() + 3) / 7
        let l = Ui.col()
        l.setPadding(Ui.dp(18), Ui.dp(4), Ui.dp(18), Ui.dp(18))
        let sv = ScrollView()
        sv.addView(l)
        l.addView(Ui.text("🛒 Market listesi", 21, Ui.TEXT, true))
        l.addView(Ui.text("7 günlük önerilen menüne göre. Aldıklarını işaretle; liste hafta boyunca kalır.", 12.5, Ui.SUB, false))
        var share = "Pawlet market listesi\n"
        for (k, cnt) in m {
            let pk = "g_\(w)_" + String(UInt32(bitPattern: jhash(k)), radix: 16)
            let cb = CheckBox()
            cb.setText(k.prefix(1).uppercased() + String(k.dropFirst()) + (cnt > 1 ? "  ×\(cnt)" : ""))
            cb.setTextColor(Ui.TEXT)
            cb.setTextSize(14.5)
            cb.setChecked(sp().getBoolean(pk, false))
            cb.setButtonTintList(ColorStateList.valueOf(Ui.ACC))
            cb.setOnCheckedChangeListener { _, on in Grocery.sp().edit().putBoolean(pk, on).apply() }
            l.addView(cb)
            share += "• " + cb.getText() + "\n"
        }
        let bl = LinearLayout.LayoutParams(-1, -2)
        bl.topMargin = Ui.dp(12)
        let text = share
        l.addView(Ui.primary("Paylaş", {
            a.startActivity(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text))
        }), bl)
        Sheet.sheet(a, sv).show()
    }
}

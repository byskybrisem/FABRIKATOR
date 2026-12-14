import UIKit

// Mind.java: koç hafızası (engeller, tercihler; yalnız cihazda) ve koç tonu. Hepsi Lite'ta açık.
// getSharedPreferences("mind",0) → Mind.SP (aynı UserDefaults, "mind." öneki).

enum Mind {
    static let SP = SharedPreferences(UserDefaults(suiteName: "group.com.pawlet.islandpet") ?? .standard, "mind.")
    static func sp() -> SharedPreferences { SP }

    // ---------- hafıza
    static func notes() -> [String] {
        let v = sp().getString("notes", "")
        var l: [String] = []
        for s in v.components(separatedBy: "\n") where !pgTrim(s).isEmpty { l.append(pgTrim(s)) }
        return l
    }
    static func save(_ l0: [String]) {
        var l = l0
        while l.count > 20 { l.remove(at: 0) }
        sp().edit().putString("notes", l.joined(separator: "\n")).apply()
    }
    static func add(_ n: String) {
        var l = notes()
        for x in l where x.caseInsensitiveCompare(n) == .orderedSame { return }
        l.append(n)
        save(l)
    }
    static let PAT: [[String]] = [
        [".*(vaktim yok|zamanım yok|çok yoğun|meşgul).*", "Engel: zaman az, kısa antrenmanlar tercih edilmeli"],
        [".*(diz|bel|sırt|omuz|bilek)(im|imde)? ?(ağrı|ağrıyor|sakat).*", "Engel: eklem/bel ağrısı var, zorlayıcı hareketlerden kaçın"],
        [".*(vejetaryen|vegan|et yemiyorum).*", "Tercih: et yemiyor (vejetaryen/vegan)"],
        [".*(laktoz|süt dokun).*", "Tercih: laktoz hassasiyeti"],
        [".*(gluten|çölyak).*", "Tercih: glutensiz beslenme"],
        [".*(gece vardiya|gece çalış).*", "Engel: gece vardiyasında çalışıyor"],
        [".*(evde spor|salona gidemiyorum|spor salonu yok).*", "Tercih: evde antrenman"],
        [".*(koşmayı sevmiyorum|koşu sevmem).*", "Tercih: koşu sevmiyor"],
        [".*(tatlı kriz|tatlıya düşkün|şeker kriz).*", "Engel: tatlı isteği"],
        [".*(akşam(ları)? atıştır|gece yeme).*", "Engel: akşam atıştırması"],
        [".*(yürüyüşü seviyorum|yürümeyi severim).*", "Tercih: yürüyüş seviyor"],
        [".*(sabah(ları)? (spor|antrenman)).*", "Tercih: sabah antrenmanı"]]
    /** sohbetten kendiliğinden not çıkarır */
    static func capture(_ q: String) {
        let s = q.lowercased(with: Locale(identifier: "tr"))
        for p in PAT where pgM(s, p[0]) { add(p[1]) }
    }
    static func ctx() -> String {
        let l = notes()
        return l.isEmpty ? "" : " Koç hafızası (kullanıcının daha önce söyledikleri): " + l.joined(separator: "; ") + "."
    }
    static func manage(_ a: MainActivity) {
        let l = Ui.col()
        l.setPadding(Ui.dp(18), Ui.dp(4), Ui.dp(18), Ui.dp(18))
        let sv = ScrollView()
        sv.addView(l)
        l.addView(Ui.text("🧠 Koç hafızası", 21, Ui.TEXT, true))
        l.addView(Ui.text("Koç senin engellerini ve tercihlerini hatırlar, önerilerini buna göre yapar. Yalnızca bu telefonda saklanır.", 12.5, Ui.SUB, false))
        let n = notes()
        if n.isEmpty { l.addView(Habit.pad(Ui.text("Henüz not yok. Sohbette \"vaktim yok\", \"dizim ağrıyor\", \"vejetaryenim\" gibi şeyler söylersen burada görünür.", 13, Ui.MUTED, false))) }
        var d: Dialog? = nil
        for x in n {
            let r = Ui.row()
            r.setPadding(0, Ui.dp(8), 0, Ui.dp(4))
            r.addView(Ui.text("• " + x, 13.5, Ui.TEXT, false), LinearLayout.LayoutParams(0, -2, 1))
            r.addView(Ui.btn("✕", {
                var m = notes()
                if let i = m.firstIndex(of: x) { m.remove(at: i) }
                save(m)
                d?.dismiss()
                manage(a)
            }))
            l.addView(r)
        }
        let e = EditText()
        e.setHint("Kendin ekle: ör. Pazartesi akşamları vaktim yok")
        e.setTextColor(Ui.TEXT)
        e.setHintTextColor(Ui.SUB)
        l.addView(e)
        l.addView(Ui.primary("Ekle", {
            let t = pgTrim(e.getText())
            if t.isEmpty { return }
            add(t)
            d?.dismiss()
            manage(a)
        }))
        l.addView(Habit.pad(Ui.text("Koç tonu", 15, Ui.TEXT, true)))
        let tr = Ui.row()
        var tb: [TextView] = []
        for i in 0..<3 {
            let k = i
            let c = Recipes.chip(TONE[i], tone() == i)
            c.setGravity(Gravity.CENTER)
            c.setTextSize(12)
            c.setOnClickListener {
                sp().edit().putInt("tone", k).apply()
                for j in 0..<tb.count { Recipes.paintChip(tb[j], j == k) }
            }
            tb.append(c)
            tr.addView(c, a.wlp(i))
        }
        l.addView(tr)
        l.addView(Ui.text("Her tonda koç saygılıdır: asla utandırmaz, suçlamaz.", 11.5, Ui.MUTED, false))
        d = Sheet.sheet(a, sv)
        d?.show()
    }

    // ---------- ton
    static let TONE = ["🤗 Yumuşak", "💪 Net", "😄 Esprili"]
    static func tone() -> Int { sp().getInt("tone", 0) }
    static func toneRule() -> String {
        let t = tone()
        return t == 1 ? " Ton: net, kısa ve disiplinli; doğrudan söyle, net bir adım ver, ama asla kaba ya da suçlayıcı olma."
            : t == 2 ? " Ton: sıcak ve esprili; bir tutam hafif şaka ekle, ama konuyu ciddiye al ve asla alay etme."
            : " Ton: yumuşak, sabırlı ve şefkatli."
    }
    /** kural tabanlı cevaba tonun kısa bir dokunuşu (Java'da null → null; Swift çağrı yeri String verdiği için String) */
    static func flavor(_ s: String) -> String {
        let t = tone()
        return t == 1 ? s.replacingOccurrences(of: "İstersen ", with: "").replacingOccurrences(of: " ister misin?", with: "?")
            : t == 2 && !s.contains("112") ? s + " 😄" : s
    }
}

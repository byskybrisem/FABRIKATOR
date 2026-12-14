import UIKit

/// Recipes.java: zengin tarif ekranı: kategori sekmeleri, arama, görsel kartlar ve adım adım tarif sayfası.
/// Swift farkları: Context düştü (chip/badge/sec parametresiz context); Runnable → kapanış.
enum Recipes {
    static var TABS = ["", "Tümü", "c", "Çorba", "a", "Ana yemek", "e", "Et & balık", "b", "Tahıl", "s", "Sebze", "k", "Kahvaltı", "t", "Tatlı"]
    static func emo(_ t: String) -> String {
        switch t {
        case "c": return "🍲"
        case "a": return "🥘"
        case "e": return "🍗"
        case "b": return "🍚"
        case "s": return "🥗"
        case "k": return "🍳"
        case "t": return "🍮"
        case "m": return "🍎"
        default: return "🍽"
        }
    }
    static func tile(_ t: String) -> Int {
        switch t {
        case "c": return 0xFFE9A23B
        case "a": return 0xFFD9663F
        case "e": return 0xFFC2553F
        case "b": return 0xFFCDA24A
        case "s": return 0xFF6FAE5A
        case "k": return 0xFFF0B84A
        case "t": return 0xFFC97BB0
        default: return 0xFF9A8676
        }
    }
    static func level(_ fi: Int) -> String {
        guard let r = Recipe.M[Food.N[fi]] else { return "Orta" }
        let n = FoodRx.split(r[2], "\\|").count
        let min = mins(r[0])
        return n <= 4 && min <= 30 ? "Kolay" : min >= 75 || n >= 7 ? "Zor" : "Orta"
    }
    static func mins(_ t: String) -> Int {
        var m = 0
        guard let x = FoodRx.rx("(\\d+)\\s*(sa|dk)") else { return 30 }
        let ns = t as NSString
        for r in x.matches(in: t, range: NSRange(location: 0, length: ns.length)) {
            let v = Int(ns.substring(with: r.range(at: 1))) ?? 0
            m += v * (ns.substring(with: r.range(at: 2)) == "sa" ? 60 : 1)
        }
        return m == 0 ? 30 : m
    }
    static func all() -> [Int] {
        var l: [Int] = []
        for i in 0..<Food.N.count where Recipe.has(Food.N[i]) { l.append(i) }
        return l
    }

    static func open(_ a: MainActivity, _ first: [Int]?) {
        let root = Ui.col()
        root.setPadding(0, Ui.dp(8), 0, 0)
        Ui.edge(root)
        let head = Ui.row()
        head.setPadding(Ui.dp(16), Ui.dp(8), Ui.dp(12), Ui.dp(4))
        let ht = Ui.col()
        ht.addView(Ui.text("📖 Tarifler", 24, Ui.TEXT, true))
        ht.addView(Ui.text("\(all().count) ev usulü tarif · internetsiz", 12.5, Ui.SUB, false))
        head.addView(ht, LinearLayout.LayoutParams(0, -2, 1))
        var d: Dialog? = nil
        let x = Ui.btn("✕", { d?.dismiss() })
        head.addView(x)
        root.addView(head)
        let q = EditText()
        q.setHint("🔍  Tarif ara: mercimek, köfte…")
        q.setSingleLine(true)
        q.setTextColor(Ui.TEXT)
        q.setHintTextColor(Ui.MUTED)
        q.setTextSize(15)
        q.setBackground(Ui.bg2(Ui.CARD, Ui.LINE, 18, 1.5))
        q.setPadding(Ui.dp(16), Ui.dp(12), Ui.dp(16), Ui.dp(12))
        let ql = LinearLayout.LayoutParams(-1, -2)
        ql.setMargins(Ui.dp(14), Ui.dp(8), Ui.dp(14), Ui.dp(6))
        root.addView(q, ql)
        let hs = HorizontalScrollView()
        hs.setHorizontalScrollBarEnabled(false)
        let tabs = Ui.row()
        tabs.setPadding(Ui.dp(10), Ui.dp(4), Ui.dp(10), Ui.dp(6))
        hs.addView(tabs)
        root.addView(hs)
        let sv = ScrollView()
        let list = Ui.col()
        list.setPadding(0, 0, 0, Ui.dp(24))
        sv.addView(list)
        root.addView(sv, LinearLayout.LayoutParams(-1, 0, 1))
        var cat = ""
        var tb: [TextView] = []
        let fill: () -> Void = {
            list.removeAllViews()
            let s = Food.norm(FoodRx.trim(q.getText()))
            var ids: [Int] = []
            if let f = first, cat.isEmpty && s.isEmpty { for i in f where Recipe.has(Food.N[i]) { ids.append(i) } }
            for i in Recipes.all() where !ids.contains(i) && (cat.isEmpty || Food.TYPE[i] == cat)
                && (s.isEmpty || Food.norm(Food.N[i] + " " + (Recipe.M[Food.N[i]]?[1] ?? "")).contains(s)) {
                ids.append(i)
            }
            if let f = first, cat.isEmpty && s.isEmpty && !f.isEmpty { list.addView(Ui.text("   ⭐ Bugünkü menünden", 13, Ui.SUB, true)) }
            for k in 0..<ids.count {
                if let f = first, cat.isEmpty && s.isEmpty && k == f.count && k > 0 { list.addView(Ui.text("   Tüm tarifler", 13, Ui.SUB, true)) }
                list.addView(Recipes.card(a, ids[k]))
            }
            if ids.isEmpty { list.addView(Ui.text("\n   Bu aramaya uyan tarif yok.", 14, Ui.SUB, false)) }
            Ui.enter(list)
        }
        for i in 0..<(TABS.count / 2) {
            let k = i
            let t = chip(TABS[i * 2 + 1], false)
            t.setOnClickListener {
                cat = Recipes.TABS[k * 2]
                for j in 0..<tb.count { Recipes.paintChip(tb[j], j == k) }
                fill()
            }
            tb.append(t)
            let tl = LinearLayout.LayoutParams(-2, -2)
            tl.setMargins(Ui.dp(4), 0, Ui.dp(4), 0)
            tabs.addView(t, tl)
        }
        paintChip(tb[0], true)
        q.addTextChangedListener(SimpleTextWatcher { _ in fill() })
        fill()
        let dd = Sheet.full(a, root)
        d = dd
        dd.show()
    }

    static func chip(_ s: String, _ on: Bool) -> TextView {
        let t = Ui.text(s, 13.5, Ui.TEXT, true)
        t.setPadding(Ui.dp(14), Ui.dp(8), Ui.dp(14), Ui.dp(8))
        paintChip(t, on)
        return t
    }
    static func paintChip(_ t: TextView, _ on: Bool) {
        t.setBackground(Ui.bg2(on ? Ui.ACC : Ui.CARD, on ? Ui.ACC : Ui.LINE, 16, 1.5))
        t.setTextColor(on ? Ui.ON_ACC : Ui.TEXT)
    }
    static func badge(_ s: String) -> TextView {
        let t = Ui.text(s, 12, Ui.SUB, true)
        t.setBackground(Ui.bg(Ui.TILE, 0, 10))
        t.setPadding(Ui.dp(8), Ui.dp(3), Ui.dp(8), Ui.dp(3))
        return t
    }
    static func gap() -> LinearLayout.LayoutParams {
        let l = LinearLayout.LayoutParams(-2, -2)
        l.setMargins(0, 0, Ui.dp(6), 0)
        return l
    }

    static func card(_ a: MainActivity, _ fi: Int) -> View {
        let c = Ui.row()
        c.setBackground(Ui.bg2(Ui.CARD, Ui.LINE, 20, 1.5))
        c.setPadding(Ui.dp(12), Ui.dp(12), Ui.dp(14), Ui.dp(12))
        c.setElevation(Ui.dp(2))
        let cl = LinearLayout.LayoutParams(-1, -2)
        cl.setMargins(Ui.dp(14), Ui.dp(6), Ui.dp(14), Ui.dp(6))
        c.setLayoutParams(cl)
        let ty = Food.TYPE[fi]
        let em = Ui.text(FoodUi.emo(fi), 30, 0xFFFFFFFF, false)
        em.setGravity(Gravity.CENTER)
        em.setBackground(Ui.bg(tile(ty), 0, 18))
        c.addView(em, LinearLayout.LayoutParams(Ui.dp(64), Ui.dp(64)))
        let tx = Ui.col()
        tx.setPadding(Ui.dp(14), 0, 0, 0)
        tx.addView(Ui.text(Food.N[fi], 16.5, Ui.TEXT, true))
        let sub = Ui.text(Food.typeName(ty) + " · " + level(fi), 12.5, Ui.SUB, false)
        tx.addView(sub)
        let bs = Ui.row()
        bs.setPadding(0, Ui.dp(6), 0, 0)
        let r = Recipe.M[Food.N[fi]] ?? ["", "", ""]
        bs.addView(badge("⏱ " + r[0]), gap())
        bs.addView(badge("🔥 \(jround(Food.KC[fi])) kcal"), gap())
        bs.addView(badge("💪 " + Food.fmt(Food.PR[fi]) + " g"), gap())
        tx.addView(bs)
        c.addView(tx, LinearLayout.LayoutParams(0, -2, 1))
        c.addView(Ui.text("›", 26, Ui.MUTED, false))
        c.setOnClickListener { Recipes.detail(a, fi) }
        c.setOnTouchListener(Ui.PRESS)
        return c
    }

    static func detail(_ a: MainActivity, _ fi: Int) {
        guard let r = Recipe.M[Food.N[fi]] else { return }
        let ty = Food.TYPE[fi]
        let sv = ScrollView()
        let l = Ui.col()
        l.setPadding(Ui.dp(18), Ui.dp(4), Ui.dp(18), Ui.dp(18))
        sv.addView(l)
        let h = Ui.row()
        let em = Ui.text(FoodUi.emo(fi), 34, 0xFFFFFFFF, false)
        em.setGravity(Gravity.CENTER)
        em.setBackground(Ui.bg(tile(ty), 0, 20))
        h.addView(em, LinearLayout.LayoutParams(Ui.dp(70), Ui.dp(70)))
        let ht = Ui.col()
        ht.setPadding(Ui.dp(14), 0, 0, 0)
        ht.addView(Ui.text(Food.N[fi], 21, Ui.TEXT, true))
        ht.addView(Ui.text(Food.typeName(ty) + " · " + Food.POR[fi], 13, Ui.SUB, false))
        h.addView(ht, LinearLayout.LayoutParams(0, -2, 1))
        l.addView(h)
        let g = GridLayout()
        g.setColumnCount(3)
        g.setPadding(0, Ui.dp(14), 0, Ui.dp(4))
        let st: [[String]] = [["⏱", r[0], "süre"], ["🔥", "\(jround(Food.KC[fi]))", "kcal"], ["💪", Food.fmt(Food.PR[fi]) + " g", "protein"],
                              ["🍞", Food.fmt(Food.CA[fi]) + " g", "karb."], ["🧈", Food.fmt(Food.FA[fi]) + " g", "yağ"], ["📊", level(fi), "zorluk"]]
        for s in st {
            let b = Ui.col()
            b.setGravity(Gravity.CENTER)
            b.setBackground(Ui.bg(Ui.TILE, 0, 16))
            b.setPadding(Ui.dp(4), Ui.dp(8), Ui.dp(4), Ui.dp(8))
            let v = Ui.text(s[0] + " " + s[1], 13.5, Ui.TEXT, true)
            v.setGravity(Gravity.CENTER)
            b.addView(v)
            let k = Ui.text(s[2], 11, Ui.SUB, false)
            k.setGravity(Gravity.CENTER)
            b.addView(k)
            let gl = GridLayout.LayoutParams(GridLayout.spec(GridLayout.UNDEFINED, 1), GridLayout.spec(GridLayout.UNDEFINED, 1))
            gl.width = 0
            gl.setMargins(Ui.dp(3), Ui.dp(3), Ui.dp(3), Ui.dp(3))
            g.addView(b, gl)
        }
        l.addView(g)
        l.addView(sec("🧺 Malzemeler", "dokunup işaretle"))
        for m in FoodRx.split(r[1], ",\\s*") {
            let cb = CheckBox()
            cb.setText(FoodRx.trim(m))
            cb.setTextColor(Ui.TEXT)
            cb.setTextSize(15)
            cb.setButtonTintList(ColorStateList.valueOf(Ui.ACC))
            cb.setPadding(Ui.dp(6), Ui.dp(4), 0, Ui.dp(4))
            cb.setOnCheckedChangeListener { _, on in
                cb.setPaintFlags(on ? cb.getPaintFlags() | Paint.STRIKE_THRU_TEXT_FLAG : cb.getPaintFlags() & ~Paint.STRIKE_THRU_TEXT_FLAG)
                cb.setTextColor(on ? Ui.MUTED : Ui.TEXT)
            }
            l.addView(cb)
        }
        l.addView(sec("👩‍🍳 Hazırlanışı", nil))
        let steps = FoodRx.split(r[2], "\\|")
        for i in 0..<steps.count {
            let s = Ui.row()
            s.setGravity(Gravity.TOP)
            s.setBackground(Ui.bg2(Ui.CARD, Ui.LINE, 16, 1))
            s.setPadding(Ui.dp(12), Ui.dp(12), Ui.dp(14), Ui.dp(12))
            let n = Ui.text(String(i + 1), 14, Ui.ON_ACC, true)
            n.setGravity(Gravity.CENTER)
            n.setBackground(Ui.bg(Ui.ACC, 0, 14))
            s.addView(n, LinearLayout.LayoutParams(Ui.dp(28), Ui.dp(28)))
            let t = Ui.text(FoodRx.trim(steps[i]), 14.5, Ui.TEXT, false)
            t.setLineSpacing(CGFloat(0), 1.15)
            t.setPadding(Ui.dp(12), Ui.dp(3), 0, 0)
            s.addView(t, LinearLayout.LayoutParams(0, -2, 1))
            let sl = LinearLayout.LayoutParams(-1, -2)
            sl.setMargins(0, Ui.dp(4), 0, Ui.dp(4))
            l.addView(s, sl)
        }
        let bt = Ui.row()
        bt.setPadding(0, Ui.dp(14), 0, 0)
        bt.addView(Ui.btn("🔊 Sesli oku", {
            Coach.say(Food.N[fi] + " tarifi. Malzemeler: " + r[1] + ". Hazırlanışı: " + r[2].replacingOccurrences(of: "|", with: " "), Voice.SAKIN)
        }), a.wlp(1))
        bt.addView(Ui.primary("＋ Bugüne ekle", {
            let h2 = Calendar.current.component(.hour, from: Date())
            Food.add(fi, 10, ty == "k" ? 0 : h2 < 16 ? 1 : h2 < 22 ? 2 : 3)
            a.toast(Food.N[fi] + " bugüne eklendi")
            a.render()
        }), a.wlp(1))
        l.addView(bt)
        let d = Sheet.sheet(a, sv)
        if let w = d.getWindow() { w.setLayout(-1, ji(CGFloat(Float(a.getResources().getDisplayMetrics().heightPixels) * 0.88))) }
        d.show()
    }

    static func sec(_ t: String, _ hint: String?) -> View {
        let r = Ui.row()
        r.setPadding(0, Ui.dp(16), 0, Ui.dp(6))
        let h = Ui.text(t, 17, Ui.TEXT, true)
        r.addView(h, LinearLayout.LayoutParams(0, -2, 1))
        if let hint = hint { r.addView(Ui.text(hint, 11.5, Ui.MUTED, false)) }
        return r
    }
}

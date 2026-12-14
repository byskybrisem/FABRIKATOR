import UIKit

/// FoodUi.java: yemek ekleme ekranı: öğün sekmesine uygun yemekler, 2'li görsel kartlar, dokununca detay ve porsiyon seçimi.
/// Swift farkları: Context düştü; Runnable → kapanış; final dizi tutucular (d[0], meal[0], fill[0]) → yakalanan var.
enum FoodUi {
    // öğün → uygun türler
    static var MEAL_T = ["kbmi", "caebsi", "caebs", "mti"]
    static var KW: [String] = ["yumurta", "🥚", "omlet", "🍳", "menemen", "🍳", "sucuk", "🍳", "peynir", "🧀", "kaşar", "🧀", "lor", "🧀", "zeytin", "🫒", "domates", "🍅", "salatalık", "🥒", "bal", "🍯", "reçel", "🍓", "tereyağı", "🧈", "tahin", "🥜", "kaymak", "🥛", "simit", "🥯", "poğaça", "🥐", "açma", "🥐", "ekmek", "🍞", "yulaf", "🥣", "gözleme", "🫓", "pişi", "🫓",
        "tavuk suyu", "🍲", "çorba", "🍲", "fasulye", "🫘", "nohut", "🫘", "barbunya", "🫘", "karnıyarık", "🍆", "imam", "🍆", "musakka", "🍆", "türlü", "🥘", "sarma", "🍃", "dolma", "🫑", "mantı", "🥟", "içli köfte", "🧆", "lahmacun", "🫓", "pide", "🫓", "döner", "🌯", "iskender", "🥙", "kebap", "🍢", "şiş", "🍢", "köfte", "🍖",
        "tavuk", "🍗", "hamsi", "🐟", "levrek", "🐟", "somon", "🍣", "ton", "🐟", "kıyma", "🥩", "biftek", "🥩", "pilav", "🍚", "makarna", "🍝", "kuskus", "🌾", "patates kız", "🍟", "patates", "🥔", "mercimek", "🫘", "salata", "🥗", "kısır", "🥗", "cacık", "🥒", "haydari", "🥣", "ıspanak", "🥬", "pırasa", "🥬", "sebze", "🫑", "brokoli", "🥦",
        "ayran", "🥛", "süt", "🥛", "kefir", "🥛", "yoğurt", "🥛", "elma", "🍎", "muz", "🍌", "portakal", "🍊", "mandalina", "🍊", "üzüm", "🍇", "karpuz", "🍉", "çilek", "🍓", "kayısı", "🍑", "hurma", "🌴", "ceviz", "🌰", "badem", "🌰", "fındık", "🌰", "fıstık", "🥜", "leblebi", "🥜", "protein bar", "🍫", "whey", "💪", "tost", "🥪",
        "bisküvi", "🍪", "çikolata", "🍫", "baklava", "🍯", "sütlaç", "🍮", "kazandibi", "🍮", "künefe", "🧀", "revani", "🍰", "aşure", "🥣", "dondurma", "🍨", "çay", "🍵", "kahve", "☕", "latte", "☕", "kola", "🥤", "meyve suyu", "🧃", "şalgam", "🥤", "su", "💧"]
    static func emo(_ i: Int) -> String {
        let n = Food.N[i].lowercased(with: Locale(identifier: "tr"))
        var k = 0
        while k < KW.count { if n.contains(KW[k]) { return KW[k + 1] }; k += 2 }
        return Recipes.emo(Food.TYPE[i])
    }
    static func hourMeal() -> Int {
        let h = Calendar.current.component(.hour, from: Date())
        return h < 11 ? 0 : h < 16 ? 1 : h < 22 ? 2 : 3
    }

    static func open(_ a: MainActivity) {
        var meal = hourMeal()
        let root = Ui.col()
        root.setPadding(0, Ui.dp(8), 0, 0)
        Ui.edge(root)
        var d: Dialog? = nil
        let head = Ui.row()
        head.setPadding(Ui.dp(16), Ui.dp(8), Ui.dp(12), Ui.dp(4))
        let ht = Ui.col()
        ht.addView(Ui.text("🍽 Yemek ekle", 24, Ui.TEXT, true))
        let tot = Ui.text("", 12.5, Ui.SUB, false)
        ht.addView(tot)
        head.addView(ht, LinearLayout.LayoutParams(0, -2, 1))
        let cam = Ui.btn("📷" + (Tier.at(2) ? "" : "🔒"), { d?.dismiss(); MealPhoto.pick(a) })
        let cl = LinearLayout.LayoutParams(-2, -2)
        cl.rightMargin = Ui.dp(6)
        head.addView(cam, cl)
        head.addView(Ui.btn("✕", { d?.dismiss() }))
        root.addView(head)
        let ms = Ui.row()
        ms.setPadding(Ui.dp(10), Ui.dp(6), Ui.dp(10), Ui.dp(2))
        let mi = ["🌅", "☀️", "🌙", "🍎"]
        var mb: [TextView] = []
        for i in 0..<4 {
            let t = Recipes.chip(mi[i] + " " + Food.MEAL[i], false)
            t.setGravity(Gravity.CENTER)
            t.setTextSize(12.5)
            t.setPadding(Ui.dp(4), Ui.dp(9), Ui.dp(4), Ui.dp(9))
            let ml = LinearLayout.LayoutParams(0, -2, 1)
            ml.setMargins(Ui.dp(3), 0, Ui.dp(3), 0)
            ms.addView(t, ml)
            mb.append(t)
        }
        root.addView(ms)
        let q = EditText()
        q.setHint("🔍  Tüm yemeklerde ara…")
        q.setSingleLine(true)
        Onboard.style(q)
        let ql = LinearLayout.LayoutParams(-1, -2)
        ql.setMargins(Ui.dp(14), Ui.dp(8), Ui.dp(14), Ui.dp(6))
        root.addView(q, ql)
        let sv = ScrollView()
        let g = GridLayout()
        g.setColumnCount(2)
        g.setPadding(Ui.dp(10), 0, Ui.dp(10), Ui.dp(24))
        sv.addView(g)
        root.addView(sv, LinearLayout.LayoutParams(-1, 0, 1))
        let totals: () -> Void = {
            let t = Food.totals()
            tot.setText("Bugün \(jround(t[0])) kcal · " + Food.MEAL[meal] + " için öneriler")
        }
        var fill: () -> Void = {}
        fill = {
            g.removeAllViews()
            for j in 0..<4 { Recipes.paintChip(mb[j], j == meal) }
            totals()
            let s = FoodRx.trim(q.getText())
            var ids: [Int] = s.isEmpty ? [] : Food.search(s)
            if s.isEmpty { for i in 0..<Food.N.count where FoodUi.MEAL_T[meal].contains(Food.TYPE[i]) { ids.append(i) } }
            for i in ids {
                let c = FoodUi.card(a, i, { FoodUi.detail(a, i, meal, totals) })
                let gl = GridLayout.LayoutParams(GridLayout.spec(GridLayout.UNDEFINED), GridLayout.spec(GridLayout.UNDEFINED, 1))
                gl.width = 0
                gl.setMargins(Ui.dp(4), Ui.dp(4), Ui.dp(4), Ui.dp(4))
                g.addView(c, gl)
            }
            if ids.isEmpty {
                let e = Ui.text("Bu aramaya uyan yemek yok. Profil > Beslenme'den elle kcal girebilirsin.", 14, Ui.SUB, false)
                e.setPadding(Ui.dp(10), Ui.dp(20), Ui.dp(10), 0)
                let gl = GridLayout.LayoutParams(GridLayout.spec(GridLayout.UNDEFINED), GridLayout.spec(0, 2, 0))
                g.addView(e, gl)
            }
        }
        for i in 0..<4 {
            let k = i
            mb[i].setOnClickListener { meal = k; q.setText(""); fill(); sv.scrollTo(0, 0) }
        }
        q.addTextChangedListener(SimpleTextWatcher { _ in fill() })
        fill()
        let dd = Sheet.full(a, root)
        d = dd
        dd.setOnDismissListener { _ in a.render() }
        dd.show()
    }

    static func card(_ a: MainActivity, _ i: Int, _ click: @escaping () -> Void) -> View {
        let c = Ui.col()
        c.setBackground(Ui.bg2(Ui.CARD, Ui.LINE, 18, 1.5))
        c.setPadding(Ui.dp(10), Ui.dp(10), Ui.dp(10), Ui.dp(12))
        c.setElevation(Ui.dp(2))
        let ph = FrameLayout()
        let gd = GradientDrawable(.TL_BR, [Recipes.tile(Food.TYPE[i]), RoomArt.sh(Recipes.tile(Food.TYPE[i]), 0.25)])
        gd.setCornerRadius(Ui.dp(14))
        ph.setBackground(gd)
        let em = Ui.text(emo(i), 40, 0xFFFFFFFF, false)
        em.setGravity(Gravity.CENTER)
        ph.addView(em, FrameLayout.LayoutParams(-1, -1))
        if Recipe.has(Food.N[i]) {
            let r = Ui.text("📖", 12, 0xFFFFFFFF, false)
            r.setBackground(Ui.bg(0x55000000, 0, 10))
            r.setPadding(Ui.dp(5), Ui.dp(2), Ui.dp(5), Ui.dp(2))
            let rl = FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.END)
            rl.setMargins(0, Ui.dp(6), Ui.dp(6), 0)
            ph.addView(r, rl)
        }
        c.addView(ph, LinearLayout.LayoutParams(-1, Ui.dp(86)))
        let n = Ui.text(Food.N[i], 14, Ui.TEXT, true)
        n.setMaxLines(2)
        n.setEllipsize(TextUtils.TruncateAt.END)
        n.setPadding(0, Ui.dp(8), 0, 0)
        n.setMinLines(2)
        c.addView(n)
        c.addView(Ui.text("🔥 \(jround(Food.KC[i])) kcal · 💪 " + Food.fmt(Food.PR[i]) + " g", 12, Ui.SUB, false))
        c.setOnClickListener { click() }
        c.setOnTouchListener(Ui.PRESS)
        return c
    }

    static func detail(_ a: MainActivity, _ i: Int, _ meal0: Int, _ after: (() -> Void)?) {
        let sv = ScrollView()
        let l = Ui.col()
        l.setPadding(Ui.dp(18), Ui.dp(4), Ui.dp(18), Ui.dp(18))
        sv.addView(l)
        var d: Dialog? = nil
        let ph = FrameLayout()
        let gd = GradientDrawable(.TL_BR, [Recipes.tile(Food.TYPE[i]), RoomArt.sh(Recipes.tile(Food.TYPE[i]), 0.3)])
        gd.setCornerRadius(Ui.dp(20))
        ph.setBackground(gd)
        let em = Ui.text(emo(i), 64, 0xFFFFFFFF, false)
        em.setGravity(Gravity.CENTER)
        ph.addView(em, FrameLayout.LayoutParams(-1, -1))
        l.addView(ph, LinearLayout.LayoutParams(-1, Ui.dp(140)))
        let t = Ui.text(Food.N[i], 22, Ui.TEXT, true)
        t.setPadding(0, Ui.dp(12), 0, 0)
        l.addView(t)
        l.addView(Ui.text(Food.typeName(Food.TYPE[i]) + " · " + Food.POR[i], 13, Ui.SUB, false))
        var x = 10, meal = meal0
        let g = GridLayout()
        g.setColumnCount(4)
        g.setPadding(0, Ui.dp(12), 0, 0)
        var val: [TextView] = []
        let lab = ["kcal", "protein", "karb.", "yağ"]
        for k in 0..<4 {
            let b = Ui.col()
            b.setGravity(Gravity.CENTER)
            b.setBackground(Ui.bg(Ui.TILE, 0, 14))
            b.setPadding(0, Ui.dp(8), 0, Ui.dp(8))
            let v = Ui.text("", 15, Ui.TEXT, true)
            val.append(v)
            b.addView(v)
            b.addView(Ui.text(lab[k], 11, Ui.SUB, false))
            let gl = GridLayout.LayoutParams(GridLayout.spec(0), GridLayout.spec(k, 1))
            gl.width = 0
            gl.setMargins(Ui.dp(3), 0, Ui.dp(3), 0)
            g.addView(b, gl)
        }
        let upd: () -> Void = {
            let f = Float(x) / 10
            val[0].setText(String(jround(CGFloat(Float(Food.KC[i]) * f))))
            val[1].setText(Food.fmt(CGFloat(Float(jround(CGFloat(Float(Food.PR[i]) * f * 10))) / 10)) + " g")
            val[2].setText(Food.fmt(CGFloat(Float(jround(CGFloat(Float(Food.CA[i]) * f * 10))) / 10)) + " g")
            val[3].setText(Food.fmt(CGFloat(Float(jround(CGFloat(Float(Food.FA[i]) * f * 10))) / 10)) + " g")
        }
        l.addView(g)
        l.addView(Recipes.sec("Porsiyon", nil))
        let pr = Ui.row()
        let po = ["½", "1", "1½", "2"]
        let xv = [5, 10, 15, 20]
        var pb: [TextView] = []
        for k in 0..<4 {
            let c = Recipes.chip(po[k], k == 1)
            c.setGravity(Gravity.CENTER)
            pb.append(c)
        }
        for k in 0..<4 {
            let kk = k
            pb[k].setOnClickListener { x = xv[kk]; for j in 0..<4 { Recipes.paintChip(pb[j], j == kk) }; upd() }
            pr.addView(pb[k], a.wlp(k))
        }
        l.addView(pr)
        l.addView(Recipes.sec("Öğün", nil))
        let mr = Ui.row()
        var mb: [TextView] = []
        for k in 0..<4 {
            let c = Recipes.chip(Food.MEAL[k], k == meal)
            c.setGravity(Gravity.CENTER)
            c.setTextSize(12)
            c.setPadding(Ui.dp(2), Ui.dp(8), Ui.dp(2), Ui.dp(8))
            mb.append(c)
        }
        for k in 0..<4 {
            let kk = k
            mb[k].setOnClickListener { meal = kk; for j in 0..<4 { Recipes.paintChip(mb[j], j == kk) } }
            mr.addView(mb[k], a.wlp(k))
        }
        l.addView(mr)
        let bt = Ui.row()
        bt.setPadding(0, Ui.dp(16), 0, 0)
        if Recipe.has(Food.N[i]) { bt.addView(Ui.btn("📖 Tarif", { Recipes.detail(a, i) }), a.wlp(0)) }
        bt.addView(Ui.primary("＋ Ekle", {
            Food.add(i, x, meal)
            a.toast(Food.N[i] + " → " + Food.MEAL[meal] + " · \(jround(CGFloat(Float(Food.KC[i]) * Float(x) / 10))) kcal")
            after?()
            d?.dismiss()
        }), a.wlp(bt.getChildCount()))
        l.addView(bt)
        upd()
        let dd = Sheet.sheet(a, sv)
        d = dd
        dd.show()
    }
}

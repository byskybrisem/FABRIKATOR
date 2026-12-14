import UIKit

/// Search.java: uygulama geneli arama (yemek, tarif, egzersiz, alışkanlık, sayfa/ayar ve koç bilgileri).
/// Java'daki Object[][] satırları (ikon, ad, Runnable) → demet. Dialog[] tutucu → yakalanan `var d`.
enum Search {
    static func pages(_ a: MainActivity) -> [(String, String, () -> Void)] {
        return [
            ("🏠", "Ana sayfa", { a.go(0) }),
            ("🐾", "Pet · dostum, oda, ortam", { a.go(1) }),
            ("🎮", "Oyunlar", { a.go(2) }),
            ("📋", "Görevler", { a.qtab = 0; a.go(3) }),
            ("📊", "İstatistik", { a.qtab = 1; a.go(3) }),
            ("🛍", "Mağaza", { a.go(4) }),
            ("⚙", "Ayarlar · tema, bildirim", { a.go(5) }),
            ("🏝", "Ada ayarları · animasyon", { a.stab = 1; a.go(5) }),
            ("🏋", "Spor · antrenman", { Pages.stab = 0; a.go(Pages.SPORT) }),
            ("🎯", "Hedef programı · kilo planı", { Pages.stab = 3; a.go(Pages.SPORT) }),
            ("📐", "Doğru form", { Pages.stab = 1; a.go(Pages.SPORT) }),
            ("🥗", "Beslenme · kalori, su, menü", { Pages.stab = 2; a.go(Pages.SPORT) }),
            ("🍽", "Yemek ekle", { FoodUi.open(a) }),
            ("📖", "Tarifler", { Recipes.open(a, nil) }),
            ("💬", "Asistan · koç sohbet", { a.go(Pages.ASSIST) }),
            ("👤", "Profil · rozetler", { a.go(Pages.PROFILE) }),
            ("✅", "Alışkanlıklar · seri", { Habit.manage(a) }),
            ("📅", "Haftalık özet", { Habit.week(a) }),
            ("🗓", "Haftalık değerlendirme", { Weekly.review(a) }),
            ("🧠", "Koç hafızası · ton", { Mind.manage(a) }),
            ("📏", "Ölçüler · bel kalça", { Measure.measure(a) }),
            ("📸", "İlerleme fotoğrafları", { Measure.photos(a) }),
            ("🛒", "Market listesi", { Grocery.open(a) }),
            ("📷", "Fotoğrafla yemek ekle", { MealPhoto.pick(a) }),
            ("❤️", "Health Connect · adım uyku", { Health.connect(a) }),
            ("⚖️", "Tartıl · kilo gir", { Program.weigh(a) }),
            ("📷", "Fotoğraftan piksel dost", { PetPhoto.pick(a) }),
            ("🎯", "Amacımı değiştir", { Onboard.show(a) }),
        ]
    }

    static func open(_ a: MainActivity) {
        let root = Ui.col()
        root.setPadding(0, Ui.dp(8), 0, 0)
        Ui.edge(root)
        var d: Dialog? = nil
        let head = Ui.row()
        head.setPadding(Ui.dp(14), Ui.dp(8), Ui.dp(12), Ui.dp(4))
        let q = EditText()
        q.setHint("🔍  Ara: yemek, tarif, egzersiz, ayar…")
        q.setSingleLine(true)
        Onboard.style(q)
        head.addView(q, LinearLayout.LayoutParams(0, -2, 1))
        let xl = LinearLayout.LayoutParams(-2, -2)
        xl.leftMargin = Ui.dp(8)
        head.addView(Ui.btn("✕", { d?.dismiss() }), xl)
        root.addView(head)
        let sv = ScrollView()
        let list = Ui.col()
        list.setPadding(Ui.dp(14), 0, Ui.dp(14), Ui.dp(24))
        sv.addView(list)
        root.addView(sv, LinearLayout.LayoutParams(-1, 0, 1))
        let fill: () -> Void = {
            list.removeAllViews()
            let raw = q.getText()
            let s = Food.norm(pgTrim(raw))
            if s.isEmpty {
                Search.sec(a, list, "Hızlı erişim")
                for p in Search.pages(a) { Search.item(a, list, p.0, p.1, nil, { d?.dismiss(); p.2() }) }
                return
            }
            var n = 0
            var pg: [(String, String, () -> Void)] = []
            for p in Search.pages(a) where Food.norm(p.1).contains(s) { pg.append(p) }
            if !pg.isEmpty {
                Search.sec(a, list, "Sayfalar")
                for p in pg { Search.item(a, list, p.0, p.1, nil, { d?.dismiss(); p.2() }); n += 1 }
            }
            var ex: [Int] = []
            for i in 0..<Sport.NAME.count where Food.norm(Sport.NAME[i]).contains(s) { ex.append(i) }
            if !ex.isEmpty {
                Search.sec(a, list, "Egzersizler")
                for i in ex {
                    let sub: String? = FormArt.has(i) ? "Doğru form ve kamera kontrolü" : nil
                    Search.item(a, list, Sport.ICON[i], Sport.NAME[i], sub, { d?.dismiss(); Pages.formSel = i; Pages.stab = 1; a.go(Pages.SPORT) })
                    n += 1
                }
            }
            var rc: [Int] = [], fd: [Int] = []
            for i in Food.search(s) {
                if Recipe.has(Food.N[i]) { rc.append(i) }
                fd.append(i)
            }
            if !rc.isEmpty {
                Search.sec(a, list, "Tarifler")
                for i in rc {
                    if n > 60 { break }
                    let m0: String = Recipe.M[Food.N[i]]?.first ?? ""
                    Search.item(a, list, FoodUi.emo(i), Food.N[i], "📖 Tarif · " + m0, { Recipes.detail(a, i) })
                    n += 1
                }
            }
            if !fd.isEmpty {
                Search.sec(a, list, "Yemekler")
                for i in fd {
                    if n > 80 { break }
                    let sub = "\(Food.POR[i]) · \(jround(Food.KC[i])) kcal · P \(Food.fmt(Food.PR[i])) g"
                    Search.item(a, list, FoodUi.emo(i), Food.N[i], sub, {
                        let h = Calendar.current.component(.hour, from: Date())
                        FoodUi.detail(a, i, h < 11 ? 0 : h < 16 ? 1 : h < 22 ? 2 : 3, nil)
                    })
                    n += 1
                }
            }
            var hb: [[String]] = []
            for t in Habit.T {
                let h = Habit.f(t)
                if Food.norm(h[1] + " " + h[2]).contains(s) { hb.append(h) }
            }
            if !hb.isEmpty {
                Search.sec(a, list, "Alışkanlıklar")
                for h in hb { Search.item(a, list, h[0], h[1], "Küçük sürüm: " + h[2], { d?.dismiss(); Habit.manage(a) }); n += 1 }
            }
            if s.count >= 3 {
                let kb = Kb.find(raw, 3)
                if !kb.isEmpty {
                    Search.sec(a, list, "Koç bilgisi")
                    for k in kb {
                        let t = Ui.text("💡 " + k, 13.5, Ui.TEXT, false)
                        t.setBackground(Ui.bg2(Ui.CARD, Ui.LINE, 14, 1))
                        t.setPadding(Ui.dp(12), Ui.dp(10), Ui.dp(12), Ui.dp(10))
                        let l = LinearLayout.LayoutParams(-1, -2)
                        l.topMargin = Ui.dp(6)
                        list.addView(t, l)
                        n += 1
                    }
                }
            }
            if n == 0 {
                let e = Ui.text("Sonuç yok. Asistan'a sormayı dene.", 14, Ui.SUB, false)
                e.setPadding(0, Ui.dp(20), 0, 0)
                list.addView(e)
                Search.item(a, list, "💬", "Asistan'a sor: " + q.getText(), nil, { d?.dismiss(); Pages.pendingQ = q.getText(); a.go(Pages.ASSIST) })
            }
        }
        q.addTextChangedListener(SimpleTextWatcher { _ in fill() })
        fill()
        let dlg = Sheet.full(a, root)
        d = dlg
        dlg.show()
        q.requestFocus()
        if let w = dlg.getWindow() {
            w.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_VISIBLE | WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)
        }
    }

    static func sec(_ a: MainActivity, _ l: LinearLayout, _ t: String) {
        let h = Ui.text(t, 13, Ui.SUB, true)
        h.setPadding(Ui.dp(4), Ui.dp(14), 0, Ui.dp(4))
        l.addView(h)
    }

    static func item(_ a: MainActivity, _ l: LinearLayout, _ ic: String, _ t: String, _ sub: String?, _ r: @escaping () -> Void) {
        let c = Ui.row()
        c.setBackground(Ui.bg2(Ui.CARD, Ui.LINE, 16, 1.5))
        c.setPadding(Ui.dp(12), Ui.dp(10), Ui.dp(12), Ui.dp(10))
        c.addView(Ui.text(ic, 22, Ui.TEXT, false), LinearLayout.LayoutParams(Ui.dp(36), -2))
        let x = Ui.col()
        x.addView(Ui.text(t, 15, Ui.TEXT, true))
        if let sub = sub { x.addView(Ui.text(sub, 12, Ui.SUB, false)) }
        c.addView(x, LinearLayout.LayoutParams(0, -2, 1))
        c.addView(Ui.text("›", 22, Ui.MUTED, false))
        c.setOnClickListener { r() }
        c.setOnTouchListener(Ui.PRESS)
        let lp = LinearLayout.LayoutParams(-1, -2)
        lp.topMargin = Ui.dp(6)
        l.addView(c, lp)
    }
}

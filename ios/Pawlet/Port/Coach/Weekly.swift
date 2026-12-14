import UIKit

// Weekly.java: pazar haftalık değerlendirmesi (Lite) ve plato tespiti (Pro). Context düştü.
// Java `interface I{void on(int k);}` → `typealias I = (Int) -> Void`; boolean[] sel → Onboard.Ref<[Bool]>.

enum Weekly {
    static func sp() -> SharedPreferences { SharedPreferences.p }
    static func sunday() -> Bool { Calendar.current.component(.weekday, from: Date()) == 1 }
    static func monday() -> Bool { Calendar.current.component(.weekday, from: Date()) == 2 }
    /** değerlendirilen haftanın kimliği (pazartesi-pazar) */
    static func wid() -> Int {
        var d = Sport.day()
        if monday() { d -= 1 }
        return (d + 3) / 7
    }
    static func due() -> Bool { (sunday() || monday()) && !sp().getBoolean("rv_\(wid())", false) }
    /** son n gün içindeki tartı ortalaması [ortalama, adet] (from gün önce başlayarak) */
    static func avg(_ from: Int, _ n: Int) -> [CGFloat] {
        let d = Sport.day()
        var s: CGFloat = 0
        var k = 0
        for i in from..<(from + n) { let w = sp().getFloat("w_\(d - i)", -1); if w > 0 { s += w; k += 1 } }
        return [k == 0 ? 0 : s / CGFloat(k), CGFloat(k)]
    }
    static func avgKcal() -> Int {
        let d = Sport.day()
        var s = 0, k = 0
        for i in 0..<7 { let v = sp().getInt("d_kcal_food_\(d - i)", 0); if v > 0 { s += v; k += 1 } }
        return k == 0 ? 0 : s / k
    }

    static func card(_ a: MainActivity) -> UIView {
        let c = Ui.col()
        c.setBackground(Ui.bg2(Ui.CARD, Ui.ACC, 20, 2))
        c.setPadding(Ui.dp(16), Ui.dp(14), Ui.dp(16), Ui.dp(14))
        c.addView(Ui.text("🗓 Haftalık değerlendirme", 17, Ui.TEXT, true))
        c.addView(Pages.line(a, Habit.coachName() + " haftanı seninle birlikte gözden geçirmek istiyor. 2 dakika sürer.", 13, Ui.SUB, false))
        let lp = LinearLayout.LayoutParams(-1, -2)
        lp.topMargin = Ui.dp(10)
        c.addView(Ui.primary("Başlayalım", { review(a) }), lp)
        return c
    }

    static func summary() -> String {
        var b = ""
        let d0 = Sport.day()
        var hd = 0, ht = 0
        for h in Habit.list() { for i in 0..<7 { ht += 1; if Habit.done(h, d0 - i) { hd += 1 } } }
        if ht > 0 { b += "Alışkanlıklar: \(hd)/\(ht) gün tamam. " }
        b += "Spor: \(Sport.week()) dk. "
        let w1 = avg(0, 7), w0 = avg(7, 7)
        if w1[1] > 0 && w0[1] > 0 {
            let df = w1[0] - w0[0]
            b += "Kilo ortalaması: " + Food.fmt(CGFloat(jround(w1[0] * 10)) / 10) + " kg (" + (df > 0 ? "+" : "") + Food.fmt(CGFloat(jround(df * 10)) / 10) + "). "
        }
        let k = avgKcal()
        if k > 0 { b += "Ortalama \(k) kcal/gün kaydettin. " }
        let st = Health.avgSteps()
        if st > 0 { b += "Günde ortalama \(st) adım. " }
        let sl = Health.avgSleep()
        if sl > 0 { b += "Ortalama uyku " + Food.fmt(CGFloat(jround(sl * 10)) / 10) + " saat. " }
        return pgTrim(b)
    }

    static let GOOD = ["Düzenli kaldım", "Daha iyi beslendim", "Daha çok hareket ettim", "Daha iyi uyudum", "Kendime iyi davrandım"]
    static let HARD = ["Zaman", "Yorgunluk", "Motivasyon", "Yemek düzeni", "Sosyal ortam", "Ağrı/sakatlık", "Stres"]
    static let NEXT = ["Aynen devam", "Biraz artıralım", "Kolaylaştıralım"]
    static func review(_ a: MainActivity) {
        let tr = Locale(identifier: "tr")
        let l = Ui.col()
        l.setPadding(Ui.dp(18), Ui.dp(4), Ui.dp(18), Ui.dp(18))
        let sv = ScrollView()
        sv.addView(l)
        var dg: Dialog? = nil
        l.addView(Ui.text("🗓 Haftan nasıl geçti?", 21, Ui.TEXT, true))
        let sm = summary()
        l.addView(Habit.pad(Ui.text(sm, 13.5, Ui.SUB, false)))
        let g = Onboard.Ref(-1), n = Onboard.Ref(0)
        let hard = Onboard.Ref([Bool](repeating: false, count: HARD.count))
        l.addView(Habit.pad(Ui.text("1. Bu hafta en çok ne iyi gitti?", 15, Ui.TEXT, true)))
        l.addView(chips(a, GOOD, { k in g.v = k }, false, nil))
        l.addView(Habit.pad(Ui.text("2. Seni ne zorladı? (birden çok seçebilirsin)", 15, Ui.TEXT, true)))
        l.addView(chips(a, HARD, nil, true, hard))
        l.addView(Habit.pad(Ui.text("3. Gelecek hafta için planı nasıl ayarlayalım?", 15, Ui.TEXT, true)))
        l.addView(chips(a, NEXT, { k in n.v = k }, false, nil))
        let bl = LinearLayout.LayoutParams(-1, -2)
        bl.topMargin = Ui.dp(14)
        l.addView(Ui.primary("Bitir", {
            var hs: [String] = []
            for i in 0..<HARD.count where hard.v[i] {
                hs.append(HARD[i])
                Mind.add("Engel (\(hs.count). hafta notu): " + HARD[i].lowercased(with: tr))
            }
            let adj = apply(a, n.v)
            sp().edit().putBoolean("rv_\(wid())", true).apply()
            Needs.addXp(15)
            Coins.add(20)
            dg?.dismiss()
            let base = (g.v >= 0 ? "\"" + GOOD[g.v] + "\" demen çok değerli; bunu sen başardın. " : "Bu haftayı gözden geçirdiğin için teşekkürler. ")
                + (hs.isEmpty ? "" : hs.joined(separator: ", ").lowercased(with: tr) + " zorladı; bu çok normal, plana bunu da kattım. ") + adj
            if Llm.ready() && Llm.supported() {
                a.toast("Koç düşünüyor…")
                Llm.ask(Pages.context() + " Haftalık özet: " + sm + " İyi giden: " + (g.v >= 0 ? GOOD[g.v] : "-") + ". Zorlayan: " + hs.joined(separator: ", ") + ". Karar: " + NEXT[n.v] + ". " + adj,
                        "Haftamı kısaca değerlendir, beni takdir et ve gelecek hafta için tek bir küçük adım öner.", { r in
                    let s: String? = pgOpt(r)
                    _ = Sheet().setTitle("🐾 " + Habit.coachName()).setMessage(s ?? base).setPositiveButton("Tamam", nil).show()
                })
            } else {
                _ = Sheet().setTitle("🐾 " + Habit.coachName()).setMessage(base + "\n\n+15 XP, +20 altın").setPositiveButton("Tamam", nil).show()
            }
            a.render()
        }), bl)
        dg = Sheet.sheet(a, sv)
        dg?.show()
    }
    static func apply(_ a: MainActivity, _ n: Int) -> String {
        let ps = Program.sp()
        if n == 1 {
            if Program.active() && Program.pace() < 2 { ps.edit().putInt("pg_pace", Program.pace() + 1).apply() }
            return "Gelecek hafta biraz artırıyoruz" + (Program.active() ? ": program temposu bir kademe yükseldi." : ": alışkanlıklarına birkaç dakika ekleyebilirsin.")
        }
        if n == 2 {
            if Program.active() && Program.pace() > 0 { ps.edit().putInt("pg_pace", Program.pace() - 1).apply() }
            return "Gelecek hafta kolaylaştırıyoruz" + (Program.active() ? ": tempo bir kademe yavaşladı." : "; alışkanlıklarının küçük sürümünü yapman yeterli.") + " Yavaş ama sürekli en sağlam yol."
        }
        return "Aynen devam ediyoruz, bu tempo sana uyuyor."
    }
    typealias I = (Int) -> Void
    static func chips(_ a: MainActivity, _ o: [String], _ on: I?, _ multi: Bool, _ sel: Onboard.Ref<[Bool]>?) -> UIView {
        let col = Ui.col()
        var t: [TextView] = []
        var row = Ui.row()
        for i in 0..<o.count {
            if i % 2 == 0 { row = Ui.row(); col.addView(row) }
            let k = i
            let c = Recipes.chip(o[i], false)
            c.setGravity(Gravity.CENTER)
            c.setTextSize(12.5)
            c.setOnClickListener {
                if multi {
                    if let sel = sel { sel.v[k] = !sel.v[k]; Recipes.paintChip(t[k], sel.v[k]) }
                } else {
                    for j in 0..<t.count { Recipes.paintChip(t[j], j == k) }
                    on?(k)
                }
            }
            t.append(c)
            let lp = LinearLayout.LayoutParams(0, -2, 1)
            lp.setMargins(Ui.dp(3), Ui.dp(3), Ui.dp(3), Ui.dp(3))
            row.addView(c, lp)
        }
        if o.count % 2 == 1 { row.addView(View(), LinearLayout.LayoutParams(0, 1, 1)) }
        return col
    }

    // ---------- plato (Pro)
    /** kilo verme programında 2-3 haftadır ortalama kilo değişmiyorsa true */
    static func plateau() -> Bool {
        if !Program.active() || !Program.loss() { return false }
        if Sport.day() - Program.sp().getLong("pg_day", Sport.day()) < 14 { return false }
        let now = avg(0, 7), old = avg(14, 7)
        return now[1] >= 2 && old[1] >= 2 && old[0] - now[0] < 0.2
    }
    static func adj() -> Int { Program.sp().getInt("pg_adj", 0) }
    static func card(_ a: MainActivity, _ into: LinearLayout) {
        if !plateau() { return }
        let c = Ui.card("📉 Plato fark edildi")
        if !Tier.at(1) {
            c.addView(Pages.line(a, "Son 2-3 haftada kilon pek değişmemiş. Pawlet Pro planını buna göre otomatik uyarlar.", 13, Ui.SUB, false))
            c.addView(Ui.btn("🔒 Pro ile uyarla", { Tier.need(a, 1, "Plato tespiti ve plan uyarlaması") }))
            into.addView(c, Pages.cardLp())
            return
        }
        c.addView(Pages.line(a, "Son 2-3 haftada ortalama kilon neredeyse aynı. Bu çok normal: vücut uyum sağlar, su tutulumu da tartıyı oynatır. Şunlardan birini seçelim:", 13.5, Ui.TEXT, false))
        let kc = Program.kcal()
        let canCut = kc - 100 >= Program.floor(Program.cur())
        if canCut {
            c.addView(Ui.btn("🍽 Günlük kaloriyi 100 kcal azalt", {
                Program.sp().edit().putInt("pg_adj", adj() - 100).putLong("pg_day", Sport.day()).apply()
                a.toast("Plan güncellendi: günde 100 kcal daha az")
                a.render()
            }))
        }
        c.addView(Ui.btn("🚶 Günde +2.000 adım ekle", {
            Mind.add("Plan: plato için günlük adım hedefi +2000")
            Program.sp().edit().putLong("pg_day", Sport.day()).apply()
            a.toast("Adım hedefin 2.000 arttı")
            a.render()
        }))
        c.addView(Ui.btn("💪 Haftaya 1 kuvvet antrenmanı ekle", {
            Mind.add("Plan: plato için haftaya bir kuvvet antrenmanı eklendi")
            Program.sp().edit().putLong("pg_day", Sport.day()).apply()
            a.toast("Programa kuvvet günü eklendi")
            a.render()
        }))
        c.addView(Pages.line(a, "İpucu: bir hafta boyunca yediklerini tam kaydetmek, gizli kaloriyi bulmanın en kolay yolu.", 12, Ui.MUTED, false))
        into.addView(c, Pages.cardLp())
    }
}

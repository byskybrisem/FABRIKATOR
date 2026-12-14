import UIKit

// Pages.java: Spor, Asistan ve Profil sekmeleri. Tamamen çevrimdışı.
// Notlar: Java `in` yerel adı Swift anahtar sözcüğü → `inp`. Java'daki ArrayList<String[]> sohbet satırları
// sonradan (asenkron) değiştirildiği için başvuru türü `Pages.Msg` ile tutulur. Billing.get (reklam/satın alma) atlandı.

// MARK: - ortak yardımcılar (Pages/Home/Search)

/// Java'da null olabilen dönüşleri her iki Swift imzasında (T ya da T?) güvenle açmak için.
func pgOpt<T>(_ x: T?) -> T? { x }

/// MainActivity.live listesine canlı güncelleme ekler (Java `a.live.add(()->...)`).
func pgLive(_ a: MainActivity, _ f: @escaping () -> Void) { a.live.append(Runnable(f)) }

/// Java String.trim()
func pgTrim(_ s: String) -> String { s.trimmingCharacters(in: .whitespacesAndNewlines) }

/// Java float → String (ör. 2.45f → "2.45")
func pgF(_ v: Float) -> String { "\(v)" }

/// Java File.length()
func pgLen(_ f: URL) -> Int {
    guard let at = try? FileManager.default.attributesOfItem(atPath: f.path) else { return 0 }
    return (at[.size] as? NSNumber)?.intValue ?? 0
}
func pgLen(_ path: String) -> Int { pgLen(URL(fileURLWithPath: path)) }

private var pgReCache: [String: NSRegularExpression] = [:]
/// Java String.matches(re): tüm dizge eşleşmeli.
func pgM(_ s: String, _ re: String) -> Bool {
    let r: NSRegularExpression
    if let c = pgReCache[re] { r = c } else {
        guard let n = try? NSRegularExpression(pattern: "\\A(?:" + re + ")\\z") else { return false }
        pgReCache[re] = n
        r = n
    }
    return r.firstMatch(in: s, range: NSRange(s.startIndex..., in: s)) != nil
}

enum Pages {
    static let SPORT = 6, ASSIST = 7, PROFILE = 8

    /// Java String[] sohbet satırı (0: "u"/"a", 1: metin); yerinde değiştirilebilir.
    final class Msg {
        var v: [String]
        init(_ v: [String]) { self.v = v }
    }

    static func line(_ a: MainActivity, _ s: String, _ sz: CGFloat, _ col: Int, _ b: Bool) -> TextView {
        let t = Ui.text(s, sz, col, b)
        t.setPadding(0, Ui.dp(4), 0, Ui.dp(4))
        return t
    }
    static func cardLp() -> LinearLayout.LayoutParams {
        let lp = LinearLayout.LayoutParams(-1, -2)
        lp.setMargins(Ui.dp(16), Ui.dp(8), Ui.dp(16), Ui.dp(4))
        return lp
    }

    // MARK: ---------- SPOR ----------
    static var stab = 0

    static func sport(_ a: MainActivity) {
        a.header("Spor", "Hedefine göre antrenman ve beslenme")
        let segSel = stab == 0 ? 0 : stab == 3 ? 1 : stab == 1 ? 2 : 3
        a.page.addView(a.seg(["🏋 Spor", "🎯 Program", "📐 Form", "🥗 Beslenme"], segSel, { k in
            Pages.stab = k == 0 ? 0 : k == 1 ? 3 : k == 2 ? 1 : 2
            a.render()
        }))
        if stab == 2 { diet(a); return }
        if stab == 1 { formTab(a); return }
        if stab == 3 { Program.page(a); return }
        Health.card(a, a.page)
        if Sport.active >= 0 {
            let i = Sport.active
            let c = Ui.card("Aktif antrenman")
            c.addView(line(a, Sport.ICON[i] + "  " + Sport.NAME[i], 20, Ui.TEXT, true))
            let g = Kb.goal(i)
            let gs = g < 0 ? "" : Kb.GOAL_I[g] + " " + Kb.GOAL[g] + " · "
            c.addView(line(a, gs + "Plan: " + Kb.plan(i, g), 13, Ui.SUB, false))
            if Sport.REPS[i] {
                let gg = g < 0 ? 4 : g
                let st = line(a, "", 13, Ui.ACC, true)
                c.addView(st)
                pgLive(a) {
                    let per = Kb.REPS[gg], done = min(Kb.SETS[gg], Sport.reps / per)
                    st.setText(done >= Kb.SETS[gg] ? "✓ Plan tamamlandı!" : "Set \(done + 1)/\(Kb.SETS[gg]) · \(Sport.reps % per)/\(per) tekrar")
                }
            }
            let time = line(a, "0:00", 40, Ui.ACC, true)
            time.setGravity(Gravity.CENTER)
            c.addView(time)
            let reps = line(a, "", 16, Ui.SUB, false)
            reps.setGravity(Gravity.CENTER)
            c.addView(reps)
            pgLive(a) {
                time.setText(Sport.fmt(Sport.elapsed()) + (Sport.paused ? "  (duraklatıldı)" : ""))
                reps.setText(Sport.REPS[i] ? "\(Sport.reps) tekrar" : "")
            }
            if Sport.REPS[i] {
                let plus = Ui.primary("+1 tekrar", { Sport.rep(); reps.setText("\(Sport.reps) tekrar") })
                let pl = LinearLayout.LayoutParams(-1, Ui.dp(64))
                pl.topMargin = Ui.dp(8)
                c.addView(plus, pl)
            }
            if FormArt.has(i) {
                let fl = LinearLayout.LayoutParams(-1, -2)
                fl.topMargin = Ui.dp(8)
                c.addView(Ui.btn("📐 Doğru formu gör", { FormArt.show(i) }), fl)
            }
            if Body.camera(i) {
                let cl = LinearLayout.LayoutParams(-1, -2)
                cl.topMargin = Ui.dp(8)
                c.addView(Ui.primary("📷 Kamerayla analiz et", { Pages.camera(a, i) }), cl)
            }
            let r = Ui.row()
            r.setPadding(0, Ui.dp(10), 0, 0)
            r.addView(Ui.btn(Sport.paused ? "Devam" : "Duraklat", { Sport.togglePause(); a.render() }), a.wlp(0))
            r.addView(Ui.btn("Bitir", { Sport.finish(); a.toast("Antrenman kaydedildi"); a.render() }), a.wlp(1))
            c.addView(r)
            a.page.addView(c, cardLp())
        }
        let sum = Ui.card("Bu hafta")
        sum.addView(line(a, "\(Sport.week()) dakika antrenman", 16, Ui.TEXT, true))
        let last: String? = pgOpt(Sport.last())
        sum.addView(line(a, last == nil ? "Henüz antrenman yok" : "Son: " + (last ?? ""), 13, Ui.SUB, false))
        sum.addView(bars(a))
        a.page.addView(sum, cardLp())
        let list = Ui.card("Branşlar")
        for r0 in stride(from: 0, to: Sport.NAME.count, by: 2) {
            let r = Ui.row()
            r.setPadding(0, Ui.dp(4), 0, Ui.dp(4))
            var j = 0
            while j < 2 && r0 + j < Sport.NAME.count {
                let k = r0 + j
                let b = Ui.btn(Sport.ICON[k] + " " + Sport.NAME[k], {
                    if Sport.active >= 0 && Sport.active != k { a.toast("Önce aktif antrenmanı bitir"); return }
                    if Sport.active < 0 {
                        if Kb.goal(k) < 0 {
                            Pages.askGoal(a, k, { Sport.start(k); a.render(); a.scroll.scrollTo(0, 0) })
                        } else {
                            Sport.start(k)
                        }
                    }
                    a.render()
                    a.scroll.scrollTo(0, 0)
                })
                if k == Sport.active { Ui.sel(b, true) }
                r.addView(b, a.wlp(j))
                j += 1
            }
            list.addView(r)
        }
        list.addView(line(a, "Kamera analizi: Basketbol, Futbol, Bisiklet ve Yürüyüş dışındaki tüm branşlar. Top ve raket gibi nesneler takip edilmez.", 12, Ui.SUB, false))
        a.page.addView(list, cardLp())
        let md = Ui.card("Kamera modeli")
        let rd = PoseModel.ready()
        let mdTxt: String
        if rd {
            mdTxt = "İndirildi (\(pgLen(PoseModel.file()) / 1048576) MB) · çevrimdışı çalışır"
        } else {
            mdTxt = "İndirilmedi · " + PoseModel.SIZE + " · " + PoseModel.RAM + " (cihaz: " + pgF(Float(PoseModel.ramMb()) / 1024) + " GB)"
        }
        md.addView(line(a, mdTxt, 13, Ui.SUB, false))
        md.addView(line(a, "Kamera görüntüsü kaydedilmez, cihaz dışına çıkmaz.", 12, Ui.SUB, false))
        md.addView(Ui.btn(rd ? "Modeli sil" : "Modeli indir", {
            if PoseModel.ready() { PoseModel.delete(); a.render() } else { Pages.askModel(a, nil) }
        }))
        a.page.addView(md, cardLp())
    }

    /// branş ilk seçildiğinde amacı sorar; plan buna göre şekillenir
    static func askGoal(_ a: MainActivity, _ ex: Int, _ then: (() -> Void)?) {
        var it: [String] = []
        for i in 0..<Kb.GOAL.count { it.append(Kb.GOAL_I[i] + "  " + Kb.GOAL[i]) }
        Sheet().setTitle(Sport.NAME[ex] + " · Amacın ne?").setItems(it, { _, w in
            Kb.setGoal(ex, w)
            a.toast(Kb.PLAN_T[w])
            Coach.say(Kb.GOAL[w] + " için planın hazır.", Voice.MOTIVE)
            then?()
        }).setNegativeButton("Vazgeç", nil).show()
    }

    static func askModel(_ a: MainActivity, _ then: (() -> Void)?) {
        Sheet().setTitle("Kamera modeli indirilsin mi?")
            .setMessage("Vücut takibi için MediaPipe Pose modeli (" + PoseModel.SIZE + ") bir kez indirilir, sonra internetsiz çalışır. " + PoseModel.RAM + ".")
            .setPositiveButton("İndir", { _, _ in
                a.toast("İndiriliyor…")
                PoseModel.download({ err in
                    if let e = pgOpt(err) { a.toast("İndirilemedi: " + e) } else { a.toast("Model hazır"); then?() }
                    a.render()
                })
            })
            .setNegativeButton("Vazgeç", nil).show()
    }

    static func camera(_ a: MainActivity, _ ex: Int) {
        if !Tier.allow("cam") { Tier.limit(a, "cam"); return }
        let go: () -> Void = { a.startActivity(Intent(CameraActivity.self).putExtra("ex", ex)) }
        if PoseModel.ready() { go() } else { askModel(a, go) }
    }

    // MARK: ---------- BESLENME ----------
    static func diet(_ a: MainActivity) {
        let sp: SharedPreferences = a.sp
        let pr = Ui.card("Profil")
        let lab = ["Yaş", "Boy (cm)", "Kilo (kg)"], key = ["d_age", "d_cm", "d_kg"]
        let def = [25, 170, 70]
        for i in 0..<3 {
            let r = Ui.row()
            r.setPadding(0, Ui.dp(2), 0, Ui.dp(2))
            r.addView(Ui.text(lab[i], 14, Ui.TEXT, false), LinearLayout.LayoutParams(0, -2, 1))
            let e = EditText()
            e.setInputType(InputType.TYPE_CLASS_NUMBER)
            e.setTextColor(Ui.TEXT)
            e.setHintTextColor(Ui.SUB)
            e.setHint("\(def[i])")
            e.setGravity(Gravity.END)
            let v = sp.getInt(key[i], 0)
            if v > 0 { e.setText("\(v)") }
            let kk = key[i]
            e.addTextChangedListener(SimpleTextWatcher { s in
                if let n = Int(s), n > 0 && n < 300 { sp.edit().putInt(kk, n).apply() }
            })
            r.addView(e, LinearLayout.LayoutParams(Ui.dp(110), -2))
            pr.addView(r)
        }
        pr.addView(a.seg(["Erkek", "Kadın"], sp.getBoolean("d_male", true) ? 0 : 1, { k in
            sp.edit().putBoolean("d_male", k == 0).apply()
            a.render()
        }))
        pr.addView(line(a, "Aktivite", 13, Ui.SUB, false))
        pr.addView(a.seg(["Az", "Hafif", "Orta", "Yoğun", "Sporcu"], sp.getInt("d_act", 2), { k in
            sp.edit().putInt("d_act", k).apply()
            a.render()
        }))
        pr.addView(line(a, "Amaç", 13, Ui.SUB, false))
        pr.addView(a.seg(["Ver", "Kas", "Kond.", "Esnek", "Sağlık"], Diet.goal(), { k in
            if Program.active() {
                Sheet().setTitle("Hedef programın açık")
                    .setMessage("Kalori ve protein şu an kilo programından geliyor. Programı kapatıp \"" + Kb.GOAL[k] + "\" amacına geçelim mi? Tartı kayıtların silinmez.")
                    .setPositiveButton("Programı kapat ve geç", { _, _ in
                        Program.sp().edit().remove("pg_target").remove("pg_start").remove("pg_day").remove("pg_adj").apply()
                        sp.edit().putInt("d_goal", k).apply()
                        Kb.setGoal(0, k)
                        a.render()
                    }).setNegativeButton("Vazgeç", nil).show()
                return
            }
            sp.edit().putInt("d_goal", k).apply()
            Kb.setGoal(0, k)
            a.render()
        }))
        if Program.active() { pr.addView(line(a, "Hedef programın açık: kalori ve protein programdan geliyor.", 12, Ui.MUTED, false)) }
        pr.addView(Ui.primary("Hesapla", { a.render() }))
        a.page.addView(pr, cardLp())
        if !Diet.has() { a.page.addView(Ui.card("Kilonu girip Hesapla'ya bas"), cardLp()); return }
        let rc = Ui.card("Günlük hedef · " + Kb.GOAL[Diet.goal()])
        rc.addView(line(a, "\(Diet.target()) kcal", 26, Ui.ACC, true))
        rc.addView(line(a, "Protein \(Diet.protein()) g · Karbonhidrat \(Diet.carb()) g · Yağ \(Diet.fat()) g", 14, Ui.TEXT, false))
        rc.addView(line(a, "Bazal: \(Diet.bmr()) kcal · Günlük harcama: \(Diet.tdee()) kcal · VKİ " + Diet.bmi(), 12.5, Ui.SUB, false))
        rc.addView(line(a, "Mifflin-St Jeor formülü; tahmindir, tıbbi tavsiye değildir.", 11.5, Ui.SUB, false))
        a.page.addView(rc, cardLp())
        let t = Ui.card("Bugün")
        let eat = Diet.eaten(), tg = Diet.target()
        let ft: [CGFloat] = Food.totals()
        let over = eat > tg ? "(hedefi \(eat - tg) kcal aştın)" : "(\(tg - eat) kaldı)"
        t.addView(line(a, "🍽 \(eat) / \(tg) kcal " + over, 15, eat > tg ? Ui.BAD : Ui.TEXT, true))
        t.addView(line(a, "Protein \(jround(ft[1]))/\(Diet.protein()) g · Karb \(jround(ft[2]))/\(Diet.carb()) g · Yağ \(jround(ft[3]))/\(Diet.fat()) g", 12.5, Ui.SUB, false))
        let lg: [[Int]] = Food.log()
        for m in 0..<4 {
            var head = false
            for j in 0..<lg.count {
                let e = lg[j]
                if e[2] != m { continue }
                if !head { t.addView(line(a, Food.MEAL[m], 13, Ui.ACC, true)); head = true }
                let idx = j
                let fr = Ui.row()
                let qty = e[1] == 10 ? "" : Food.fmt(CGFloat(e[1]) / 10) + "x "
                let kc = jround(Food.KC[e[0]] * CGFloat(e[1]) / 10)
                fr.addView(Ui.text(qty + Food.N[e[0]] + " · \(kc) kcal", 13, Ui.TEXT, false), LinearLayout.LayoutParams(0, -2, 1))
                let x = Ui.text("✕", 15, Ui.SUB, true)
                x.setPadding(Ui.dp(12), Ui.dp(4), Ui.dp(6), Ui.dp(4))
                x.setOnClickListener { Food.remove(idx); a.render() }
                fr.addView(x)
                t.addView(fr)
            }
        }
        let ar = Ui.row()
        ar.setPadding(0, Ui.dp(8), 0, 0)
        ar.addView(Ui.primary("+ Yemek ekle", { Pages.addFood(a) }), a.wlp(0))
        ar.addView(Ui.btn("Elle kcal", {
            let o = ["+100", "+250", "+500", "−100"]
            let q = [100, 250, 500, -100]
            Sheet().setItems(o, { _, w in Diet.addKcal(q[w]); a.render() }).show()
        }), a.wlp(1))
        t.addView(ar)
        t.addView(line(a, "💧 \(Diet.glasses()) bardak · hedef ~\(Diet.waterMl() / 250) bardak (" + pgF(Float(Diet.waterMl()) / 1000) + " L)", 15, Ui.TEXT, true))
        let wr = Ui.row()
        wr.addView(Ui.btn("+1 bardak", { Diet.addGlass(1); a.render() }), a.wlp(0))
        wr.addView(Ui.btn("−1", { Diet.addGlass(-1); a.render() }), a.wlp(1))
        t.addView(wr)
        a.page.addView(t, cardLp())
        let pl = Ui.card("Önerilen günlük menü · " + Kb.GOAL[Diet.goal()])
        let pn: [[Int]] = Food.plan(Sport.day() * 7 + planShift)
        for m in 0..<4 {
            var b = ""
            for e in pn where e[2] == m {
                if !b.isEmpty { b += ", " }
                b += (e[1] == 10 ? "" : Food.fmt(CGFloat(e[1]) / 10) + "x ") + Food.N[e[0]]
            }
            if !b.isEmpty { pl.addView(line(a, Food.MEAL[m] + ": " + b, 13, Ui.TEXT, false)) }
        }
        pl.addView(line(a, "Toplam ~\(Food.planKcal(pn)) kcal · protein ~\(Food.planProtein(pn)) g (hedef \(tg) kcal, \(Diet.protein()) g)", 12.5, Ui.SUB, true))
        let pr2 = Ui.row()
        pr2.setPadding(0, Ui.dp(6), 0, 0)
        pr2.addView(Ui.btn("Başka öneri", { Pages.planShift += 1; a.render() }), a.wlp(0))
        pr2.addView(Ui.btn("🛒 Market" + (Tier.at(1) ? "" : " 🔒"), { Grocery.open(a) }), a.wlp(1))
        pl.addView(line(a, "📖 Menüdeki bir yemeğin tarifini görmek için \"Tarifler\"e dokun.", 11.5, Ui.SUB, false))
        let pr3 = Ui.row()
        pr3.addView(Ui.btn("📖 Tarifler", {
            var ids: [Int] = []
            for e in pn where !ids.contains(e[0]) { ids.append(e[0]) }
            Recipes.open(a, ids)
        }), a.wlp(0))
        pl.addView(pr3)
        pr2.addView(Ui.btn("Bugüne ekle", {
            for e in pn { Food.add(e[0], e[1], e[2]) }
            a.toast("Menü bugüne eklendi")
            a.render()
        }), a.wlp(1))
        pl.addView(pr2)
        pl.addView(line(a, "Değerler porsiyon başına yaklaşıktır (TürKomp/USDA ortalaması). Hastalık, hamilelik veya özel diyette diyetisyene danış.", 11.5, Ui.SUB, false))
        a.page.addView(pl, cardLp())
        let tp = Ui.card("Koç önerileri")
        let gq = ["kilo ver", "kas", "kondisyon", "esnek", "haftada"][Diet.goal()]
        for f in Kb.find(gq + " protein su", 3) { tp.addView(line(a, "• " + f, 13, Ui.TEXT, false)) }
        a.page.addView(tp, cardLp())
    }

    static var planShift = 0
    /// yemek arama ve ekleme penceresi
    static func addFood(_ a: MainActivity) { FoodUi.open(a) }
    static var formSel = 0

    /// Doğru form sekmesi: hareket seç, büyük animasyonlu çizim + ipuçları + sık hatalar
    static func formTab(_ a: MainActivity) {
        let c = Ui.card("Hareket seç")
        let hs = HorizontalScrollView()
        hs.setHorizontalScrollBarEnabled(false)
        let r = Ui.row()
        hs.addView(r)
        for i in 0..<Sport.NAME.count {
            if !FormArt.has(i) { continue }
            let k = i
            let t = Recipes.chip(Sport.ICON[i] + " " + Sport.NAME[i], i == formSel)
            t.setOnClickListener { Pages.formSel = k; a.render() }
            let l = LinearLayout.LayoutParams(-2, -2)
            l.setMargins(0, 0, Ui.dp(6), 0)
            r.addView(t, l)
        }
        c.addView(hs)
        a.page.addView(c)
        if !FormArt.has(formSel) { formSel = 0 }
        let fc = FormArt.card(formSel, nil)
        let fl = LinearLayout.LayoutParams(-1, -2)
        fl.setMargins(Ui.dp(14), Ui.dp(8), Ui.dp(14), Ui.dp(8))
        a.page.addView(fc, fl)
        if let er = pgOpt(FormArt.ERR[formSel]) {
            let e = Ui.card("Sık yapılan hatalar · ne olur?")
            let bd = pgOpt(FormArt.BAD[formSel])
            for i in 0..<er.count {
                let k = i
                let rw = Ui.col()
                rw.setPadding(Ui.dp(10), Ui.dp(8), Ui.dp(10), Ui.dp(8))
                rw.setBackground(Ui.bg(0x22EF5350, 0x44EF5350, 12))
                rw.addView(Ui.text("✗ " + er[i], 13.5, Ui.TEXT, true))
                if let bd = bd, i < bd.count {
                    rw.addView(Ui.text("⚠ " + bd[i].hurt + "  ·  göster ›", 12, 0xFFFF8A80, false))
                    rw.setOnClickListener { FormArt.showBad(Pages.formSel, k) }
                }
                let rl = LinearLayout.LayoutParams(-1, -2)
                rl.topMargin = Ui.dp(6)
                e.addView(rw, rl)
            }
            a.page.addView(e)
        }
        let b = Ui.row()
        b.setPadding(Ui.dp(14), Ui.dp(6), Ui.dp(14), 0)
        b.addView(Ui.primary("📷 Kamerayla formumu kontrol et", { Pages.camera(a, Pages.formSel) }), LinearLayout.LayoutParams(-1, -2))
        a.page.addView(b)
    }

    /// son 7 günün dakikaları, basit çubuklar
    static func bars(_ a: MainActivity) -> UIView {
        let r = Ui.row()
        r.setGravity(Gravity.BOTTOM)
        r.setPadding(0, Ui.dp(8), 0, 0)
        let d = Sport.day()
        var mx = 1
        var v = [Int](repeating: 0, count: 7)
        for i in 0..<7 { v[i] = Sport.minutesOn(d - 6 + i); mx = max(mx, v[i]) }
        let dn = ["Pz", "Pt", "Sa", "Ça", "Pe", "Cu", "Ct"]
        let cal = Calendar.current
        for i in 0..<7 {
            let col = Ui.col()
            col.setGravity(Gravity.CENTER_HORIZONTAL | Gravity.BOTTOM)
            let bar = View()
            bar.setBackground(Ui.bg(v[i] > 0 ? Ui.ACC : 0x22000000, 0, 6))
            let bh: CGFloat = 4 + 56 * CGFloat(v[i]) / CGFloat(mx)
            col.addView(bar, LinearLayout.LayoutParams(Ui.dp(14), Ui.dp(bh)))
            let date = Date(timeIntervalSince1970: Double((d - 6 + i) * 86400))
            let wd = cal.component(.weekday, from: date)
            col.addView(Ui.text(dn[wd - 1], 10, Ui.SUB, false))
            r.addView(col, LinearLayout.LayoutParams(0, -2, 1))
        }
        return r
    }

    // MARK: ---------- ASİSTAN (kural tabanlı, çevrimdışı) ----------
    static var chat: [Msg] = []

    static func tip() -> String {
        Needs.update()
        if Sport.active >= 0 { return "Antrenman sürüyor: " + Sport.NAME[Sport.active] + ". Bitirince kaydetmeyi unutma." }
        if Needs.food < 30 { return "Dostun acıkmış (tokluk %\(ji(Needs.food))). Pet sekmesinden besle." }
        if Needs.energy < 25 { return "Dostun yorgun. Biraz uyutmak iyi gelir." }
        if Needs.clean < 30 { return "Dostun kirlenmiş (temizlik %\(ji(Needs.clean))). Pet sekmesinden temizle." }
        if Needs.fun < 30 { return "Dostun sıkılmış. Kısa bir oyun oyna." }
        let q = 3 - Quests.doneCount()
        if q > 0 { return "Bugün \(q) görev kaldı. Birkaç dakikada bitirebilirsin." }
        let og: String? = pgOpt(Onboard.tip())
        if let o = og, Sport.day() % 2 == 0 { return o }
        if Sport.minutesOn(Sport.day()) == 0 { return "Bugün henüz hareket etmedin. 10 dakikalık bir antrenman nasıl?" }
        return og ?? "Her şey yolunda görünüyor. Harika gidiyorsun!"
    }

    static func answer(_ q: String) -> String {
        let tr = Locale(identifier: "tr")
        let s = q.lowercased(with: tr)
        Needs.update()
        if pgM(s, ".*(merhaba|selam|hey|naber|nasılsın|günaydın|iyi akşamlar).*") { return "Merhaba! Ben iyiyim. " + tip() }
        if pgM(s, ".*(kalori|kcal|protein|karbonhidrat|yağ oranı|kaç gram).*") {
            let f = Food.find(s)
            if f >= 0 { return Food.info(f) + "." }
        }
        if pgM(s, ".*(ne yesem|menü|öğün planı|diyet listesi|bugün ne yi).*") && Diet.has() {
            let p: [[Int]] = Food.plan(Sport.day() * 7 + planShift)
            return "Hedefin \(Diet.target()) kcal. Öneri: " + Food.planText(p) + " (~\(Food.planKcal(p)) kcal, \(Food.planProtein(p)) g protein)"
        }
        if pgM(s, ".*(kaçta yat|ne zaman yat|uyku saati).*") {
            let w = Wellness.sp().getInt("wake_goal", 420)
            let b: [Int] = Wellness.bedtimes(w)
            return "Kalkış " + Wellness.hm(w) + " için en iyi yatış saatleri: " + Wellness.hm(b[0]) + ", " + Wellness.hm(b[1]) + " veya " + Wellness.hm(b[2]) + "."
        }
        if pgM(s, ".*(doğru form|nasıl yapılır|nasıl yapıl).*") {
            for i in 0..<Sport.NAME.count where FormArt.has(i) && s.contains(Sport.NAME[i].lowercased(with: tr)) {
                let cue: [String] = pgOpt(FormArt.CUE[i]) ?? []
                return Sport.NAME[i] + ": " + cue.joined(separator: ". ") + ". Araçlar > Fit'ten canlı çizimi görebilirsin."
            }
        }
        if pgM(s, ".*(\\baç m[ıi]|acık|besle|tokluk|karnı).*") {
            return "Tokluk %\(ji(Needs.food)). " + (Needs.food < 50 ? "Beslemenin zamanı geldi." : "Şu an karnı tok.")
        }
        if pgM(s, ".*(yorgun mu|enerji|uyut|uykusu).*") {
            return "Enerji %\(ji(Needs.energy)). " + (Needs.energy < 40 ? "Biraz dinlenmeli." : "Enerjisi yerinde.")
        }
        if pgM(s, ".*(oyun|mutlu mu|neşe|oyna).*") {
            return "Neşe %\(ji(Needs.fun)). " + (Needs.fun < 50 ? "Bir oyun iyi gelir." : "Keyfi yerinde.")
        }
        if pgM(s, ".*(görev|quest).*") { return "Bugün \(Quests.doneCount())/3 görev tamamlandı." }
        if let w = coachIntent(s) { return w }
        if pgM(s, ".*(spor|antrenman|egzersiz|squat|şınav).*") {
            let l: String? = pgOpt(Sport.last())
            return "Bu hafta \(Sport.week()) dakika antrenman yaptın." + (l == nil ? "" : " Son: " + (l ?? "") + ".")
        }
        if pgM(s, ".*(seviye|xp|level).*") { return "Dostun seviye \(Needs.level), \(Needs.xp)/\(Needs.need(Needs.level)) XP." }
        if pgM(s, ".*(alt[ıi]n|alt[ıi]m|para|coin|bakiye).*") { return "Bakiyen: \(Coins.get()) altın." }
        if pgM(s, ".*(kalori|ihtiyac|ihtiyaç|ne kadar yemeli).*") && Diet.has() {
            return "Günlük hedefin \(Diet.target()) kcal, protein \(Diet.protein()) g. Bugün \(Diet.eaten()) kcal girdin."
        }
        if pgM(s, ".*(plan|program|antrenman öner).*") {
            let g = Kb.lastGoal()
            return Kb.GOAL_I[g] + " " + Kb.GOAL[g] + ": " + Kb.PLAN_T[g]
        }
        if pgM(s, ".*(ne yapay[ıi]m|öneri|tavsiye|sıkıld).*") { return tip() }
        if pgM(s, ".*(pomodoro|odak|ders|çalış).*") {
            return Focus.running() ? "Odak sayacı çalışıyor, " + Sport.fmt(Focus.left()) + " kaldı." : "Ana sayfadan 25 dakikalık odak sayacını başlatabilirsin."
        }
        return UNKNOWN + " Dostun, görevler, spor, seviye veya altın hakkında sorabilirsin."
    }

    static let UNKNOWN = "Bunu henüz bilmiyorum."

    /// niyet cümleleri ("kilo vermek istiyorum" gibi): yargılamadan, küçük ve somut bir ilk adım + ilgili araca yönlendirme
    static func coachIntent(_ s: String) -> String? {
        let want = pgM(s, ".*(istiyorum|isterim|lazım|başlamak|başlıyorum|nasıl|yardım|ne yapmalı|olmak|yapmak).*")
        if pgM(s, ".*(kilo ver|zayıfla|yağ yak|incel|göbek|diyet).*") {
            var p = ""
            if Program.active() {
                let cur = String(format: "%.1f", locale: Locale(identifier: "tr"), Double(Program.cur()))
                p = "Programın açık: " + cur + " → \(Program.target()) kg, günde ~\(Program.kcal()) kcal. "
            }
            let d = Diet.has() ? "Günlük hedefin ~\(Diet.target()) kcal, protein \(Diet.protein()) g; bugün \(Diet.eaten()) kcal girdin. " : ""
            let tail = Program.active() ? "" : " Spor > 🎯 Program'dan şu anki ve hedef kilonu girersen günlük/aylık planını çıkarırım."
            return p + d + "Güvenli hız haftada vücut ağırlığının %0,5-1'i kadar. Bu hafta için tek küçük adım seçelim: her öğüne bir avuç sebze ya da akşam yemeğinden sonra 15 dk yürüyüş. Hangisi sana daha kolay gelir?" + tail
        }
        if pgM(s, ".*(kilo al|kas yap|kas kazan|hacim|güçlen).*") {
            let pr = Diet.has() ? " (senin için ~\(Diet.protein()) g)" : ""
            return "Kas için üç temel: haftada 3 gün kuvvet antrenmanı, kilo başına ~1,6 g protein" + pr + " ve 7-9 saat uyku. Başlangıç için Spor'dan squat, şınav ve plank ile 20 dakikalık bir tur deneyebilirsin. Haftada kaç gün ayırabilirsin?"
        }
        if want && pgM(s, ".*(spor|antrenman|egzersiz|formda|fit).*") {
            let wk = Sport.week() > 0 ? " Bu hafta zaten \(Sport.week()) dk yaptın, güzel başlangıç." : ""
            return "Harika bir karar! Başlangıçta süreden çok düzen önemli: haftada 3 gün, 15-20 dakika yeter. Önerim: squat 3×10, duvar şınavı 3×8, plank 3×20 sn. Spor sekmesinde kamera formunu kontrol eder. Hangi günler sana uyar?" + wk
        }
        if pgM(s, ".*(uyuyam|uykusuz|uyku düzen|geç yat|uyanam|uykum).*") {
            let wk = Wellness.sp().getInt("wake_goal", 420)
            let b: [Int] = Wellness.bedtimes(wk)
            return "Uyku için en etkili şey her gün aynı saatte kalkmak. " + Wellness.hm(wk) + " kalkış için " + Wellness.hm(b[0]) + " ya da " + Wellness.hm(b[1]) + " yatış iyi olur. Yatmadan 1 saat önce ekranı kısmak ve odayı serin tutmak yardımcı olur. Bu akşam hangisini denemek istersin?"
        }
        if pgM(s, ".*(odaklanam|dikkat|erteliyorum|ertele|ders çalış|verimli|konsantr).*") {
            return "Ertelemek çok normal, beyin büyük işten kaçar. İşi 25 dakikalık tek bir parçaya böl ve sadece onu başlat; telefonu başka odaya koy. Ana sayfadaki odak sayacıyla şimdi bir tur başlatalım mı?"
        }
        if pgM(s, ".*(motivasyon|isteksiz|üşen|canım istemiyor|bırakt|tembel).*") {
            return "Bazı günler isteksiz olmak normal, bu başarısızlık değil. Motivasyonu beklemek yerine çok küçük bir adım dene: sadece 2 dakika. Başlamak çoğu zaman gerisini getirir. Bugün 2 dakikalık neyi yapabilirsin?"
        }
        if pgM(s, ".*(stres|kaygı|endişe|gergin|bunald|sinir).*") {
            return "Bunu yaşaman çok anlaşılır. Şimdi birlikte 1 dakika nefes alalım: 4 saniye al, 4 tut, 6 ver. Araçlar > 🐾 Dost'ta nefes egzersizi var. İstersen seni en çok neyin zorladığını anlat."
        }
        if pgM(s, ".*(su iç|ne kadar su|su içmeli).*") {
            let ml = Diet.has() ? "\(Diet.waterMl()) ml" : "kilo başına 30-35 ml"
            let gl = Diet.has() ? " Bugün \(Diet.glasses()) bardak içtin." : ""
            return "Günlük su ihtiyacın yaklaşık " + ml + "." + gl + " Her öğünle bir bardak iyi bir başlangıç."
        }
        if pgM(s, ".*(sağlıklı beslen|ne yemeli|beslenme|öğün).*") {
            let tg = Diet.has() ? " Günlük hedefin ~\(Diet.target()) kcal." : ""
            return "Basit bir tabak: yarısı sebze, çeyreği protein (yumurta, tavuk, baklagil), çeyreği tam tahıl. Spor > 🥗 Beslenme'de öğün öğün öneri ve tarifler var." + tg
        }
        return nil
    }

    static func assistant(_ a: MainActivity) {
        a.header("Asistan", "Pawlet Sohbet · kategoriye özel uzman koçlar")
        if !AiPacks.onboarded() {
            let ob = Ui.card("Amacın ne?")
            ob.addView(line(a, "Sana uygun koçu seçelim. İlk kategori ücretsiz; diğerlerini sonra ekleyebilirsin.", 14, Ui.TEXT, false))
            for i in 0..<AiPacks.ID.count {
                let k = i
                let b = Ui.btn(AiPacks.ICON[i] + "  " + AiPacks.NAME[i] + " · " + AiPacks.DESC[i], {
                    a.sp.edit().putInt("ai_free", k).apply()
                    if !AiPacks.bundled(k) {
                        AiPacks.download(k, { e in
                            let er: String? = pgOpt(e)
                            a.toast(er == nil ? AiPacks.NAME[k] + " hazır" : "İndirilemedi: " + (er ?? ""))
                            a.render()
                        })
                    }
                    a.render()
                })
                b.setGravity(Gravity.START | Gravity.CENTER_VERTICAL)
                let lp = LinearLayout.LayoutParams(-1, -2)
                lp.topMargin = Ui.dp(8)
                ob.addView(b, lp)
            }
            a.page.addView(ob, cardLp())
            return
        }
        a.page.addView(a.seg(["💬 Sohbet", "🧰 Araçlar"], atab, { k in Pages.atab = k; a.render() }))
        if atab == 1 {
            var cs = [String](repeating: "", count: AiPacks.ID.count)
            for j in 0..<cs.count { cs[j] = AiPacks.ICON[j] }
            if tcat < 0 { tcat = max(0, AiPacks.free()) }
            a.page.addView(a.seg(cs, tcat, { k in Pages.tcat = k; a.render() }))
            let h = Ui.card(AiPacks.ICON[tcat] + " " + AiPacks.NAME[tcat] + " araçları")
            h.addView(line(a, "Hesaplar ve kayıtlar cihazda, kurala dayalı. Yapay zekâ koçu bu verileri kullanarak açıklar.", 12, Ui.SUB, false))
            a.page.addView(h, cardLp())
            Wellness.tool(a, tcat)
            return
        }
        let t = Ui.card("Öneri")
        t.addView(line(a, tip(), 15, Ui.TEXT, false))
        a.page.addView(t, cardLp())
        if Llm.supported() && !Llm.ready() {
            let dl = Ui.col()
            dl.setBackground(Ui.bg2(Ui.CARD, Ui.ACC, 20, 2))
            dl.setPadding(Ui.dp(16), Ui.dp(14), Ui.dp(16), Ui.dp(14))
            dl.addView(Ui.text("🧠 Akıllı koç kapalı", 17, Ui.TEXT, true))
            dl.addView(line(a, "Şu an cevaplar basit kurallardan geliyor. Pawlet Lite yapay zekâsını bir kez indir (" + Llm.TSIZE[0] + ", ücretsiz); sonra internetsiz, sana özel ve akıllı cevap verir.", 13, Ui.SUB, false))
            let st = line(a, Llm.busy ? "İndiriliyor…" : "Wi-Fi önerilir.", 12, Ui.SUB, false)
            dl.addView(st)
            if Llm.busy { pgLive(a, { st.setText(Llm.progress >= 0 ? "İndiriliyor… %\(Llm.progress)" : "Hazırlanıyor…") }) }
            if !Llm.busy {
                let dp = LinearLayout.LayoutParams(-1, -2)
                dp.topMargin = Ui.dp(10)
                dl.addView(Ui.primary("Akıllı koçu indir · " + Llm.TSIZE[0], {
                    Llm.download(0, -1, { e in
                        let er: String? = pgOpt(e)
                        if er == nil { Llm.setTier(0) }
                        a.toast(er == nil ? "Pawlet Lite hazır 🎉" : "İndirilemedi: " + (er ?? ""))
                        a.render()
                    })
                    a.render()
                }), dp)
            }
            a.page.addView(dl, cardLp())
        }
        let c = Ui.card("Sohbet")
        if chat.isEmpty { c.addView(line(a, "Örnek: \"Dostum aç mı?\", \"Bu hafta ne kadar spor yaptım?\"", 13, Ui.SUB, false)) }
        if chat.isEmpty { c.addView(line(a, "ℹ️ " + Habit.DISCLAIMER, 11.5, Ui.MUTED, false)) }
        for m in chat {
            let u = m.v[0] == "u"
            let v = line(a, m.v[1], 14, u ? Ui.ACC : Ui.TEXT, u)
            v.setGravity(u ? Gravity.END : Gravity.START)
            c.addView(v)
        }
        let r = Ui.row()
        r.setPadding(0, Ui.dp(10), 0, 0)
        let inp = EditText()
        inp.setHint("Bir şey sor…")
        inp.setHintTextColor(Ui.SUB)
        inp.setSingleLine(true)
        inp.setTextColor(Ui.TEXT)
        Tier.enterChat()
        let send: () -> Void = {
            let q = pgTrim(inp.getText())
            if q.isEmpty || Pages.thinking { return }
            Tier.leaveChat()
            Tier.enterChat()
            if !Tier.allow("chat") { Tier.limit(a, "chat"); a.render(); return }
            Pages.chat.append(Msg(["u", q]))
            Mind.capture(q)
            if let safe: String = pgOpt(Habit.safety(q)) {
                Pages.chat.append(Msg(["a", safe]))
                while Pages.chat.count > 20 { Pages.chat.remove(at: 0) }
                a.render()
                return
            }
            let rule0: String = Mind.flavor(Pages.answer(q))
            var rule = rule0
            let slot = Msg(["a", ""])
            let pk: String? = rule.hasPrefix(Pages.UNKNOWN) ? Pages.packAnswer(a, q, slot) : nil
            if pk == nil && rule.hasPrefix(Pages.UNKNOWN) {
                let kb: [String] = Kb.find(q, 2)
                if !kb.isEmpty && !(Llm.ready() && Llm.supported()) { rule = kb.joined(separator: " ") }
            }
            let llm = Llm.ready() && Llm.supported()
            if let pk = pk {
                slot.v[1] = pk
                Pages.chat.append(slot)
            } else if !llm {
                Pages.chat.append(Msg(["a", rule.hasPrefix(Pages.UNKNOWN) ? "Bunu şu an tam cevaplayamıyorum. Kilo, beslenme, spor, uyku, odak ya da dostun hakkında sorabilirsin. Her soruya akıllıca cevap için aşağıdan Pawlet Lite yapay zekâsını indir (ücretsiz)." : rule]))
            } else {
                Pages.thinking = true
                let m = Msg(["a", "Düşünüyor…"])
                Pages.chat.append(m)
                let data = rule0.hasPrefix(Pages.UNKNOWN) ? "" : " Uygulamadaki ilgili veri/öneri: " + rule0
                let kb2: [String] = Kb.find(q, 2)
                Llm.ask(Pages.context() + data + " Koç bilgileri: " + kb2.joined(separator: " "), q, { p in
                    m.v[1] = pgOpt(p) ?? ""
                    if a.curTab == Pages.ASSIST { a.render() }
                }, { ans in
                    let s: String? = pgOpt(ans)
                    if let s = s, !pgTrim(s).isEmpty {
                        m.v[1] = s
                    } else {
                        m.v[1] = (rule0.hasPrefix(Pages.UNKNOWN) ? "" : rule0 + "\n\n") + "⚠️ Yapay zekâ şu an cevap veremedi: " + (pgOpt(Llm.lastErr) ?? "") + ". Ekran görüntüsünü bize gönderirsen hemen düzeltiriz."
                    }
                    Pages.thinking = false
                    if a.curTab == Pages.ASSIST { a.render() }
                })
            }
            while Pages.chat.count > 20 { Pages.chat.remove(at: 0) }
            a.render()
        }
        inp.setOnEditorActionListener { _, _, _ in send(); return true }
        r.addView(inp, LinearLayout.LayoutParams(0, -2, 1))
        let bl = LinearLayout.LayoutParams(-2, -2)
        bl.leftMargin = Ui.dp(8)
        let micb = Ui.btn(Stt.rec ? "⏹" : "🎤", {})
        micb.setOnClickListener { Pages.mic(a, inp, send, micb) }
        r.addView(micb, bl)
        let bl2 = LinearLayout.LayoutParams(-2, -2)
        bl2.leftMargin = Ui.dp(8)
        r.addView(Ui.primary("Gönder", send), bl2)
        if Tier.allow("chat") {
            c.addView(r)
            if !Tier.paid() { c.addView(line(a, "💬 Bugün " + Tier.fmt(Tier.left("chat")) + " sohbet süren kaldı", 11.5, Ui.MUTED, false)) }
        } else {
            c.addView(line(a, "Bugünkü sohbet süren doldu. Yarın yenilenir 🌙", 14, Ui.TEXT, true))
            c.addView(Ui.primary("Sınırsız sohbet için planlara bak", { Tier.paywall(a, nil) }))
        }
        if let pq = pendingQ {
            inp.setText(pq)
            pendingQ = nil
            a.h.post(send)
        }
        if !chat.isEmpty { c.addView(Ui.btn("Sohbeti temizle", { Pages.chat.removeAll(); a.render() })) }
        a.page.addView(c, cardLp())
        packsCard(a)
        modelsCard(a)
    }

    /// temel model (Lite/Pro) bir kez iner; her kategori kendi küçük paketini ayrıca indirir
    static func modelsCard(_ a: MainActivity) {
        let md = Ui.card("Yapay zekâ modelleri")
        let ram = PoseModel.ramMb()
        let cur = Llm.tier()
        let gb = String(format: "%.1f", locale: Locale(identifier: "en_US_POSIX"), Double(ram) / 1024.0)
        md.addView(line(a, "Cihaz: " + gb + " GB RAM" + (Llm.ramOk() ? "" : " · düşük, model yavaş çalışabilir"), 12, Ui.SUB, false))
        if !Llm.supported() {
            md.addView(line(a, "Bu cihaz 64-bit ARM değil; yerel yapay zekâ modeli çalışmaz. Kural tabanlı asistan ve araçlar kullanılıyor.", 12.5, Ui.BAD, true))
            a.page.addView(md, cardLp())
            return
        }
        md.addView(Ui.text("1. Temel model", 14, Ui.TEXT, true))
        for t in 0..<2 {
            let tt = t
            if t == 1 && !Llm.proShown() { continue }
            let rd = Llm.baseReady(t)
            let rec = t == 1 ? Llm.proRecommended() : !Llm.proRecommended()
            let r = Ui.row()
            r.setPadding(0, Ui.dp(6), 0, Ui.dp(6))
            let c = Ui.col()
            c.addView(Ui.text(Llm.TNAME[t] + (rec ? "  · önerilen" : "") + (rd && t == cur ? "  ✓" : ""), 14, rec ? Ui.ACC : Ui.TEXT, true))
            c.addView(Ui.text((t == 0 ? "Ücretsiz" : "Pro üyelik") + " · " + Llm.TSIZE[t] + " · " + Llm.TDESC[t], 11.5, Ui.SUB, false))
            let st = Ui.text(rd ? "Hazır · \(pgLen(Llm.baseFile(t)) / 1048576) MB" + (t == cur ? " · kullanılıyor" : "") : "İndirilmedi", 11.5, rd ? Ui.OK : Ui.SUB, false)
            c.addView(st)
            if Llm.busy && Llm.busyCat == -1 && Llm.busyTier == t {
                pgLive(a, { st.setText(Llm.progress >= 0 ? "İndiriliyor… %\(Llm.progress)" : "Hazırlanıyor…") })
            }
            r.addView(c, LinearLayout.LayoutParams(0, -2, 1))
            let b: TextView
            if t == 1 && !Tier.paid() && !rd {
                b = Ui.btn("🔒 Pro", { Tier.need(a, 1, "Pawlet Pro yapay zekâ modeli") })
            } else if rd && t == 1 && !Tier.paid() {
                b = Ui.btn("Sil", { Llm.deleteBase(1); a.render() })
            } else if rd && t != cur {
                b = Ui.primary("Kullan", { Llm.setTier(tt); Llm.close(); a.render() })
            } else if rd {
                b = Ui.btn("Sil", {
                    _ = Sheet().setTitle(Llm.TNAME[tt] + " silinsin mi?").setMessage("Yer açılır; istediğinde yeniden indirebilirsin.")
                        .setPositiveButton("Sil", { _, _ in Llm.deleteBase(tt); a.render() }).setNegativeButton("Vazgeç", nil).show()
                })
            } else {
                b = Ui.btn(Llm.busy ? "…" : "İndir", {
                    if Llm.busy { return }
                    let extra = tt == 1 && !Llm.proRecommended() ? " Telefonunda Pro çalışır ama yavaş olabilir; Lite daha akıcıdır." : ""
                    _ = Sheet().setTitle(Llm.TNAME[tt] + " indirilsin mi?")
                        .setMessage("Yaklaşık " + Llm.TSIZE[tt] + ". Bir kez iner, sonra internetsiz çalışır; kopan indirme kaldığı yerden sürer. Wi-Fi önerilir." + extra)
                        .setPositiveButton("İndir", { _, _ in
                            Llm.download(tt, -1, { e in
                                let er: String? = pgOpt(e)
                                if er == nil { Llm.setTier(tt) }
                                a.toast(er == nil ? Llm.TNAME[tt] + " hazır" : "İndirilemedi: " + (er ?? ""))
                                a.render()
                            })
                            a.render()
                        }).setNegativeButton("Vazgeç", nil).show()
                })
            }
            r.addView(b, LinearLayout.LayoutParams(-2, -2))
            md.addView(r)
        }
        md.addView(Ui.sep())
        md.addView(Ui.text("2. Kategori paketleri (" + Llm.TNAME[cur] + " için, her biri " + Llm.PACK_SIZE + ")", 14, Ui.TEXT, true))
        if !Llm.baseReady(cur) { md.addView(line(a, "Paketler temel modelin üstüne takılır; önce temel modeli indir.", 11.5, Ui.SUB, false)) }
        for i in 0..<AiPacks.ID.count {
            let k = i
            if !AiPacks.owned(i) { continue }
            let r = Ui.row()
            r.setPadding(0, Ui.dp(6), 0, Ui.dp(6))
            let rd = Llm.loraReady(cur, i)
            let t = Ui.col()
            t.addView(Ui.text(AiPacks.ICON[i] + " " + AiPacks.NAME[i], 14, Ui.TEXT, true))
            let st = Ui.text(rd ? "Hazır · \(pgLen(Llm.loraFile(cur, i)) / 1048576) MB" : "İndirilmedi", 11.5, rd ? Ui.OK : Ui.SUB, false)
            t.addView(st)
            r.addView(t, LinearLayout.LayoutParams(0, -2, 1))
            if Llm.busy && Llm.busyCat == i {
                pgLive(a, { st.setText(Llm.progress >= 0 ? "İndiriliyor… %\(Llm.progress)" : "Hazırlanıyor…") })
            }
            let b: TextView
            if rd {
                b = Ui.btn("Sil", { Llm.deleteLora(cur, k); a.render() })
            } else {
                b = Ui.btn(Llm.busy ? "…" : "İndir", {
                    if Llm.busy { return }
                    Llm.download(cur, k, { e in
                        let er: String? = pgOpt(e)
                        a.toast(er == nil ? AiPacks.NAME[k] + " paketi hazır" : "İndirilemedi: " + (er ?? ""))
                        a.render()
                    })
                    a.render()
                })
            }
            r.addView(b, LinearLayout.LayoutParams(-2, -2))
            md.addView(r)
        }
        md.addView(Ui.sep())
        do {
            let sr = Ui.row()
            sr.setPadding(0, Ui.dp(6), 0, Ui.dp(6))
            let st = Ui.col()
            let srd = Stt.ready()
            st.addView(Ui.text("🎤 Türkçe sesli soru (Whisper)", 14, Ui.TEXT, true))
            let ss = Ui.text(srd ? "Hazır · cihazda çalışır" : "İsteğe bağlı · " + Stt.SIZE + " · yoksa telefonun ses tanıması kullanılır", 11.5, srd ? Ui.OK : Ui.SUB, false)
            st.addView(ss)
            if Stt.busy { pgLive(a, { ss.setText(Stt.progress >= 0 ? "İndiriliyor… %\(Stt.progress)" : "Hazırlanıyor…") }) }
            sr.addView(st, LinearLayout.LayoutParams(0, -2, 1))
            let sb: TextView = srd ? Ui.btn("Sil", { Stt.delete(); a.render() }) : Ui.btn(Stt.busy ? "…" : "İndir", {
                if Stt.busy { return }
                Stt.download({ e in
                    let er: String? = pgOpt(e)
                    a.toast(er == nil ? "Sesli soru hazır" : "İndirilemedi: " + (er ?? ""))
                    a.render()
                })
                a.render()
            })
            sr.addView(sb, LinearLayout.LayoutParams(-2, -2))
            md.addView(sr)
        }
        md.addView(Ui.btn("🧪 Yapay zekâyı test et", {
            if !Llm.ready() { a.toast("Önce temel modeli indir"); return }
            a.toast("Test ediliyor…")
            let t0 = JSys.currentTimeMillis()
            Llm.ask("test", "Merhaba, kendini bir cümleyle tanıt.", { ans in
                let s: String? = pgOpt(ans)
                let sec = (JSys.currentTimeMillis() - t0) / 1000
                _ = Sheet().setTitle(s != nil ? "✓ Yapay zekâ çalışıyor" : "⚠️ Hata")
                    .setMessage((s ?? (pgOpt(Llm.lastErr) ?? "")) + "\n\n\(sec) sn").setPositiveButton("Tamam", nil).show()
            })
        }))
        md.addView(Ui.btn("Dosyadan model seç (.gguf)", {
            var n = [String](repeating: "", count: AiPacks.ID.count + 1)
            n[0] = "Temel model (" + Llm.TNAME[cur] + ")"
            for i in 0..<AiPacks.ID.count { n[i + 1] = AiPacks.ICON[i] + " " + AiPacks.NAME[i] + " paketi" }
            _ = Sheet().setTitle("Ne yüklüyorsun?").setItems(n, { _, w in
                Llm.pickCat = w - 1
                a.startActivityForResult(Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), Pages.LLM_PICK)
            }).show()
        }))
        md.addView(line(a, "İsteğe bağlı. Sohbet cihazda işlenir, hiçbir yere gönderilmez. Lisanslar: Ayarlar > Hakkında.", 11.5, Ui.SUB, false))
        a.page.addView(md, cardLp())
    }

    static var pendingQ: String?
    static let STT_REQ = 4712

    /// sesli soru: Whisper paketi varsa cihazda, yoksa sistem konuşma tanıma
    static func mic(_ a: MainActivity, _ inp: EditText, _ send: @escaping () -> Void, _ b: TextView) {
        if Stt.rec { Stt.stop(); return }
        if Stt.ready() && Llm.supported() {
            if !Stt.micOk() {
                a.requestPermissions([Manifest.permission.RECORD_AUDIO], 78)
                a.toast("Mikrofon izni ver, sonra tekrar bas")
                return
            }
            Stt.listen({
                b.setText("⏹")
                a.toast("Dinliyorum… bitince ⏹ bas")
            }, { t in
                b.setText("🎤")
                guard let tx: String = pgOpt(t) else { a.toast("Anlayamadım, tekrar dener misin?"); return }
                inp.setText(tx)
                send()
            })
            return
        }
        a.startActivityForResult(Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "tr-TR").putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
            .putExtra(RecognizerIntent.EXTRA_PROMPT, "Pawlet'e sor"), STT_REQ)
    }

    static let LLM_PICK = 4711
    static var thinking = false
    static var atab = 0
    static var tcat = -1

    /// kategori listesi: sahip olunan, kurulu, kilitli (Billing.get atlandı)
    static func packsCard(_ a: MainActivity) {
        let c = Ui.card("Uzman koçlar")
        for i in 0..<AiPacks.ID.count {
            let k = i
            let r = Ui.row()
            r.setPadding(0, Ui.dp(6), 0, Ui.dp(6))
            let t = Ui.col()
            t.addView(Ui.text(AiPacks.ICON[i] + " " + AiPacks.NAME[i], 15, Ui.TEXT, true))
            t.addView(Ui.text(AiPacks.DESC[i] + (i == AiPacks.free() ? " · ücretsiz" : ""), 12, Ui.SUB, false))
            r.addView(t, LinearLayout.LayoutParams(0, -2, 1))
            let b: TextView
            if !AiPacks.owned(i) {
                b = Ui.btn("🔒 Pro", { Tier.need(a, 1, "Tüm uzman koçlar") })
            } else if !AiPacks.installed(i) {
                b = Ui.primary("İndir", {
                    a.toast("İndiriliyor…")
                    AiPacks.download(k, { e in
                        let er: String? = pgOpt(e)
                        a.toast(er == nil ? AiPacks.NAME[k] + " hazır" : "İndirilemedi: " + (er ?? ""))
                        a.render()
                    })
                })
            } else {
                b = Ui.btn("✓ Kurulu", {
                    _ = Sheet().setTitle(AiPacks.NAME[k]).setMessage("Paketi silmek ister misin? Sonra yeniden indirebilirsin.")
                        .setPositiveButton("Sil", { _, _ in AiPacks.delete(k); a.render() }).setNegativeButton("Vazgeç", nil).show()
                })
            }
            r.addView(b, LinearLayout.LayoutParams(-2, -2))
            c.addView(r)
            if i < AiPacks.ID.count - 1 { c.addView(Ui.sep()) }
        }
        let note = Tier.paid() ? "Üyeliğinle tüm koçlar açık 🐾"
            : Tier.trial() ? "Deneme süresince tüm koçlar açık (\(Tier.trialDaysLeft()) gün kaldı) 🐾"
            : "Lite'ta 1 koç ücretsiz. Pawlet Pro ve üstünde tüm koçlar açılır."
        c.addView(line(a, note, 11.5, Ui.SUB, false))
        a.page.addView(c, cardLp())
    }

    /// kategori koçu cevabı: paketteki bilgiler; model varsa koç talimatıyla modelden
    static func packAnswer(_ a: MainActivity, _ q: String, _ slot: Msg?) -> String? {
        let k = AiPacks.route(q)
        if k < 0 { return nil }
        let f: [String] = AiPacks.facts(k, q, 3)
        if f.isEmpty { return nil }
        let head = AiPacks.ICON[k] + " " + AiPacks.NAME[k] + ": "
        if Llm.ready() && Llm.supported(), let slot = slot {
            thinking = true
            slot.v[1] = head + "düşünüyor…"
            Llm.askAs(k, AiPacks.system(k), context() + " Bilgiler: " + f.joined(separator: " "), q, { p in
                slot.v[1] = head + (pgOpt(p) ?? "")
                if a.curTab == Pages.ASSIST { a.render() }
            }, { ans in
                let s: String? = pgOpt(ans)
                slot.v[1] = head + (s ?? f[0])
                Pages.thinking = false
                if a.curTab == Pages.ASSIST { a.render() }
            })
            return slot.v[1]
        }
        return head + f[0..<min(2, f.count)].joined(separator: " ")
    }

    static func context() -> String {
        Needs.update()
        let og = Onboard.goal()
        let pg = Program.active()
            ? "kilo programı " + String(format: "%.1f", locale: Locale(identifier: "en_US_POSIX"), Double(Program.cur())) + "→\(Program.target()) kg, günde \(Program.kcal()) kcal; "
            : ""
        var s = "kullanıcının amacı: " + (og >= 0 ? Onboard.GOAL[og] : "belirtilmedi") + "; " + pg + Health.ctx() + Mind.ctx()
        s += " beslenme: " + Diet.summary() + "; evcil hayvanın adı " + MainActivity.petName()
        s += ", tokluk %\(ji(Needs.food)), neşe %\(ji(Needs.fun)), enerji %\(ji(Needs.energy)), temizlik %\(ji(Needs.clean))"
        s += ", seviye \(Needs.level), bugün \(Quests.doneCount())/3 görev, bu hafta \(Sport.week()) dk spor, \(Coins.get()) altın."
        return s
    }

    // MARK: ---------- TEMA ve SESLİ KOÇ (Ayarlar > Genel) ----------
    static func themeCard(_ a: MainActivity) {
        let c = Ui.card("Tema")
        let cur = Theme.theme()
        var r0 = 0
        while r0 < Theme.NAME.count {
            let r = Ui.row()
            r.setPadding(0, Ui.dp(4), 0, Ui.dp(4))
            for j in 0..<2 {
                let k = r0 + j
                if k >= Theme.NAME.count { r.addView(View(), a.wlp(j)); continue }
                let b = Ui.btn(Theme.NAME[k], { a.sp.edit().putInt("theme", k).apply(); a.recreate() })
                b.setCompoundDrawablesRelativeWithIntrinsicBounds(swatch(Theme.P[k][7]), nil, nil, nil)
                b.setCompoundDrawablePadding(Ui.dp(8))
                if k == cur { Ui.sel(b, true) }
                r.addView(b, a.wlp(j))
            }
            c.addView(r)
            r0 += 2
        }
        c.addView(a.seg(["Açık", "Koyu", "Sistem"], Theme.darkMode(), { k in a.sp.edit().putInt("theme_dark", k).apply(); a.recreate() }))
        let r = Ui.row()
        r.setPadding(0, Ui.dp(8), 0, 0)
        r.addView(Ui.btn("🎨 Özel vurgu rengi", {
            let hv = HsvView(Ui.ACC)
            let box = Ui.col()
            box.setPadding(Ui.dp(18), Ui.dp(8), Ui.dp(18), 0)
            box.addView(hv, LinearLayout.LayoutParams(-1, Ui.dp(240)))
            _ = Sheet().setTitle("Vurgu rengi").setView(box)
                .setPositiveButton("Tamam", { _, _ in a.sp.edit().putInt("theme_acc", hv.color()).apply(); a.recreate() })
                .setNeutralButton("Sıfırla", { _, _ in a.sp.edit().remove("theme_acc").apply(); a.recreate() })
                .setNegativeButton("Vazgeç", nil).show()
        }), a.wlp(0))
        c.addView(r)
        a.page.addView(c)
        let kc = Ui.card("Sesli koç")
        a.toggle(kc, "Sesli koç", "Antrenmanda tekrarları ve form uyarılarını sesli söyler; Pomodoro bitince haber verir. Cihazdaki Türkçe sesle internetsiz çalışır.", "coach", true)
        Coach.init_()
        let st = line(a, "Durum: " + Coach.status(), 12, Ui.SUB, false)
        kc.addView(st)
        a.h.postDelayed({ st.setText("Durum: " + Coach.status()) }, 1500)
        kc.addView(Ui.text("Ses", 14, Ui.TEXT, true))
        let sel = Voice.selected()
        do {
            let rr = Ui.row()
            rr.setPadding(0, Ui.dp(6), 0, Ui.dp(6))
            let t0 = Ui.col()
            t0.addView(Ui.text("📱 Telefonun sesi" + (sel < 0 ? "  ✓" : ""), 14, sel < 0 ? Ui.ACC : Ui.TEXT, true))
            t0.addView(Ui.text("Ek indirme yok; tonu daha robotik.", 11.5, Ui.SUB, false))
            rr.addView(t0, LinearLayout.LayoutParams(0, -2, 1))
            if sel >= 0 { rr.addView(Ui.btn("Kullan", { Voice.select(-1); a.render() })) }
            kc.addView(rr)
        }
        let vrd = Voice.ready()
        for i in 0..<Voice.ID.count {
            let v = i
            let vr = Ui.row()
            vr.setPadding(0, Ui.dp(6), 0, Ui.dp(6))
            let t = Ui.col()
            t.addView(Ui.text((i == 0 ? "👩 " : "👨 ") + Voice.NAME[i] + (sel == i ? "  ✓" : ""), 14, sel == i ? Ui.ACC : Ui.TEXT, true))
            t.addView(Ui.text(Voice.DESC[i] + " · 5 duygu tonu", 11.5, Ui.SUB, false))
            vr.addView(t, LinearLayout.LayoutParams(0, -2, 1))
            if vrd && sel != i {
                vr.addView(Ui.primary("Kullan", {
                    Voice.select(v)
                    Coach.say("Merhaba! Ben " + Voice.NAME[v] + ". Bundan sonra seninle ben konuşacağım.", Voice.NESELI)
                    a.render()
                }), LinearLayout.LayoutParams(-2, -2))
            }
            kc.addView(vr)
        }
        do {
            let pr = Ui.row()
            pr.setPadding(0, Ui.dp(4), 0, Ui.dp(6))
            let ps = Ui.text(vrd ? "Ses paketi hazır (Asena + Börü)" : "Ses paketi: Asena + Börü birlikte, " + Voice.SIZE, 11.5, vrd ? Ui.OK : Ui.SUB, false)
            if Voice.busy { pgLive(a, { ps.setText(Voice.progress >= 0 ? "İndiriliyor… %\(Voice.progress)" : "Hazırlanıyor…") }) }
            pr.addView(ps, LinearLayout.LayoutParams(0, -2, 1))
            if vrd {
                pr.addView(Ui.btn("Sil", { Voice.select(-1); Voice.delete(0); a.render() }))
            } else {
                pr.addView(Ui.primary(Voice.busy ? "…" : "İndir", {
                    if Voice.busy { return }
                    Voice.download(0, { e in
                        let er: String? = pgOpt(e)
                        if er == nil {
                            if Voice.selected() < 0 { Voice.select(0) }
                            Coach.say("Merhaba! Ben Asena. Hadi başlayalım!", Voice.NESELI)
                        }
                        a.toast(er == nil ? "Pawlet sesleri hazır" : "İndirilemedi: " + (er ?? ""))
                        a.render()
                    })
                    a.render()
                }))
            }
            kc.addView(pr)
        }
        let tr = Ui.row()
        tr.setPadding(0, Ui.dp(6), 0, 0)
        tr.addView(Ui.btn("🔊 Dene", {
            Coach.say("Merhaba! Ben Pawlet sesli koçun. Hadi başlayalım.", Voice.NESELI)
            st.setText("Durum: " + Coach.status())
        }), a.wlp(0))
        tr.addView(Ui.btn("🎭 Tonları dinle", {
            let ex = ["Bugün harika görünüyorsun!", "Hadi, son üç tekrar, yapabilirsin!", "Derin bir nefes al, omuzlarını bırak.", "Zor bir gün olabilir, yanındayım.", "Vay be, yeni rekor kırdın!"]
            _ = Sheet().setTitle("Duygu tonu").setItems(Voice.TONE, { _, w in Coach.say(ex[w], w) }).show()
        }), a.wlp(1))
        kc.addView(tr)
        kc.addView(line(a, "Pawlet sesleri isteğe bağlıdır, bir kez iner ve internetsiz çalışır. Koç duruma göre tonu kendisi seçer: sporda motive eden, uykuda sakin.", 11.5, Ui.SUB, false))
        a.page.addView(kc)
    }

    static func swatch(_ col: Int) -> GradientDrawable {
        let g = GradientDrawable()
        g.setShape(GradientDrawable.OVAL)
        g.setColor(col)
        g.setSize(Ui.dp(14), Ui.dp(14))
        return g
    }

    // MARK: ---------- PROFİL ----------
    private static func gridLp(_ m: Int) -> GridLayout.LayoutParams {
        let gl = GridLayout.LayoutParams(GridLayout.spec(GridLayout.UNDEFINED), GridLayout.spec(GridLayout.UNDEFINED, 1))
        gl.width = 0
        gl.setMargins(Ui.dp(m), Ui.dp(m), Ui.dp(m), Ui.dp(m))
        return gl
    }

    static func profile(_ a: MainActivity) {
        a.header("Profil", nil)
        Needs.update()
        let sp = a.sp
        // kahraman kart: dost, ad, seviye çubuğu, amaç
        let h = Ui.card(nil)
        let hr = Ui.row()
        let iv = ImageView()
        iv.setImageBitmap(Pet.icon(-1))
        iv.setBackground(Ui.bg(Ui.TILE, 0, 40))
        iv.setPadding(Ui.dp(8), Ui.dp(8), Ui.dp(8), Ui.dp(8))
        hr.addView(iv, LinearLayout.LayoutParams(Ui.dp(76), Ui.dp(76)))
        let ht = Ui.col()
        ht.setPadding(Ui.dp(14), 0, 0, 0)
        ht.addView(Ui.text(MainActivity.petName(), 21, Ui.TEXT, true))
        ht.addView(Ui.text("★ Seviye \(Needs.level) · \(Needs.days()). gün birlikte", 13, Ui.SUB, false))
        let pb = ProgressBar(nil, android.R.attr.progressBarStyleHorizontal)
        pb.setMax(max(1, Needs.need(Needs.level)))
        pb.setProgress(Needs.xp)
        pb.setProgressTintList(ColorStateList.valueOf(Ui.ACC))
        pb.setProgressBackgroundTintList(ColorStateList.valueOf(Ui.LINE))
        let pl = LinearLayout.LayoutParams(-1, Ui.dp(10))
        pl.topMargin = Ui.dp(6)
        ht.addView(pb, pl)
        ht.addView(Ui.text("\(Needs.xp) / \(Needs.need(Needs.level)) XP", 11.5, Ui.MUTED, false))
        hr.addView(ht, LinearLayout.LayoutParams(0, -2, 1))
        h.addView(hr)
        var og = Onboard.goal()
        if og >= Onboard.GOAL.count { og = -1 }
        let gr = Ui.row()
        gr.setPadding(0, Ui.dp(12), 0, 0)
        gr.addView(Recipes.chip(og >= 0 ? Onboard.GOAL_I[og] + " Amacım: " + Onboard.GOAL[og] : "🎯 Amacını seç", true))
        gr.addView(View(), LinearLayout.LayoutParams(0, 1, 1))
        let ch = Ui.btn("Değiştir", { Onboard.show(a) })
        ch.setTextSize(12.5)
        gr.addView(ch)
        h.addView(gr)
        a.page.addView(h, cardLp())
        a.page.addView(Tier.card(a), cardLp())
        // istatistik ızgarası
        let g = GridLayout()
        g.setColumnCount(2)
        g.setPadding(Ui.dp(10), 0, Ui.dp(10), 0)
        let tot = Food.totals()
        let st: [[String]] = [["🪙", String(Coins.get()), "altın"], ["🏃", "\(Sport.week()) dk", "bu hafta spor"],
                              ["📋", "\(Quests.doneCount())/3", "bugünkü görev"], ["🔥", String(jround(tot[0])), "bugün kcal"]]
        for x in st {
            let c = Ui.col()
            c.setBackground(Ui.bg2(Ui.CARD, Ui.LINE, 18, 1.5))
            c.setPadding(Ui.dp(14), Ui.dp(12), Ui.dp(14), Ui.dp(12))
            c.addView(Ui.text(x[0] + "  " + x[1], 18, Ui.TEXT, true))
            c.addView(Ui.text(x[2], 12, Ui.SUB, false))
            g.addView(c, gridLp(4))
        }
        a.page.addView(g)
        // vücut bilgisi
        let b = Ui.card("Vücut ve hedef")
        b.addView(line(a, (sp.getBoolean("d_male", true) ? "Erkek" : "Kadın") + " · \(sp.getInt("d_age", 25)) yaş · \(sp.getInt("d_cm", 170)) cm · \(sp.getInt("d_kg", 70)) kg", 14.5, Ui.TEXT, true))
        if Diet.has() { b.addView(line(a, "Günlük hedef ~\(Diet.target()) kcal · su ~" + pgF(Float(Diet.waterMl()) / 1000) + " L", 13, Ui.SUB, false)) }
        let eb = Ui.btn("Bilgilerimi güncelle", { Pages.stab = 2; a.go(Pages.SPORT) })
        let el = LinearLayout.LayoutParams(-1, -2)
        el.topMargin = Ui.dp(10)
        b.addView(eb, el)
        a.page.addView(b, cardLp())
        // rozetler
        let bd = Ui.card("Rozetler")
        let bz: [(String, String, Bool)] = [
            ("🐣", "İlk gün", true),
            ("🏅", "İlk antrenman", Sport.week() > 0 || sp.getInt("sp_total", 0) > 0),
            ("📅", "7 gün", Needs.days() >= 7),
            ("⭐", "Seviye 5", Needs.level >= 5),
            ("💰", "500 altın", Coins.get() >= 500),
            ("🎮", "Oyun rekoru 500", GameActivity.bestAll() >= 500)]
        let bgr = GridLayout()
        bgr.setColumnCount(3)
        for z in bz {
            let on = z.2
            let c = Ui.col()
            c.setGravity(Gravity.CENTER)
            c.setPadding(0, Ui.dp(8), 0, Ui.dp(8))
            c.setBackground(Ui.bg2(on ? Ui.TILE : Ui.CARD, on ? Ui.ACC : Ui.LINE, 14, 1.5))
            let em = Ui.text(z.0, 26, Ui.TEXT, false)
            em.setGravity(Gravity.CENTER)
            if !on { em.setAlpha(0.4) }
            c.addView(em)
            let t = Ui.text(z.1, 11.5, on ? Ui.TEXT : Ui.SUB, true)
            t.setGravity(Gravity.CENTER)
            c.addView(t)
            if !on {
                let lk = Ui.text("🔒 kilitli", 10, Ui.MUTED, false)
                lk.setGravity(Gravity.CENTER)
                c.addView(lk)
            }
            bgr.addView(c, gridLp(3))
        }
        bd.addView(bgr)
        a.page.addView(bd, cardLp())
        // menü: 2'li kutucuklar
        let n = ["📋", "Görevler", "📊", "İstatistik", "🛍", "Mağaza", "🎮", "Oyunlar", "📖", "Tarifler", "⚙", "Ayarlar", "🧠", "Koç hafızası", "📏", "Ölçüler", "🗓", "Haftam"]
        let r: [() -> Void] = [
            { a.qtab = 0; a.go(3) }, { a.qtab = 1; a.go(3) }, { a.go(4) }, { a.go(2) }, { Recipes.open(a, nil) },
            { a.go(5) }, { Mind.manage(a) }, { Pages.stab = 3; a.go(Pages.SPORT) }, { Weekly.review(a) }]
        let mg = GridLayout()
        mg.setColumnCount(3)
        mg.setPadding(Ui.dp(10), 0, Ui.dp(10), Ui.dp(10))
        for i in 0..<r.count {
            let k = i
            let c = Ui.col()
            c.setGravity(Gravity.CENTER)
            c.setBackground(Ui.bg2(Ui.CARD, Ui.LINE, 18, 1.5))
            c.setPadding(0, Ui.dp(14), 0, Ui.dp(12))
            let mi = Ui.text(n[i * 2], 24, Ui.TEXT, false)
            mi.setGravity(Gravity.CENTER)
            c.addView(mi)
            let mt = Ui.text(n[i * 2 + 1], 12.5, Ui.TEXT, true)
            mt.setGravity(Gravity.CENTER)
            c.addView(mt)
            c.setOnClickListener { r[k]() }
            c.setOnTouchListener(Ui.PRESS)
            mg.addView(c, gridLp(4))
        }
        a.page.addView(mg)
    }

    /// günlük giriş ödülü: her gün bir kez, art arda günlerde artar (en fazla 7 gün)
    static func daily() -> Int {
        let sp = SharedPreferences.p
        let d = Sport.day()
        let last = sp.getLong("dly_day", -1)
        if last == d { return 0 }
        let streak = last == d - 1 ? min(7, sp.getInt("dly_streak", 0) + 1) : 1
        let coins = 10 + streak * 5
        sp.edit().putLong("dly_day", d).putInt("dly_streak", streak).apply()
        Coins.add(coins)
        Needs.addXp(5)
        Island.post("reward", Island.A_COIN, "Günlük ödül", "Seri: \(streak). gün · +\(coins) altın", "+\(coins)", 0xFFF2C14E, -1, 5000, 0)
        return coins
    }

    /// Ana sayfaya küçük "Bugün" kartı: öneri + son antrenman + hızlı kısayollar
    static func today(_ a: MainActivity) -> UIView {
        let c = Ui.card("Bugün")
        let got = daily()
        if got > 0 { c.addView(line(a, "🎁 Günlük ödül: +\(got) altın (\(a.sp.getInt("dly_streak", 1)). gün serisi)", 14, Ui.ACC, true)) }
        c.addView(line(a, "💡 " + tip(), 14, Ui.TEXT, false))
        let l: String? = pgOpt(Sport.last())
        c.addView(line(a, "🏃 " + (l == nil ? "Henüz antrenman yok" : "Son antrenman: " + (l ?? "")) + " · Hafta: \(Sport.week()) dk", 13, Ui.SUB, false))
        let ft = line(a, "", 13, Ui.SUB, false)
        c.addView(ft)
        pgLive(a, { ft.setText(Focus.running() ? "⏱ " + (Focus.brk ? "Mola" : "Odak") + ": " + Sport.fmt(Focus.left()) + " kaldı" : "⏱ Pomodoro hazır (25 dk odak, 5 dk mola)") })
        let fr = Ui.row()
        fr.setPadding(0, Ui.dp(6), 0, 0)
        if Focus.running() {
            fr.addView(Ui.btn("⏹ Durdur", { Focus.stop(); a.render() }), a.wlp(0))
        } else {
            fr.addView(Ui.btn("⏱ Odak 25 dk", { Focus.start(25, false); a.render() }), a.wlp(0))
            fr.addView(Ui.btn("☕ Mola 5 dk", { Focus.start(5, true); a.render() }), a.wlp(1))
        }
        c.addView(fr)
        let r = Ui.row()
        r.setPadding(0, Ui.dp(8), 0, 0)
        r.addView(Ui.btn("🏃 Spor", { a.go(Pages.SPORT) }), a.wlp(0))
        r.addView(Ui.btn("💬 Asistan", { a.go(Pages.ASSIST) }), a.wlp(1))
        c.addView(r)
        let w = LinearLayout()
        w.addView(c, cardLp())
        return w
    }

    static func recipe(_ a: MainActivity, _ fi: Int) { Recipes.detail(a, fi) }
}

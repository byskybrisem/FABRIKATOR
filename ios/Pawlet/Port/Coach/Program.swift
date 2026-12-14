import UIKit

// Program.java: hedef programı. Mevcut → hedef kilo için güvenli tempo (haftada vücut ağırlığının %0,5-1'i), günlük kalori/makro,
// haftalık antrenman ve aylık plan. Tüm sayılar burada kuralla hesaplanır; yapay zekâ koç yalnızca açıklar. Tıbbi tavsiye değildir.
// Java float → CGFloat. Context düştü.

enum Program {
    static let PACE = ["Yavaş ve rahat", "Dengeli", "Hızlı (üst sınır)"]
    static var PCT_LOSS: [CGFloat] = [0.005, 0.0075, 0.01], PCT_GAIN: [CGFloat] = [0.0025, 0.0035, 0.005]
    static func sp() -> SharedPreferences { SharedPreferences.p }
    static func active() -> Bool { sp().getInt("pg_target", 0) > 0 }
    static func cur() -> CGFloat {
        let d = Sport.day()
        for i in 0..<400 { let w = sp().getFloat("w_\(d - i)", -1); if w > 0 { return w } }
        return CGFloat(sp().getInt("d_kg", 70))
    }
    static func start() -> CGFloat { sp().getFloat("pg_start", cur()) }
    static func target() -> Int { sp().getInt("pg_target", 0) }
    static func pace() -> Int { max(0, min(2, sp().getInt("pg_pace", 1))) }
    static func loss() -> Bool { CGFloat(target()) < cur() }
    static func bmr(_ kg: CGFloat) -> Int {
        let s = sp()
        let cm = CGFloat(s.getInt("d_cm", 170)), age = CGFloat(s.getInt("d_age", 25))
        return jround(10 * kg + 6.25 * cm - 5 * age + (s.getBoolean("d_male", true) ? 5 : -161))
    }
    static func tdee(_ kg: CGFloat) -> Int { jround(CGFloat(bmr(kg)) * Diet.ACT_F[max(0, min(4, sp().getInt("d_act", 2)))]) }
    static func floor(_ kg: CGFloat) -> Int { max(bmr(kg), sp().getBoolean("d_male", true) ? 1500 : 1200) }
    /** kg için haftalık değişim (kg) ve günlük kalori: {haftalık, kcal} */
    static func week(_ kg: CGFloat, _ tgt: Int, _ pace: Int) -> [CGFloat] {
        let lose = CGFloat(tgt) < kg
        let t = tdee(kg)
        if abs(kg - CGFloat(tgt)) < 0.3 { return [0, CGFloat(t)] }
        if lose {
            var wk = min(1, kg * PCT_LOSS[pace])
            let def = wk * 7700 / 7
            var kc = jround(CGFloat(t) - def)
            let fl = floor(kg)
            if kc < fl { kc = fl; wk = CGFloat((t - kc) * 7) / 7700 }
            return [-wk, CGFloat(kc)]
        }
        let wk = min(0.5, kg * PCT_GAIN[pace])
        return [wk, CGFloat(jround(CGFloat(t) + wk * 7700 / 7))]
    }
    static func kcal() -> Int { max(floor(cur()), ji(week(cur(), target(), pace())[1]) + Weekly.adj()) }
    static func protein() -> Int {
        let kg = cur()
        return jround(min(kg, CGFloat(target() + 15)) * (loss() ? 1.8 : 1.9))
    }
    /** haftalık simülasyon: hafta hafta kilo; en fazla 3 yıl */
    static func sim() -> [[CGFloat]] {
        var l: [[CGFloat]] = []
        var kg = cur()
        let tgt = target(), p = pace()
        for _ in 0..<156 {
            let x = week(kg, tgt, p)
            l.append([kg, x[1]])
            if x[0] == 0 { break }
            let n = kg + x[0]
            if (x[0] < 0 && n <= CGFloat(tgt)) || (x[0] > 0 && n >= CGFloat(tgt)) { l.append([CGFloat(tgt), CGFloat(tdee(CGFloat(tgt)))]); break }
            kg = n
        }
        return l
    }
    static func date(_ weeks: Int) -> String {
        let d = Calendar.current.date(byAdding: .day, value: weeks * 7, to: Date()) ?? Date()
        let f = DateFormatter()
        f.locale = Locale(identifier: "tr")
        f.dateFormat = "dd MMMM yyyy"
        return f.string(from: d)
    }

    // haftalık antrenman şablonu [hedef][gün] = egzersiz indeksleri ya da -1 dinlenme; süre dk
    static let DAYS = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"]
    static func day(_ lose: Bool, _ month: Int) -> [String] {
        let m = min(month, 3)
        let w = "\(30 + m * 5) dk tempolu yürüyüş", s = "Kuvvet: squat, şınav, lunge, plank · \(2 + min(m, 2)) set"
        return lose ? [s, w, "Hafif: 20 dk esneme veya yoga", s, w, "Uzun yürüyüş \(45 + m * 10) dk ya da bisiklet", "Dinlenme · hafif yürüyüş"]
            : ["Alt vücut: squat, lunge · \(3 + min(m, 1)) set", "Üst vücut: şınav, dambıl · \(3 + min(m, 1)) set", "Dinlenme", "Tüm vücut + plank", "20 dk kardiyo", "Kuvvet tekrarı (zayıf bölge)", "Dinlenme"]
    }

    // ---------- ekran
    static func page(_ a: MainActivity) {
        let sp = Program.sp()
        if !active() {
            let c = Ui.card("🎯 Hedef programı")
            c.addView(Pages.line(a, "Şu anki ve hedef kilonu gir; güvenli bir tempoyla günlük kalori, haftalık antrenman ve aylık plan çıkaralım.", 14, Ui.TEXT, false))
            setup(a, c)
            a.page.addView(c, Pages.cardLp())
            return
        }
        let kg = cur()
        let tgt = target()
        let s = sim()
        let weeks = max(0, s.count - 1)
        let now = week(kg, tgt, pace())
        let lose = CGFloat(tgt) < kg
        let st = start(), done = abs(st - kg), all = max(0.1, abs(st - CGFloat(tgt)))
        let h = Ui.card("🎯 \(jround(st)) kg → \(tgt) kg")
        h.addView(Pages.line(a, "Şimdi " + Food.fmt(CGFloat(jround(kg * 10)) / 10) + " kg · " + (weeks == 0 ? "hedefe ulaştın! 🎉" : "tahmini hedef: " + date(weeks) + " (\(weeks) hafta)"), 15, Ui.TEXT, true))
        let pb = ProgressBar(nil, android.R.attr.progressBarStyleHorizontal)
        pb.setMax(1000)
        pb.setProgress(ji(min(1, done / all) * 1000))
        pb.setProgressTintList(ColorStateList.valueOf(Ui.ACC))
        pb.setProgressBackgroundTintList(ColorStateList.valueOf(Ui.LINE))
        let pl = LinearLayout.LayoutParams(-1, Ui.dp(12))
        pl.topMargin = Ui.dp(8)
        h.addView(pb, pl)
        h.addView(Pages.line(a, "%\(jround(min(1, done / all) * 100)) tamamlandı · tempo: " + PACE[pace()] + " (haftada ~" + Food.fmt(CGFloat(jround(abs(now[0]) * 100)) / 100) + " kg)", 12.5, Ui.SUB, false))
        let r = Ui.row()
        r.setPadding(0, Ui.dp(10), 0, 0)
        r.addView(Ui.primary("⚖️ Tartıl", { weigh(a) }), a.wlp(0))
        r.addView(Ui.btn("🤖 Koç açıklasın", { explain(a) }), a.wlp(1))
        h.addView(r)
        a.page.addView(h, Pages.cardLp())
        Weekly.card(a, a.page)
        // günlük
        let kc = jround(CGFloat(max(floor(kg), ji(now[1]) + Weekly.adj())) / 10) * 10
        let pr = protein(), fat = jround(CGFloat(kc) * 0.28 / 9), cb = max(0, jround(CGFloat(kc - pr * 4 - fat * 9) / 4))
        let d = Ui.card("📅 Günlük plan")
        d.addView(Pages.line(a, "\(kc) kcal · protein \(pr) g · karb \(cb) g · yağ \(fat) g", 16, Ui.TEXT, true))
        d.addView(Pages.line(a, "Su ~" + pgF(Float(Diet.waterMl()) / 1000) + " L · günlük " + (lose ? "8.000+" : "6.000+") + " adım · uyku 7-9 saat", 13, Ui.SUB, false))
        if lose && kc <= floor(kg) + 5 { d.addView(Pages.line(a, "ℹ️ Kalori güvenli alt sınırda; daha hızlı gitmek yerine tempo uzatıldı.", 12, Ui.MUTED, false)) }
        let dw = (Calendar.current.component(.weekday, from: Date()) + 5) % 7
        let month = (Sport.day() - sp.getLong("pg_day", Sport.day())) / 30
        let wk = day(lose, month)
        d.addView(Pages.line(a, "Bugün (" + DAYS[dw] + "): " + wk[dw], 14, Ui.ACC, true))
        let menu = Ui.btn("🥗 Bu kaloriye uygun menü", { Pages.stab = 2; a.render() })
        let ml = LinearLayout.LayoutParams(-1, -2)
        ml.topMargin = Ui.dp(8)
        d.addView(menu, ml)
        a.page.addView(d, Pages.cardLp())
        // haftalık
        let w = Ui.card("🗓 Bu hafta")
        for i in 0..<7 {
            let t = Pages.line(a, DAYS[i] + "  ·  " + wk[i], 13.5, i == dw ? Ui.ACC : Ui.TEXT, i == dw)
            t.setPadding(0, Ui.dp(4), 0, Ui.dp(4))
            w.addView(t)
        }
        a.page.addView(w, Pages.cardLp())
        // aylık
        let m = Ui.card("📈 Aylık plan")
        let months = min(12, (weeks + 3) / 4)
        for i in 0...months {
            let wi = min(s.count - 1, i * 4)
            let mk = s[wi][0]
            let mkc = jround(s[wi][1] / 10) * 10
            let f = i == 0 ? "Şimdi" : "\(i). ay sonu"
            m.addView(Pages.line(a, f + ": ~" + Food.fmt(CGFloat(jround(mk * 10)) / 10) + " kg · \(mkc) kcal/gün" + (i > 0 ? " · " + focus(lose, i) : ""), 13.5, i == 0 ? Ui.TEXT : Ui.SUB, i == 0))
        }
        if weeks > 48 { m.addView(Pages.line(a, "…ve sonrası aynı tempoyla. Uzun yol, küçük adımlarla en sağlam yol.", 12.5, Ui.MUTED, false)) }
        m.addView(Pages.line(a, "Her tartıldığında plan yeni kilona göre güncellenir.", 12, Ui.MUTED, false))
        a.page.addView(m, Pages.cardLp())
        Measure.card(a, a.page)
        let e = Ui.card("⚙ Programı düzenle")
        setup(a, e)
        e.addView(Pages.line(a, Habit.DISCLAIMER, 11.5, Ui.MUTED, false))
        a.page.addView(e, Pages.cardLp())
    }
    static func focus(_ lose: Bool, _ m: Int) -> String {
        lose ? (m == 1 ? "alışkanlık kur, yürüyüşü oturt" : m == 2 ? "kuvveti artır, set ekle" : m == 3 ? "kardiyoyu uzat" : "koru ve çeşitlendir")
            : (m == 1 ? "tekniği oturt" : m == 2 ? "ağırlık/tekrar artır" : "hacmi artır, proteini koru")
    }
    static func setup(_ a: MainActivity, _ c: LinearLayout) {
        let sp = Program.sp()
        let now = Onboard.num(jround(cur())), tg = Onboard.num(active() ? target() : max(40, jround(cur()) - 10))
        let r = Ui.row()
        r.addView(Onboard.field("Şu an (kg)", now), a.wlp(0))
        r.addView(Onboard.field("Hedef (kg)", tg), a.wlp(1))
        c.addView(r)
        c.addView(Onboard.lbl("Tempo"))
        let p = Onboard.Ref(pace())
        let pr = Ui.row()
        var pb: [TextView] = []
        for i in 0..<3 {
            let k = i
            let b = Recipes.chip(PACE[i], i == p.v)
            b.setGravity(Gravity.CENTER)
            b.setTextSize(12)
            b.setOnClickListener {
                p.v = k
                for j in 0..<pb.count { Recipes.paintChip(pb[j], j == k) }
            }
            pb.append(b)
            pr.addView(b, a.wlp(i))
        }
        c.addView(pr)
        let br = Ui.row()
        br.setPadding(0, Ui.dp(12), 0, 0)
        br.addView(Ui.primary(active() ? "Planı güncelle" : "Planımı çıkar", {
            let n = Onboard.v(now, 0), t = Onboard.v(tg, 0)
            if n < 30 || t < 30 { a.toast("Kiloları kontrol et"); return }
            let hm = CGFloat(sp.getInt("d_cm", 170)) / 100
            if CGFloat(t) / (hm * hm) < 18.5 { a.toast("Bu hedef boyuna göre çok düşük (VKİ < 18,5). Daha güvenli bir hedef seçelim."); return }
            let g = t < n ? 0 : t > n ? 1 : 4
            sp.edit().putInt("d_kg", n).putFloat("w_\(Sport.day())", CGFloat(n)).putInt("pg_target", t).putInt("pg_pace", p.v)
                .putFloat("pg_start", active() ? start() : CGFloat(n)).putLong("pg_day", active() ? sp.getLong("pg_day", Sport.day()) : Sport.day())
                .putInt("d_goal", g).apply()
            Kb.setGoal(0, g)
            Needs.addXp(10)
            a.toast("Planın hazır 🎯")
            a.render()
            a.scroll.scrollTo(0, 0)
        }), a.wlp(0))
        if active() {
            br.addView(Ui.btn("Sıfırla", {
                sp.edit().remove("pg_target").remove("pg_start").remove("pg_day").apply()
                a.render()
            }), a.wlp(1))
        }
        c.addView(br)
    }
    static func weigh(_ a: MainActivity) {
        let e = Onboard.num(jround(cur()))
        e.setInputType(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_DECIMAL)
        e.setText(Food.fmt(CGFloat(jround(cur() * 10)) / 10))
        let f = Ui.col()
        f.setPadding(Ui.dp(20), Ui.dp(8), Ui.dp(20), 0)
        f.addView(e)
        Sheet().setTitle("Bugünkü kilon").setView(f).setPositiveButton("Kaydet", { _, _ in
            guard let pv = Double(pgTrim(e.getText()).replacingOccurrences(of: ",", with: ".")) else { return }
            let v = CGFloat(pv)
            if v < 30 || v > 300 { return }
            let old = cur()
            sp().edit().putFloat("w_\(Sport.day())", v).putInt("d_kg", jround(v)).apply()
            Needs.addXp(5)
            let m = abs(v - old) < 0.05 ? "Kaydedildi. Kilo günden güne dalgalanır; haftalık eğilime bakıyoruz."
                : (loss() ? (v < old ? "Güzel bir adım! Plan yeni kilona göre güncellendi." : "Tartı bazen su yüzünden oynar, sorun değil. Haftalık ortalamaya bakalım.")
                    : (v > old ? "İlerliyorsun! Plan güncellendi." : "Dalgalanma normal. Proteini ve antrenmanı korumaya devam."))
            a.toast(m)
            Coach.say(m, Voice.SAKIN)
            a.render()
        }).setNegativeButton("Vazgeç", nil).show()
    }
    static func explain(_ a: MainActivity) {
        let kg = cur()
        let tgt = target()
        let now = week(kg, tgt, pace())
        let weeks = max(0, sim().count - 1)
        let base = (CGFloat(tgt) < kg
            ? "Günde yaklaşık \(jround(CGFloat(tdee(kg)) - now[1])) kcal açıkla haftada ~" + Food.fmt(CGFloat(jround(-now[0] * 100)) / 100) + " kg verirsin. "
            : "Günde yaklaşık \(jround(now[1] - CGFloat(tdee(kg)))) kcal fazlayla haftada ~" + Food.fmt(CGFloat(jround(now[0] * 100)) / 100) + " kg alırsın. ")
            + "Bu tempoyla hedefe \(weeks) haftada ulaşırsın. Protein kas kaybını önler, kuvvet antrenmanı metabolizmayı korur. Bir haftayı kaçırmak planı bozmaz; önemli olan genel eğilim."
        if Llm.ready() && Llm.supported() {
            a.toast("Koç düşünüyor…")
            Llm.ask("Program: \(jround(kg)) kg → \(tgt) kg, günlük \(jround(now[1])) kcal, protein \(protein()) g, \(weeks) hafta. " + base,
                    "Bu planı bana kısaca ve cesaretlendirerek açıkla.", { ans in
                let s: String? = pgOpt(ans)
                Sheet().setTitle("🤖 Koç").setMessage(s ?? base).setPositiveButton("Tamam", nil).show()
            })
        } else {
            Sheet().setTitle("🤖 Koç").setMessage(base).setPositiveButton("Tamam", nil).show()
        }
    }
}

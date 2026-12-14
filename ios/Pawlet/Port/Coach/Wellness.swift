import UIKit

// Wellness.java: kategori araçları (kural tabanlı, çevrimdışı, veriler cihazda): Odak istatistiği + nefes,
// Uyku kaydı + yatma saati hesabı, Dost (gerçek evcil hayvan bakımı + ruh hali).
// getSharedPreferences("well",0) → Wellness.SP ("well." öneki). android TimePickerDialog/DatePickerDialog yok:
// pickTime/pickDate aynı işi UIDatePicker'lı Sheet ile yapar (24 saat, tr).

enum Wellness {
    static let SP = SharedPreferences(UserDefaults(suiteName: "group.com.pawlet.islandpet") ?? .standard, "well.")
    static func sp() -> SharedPreferences { SP }
    static func get(_ k: String, _ day: Int) -> Int { sp().getInt(k + "_\(day)", 0) }
    static func put(_ k: String, _ day: Int, _ v: Int) { sp().edit().putInt(k + "_\(day)", v).apply() }
    static func sum7(_ k: String) -> Int {
        let d = Sport.day()
        var s = 0
        for i in 0..<7 { s += get(k, d - i) }
        return s
    }
    static func days7(_ k: String) -> Int {
        let d = Sport.day()
        var n = 0
        for i in 0..<7 where get(k, d - i) > 0 { n += 1 }
        return n
    }
    static func line(_ a: MainActivity, _ s: String, _ sz: CGFloat, _ col: Int, _ b: Bool) -> TextView { Pages.line(a, s, sz, col, b) }
    static func bars(_ a: MainActivity, _ k: String, _ target: Int) -> UIView {
        let r = Ui.row()
        r.setGravity(Gravity.BOTTOM)
        r.setPadding(0, Ui.dp(8), 0, 0)
        let d = Sport.day()
        var mx = max(1, target)
        var v = [Int](repeating: 0, count: 7)
        for i in 0..<7 { v[i] = get(k, d - 6 + i); mx = max(mx, v[i]) }
        for i in 0..<7 {
            let col = Ui.col()
            col.setGravity(Gravity.CENTER_HORIZONTAL | Gravity.BOTTOM)
            let bar = View()
            bar.setBackground(Ui.bg(v[i] > 0 ? (target > 0 && v[i] >= target ? Ui.OK : Ui.ACC) : 0x22000000, 0, 6))
            col.addView(bar, LinearLayout.LayoutParams(Ui.dp(14), Ui.dp(4 + 56 * CGFloat(v[i]) / CGFloat(mx))))
            col.addView(Ui.text(i == 6 ? "bugün" : String(i - 6), 9, Ui.SUB, false))
            r.addView(col, LinearLayout.LayoutParams(0, -2, 1))
        }
        return r
    }

    // ---------- ODAK ----------
    static func addFocus(_ min: Int) {
        let d = Sport.day()
        put("focus", d, get("focus", d) + min)
        put("fses", d, get("fses", d) + 1)
    }
    static func focus(_ a: MainActivity) {
        let c = Ui.card("🎯 Odak")
        let d = Sport.day()
        c.addView(line(a, "Bugün \(get("focus", d)) dk · \(get("fses", d)) tur", 18, Ui.TEXT, true))
        c.addView(line(a, "Son 7 gün: \(sum7("focus")) dk, \(days7("focus")) gün çalıştın", 13, Ui.SUB, false))
        c.addView(bars(a, "focus", 100))
        if Focus.running() {
            let t = line(a, "", 28, Ui.ACC, true)
            t.setGravity(Gravity.CENTER)
            c.addView(t)
            pgLive(a) { t.setText((Focus.brk ? "Mola " : "Odak ") + Sport.fmt(Focus.left())) }
            c.addView(Ui.btn("Durdur", { Focus.stop(); a.render() }))
        } else {
            let r = Ui.row()
            r.setPadding(0, Ui.dp(8), 0, 0)
            let m = [25, 50, 15]
            let l = ["25 dk odak", "50 dk derin", "15 dk kısa"]
            for i in 0..<3 {
                let mm = m[i]
                r.addView(Ui.btn(l[i], { Focus.start(mm, false); a.render() }), a.wlp(i))
            }
            c.addView(r)
        }
        c.addView(line(a, "İpucu: 25 dk çalış + 5 dk mola (Pomodoro). 4 turdan sonra 15-30 dk uzun mola. Bildirimleri kapat, telefonu görüş alanından çıkar.", 12, Ui.SUB, false))
        a.page.addView(c, Pages.cardLp())
        let b = Ui.card("🫁 Nefes egzersizi")
        b.addView(line(a, "Sınav kaygısı veya dağınıklıkta: 4 sn al, 4 sn tut, 6 sn ver. 1 dakika yeter.", 13, Ui.TEXT, false))
        b.addView(Ui.primary("1 dakika başlat", { breathe(a) }))
        a.page.addView(b, Pages.cardLp())
    }
    static func breathe(_ a: MainActivity) {
        let t = Ui.text("Hazır ol", 26, 0xFFFFFFFF, true)
        t.setGravity(Gravity.CENTER)
        t.setPadding(Ui.dp(24), Ui.dp(40), Ui.dp(24), Ui.dp(40))
        t.setBackground(Ui.bg(0xFF1E2230, 0, 18))
        let dlg = Sheet().setView(t).setNegativeButton("Bitir", nil).show()
        let t0 = JSys.currentTimeMillis()
        let h = Handler(Looper.getMainLooper())
        let tick = Onboard.Ref<Runnable?>(nil)
        tick.v = Runnable {
            if !dlg.isShowing() { tick.v = nil; return }
            let e = (JSys.currentTimeMillis() - t0) / 1000
            if e >= 60 {
                t.setText("Tamam 🌿")
                Coach.say("Harika. Şimdi devam edebilirsin.", Voice.SAKIN)
                tick.v = nil
                return
            }
            let p = e % 14
            let s = p < 4 ? "Nefes al… \(4 - p)" : p < 8 ? "Tut… \(8 - p)" : "Yavaşça ver… \(14 - p)"
            t.setText(s)
            t.setScaleX(p < 4 ? 1 + CGFloat(p) * 0.06 : p < 8 ? 1.24 : 1.24 - CGFloat(p - 8) * 0.04)
            t.setScaleY(t.getScaleX())
            if let r = tick.v { h.postDelayed(r, 250) }
        }
        if let r = tick.v { h.post(r) }
    }

    // ---------- UYKU ----------
    /** yatış ve kalkış dakikası (gece yarısından) ile süre */
    static func dur(_ bed: Int, _ wake: Int) -> Int {
        var d = wake - bed
        if d <= 0 { d += 1440 }
        return d
    }
    static func hm(_ m0: Int) -> String {
        let m = ((m0 % 1440) + 1440) % 1440
        return String(format: "%02d:%02d", m / 60, m % 60)
    }
    static func logSleep(_ bed: Int, _ wake: Int) {
        let d = Sport.day()
        put("sleep", d, dur(bed, wake))
        put("bed", d, bed + 1)
        sp().edit().putInt("last_bed", bed).putInt("last_wake", wake).apply()
    }
    /** 90 dk döngü + 15 dk uykuya dalma ile önerilen yatış saatleri */
    static func bedtimes(_ wake: Int) -> [Int] { [wake - 15 - 6 * 90, wake - 15 - 5 * 90, wake - 15 - 4 * 90] }
    static func sleep(_ a: MainActivity) {
        let c = Ui.card("🌙 Uyku")
        let d = Sport.day()
        let today = get("sleep", d)
        let n = days7("sleep"), avg = n == 0 ? 0 : sum7("sleep") / n
        c.addView(line(a, today > 0 ? "Bu gece: \(today / 60) sa \(today % 60) dk" : "Bu geceyi henüz kaydetmedin", 18, Ui.TEXT, true))
        if n > 0 {
            var debt = 0
            for i in 0..<7 { let v = get("sleep", d - i); if v > 0 { debt += max(0, 480 - v) } }
            c.addView(line(a, "7 gün ortalaması \(avg / 60) sa \(avg % 60) dk · uyku borcu \(debt / 60) sa \(debt % 60) dk", 13, avg >= 420 ? Ui.OK : Ui.BAD, true))
        }
        c.addView(bars(a, "sleep", 420))
        let lb = sp().getInt("last_bed", 23 * 60), lw = sp().getInt("last_wake", 7 * 60)
        let bw = Onboard.Ref([lb, lw])
        let r = Ui.row()
        r.setPadding(0, Ui.dp(8), 0, 0)
        let bb = Ui.btn("Yattım " + hm(bw.v[0]), {}), wb = Ui.btn("Kalktım " + hm(bw.v[1]), {})
        bb.setOnClickListener { pickTime(bw.v[0] / 60, bw.v[0] % 60) { h, m in bw.v[0] = h * 60 + m; bb.setText("Yattım " + hm(bw.v[0])) } }
        wb.setOnClickListener { pickTime(bw.v[1] / 60, bw.v[1] % 60) { h, m in bw.v[1] = h * 60 + m; wb.setText("Kalktım " + hm(bw.v[1])) } }
        r.addView(bb, a.wlp(0))
        r.addView(wb, a.wlp(1))
        c.addView(r)
        c.addView(Ui.primary("Kaydet", {
            logSleep(bw.v[0], bw.v[1])
            let m = dur(bw.v[0], bw.v[1])
            a.toast("\(m / 60) sa \(m % 60) dk kaydedildi")
            if m >= 420 { Needs.addXp(5) }
            a.render()
        }))
        a.page.addView(c, Pages.cardLp())
        let k = Ui.card("⏰ Ne zaman yatmalıyım?")
        let wake = sp().getInt("wake_goal", 7 * 60)
        let bt = bedtimes(wake)
        k.addView(line(a, "Kalkış " + hm(wake) + " için yatış: " + hm(bt[0]) + " (9 sa) · " + hm(bt[1]) + " (7.5 sa) · " + hm(bt[2]) + " (6 sa)", 14, Ui.TEXT, true))
        k.addView(line(a, "90 dakikalık uyku döngüleri ve ~15 dk uykuya dalma süresiyle hesaplanır. Yetişkinler için en az 7 saat önerilir (AASM).", 12, Ui.SUB, false))
        k.addView(Ui.btn("Kalkış saatini değiştir", {
            pickTime(wake / 60, wake % 60) { h, m in sp().edit().putInt("wake_goal", h * 60 + m).apply(); a.render() }
        }))
        a.page.addView(k, Pages.cardLp())
        let w = Ui.card("🛏 Uyku öncesi")
        for s in ["Yatmadan 1 saat önce ekranı kıs, mavi ışığı azalt", "Öğleden sonra kafeini bırak (yarı ömrü ~5 saat)", "Oda serin (18-20°C), karanlık ve sessiz olsun", "Her gün aynı saatte kalk, hafta sonu da"] {
            w.addView(line(a, "• " + s, 13, Ui.TEXT, false))
        }
        a.page.addView(w, Pages.cardLp())
    }

    // ---------- DOST (gerçek evcil hayvan + ruh hali) ----------
    static let MOOD = ["😞", "🙁", "😐", "🙂", "😄"]
    static let CARE_CAT = ["Mama", "Taze su", "Kum temizliği", "Oyun (15 dk)", "Tüy tarama"], CARE_DOG = ["Mama", "Taze su", "Yürüyüş (2x)", "Oyun (15 dk)", "Tüy tarama"]
    static func dost(_ a: MainActivity) {
        let m = Ui.card("💛 Bugün nasılsın?")
        let d = Sport.day()
        let cur = get("mood", d)
        let r = Ui.row()
        for i in 0..<5 {
            let v = i + 1
            let b = Ui.btn(MOOD[i], {
                put("mood", d, v)
                Needs.addXp(2)
                a.toast(v <= 2 ? "Yanındayım. Kısa bir nefes egzersizi iyi gelebilir." : "Bunu duyduğuma sevindim!")
                a.render()
            })
            if cur == v { Ui.sel(b, true) }
            r.addView(b, a.wlp(i))
        }
        m.addView(r)
        let n = days7("mood")
        if n > 0 { m.addView(line(a, "7 günlük ortalama: " + MOOD[max(0, min(4, jround(CGFloat(sum7("mood")) / CGFloat(n)) - 1))] + " (\(n) gün)", 13, Ui.SUB, false)) }
        m.addView(line(a, "Uzun süre kendini kötü hissediyorsan bir yakınınla ya da bir uzmanla konuş. Acil durumda 112.", 11.5, Ui.SUB, false))
        a.page.addView(m, Pages.cardLp())
        let dog = sp().getBoolean("pet_dog", false)
        let care = dog ? CARE_DOG : CARE_CAT
        let c = Ui.card("🐾 Gerçek dostunun bakımı")
        c.addView(a.seg(["🐱 Kedi", "🐶 Köpek"], dog ? 1 : 0, { k in sp().edit().putBoolean("pet_dog", k == 1).apply(); a.render() }))
        let done = get("care", d)
        for i in 0..<care.count {
            let bit = 1 << i
            let on = (done & bit) != 0
            let t = Ui.btn((on ? "✓ " : "○ ") + care[i], { put("care", d, get("care", d) ^ bit); a.render() })
            if on { Ui.sel(t, true) }
            let lp = LinearLayout.LayoutParams(-1, -2)
            lp.topMargin = Ui.dp(4)
            c.addView(t, lp)
        }
        let vet = sp().getLong("vet_at", 0)
        let now = JSys.currentTimeMillis()
        let vf = DateFormatter()
        vf.locale = Locale(identifier: "tr")
        vf.dateFormat = "d MMM yyyy"
        c.addView(line(a, vet == 0 ? "Veteriner/aşı tarihi girilmedi" : "Sonraki veteriner/aşı: " + vf.string(from: Date(timeIntervalSince1970: Double(vet) / 1000)) + (vet < now ? " (geçti!)" : ""),
                       13, vet > 0 && vet < now ? Ui.BAD : Ui.TEXT, true))
        c.addView(Ui.btn("Tarih seç", {
            pickDate { y, mo, da in
                var dc = DateComponents()
                dc.year = y; dc.month = mo + 1; dc.day = da; dc.hour = 10; dc.minute = 0
                let dt = Calendar.current.date(from: dc) ?? Date()
                sp().edit().putLong("vet_at", Int(dt.timeIntervalSince1970 * 1000)).apply()
                a.render()
            }
        }))
        a.page.addView(c, Pages.cardLp())
        let t = Ui.card("⚠ Zehirli olabilir")
        t.addView(line(a, dog ? "Köpekler: çikolata, üzüm/kuru üzüm, soğan/sarımsak, ksilitol (sakız), avokado, alkol, kafein, pişmiş kemik."
            : "Kediler: zambak (tüm türleri), soğan/sarımsak, çikolata, üzüm, alkol, kafein, parasetamol, köpek pire ilacı (permetrin).", 13, Ui.TEXT, false))
        t.addView(line(a, "Şüphede hemen veterinerini ara.", 12, Ui.SUB, false))
        a.page.addView(t, Pages.cardLp())
    }

    // ---------- FIT ----------
    static func fit(_ a: MainActivity) {
        let c = Ui.card("🏋 Doğru form rehberi")
        c.addView(line(a, "Bir harekete dokun: doğru formun canlı çizimi ve dikkat edilecekler.", 13, Ui.SUB, false))
        for r0 in stride(from: 0, to: 16, by: 2) {
            let r = Ui.row()
            r.setPadding(0, Ui.dp(3), 0, Ui.dp(3))
            for j in 0..<2 {
                let k = r0 + j
                r.addView(Ui.btn(Sport.ICON[k] + " " + Sport.NAME[k], { FormArt.show(k) }), a.wlp(j))
            }
            c.addView(r)
        }
        a.page.addView(c, Pages.cardLp())
        let w = Ui.card("Bu hafta")
        w.addView(line(a, "\(Sport.week()) dk antrenman · DSÖ önerisi haftada 150-300 dk orta yoğunluk", 14, Ui.TEXT, true))
        let p = min(100, Sport.week() * 100 / 150)
        w.addView(line(a, "Hedefin %\(p)'i tamam", 13, p >= 100 ? Ui.OK : Ui.ACC, true))
        a.page.addView(w, Pages.cardLp())
    }

    /** kategori ile aracı açar */
    static func tool(_ a: MainActivity, _ cat: Int) {
        switch cat {
        case 0: fit(a)
        case 1: Pages.diet(a)
        case 2: Wellness.focus(a)
        case 3: Wellness.sleep(a)
        default: dost(a)
        }
    }
    /** yapay zekâya verilecek kişisel özet (sadece cihazda kullanılır) */
    static func summary() -> String {
        let d = Sport.day()
        var b = ""
        b += "bugün odak \(get("focus", d)) dk; "
        let n = days7("sleep")
        if n > 0 {
            let h = Float(sum7("sleep") / n) / 60
            b += "7 gün uyku ort. " + (h > 0 ? String(format: "%.1f sa; ", locale: Locale(identifier: "en_US_POSIX"), Double(h)) : "")
        }
        let mo = get("mood", d)
        if mo > 0 { b += "ruh hali \(mo)/5; " }
        return b
    }

    // ---------- Android TimePickerDialog / DatePickerDialog karşılığı
    static func pickTime(_ h: Int, _ m: Int, _ on: @escaping (Int, Int) -> Void) {
        let p = UIDatePicker()
        p.datePickerMode = .time
        p.preferredDatePickerStyle = .wheels
        p.locale = Locale(identifier: "tr_TR")
        p.date = Calendar.current.date(bySettingHour: max(0, min(23, h)), minute: max(0, min(59, m)), second: 0, of: Date()) ?? Date()
        let box = Ui.col()
        box.setPadding(Ui.dp(12), Ui.dp(8), Ui.dp(12), 0)
        box.addView(p, LinearLayout.LayoutParams(-1, Ui.dp(216)))
        _ = Sheet().setView(box).setPositiveButton("Tamam", { _, _ in
            let k = Calendar.current.dateComponents([.hour, .minute], from: p.date)
            on(k.hour ?? 0, k.minute ?? 0)
        }).setNegativeButton("Vazgeç", nil).show()
    }
    /** on(yıl, ay 0-11, gün) — Java DatePickerDialog gibi */
    static func pickDate(_ on: @escaping (Int, Int, Int) -> Void) {
        let p = UIDatePicker()
        p.datePickerMode = .date
        p.preferredDatePickerStyle = .wheels
        p.locale = Locale(identifier: "tr_TR")
        p.date = Date()
        let box = Ui.col()
        box.setPadding(Ui.dp(12), Ui.dp(8), Ui.dp(12), 0)
        box.addView(p, LinearLayout.LayoutParams(-1, Ui.dp(216)))
        _ = Sheet().setView(box).setPositiveButton("Tamam", { _, _ in
            let k = Calendar.current.dateComponents([.year, .month, .day], from: p.date)
            on(k.year ?? 2000, (k.month ?? 1) - 1, k.day ?? 1)
        }).setNegativeButton("Vazgeç", nil).show()
    }
}

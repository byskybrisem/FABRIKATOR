import UIKit

/// Home.java: yeni ana sayfa — tam genişlik oda, karşılama, pet kartı, ihtiyaç şeridi, görevler, son antrenman, öneri, pet bandı.
enum Home {
    static let LIGHT = 0xFFF6E7D4, LIGHT_T = 0xFF3A2A20, LIGHT_S = 0xFF8A6E55

    static func rnd(_ c: Int, _ r: CGFloat) -> GradientDrawable { Ui.bg(c, 0, r) }
    static func t(_ s: String, _ sz: CGFloat, _ col: Int, _ b: Bool) -> TextView { Ui.text(s, sz, col, b) }
    static func hello() -> String {
        let h = Calendar.current.component(.hour, from: Date())
        return h < 5 ? "İyi geceler!" : h < 12 ? "Günaydın!" : h < 18 ? "İyi günler!" : h < 22 ? "İyi akşamlar!" : "İyi geceler!"
    }
    static func lp(_ l: Int, _ t: Int, _ r: Int, _ b: Int) -> LinearLayout.LayoutParams {
        let p = LinearLayout.LayoutParams(-1, -2)
        p.setMargins(Ui.dp(l), Ui.dp(t), Ui.dp(r), Ui.dp(b))
        return p
    }
    static func circle(_ s: String, _ r: @escaping () -> Void) -> TextView {
        let b = t(s, 18, Ui.TEXT, false)
        b.setGravity(Gravity.CENTER)
        b.setBackground(rnd(0xCC1A1310, 22))
        b.setOnClickListener { r() }
        b.setOnTouchListener(Ui.PRESS)
        return b
    }

    static func build(_ a: MainActivity) {
        Needs.update()
        let W = a.getResources().getDisplayMetrics().widthPixels
        let heroH = ji(CGFloat(W) * 0.78)
        // ---- kahraman alanı: oda + üst bilgi
        let hero = FrameLayout()
        hero.setClipChildren(true)
        let room = RoomView()
        a.room = room
        let rl = FrameLayout.LayoutParams(ji(CGFloat(heroH) * 2), heroH, Gravity.CENTER_HORIZONTAL | Gravity.BOTTOM)
        hero.addView(room, rl)
        let shade = View()
        shade.setBackground(GradientDrawable(.TOP_BOTTOM, [0xE61A1310, 0x661A1310, 0x00000000, 0x991A1310]))
        hero.addView(shade, FrameLayout.LayoutParams(-1, -1))
        let top = Ui.row()
        top.setPadding(Ui.dp(18), Ui.dp(12), Ui.dp(14), 0)
        let logo = t("🐾 PAWLET", 22, 0xFFFFFFFF, true)
        logo.setLetterSpacing(0.06)
        top.addView(logo, LinearLayout.LayoutParams(0, -2, 1))
        let coin = t("🪙 \(Coins.get())", 14, 0xFFFFE7B0, true)
        coin.setBackground(rnd(0xCC1A1310, 16))
        coin.setPadding(Ui.dp(12), Ui.dp(8), Ui.dp(12), Ui.dp(8))
        coin.setOnClickListener { a.qtab = 0; a.go(3) }
        top.addView(coin)
        let cl = LinearLayout.LayoutParams(Ui.dp(44), Ui.dp(44))
        cl.leftMargin = Ui.dp(8)
        top.addView(circle("🔍", { Search.open(a) }), cl)
        let cl1 = LinearLayout.LayoutParams(Ui.dp(44), Ui.dp(44))
        cl1.leftMargin = Ui.dp(8)
        top.addView(circle("🔔", { a.qtab = 0; a.go(3) }), cl1)
        let cl2 = LinearLayout.LayoutParams(Ui.dp(44), Ui.dp(44))
        cl2.leftMargin = Ui.dp(8)
        top.addView(circle("⚙", { a.go(5) }), cl2)
        hero.addView(top, FrameLayout.LayoutParams(-1, -2, Gravity.TOP))
        let gr = Ui.col()
        gr.setPadding(Ui.dp(18), Ui.dp(70), 0, 0)
        gr.addView(t(hello(), 24, 0xFFFFFFFF, true))
        gr.addView(t("Bugün harika bir gün ⭐", 14, 0xFFF0DCC6, false))
        hero.addView(gr, FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.START))
        // pet kartı
        let pc = Ui.row()
        pc.setBackground(rnd(0xD91A1310, 18))
        pc.setPadding(Ui.dp(8), Ui.dp(8), Ui.dp(14), Ui.dp(8))
        let hi = ImageView()
        hi.setImageBitmap(Pet.icon(a.sp.getInt("species", 0)))
        pc.addView(hi, LinearLayout.LayoutParams(Ui.dp(44), Ui.dp(44)))
        let pi = Ui.col()
        pi.setPadding(Ui.dp(8), 0, 0, 0)
        pi.addView(t(MainActivity.petName() + " ✎", 15, 0xFFFFFFFF, true))
        pi.addView(t("Lv.\(Needs.level) · \(Needs.xp)/\(Needs.need(Needs.level)) XP", 11.5, 0xFFE0C9B2, false))
        let xb = ProgressBar(nil, android.R.attr.progressBarStyleHorizontal)
        xb.setMax(Needs.need(Needs.level))
        xb.setProgress(Needs.xp)
        xb.setProgressTintList(ColorStateList.valueOf(0xFFF39A3D))
        xb.setProgressBackgroundTintList(ColorStateList.valueOf(0x55FFFFFF))
        pi.addView(xb, LinearLayout.LayoutParams(Ui.dp(96), Ui.dp(6)))
        pc.addView(pi)
        pc.setOnClickListener { a.renamePet() }
        let pl = FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.END)
        pl.setMargins(0, Ui.dp(68), Ui.dp(14), 0)
        hero.addView(pc, pl)
        a.page.addView(hero, LinearLayout.LayoutParams(-1, heroH))
        // ---- ihtiyaç şeridi
        let st = Ui.row()
        st.setBackground(rnd(0xF2241B16, 20))
        st.setPadding(Ui.dp(6), Ui.dp(12), Ui.dp(6), Ui.dp(12))
        let ic = ["🍴", "😊", "⚡", "✨"], nm = ["Tokluk", "Mutluluk", "Enerji", "Temizlik"]
        var vals: [TextView] = []
        for i in 0..<4 {
            if i > 0 {
                let sep = View()
                sep.setBackgroundColor(0x33FFFFFF)
                st.addView(sep, LinearLayout.LayoutParams(Ui.dp(1), Ui.dp(40)))
            }
            let c = Ui.col()
            c.setGravity(Gravity.CENTER)
            c.addView(center(t(ic[i], 20, 0xFFF39A3D, false)))
            c.addView(center(t(nm[i], 12, 0xFFE8D8C6, false)))
            let vt = center(t("", 14, 0xFFFFFFFF, true))
            vals.append(vt)
            c.addView(vt)
            st.addView(c, LinearLayout.LayoutParams(0, -2, 1))
        }
        let valsF = vals
        pgLive(a) {
            let v: [CGFloat] = [Needs.food, Needs.fun, Needs.energy, Needs.clean]
            for i in 0..<4 {
                valsF[i].setText("%\(jround(v[i]))")
                valsF[i].setTextColor(v[i] < 25 ? 0xFFFF8A7A : 0xFFFFFFFF)
            }
        }
        st.setOnClickListener { a.go(1) }
        a.page.addView(st, lp(14, -26, 14, 10))
        // ---- koç: check-in ve alışkanlıklar
        if Weekly.due() { a.page.addView(Weekly.card(a), lp(14, 4, 14, 10)) }
        a.page.addView(Habit.card(a), lp(14, 4, 14, 10))
        // ---- görevler
        let qc = Ui.col()
        qc.setBackground(rnd(0xF2241B16, 20))
        qc.setPadding(Ui.dp(14), Ui.dp(12), Ui.dp(14), Ui.dp(14))
        let qh = Ui.row()
        qh.addView(t("🚩  Bugünün Görevleri", 16, 0xFFFFFFFF, true), LinearLayout.LayoutParams(0, -2, 1))
        let all = t("Tümünü Gör →", 13, 0xFFE0C9B2, false)
        all.setOnClickListener { a.qtab = 0; a.go(3) }
        qh.addView(all)
        qc.addView(qh)
        let ql = Ui.col()
        ql.setBackground(rnd(LIGHT, 16))
        ql.setPadding(Ui.dp(14), Ui.dp(4), Ui.dp(14), Ui.dp(4))
        var n = 0
        for i in 0..<Quests.ID.count {
            if !Quests.isToday(i) { continue }
            if n > 0 {
                let spv = View()
                spv.setBackgroundColor(0x22000000)
                ql.addView(spv, LinearLayout.LayoutParams(-1, 1))
            }
            n += 1
            let done = Quests.done(i)
            let r = Ui.row()
            r.setPadding(0, Ui.dp(10), 0, Ui.dp(10))
            let ck = t(done ? "✓" : "", 14, 0xFFFFFFFF, true)
            ck.setGravity(Gravity.CENTER)
            ck.setBackground(done ? rnd(0xFF4E9A5B, 13) : Ui.bg(0x00000000, 0xFFB9A592, 13))
            r.addView(ck, LinearLayout.LayoutParams(Ui.dp(26), Ui.dp(26)))
            let pr = min(Quests.prog(i), Quests.TARGET[i])
            let tt = t("\(Quests.TITLE[i]) (\(pr)/\(Quests.TARGET[i]))", 14, LIGHT_T, false)
            tt.setPadding(Ui.dp(12), 0, Ui.dp(6), 0)
            r.addView(tt, LinearLayout.LayoutParams(0, -2, 1))
            let rw = t("+\(Quests.REWARD[i]) 🪙", 12.5, done ? 0xFF3E7D4A : 0xFFC9762A, true)
            rw.setBackground(rnd(done ? 0x334E9A5B : 0x33F39A3D, 10))
            rw.setPadding(Ui.dp(8), Ui.dp(3), Ui.dp(8), Ui.dp(3))
            r.addView(rw)
            ql.addView(r)
        }
        let qlp = LinearLayout.LayoutParams(-1, -2)
        qlp.topMargin = Ui.dp(10)
        qc.addView(ql, qlp)
        a.page.addView(qc, lp(14, 0, 14, 10))
        // ---- son antrenman + öneri
        let two = Ui.row()
        two.setGravity(Gravity.TOP)
        let wk = Ui.col()
        wk.setBackground(rnd(0xF2241B16, 20))
        wk.setPadding(Ui.dp(14), Ui.dp(12), Ui.dp(14), Ui.dp(12))
        wk.addView(t("🏋  Son Antrenman", 13.5, 0xFFE8D8C6, true))
        let sp: SharedPreferences = a.sp
        let ln: String? = sp.getString("sp_last", nil)
        wk.addView(pad(t(ln ?? "Henüz yok", 19, 0xFFFFFFFF, true), 8))
        let lr = sp.getInt("sp_last_reps", 0)
        let lastTxt: String
        if ln == nil { lastTxt = "İlk antrenmanını başlat" } else { lastTxt = (lr > 0 ? "\(lr) tekrar · " : "") + Sport.fmt(sp.getLong("sp_last_ms", 0)) }
        wk.addView(t(lastTxt, 12.5, 0xFFB9A592, false))
        let det = t(ln == nil ? "Başla →" : "Detaylar →", 13, 0xFFFFFFFF, true)
        det.setGravity(Gravity.CENTER)
        det.setBackground(rnd(0xFF3A4A3A, 14))
        det.setPadding(0, Ui.dp(8), 0, Ui.dp(8))
        det.setOnClickListener { a.go(Pages.SPORT) }
        let dl = LinearLayout.LayoutParams(-1, -2)
        dl.topMargin = Ui.dp(12)
        wk.addView(det, dl)
        let ai = Ui.col()
        ai.setBackground(rnd(LIGHT, 20))
        ai.setPadding(Ui.dp(14), Ui.dp(12), Ui.dp(14), Ui.dp(12))
        ai.addView(t("💡  AI Önerisi", 13.5, LIGHT_T, true))
        ai.addView(pad(t(Pages.tip(), 13.5, LIGHT_T, false), 8))
        let see = t("Öneriyi Gör →", 13, 0xFF8A4A1A, true)
        see.setGravity(Gravity.CENTER)
        see.setBackground(rnd(0xFFF2C79A, 14))
        see.setPadding(0, Ui.dp(8), 0, Ui.dp(8))
        see.setOnClickListener { a.go(Pages.ASSIST) }
        let sl = LinearLayout.LayoutParams(-1, -2)
        sl.topMargin = Ui.dp(12)
        ai.addView(see, sl)
        two.addView(wk, LinearLayout.LayoutParams(0, -2, 1))
        let al = LinearLayout.LayoutParams(0, -2, 1)
        al.leftMargin = Ui.dp(10)
        two.addView(ai, al)
        a.page.addView(two, lp(14, 0, 14, 10))
        // ---- odak
        let fc = Ui.row()
        fc.setBackground(rnd(0xF2241B16, 20))
        fc.setPadding(Ui.dp(14), Ui.dp(10), Ui.dp(10), Ui.dp(10))
        let ft = t("", 13.5, 0xFFE8D8C6, true)
        fc.addView(ft, LinearLayout.LayoutParams(0, -2, 1))
        pgLive(a) {
            if Focus.running() {
                ft.setText("⏱ " + (Focus.brk ? "Mola" : "Odak") + " · " + Sport.fmt(Focus.left()) + " kaldı")
            } else {
                ft.setText("⏱ Pomodoro · 25 dk odak")
            }
        }
        let fb = t(Focus.running() ? "Durdur" : "Başlat", 13, 0xFF1A1310, true)
        fb.setBackground(rnd(0xFFF39A3D, 14))
        fb.setPadding(Ui.dp(16), Ui.dp(8), Ui.dp(16), Ui.dp(8))
        fb.setOnClickListener {
            if Focus.running() { Focus.stop() } else { Focus.start(25, false) }
            a.render()
        }
        fc.addView(fb)
        a.page.addView(fc, lp(14, 0, 14, 10))
        // ---- pet bandı
        let band = Ui.row()
        let bandBg = GradientDrawable(.LEFT_RIGHT, [0xFF2E3A2C, 0xFF1E2A22])
        bandBg.setCornerRadius(Ui.dp(20))
        band.setBackground(bandBg)
        band.setPadding(Ui.dp(10), Ui.dp(10), Ui.dp(12), Ui.dp(10))
        let bi = ImageView()
        bi.setImageBitmap(Pet.icon(a.sp.getInt("species", 0)))
        band.addView(bi, LinearLayout.LayoutParams(Ui.dp(52), Ui.dp(52)))
        let bt = Ui.col()
        bt.setPadding(Ui.dp(12), 0, 0, 0)
        bt.addView(t("Minik dostun seni bekliyor!", 15, 0xFFFFFFFF, true))
        bt.addView(t("Birlikte yeni maceralara çıkalım ❤", 12.5, 0xFFD8E2D0, false))
        band.addView(bt, LinearLayout.LayoutParams(0, -2, 1))
        let go = circle("›", { a.go(1) })
        go.setTextSize(22)
        band.addView(go, LinearLayout.LayoutParams(Ui.dp(40), Ui.dp(40)))
        band.setOnClickListener { a.go(1) }
        a.page.addView(band, lp(14, 0, 14, 12))
        let got = Pages.daily()
        if got > 0 { a.toast("🎁 Günlük ödül: +\(got) altın") }
    }

    static func center(_ v: TextView) -> TextView { v.setGravity(Gravity.CENTER); return v }
    static func pad(_ v: TextView, _ top: Int) -> TextView { v.setPadding(0, Ui.dp(top), 0, 0); return v }
}

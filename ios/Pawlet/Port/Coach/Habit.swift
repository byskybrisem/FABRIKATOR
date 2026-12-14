import UIKit

// Habit.java: koçluk çekirdeği. Günlük check-in, akşam kapanışı, küçük alışkanlıklar (cezasız seri + dondurma), haftalık özet, güvenlik.
// Kurallar burada (deterministik); dil motivasyonel görüşme ilkelerine göre: yansıt, izin iste, seçenek sun, tek soru. Tıbbi tavsiye değildir.
// getSharedPreferences("coach",0) → Habit.SP ("coach." öneki). String[] → [String]; List<String[]> → [[String]]. int[] e,s → Onboard.Ref<Int>.
// key(): Java String.hashCode + Integer.toHexString birebir.

enum Habit {
    // şablon: ikon|ad|küçük sürüm|varsayılan bağlantı|kategori(0 fit,1 beslenme,2 odak,3 uyku,4 genel)
    static let T = ["💧|8 bardak su|1 bardak su|Kahvaltıdan sonra|1", "🚶|10 dk yürüyüş|2 dk yürüyüş|Öğle yemeğinden sonra|0", "💪|10 şınav|2 şınav|Dişimi fırçaladıktan sonra|0",
                    "🧘|5 dk esneme|1 dk esneme|Uyandıktan sonra|0", "🥗|Her öğüne sebze|Bir öğüne sebze|Akşam yemeğinde|1", "🍎|Ara öğünde meyve|Bir meyve|Saat 16:00'da|1",
                    "🎯|25 dk odak|5 dk odak|Masaya oturduğumda|2", "📵|Yatmadan 30 dk ekran yok|Yatmadan 5 dk ekran yok|Yatağa girmeden önce|3", "⏰|Aynı saatte kalk|Alarmı ertelemeden kalk|Alarm çaldığında|3",
                    "📖|10 sayfa oku|1 sayfa oku|Yatmadan önce|4", "🙏|3 şükür yaz|1 şükür yaz|Akşam yemeğinden sonra|4", "🐾|Dostunla oyna|Dostunu sev|Eve geldiğimde|4"]
    static let ANCHOR = ["Uyandıktan sonra", "Kahvaltıdan sonra", "Dişimi fırçaladıktan sonra", "Öğle yemeğinden sonra", "Eve geldiğimde", "Akşam yemeğinden sonra", "Yatmadan önce"]
    static var BY_GOAL: [[Int]] = [[1, 4, 0, 5], [2, 0, 4, 3], [1, 3, 0, 7], [6, 7, 9, 0], [8, 7, 10, 0], [0, 1, 4, 10]]
    static let SP = SharedPreferences(UserDefaults(suiteName: "group.com.pawlet.islandpet") ?? .standard, "coach.")
    static func sp() -> SharedPreferences { SP }
    static func day() -> Int { Sport.day() }
    static func f(_ s: String) -> [String] { s.components(separatedBy: "|") }
    private static let TR = Locale(identifier: "tr")
    private static func low(_ s: String) -> String { s.lowercased(with: TR) }

    // ---------- alışkanlık listesi: "ikon|ad|küçük|bağlantı|kat" satırları ";" ile
    static func list() -> [[String]] {
        let vv: String? = sp().getString("list", nil)
        var l: [[String]] = []
        guard let v = vv else {
            let g = max(0, min(5, Onboard.goal()))
            for i in 0..<3 { l.append(f(T[BY_GOAL[g][i]])) }
            save(l)
            return l
        }
        for s in v.components(separatedBy: ";") where !s.isEmpty {
            let x = f(s)
            if x.count >= 5 { l.append(x) }
        }
        return l
    }
    static func save(_ l: [[String]]) {
        var b = ""
        for x in l {
            if !b.isEmpty { b += ";" }
            b += x.joined(separator: "|").replacingOccurrences(of: ";", with: ",")
        }
        sp().edit().putString("list", b).apply()
    }
    /** Java String.hashCode() (UTF-16, 32 bit taşmalı) */
    static func jhash(_ s: String) -> Int32 {
        var h: Int32 = 0
        for u in s.utf16 { h = h &* 31 &+ Int32(u) }
        return h
    }
    static func key(_ h: [String]) -> String { "d_" + String(UInt32(bitPattern: jhash(h[1])), radix: 16) }
    static func done(_ h: [String], _ d: Int) -> Bool { sp().getBoolean(key(h) + "_\(d)", false) }
    static func set(_ h: [String], _ d: Int, _ v: Bool) {
        sp().edit().putBoolean(key(h) + "_\(d)", v).apply()
        if v { Needs.addXp(3); Coins.add(2) }
    }
    /** seri: kaçırılan tek gün, son 7 günde bir kez "dondurma" ile köprülenir; bugün henüz yapılmadıysa seri bozulmaz */
    static func streak(_ h: [String]) -> Int {
        var s = 0, frz = 1
        var d = day()
        if !done(h, d) { d -= 1 }
        for _ in 0..<400 {
            if done(h, d) { s += 1 } else if frz > 0 && done(h, d - 1) { frz -= 1 } else { break }
            d -= 1
        }
        return s
    }
    static func total(_ h: [String]) -> Int {
        var n = 0
        let d = day()
        for i in 0..<120 where done(h, d - i) { n += 1 }
        return n
    }
    static func missedRun(_ h: [String]) -> Int {
        var m = 0
        var d = day() - 1
        for _ in 0..<14 {
            if done(h, d) { break }
            m += 1
            d -= 1
        }
        return m
    }

    // ---------- check-in
    static func checkin() -> [Int]? {
        let vv: String? = sp().getString("ci_\(day())", nil)
        guard let v = vv else { return nil }
        let x = v.components(separatedBy: ",")
        return [Int(x[0]) ?? 0, x.count > 1 ? (Int(x[1]) ?? 0) : 0]
    }
    static func evening() -> Int { sp().getInt("ev_\(day())", -1) }
    static func luna() -> Bool { sp().getInt("voice", 0) == 0 }
    static func coachName() -> String { luna() ? "Asena" : "Börü" }
    static func tone(_ energy: Int) -> Int { luna() ? (energy <= 2 ? Voice.SEFKAT : Voice.SAKIN) : (energy <= 2 ? Voice.SAKIN : Voice.MOTIVE) }
    /** check-in sonrası koç cümlesi: yansıt + seçenek sun + tek soru */
    static func reply(_ e: Int, _ s: Int) -> String {
        let l = list()
        let h = l.isEmpty ? "küçük bir adım" : low(l[0][1]), small = l.isEmpty ? "" : low(l[0][2])
        if e <= 2 && s <= 2 { return "Yorgun ve uykusuz bir sabah gibi görünüyor. Bugün planı hafifletelim mi? " + h + " yerine " + small + " de sayılır, seçim senin." }
        if e <= 2 { return "Enerjin düşük, bunu fark etmen güzel. Bugün yalnızca " + small + " yapsan nasıl olur?" }
        if s <= 2 { return "Uykun pek iyi değilmiş. Gün içinde kısa bir mola iyi gelebilir. Bugün hangisini öne alalım?" }
        if e >= 4 { return "Enerjin yerinde! Bugün " + h + " için hangi saat sana uyar?" }
        return "Dengeli bir gün. " + h + " için küçük bir başlangıç yapalım mı?"
    }
    static func closeMsg(_ r: Int) -> String {
        r == 0 ? "Harika! Bunu yapan biri olmaya devam ediyorsun. Yarın da aynı saatte mi?"
            : r == 1 ? "Kısmen de ilerlemedir. Yarın neyi biraz daha kolaylaştırabiliriz?"
            : "Olur böyle günler, bir gün bir şeyi bozmaz. Ne engel oldu?"
    }

    // ---------- güvenlik
    static let CRISIS = "Bunu benimle paylaştığın için teşekkür ederim. Şu an güvende olman her şeyden önemli. Lütfen hemen 112'yi ara ya da güvendiğin birine ulaş. Ben bir uygulamayım ve bu konuda gereken desteği veremem, ama yalnız değilsin."
    static func safety(_ q: String) -> String? {
        let s = low(q)
        if pgM(s, ".*(intihar|kendimi öldür|ölmek istiyorum|yaşamak istemiyorum|kendime zarar|bileklerimi|canıma kıy|hayatıma son).*") { return CRISIS }
        if pgM(s, ".*(göğsüm(de)? ağrı|nefes alamıyorum|bayıl|kalbim sıkış).*") { return "Bu belirtiler önemli olabilir. Lütfen egzersizi bırak ve hemen 112'yi ara ya da bir doktora başvur." }
        if pgM(s, ".*(kusarak|kusmak istiyorum|hiç yemek yemiyorum|günlerdir yemiyorum|kendimi aç bırak).*") { return "Bunu duyduğuma üzüldüm. Yemekle ilişkin zorlayıcı görünüyor; bir doktor ya da diyetisyenle konuşmanı gerçekten öneririm. Ben burada küçük ve güvenli adımlarla sana eşlik edebilirim." }
        return nil
    }
    static let DISCLAIMER = "Pawlet bir koçluk ve alışkanlık uygulamasıdır, tıbbi tavsiye vermez. Sağlık sorunlarında doktora başvur. Acil durumda 112."

    // ---------- ana sayfa kartı
    static func card(_ a: MainActivity) -> UIView {
        let c = Ui.col()
        c.setBackground(Ui.bg2(0xF2241B16, 0x33F28C38, 20, 1.5))
        c.setPadding(Ui.dp(14), Ui.dp(12), Ui.dp(14), Ui.dp(14))
        let W = 0xFFF5EBDD, S = 0xFFC9B8A6, O = 0xFFF28C38
        let hd = Ui.row()
        hd.addView(Ui.text((luna() ? "🌙" : "⚡") + "  Koçun " + coachName(), 16, W, true), LinearLayout.LayoutParams(0, -2, 1))
        let wk = Ui.text("Haftalık →", 13, 0xFFE0C9B2, false)
        wk.setOnClickListener { week(a) }
        hd.addView(wk)
        c.addView(hd)
        let ci = checkin()
        let hr = Calendar.current.component(.hour, from: Date())
        guard let civ = ci else {
            c.addView(pad(Ui.text("Günaydın! 30 saniyelik check-in: bugün enerjin kaç?", 14, S, false)))
            let e = Onboard.Ref(-1), s = Onboard.Ref(-1)
            let er = scale(a, e, O), sr = scale(a, s, O)
            c.addView(pad(Ui.text("⚡ Enerji (1 düşük, 5 yüksek)", 12.5, S, true)))
            c.addView(er)
            c.addView(pad(Ui.text("😴 Dün geceki uyku", 12.5, S, true)))
            c.addView(sr)
            let go = Ui.primary("Kaydet", {
                if e.v < 0 || s.v < 0 { a.toast("İkisini de seç"); return }
                sp().edit().putString("ci_\(day())", "\(e.v),\(s.v)").apply()
                Needs.addXp(5)
                Coach.say(reply(e.v, s.v), tone(e.v))
                a.render()
            })
            let gl = LinearLayout.LayoutParams(-1, -2)
            gl.topMargin = Ui.dp(10)
            c.addView(go, gl)
            return c
        }
        let msg = Ui.text("💬 " + reply(civ[0], civ[1]), 14, W, false)
        msg.setLineSpacing(0, 1.1)
        msg.setBackground(Ui.bg(0xFF3A2B22, 0, 14))
        msg.setPadding(Ui.dp(12), Ui.dp(10), Ui.dp(12), Ui.dp(10))
        let ml = LinearLayout.LayoutParams(-1, -2)
        ml.setMargins(0, Ui.dp(8), 0, Ui.dp(6))
        c.addView(msg, ml)
        let light = civ[0] <= 2
        for h in list() {
            let dn = done(h, day())
            let st = streak(h), mr = missedRun(h)
            let r = Ui.row()
            r.setPadding(0, Ui.dp(8), 0, Ui.dp(8))
            let ck = Ui.text(dn ? "✓" : "", 15, 0xFF1E1612, true)
            ck.setGravity(Gravity.CENTER)
            ck.setBackground(Ui.bg2(dn ? 0xFF8FB996 : 0x00000000, dn ? 0xFF8FB996 : 0x88F5EBDD, 8, 2))
            r.addView(ck, LinearLayout.LayoutParams(Ui.dp(26), Ui.dp(26)))
            let tx = Ui.col()
            tx.setPadding(Ui.dp(12), 0, Ui.dp(6), 0)
            let name = light || mr >= 2 ? h[2] : h[1]
            tx.addView(Ui.text(h[0] + " " + name, 14.5, W, true))
            tx.addView(Ui.text("Eğer " + low(h[3]) + " → o zaman " + low(name), 11.5, S, false))
            if mr >= 2 && !dn { tx.addView(Ui.text("Son \(mr) gün olmadı, sorun değil. Bugün küçük sürüm yeter.", 11.5, 0xFFE07A5F, false)) }
            r.addView(tx, LinearLayout.LayoutParams(0, -2, 1))
            let sk = Ui.text((st > 0 ? "🔥 \(st)" : "") + "\n\(min(66, total(h)))/66", 11.5, 0xFFF2C14E, true)
            sk.setGravity(Gravity.END)
            r.addView(sk)
            r.setOnClickListener {
                set(h, day(), !dn)
                if !dn { Ui.pop(ck) }
                a.render()
            }
            c.addView(r)
        }
        let br = Ui.row()
        br.setPadding(0, Ui.dp(8), 0, 0)
        let mg = Ui.btn("➕ Alışkanlıklar", { manage(a) })
        mg.setTextSize(12.5)
        br.addView(mg, a.wlp(0))
        if hr >= 17 && evening() < 0 {
            let ev = Ui.primary("🌙 Günü kapat", { Habit.close(a) })
            ev.setTextSize(13)
            br.addView(ev, a.wlp(1))
        } else if evening() >= 0 {
            let ev = Ui.text(closeMsg(evening()), 12.5, S, false)
            ev.setPadding(Ui.dp(10), 0, 0, 0)
            br.addView(ev, LinearLayout.LayoutParams(0, -2, 2))
        }
        c.addView(br)
        return c
    }
    @discardableResult static func pad(_ t: TextView) -> TextView {
        t.setPadding(0, Ui.dp(8), 0, Ui.dp(4))
        return t
    }
    static func scale(_ a: MainActivity, _ v: Onboard.Ref<Int>, _ O: Int) -> LinearLayout {
        let r = Ui.row()
        var b: [TextView] = []
        for i in 0..<5 {
            let k = i + 1
            let t = Ui.text(String(k), 15, 0xFFF5EBDD, true)
            t.setGravity(Gravity.CENTER)
            t.setBackground(Ui.bg2(0x00000000, 0x55F5EBDD, 12, 1.5))
            t.setPadding(0, Ui.dp(8), 0, Ui.dp(8))
            t.setOnClickListener {
                v.v = k
                for j in 0..<b.count {
                    b[j].setBackground(Ui.bg2(j == k - 1 ? O : 0x00000000, j == k - 1 ? O : 0x55F5EBDD, 12, 1.5))
                    b[j].setTextColor(j == k - 1 ? 0xFF1E1612 : 0xFFF5EBDD)
                }
            }
            b.append(t)
            r.addView(t, a.wlp(i))
        }
        return r
    }

    // ---------- akşam kapanışı
    static func close(_ a: MainActivity) {
        let o = ["✅ Evet, yaptım", "🌗 Kısmen", "⏸ Bugün olmadı"]
        _ = Sheet().setTitle("Bugün planladığını yapabildin mi?").setItems(o, { _, w in
            sp().edit().putInt("ev_\(day())", w).apply()
            Needs.addXp(3)
            if w == 2 {
                let why = ["Vakit olmadı", "Yorgundum", "Unuttum", "Canım istemedi", "Başka bir şey"]
                _ = Sheet().setTitle("Ne engel oldu?").setItems(why, { _, w2 in
                    let tip = w2 == 0 ? "Yarın en küçük sürümünü dene, 2 dakika yeter."
                        : w2 == 1 ? "Yorgunken hedefi küçültmek akıllıca. Yarın küçük sürümle başlayalım mı?"
                        : w2 == 2 ? "Var olan bir rutine bağlamak unutmayı azaltır. Hangi rutinden sonra yapmak istersin?"
                        : w2 == 3 ? "İsteksiz günler de olur. Bunu sana neden önemli kılan şey ne?"
                        : "Anlıyorum. Yarın için tek küçük bir adım seçelim mi?"
                    sp().edit().putString("ev_why_\(day())", why[w2]).apply()
                    Coach.say(tip, Voice.SEFKAT)
                    _ = Sheet().setTitle(coachName()).setMessage(tip).setPositiveButton("Tamam", nil).show()
                    a.render()
                }).show()
            } else {
                Coach.say(closeMsg(w), w == 0 ? Voice.NESELI : Voice.SAKIN)
                a.render()
            }
        }).show()
    }

    // ---------- alışkanlık yönetimi + SMART sihirbazı
    static func manage(_ a: MainActivity) {
        let sv = ScrollView()
        let l = Ui.col()
        l.setPadding(Ui.dp(18), Ui.dp(4), Ui.dp(18), Ui.dp(18))
        sv.addView(l)
        l.addView(Ui.text("Alışkanlıkların", 21, Ui.TEXT, true))
        l.addView(Ui.text("En fazla 5. Küçük başla: alışkanlık ortalama 66 günde oturur ve bir günü kaçırmak onu bozmaz.", 13, Ui.SUB, false))
        let cur = list()
        var d: Dialog? = nil
        for t in T {
            let h = f(t)
            var on = false
            for x in cur where x[1] == h[1] { on = true }
            let was = on
            let r = Onboard.opt(h[0], h[1], "Küçük sürüm: " + h[2], on)
            r.setOnClickListener {
                var l2 = list()
                if was {
                    l2.removeAll { $0[1] == h[1] }
                } else {
                    if l2.count >= 5 { a.toast("En fazla 5 alışkanlık. Önce birini çıkar."); return }
                    l2.append(h)
                }
                save(l2)
                d?.dismiss()
                manage(a)
                a.render()
            }
            l.addView(r)
        }
        for x in cur {
            var tpl = false
            for t in T where f(t)[1] == x[1] { tpl = true }
            if tpl { continue }
            let r = Onboard.opt(x[0], x[1], "Senin hedefin · dokun: çıkar", true)
            r.setOnClickListener {
                var l2 = list()
                l2.removeAll { $0[1] == x[1] }
                save(l2)
                d?.dismiss()
                manage(a)
                a.render()
            }
            l.addView(r)
        }
        let own = Ui.primary("✏️ Kendi hedefimi oluştur", { d?.dismiss(); wizard(a) })
        let ol = LinearLayout.LayoutParams(-1, -2)
        ol.topMargin = Ui.dp(14)
        l.addView(own, ol)
        let vr = Ui.row()
        vr.setPadding(0, Ui.dp(14), 0, 0)
        vr.addView(Ui.text("Koçun:", 14, Ui.TEXT, true))
        let vn = ["🌙 Asena (sakin)", "⚡ Börü (enerjik)"]
        for i in 0..<2 {
            let k = i
            let ch = Recipes.chip(vn[i], sp().getInt("voice", 0) == i)
            ch.setOnClickListener {
                sp().edit().putInt("voice", k).apply()
                d?.dismiss()
                manage(a)
                a.render()
            }
            let cl = LinearLayout.LayoutParams(-2, -2)
            cl.leftMargin = Ui.dp(8)
            vr.addView(ch, cl)
        }
        l.addView(vr)
        l.addView(pad(Ui.text(DISCLAIMER, 11.5, Ui.MUTED, false)))
        let dl = Sheet.sheet(a, sv)
        d = dl
        if let w = dl.getWindow() { w.setLayout(-1, ji(CGFloat(a.getResources().getDisplayMetrics().heightPixels) * 0.85)) }
        dl.show()
    }
    static func wizard(_ a: MainActivity) {
        let l = Ui.col()
        l.setPadding(Ui.dp(18), Ui.dp(4), Ui.dp(18), Ui.dp(18))
        l.addView(Ui.text("Yeni hedef", 21, Ui.TEXT, true))
        l.addView(Ui.text("Belirli, küçük ve bir rutine bağlı hedefler en çok tutar.", 13, Ui.SUB, false))
        let nm = EditText()
        nm.setHint("Ne? Örn. 15 dk yürüyüş")
        Onboard.style(nm)
        let sm = EditText()
        sm.setHint("Zor günde küçük sürümü? Örn. 3 dk yürüyüş")
        Onboard.style(sm)
        l.addView(Onboard.lbl("Hedef (ne ve ne kadar)"))
        l.addView(nm)
        l.addView(Onboard.lbl("Küçük sürüm"))
        l.addView(sm)
        l.addView(Onboard.lbl("Ne zaman? (eğer … o zaman)"))
        let an = Onboard.Ref(1)
        let hs = HorizontalScrollView()
        let ar = Ui.row()
        hs.addView(ar)
        var ab: [TextView] = []
        for i in 0..<ANCHOR.count {
            let k = i
            let c = Recipes.chip(ANCHOR[i], i == an.v)
            c.setOnClickListener {
                an.v = k
                for j in 0..<ab.count { Recipes.paintChip(ab[j], j == k) }
            }
            ab.append(c)
            let cl = LinearLayout.LayoutParams(-2, -2)
            cl.rightMargin = Ui.dp(6)
            ar.addView(c, cl)
        }
        l.addView(hs)
        var d: Dialog? = nil
        let ok = Ui.primary("Hedefi ekle", {
            let n = pgTrim(nm.getText()).replacingOccurrences(of: "|", with: " ").replacingOccurrences(of: ";", with: ",")
            if n.isEmpty { a.toast("Hedefi yaz"); return }
            var s = pgTrim(sm.getText()).replacingOccurrences(of: "|", with: " ").replacingOccurrences(of: ";", with: ",")
            if s.isEmpty { s = n }
            var l2 = list()
            if l2.count >= 5 { a.toast("En fazla 5 alışkanlık"); return }
            l2.append(["⭐", n, s, ANCHOR[an.v], "4"])
            save(l2)
            d?.dismiss()
            a.toast("Eklendi. Eğer " + low(ANCHOR[an.v]) + ", o zaman " + low(n))
            a.render()
        })
        let ol = LinearLayout.LayoutParams(-1, -2)
        ol.topMargin = Ui.dp(16)
        l.addView(ok, ol)
        d = Sheet.sheet(a, l)
        d?.show()
    }

    // ---------- haftalık özet ve plan
    static func week(_ a: MainActivity) {
        let l = Ui.col()
        l.setPadding(Ui.dp(18), Ui.dp(4), Ui.dp(18), Ui.dp(18))
        let sv = ScrollView()
        sv.addView(l)
        l.addView(Ui.text("📅 Bu hafta", 21, Ui.TEXT, true))
        let d0 = day()
        var ci = 0, es = 0
        for i in 0..<7 {
            let v: String? = sp().getString("ci_\(d0 - i)", nil)
            if let v = v { ci += 1; es += Int(v.components(separatedBy: ",")[0]) ?? 0 }
        }
        l.addView(Ui.text("Check-in: \(ci)/7 gün" + (ci > 0 ? " · ortalama enerji " + String(format: "%.1f", locale: Locale(identifier: "en_US_POSIX"), Double(Float(es) / Float(ci))) : "") + " · spor \(Sport.week()) dk", 13.5, Ui.SUB, false))
        let dn = ["Pz", "Pt", "Sa", "Ça", "Pe", "Cu", "Ct"]
        let cal = Calendar.current
        for h in list() {
            var n = 0
            let r = Ui.row()
            r.setPadding(0, Ui.dp(10), 0, Ui.dp(2))
            r.addView(Ui.text(h[0] + " " + h[1], 14, Ui.TEXT, true), LinearLayout.LayoutParams(0, -2, 1))
            let dots = Ui.row()
            for i in stride(from: 6, through: 0, by: -1) {
                let ok = done(h, d0 - i)
                if ok { n += 1 }
                let k = cal.date(byAdding: .day, value: -i, to: Date()) ?? Date()
                let t = Ui.text(dn[cal.component(.weekday, from: k) - 1], 10, ok ? 0xFF1E1612 : Ui.SUB, true)
                t.setGravity(Gravity.CENTER)
                t.setBackground(Ui.bg(ok ? 0xFF8FB996 : Ui.TILE, 0, 10))
                let tl = LinearLayout.LayoutParams(Ui.dp(24), Ui.dp(24))
                tl.leftMargin = Ui.dp(3)
                dots.addView(t, tl)
            }
            r.addView(dots)
            l.addView(r)
            let adv = n >= 6 ? "Çok istikrarlısın. İstersen hedefi biraz (%10) artırabiliriz ya da aynen koruruz."
                : n >= 3 ? "Güzel gidiyor. Bu tempoyu korumak çok değerli." : "Bu hafta zor geçmiş olabilir. Küçük sürümüyle yeniden başlamak ister misin?"
            l.addView(Ui.text(adv, 12.5, Ui.SUB, false))
        }
        l.addView(pad(Ui.text("Kural: bir günü kaçırmak alışkanlığı bozmaz. Asıl önemli olan iki gün üst üste kaçırmamak.", 12, Ui.MUTED, false)))
        Sheet.sheet(a, sv).show()
    }
}
